#!/usr/bin/env python3
"""
The story ads' voices: every line of stories/<id>.json spoken by its
character's voice, with the time of every word, laid end to end into one
track (public/audio/<id>/voice.wav) and a timeline (src/timelines/<id>.json)
that the video is cut to: when each shot starts and ends, and when each line
and each word is said, in frames at 30 fps.

The voices are Kokoro's (Kokoro-82M, Apache 2.0), run on this machine through
kokoro-onnx, from the export that also reports how long each sound lasts
(onnx-community/Kokoro-82M-v1.0-ONNX-timestamped), which is what puts each
caption word on its word.

    pip install kokoro-onnx soundfile
    python3 voice.py [OneMoreSet HowMuch] --models DIR

DIR holds that export's model.onnx, saved as kokoro-timestamped.onnx, and
voices-v1.0.bin (kokoro-onnx's model-files-v1.0 release). The voices are
synthetic: say so where the platform asks (TikTok's AI-generated content label).

A line can say something other than what its caption shows ("say"), for
numbers and addresses read out; its caption's words are then spread over the
spoken ones by length.
"""

import json
import os
import sys

import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro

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

kokoro = Kokoro(os.path.join(models, 'kokoro-timestamped.onnx'), os.path.join(models, 'voices-v1.0.bin'))
session = ort.InferenceSession(os.path.join(models, 'kokoro-timestamped.onnx'), providers=['CPUExecutionProvider'])


def speak(text, voice, speed):
    """The line's audio, and when each of its words starts and ends (seconds)."""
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
    # Trim the quiet either side.
    head = max(0.0, words[0]['start'] - 0.03)
    tail = min(len(wave) / RATE, words[-1]['end'] + 0.1)
    wave = wave[int(head * RATE) : int(tail * RATE)]
    for w in words:
        w['start'] -= head
        w['end'] -= head
    return wave, words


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
            wave, spoken = speak(line.get('say', line['text']), who['voice'], who['speed'])
            wave = level(wave)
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
