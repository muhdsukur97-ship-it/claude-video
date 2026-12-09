# TikTok video: Foldable Storage Box (9:16, 30s)

## Main video: 3D animation

`out/storage_box_tiktok_3d.mp4`: 1080×1920, 30fps, 30s. Fully animated in 3D, with nothing taken from
the product photo; the photo is only the reference for the box design. Follows all 6 storyboard scenes:

| Time | Scene |
|---|---|
| 0–4s | Hana sits on the edge of the bed, hands on her head (seen from behind, no face), camera pans across the messy room and full wardrobe |
| 4–8s | Over-the-shoulder shot: her hands scroll the phone and the feed stops on the storage box, then a cut to the black and white boxes arriving at the door |
| 8–15s | Hands put the duvet and pillow into the black box (brown lid), then folded clothes into the white box, then a low angle on the wheels as the box rolls. Checklist: Large Capacity / Foldable Structure / Silent Rollers |
| 15–21s | Tracking shot of her pushing the full black box, then she folds the empty spare box flat, then a wide shot of the tidy room |
| 21–28s | Close-up of both boxes, her hand taps the lid twice; COD / 24 Hours / 1 Month Warranty badges |
| 28–30s | Hero shot with lids open + TikTok PayLater, 0% Installments, "Dapatkan Sekarang! Klik keranjang 🛒" |

Box model (`anim/main.js`, `makeBox`): ribbed panels, two front panels with handle slots, lid with the
double-diamond emboss and notch row on the inside, four casters, and real folding panels. Black box with a
brown lid, white box with a white lid.

The audio track is silent. Record the voiceover (script in `PROMPTS.md`, timing in `voiceover.srt`) and
add music in CapCut or TikTok. The subtitles are already burned into the video.

### Re-rendering

```
node anim/render.cjs preview 1.5 9 22    # still frames -> out/anim_preview/
node anim/render.cjs video 4             # 4 parallel workers -> out/storage_box_tiktok_3d.mp4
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
