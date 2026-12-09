# Omar × Pelita Solar: AI video prompt pack (9:16, about 35 s)

Use these prompts to generate the full 3D-animated, lip-synced commercial in an
AI video generator that supports **image-to-video** and **native dialogue audio /
lip-sync** (for example Google Veo 3 or Kling with lip-sync). Generate each scene
as its own clip, then cut them together.

## How to keep Omar and the product consistent

1. **Always start from a reference frame (image-to-video), never text only.**
   Crops of the panels in `assets/omar_character_sheet.png` make good start frames:
   | Scene | Start frame panel |
   |---|---|
   | 1 | smiling close-up (top middle) |
   | 2 | surprised, hand on forehead (top right) |
   | 3 | holding torch (middle right) |
   | 4 | crouching, planting torch (bottom middle) |
   | 5 | product image `assets/product_reference.jpg`, darkened |
   | 6 | thumbs up with torch at dusk (bottom right) |
2. If the tool accepts extra reference images, also attach the **full-body sheet**
   (left side) and the **product image** to every scene.
3. Paste the **CHARACTER LOCK** and **PRODUCT LOCK** blocks into every prompt, word for word.
4. Set aspect ratio to **9:16** and length to the clip's duration. Generate 3–4
   takes per scene and keep the one where the torch matches best.

### Want 2D instead of 3D?
In every prompt below, replace "premium 3D animated film style" with:
> clean 2D cartoon animation, flat vector colours with soft cel shading, bold
> clean outlines, expressive cartoon faces, smooth 24 fps character animation,
> warm festive colour palette

and add "2D, hand-drawn cartoon, flat colours" to the start of each scene
prompt. Use `omar_pelita_2d.mp4` as the timing reference.

### CHARACTER LOCK (paste into every scene)
> Omar, a friendly young Malay man in his mid-20s, premium 3D animated film style.
> Wavy, voluminous dark-brown/black hair swept up at the front; thick dark
> eyebrows; large warm brown eyes; light-tan skin; neat short goatee and thin
> moustache; friendly wide smile. Wears a dark olive-green baju-melayu-style
> shirt with a mandarin collar, a short button placket with small cream buttons
> and a left chest pocket, sleeves rolled to the forearm; a black digital watch on
> the left wrist; beige chino trousers; black two-strap slide sandals. Same face,
> hairstyle, outfit, colours and body proportions as the reference image. Do not
> change his appearance.

### PRODUCT LOCK (paste into every scene with the torch)
> The solar flame torch light exactly as in the product reference: a black
> cylindrical/oval cage made of horizontal slats with ornate cut-out swirl
> patterns, a round dark-blue solar panel on the flat top, an orange flickering
> LED flame visible inside the cage, a black tapered handle that narrows into a
> spike stake. Keep the same shape, proportions, slat pattern and colours. Do not
> redesign, add parts, add text or change the product.

### NEGATIVE / AVOID (if the tool has a negative prompt field)
> different face, changed hairstyle, different clothes, extra fingers, distorted
> hands, redesigned torch, real fire, smoke, wrong colours on the torch, logos,
> on-screen text, subtitles, watermark, horizontal format

---

## Scene 1: After iftar (≈5 s)
> [CHARACTER LOCK] Inside a cosy traditional Malaysian kampung house at dusk
> during Ramadan: wooden walls and floor, rattan details, kerosene-style lamps
> and warm amber light, an empty iftar plate and a glass of sirap bandung on a
> small table. Omar is relaxing on a soft sofa, leans back, rubs his stomach
> contentedly and smiles at the camera. Medium shot, slow push-in, shallow depth
> of field, warm peaceful mood.
> Dialogue (Malay, relaxed and happy, natural lip-sync): "Fuhh… lega dapat berbuka. Tak sabar nak raya!"
> Audio: soft ambience, distant kampung evening sounds.

## Scene 2: He remembers (≈6 s)
> [CHARACTER LOCK] Same living room and lighting. Omar suddenly freezes, his eyes
> widen, he taps his forehead with his palm and looks surprised, then glances
> towards the window. Quick punch-in to a close-up on his face.
> Dialogue (Malay, surprised then worried, natural lip-sync): "Eh! Pelita solar belum pasang lagi! Raya lagi seminggu ni. Kalau tak pasang pelita, tak meriah la Ramadan tahun ni!"
> Audio: comedic "ding" sting on the forehead tap.

## Scene 3: Product reveal (≈4 s)
> [CHARACTER LOCK] [PRODUCT LOCK] Omar picks up one solar flame torch light from
> beside the sofa and holds it up proudly next to his face, turning it slightly
> so the solar panel on top and the cage pattern are clearly visible to the
> camera. Hero product shot, slow orbit, the product sharp and in focus.
> Dialogue (Malay, proud and cheerful, natural lip-sync): "Nasib baik aku dah ada pelita solar ni!"

## Scene 4: Installing in the garden (≈5 s)
> [CHARACTER LOCK] [PRODUCT LOCK] Late afternoon golden hour, front garden of a
> wooden kampung house with a stilted veranda, green plants, a stone/dirt pathway
> and a ketupat decoration on the porch. Omar crouches and pushes the spike of a
> torch light into the soil beside the pathway with natural two-handed movements.
> Several identical torch lights already line the path. Cut to a wide shot of
> the row of torches along the pathway. Daytime: the torches are OFF (no flame).
> No dialogue. Audio: light upbeat Raya-style music, soft "thunk" as the stake goes in.

## Scene 5: Nightfall, the lights come on (≈5 s)
> [PRODUCT LOCK] Time-lapse transition from sunset to night over the same
> garden. When it gets dark, the torch lights along the pathway switch on by
> themselves one after another, each showing a bright orange flickering LED flame
> effect through the cage. Cinematic close-ups of the glowing torches with
> bokeh, then a wide shot of the festive, welcoming lit pathway and house.
> Keep every torch identical to the reference. No dialogue. Music swells.

## Scene 6: Call to action (≈8 s)
> [CHARACTER LOCK] [PRODUCT LOCK] Night, beside the glowing torch lights on the
> garden path, warm orange light on Omar's face. Omar holds one lit torch in his
> left hand, gives a thumbs up with his right and talks directly to camera with
> enthusiasm, pointing at the camera on "korang". Medium close-up, slight handheld feel.
> Dialogue (Malay, energetic TikTok-seller tone, natural lip-sync): "Korang kena dapatkan pelita ni! Kalis air, cas guna tenaga solar. Tak perlu susah-susah! Cahaya dia pun terang tau! Dapatkan sekarang di beg kuning!"

If the generator caps clips at 8 s and the dialogue is rushed, split Scene 6 at
"…tenaga solar." into two clips (6a / 6b) using the same start frame.

---

## Edit and finishing
- Cut order: 1 → 2 → 3 → 4 → 5 → 6, with 0.3 s crossfades; total ≈ 33–35 s.
- Add burned-in Malay captions (TikTok style) and an end card with the product
  image plus a yellow-bag (beg kuning) arrow. `omar_pelita_animatic.mp4` is the
  timing and caption template for this.
- On-screen claims should stay limited to what is in the product listing:
  solar powered, waterproof (kalis air), bright light. Don't add specs.
- If the generated voice isn't natural Malay, record the lines yourself (or use a
  Malay TTS voice) and re-sync with the tool's lip-sync feature.
