"""Import an externally recorded/generated voice-over (e.g. ElevenLabs) into the project.

The source is one long take that also contains spoken scene labels; RANGES below
picks out only Omar's dialogue (times in seconds, found with tools/phrases.py-style
silence splitting + Whisper transcription). For every line this writes
build/vo/<id>.wav and build/vo/durations.json (duration, per-sentence segments,
subtitle text), the same format tools/gen_tts.py produces.

usage: python3 tools/import_vo.py <source.mp3>
"""
import json, os, sys
import numpy as np, soundfile as sf, librosa

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "build", "vo")
os.makedirs(OUT, exist_ok=True)

RANGES = {  # id: (start, end) in the source take
    "s1": (3.45, 8.10), "s2": (14.42, 19.63), "s3": (26.66, 32.97), "s4": (39.34, 47.89),
    "s5a": (54.22, 59.69), "s5b": (63.28, 67.85), "s5c": (71.49, 76.70), "s5d": (81.25, 88.19),
    "s6a": (95.29, 98.72), "s6b": (102.45, 109.62),
}
# subtitle text as actually spoken
SUBS = {
    "s5a": ["Nak charge pun senang!", "Boleh guna tenaga solar", "ataupun charge guna kabel Type-C."],
}

lines = {l["id"]: l for l in json.load(open(os.path.join(ROOT, "tools", "lines.json")))}
y, sr = librosa.load(sys.argv[1], sr=None, mono=True)
meta = {}
for lid, (a, b) in RANGES.items():
    seg = y[int(a * sr):int(b * sr)].copy()
    n = int(0.015 * sr)  # tiny fades
    seg[:n] *= np.linspace(0, 1, n); seg[-n:] *= np.linspace(1, 0, n)
    seg = 0.92 * seg / (np.abs(seg).max() + 1e-9)
    sf.write(os.path.join(OUT, lid + ".wav"), seg, sr)
    dur = len(seg) / sr
    subs = SUBS.get(lid, lines[lid]["subs"])
    # sentence segments: char-proportional boundaries snapped to the nearest pause
    iv = librosa.effects.split(seg, top_db=32, frame_length=1024, hop_length=128) / sr
    pauses = [((iv[i][1] + iv[i + 1][0]) / 2, iv[i][1], iv[i + 1][0]) for i in range(len(iv) - 1) if iv[i + 1][0] - iv[i][1] > 0.09]
    s0, s1 = iv[0][0], iv[-1][1]
    chars = np.cumsum([len(s) for s in subs]) / sum(len(s) for s in subs)
    bounds = []
    for c in chars[:-1]:
        tgt = s0 + (s1 - s0) * c
        best = min(pauses, key=lambda p: abs(p[0] - tgt)) if pauses else None
        bounds.append((best[1], best[2]) if best and abs(best[0] - tgt) < 0.9 else (tgt, tgt))
    segs, cur = [], s0
    for (e, nxt) in bounds:
        segs.append([round(cur, 3), round(e, 3)]); cur = nxt
    segs.append([round(cur, 3), round(s1, 3)])
    meta[lid] = {"dur": round(dur, 3), "segs": segs, "subs": subs}
    print(lid, round(dur, 2), segs)
json.dump(meta, open(os.path.join(OUT, "durations.json"), "w"), indent=1, ensure_ascii=False)
