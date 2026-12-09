#!/usr/bin/env python3
"""Turn a Whisper transcript into an edit decision list plus caption timing.

Cuts three things:
  1. silence      - real silence from ffmpeg silencedetect (not just gaps between words,
                    which can be full of music or ambience), trimmed with a little padding
  2. filler       - filler words / sounds (um, uh, eh, erm, hmm, ...)
  3. repeat take  - a segment that is restarted right after (similar text), keeping the last
                    take; also stuttered duplicate words ("the the")
Writes data/edit.json which the Remotion composition reads: keep ranges in source time,
the cut list with reasons, and caption chunks with word timings remapped to output time.
"""
import json, re, sys
from difflib import SequenceMatcher

RAW, CORR, OUT = "data/transcript.raw.json", "data/corrections.json", "data/edit.json"
FILLERS = {"um", "umm", "uh", "uhh", "uhm", "er", "erm", "eh", "ehh", "em", "emm", "hmm", "hm",
           "mm", "mmm", "ah", "ahh", "aa", "aaa", "err", "ha"}
SILENCE_PAD = 0.12      # seconds kept either side of a silence cut
MIN_CUT = 0.25          # ignore cuts shorter than this
REPEAT_SIM = 0.8        # share of a segment repeated by the next one that counts as a retake
MAX_CHUNK_WORDS, MAX_CHUNK_CHARS = 4, 24

norm = lambda t: re.sub(r"[^\w-]", "", t.lower()).strip("-")

def apply_fixes(segs, fixes):
    for f in fixes:
        words = segs[f["segment"]]["words"]
        texts = [w["text"] for w in words]
        n = len(f["from"])
        i = next(i for i in range(len(texts) - n + 1) if texts[i:i + n] == f["from"])
        t0, t1 = words[i]["start"], words[i + n - 1]["end"]
        step = (t1 - t0) / len(f["to"])
        new = [{"text": t, "start": t0 + k * step, "end": t0 + (k + 1) * step, "prob": None, "fixed": True}
               for k, t in enumerate(f["to"])]
        words[i:i + n] = new
        segs[f["segment"]]["text"] = " ".join(w["text"] for w in words)

def merge(ranges):
    out = []
    for s, e, r in sorted(ranges):
        if out and s <= out[-1][1] + 0.02:
            out[-1] = (out[-1][0], max(out[-1][1], e), out[-1][2] if r in out[-1][2] else out[-1][2] + "+" + r)
        else:
            out.append((s, e, r))
    return out

def main():
    raw = json.load(open(RAW))
    segs, dur = raw["segments"], raw["duration"]
    apply_fixes(segs, json.load(open(CORR))["fixes"])
    cuts = []

    # 1. silences
    for s in raw["silences"]:
        a, b = s["start"] + SILENCE_PAD, s["end"] - SILENCE_PAD
        if s["start"] <= 0.01: a = 0.0
        if s["end"] >= dur - 0.01: b = dur
        if b - a >= MIN_CUT: cuts.append((a, b, "silence"))

    # 3. repeated takes: a segment immediately redone -> drop the earlier take
    for i in range(len(segs) - 1):
        a = " ".join(norm(w["text"]) for w in segs[i]["words"])
        b = " ".join(norm(w["text"]) for w in segs[i + 1]["words"])
        # how much of the earlier take reappears in the next one (a restart is usually a prefix)
        m = SequenceMatcher(None, a, b, autojunk=False)
        contained = sum(blk.size for blk in m.get_matching_blocks()) / max(len(a), 1)
        if len(a) >= 3 and contained >= REPEAT_SIM:
            cuts.append((segs[i]["start"], segs[i + 1]["start"], "repeat-take"))
            segs[i]["dropped"] = True

    # 2. fillers + stuttered words
    for seg in segs:
        if seg.get("dropped"): continue
        ws = seg["words"]
        for j, w in enumerate(ws):
            if norm(w["text"]) in FILLERS:
                cuts.append((w["start"], w["end"], "filler")); w["dropped"] = True
            elif j + 1 < len(ws) and norm(w["text"]) and norm(w["text"]) == norm(ws[j + 1]["text"]):
                cuts.append((w["start"], ws[j + 1]["start"], "repeat-word")); w["dropped"] = True

    cuts = [c for c in merge(cuts) if c[1] - c[0] >= MIN_CUT or c[2] != "silence"]
    keep, t = [], 0.0
    for s, e, _ in cuts:
        if s - t > 0.1: keep.append((t, s))
        t = max(t, e)
    if dur - t > 0.1: keep.append((t, dur))

    def to_out(x):
        acc = 0.0
        for s, e in keep:
            if x < s: return acc
            if x <= e: return acc + x - s
            acc += e - s
        return acc

    chunks = []
    for seg in segs:
        if seg.get("dropped"): continue
        cur = []
        for w in seg["words"]:
            if w.get("dropped"): continue
            ow = {"text": w["text"], "start": round(to_out(w["start"]), 3), "end": round(to_out(w["end"]), 3)}
            if cur and (len(cur) >= MAX_CHUNK_WORDS or len(" ".join(x["text"] for x in cur + [ow])) > MAX_CHUNK_CHARS):
                chunks.append(cur); cur = []
            cur.append(ow)
            if w["text"].endswith((",", ".", "?", "!")):
                chunks.append(cur); cur = []
        if cur: chunks.append(cur)
    captions = [{"start": c[0]["start"], "end": c[-1]["end"], "words": c} for c in chunks]

    out = {"sourceDuration": dur, "outputDuration": round(sum(e - s for s, e in keep), 3),
           "keep": [{"start": round(s, 3), "end": round(e, 3)} for s, e in keep],
           "cuts": [{"start": round(s, 3), "end": round(e, 3), "reason": r} for s, e, r in cuts],
           "lyrics": [seg["text"] for seg in segs if not seg.get("dropped")],
           "captions": captions}
    json.dump(out, open(OUT, "w"), indent=1, ensure_ascii=False)
    print(f"source {dur:.2f}s -> output {out['outputDuration']:.2f}s; {len(cuts)} cut(s): {out['cuts']}")
    print(f"silences detected by ffmpeg: {len(raw['silences'])}")
    for c in captions: print(f"  {c['start']:6.2f}-{c['end']:6.2f}  " + " ".join(w['text'] for w in c['words']))

if __name__ == "__main__":
    main()
