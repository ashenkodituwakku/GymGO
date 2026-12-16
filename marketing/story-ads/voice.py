#!/usr/bin/env python3
"""
The story ads' voices: every line of stories/<id>.json spoken by its
character's voice, with the time of every word, laid end to end into one
track (public/audio/<id>/voice.wav) and a timeline (src/timelines/<id>.json)
that the video is cut to: when each shot starts and ends, and when each line
and each word is said, in frames at 30 fps.

Two engines, chosen per character in the story's cast:

- Kokoro (Kokoro-82M, Apache 2.0), run on this machine through kokoro-onnx,
  from the export that also reports how long each sound lasts
  (onnx-community/Kokoro-82M-v1.0-ONNX-timestamped). Cast entry:
  {"voice": "af_heart", "speed": 1.1}.
- ElevenLabs (eleven_v3), through its API, which reports when each character
  is said. Cast entry: {"el": "<voice id>", "tag": "[excited]", "stability": 0.5}.
  "tag" goes before every line of that character (an accent, a mood); a line's
  own "tag" goes after it. Tags are performed, not said, and never captioned.
  Every take is kept in voice-cache/ (by its text, voice and settings), so a
  second run costs nothing; delete a take's file to ask for a new one.

    pip install kokoro-onnx soundfile
    python3 voice.py [OneMoreSet HowMuch ChestDayLive HotelGym] [--models DIR]

DIR holds Kokoro's timestamped export, saved as kokoro-timestamped.onnx, and
voices-v1.0.bin (kokoro-onnx's model-files-v1.0 release). ElevenLabs needs an
API key in ELEVENLABS_API_KEY (or a proxy that adds it), and ffmpeg.

The voices are synthetic: say so where the platform asks (TikTok's
AI-generated content label).

A line can say something other than what its caption shows ("say"), for
numbers and addresses read out; its caption's words are then spread over the
spoken ones by length.
"""

import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30
RATE = 24000
LEAD = 0.12  # seconds before the first line
GAP = 0.16  # after every line
BETWEEN = 0.1  # before a line that isn't its shot's first, unless it says "before"
HOLD = 0.12  # after a shot's last line, unless it says "hold"

args = [a for a in sys.argv[1:] if not a.startswith('--')]
models = sys.argv[sys.argv.index('--models') + 1] if '--models' in sys.argv else HERE
if models in args:
    args.remove(models)
ids = args or ['OneMoreSet', 'HowMuch']

_kokoro = None


def kokoro_engine():
    """Kokoro's model, loaded the first time a Kokoro voice speaks."""
    global _kokoro
    if _kokoro is None:
        import onnxruntime as ort
        from kokoro_onnx import Kokoro

        _kokoro = (
            Kokoro(os.path.join(models, 'kokoro-timestamped.onnx'), os.path.join(models, 'voices-v1.0.bin')),
            ort.InferenceSession(os.path.join(models, 'kokoro-timestamped.onnx'), providers=['CPUExecutionProvider']),
        )
    return _kokoro


def speak_kokoro(text, voice, speed):
    """The line's audio, and when each of its words starts and ends (seconds)."""
    kokoro, session = kokoro_engine()
    lang = 'en-gb' if voice.startswith('b') else 'en-us'
    phonemes = kokoro.tokenizer.phonemize(text, lang)
    tokens = kokoro.tokenizer.tokenize(phonemes)
    style = kokoro.get_voice_style(voice)[len(tokens) - 1]
    wave, durations = session.run(None, {'input_ids': np.array([[0, *tokens, 0]], dtype=np.int64), 'style': np.asarray(style, dtype=np.float32), 'speed': np.array([speed], dtype=np.float32)})
    wave = np.asarray(wave, dtype=np.float32).ravel()
    durations = np.asarray(durations).ravel().astype(np.float64)
    edges = np.concatenate([[0], np.cumsum(durations)]) * (len(wave) / durations.sum()) / RATE
    # Token i of the phonemes is durations[i + 1] (the first is the padding before them).
    words, current = [], None
    for i, ch in enumerate(phonemes):
        if ch == ' ':
            current = None
            continue
        if current is None:
            current = {'start': None, 'end': None}
            words.append(current)
        if ch.isalpha() or ch in "ˈˌːəɪʊɛæʌɔɑɜɒθðʃʒŋɹɾʔ":
            if current['start'] is None:
                current['start'] = edges[i + 1]
            current['end'] = edges[i + 2]
    words = [w for w in words if w['start'] is not None]
    return trim(wave, words)


def trim(wave, words, sound_either_side=False):
    """The quiet either side of the words cut off (with `sound_either_side`, only the quiet: a breath or a sigh stays)."""
    head = max(0.0, words[0]['start'] - 0.03)
    tail = min(len(wave) / RATE, words[-1]['end'] + 0.1)
    if sound_either_side:
        heard = np.nonzero(envelope(wave) > 0.015)[0]
        if len(heard):
            head = min(head, max(0.0, heard[0] / RATE - 0.03, words[0]['start'] - 1.5))
            tail = max(tail, min(len(wave) / RATE, heard[-1] / RATE + 0.08, words[-1]['end'] + 1.0))
    wave = wave[int(head * RATE) : int(tail * RATE)]
    for w in words:
        w['start'] -= head
        w['end'] -= head
    return wave, words


def speak_elevenlabs(text, who, line_tag):
    """The line from ElevenLabs (cached by what was asked), and when each spoken word starts and ends."""
    tags = ' '.join(t for t in [who.get('tag', ''), line_tag] if t)
    asked = f'{tags} {text}'.strip()
    settings = {'stability': who.get('stability', 0.5)}
    if 'similarity' in who:
        settings['similarity_boost'] = who['similarity']
    request = {'text': asked, 'model_id': who.get('model', 'eleven_v3'), 'voice_settings': settings}
    if 'seed' in who:
        request['seed'] = who['seed']
    key = hashlib.sha1(json.dumps([who['el'], request], sort_keys=True).encode()).hexdigest()[:16]
    cache = os.path.join(HERE, 'voice-cache')
    os.makedirs(cache, exist_ok=True)
    path = os.path.join(cache, f'{key}.json')
    if not os.path.exists(path):
        call = urllib.request.Request(
            f'https://api.elevenlabs.io/v1/text-to-speech/{who["el"]}/with-timestamps?output_format=mp3_44100_128',
            data=json.dumps(request).encode(),
            headers={'Content-Type': 'application/json', 'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy-injected')},
        )
        with urllib.request.urlopen(call, timeout=180) as response:
            answer = json.load(response)
        answer['asked'] = asked
        with open(path, 'w') as out:
            json.dump(answer, out)
        print(f'    new take {key} ({len(asked)} characters)')
    answer = json.load(open(path))
    mp3 = base64.b64decode(answer['audio_base64'])
    pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'], input=mp3, capture_output=True, check=True).stdout
    wave = np.frombuffer(pcm, dtype=np.float32).copy()
    align = answer['alignment']
    words, current, inside = [], None, False
    for ch, s, e in zip(align['characters'], align['character_start_times_seconds'], align['character_end_times_seconds']):
        if ch == '[':
            inside = True
        if inside:
            if ch == ']':
                inside = False
            current = None
            continue
        if ch.isspace():
            current = None
            continue
        if current is None:
            current = {'text': '', 'start': None, 'end': None}
            words.append(current)
        current['text'] += ch
        if ch.isalnum():
            if current['start'] is None:
                current['start'] = s
            current['end'] = e
    words = [w for w in words if w['start'] is not None]
    tempo = who.get('tempo', 1.0)
    if tempo != 1.0:
        # Faster without going higher (ffmpeg's atempo); the word times shrink with it.
        wave = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-filter:a', f'atempo={tempo}', '-f', 'f32le', '-'], input=wave.tobytes(), capture_output=True, check=True).stdout, dtype=np.float32).copy()
        for w in words:
            w['start'] /= tempo
            w['end'] /= tempo
    wave, words = tighten(wave, words)
    # v3 performs its tags (a sigh, a gasp, a laugh) either side of the words: keep what is heard.
    return trim(wave, words, sound_either_side=True)


def envelope(wave, window=0.02):
    n = max(1, int(window * RATE))
    return np.sqrt(np.convolve(wave**2, np.ones(n) / n, mode='same'))


def tighten(wave, words, longest=0.24, quiet=0.02):
    """Pauses inside a line cut down to `longest` seconds where they are silent (a jump cut, as TikTok edits do)."""
    loud = envelope(wave)
    for i in range(len(words) - 2, -1, -1):
        gap = words[i + 1]['start'] - words[i]['end']
        if gap <= longest:
            continue
        cut = gap - longest
        a = int((words[i]['end'] + longest / 2) * RATE)
        b = a + int(cut * RATE)
        if b <= a or loud[a:b].max(initial=0) > quiet:
            continue
        fade = min(240, a, len(wave) - b)
        joined = wave[a - fade : a] * np.linspace(1, 0, fade) + wave[b - fade : b] * np.linspace(0, 1, fade)
        wave = np.concatenate([wave[: a - fade], joined, wave[b:]])
        loud = np.concatenate([loud[: a - fade], loud[a - fade : a], loud[b:]])
        for w in words[i + 1 :]:
            w['start'] -= cut
            w['end'] -= cut
    return wave, words

def speak(text, who, line):
    if 'el' in who:
        return speak_elevenlabs(text, who, line.get('tag', ''))
    return speak_kokoro(text, who['voice'], who['speed'])


def level(wave):
    """Every line equally loud (RMS of its spoken part), peaks under -3 dBFS, soft edges."""
    voiced = wave[np.abs(wave) > 0.02]
    rms = np.sqrt(np.mean(voiced**2)) if len(voiced) else 1
    wave = wave * (0.17 / rms)
    peak = np.max(np.abs(wave))
    if peak > 0.7:
        wave = wave * (0.7 / peak)
    fade = min(200, len(wave) // 4)
    wave[:fade] *= np.linspace(0, 1, fade)
    wave[-fade:] *= np.linspace(1, 0, fade)
    return wave


def caption_words(text, spoken, said):
    """The caption's words, on the spoken words' times (spread by length if they differ)."""
    shown = text.split()
    if not said and len(shown) == len(spoken):
        return [{'w': w, 's': s['start'], 'e': s['end']} for w, s in zip(shown, spoken)]
    start, end = spoken[0]['start'], spoken[-1]['end']
    weights = np.array([len(w) + 2 for w in shown], dtype=float)
    cuts = start + np.concatenate([[0], np.cumsum(weights)]) / weights.sum() * (end - start)
    if not said:
        print(f'    note: "{text}" shows {len(shown)} words for {len(spoken)} spoken; spread by length')
    return [{'w': w, 's': cuts[i], 'e': cuts[i + 1]} for i, w in enumerate(shown)]


for story_id in ids:
    story = json.load(open(os.path.join(HERE, 'stories', f'{story_id}.json')))
    cast = story['cast']
    print(f'{story_id}')
    t = LEAD
    pieces, shots, lines = [], [], []
    for shot in story['shots']:
        shot_start = t
        for n, line in enumerate(shot['lines']):
            who = cast[line['who']]
            t += line.get('before', 0 if n == 0 else BETWEEN)
            said = 'say' in line
            wave, spoken = speak(line.get('say', line['text']), who, line)
            wave = level(wave) * 10 ** (line.get('gain', 0) / 20)
            words = caption_words(line['text'], spoken, said)
            pieces.append((t, wave))
            lines.append({
                'shot': shot['id'],
                'who': line['who'],
                'text': line['text'],
                'start': round(t * FPS, 2),
                'end': round((t + len(wave) / RATE) * FPS, 2),
                'words': [{'w': w['w'], 's': round((t + w['s']) * FPS, 2), 'e': round((t + w['e']) * FPS, 2)} for w in words],
            })
            print(f'  {t:6.2f} s  {len(wave) / RATE:4.2f} s  {line["who"]:<9} {line["text"]}')
            t += len(wave) / RATE + GAP
        t += shot.get('hold', HOLD)
        shots.append({'id': shot['id'], 'start': round(shot_start * FPS), 'end': round(t * FPS)})
    # Shots butt up against each other: each ends where the next begins.
    shots[0]['start'] = 0
    for a, b in zip(shots, shots[1:]):
        a['end'] = b['start']
    total = shots[-1]['end']
    track = np.zeros(int(total / FPS * RATE) + RATE, dtype=np.float32)
    for at, wave in pieces:
        start = int(round(at * RATE))
        track[start : start + len(wave)] += wave
    track = track[: int(total / FPS * RATE)]
    os.makedirs(os.path.join(HERE, 'public', 'audio', story_id), exist_ok=True)
    sf.write(os.path.join(HERE, 'public', 'audio', story_id, 'voice.wav'), track, RATE, subtype='PCM_16')
    os.makedirs(os.path.join(HERE, 'src', 'timelines'), exist_ok=True)
    with open(os.path.join(HERE, 'src', 'timelines', f'{story_id}.json'), 'w') as out:
        json.dump({'id': story_id, 'fps': FPS, 'frames': total, 'shots': shots, 'lines': lines}, out, indent=1)
        out.write('\n')
    print(f'  -> {total} frames ({total / FPS:.1f} s), public/audio/{story_id}/voice.wav, src/timelines/{story_id}.json')
