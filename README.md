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

---

# Susu Kambing Talbinah: 2D cartoon ad

**Final render:** [`out/talbinah.mp4`](out/talbinah.mp4), 1080×1920, 30 fps, 28.5 s.
Remotion composition `TalbinahAd` (`TalbinahAdSafeZones` shows the safe-area overlay).

| Scene | What happens | On-screen text |
|---|---|---|
| 1 Hook | Stressed mum (stress scribble, sweat drop, hand to forehead); boy pouts and shoves the milk away; the box peeks in on "cuba yang ni!" | ANAK TOLAK SUSU? 😩 |
| 2 Produk | Mum holds up the dark-blue box on a sunburst; barley, dates, honey and pomegranate pop in as each is named | Susu Kambing + Kurma Ajwa + Barli, plus ✓ Halal / ✓ 0% Lemak Trans / ✓ Tiada Tambahan Gula Putih in sync with the voiceover |
| 3 Seisi keluarga | Dad, mum and two kids sip milk under a warm lamp, ending with milk moustaches and floating hearts | Sesuai untuk SEISI KELUARGA 👨 👩 👧 👦 |
| 4 CTA | Hero box with confetti, five mini boxes counting in, a "JIMAT RM100!" burst | 5 BOX = RM150 (RM30/box) 🔥 and a yellow "Tekan troli kuning 👇" pill |

### Audio
- **Voiceover:** `python3 talbinah/voiceover.py` (Google TTS, Malay), generated phrase by phrase so the pauses are short, then sped up at most 1.3×. `python3 talbinah/vo_timing.py` adds Whisper word timestamps, which drive when the ingredients, chips, badge and CTA appear.
- **Music and SFX:** `python3 talbinah/music.py 30` synthesizes an original ukulele/marimba bed plus pop, sparkle, whoosh and ding effects, so there are no licensing issues. The music ducks under the voiceover.

### Casual storyteller voiceover (ElevenLabs)
`talbinah/voiceover_elevenlabs.py` follows the style of the reference TikTok the client liked: a confident, friendly
female storyteller in casual KL Malay, short punchy sentences, ~3 words/s, very few pauses, a witty closer,
compressed to a loud, even level (the reference measured about 210 Hz median pitch, 3.0 words/s, -12 LUFS).
It matches the style only and does not clone the creator's voice.
> Anak korang tolak susu? Mak pujuk pun, tetap geleng. Okay. Cuba yang ni.
> Susu Kambing Talbinah. Susu kambing, barli, kurma ajwa, dengan madu. Satu kotak. Halal, lemak trans zero, gula putih pun takde tambah.
> Bukan untuk budak je. Ayah minum, mak minum, anak-anak pun. Seisi keluarga, satu kotak.
> Lima box, RM150 je. Jimat RM100. Tekan troli kuning. Lepas tu, tengok anak minum sampai habis.

Needs an ElevenLabs key as a cloud-environment Network secret (host `api.elevenlabs.io`, header `xi-api-key`)
or `ELEVENLABS_API_KEY`. Then:
```
python3 talbinah/voiceover_elevenlabs.py --list-voices            # pick a female Malay voice
python3 talbinah/voiceover_elevenlabs.py --add <owner_id> <voice_id>
python3 talbinah/voiceover_elevenlabs.py --voice-id <voice_id>    # no speed-up: natural pace
python3 talbinah/vo_timing.py                                     # re-sync visuals to the new words
npx remotion render src/index.ts TalbinahAd out/talbinah.mp4 --codec=h264 --crf=18 --browser-executable=$REMOTION_CHROME
```

### Timing note
The storyboard is 25 s (5/8/6/6). The TTS read of scene 2's line needs about 9.3 s even at 1.3×, so scene 2 runs 10 s and scene 4 holds about 7 s for the CTA. Scene lengths are computed from the voiceover (`src/talbinah/timeline.ts`). Drop in a real recorded voiceover with the same file names and the scenes shrink back toward the storyboard timing.

### Using the real product box
The box in the video is a drawn placeholder. Save the pack shot as `public/talbinah/product.png` (transparent PNG is best), set `PRODUCT_IMAGE = "talbinah/product.png"` in `src/talbinah/config.ts`, and re-render:
`npx remotion render src/index.ts TalbinahAd out/talbinah.mp4 --codec=h264 --crf=18 --browser-executable=$REMOTION_CHROME`

---

# Narrator tool (any story, male or female voice)

`scripts/narrate.py` voices any script in the "TikTok storyteller" style: casual Malay, ~3 words/s, tight pauses,
loud and even. It uses ElevenLabs (key as a Network secret for `api.elevenlabs.io`, header `xi-api-key`).

```
python3 scripts/narrate.py voices --gender male                  # shortlist of Malay storyteller voices + preview links
python3 scripts/narrate.py add <owner> <voice_id> --name "Narrator Lelaki"
python3 scripts/narrate.py speak --script story.txt --voice-id <voice_id> --out public/story/vo
```
`story.txt`: one line per scene, e.g. `s1: [calm] Malam tu, Firdaus tak boleh tidur.` ([tags] steer the delivery).
Output: `s1.mp3 …` plus `vo.json` with durations, ready for Whisper word timing and a Remotion composition.
