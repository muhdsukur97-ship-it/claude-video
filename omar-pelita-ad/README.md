# Omar × Pelita Solar: Ramadan TikTok ad

| File | What it is |
|---|---|
| `omar_pelita_2d.mp4` | **2D animated version with voice**, 45.1 s, 1080×1920 (9:16). Uses the ElevenLabs recording (`assets/voice_omar.mp3`). Omar's mouth follows the loudness of the voice, captions appear as each word is spoken, and the music ducks under the voice. Also has the forehead tap, picking up and planting the torch, day-to-night change, and torches switching on with flickering flames. The end card uses the real product photo. |
| `animate2d.py` | Renders the 2D version (`python3 animate2d.py`). Needs `pip install pycairo numpy pillow` and ffmpeg. The dialogue lines are the `Line(...)` entries; word timings for the recording are in `TIMING`. A new recording needs new timings. |
| `omar_pelita_animatic.mp4` | 33.7 s, 1080×1920 (9:16) animatic built from the reference art: 7 scenes, Ken Burns camera moves, karaoke Malay captions, the night switch-on with flickering flames, and a "beg kuning" end card. **Silent**: add voiceover and music in CapCut. |
| `PROMPTS.md` | Prompt pack for generating the full 3D-animated, lip-synced version in an AI video generator, with character and product consistency locks. |
| `render.py` | Re-renders the animatic (`python3 render.py`). Needs Python with Pillow and NumPy, plus ffmpeg. Captions and timings are in the `Scenes` class. |
| `assets/` | The original character sheet and product reference image. |
