---
name: video-bedah-fakta
description: Hasilkan video menegak 9:16 (TikTok/Reels/Shorts) gaya "bedah fakta" – latar navy gelap, teks tebal Anton putih + warna aksen, kotak highlight, kad maklumat yang muncul satu demi satu, nombor mengira, timeline, VS, peralihan & kesan hentakan. Sesuai untuk video explainer, semak fakta, dan promosi/review produk. Guna bila pengguna minta "buat video", "edit video macam ni", "video bedah fakta", "video promosi produk", atau beri topik/poster produk untuk dijadikan video.
---

# Video gaya "Bedah Fakta"

Enjin: projek Remotion dalam `video/` (repo ini). Setiap video = satu folder `video/projects/<nama>/`
yang mengandungi `script.json` + aset (gambar, muzik, sfx). Rupa diambil dari rujukan TikTok
(explainer politik "bedah fakta"): latar gelap + foto dimalapkan, bar topik di atas, logo di bawah,
blok teks/kad yang terbina satu persatu.

## Aliran kerja

1. **Faham brief.** Topik, tujuan (fakta / promosi), sasaran, CTA, warna jenama, logo.
   - Info mesti datang dari pengguna (teks, poster, dokumen) atau sumber yang disahkan.
     **Jangan reka spesifikasi, statistik atau dakwaan.** Jika cari di web, guna hanya yang sahih
     dan beritahu pengguna apa yang tak dapat disahkan.
2. **Sediakan projek:** `cd video && npm install` (sekali) kemudian `npm run new -- <nama>`.
   Ini salin `projects/_template` (muzik placeholder + sfx pop/whoosh).
3. **Aset.** Letak gambar dalam `projects/<nama>/img/`. Dari poster produk, potong produk &
   buang latar cerah dengan `python3 -I video/scripts/cutout.py <poster> <out.png> x0 y0 x1 y1`
   (flood-fill dari tepi; produk mesti dikelilingi latar cerah). Objek putih di atas latar putih
   (cth. remote) – guna potongan segi empat sebagai blok `image` gaya kad.
4. **Tulis `script.json`** (format di bawah). Struktur yang berkesan:
   - Scene 1 = **HOOK** 2.5–3.5s (soalan/masalah, `impact: true`, kotak merah).
   - Bina isi: 1 idea per scene, 3–6s setiap satu, maks ±5 blok per scene.
   - Tutup dengan kesimpulan / **CTA** (blok `cta`).
   - Teks pendek & HURUF BESAR. Satu perkataan kunci per baris diwarnakan (`*kata*`) atau dikotak (`[kata]`).
   - Pelbagaikan `transition` antara scene; jangan semua sama.
5. **Semak:** `npm run render -- projects/<nama> --check` (fail hilang, jenis blok salah, masa melebihi scene).
6. **Uji frame:** `npm run render -- projects/<nama> --still 6.5 --scale 0.5` → `out/<nama>-6.5s.png`. Lihat gambar itu.
7. **Render penuh:** `npm run render -- projects/<nama>` → `out/<nama>.mp4` dan `out/<nama>-preview.jpg`
   (1 frame setiap scene, diambil pada 88% scene). **Buka preview & semak**: blok belum muncul (scene terlalu pendek),
   teks bertindih, terkeluar kanvas, ruang kosong
   melampau (isi dengan produk/ikon/`layout: "middle"`), kontras. Betulkan dan render semula.
8. Hantar MP4 kepada pengguna & senaraikan apa yang boleh ditukar (muzik, logo, teks CTA).

Render ±1–2 minit untuk video 45s. Pelayar dikesan automatik (`/opt/pw-browsers`) atau
`REMOTION_BROWSER_EXECUTABLE`. Pratonton interaktif: `npx remotion studio --public-dir projects/<nama> --props projects/<nama>/script.json`.

## Suara latar (voiceover)

- Beri pengguna skrip ayat **tanpa label scene** dalam teks yang akan dibaca (TTS seperti ElevenLabs akan
  membaca "SCENE 01" juga). Pisahkan scene dengan baris kosong sahaja.
- Paling mudah: satu fail suara setiap scene → `"audio": "vo/sceneNN.mp3"` dan buang `duration`
  (render.mjs isi durasi = panjang audio + 0.5s).
- Jika pengguna beri **satu fail panjang**: `python3 -I scripts/transcribe.py vo.mp3 words.json`
  (cap masa setiap perkataan), cari sempadan scene, potong dengan `ffmpeg -ss A -to B` ke `vo/sceneNN.mp3`.
  Buang bahagian yang tak patut ada (cth. label scene yang terbaca).
- Selaraskan blok dengan perkataan: `at` = masa perkataan (dari awal klip) − 0.2s. Contoh: nombor
  muncul tepat bila disebut, `switcher.every` ikut jarak antara perkataan pilihan.
- Semak semula: transkrip video akhir, dan pastikan suara ±10 dB lebih kuat dari muzik (`music.duckTo`).

## Format `script.json`

```jsonc
{
  "topic": "TOPIK DI BAR ATAS",
  "brand": { "rightLabel": "BEDAH FAKTA", "logo": "img/logo.png", "logoText": "LOGO\nANDA", "accent": "#e3172d" },
  "music": { "src": "music.mp3", "volume": 0.35, "duckTo": 0.45 },   // diulang; diperlahankan jika ada suara
  "voiceover": { "src": "vo.mp3" },                                  // pilihan, satu fail untuk seluruh video
  "sfx": { "pop": "sfx/pop.mp3", "whoosh": "sfx/whoosh.mp3", "volume": 0.45 },
  "transition": "whip",          // default semua scene: cut | zoom | slide | flash | glitch | whip
  "progressBar": true,           // bar kemajuan nipis di atas
  "safeFrame": true,             // bingkai hitam di sekeliling (macam rujukan), default true
  "scenes": [ {
    "duration": 4,               // saat. Kosong + ada "audio" => ikut panjang audio
    "bg": "img/foto.jpg",        // gambar/video latar (dimalapkan automatik). Kosong = navy
    "bgBrightness": 0.38, "bgBlur": 1.5,
    "illustration": true,        // lencana "ILUSTRASI"
    "layout": "top",             // top | middle (tengah menegak, rata kiri) | center
    "transition": "flash",
    "particles": true,           // atau warna "#ffb070"
    "stagger": 0.7,              // jarak auto antara blok (s)
    "audio": "vo/scene1.mp3",    // suara untuk scene ini
    "note": "untuk editor sahaja",
    "blocks": [ ... ]
  } ]
}
```

### Markup teks (semua blok teks)
`*kata*` = warna aksen · `[kata]` = kotak aksen (teks putih) · `{kata}` = kotak putih · `\n` atau array = baris baru.

### Medan biasa setiap blok
`at` (saat muncul, default auto), `out` (saat hilang), `impact` (zoom+goncang+kilat),
`pos` {x,y,w,h,rotate} kedudukan bebas dalam kanvas 1080×1920, `mt` margin atas, `sfx` bunyi khas.

### Blok
| type | medan | guna |
|---|---|---|
| `tag` | text, variant red/outline/white | label kecil atas tajuk |
| `headline` | text (string/array), size xl/lg/md/sm, align | tajuk besar, perkataan muncul satu-satu |
| `fakta` | number, label ("FAKTA") | "FAKTA #1" + garis |
| `point` | text, label, icon, variant card/plain/red | senarai poin dengan ikon bulat |
| `stat` | value, prefix, suffix, decimals, label, icon, variant | nombor mengira naik |
| `quote` | text, label, variant default/red | petikan dalam kad |
| `image` | src, width(0–1), tilt, align, style card/plain/cutout, caption, height | screenshot/foto pop masuk |
| `timeline` | items[{year,label,highlight}] | garis masa 2 titik atau lebih |
| `vs` | left/right {text,src,color} | perbandingan |
| `case` | label, tag | "KES 01/09 [DADAH]" |
| `text` | text, size sm/md/lg, align, color muted/white/red | teks kecil jarak huruf lebar |
| `icon` | icon, size, color | ikon besar (penutup) |
| `divider` / `spacer` | width / size | pemisah / ruang |
| `row` | blocks[], flex[], gap | letak blok sebelah-menyebelah |
| `product` | src (PNG lutsinar), width, glow, rays, powerOn, shine, float, panel{x,y,w,h}, tints[{color,at}] | hero produk bercahaya |
| `switcher` | src, panel, items[{label,sub,color}], every | produk + cip pilihan (cth. warna cahaya) bertukar |
| `features` | items[{icon,title,sub}], cols | grid kad kelebihan |
| `badges` | items[{icon,text}] | baris ikon kepercayaan |
| `cta` | text, sub, icon, arrow | butang berdenyut + anak panah |
| `battery` | value, label | bateri terisi + peratus |

Ikon: x check shield cuffs question mic user users arrow flask calendar alert scale doc money eye lock
flag pin clock chart link star sun moon battery bulb solar drop plug factory headset zap cart truck remote sparkle gift.
Ikon `x`/`alert` (atau variant red) dapat bulatan aksen penuh.

`panel` = kawasan bahagian bercahaya dalam gambar produk (pecahan 0–1), untuk kesan lampu hidup / tukar warna.

## Panduan gaya
- Aksen merah `#e3172d` untuk berita/fakta; ikut warna jenama untuk produk (cth. oren `#f26a21`).
- Latar: foto berkaitan (dimalapkan automatik) atau `bg` gradien gelap. Jangan latar cerah.
- Muzik: `music.mp3` dalam template ialah placeholder sintetik. Minta pengguna beri muzik berlesen.
- Jangan guna nama/logo/aset pencipta rujukan; guna jenama pengguna sendiri.
- Jangan impersonate orang/organisasi sebenar, dan jangan hasilkan dakwaan palsu tentang orang sebenar.

Contoh lengkap: `video/projects/demo` (explainer) dan `video/projects/lampu-solar` (promosi produk).
