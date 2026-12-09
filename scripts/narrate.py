#!/usr/bin/env python3
"""Reusable ElevenLabs narrator in the "TikTok storyteller" style (casual Malay, punchy, ~3 words/s,
tight pauses, loud and even). Works for any script and any voice, male or female.

The API key is never read here: the session's network proxy adds `xi-api-key` for api.elevenlabs.io
(a Network secret in the cloud environment settings). Elsewhere, export ELEVENLABS_API_KEY.

Script file: one line per clip/scene. Optional "name: " prefix, optional [tags] for eleven_v3 delivery.
    s1: [curious] Anak korang tolak susu? Mak pujuk pun, tetap geleng.
    s2: [confident] ...

usage:
  python3 scripts/narrate.py voices --gender male                # storyteller-type Malay voices
  python3 scripts/narrate.py add <public_owner_id> <voice_id>    # add a library voice to your account
  python3 scripts/narrate.py speak --script story.txt --voice-id <id> --out public/story/vo
"""
import argparse, json, os, re, subprocess, sys, urllib.error, urllib.parse, urllib.request

API = "https://api.elevenlabs.io"
TAG = re.compile(r"\[[^\]]+\]\s*")
TRIM = ("silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,"
        "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.1,areverse")
# reference pacing: any pause over 0.3 s shrinks to 0.22 s; firm, even level like the reference (-12/-13 LUFS)
TIGHTEN = "silenceremove=stop_periods=-1:stop_duration=0.3:stop_threshold=-45dB:stop_silence=0.22"
PUNCH = "acompressor=threshold=-20dB:ratio=3.5:attack=5:release=80:makeup=2,loudnorm=I=-13:TP=-1.2:LRA=4"
TARGET_WPS = 3.0   # reference speaking rate
MAX_TEMPO = 1.1    # never speed a line up more than this

def call(method, path, body=None, query=None):
    url = API + path + ("?" + urllib.parse.urlencode(query) if query else "")
    headers = {"xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "set-by-proxy"), "Accept": "*/*"}
    data = None
    if body is not None:
        data = json.dumps(body).encode(); headers["Content-Type"] = "application/json"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers, method=method), timeout=180) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"ElevenLabs {e.code} on {path}: {e.read().decode(errors='replace')[:400]}")

def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", p]).decode())

def voices(gender, language):
    res = json.loads(call("GET", "/v1/shared-voices", query={"language": language, "gender": gender, "page_size": 30}))
    order = {"narrative_story": 0, "social_media": 1, "conversational": 2}
    for v in sorted(res.get("voices", []), key=lambda v: order.get(v.get("use_case"), 9)):
        print(f"{v['voice_id']}  {v.get('name')!r:28} {v.get('gender')}/{v.get('age')} accent={v.get('accent')} "
              f"use={v.get('use_case')} owner={v.get('public_owner_id')}\n    preview: {v.get('preview_url')}")

def read_script(path):
    lines = {}
    for i, raw in enumerate(l.strip() for l in open(path, encoding="utf-8")):
        if not raw or raw.startswith("#"): continue
        m = re.match(r"^([\w-]+):\s*(.+)$", raw)
        name, text = (m.group(1), m.group(2)) if m and not m.group(1).startswith("[") else (f"line{len(lines) + 1:02d}", raw)
        lines[name] = text
    return lines

def speak(lines, voice_id, out, model="eleven_v3", language="ms"):
    os.makedirs(out, exist_ok=True)
    meta = {}
    for name, text in lines.items():
        spoken = text if model == "eleven_v3" else TAG.sub("", text)
        body = {"text": spoken, "model_id": model, "language_code": language,
                "voice_settings": {"stability": 0.5 if model == "eleven_v3" else 0.35, "similarity_boost": 0.8,
                                   "style": 0.45, "use_speaker_boost": True}}
        open(f"{out}/{name}.raw.mp3", "wb").write(call("POST", f"/v1/text-to-speech/{voice_id}", body,
                                                      {"output_format": "mp3_44100_128"}))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{out}/{name}.raw.mp3", "-af", f"{TRIM},{TIGHTEN}",
                        f"{out}/{name}.tight.wav"], check=True)
        words = len(TAG.sub("", text).split())
        tempo = min(MAX_TEMPO, max(1.0, dur(f"{out}/{name}.tight.wav") / (words / TARGET_WPS))) if words else 1.0
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{out}/{name}.tight.wav", "-af",
                        f"atempo={tempo:.3f},highpass=f=80,{PUNCH}", "-ar", "48000", "-c:a", "libmp3lame",
                        "-b:a", "192k", f"{out}/{name}.mp3"], check=True)
        for f in (f"{out}/{name}.raw.mp3", f"{out}/{name}.tight.wav"): os.remove(f)
        meta[name] = {"text": TAG.sub("", text), "engine": f"elevenlabs/{model}", "voice_id": voice_id,
                      "tempo": round(tempo, 3), "duration": round(dur(f"{out}/{name}.mp3"), 3)}
        print(f"{name}: {meta[name]['duration']}s  tempo {tempo:.2f}")
    json.dump(meta, open(f"{out}/vo.json", "w"), indent=1, ensure_ascii=False)
    return meta

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    v = sub.add_parser("voices"); v.add_argument("--gender", choices=["male", "female"], default="male")
    v.add_argument("--language", default="ms")
    a = sub.add_parser("add"); a.add_argument("owner"); a.add_argument("voice_id"); a.add_argument("--name", default="Narrator")
    s = sub.add_parser("speak"); s.add_argument("--script", required=True); s.add_argument("--voice-id"); s.add_argument("--voice", help="preset name from scripts/voices.json, e.g. lelaki")
    s.add_argument("--out", required=True); s.add_argument("--language", default="ms")
    s.add_argument("--model", default="eleven_v3", choices=["eleven_v3", "eleven_multilingual_v2"])
    args = ap.parse_args()
    if args.cmd == "voices": voices(args.gender, args.language)
    elif args.cmd == "add": print(call("POST", f"/v1/voices/add/{args.owner}/{args.voice_id}", {"new_name": args.name}).decode())
    else:
        vid = args.voice_id
        if args.voice:
            presets = json.load(open(os.path.join(os.path.dirname(__file__), "voices.json")))
            vid = presets[args.voice]["voice_id"]
        if not vid: raise SystemExit("give --voice-id or --voice")
        speak(read_script(args.script), vid, args.out, args.model, args.language)
