# TikTok video: Foldable Storage Box (9:16, 30s)

| File | What it is |
|---|---|
| `out/storage_box_tiktok.mp4` | Ready-to-post 1080×1920, 30fps, 30s draft video built from the product photo. Follows the storyboard's 6 scenes with Malay text overlays, burned-in voiceover subtitles, feature checklist, COD/24h/warranty badges and a PayLater + "Klik keranjang" CTA. The audio track is silent: add the voiceover and music in CapCut/TikTok. |
| `PROMPTS.md` | English prompts for each scene, for AI video tools (Veo/Kling/Sora/Hailuo), with product-consistency rules, a negative prompt and the Malay voiceover script. Use these to make the ultra-realistic "hands only" version. |
| `voiceover.srt` | Voiceover subtitles timed to the video. |
| `render.py` | Script that builds the MP4: `python3 render.py` (or `--preview` for still frames). Needs Pillow, numpy and ffmpeg. |
| `assets/product.jpg` | Reference product image. |

Scenes 1–2 (messy room, scrolling the phone) use stylized stand-ins, because the only source is one
product photo. For real footage of those scenes, generate them with `PROMPTS.md` or film them, then
swap them in over the same timings.
