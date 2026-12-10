# Transkrip suara dengan cap masa setiap perkataan (faster-whisper, model "small").
# Guna: pip install faster-whisper && python3 -I scripts/transcribe.py vo.mp3 words.json
import sys, json, subprocess
import numpy as np
from faster_whisper import WhisperModel
m = WhisperModel("small", device="cpu", compute_type="int8")
raw = subprocess.run(["ffmpeg","-v","error","-i",sys.argv[1],"-f","f32le","-ac","1","-ar","16000","-"],capture_output=True).stdout
audio = np.frombuffer(raw, np.float32)
segs, info = m.transcribe(audio, language="ms", word_timestamps=True, vad_filter=False)
words = []
for s in segs:
    for w in s.words:
        words.append((round(w.start, 2), round(w.end, 2), w.word.strip()))
json.dump(words, open(sys.argv[2], "w"), ensure_ascii=False)
print(" ".join(f"[{a}]{t}" for a, b, t in words))
