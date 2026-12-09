#!/usr/bin/env python3
"""Casual Malaysian-mum voiceover with ElevenLabs (friend-to-friend tone, small pauses).

The API key is never read here: the session's network proxy adds the `xi-api-key` header
for api.elevenlabs.io (saved as a Network secret in the cloud environment settings).
Outside that setup, export ELEVENLABS_API_KEY instead.

usage:
  python3 talbinah/voiceover_elevenlabs.py --list-voices          # female Malay voices from the library
  python3 talbinah/voiceover_elevenlabs.py --voice-id <id>        # generate s1..s4.mp3 + vo.json
then: python3 talbinah/vo_timing.py && render the TalbinahAd composition.
"""
import argparse, json, os, subprocess, sys, urllib.error, urllib.parse, urllib.request

API = "https://api.elevenlabs.io"
OUT = "public/talbinah/vo"

# Script in the style of the reference TikTok: a confident, friendly female storyteller in casual
# KL Malay (korang, ni, je, takde) with a bit of English, short punchy sentences, quick pace
# (~3 words/s), hardly any pauses, and a witty one-liner after the call to action.
# [tags] steer delivery on eleven_v3 and are stripped for older models.
LINES = {
    "s1": "[curious] Anak korang tolak susu? [sighs] Mak pujuk pun, tetap geleng. [confident] Okay. Cuba yang ni.",
    "s2": "[confident] Susu Kambing Talbinah. Susu kambing, barli, kurma ajwa, dengan madu. Satu kotak. "
          "Halal, lemak trans zero, gula putih pun takde tambah.",
    "s3": "[warmly] Bukan untuk budak je. Ayah minum, mak minum, anak-anak pun. Seisi keluarga, satu kotak.",
    "s4": "[excited] Lima box, RM150 je. Jimat RM100. Tekan troli kuning. "
          "[playfully] Lepas tu, tengok anak minum sampai habis.",
}
TRIM = ("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,"
        "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse")
# reference pacing: shorten any pause longer than 0.3 s to 0.22 s, then a firm, even "TikTok" level
TIGHTEN = "silenceremove=stop_periods=-1:stop_duration=0.3:stop_threshold=-45dB:stop_silence=0.22"
PUNCH = "acompressor=threshold=-20dB:ratio=3.5:attack=5:release=80:makeup=2,loudnorm=I=-13:TP=-1.2:LRA=4"
MAX_TEMPO = 1.1  # only nudge the pace up if a line is slower than ~3 words/s

def call(method, path, body=None, query=None):
    url = API + path + ("?" + urllib.parse.urlencode(query) if query else "")
    headers = {"xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "set-by-proxy"), "Accept": "*/*"}
    data = None
    if body is not None:
        data = json.dumps(body).encode(); headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"ElevenLabs {e.code} on {path}: {e.read().decode(errors='replace')[:400]}")

def list_voices():
    res = json.loads(call("GET", "/v1/shared-voices", query={"language": "ms", "gender": "female", "page_size": 20}))
    order = {"narrative_story": 0, "social_media": 1, "conversational": 2}
    for v in sorted(res.get("voices", []), key=lambda v: order.get(v.get("use_case"), 9)):
        print(f"{v['voice_id']}  {v.get('name')!r:28} accent={v.get('accent')} age={v.get('age')} "
              f"use={v.get('use_case')}  public_owner_id={v.get('public_owner_id')}")
    print("\nAdd one to your library with --add <public_owner_id> <voice_id>, then pass --voice-id.")

def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", p]).decode())

def generate(voice_id, model):
    import re
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for name, text in LINES.items():
        spoken = text if model == "eleven_v3" else re.sub(r"\[[^\]]+\]\s*", "", text)
        body = {"text": spoken, "model_id": model, "language_code": "ms",
                "voice_settings": {"stability": 0.5 if model == "eleven_v3" else 0.35, "similarity_boost": 0.8,
                                   "style": 0.45, "use_speaker_boost": True}}
        raw = call("POST", f"/v1/text-to-speech/{voice_id}", body, {"output_format": "mp3_44100_128"})
        open(f"{OUT}/{name}.raw.mp3", "wb").write(raw)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/{name}.raw.mp3", "-af", f"{TRIM},{TIGHTEN}",
                        f"{OUT}/{name}.tight.wav"], check=True)
        words = len(re.sub(r"\[[^\]]+\]\s*", "", text).split())
        tempo = min(MAX_TEMPO, max(1.0, (words / 3.0) and dur(f"{OUT}/{name}.tight.wav") / (words / 3.0)))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/{name}.tight.wav", "-af",
                        f"atempo={tempo:.3f},highpass=f=80,{PUNCH}", "-ar", "48000", "-c:a", "libmp3lame",
                        "-b:a", "192k", f"{OUT}/{name}.mp3"], check=True)
        for f in (f"{OUT}/{name}.raw.mp3", f"{OUT}/{name}.tight.wav"): os.remove(f)
        meta[name] = {"text": re.sub(r"\[[^\]]+\]\s*", "", text), "engine": f"elevenlabs/{model}",
                      "voice_id": voice_id, "tempo": round(tempo, 3), "duration": round(dur(f"{OUT}/{name}.mp3"), 3)}
        print(name, meta[name]["duration"], "s")
    json.dump(meta, open(f"{OUT}/vo.json", "w"), indent=1, ensure_ascii=False)
    print("now run: python3 talbinah/vo_timing.py")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--list-voices", action="store_true")
    ap.add_argument("--add", nargs=2, metavar=("PUBLIC_OWNER_ID", "VOICE_ID"))
    ap.add_argument("--voice-id")
    ap.add_argument("--model", default="eleven_v3", choices=["eleven_v3", "eleven_multilingual_v2"])
    a = ap.parse_args()
    if a.list_voices:
        list_voices()
    elif a.add:
        print(call("POST", f"/v1/voices/add/{a.add[0]}/{a.add[1]}", {"new_name": "Talbinah Mum"}).decode())
    elif a.voice_id:
        generate(a.voice_id, a.model)
    else:
        ap.print_help(); sys.exit(1)
