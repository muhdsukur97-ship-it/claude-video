#!/usr/bin/env python3
"""Synthesize a cheerful, royalty-free music bed and the sound effects for the ad.

Music: 112 BPM ukulele-style plucked chords (Karplus-Strong), a marimba melody, soft
kick and shaker, I-V-vi-IV in C major. SFX: pop, sparkle, whoosh, cash 'ding'.
"""
import sys
import numpy as np, wave

SR = 44100
OUT = "public/talbinah/audio"
rng = np.random.default_rng(7)

def write(path, x):
    x = np.clip(x / (np.max(np.abs(x)) + 1e-9) * 0.89, -1, 1)
    st = np.stack([x, x], 1) if x.ndim == 1 else x
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())

def midi(n): return 440 * 2 ** ((n - 69) / 12)

def pluck(freq, dur, bright=0.5):
    n = int(SR * dur); p = int(SR / freq)
    buf = rng.uniform(-1, 1, p)
    out = np.empty(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * (0.994 + 0.005 * bright)
    return out * np.exp(-np.linspace(0, 3.5, n))

def marimba(freq, dur):
    t = np.arange(int(SR * dur)) / SR
    return (np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * freq * 4 * t) * np.exp(-t * 30)) * np.exp(-t * 7)

def kick(dur=0.25):
    t = np.arange(int(SR * dur)) / SR
    f = 50 + 90 * np.exp(-t * 35)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)

def shaker(dur=0.07):
    n = int(SR * dur); x = rng.normal(0, 1, n)
    x = np.diff(np.concatenate([[0], x]))  # crude high-pass
    return x * np.exp(-np.linspace(0, 6, n)) * 0.25

def music(seconds):
    bpm = 112; beat = 60 / bpm
    total = np.zeros(int(SR * (seconds + 2)))
    def add(sig, t, g=1.0):
        i = int(t * SR); total[i:i + len(sig)] += sig[: len(total) - i] * g
    chords = [[60, 64, 67, 72], [55, 62, 67, 71], [57, 64, 69, 72], [53, 60, 65, 69]]  # C G Am F
    melody = [76, 74, 72, 74, 76, 76, 79, None, 74, 72, 71, 72, 74, None, 67, None,
              72, 74, 76, 77, 76, 74, 72, None, 69, 71, 72, 74, 72, None, None, None]
    cache = {}
    beats = int(seconds / beat) + 1
    for b in range(beats):
        t = b * beat; bar = b // 4
        ch = chords[bar % 4]
        # strum on 1 and the "and" of 2 and 3 (island-pop feel)
        for off in ([0, 0.5] if b % 4 in (1, 2) else [0]):
            for k, n in enumerate(ch):
                key = (n, off)
                if key not in cache: cache[key] = pluck(midi(n), 0.9)
                add(cache[key], t + off * beat + k * 0.012, 0.22)
        add(pluck(midi(ch[0] - 24), 0.6, 0.2), t, 0.35 if b % 2 == 0 else 0.2)
        if b % 2 == 0: add(kick(), t, 0.55)
        add(shaker(), t + 0.5 * beat, 0.22); add(shaker(), t, 0.1)
        for half in (0, 1):
            m = melody[(b * 2 + half) % len(melody)]
            if m and b >= 4: add(marimba(midi(m), 0.5), t + half * beat / 2, 0.18)
    x = total[: int(SR * seconds)]
    fade = int(SR * 1.5); x[-fade:] *= np.linspace(1, 0, fade)
    x[: int(SR * 0.05)] *= np.linspace(0, 1, int(SR * 0.05))
    # light stereo width via a tiny delay on the right channel
    r = np.concatenate([np.zeros(int(SR * 0.012)), x])[: len(x)]
    return np.stack([x, 0.85 * x + 0.15 * r], 1)

def pop():
    t = np.arange(int(SR * 0.12)) / SR
    return np.sin(2 * np.pi * np.cumsum(300 + 900 * np.exp(-t * 40)) / SR) * np.exp(-t * 35)

def sparkle():
    x = np.zeros(int(SR * 1.0))
    for i, n in enumerate([84, 88, 91, 96, 100]):
        s = marimba(midi(n), 0.6) * 0.6; j = int(i * 0.06 * SR); x[j:j + len(s)] += s
    return x

def whoosh():
    n = int(SR * 0.45); x = rng.normal(0, 1, n); env = np.sin(np.linspace(0, np.pi, n)) ** 2
    y = np.zeros(n); a = 0.0
    for i in range(n):  # sweeping one-pole low-pass
        c = 0.02 + 0.3 * i / n; a += c * (x[i] - a); y[i] = a
    return y * env

def ding():
    t = np.arange(int(SR * 0.9)) / SR
    return sum(np.sin(2 * np.pi * f * t) * g for f, g in [(1568, 1), (2093, 0.6), (3136, 0.3)]) * np.exp(-t * 5)

if __name__ == "__main__":
    import os; os.makedirs(OUT, exist_ok=True)
    secs = float(sys.argv[1]) if len(sys.argv) > 1 else 30
    import subprocess
    write(f"{OUT}/music.wav", music(secs))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/music.wav", "-af", "lowpass=f=7000",
                    "-c:a", "libmp3lame", "-b:a", "160k", f"{OUT}/music.mp3"], check=True)
    os.remove(f"{OUT}/music.wav")
    for name, f in [("pop", pop), ("sparkle", sparkle), ("whoosh", whoosh), ("ding", ding)]:
        write(f"{OUT}/{name}.wav", f())
    print("ok", secs)
