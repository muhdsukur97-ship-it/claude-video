#!/usr/bin/env python3
"""Add Whisper word timestamps to public/talbinah/vo/vo.json so visuals can sync to the voiceover."""
import json, subprocess
import numpy as np
from faster_whisper import WhisperModel

P = "public/talbinah/vo/vo.json"
meta = json.load(open(P))
model = WhisperModel("large-v3", device="cpu", compute_type="int8")
for name, m in meta.items():
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", f"public/talbinah/vo/{name}.mp3", "-ac", "1", "-ar", "16000",
                          "-f", "s16le", "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768
    segs, _ = model.transcribe(audio, language="ms", beam_size=5, word_timestamps=True, initial_prompt=m["text"])
    m["words"] = [{"text": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2)} for s in segs for w in s.words]
    print(name, " ".join(f"{w['text']}@{w['start']}" for w in m["words"]))
json.dump(meta, open(P, "w"), indent=1, ensure_ascii=False)
