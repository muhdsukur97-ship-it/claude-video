#!/usr/bin/env python3
"""Talbinah ad voiceover: female TikTok-storyteller voice via scripts/narrate.py.

usage:
  python3 scripts/narrate.py voices --gender female      # pick a voice, then `add` it if needed
  python3 talbinah/voiceover_elevenlabs.py --voice-id <id>
  python3 talbinah/vo_timing.py                          # re-sync visuals, then render TalbinahAd
"""
import argparse, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from narrate import speak  # noqa: E402

# Casual KL Malay, short punchy sentences, a witty closer (style of the reference TikTok).
LINES = {
    "s1": "[curious] Anak korang tolak susu? [sighs] Mak pujuk pun, tetap geleng. [confident] Okay. Cuba yang ni.",
    "s2": "[confident] Susu Kambing Talbinah. Susu kambing, barli, kurma ajwa, dengan madu. Satu kotak. "
          "Halal, lemak trans zero, gula putih pun takde tambah.",
    "s3": "[warmly] Bukan untuk budak je. Ayah minum, mak minum, anak-anak pun. Seisi keluarga, satu kotak.",
    "s4": "[excited] Lima box, RM150 je. Jimat RM100. Tekan troli kuning. "
          "[playfully] Lepas tu, tengok anak minum sampai habis.",
}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice-id", required=True)
    ap.add_argument("--model", default="eleven_v3", choices=["eleven_v3", "eleven_multilingual_v2"])
    a = ap.parse_args()
    speak(LINES, a.voice_id, "public/talbinah/vo", a.model)
    print("now run: python3 talbinah/vo_timing.py")
