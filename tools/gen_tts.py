"""Generate Omar's dialogue lines with Meta MMS-TTS (Malay, facebook/mms-tts-zlm).

Each line is synthesised sentence by sentence (MMS drops punctuation, so natural
pauses are inserted between sentences) and written to build/vo/<id>.wav.
`say` holds a phonetic spelling where the written form would be misread
(numbers, English words like LED / power bank / Type-C).
"""
import json, os, sys
import numpy as np, soundfile as sf, torch
from transformers import VitsModel, AutoTokenizer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "build", "vo")
os.makedirs(OUT, exist_ok=True)

LINES = json.load(open(os.path.join(ROOT, "tools", "lines.json")))

model = VitsModel.from_pretrained("facebook/mms-tts-zlm")
tok = AutoTokenizer.from_pretrained("facebook/mms-tts-zlm")
SR = model.config.sampling_rate
model.speaking_rate = 0.86   # slower, clear delivery
model.noise_scale = 0.62     # a little more expressive than default

only = set(sys.argv[1:])
meta = {}
for line in LINES:
    if only and line["id"] not in only:
        continue
    parts = []
    segs = []
    cur = 0
    for i, sent in enumerate(line["say"]):
        torch.manual_seed(line.get("seed", 7) + i)
        inp = tok(sent.lower(), return_tensors="pt")
        with torch.no_grad():
            w = model(**inp).waveform[0].numpy().astype(np.float32)
        # trim leading/trailing near-silence
        a = np.abs(w)
        idx = np.where(a > 0.02 * a.max())[0]
        w = w[max(0, idx[0] - 200): idx[-1] + 600]
        parts.append(w)
        segs.append([round(cur / SR, 3), round((cur + len(w)) / SR, 3)])
        cur += len(w)
        if i < len(line["say"]) - 1:
            g = int(SR * line.get("gap", 0.32))
            parts.append(np.zeros(g, np.float32))
            cur += g
    y = np.concatenate(parts)
    y = 0.92 * y / np.abs(y).max()
    sf.write(os.path.join(OUT, line["id"] + ".wav"), y, SR)
    meta[line["id"]] = {"dur": round(len(y) / SR, 3), "segs": segs, "subs": line["subs"]}
    print(line["id"], meta[line["id"]]["dur"])

mp = os.path.join(OUT, "durations.json")
old = json.load(open(mp)) if os.path.exists(mp) else {}
old = {k: v for k, v in old.items() if isinstance(v, dict)}
old.update(meta)
json.dump(old, open(mp, "w"), indent=1)
