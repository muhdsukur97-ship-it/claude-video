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

# Casual, conversational script. "..." and line breaks give the small natural pauses;
# [tags] steer delivery on eleven_v3 and are stripped for older models.
LINES = {
    "s1": "[curious] Weh... anak kau pun susah nak minum susu eh? [sighs] Samalah anak aku dulu. "
          "[excited] Haa... cuba yang ni!",
    "s2": "[warmly] Ni Susu Kambing Talbinah tau. Dia campur susu kambing, barli, kurma ajwa... dengan madu! "
          "[excited] Halal, lemak trans zero, gula putih pun tak tambah langsung.",
    "s3": "[happy] Satu rumah boleh minum tau. Dari ayah, mak... sampailah budak-budak. [laughs] Semua suka!",
    "s4": "[excited] Lagi best, beli lima box, RM150 je! Jimat RM100 tau. "
          "[playfully] Cepat, tekan troli kuning tu sekarang!",
}
TRIM = ("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,"
        "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse")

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
    for v in res.get("voices", []):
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
        # keep the natural pacing: only trim the ends and even out loudness, no speed-up
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/{name}.raw.mp3", "-af",
                        f"{TRIM},highpass=f=80,loudnorm=I=-15:TP=-1.5", "-ar", "48000", "-c:a", "libmp3lame",
                        "-b:a", "192k", f"{OUT}/{name}.mp3"], check=True)
        os.remove(f"{OUT}/{name}.raw.mp3")
        meta[name] = {"text": re.sub(r"\[[^\]]+\]\s*", "", text), "engine": f"elevenlabs/{model}",
                      "voice_id": voice_id, "tempo": 1.0, "duration": round(dur(f"{OUT}/{name}.mp3"), 3)}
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
