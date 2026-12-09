# Ride: Penang bridge edit

Vertical (1080×1920, 60 fps) edit of a motorbike ride over the bridge to Pulau Pinang, with
Whisper word-by-word captions and Remotion motion graphics.

**Final render:** [`out/ride.mp4`](out/ride.mp4)

## Pipeline

| Step | Command | Output |
|---|---|---|
| 1. Fetch source + H.264 proxy | `npm run fetch` | `public/source.mov`, `public/source.mp4` (git-ignored) |
| 2. Transcribe (faster-whisper `large-v3`, word timestamps, + ffmpeg silencedetect) | `python3 scripts/transcribe.py public/source.mp4 data/transcript.raw.json --lang ms --prompt "Lagu loghat Pulau Pinang tentang feri, jambatan dan Tanjung."` | `data/transcript.raw.json` |
| 3. Plan the edit (cut silences, fillers, repeated takes; apply lyric fixes) | `npm run plan` | `data/edit.json` |
| 4. Preview | `npm run studio` | Remotion Studio (`SafeZoneCheck` shows the safe-area overlay) |
| 5. Render | `REMOTION_CHROME=/path/to/chrome-headless-shell npm run render` | `out/ride.mp4` |

Needs `ffmpeg`, Node 18+, and `pip install faster-whisper`.

### What the auto-cut found on this clip
The audio is a song with Penang-dialect Malay lyrics playing over the ride. ffmpeg found no
silence (the music never drops below -35 dB), and Whisper found no filler words or repeated
takes, so `data/edit.json` keeps the full 18.3 s. Cutting would only have chopped the music
mid-beat. The planner (`scripts/plan_edit.py`) does cut all three when they are present
(it was checked on a synthetic transcript containing a restart, an "um", a stutter and a gap),
so the same pipeline works on talking-head footage.

### Lyrics (after manual fixes in `data/corrections.json`)
> Kalau naik feri, kena masuk ikut jeti.
> Kalau ramai kawan, masuklah ikut jambatan.
> Cuba hidung mancung, bukan semua pelancong.
> Kami anak Tanjung, anak mami Jelutong.
> Mailah sini, Pulau Pinang.

"Kami" (Whisper: "Combi/Cumbia") and "mami Jelutong" (Whisper: "mani duduk-duduk" / "mani dujutong")
are best guesses; edit `data/corrections.json` and rerun `npm run plan` to change them.

## Safe zones
`src/safeZones.ts` takes the stricter of TikTok and Instagram Reels on each edge:
top 250 px, bottom 500 px, right 150 px, left 70 px, which leaves an 860×1170 safe box. All text
(title, location chip, progress bar and captions) is laid out inside that box. Captions are
anchored 40 px above the bottom limit and capped at two lines.

## Motion graphics
- **Title**: "RIDE" punches in skewed, with a scrolling lane-line stripe, then blasts off left.
- **HUD**: a "Pulau Pinang" location chip and a road-style progress bar with a bike riding to a finish flag.
- **Captions**: each word pops in at its Whisper timestamp; the word being sung turns lane-line yellow.
- **Line accents**: wind streaks plus a small punch-in zoom on every new lyric line, a slow push-in over the whole clip, and a light contrast/saturation grade.

Fonts (Montserrat, Anton; SIL OFL) are vendored in `public/fonts` so renders work offline.
