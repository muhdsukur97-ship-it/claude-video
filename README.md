# Omar Mencari Durian Tengah Malam — iklan animasi 3D (9:16)

Iklan animasi 3D untuk **Lampu Solar LED Floodlight**, dijana sepenuhnya secara prosedur
(three.js + Chromium tanpa kepala, suara TTS Bahasa Melayu, bunyi & muzik disintesis).

Hasil akhir: `build/omar_durian.mp4` (1080×1920, 30 fps, ~85 s, H.264 + AAC). Folder `build/` tidak disimpan dalam git.

## Struktur

| Fail | Fungsi |
|---|---|
| `web/omar.js` | Watak Omar (kepala diukir, rambut pendek kusut, T-shirt biru gelap, seluar panjang), rig, ekspresi muka, mulut lip-sync |
| `web/product.js` | Model lampu (badan hitam, reflektor prisma, panel LED, paparan bateri bulat, tombol sisi, pendakap U), panel solar, telefon |
| `web/world.js` | Set: dalam rumah kampung, belakang rumah panggung (pokok durian, kereta, pisang, kelapa, pangkin, tempayan), studio produk |
| `web/director.js` | Semua shot / kamera / animasi untuk Scene 1–6 (fungsi tulen masa `t`) |
| `web/overlay.js` | Sari kata gaya TikTok, "DUSSS!", label ciri produk, CTA beg kuning, kad penutup |
| `web/timeline.json` | Masa scene, dialog, kesan bunyi dan muzik |
| `tools/lines.json` | Skrip dialog (teks sari kata + ejaan sebutan untuk TTS) |
| `tools/gen_tts.py` | Suara Omar (Meta MMS-TTS `facebook/mms-tts-zlm`, Bahasa Melayu) |
| `tools/import_vo.py` | Import suara luar (ElevenLabs): potong setiap baris dialog secara automatik |
| `voices/shahrul/` | Suara Shahrul (ElevenLabs) yang disimpan untuk cerita lain — lihat README di dalamnya |
| `tools/gen_audio.py` | Kesan bunyi, ambien cengkerik, muzik, campuran, data lip-sync |
| `tools/render.mjs` | Render frame demi frame melalui Playwright/Chromium → ffmpeg |
| `tools/render_parallel.sh` | Render selari + gabung audio |

## Bina semula

```bash
npm install                        # three, fon
pip install torch transformers soundfile scipy
python3 tools/gen_tts.py           # suara MMS, ATAU suara Shahrul:
# python3 tools/import_vo.py voices/shahrul/takes/omar_durian_full_take.mp3 --ranges
python3 tools/gen_audio.py         # audio + lipsync.json
tools/render_parallel.sh 1 3 build/omar_durian.mp4
```

Pratonton satu frame: `node tools/render.mjs --still 31.5 frame.jpg --scale 0.5`
