# Suara: Shahrul – Resonant Documentary Narrator (ElevenLabs)

Folder ini simpan suara Shahrul supaya boleh digunakan semula untuk cerita/iklan lain.

| Fail | Isi |
|---|---|
| `voice.json` | Voice ID, link dan setting ElevenLabs yang digunakan (stability 50, similarity 75) |
| `takes/omar_durian_full_take.mp3` | Rakaman penuh asal dari ElevenLabs (112 s, termasuk label scene) |
| `takes/omar_durian_phrases.json` | Transkrip setiap frasa dalam rakaman itu, dengan masa |
| `clips/omar_durian/*.flac` | 10 baris dialog Omar yang sudah dipotong bersih + `durations.json` |

## Buat cerita baharu dengan suara ini

1. **Tulis skrip** dalam fail baris (format sama seperti `tools/lines.json`):
   setiap baris ada `id`, `text` dan `subs` (sari kata ikut ayat).
2. **Jana suara di ElevenLabs**: buka link dalam `voice.json`, pilih suara Shahrul,
   setting Stability 50 % dan Similarity 75 %. Tampal semua baris dialog dalam
   satu kotak, satu baris satu perenggan, dengan jarak (baris kosong) antara baris.
   Label scene atau nota boleh ada; skrip import akan abaikan.
3. **Muat naik fail .mp3** di sini, kemudian:
   ```bash
   python3 tools/import_vo.py <fail.mp3> --lines <fail-baris.json> --keep voices/shahrul/clips/<nama-cerita>
   ```
   Skrip ini potong setiap baris secara automatik (Whisper + padanan teks),
   cetak masa yang dijumpai, dan tulis `build/vo/*.wav` + `durations.json`
   untuk lip-sync dan sari kata. `--keep` simpan potongan dalam folder ini.
4. Teruskan seperti biasa: `python3 tools/gen_audio.py`, kemudian render.

Untuk mengulang import cerita Omar dengan masa yang sudah disemak tangan:
`python3 tools/import_vo.py voices/shahrul/takes/omar_durian_full_take.mp3 --ranges`

**Nota:** ayat baharu mesti dijana di ElevenLabs. Projek ini tidak meniru (clone)
suara orang sebenar daripada sampel. Klip lama hanya boleh dipakai semula untuk
ayat yang sama (contoh: baris CTA "Korang yang nak lampu macam ni…").
