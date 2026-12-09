#!/usr/bin/env python3
"""Generate the Malay voiceover with Google TTS, trim silence and fit each line to its scene.

Spoken text differs slightly from the on-screen text so the TTS reads numbers and
currency naturally (e.g. "RM150" -> "seratus lima puluh ringgit").
"""
import json, os, re, subprocess
from gtts import gTTS

OUT = "public/talbinah/vo"
LINES = [  # (scene, seconds of speech the storyboard allows, spoken text)
    ("s1", 4.4, "Anak susah nak minum susu? Mak-mak, cuba yang ni!"),
    ("s2", 7.5, "Susu Kambing Talbinah. Campuran susu kambing, barli, kurma ajwa dan madu. "
                "Halal, kosong peratus lemak trans, tiada tambahan gula putih."),
    ("s3", 5.4, "Sesuai untuk seisi keluarga. Dari ayah, mak, sampai anak-anak."),
    ("s4", 5.5, "Beli lima box je, seratus lima puluh ringgit, jimat seratus ringgit! Tekan troli kuning sekarang!"),
]
TRIM = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,"
        "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse")

def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", p]).decode())

os.makedirs(OUT, exist_ok=True)
meta = {}
for name, budget, text in LINES:
    # gTTS leaves long pauses at punctuation, so speak phrase by phrase and rejoin
    # with short gaps (longer after a full stop / question mark).
    phrases = [p.strip() for p in re.findall(r"[^,.!?]+[,.!?]?", text) if p.strip()]
    parts = []
    for i, ph in enumerate(phrases):
        raw = f"{OUT}/{name}.{i}.mp3"
        gTTS(ph, lang="ms").save(raw)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", TRIM, "-ar", "24000", "-ac", "1",
                        f"{OUT}/{name}.{i}.wav"], check=True)
        os.remove(raw)
        gap = 0.0 if i == len(phrases) - 1 else (0.22 if ph[-1] in ".!?" else 0.1)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/{name}.{i}.wav", "-af",
                        f"apad=pad_dur={gap}", f"{OUT}/{name}.{i}.p.wav"], check=True)
        os.remove(f"{OUT}/{name}.{i}.wav")
        parts.append(f"{OUT}/{name}.{i}.p.wav")
    lst = f"{OUT}/{name}.txt"
    open(lst, "w").write("".join(f"file '{os.path.abspath(x)}'\n" for x in parts))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst,
                    f"{OUT}/{name}.trim.wav"], check=True)
    for x in parts + [lst]: os.remove(x)
    d = dur(f"{OUT}/{name}.trim.wav")
    # speed up to fit the scene, but never past 1.3x (beyond that it sounds rushed);
    # the composition stretches a scene when its line still runs long
    tempo = min(max(1.12, d / budget), 1.3)
    # pitch-preserving speed-up, a little brightness and loudness for an ad read
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/{name}.trim.wav", "-af",
                    f"atempo={tempo:.3f},highpass=f=90,equalizer=f=3500:t=q:w=1:g=3,loudnorm=I=-15:TP=-1.5",
                    "-ar", "48000", "-c:a", "libmp3lame", "-b:a", "192k", f"{OUT}/{name}.mp3"], check=True)
    os.remove(f"{OUT}/{name}.trim.wav")
    meta[name] = {"text": text, "tempo": round(tempo, 3), "duration": round(dur(f"{OUT}/{name}.mp3"), 3)}
    print(name, meta[name]["duration"], "s  tempo", meta[name]["tempo"])
json.dump(meta, open(f"{OUT}/vo.json", "w"), indent=1, ensure_ascii=False)
