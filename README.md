# TikTok video: Foldable Storage Box (9:16, 30s)

## Main video: 3D animation

`out/storage_box_tiktok_3d.mp4`: 1080×1920, 30fps, 30s. Fully animated in 3D, with nothing taken from
the product photo; the photo is only the reference for the box design. Follows all 6 storyboard scenes:

| Time | Scene |
|---|---|
| 0–6s | Hana sits on the edge of the bed, hands on her head (seen from behind, no face), camera pans across the messy room and full wardrobe |
| 6–10s | Over-the-shoulder shot: her hands scroll the phone and the feed stops on the storage box, then a cut to the black and white boxes arriving at the door |
| 10–15.5s | Hands put the duvet and pillow into the black box (brown lid), then folded clothes into the white box, then a low angle on the wheels as the box rolls. Checklist: Large Capacity / Foldable Structure / Silent Rollers |
| 15.5–20.5s | Tracking shot of her pushing the full black box, then she folds the empty spare box flat, then a wide shot of the tidy room |
| 20.5–27.4s | Close-up of both boxes, her hand taps the lid twice; COD / 24 Hours / 1 Month Warranty badges |
| 27.4–30s | Hero shot with lids open + TikTok PayLater, 0% Installments, "Dapatkan Sekarang! Klik keranjang 🛒" |

Box model (`anim/main.js`, `makeBox`): ribbed panels, two front panels with handle slots, lid with the
double-diamond emboss and notch row on the inside, four casters, and real folding panels. Black box with a
brown lid, white box with a white lid.

### Audio

- **Voiceover:** Malay female voice (Microsoft Edge neural voice `ms-MY-YasminNeural`), the 6 storyboard lines,
  read a little fast so they fit in 30s. The files are in `anim/audio/vo0..vo5.wav` (made with `anim/audio/tts.py`).
- **Music:** a soft, light pop loop (~100 BPM) synthesised in `anim/audio/build_audio.py`, so there are no copyright issues.
  Scene 1 is quiet and muffled, the drums come in when Hana finds the box, and there is a final hit at the CTA.
  The music drops automatically while she speaks.
- Mixed to -14 LUFS (TikTok level). Scene timing follows the voice: see `anim/timing.json`.

### Re-rendering

```
python3 anim/audio/build_audio.py        # voiceover + music -> out/audio_mix.wav
node anim/render.cjs preview 1.5 9 22    # still frames -> out/anim_preview/
node anim/render.cjs video 4             # 4 parallel workers -> out/storage_box_tiktok_3d.mp4 (with audio)
```
Needs Node, Playwright + Chromium, and ffmpeg. three.js is vendored in `anim/vendor`.
If `out/anim_frames/` already holds frames, they are reused: empty that folder first after changing the animation.

## Other files

| File | What it is |
|---|---|
| `PROMPTS.md` | Per-scene prompts for AI video tools (Veo/Kling/Sora) if you also want a realistic version |
| `voiceover.srt` | Voiceover subtitles |
| `out/storage_box_tiktok.mp4`, `render.py` | Earlier version (slideshow from the product photo) |
| `assets/product.jpg` | Box design reference |
