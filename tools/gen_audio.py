"""Build the full soundtrack (VO + SFX + ambience + music) and the lip-sync data.

Outputs:
  build/audio.wav      48 kHz stereo master
  web/lipsync.json     per-line mouth envelope (fps of the timeline) + subtitle segments
All sound effects and music are synthesised here (no external samples).
"""
import json, os
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(ROOT, "web", "timeline.json")))
META = json.load(open(os.path.join(ROOT, "build", "vo", "durations.json")))
SR = 48000
N = int(TL["duration"] * SR)
rs = np.random.default_rng(7)

def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)
def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)
def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x)
def env(n, a, d, curve=4.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) * curve / max(d, 1e-4))
    return e
def tt(sec): return np.arange(int(sec * SR)) / SR
def noise(sec): return rs.standard_normal(int(sec * SR))

# ------------------------------------------------------------------ SFX
def sfx_duss():
    t = tt(1.4)
    f = 55 + 70 * np.exp(-t * 18)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5.5)
    thud = lp(noise(1.4), 300) * np.exp(-t * 14) * 2.5
    rustle = bp(noise(1.4), 1500, 6000) * np.exp(-t * 7) * 0.35
    x = body * 1.2 + thud + rustle
    return x / np.abs(x).max() * 0.95

def sfx_whoosh(d=0.55):
    t = tt(d)
    n = noise(d)
    sweep = np.sin(np.pi * t / d) ** 2
    x = bp(n, 400, 5000) * sweep
    return x / np.abs(x).max() * 0.45

def sfx_click():
    t = tt(0.06)
    x = (np.sin(2 * np.pi * 2400 * t) + 0.5 * noise(0.06)) * np.exp(-t * 160)
    t2 = tt(0.05)
    x2 = np.sin(2 * np.pi * 1700 * t2) * np.exp(-t2 * 200)
    out = np.zeros(int(0.12 * SR)); out[:len(x)] += x; out[int(0.045 * SR):int(0.045 * SR) + len(x2)] += x2 * 0.7
    return out * 0.5

def sfx_door():
    t = tt(0.9)
    creak = np.sin(2 * np.pi * (300 + 120 * np.sin(t * 9)) * t) * bp(noise(0.9), 200, 2000) * 0.25
    x = creak * np.sin(np.pi * t / 0.9)
    return x * 0.8

def sfx_cardoor():
    a = np.zeros(int(1.0 * SR))
    c = sfx_click() * 1.4; a[:len(c)] += c
    t = tt(0.5)
    swish = bp(noise(0.5), 300, 2500) * np.sin(np.pi * t / 0.5) * 0.15
    a[int(0.15 * SR):int(0.15 * SR) + len(swish)] += swish
    return a

def sfx_powerup():
    t = tt(1.2)
    f = 180 + 900 * (1 - np.exp(-t * 4))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.5) * 0.25
    x += bp(noise(1.2), 2000, 9000) * np.exp(-t * 5) * 0.12
    shimmer = sum(np.sin(2 * np.pi * fr * t) * np.exp(-t * 3) for fr in (1318, 1760, 2637)) * 0.06
    return x + shimmer

def sfx_ding():
    t = tt(1.6)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in ((1568, 0.5, 3), (3136, 0.25, 5), (2093, 0.3, 4), (4704, 0.08, 7)))
    return x * 0.55

def sfx_chime():
    out = np.zeros(int(1.2 * SR))
    for i, f in enumerate((1046, 1318, 1568)):
        t = tt(0.9)
        x = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 5) * 0.3
        o = int(i * 0.09 * SR); out[o:o + len(x)] += x
    return out

def sfx_plug():
    t = tt(0.08)
    x = (bp(noise(0.08), 1500, 8000) * 0.8 + np.sin(2 * np.pi * 900 * t)) * np.exp(-t * 90)
    return x * 0.6

def sfx_pop():
    t = tt(0.25)
    f = 300 + 900 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 18) * 0.5

def sfx_sparkle():
    out = np.zeros(int(1.6 * SR))
    for i in range(9):
        f = 2000 + rs.random() * 3000
        t = tt(0.4)
        x = np.sin(2 * np.pi * f * t) * np.exp(-t * 14) * 0.12
        o = int(i * 0.11 * SR); out[o:o + len(x)] += x
    return out

def sfx_leaves():
    t = tt(0.8)
    return bp(noise(0.8), 1200, 7000) * (np.sin(np.pi * t / 0.8) ** 2) * (0.6 + 0.4 * np.sin(t * 40)) * 0.3

def sfx_step(soft=1.0):
    t = tt(0.18)
    x = lp(noise(0.18), 900) * np.exp(-t * 35) * 0.9 + bp(noise(0.18), 1500, 5000) * np.exp(-t * 25) * 0.25
    return x * 0.45 * soft

def sfx_rain(d):
    t = tt(d)
    x = bp(noise(d), 800, 9000) * 0.18
    # droplets ticks
    for _ in range(int(d * 40)):
        o = rs.integers(0, len(x) - 2000)
        tk = np.sin(2 * np.pi * (3000 + rs.random() * 2500) * tt(0.02)) * np.exp(-tt(0.02) * 300) * 0.25
        x[o:o + len(tk)] += tk
    fade = np.minimum(1, np.minimum(t / 0.3, (d - t) / 0.4))
    return x * fade

# ------------------------------------------------------------------ ambience
def crickets(sec, seed=0):
    r = np.random.default_rng(seed)
    t = np.arange(int(sec * SR)) / SR
    out = np.zeros_like(t)
    for k in range(5):
        f = 4200 + r.random() * 1500
        rate = 18 + r.random() * 10
        chirp_on = (np.sin(2 * np.pi * rate * t + r.random() * 6) > 0.2).astype(float)
        burst = (np.sin(2 * np.pi * (0.6 + r.random() * 0.5) * t + r.random() * 6) > 0.1).astype(float)
        g = lp(chirp_on * burst, 60, 1)
        out += np.sin(2 * np.pi * f * t) * g * (0.012 + r.random() * 0.01)
    out += bp(r.standard_normal(len(t)), 150, 600) * 0.004  # night air
    return out

# ------------------------------------------------------------------ music
NOTE = lambda n: 440 * 2 ** ((n - 69) / 12)
def pluck(f, d=0.5, bright=1.0):
    t = tt(d)
    x = (np.sin(2 * np.pi * f * t) + 0.45 * bright * np.sin(4 * np.pi * f * t) * np.exp(-t * 8) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 14))
    return x * np.exp(-t * 7) * np.minimum(1, t / 0.004)
def marimba(f, d=0.6):
    t = tt(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 6) + 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 22)
    return x * np.minimum(1, t / 0.002)
def bass(f, d=0.4):
    t = tt(d)
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return x * np.exp(-t * 4) * np.minimum(1, t / 0.01)
def kick():
    t = tt(0.3); f = 50 + 120 * np.exp(-t * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12)
def hat():
    t = tt(0.06); return hp(noise(0.06), 7000) * np.exp(-t * 70) * 0.35
def snap():
    t = tt(0.15); return bp(noise(0.15), 1200, 5000) * np.exp(-t * 35) * 0.6

def music_sneaky(sec):
    """tip-toe pizzicato in D minor, 104 bpm"""
    out = np.zeros(int(sec * SR) + SR)
    beat = 60 / 104
    mel = [62, None, 65, None, 69, 68, 67, None, 62, None, 65, None, 64, 62, 61, None]
    bl = [38, 45, 38, 45, 43, 50, 45, 40]
    i = 0
    while i * beat / 2 < sec:
        t0 = int(i * beat / 2 * SR)
        n = mel[i % 16]
        if n is not None:
            x = pluck(NOTE(n), 0.35, 0.6) * 0.09
            out[t0:t0 + len(x)] += x[:len(out) - t0]
        if i % 2 == 0:
            x = pluck(NOTE(bl[(i // 2) % 8]), 0.4, 0.3) * 0.12
            out[t0:t0 + len(x)] += x[:len(out) - t0]
        if i % 4 == 2:
            x = snap() * 0.08; out[t0:t0 + len(x)] += x[:len(out) - t0]
        i += 1
    return out[:int(sec * SR)]

def music_upbeat(sec):
    """bright, playful ad groove in G major, 116 bpm (marimba + bass + light drums)"""
    out = np.zeros(int(sec * SR) + SR)
    beat = 60 / 116
    prog = [(55, [67, 71, 74]), (52, [64, 67, 71]), (48, [64, 67, 72]), (50, [66, 69, 74])]
    mel = [79, None, 76, 74, None, 76, 79, None, 81, 79, 76, None, 74, None, 71, None]
    i = 0
    while i * beat / 2 < sec:
        t0 = int(i * beat / 2 * SR)
        bar = (i // 8) % 4
        root, chord = prog[bar]
        if i % 2 == 0:
            x = kick() * 0.22 if (i % 4 == 0) else snap() * 0.1
            out[t0:t0 + len(x)] += x[:len(out) - t0]
            x = bass(NOTE(root - 12 + (7 if i % 8 == 4 else 0)), 0.45) * 0.17
            out[t0:t0 + len(x)] += x[:len(out) - t0]
        x = hat() * (0.25 if i % 2 else 0.15); out[t0:t0 + len(x)] += x[:len(out) - t0]
        cn = chord[(i // 1) % 3]
        x = marimba(NOTE(cn), 0.4) * 0.05; out[t0:t0 + len(x)] += x[:len(out) - t0]
        n = mel[i % 16]
        if n is not None and (i // 16) % 2 == 1:
            x = marimba(NOTE(n - 12 + 12), 0.5) * 0.06; out[t0:t0 + len(x)] += x[:len(out) - t0]
        i += 1
    return out[:int(sec * SR)]

# ------------------------------------------------------------------ mix
L = np.zeros(N); R = np.zeros(N)
def place(x, t, gain=1.0, pan=0.0):
    o = int(t * SR)
    if o >= N: return
    x = x[:N - o] * gain
    L[o:o + len(x)] += x * np.sqrt((1 - pan) / 2) * 1.414
    R[o:o + len(x)] += x * np.sqrt((1 + pan) / 2) * 1.414

# ambience: crickets outdoors (quiet indoors), keep through whole outdoor part
amb = crickets(TL["duration"], 3)
amb_gain = np.ones(N) * 1.0
ti = np.arange(N) / SR
amb_gain[ti < 9.6] = 0.35
amb_gain[(ti > 41.8) & (ti < 54.6)] *= 0.4   # studio product shots: softer
amb_gain[(ti > 57.0) & (ti < 65.6)] *= 0.4
amb_gain[ti > 82.0] *= 0.3
L += amb * amb_gain; R += np.roll(amb, 500) * amb_gain
# indoor ceiling fan hum
fan = lp(noise(9.6), 200) * 0.01 + np.sin(2 * np.pi * 50 * tt(9.6)) * 0.002
place(fan, 0.0)

FX = {"duss": sfx_duss, "whoosh": sfx_whoosh, "click": sfx_click, "door": sfx_door, "cardoor": sfx_cardoor, "powerup": sfx_powerup,
      "ding": sfx_ding, "chime": sfx_chime, "plug": sfx_plug, "pop": sfx_pop, "sparkle": sfx_sparkle, "leaves": sfx_leaves}
for e in TL["sfx"]:
    ty = e["type"]
    if ty == "steps":
        d = e.get("dur", 1.0)
        step = 0.32 if e.get("fast") else (0.6 if e.get("slow") else 0.45)
        k = 0
        while k * step < d:
            place(sfx_step(0.8 if e.get("slow") else 1.0), e["t"] + k * step, 1.0, (-0.2 if k % 2 else 0.2))
            k += 1
    elif ty == "rain":
        place(sfx_rain(e.get("dur", 2.0)), e["t"], 1.0)
    else:
        g = {"duss": 1.0, "whoosh": 0.8, "ding": 0.7, "powerup": 1.0}.get(ty, 0.9)
        place(FX[ty](), e["t"], g)

# music with ducking under voice
mus = np.zeros(N)
for m in TL["music"]:
    seg = music_sneaky(m["end"] - m["start"]) if m["style"] == "sneaky" else music_upbeat(m["end"] - m["start"])
    fade = np.minimum(1, np.minimum(tt(m["end"] - m["start"]) / 0.4, (m["end"] - m["start"] - tt(m["end"] - m["start"])) / 0.6))
    o = int(m["start"] * SR); mus[o:o + len(seg)] += (seg * fade)[:N - o]

# VO
vo = np.zeros(N)
lips = {"fps": TL["fps"], "lines": {}}
for v in TL["vo"]:
    y, sr = sf.read(os.path.join(ROOT, "build", "vo", v["id"] + ".wav"))
    if y.ndim > 1: y = y.mean(1)
    y48 = resample_poly(y, SR, sr)
    # gentle presence EQ + mild compression
    y48 = y48 + 0.25 * bp(y48, 2500, 6000)
    y48 = np.tanh(y48 * 1.6) / np.tanh(1.6)
    o = int(v["start"] * SR)
    vo[o:o + len(y48)] += y48[:N - o] * 0.85
    # mouth envelope at video fps
    hop = SR // TL["fps"]
    frames = int(np.ceil(len(y48) / hop))
    e = np.array([np.sqrt(np.mean(y48[i * hop:(i + 1) * hop] ** 2)) if i * hop < len(y48) else 0 for i in range(frames)])
    e = e / (e.max() + 1e-9)
    e = np.clip((e - 0.06) / 0.6, 0, 1) ** 0.8
    # syllable-rate accent: emphasise frames whose energy rises
    lips["lines"][v["id"]] = {"start": v["start"], "env": [round(float(a), 3) for a in e],
                              "segs": META[v["id"]]["segs"], "subs": META[v["id"]]["subs"], "dur": META[v["id"]]["dur"]}

voice_env = lp(np.abs(vo), 8, 1)
duck = 1 - 0.65 * np.clip(voice_env / 0.05, 0, 1)
mus *= duck * 0.9
L += mus + vo; R += mus + vo
mix = np.stack([L, R], 1)
mix = mix / (np.abs(mix).max() + 1e-9) * 0.89
sf.write(os.path.join(ROOT, "build", "audio.wav"), mix, SR, subtype="PCM_16")
json.dump(lips, open(os.path.join(ROOT, "web", "lipsync.json"), "w"))
print("audio ok", mix.shape[0] / SR, "s")
