#!/usr/bin/env python3
"""
The voiceover for the launch ads that have one: each line of voice/<id>.json
spoken by Kokoro (an open text-to-speech model, Apache 2.0, run on this
machine), trimmed, levelled, and placed on its frame, into one track,
public/audio/voice/<id>.wav, which src/Ad.tsx plays from frame 0.

A line that would run into the next is spoken a little faster, up to 1.3x;
past that it fails, and the line wants fewer words.

    pip install kokoro-onnx soundfile
    python3 voice.py [Notes] --models DIR

DIR holds Kokoro's kokoro-v1.0.onnx and voices-v1.0.bin (from the
kokoro-onnx project's model-files-v1.0 release). The voice is synthetic:
say so where the platform asks (TikTok's AI-generated content label), or
record your own over the NotesNoVoice cut.
"""

import json
import os
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30
GAP = 4  # frames of quiet, at least, before the next line
FASTEST = 1.3

args = [a for a in sys.argv[1:] if not a.startswith('--')]
models = sys.argv[sys.argv.index('--models') + 1] if '--models' in sys.argv else HERE
if models in args:
    args.remove(models)
ids = args or ['Notes']
kokoro = Kokoro(os.path.join(models, 'kokoro-v1.0.onnx'), os.path.join(models, 'voices-v1.0.bin'))


def speak(text, voice, speed):
    samples, rate = kokoro.create(text, voice=voice, speed=speed, lang='en-us')
    samples = np.asarray(samples, dtype=np.float32)
    # Trim the quiet either side, keeping a breath of it.
    loud = np.where(np.abs(samples) > 0.01)[0]
    if len(loud):
        samples = samples[max(0, loud[0] - int(0.02 * rate)) : loud[-1] + int(0.06 * rate)]
    return samples, rate


def level(samples):
    """Every line at the same loudness (RMS of its spoken part), peaks kept under -3 dBFS."""
    voiced = samples[np.abs(samples) > 0.02]
    rms = np.sqrt(np.mean(voiced**2)) if len(voiced) else 1
    samples = samples * (0.16 / rms)
    peak = np.max(np.abs(samples))
    if peak > 0.7:
        samples = samples * (0.7 / peak)
    fade = min(240, len(samples) // 4)
    samples[:fade] *= np.linspace(0, 1, fade)
    samples[-fade:] *= np.linspace(1, 0, fade)
    return samples


for ad in ids:
    script = json.load(open(os.path.join(HERE, 'voice', f'{ad}.json')))
    lines = script['lines']
    rate = 24000
    placed = []
    print(f'{ad}: {len(lines)} lines, {script["voice"]}')
    for i, line in enumerate(lines):
        room = (lines[i + 1]['at'] - line['at'] - GAP) / FPS if i + 1 < len(lines) else None
        speed = line.get('speed', script['speed'])
        while True:
            samples, rate = speak(line['text'], script['voice'], speed)
            seconds = len(samples) / rate
            if room is None or seconds <= room:
                break
            if speed >= FASTEST:
                sys.exit(f'  "{line["text"]}" takes {seconds:.2f} s at {speed:.2f}x; it has {room:.2f} s. Cut a few words.')
            speed = round(speed + 0.05, 2)
        placed.append((line['at'], level(samples)))
        spare = f'{room - seconds:+.2f} s' if room is not None else ''
        print(f'  {line["at"] / FPS:5.2f} s  {seconds:4.2f} s  {speed:.2f}x  {spare:>8}  {line["text"]}')
    end = max(int(at / FPS * rate) + len(samples) for at, samples in placed) + rate // 2
    track = np.zeros(end, dtype=np.float32)
    for at, samples in placed:
        start = int(round(at / FPS * rate))
        track[start : start + len(samples)] += samples
    out = os.path.join(HERE, 'public', 'audio', 'voice')
    os.makedirs(out, exist_ok=True)
    sf.write(os.path.join(out, f'{ad}.wav'), track, rate, subtype='PCM_16')
    print(f'  -> public/audio/voice/{ad}.wav ({end / rate:.1f} s)')
