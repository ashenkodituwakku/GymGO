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


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    write("story.wav", story())
    write("app.wav", app())
    write("end.wav", end_card())
    write("dun.wav", dun())
    write("wahwah.wav", wahwah())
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
    ):
        write(f"{name}.wav", make())
