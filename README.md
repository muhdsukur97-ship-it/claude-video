# claude-video

Template video menegak (9:16) gaya **"bedah fakta"** dibina dengan [Remotion](https://remotion.dev),
dan skill Claude Code untuk menghasilkannya dari topik atau poster produk.

- Skill: [`.claude/skills/video-bedah-fakta/SKILL.md`](.claude/skills/video-bedah-fakta/SKILL.md)
- Enjin: [`video/`](video)
- Contoh: `video/projects/demo` (explainer), `video/projects/lampu-solar` (promosi produk)

## Mula

```bash
cd video
npm install
npm run new -- projek-saya              # salin template
# edit projects/projek-saya/script.json, letak gambar dalam img/
npm run render -- projects/projek-saya  # -> out/projek-saya.mp4 + preview
```

Atau dalam Claude Code: *"buat video bedah fakta tentang …"* / *"buat video promosi dari poster ni"*.

Nota: `music.mp3` & sfx dalam template disintesis (bebas hak cipta) sebagai placeholder.
Remotion percuma untuk individu & syarikat kecil; lihat lesen Remotion untuk kegunaan syarikat.
