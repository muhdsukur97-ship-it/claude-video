"""Import an externally generated voice-over (e.g. ElevenLabs) into the project.

The source is one long take. It may also contain things that are not dialogue
(spoken scene labels, timing notes, retakes). Two ways to pick out the lines:

  (default) split the take on silences, transcribe every phrase with Whisper and
            match the phrases, in order, to the lines in the lines file. Prints
            the ranges it found so they can be checked or pasted into RANGES.
  --ranges  use the hand-checked RANGES table below (the Omar durian take).

For every line this writes build/vo/<id>.wav and build/vo/durations.json
(duration, per-sentence segments, subtitle text), the same format
tools/gen_tts.py produces, so tools/gen_audio.py works unchanged.

usage:
  python3 tools/import_vo.py <take.mp3> [--ranges] [--lines tools/lines.json]
                             [--out build/vo] [--keep dir]   # --keep: also save FLAC clips there
"""
import argparse, difflib, json, os, re
import numpy as np, soundfile as sf, librosa

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RANGES = {  # id: (start, end) in voices/shahrul/takes/omar_durian_full_take.mp3
    "s1": (3.45, 8.10), "s2": (14.42, 19.63), "s3": (26.66, 32.97), "s4": (39.34, 47.89),
    "s5a": (54.22, 59.69), "s5b": (63.28, 67.85), "s5c": (71.49, 76.70), "s5d": (81.25, 88.19),
    "s6a": (95.29, 98.72), "s6b": (102.45, 109.62),
}
# subtitle text as actually spoken, where the voice differs from the script
SUBS = {
    "s5a": ["Nak charge pun senang!", "Boleh guna tenaga solar", "ataupun charge guna kabel Type-C."],
}


_ONES = "kosong satu dua tiga empat lima enam tujuh lapan sembilan".split()


def malay_num(n):
    """Spell an integer in Malay (so "4" in the script matches "empat" in a transcript)."""
    if n < 10: return _ONES[n]
    if n == 10: return "sepuluh"
    if n == 11: return "sebelas"
    if n < 20: return _ONES[n - 10] + " belas"
    for unit, word, one in ((1000, "ribu", "seribu"), (100, "ratus", "seratus"), (10, "puluh", None)):
        if n >= unit:
            q, r = divmod(n, unit)
            head = one if (q == 1 and one) else malay_num(q) + " " + word
            return head + (" " + malay_num(r) if r else "")


def norm(s):
    s = s.lower().replace("type-c", "taip si").replace("mah", " mah")
    s = re.sub(r"\d+", lambda m: " " + (malay_num(int(m.group(0))) if len(m.group(0)) < 5 else m.group(0)) + " ", s)
    return re.sub(r"[^a-z ]+", " ", s).split()


def trim_phrase(y, sr, ph, target, side):
    """Whisper sometimes merges dialogue with a following/preceding note into one
    phrase. Cut off the unmatched words at that end, snapped to a pause."""
    a, b, txt = ph
    toks = txt.split()
    w = [norm(t) for t in toks]
    flat = [x for ws in w for x in ws]
    if not flat: return a, b
    hit = [False] * len(flat)
    for blk in difflib.SequenceMatcher(None, flat, target, autojunk=False).get_matching_blocks():
        for k in range(blk.a, blk.a + blk.size): hit[k] = True
    owner = [i for i, ws in enumerate(w) for _ in ws]  # flat index -> token index
    hits = [owner[k] for k in range(len(flat)) if hit[k]]
    if not hits: return a, b
    if side == "end":
        keep = hits[-1] + 1
        if len(toks) - keep < 3: return a, b
        frac = len(" ".join(toks[:keep])) / len(txt)
    else:
        keep = hits[0]
        if keep < 3: return a, b
        frac = len(" ".join(toks[:keep])) / len(txt)
    t = a + (b - a) * frac
    seg = y[int(a * sr):int(b * sr)]
    iv = librosa.effects.split(seg, top_db=30, frame_length=1024, hop_length=128) / sr + a
    gaps = [(iv[i][1], iv[i + 1][0]) for i in range(len(iv) - 1) if iv[i + 1][0] - iv[i][1] > 0.12]
    if gaps:
        g = min(gaps, key=lambda g: abs((g[0] + g[1]) / 2 - t))
        if abs((g[0] + g[1]) / 2 - t) < 1.0:
            return (a, g[0] + 0.08) if side == "end" else (g[1] - 0.06, b)
    return (a, t) if side == "end" else (t, b)


def phrases(y, sr):
    """Silence-split the take and transcribe each phrase (Whisper small, Malay)."""
    from transformers import pipeline
    asr = pipeline("automatic-speech-recognition", model="openai/whisper-small")
    y16 = librosa.resample(y, orig_sr=sr, target_sr=16000)
    iv = librosa.effects.split(y16, top_db=35, frame_length=1024, hop_length=160)
    segs = []
    for a, b in iv:
        if segs and (a - segs[-1][1]) / 16000 < 0.28: segs[-1][1] = b
        else: segs.append([a, b])
    out = []
    for a, b in segs:
        if (b - a) / 16000 < 0.12: continue
        txt = asr({"raw": y16[a:b], "sampling_rate": 16000}, generate_kwargs={"language": "malay"})["text"].strip()
        out.append((a / 16000, b / 16000, txt))
        print(f"  {a/16000:7.2f} {b/16000:7.2f}  {txt}")
    return out


def auto_ranges(y, sr, ph, lines, max_join=8):
    """Match lines (in order) to runs of consecutive phrases by word similarity.
    Phrases that match no line (scene labels, notes) are skipped."""
    words = [norm(p[2]) for p in ph]
    found, i = {}, 0
    for l in lines:
        target = norm(l["text"])
        best = (0.0, None)
        for a in range(i, len(ph)):
            for b in range(a, min(len(ph), a + max_join)):
                r = difflib.SequenceMatcher(None, sum(words[a:b + 1], []), target).ratio()
                if r > best[0]: best = (r, (a, b))
        if not best[1] or best[0] < 0.45:
            print(f"  !! {l['id']}: no good match (best {best[0]:.2f}) - skipped")
            continue
        a, b = best[1]
        s0 = trim_phrase(y, sr, ph[a], target, "start")[0]
        s1 = trim_phrase(y, sr, ph[b], target, "end")[1]
        found[l["id"]] = (round(max(0, s0 - 0.06), 2), round(s1 + 0.08, 2))
        print(f"  {l['id']:5s} {found[l['id']][0]:7.2f}-{found[l['id']][1]:7.2f}  match {best[0]:.2f}  "
              f"\"{' '.join(p[2] for p in ph[a:b + 1])}\"")
        i = b + 1
    return found


def cut(y, sr, a, b):
    seg = y[int(a * sr):int(b * sr)].copy()
    n = int(0.015 * sr)  # tiny fades
    seg[:n] *= np.linspace(0, 1, n); seg[-n:] *= np.linspace(1, 0, n)
    return 0.92 * seg / (np.abs(seg).max() + 1e-9)


def sentence_segs(seg, sr, subs):
    """Sentence segments: char-proportional boundaries snapped to the nearest pause."""
    iv = librosa.effects.split(seg, top_db=32, frame_length=1024, hop_length=128) / sr
    pauses = [((iv[i][1] + iv[i + 1][0]) / 2, iv[i][1], iv[i + 1][0]) for i in range(len(iv) - 1)
              if iv[i + 1][0] - iv[i][1] > 0.09]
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
    return segs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("take")
    ap.add_argument("--ranges", action="store_true", help="use the hand-checked RANGES table")
    ap.add_argument("--lines", default=os.path.join(ROOT, "tools", "lines.json"))
    ap.add_argument("--out", default=os.path.join(ROOT, "build", "vo"))
    ap.add_argument("--keep", help="also save the cut clips as FLAC in this folder")
    a = ap.parse_args()

    lines = json.load(open(a.lines))
    byid = {l["id"]: l for l in lines}
    y, sr = librosa.load(a.take, sr=None, mono=True)
    if a.ranges:
        rng, subs_over = RANGES, SUBS
    else:
        print("transcribing phrases ...")
        rng, subs_over = auto_ranges(y, sr, phrases(y, sr), lines), {}
        print("RANGES =", json.dumps(rng))

    os.makedirs(a.out, exist_ok=True)
    if a.keep: os.makedirs(a.keep, exist_ok=True)
    meta = {}
    for lid, (s, e) in rng.items():
        seg = cut(y, sr, s, e)
        sf.write(os.path.join(a.out, lid + ".wav"), seg, sr)
        if a.keep: sf.write(os.path.join(a.keep, lid + ".flac"), seg, sr)
        subs = subs_over.get(lid, byid[lid]["subs"])
        meta[lid] = {"dur": round(len(seg) / sr, 3), "segs": sentence_segs(seg, sr, subs), "subs": subs,
                     "source": [s, e]}
        print(lid, meta[lid]["dur"], meta[lid]["segs"])
    for p in [a.out] + ([a.keep] if a.keep else []):
        json.dump(meta, open(os.path.join(p, "durations.json"), "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
