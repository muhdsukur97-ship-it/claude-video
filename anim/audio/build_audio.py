"""Build the soundtrack: Malay female voiceover + soft upbeat background music.

    python3 anim/audio/build_audio.py           -> out/audio_mix.wav

Voice lines (vo0..vo5.wav) are cut from aisyah_full.mp3 (ElevenLabs voice "Aisyah - Village Aunty", supplied
by the user) at the pauses between sentences, with silence trimmed. Their start times come from anim/timing.json.
(tts.py is the earlier Edge TTS fallback.)
The music is synthesised here (no samples): ~100 BPM, Fmaj7-Em7-Dm7-Cmaj7, electric piano + pad + bass,
light drums that come in when Hana finds the box, ducked under the voice.
"""
import json
import subprocess
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
SR = 44100
BPM = 100
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(5)
timing = json.loads((HERE.parent / "timing.json").read_text())
DUR = float(timing["duration"])
N = int(SR * DUR)
SC = {c["name"]: c for c in timing["scenes"]}
DROP = SC["s2a"]["s"]          # drums enter when she discovers the box
CTA = SC["s6"]["s"]


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def read_wav(p):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.float32).astype(np.float64)


def add(buf, sig, t0, gain=1.0):
    i = int(t0 * SR)
    if i >= len(buf):
        return
    sig = sig[: len(buf) - i]
    buf[i:i + len(sig)] += sig * gain


def env_ad(n, a=0.005, d=1.0):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def epiano(f, dur=1.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.3)
         + 0.12 * np.sin(2 * np.pi * 3.01 * f * t) * np.exp(-t / 0.15))
    s *= 1 + 0.08 * np.sin(2 * np.pi * 4.5 * t)
    return s * env_ad(n, 0.004, 0.75)


def pad(freqs, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * d * t + rng.uniform(0, 6)) for f in freqs for d in (0.997, 1.0, 1.004))
    a = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.4)
    return s * a / (3 * len(freqs))


def bass(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)))
    return s * env_ad(n, 0.01, 0.45)


def kick():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    f = 45 + 80 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)


def noise_hit(dur, decay, hp=0.0):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    if hp:  # crude high-pass: difference filter
        x = np.diff(x, prepend=0) * hp
    return x * np.exp(-np.arange(n) / SR / decay)


def bell(f, dur=0.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.08)) * env_ad(n, 0.002, 0.25)


CHORDS = [  # (bass root, chord tones) as MIDI notes
    (41, [57, 60, 64, 65]),   # Fmaj7
    (40, [55, 59, 62, 64]),   # Em7
    (38, [57, 60, 62, 65]),   # Dm7
    (36, [55, 59, 60, 64]),   # Cmaj7
]


def music():
    L = np.zeros(N)
    keys, padb, low, drums, top = (np.zeros(N) for _ in range(5))
    nbars = int(np.ceil(DUR / BAR)) + 1
    for b in range(nbars):
        t0 = b * BAR
        root, tones = CHORDS[b % 4]
        add(padb, pad([midi(m) for m in tones], BAR + 0.3), t0)
        for beat in (0, 1.5, 2.5):  # syncopated electric-piano stabs
            for k, m in enumerate(tones):
                add(keys, epiano(midi(m)), t0 + beat * BEAT + k * 0.012, 0.22)
        if t0 >= DROP - 0.01:
            add(low, bass(midi(root), BEAT * 1.9), t0)
            add(low, bass(midi(root), BEAT * 0.9), t0 + 2 * BEAT, 0.8)
            add(low, bass(midi(root + 7), BEAT * 0.9), t0 + 3.5 * BEAT, 0.6)
            for beat in range(4):
                tb = t0 + beat * BEAT
                if beat in (0, 2):
                    add(drums, kick(), tb, 0.9)
                else:
                    add(drums, noise_hit(0.18, 0.05, 0.7), tb, 0.22)   # soft snap
                for h in (0, 0.5):
                    add(drums, noise_hit(0.05, 0.012, 1.0), tb + h * BEAT, 0.09 if h else 0.06)
            # light bell arpeggio on top
            arp = [tones[0] + 12, tones[2] + 12, tones[3] + 12, tones[1] + 12]
            for i in range(8):
                add(top, bell(midi(arp[i % 4])), t0 + i * BEAT / 2, 0.08)
    # scene 1 (frustration): only muffled keys + pad; everything opens up at the drop
    t = np.arange(N) / SR
    intro = np.clip((t - (DROP - 0.4)) / 0.4, 0, 1)
    k = np.convolve(keys, np.ones(18) / 18, mode="same")  # muffled
    keys_mix = k * (1 - intro) * 0.8 + keys * intro
    L = keys_mix + padb * 0.6 + low * 0.55 + drums * 0.6 + top
    # riser into the drop + final hit at the CTA
    rn = int(0.9 * SR)
    riser = rng.standard_normal(rn) * np.linspace(0, 1, rn) ** 2
    riser = np.diff(riser, prepend=0) * 0.06
    add(L, riser, DROP - 0.9)
    add(L, kick(), CTA, 1.2)
    add(L, noise_hit(0.6, 0.25, 0.5), CTA, 0.25)
    fade = np.clip((DUR - t) / 1.2, 0, 1) * np.clip(t / 0.3, 0, 1)
    return L * fade


def main():
    lines = json.loads((HERE / "vo_lines.json").read_text())
    vo = np.zeros(N)
    for i, st in enumerate(timing["vo_start"]):
        add(vo, read_wav(HERE / f"vo{i}.wav"), st)
        assert st + lines[i]["dur"] <= DUR + 0.05, f"line {i} runs past the end"
    vo /= np.max(np.abs(vo)) + 1e-9
    m = music()
    m /= np.max(np.abs(m)) + 1e-9
    # sidechain-style ducking: music drops ~8 dB while she speaks
    envv = np.convolve(np.abs(vo), np.ones(int(0.05 * SR)) / (0.05 * SR), mode="same")
    active = (envv > 0.02).astype(float)
    k = int(0.25 * SR)
    active = np.convolve(active, np.ones(k) / k, mode="same").clip(0, 1)
    duck = 1 - 0.6 * active
    mix = vo * 0.9 + m * 0.32 * duck
    stereo = np.stack([mix, mix], axis=1)
    out = ROOT / "out" / "audio_raw.wav"
    out.parent.mkdir(exist_ok=True)
    with wave.open(str(out), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(stereo / (np.max(np.abs(stereo)) + 1e-9) * 0.89, -1, 1) * 32767).astype(np.int16).tobytes())
    final = ROOT / "out" / "audio_mix.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), str(final)],
                   check=True)
    out.unlink()
    print("wrote", final)


if __name__ == "__main__":
    main()
