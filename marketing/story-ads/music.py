#!/usr/bin/env python3
"""
The story ads' music and sound effects, made from scratch with numpy: no
samples, no loops from anywhere, so nothing to license.

    python3 music.py            writes public/audio/*.wav

  story.wav    the storytime bed: a bouncy marimba-and-pizzicato tune (C Am F G, 100 BPM)
  app.wav      the GymGO part: a brighter four-on-the-floor groove (120 BPM)
  end.wav      the end card: a hit, then a major chord ringing out
  dun.wav      "dun dun DUNNN", for a twist
  wahwah.wav   a sad trombone, for a let-down
  and short effects: whoosh, pop, boom, scratch, ding, buzz, clunk, creak,
  ring, chop, smash, sparkle, tick, news, tap

  For "Chest Day LIVE" and "The Hotel Gym":
  arena.wav    a stadium anthem: stomps, claps, brass stabs, a synth lead (Em C G D, 128 BPM)
  holiday.wav  a sunny steel-drum groove (F Dm Bb C, 112 BPM)
  muzak.wav    lift music (Dm7 G7 Cmaj7 A7, soft vibes and organ)
  spooky.wav   the basement: a low drone, a music box out of tune
  and effects: crowd (a cheer), crowdbed (a murmuring crowd), boo, ooh,
  whistle, airhorn, cricket, boing, firework, seagull, waves, doors, liftding
"""

import os
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public", "audio")
rng = np.random.default_rng(11)


def write(name, signal, peak=0.89):
    if signal.ndim == 1:
        signal = np.stack([signal, signal], axis=1)
    top = np.max(np.abs(signal)) or 1.0
    data = (signal / top * peak * 32767).astype(np.int16)
    with wave.open(os.path.join(OUT, name), "wb") as file:
        file.setnchannels(2)
        file.setsampwidth(2)
        file.setframerate(SR)
        file.writeframes(data.tobytes())
    print(f"  {name}: {len(signal) / SR:.2f} s")


def t_(seconds):
    return np.arange(int(seconds * SR)) / SR


def hz(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def band(signal, low=None, high=None):
    spectrum = np.fft.rfft(signal)
    freqs = np.fft.rfftfreq(len(signal), 1 / SR)
    gain = np.ones_like(freqs)
    if low:
        gain *= 1 / (1 + (low / np.maximum(freqs, 1)) ** 4)
    if high:
        gain *= 1 / (1 + (freqs / high) ** 4)
    return np.fft.irfft(spectrum * gain, len(signal))


def place(track, sound, at):
    start = int(at * SR)
    end = min(len(track), start + len(sound))
    if 0 <= start < len(track):
        track[start:end] += sound[: end - start]


def env(length, attack, decay):
    t = t_(length)
    return np.clip(t / max(attack, 1e-4), 0, 1) * np.exp(-np.maximum(t - attack, 0) / decay)


def saw(freq, length, cutoff, detune=(0,), seed=0):
    """A band-limited saw (harmonics up to `cutoff`); `freq` may be a curve."""
    t = t_(length)
    out = np.zeros(len(t))
    local = np.random.default_rng(seed)
    base = np.full(len(t), freq) if np.isscalar(freq) else freq
    for cents in detune:
        f = base * 2 ** (cents / 1200)
        phase = 2 * np.pi * np.cumsum(f) / SR + local.uniform(0, 2 * np.pi)
        n = 1
        while n * np.max(f) < min(cutoff, SR / 2 - 500):
            out += np.sin(n * phase) / n / (1 + (n * np.max(f) / cutoff) ** 2)
            n += 1
    return out / len(detune)


def reverb(signal, seconds=1.4, mix=0.22):
    t = t_(seconds)
    ir = band(rng.standard_normal(len(t)) * np.exp(-t / (seconds / 5)), low=200, high=7000)
    ir /= np.sqrt(np.sum(ir**2))
    n = len(signal) + len(ir)
    return signal + mix * np.fft.irfft(np.fft.rfft(signal, n) * np.fft.rfft(ir, n), n)[: len(signal)]


def fade_out(signal, seconds):
    n = int(seconds * SR)
    signal[-n:] *= np.linspace(1, 0, n)
    return signal


# --- Drums --------------------------------------------------------------------------------

def kick(soft=1.0):
    t = t_(0.4)
    pitch = 48 + 90 * np.exp(-t / 0.03)
    body = np.sin(2 * np.pi * np.cumsum(pitch) / SR) * np.exp(-t / (0.18 * soft))
    click = band(rng.standard_normal(len(t)), low=1500) * np.exp(-t / 0.004) * 0.3
    return np.tanh(1.5 * (body + click))


def snap():
    t = t_(0.12)
    return band(rng.standard_normal(len(t)), low=1800, high=6500) * np.exp(-t / 0.018) * 0.5


def clap():
    t = t_(0.35)
    noise = band(rng.standard_normal(len(t)), low=900, high=5200)
    shape = sum(np.where(t >= o, np.exp(-np.maximum(t - o, 0) / (0.012 if o < 0.02 else 0.13)), 0) for o in (0.0, 0.011, 0.022))
    return noise * shape * 0.4


def shaker():
    t = t_(0.07)
    return band(rng.standard_normal(len(t)), low=6000) * np.sin(np.pi * t / 0.07) ** 2 * 0.12


def hat(open_=False):
    t = t_(0.25 if open_ else 0.06)
    return band(rng.standard_normal(len(t)), low=7000) * np.exp(-t / (0.07 if open_ else 0.014)) * (0.3 if open_ else 0.2)


# --- Pitched voices -----------------------------------------------------------------------

def marimba(note, length=0.5):
    t = t_(length)
    f = hz(note)
    tone = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.32)
    tone += 0.35 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.05)
    tone += 0.1 * np.sin(2 * np.pi * 9.9 * f * t) * np.exp(-t / 0.015)
    return tone * np.clip(t / 0.002, 0, 1)


def glock(note, length=1.0):
    t = t_(length)
    f = hz(note)
    tone = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.5) + 0.4 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.18) + 0.15 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t / 0.06)
    return tone * np.clip(t / 0.001, 0, 1)


def pizz(note, length=0.32):
    t = t_(length)
    body = saw(hz(note), length, cutoff=900, seed=note) * 0.6 + np.sin(2 * np.pi * hz(note) * t)
    return body * env(length, 0.004, 0.09)


def pluck_chord(notes, length):
    return sum(saw(hz(n), length, cutoff=3200, detune=(-9, 0, 9), seed=n) for n in notes) * env(length, 0.004, 0.16) * 0.55


def pad_chord(notes, length):
    t = t_(length)
    sound = sum(saw(hz(n), length, cutoff=1800, detune=(-12, -4, 4, 12), seed=n + 50) for n in notes)
    return sound * np.clip(t / 0.03, 0, 1) * np.exp(-t / 1.6) * 0.4


def bass_note(note, length):
    t = t_(length)
    return (saw(hz(note), length, cutoff=520, seed=note + 99) + 0.6 * np.sin(2 * np.pi * hz(note) * t)) * env(length, 0.005, 0.18) * 0.55


def brass(note, length, bright=2400, vibrato=0.0):
    t = t_(length)
    f = hz(note) * (1 + vibrato * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.15) / 0.3, 0, 1))
    tone = saw(f, length, cutoff=bright, detune=(-7, 0, 7), seed=note)
    shape = np.clip(t / 0.03, 0, 1) * np.clip((length - t) / 0.08, 0, 1)
    return tone * shape


# --- Music --------------------------------------------------------------------------------

def story(bars=28, bpm=100):
    """The storytime bed: pizzicato walking bass, marimba arpeggios, finger snaps, a glockenspiel tune from bar 9."""
    beat = 60 / bpm
    bar_len = 4 * beat
    length = bars * bar_len + 1.5
    n = int(length * SR)
    bass, keys, tune, drums = (np.zeros(n) for _ in range(4))
    chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]  # C Am F G
    roots = [36, 33, 41, 43]
    walk = [0, 7, 12, 7]
    arp = [0, 2, 1, 2, 0, 2, 1, 2]
    melody = [
        [(76, 1), (79, 1), (84, 1), (79, 1)],
        [(81, 1), (79, 1), (76, 1), (72, 1)],
        [(77, 1), (81, 1), (84, 1), (81, 1)],
        [(79, 1.5), (77, 0.5), (76, 1), (74, 1)],
        [(76, 1), (79, 1), (84, 1), (86, 1)],
        [(88, 1.5), (86, 0.5), (84, 2)],
        [(81, 1), (84, 1), (77, 1), (81, 1)],
        [(79, 2), (74, 1), (79, 1)],
    ]
    k, s, sh = kick(0.7) * 0.7, snap(), shaker()
    for bar in range(bars):
        at = bar * bar_len
        chord, root = chords[bar % 4], roots[bar % 4]
        for b in range(4):
            place(bass, pizz(root + walk[b]), at + b * beat)
        for i, idx in enumerate(arp):
            note = chord[idx] + 12
            place(keys, marimba(note) * (1.0 if i % 2 == 0 else 0.7), at + i * beat / 2)
        if bar >= 8:
            pos = 0.0
            for note, beats in melody[bar % 8]:
                place(tune, glock(note, 1.2), at + pos * beat)
                pos += beats
        place(drums, k, at)
        place(drums, k * 0.8, at + 2.5 * beat)
        for b in (1, 3):
            place(drums, s, at + b * beat)
        for i in range(8):
            place(drums, sh * (1 if i % 2 else 0.6), at + i * beat / 2)
    music = reverb(keys * 0.55 + tune * 0.32, mix=0.25)
    mix = bass * 0.7 + music + drums * 0.8
    return fade_out(mix[: int(bars * bar_len * SR)], 0.02)


def app(bars=16, bpm=120):
    """The GymGO part: brighter, four on the floor, C G Am F."""
    beat = 60 / bpm
    bar_len = 4 * beat
    length = bars * bar_len + 2.0
    n = int(length * SR)
    drums, music, bass = np.zeros(n), np.zeros(n), np.zeros(n)
    pump = np.ones(n)
    chords = [[60, 64, 67, 72], [59, 62, 67, 71], [57, 60, 64, 69], [57, 60, 65, 69]]
    roots = [48, 43, 45, 41]
    k, c, h, ho = kick(), clap(), hat(), hat(True)
    duck = 1 - 0.6 * env(beat, 0.003, 0.11)
    for bar in range(bars):
        at = bar * bar_len
        chord, root = chords[bar % 4], roots[bar % 4]
        for b in range(4):
            place(drums, k, at + b * beat)
            start = int((at + b * beat) * SR)
            pump[start : start + len(duck)] = np.minimum(pump[start : start + len(duck)], duck[: len(pump) - start])
            place(drums, ho if b % 2 else h, at + (b + 0.5) * beat)
            place(bass, bass_note(root, 0.24), at + (b + 0.5) * beat)
        for b in (1, 3):
            place(drums, c, at + b * beat)
        for stab in (0, 1.5, 3, 3.5):
            place(music, pluck_chord(chord, 0.45), at + stab * beat)
        if bar % 4 == 0:
            place(music, pad_chord([x + 12 for x in chord[1:]], bar_len * 4), at)
        for i, note in enumerate([chord[3] + 12, chord[2] + 12, chord[1] + 12, chord[2] + 12] * 2):
            if bar % 2 == 1:
                place(music, glock(note, 0.5) * 0.25, at + i * beat / 2)
    music = reverb(music, mix=0.3)
    mix = drums * 0.9 + (music * 0.85 + bass) * pump
    return fade_out(mix[: int(bars * bar_len * SR)], 0.01)


def hit():
    t = t_(1.6)
    boom = np.sin(2 * np.pi * np.cumsum(38 + 70 * np.exp(-t / 0.08)) / SR) * np.exp(-t / 0.5)
    crash = band(rng.standard_normal(len(t)), low=3000) * np.exp(-t / 0.45) * 0.25
    return np.tanh(1.4 * (boom + crash))


def end_card(seconds=5.0):
    out = np.zeros(int(seconds * SR))
    place(out, kick() * 1.2, 0)
    place(out, hit(), 0)
    place(out, clap(), 0)
    chord = [60, 64, 67, 72, 76]
    place(out, pad_chord(chord, seconds) * 1.6, 0)
    place(out, pluck_chord([x + 12 for x in chord], 1.2) * 1.2, 0)
    for i, note in enumerate([84, 88, 91, 96]):
        place(out, glock(note, 1.5) * 0.5, 0.05 + i * 0.07)
    t = t_(seconds)
    out += np.sin(2 * np.pi * hz(36) * t) * np.exp(-t / 0.9) * 0.6
    return fade_out(reverb(out, seconds=2.2, mix=0.35), 0.6)


def dun():
    """Dun, dun, DUNNN."""
    out = np.zeros(int(3.2 * SR))
    for at, note, length in ((0.0, 55, 0.22), (0.3, 55, 0.22), (0.62, 51, 2.2)):
        stab = sum(brass(x, length, bright=1800) for x in (note - 12, note, note + 7))
        place(out, stab * 0.5, at)
    t = t_(2.4)
    timp = np.sin(2 * np.pi * np.cumsum(55 + 30 * np.exp(-t / 0.05)) / SR) * np.exp(-t / 0.7)
    place(out, timp * 0.9, 0.62)
    return fade_out(reverb(out, seconds=1.8, mix=0.3), 0.4)


def wahwah():
    """The sad trombone: four notes down, the last one wobbling."""
    out = np.zeros(int(3.4 * SR))
    for i, (note, length) in enumerate(((63, 0.5), (62, 0.5), (61, 0.5), (60, 1.6))):
        tone = brass(note - 12, length, bright=1400, vibrato=0.025 if i == 3 else 0.0)
        t = t_(length)
        wah = band(tone, high=900) * (1 - np.clip(t / 0.25, 0, 1)) + tone * np.clip(t / 0.25, 0, 1) * 0.8
        place(out, wah, i * 0.55)
    return fade_out(reverb(out, mix=0.2), 0.3)


# --- Effects ------------------------------------------------------------------------------

def sweep(length, centre):
    """Noise through a band that moves: centre(frac) gives the band's middle."""
    t = t_(length)
    noise = rng.standard_normal(len(t))
    out = np.zeros(len(t))
    block = 1024
    for start in range(0, len(t), block // 2):
        piece = noise[start : start + block]
        if len(piece) < 16:
            break
        c = centre(start / len(t))
        out[start : start + len(piece)] += band(piece, low=c * 0.6, high=c * 1.5) * np.hanning(len(piece))
    return out


def whoosh(length=0.42):
    t = t_(length)
    return sweep(length, lambda f: 500 + 5500 * np.sin(np.pi * f)) * np.sin(np.pi * t / length) ** 1.5


def pop():
    t = t_(0.09)
    f = 700 + 900 * (1 - np.exp(-t / 0.012))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(0.09, 0.002, 0.025)


def tap():
    t = t_(0.05)
    return band(rng.standard_normal(len(t)), low=2000, high=9000) * np.exp(-t / 0.004) + np.sin(2 * np.pi * 1800 * t) * np.exp(-t / 0.012) * 0.4


def scratch():
    """A record scratch: two strokes of the hand, back and forth."""
    length = 0.5
    t = t_(length)
    speed = np.concatenate([np.linspace(1.6, -1.2, len(t) // 2), np.linspace(-1.2, 0.2, len(t) - len(t) // 2)])
    pos = np.cumsum(np.abs(speed)) / SR
    tone = saw(220 * (0.4 + np.abs(speed)), length, cutoff=5000, seed=3) * 0.5
    noise = band(rng.standard_normal(len(t)), low=800, high=6000) * 0.6
    grit = np.sin(2 * np.pi * pos * 60)
    shape = np.clip(np.abs(speed) / 1.6, 0, 1) * np.clip((length - t) / 0.05, 0, 1)
    return (tone + noise) * (0.6 + 0.4 * grit) * shape


def ding(note=93):
    return glock(note, 1.6) + glock(note + 7, 1.6) * 0.4


def buzz():
    t = t_(0.7)
    tone = np.sign(np.sin(2 * np.pi * 98 * t)) + np.sign(np.sin(2 * np.pi * 104 * t))
    return band(tone, high=2500) * np.clip((0.7 - t) / 0.05, 0, 1) * np.clip(t / 0.005, 0, 1) * 0.4


def clunk():
    """A big light switch, and the hall going dark."""
    t = t_(1.2)
    thump = np.sin(2 * np.pi * np.cumsum(60 + 80 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.15)
    click = band(rng.standard_normal(len(t)), low=2000) * np.exp(-t / 0.006) * 0.8
    hum = np.sin(2 * np.pi * 100 * t) * np.exp(-t / 0.25) * 0.2
    return reverb(thump + click + hum, seconds=1.6, mix=0.5)


def creak():
    """Wood (or steel) under protest: a slow train of clicks bending in pitch."""
    length = 1.1
    out = np.zeros(int(length * SR))
    at = 0.0
    i = 0
    while at < length - 0.05:
        rate = 0.012 + 0.02 * np.sin(np.pi * at / length)
        t = t_(0.02)
        f = 900 - 500 * (at / length)
        grain = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.004) + band(rng.standard_normal(len(t)), low=600, high=3000) * np.exp(-t / 0.003) * 0.5
        place(out, grain, at)
        at += rate
        i += 1
    return reverb(out * np.sin(np.pi * t_(length) / length), mix=0.2)


def ring():
    """A phone ringing twice."""
    out = np.zeros(int(2.4 * SR))
    for at in (0.0, 1.2):
        t = t_(0.9)
        tone = (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 20 * t)))
        place(out, tone * np.clip((0.9 - t) / 0.02, 0, 1) * 0.4, at)
    return out


def chop(seconds=3.2):
    """Helicopter blades."""
    t = t_(seconds)
    noise = band(rng.standard_normal(len(t)), low=60, high=900)
    beats = np.maximum(np.sin(2 * np.pi * 11 * t), 0) ** 6
    rumble = np.sin(2 * np.pi * 42 * t) * 0.3
    shape = np.clip(t / 0.6, 0, 1) * np.clip((seconds - t) / 0.6, 0, 1)
    return (noise * (0.25 + beats) + rumble) * shape


def smash():
    t = t_(1.2)
    out = band(rng.standard_normal(len(t)), low=2500) * np.exp(-t / 0.12) * 0.8
    for i in range(24):
        f = 2500 + rng.uniform(0, 6000)
        start = rng.uniform(0, 0.5)
        tt = np.maximum(t - start, 0)
        out += np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.06) * (t >= start) * 0.15
    out += np.sin(2 * np.pi * np.cumsum(50 + 60 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.12) * 0.6
    return reverb(out, mix=0.25)


def sparkle():
    out = np.zeros(int(1.6 * SR))
    for i, note in enumerate([84, 88, 91, 96, 100, 103]):
        place(out, glock(note, 1.0) * 0.5, i * 0.05)
    return reverb(out, mix=0.3)


def tick(seconds=4.0, rate=6.0):
    """A clock running far too fast."""
    out = np.zeros(int(seconds * SR))
    t = t_(0.03)
    for i in range(int(seconds * rate)):
        f = 2600 if i % 2 else 1900
        place(out, np.sin(2 * np.pi * f * t) * np.exp(-t / 0.004) * 0.6, i / rate)
    return out


def news():
    """A newsroom sting: brass fanfare over a hit."""
    out = np.zeros(int(2.6 * SR))
    place(out, hit() * 0.8, 0)
    for at, notes, length in ((0.0, (55, 62, 67), 0.18), (0.2, (55, 62, 67), 0.18), (0.42, (58, 65, 70), 1.4)):
        place(out, sum(brass(x, length, bright=3000) for x in notes) * 0.35, at)
    return fade_out(reverb(out, mix=0.3), 0.4)


def boom():
    return hit()


# --- Chest Day LIVE, The Hotel Gym ----------------------------------------------------------

def stomp():
    """A big stadium stomp: a low thud and a slap of air."""
    t = t_(0.35)
    body = np.sin(2 * np.pi * (60 + 50 * np.exp(-t / 0.03)) * t) * env(0.35, 0.002, 0.12)
    slap = band(rng.standard_normal(len(t)), 300, 2500) * env(0.35, 0.001, 0.04)
    return body * 0.9 + slap * 0.5


def lead(note, length, bright=3200):
    """A bright detuned synth lead."""
    t = t_(length)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.15) / 0.2, 0, 1)
    return saw(hz(note) * vib, length, bright, detune=(-9, 0, 9), seed=note) * env(length, 0.01, length * 0.9)


def arena(bars=46, bpm=128):
    """A stadium anthem, made up: stomp stomp clap, brass stabs on Em C G D, a lead from bar 9, a build every 8."""
    beat = 60 / bpm
    bar_len = 4 * beat
    n = int((bars * bar_len + 2) * SR)
    drums, stabs, tune, bass = (np.zeros(n) for _ in range(4))
    chords = [[64, 67, 71], [60, 64, 67], [55, 59, 62], [62, 66, 69]]
    roots = [40, 36, 43, 38]
    phrases = [
        [(76, 0.5), (76, 0.5), (79, 1), (76, 0.5), (74, 0.5), (71, 1)],
        [(72, 1), (74, 0.5), (76, 1.5), (79, 1)],
        [(74, 0.5), (74, 0.5), (79, 1), (81, 1), (79, 1)],
        [(78, 1.5), (76, 0.5), (74, 2)],
    ]
    st, c, h, k = stomp(), clap(), hat(), kick()
    for bar in range(bars):
        at = bar * bar_len
        chord, root = chords[bar % 4], roots[bar % 4]
        place(drums, st, at)
        place(drums, st, at + beat)
        place(drums, c * 1.2, at + 2 * beat)
        if bar >= 4:
            for b in range(4):
                place(drums, k * 0.8, at + b * beat)
                place(drums, h * 0.6, at + (b + 0.5) * beat)
        for i, off in enumerate((0, 0.75, 1.5, 2.5, 3.0)):
            place(stabs, sum(brass(x, 0.22 if i < 4 else 0.6, bright=3400) for x in chord) * (0.9 if i == 0 else 0.6), at + off * beat)
        for b in range(8):
            place(bass, bass_note(root + (12 if b % 2 else 0), 0.2), at + b * beat / 2)
        if bar >= 8:
            pos = 0.0
            for note, beats in phrases[bar % 4]:
                place(tune, lead(note, beats * beat * 0.95), at + pos * beat)
                pos += beats
        if bar % 8 == 7:
            t = t_(bar_len)
            riser = band(rng.standard_normal(len(t)), 800, 9000) * (t / bar_len) ** 2
            place(drums, riser * 0.5, at)
    mix = drums * 0.85 + reverb(stabs * 0.42 + tune * 0.3, mix=0.28) + bass * 0.65
    return fade_out(mix[: int(bars * bar_len * SR)], 0.02)


def steel(note, length=0.6):
    """A steel drum: a struck tone with a bright inharmonic overtone."""
    t = t_(length)
    f = hz(note)
    tone = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.15) + 0.3 * np.sin(2 * np.pi * f * 3.02 * t) * np.exp(-t / 0.08)
    return tone * env(length, 0.003, 0.35)


def holiday(bars=24, bpm=112):
    """A sunny, made-up holiday groove: steel drums, a bouncing bass, shakers and a clave."""
    beat = 60 / bpm
    bar_len = 4 * beat
    n = int((bars * bar_len + 2) * SR)
    drums, keys, bass = np.zeros(n), np.zeros(n), np.zeros(n)
    chords = [[65, 69, 72], [62, 65, 69], [58, 62, 65], [60, 64, 67]]
    roots = [41, 38, 46, 48]
    tune = [[77, 81, 84, 81], [79, 77, 74, 77], [74, 77, 82, 81], [79, 76, 72, 76]]
    k, sh, sn = kick(0.8), shaker(), snap()
    for bar in range(bars):
        at = bar * bar_len
        chord, root = chords[bar % 4], roots[bar % 4]
        for b in range(4):
            place(drums, k * 0.7, at + b * beat)
        for i in range(8):
            place(drums, sh * (1 if i % 2 else 0.5), at + i * beat / 2)
        for off in (0, 1.5, 3):
            place(drums, sn * 0.5, at + off * beat)
        for off, step in ((0, 0), (1.5, 12), (2, 7), (3, 12), (3.5, 7)):
            place(bass, bass_note(root + step, 0.22), at + off * beat)
        for off in (0.5, 1.5, 2.5, 3.5):
            place(keys, sum(steel(x, 0.4) for x in chord) * 0.3, at + off * beat)
        if bar >= 4:
            for i, note in enumerate(tune[bar % 4]):
                place(keys, steel(note + 12, 0.7) * 0.6, at + i * beat)
                if bar % 2:
                    place(keys, steel(note + 12, 0.4) * 0.3, at + (i + 0.5) * beat)
    mix = drums * 0.8 + reverb(keys, mix=0.25) * 0.8 + bass * 0.7
    return fade_out(mix[: int(bars * bar_len * SR)], 0.02)


def muzak(seconds=9.0):
    """Lift music: a soft organ, vibes noodling, everything a bit muffled."""
    n = int(seconds * SR)
    out = np.zeros(n)
    beat = 60 / 92
    chords = [[62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71], [57, 61, 64, 67]]
    for bar in range(int(seconds / (4 * beat)) + 1):
        chord = chords[bar % 4]
        at = bar * 4 * beat
        organ = sum(np.sin(2 * np.pi * hz(x) * t_(4 * beat)) + 0.3 * np.sin(4 * np.pi * hz(x) * t_(4 * beat)) for x in chord) * env(4 * beat, 0.08, 6)
        place(out, organ * 0.12, at)
        for i, x in enumerate([chord[3] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24]):
            place(out, glock(x, 0.9) * 0.35, at + i * beat)
    return fade_out(band(reverb(out, mix=0.3), 150, 3200), 0.5)


def spooky(seconds=7.0):
    """The basement: a low drone that breathes, and a music box slightly out of tune."""
    t = t_(seconds)
    drone = saw(hz(38) * (1 + 0.003 * np.sin(2 * np.pi * 0.3 * t)), seconds, 600, detune=(-12, 0, 14))
    drone = band(drone, 40, 500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.25 * t))
    box = np.zeros(len(t))
    for i, note in enumerate([84, 83, 79, 84, 86, 80, 79, 77, 76]):
        place(box, glock(note + 0.3 * np.sin(i), 1.4) * 0.5, 0.4 + i * 0.62)
    return fade_out(reverb(drone * 0.8 + box, seconds=2.4, mix=0.4), 0.6)


def voices(seconds, pitch, spread, vowel, count=40, seed=3, glide=0.0):
    """Many voices at once: detuned buzzes through one vowel's formants."""
    local = np.random.default_rng(seed)
    t = t_(seconds)
    out = np.zeros(len(t))
    for i in range(count):
        f = pitch * 2 ** (local.uniform(-spread, spread) / 12) * (1 + glide * t / seconds)
        wobble = 1 + 0.01 * np.sin(2 * np.pi * local.uniform(3, 6) * t + local.uniform(0, 6))
        start = local.uniform(0, 0.25)
        out += saw(f * wobble, seconds, 3000, seed=seed * 100 + i) * np.clip((t - start) / 0.3, 0, 1)
    shaped = sum(band(out, fc * 0.8, fc * 1.25) * g for fc, g in vowel)
    return shaped / count


def crowd(seconds=5.0):
    """A stadium cheer: a roar of voices and air, a few whoops riding over it."""
    t = t_(seconds)
    swell = np.clip(t / 0.25, 0, 1) * np.exp(-np.maximum(t - 1.2, 0) / 2.2)
    air = band(rng.standard_normal(len(t)), 300, 4500) * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * t))
    roar = voices(seconds, 260, 6, [(700, 1.0), (1200, 0.7), (2600, 0.3)], count=30, seed=5)
    whoops = np.zeros(len(t))
    for i in range(10):
        at = rng.uniform(0.1, seconds - 1.2)
        tt = t_(0.7)
        f = rng.uniform(500, 900) * (1 + 0.6 * np.sin(np.pi * tt / 0.7))
        whoops[int(at * SR) : int(at * SR) + len(tt)] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.7) * 0.25
    return reverb((air * 0.6 + roar * 3 + whoops) * swell, seconds=1.8, mix=0.35)


def crowdbed(seconds=24.0):
    """A full stadium between plays: murmur, the odd clap and shout."""
    t = t_(seconds)
    murmur = band(rng.standard_normal(len(t)), 200, 2500) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.17 * t) * np.sin(2 * np.pi * 0.06 * t))
    talk = voices(seconds, 180, 8, [(500, 1.0), (1500, 0.5)], count=16, seed=9) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.4 * t))
    claps = np.zeros(len(t))
    for _ in range(int(seconds * 6)):
        place(claps, clap() * rng.uniform(0.05, 0.2), rng.uniform(0, seconds - 0.3))
    out = reverb(murmur * 0.5 + talk * 2 + claps, seconds=2.2, mix=0.4)
    fade = int(0.5 * SR)
    out[:fade] *= np.linspace(0, 1, fade)
    return fade_out(out, 0.5)


def boo(seconds=3.0):
    """A stadium booing: low 'ooo' voices, sagging."""
    t = t_(seconds)
    out = voices(seconds, 150, 4, [(330, 1.0), (750, 0.5)], count=36, seed=7, glide=-0.12)
    return reverb(out * np.clip(t / 0.3, 0, 1) * np.exp(-np.maximum(t - 1.8, 0) / 0.6), seconds=1.8, mix=0.35)


def ooh(seconds=2.2):
    """A crowd's 'ooooh', rising."""
    t = t_(seconds)
    out = voices(seconds, 220, 5, [(400, 1.0), (850, 0.5)], count=36, seed=8, glide=0.22)
    return reverb(out * np.clip(t / 0.25, 0, 1) * np.exp(-np.maximum(t - 1.2, 0) / 0.5), seconds=1.8, mix=0.35)


def whistle():
    """A referee's whistle: two short blasts and a long one, with the pea's rattle."""
    out = np.zeros(int(1.9 * SR))
    for at, length in ((0.0, 0.16), (0.24, 0.16), (0.52, 1.0)):
        t = t_(length)
        trill = 1 + 0.5 * np.sign(np.sin(2 * np.pi * 34 * t))
        f = 2950 * (1 + 0.01 * np.sin(2 * np.pi * 34 * t))
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * trill + 0.15 * band(rng.standard_normal(len(t)), 2000, 6000)
        place(out, tone * env(length, 0.01, length * 2) * np.clip((length - t) / 0.03, 0, 1), at)
    return out


def airhorn():
    """A stadium air horn: a fat, gritty chord, three blasts."""
    out = np.zeros(int(1.8 * SR))
    for at, length in ((0.0, 0.25), (0.32, 0.25), (0.64, 1.0)):
        t = t_(length)
        tone = sum(saw(hz(x) * (1 + 0.01 * np.exp(-t / 0.05)), length, 5000, seed=x) for x in (58, 62, 65, 70))
        place(out, np.tanh(tone * 1.6) * np.clip(t / 0.01, 0, 1) * np.clip((length - t) / 0.04, 0, 1), at)
    return out * 0.7


def cricket():
    """Crickets in the silence: chirps in threes."""
    out = np.zeros(int(2.4 * SR))
    for group in range(4):
        for i in range(3):
            t = t_(0.05)
            place(out, np.sin(2 * np.pi * 4300 * t) * np.sin(np.pi * t / 0.05) * 0.6, 0.1 + group * 0.55 + i * 0.075)
    return reverb(out, mix=0.15)


def boing():
    """A spring: a tone that wobbles up and settles."""
    t = t_(0.9)
    f = 180 + 220 * (1 - np.exp(-t / 0.08)) + 60 * np.sin(2 * np.pi * 9 * t) * np.exp(-t / 0.25)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(0.9, 0.005, 0.35)


def firework():
    """A firework: the whistle up, the bang, the crackle."""
    out = np.zeros(int(2.6 * SR))
    t = t_(0.7)
    place(out, np.sin(2 * np.pi * np.cumsum(900 + 1400 * t) / SR) * 0.2 * np.sin(np.pi * t / 0.7), 0)
    place(out, hit() * 0.9, 0.7)
    for _ in range(90):
        click = band(rng.standard_normal(int(0.01 * SR)), 1500, 9000) * rng.uniform(0.05, 0.25)
        place(out, click, 0.8 + rng.exponential(0.35))
    return reverb(out, seconds=2.0, mix=0.35)


def seagull():
    """A seagull's laugh: nasal squawks, falling."""
    out = np.zeros(int(1.4 * SR))
    for i, at in enumerate((0.0, 0.26, 0.48, 0.68)):
        length = 0.22 if i < 3 else 0.4
        t = t_(length)
        f = (1350 - 300 * t / length) * (1 - 0.06 * i)
        tone = saw(f, length, 6000, seed=i)
        tone = band(tone, 900, 4000) * env(length, 0.01, length * 0.6)
        place(out, tone, at)
    return reverb(out, mix=0.2)


def waves(seconds=12.0):
    """The sea on a beach: wash in, wash out."""
    t = t_(seconds)
    swell = 0.35 + 0.65 * np.clip(np.sin(2 * np.pi * t / 5.5) ** 2, 0, 1)
    out = band(rng.standard_normal(len(t)), 150, 3500) * swell
    fade = int(0.6 * SR)
    out[:fade] *= np.linspace(0, 1, fade)
    return fade_out(out, 0.6)


def doors():
    """Lift doors sliding open, then the bump of them stopping."""
    t = t_(1.0)
    slide = band(rng.standard_normal(len(t)), 120, 1200) * np.sin(np.pi * t / 1.0) * 0.6
    out = np.zeros(int(1.3 * SR))
    place(out, slide, 0)
    place(out, clunk() * 0.5, 0.95)
    return out


def liftding():
    """The lift arriving: two notes, down."""
    out = np.zeros(int(1.8 * SR))
    place(out, glock(88, 1.4), 0)
    place(out, glock(84, 1.4), 0.32)
    return reverb(out, mix=0.3)


def flat(seconds=44.0, bpm=116):
    """The flat reels' bed: a light, even groove that stays under a voice."""
    beat = 60 / bpm
    bars = int(seconds / (4 * beat)) + 1
    track = np.zeros(int((bars * 4 * beat + 2) * SR), dtype=np.float32)
    chords = [(60, 64, 67, 71), (57, 60, 64, 67), (53, 57, 60, 64), (55, 59, 62, 65)]
    for bar in range(bars):
        chord = chords[bar % 4]
        for b in range(4):
            at = (bar * 4 + b) * beat
            place(track, kick(0.6), at)
            place(track, shaker() * 0.5, at + beat / 2)
            if b % 2:
                place(track, snap() * 0.5, at)
        place(track, bass_note(chord[0] - 24, beat * 1.4) * 0.6, bar * 4 * beat)
        place(track, bass_note(chord[0] - 24, beat * 0.8) * 0.5, (bar * 4 + 2.5) * beat)
        for k, step in enumerate((0.5, 1.5, 2.25, 3.5)):
            place(track, marimba(chord[k] + 12) * 0.35, (bar * 4 + step) * beat)
    return fade_out(track[: int(seconds * SR)], 1.0)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    write("story.wav", story())
    write("app.wav", app())
    write("end.wav", end_card())
    write("dun.wav", dun())
    write("wahwah.wav", wahwah())
    write("arena.wav", arena())
    write("holiday.wav", holiday())
    write("muzak.wav", muzak())
    write("spooky.wav", spooky())
    write("flat.wav", flat())
    for name, make in (
        ("whoosh", whoosh),
        ("pop", pop),
        ("tap", tap),
        ("boom", boom),
        ("scratch", scratch),
        ("ding", ding),
        ("buzz", buzz),
        ("clunk", clunk),
        ("creak", creak),
        ("ring", ring),
        ("chop", chop),
        ("smash", smash),
        ("sparkle", sparkle),
        ("tick", tick),
        ("news", news),
        ("crowd", crowd),
        ("crowdbed", crowdbed),
        ("boo", boo),
        ("ooh", ooh),
        ("whistle", whistle),
        ("airhorn", airhorn),
        ("cricket", cricket),
        ("boing", boing),
        ("firework", firework),
        ("seagull", seagull),
        ("waves", waves),
        ("doors", doors),
        ("liftding", liftding),
    ):
        write(f"{name}.wav", make())
