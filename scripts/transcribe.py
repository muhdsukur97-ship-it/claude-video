#!/usr/bin/env python3
"""Transcribe a clip with Whisper (faster-whisper, large-v3) and keep word-level timestamps.

usage: python3 scripts/transcribe.py <media> <out.json> [--model large-v3] [--lang ms] [--prompt "..."]
Also records ffmpeg silencedetect intervals so the edit planner can tell real
silence apart from gaps between words that are filled with music or noise.
"""
import argparse, json, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

SR = 16000

def load_audio(path):
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(SR),
                          "-f", "s16le", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0

def silences(path, noise_db, min_dur):
    log = subprocess.run(["ffmpeg", "-i", path, "-vn", "-af", f"silencedetect=noise={noise_db}dB:d={min_dur}",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    return [{"start": s, "end": e} for s, e in zip(starts, ends)]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("media"); ap.add_argument("out")
    ap.add_argument("--model", default="large-v3"); ap.add_argument("--lang", default=None)
    ap.add_argument("--prompt", default=None)
    ap.add_argument("--noise-db", type=float, default=-35); ap.add_argument("--min-silence", type=float, default=0.3)
    a = ap.parse_args()

    audio = load_audio(a.media)
    model = WhisperModel(a.model, device="cpu", compute_type="int8")
    segs, info = model.transcribe(audio, language=a.lang, initial_prompt=a.prompt, beam_size=5,
                                  temperature=0, word_timestamps=True)
    out = {"model": a.model, "language": info.language, "language_probability": info.language_probability,
           "duration": len(audio) / SR, "segments": [], "silences": silences(a.media, a.noise_db, a.min_silence)}
    for s in segs:
        out["segments"].append({"start": s.start, "end": s.end, "text": s.text.strip(),
                                "no_speech_prob": s.no_speech_prob,
                                "words": [{"text": w.word.strip(), "start": w.start, "end": w.end,
                                           "prob": round(w.probability, 3)} for w in s.words or []]})
    json.dump(out, open(a.out, "w"), indent=1, ensure_ascii=False)
    for s in out["segments"]:
        print(f"{s['start']:6.2f}-{s['end']:6.2f}  {s['text']}")
    print(f"silences: {out['silences']}", file=sys.stderr)

if __name__ == "__main__":
    main()
