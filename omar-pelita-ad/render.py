#!/usr/bin/env python3
"""Render a 9:16 animatic for the Omar x Pelita Solar Ramadan ad.

Built only from the two reference images in ./assets (character sheet and
product image), so Omar and the torch look exactly like the references.
Captions follow the Malay script. Output is silent: add the voiceover/music
in your editor (CapCut etc.).

Usage: python3 render.py [output.mp4]
"""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SHEET = os.path.join(HERE, "assets", "omar_character_sheet.png")
PRODUCT = os.path.join(HERE, "assets", "product_reference.jpg")

W, H, FPS = 1080, 1920, 30
XFADE = 0.35  # seconds of crossfade between scenes
FONT_BOLD = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
FONT_SEMI = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
GREEN = (47, 72, 48)
YELLOW = (255, 214, 10)

CARD_W, CARD_H, CARD_Y = 960, 1150, 300


# ---------------------------------------------------------------- assets
def crops():
    sheet = Image.open(SHEET).convert("RGB")
    prod = Image.open(PRODUCT).convert("RGB")
    c = lambda im, w, h, x, y: im.crop((x, y, x + w, y + h))
    return {
        "smile": c(sheet, 316, 372, 540, 22),
        "shock": c(sheet, 340, 372, 871, 22),
        "torch": c(sheet, 336, 404, 875, 415),
        "plant": c(sheet, 316, 410, 540, 838),
        "thumb": c(sheet, 336, 410, 875, 838),
        "torches": c(prod, 690, 680, 55, 525),
        "prodfull": c(prod, 1170, 1170, 0, 30),
    }


def cover(im, w, h):
    s = max(w / im.width, h / im.height)
    r = im.resize((math.ceil(im.width * s), math.ceil(im.height * s)), Image.LANCZOS)
    x, y = (r.width - w) // 2, (r.height - h) // 2
    return r.crop((x, y, x + w, y + h))


def upscale_for_card(im, margin=1.12):
    """Cover-fit to the card at a little over card size (room for Ken Burns)."""
    big = cover(im, int(CARD_W * margin), int(CARD_H * margin))
    return big.filter(ImageFilter.UnsharpMask(radius=2, percent=80, threshold=2))


def blurred_bg(im, tint=(0, 0, 0), dark=0.55):
    bg = cover(im, W, H).filter(ImageFilter.GaussianBlur(45))
    a = np.asarray(bg).astype(np.float32) * dark + np.array(tint, np.float32)
    return np.clip(a, 0, 255)


def flame_mask(arr, box=None):
    """Soft mask of the bright flame pixels (optionally only inside box=(x0,y0,x1,y1) fractions)."""
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    m = np.clip((r - 170) / 60, 0, 1) * np.clip((r - b - 100) / 50, 0, 1) * np.clip((g - 60) / 60, 0, 1)
    if box is not None:
        h, w = m.shape
        x0, y0, x1, y1 = int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)
        lum = 0.3 * r + 0.59 * g + 0.11 * b
        core = np.clip((lum - 190) / 40, 0, 1)  # white-hot flame core
        inside = np.zeros_like(m)
        inside[y0:y1, x0:x1] = 1
        m = np.maximum(m, core) * inside
    mi = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
    return np.asarray(mi).astype(np.float32) / 255


def night_layers(im, dark=0.28, box=None):
    a = np.asarray(im).astype(np.float32)
    m = flame_mask(a, box)
    base = a * np.array([dark * 0.8, dark * 0.85, dark * 1.25], np.float32)  # blue night grade
    base = np.clip(base * (1 - 0.75 * m[..., None]), 0, 255)  # unlit flames go dark
    flame = a * m[..., None]
    glow_m = np.asarray(
        Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(40))
    ).astype(np.float32) / 255
    glow = glow_m[..., None] * np.array([255, 140, 40], np.float32) * 1.6
    return base, flame, glow, m


def flicker(t, seed=0.0):
    return (0.86 + 0.08 * math.sin(2 * math.pi * 7.3 * t + seed)
            + 0.05 * math.sin(2 * math.pi * 12.7 * t + 1.3 + seed)
            + 0.04 * math.sin(2 * math.pi * 3.1 * t + 2.1 + seed))


# ---------------------------------------------------------------- text
def font(path, size):
    return ImageFont.truetype(path, size)


def layout_words(text, fnt, max_w, line_h):
    words, lines, cur = text.split(), [], []
    d = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    for wd in words:
        trial = " ".join(cur + [wd])
        if cur and d.textlength(trial, font=fnt) > max_w:
            lines.append(cur)
            cur = [wd]
        else:
            cur.append(wd)
    lines.append(cur)
    placed, space = [], d.textlength(" ", font=fnt)
    for li, ln in enumerate(lines):
        lw = d.textlength(" ".join(ln), font=fnt)
        x = (W - lw) / 2
        for wd in ln:
            placed.append((x, li * line_h, wd))
            x += d.textlength(wd, font=fnt) + space
    return placed, len(lines)


def draw_caption(img, text, prog, y_top=1500, size=64, speaker="Omar"):
    """Karaoke-style caption: words appear as they are 'spoken' (prog 0..1)."""
    if prog <= 0:
        return
    fnt = font(FONT_BOLD, size)
    placed, nlines = layout_words(text, fnt, 920, int(size * 1.25))
    n = max(1, math.ceil(len(placed) * min(1.0, prog * 1.15)))
    d = ImageDraw.Draw(img, "RGBA")
    box_h = nlines * int(size * 1.25) + 70
    d.rounded_rectangle((50, y_top - 20, W - 50, y_top - 20 + box_h), 34, fill=(0, 0, 0, 120))
    if speaker:
        sf = font(FONT_SEMI, 34)
        tw = d.textlength(speaker, font=sf)
        d.rounded_rectangle((80, y_top - 52, 80 + tw + 40, y_top + 2), 22, fill=GREEN + (255,))
        d.text((100, y_top - 47), speaker, font=sf, fill=(255, 255, 255))
    for i, (x, y, wd) in enumerate(placed[:n]):
        col = YELLOW if i == n - 1 and prog < 0.87 else (255, 255, 255)
        d.text((x, y_top + 18 + y), wd, font=fnt, fill=col, stroke_width=5, stroke_fill=(0, 0, 0))


def draw_top(img, text, alpha=1.0, size=54, y=150):
    if alpha <= 0:
        return
    fnt = font(FONT_BOLD, size)
    d = ImageDraw.Draw(img, "RGBA")
    tw = d.textlength(text, font=fnt)
    a = int(255 * alpha)
    d.rounded_rectangle(((W - tw) / 2 - 36, y - 18, (W + tw) / 2 + 36, y + size + 24), 40,
                        fill=YELLOW[:3] + (a,))
    d.text(((W - tw) / 2, y), text, font=fnt, fill=(20, 30, 20, a))


def draw_chips(img, chips, t0, t):
    fnt = font(FONT_BOLD, 34)
    d = ImageDraw.Draw(img, "RGBA")
    widths = [d.textlength(c, font=fnt) + 44 for c in chips]
    x = (W - (sum(widths) + 18 * (len(chips) - 1))) / 2
    for i, c in enumerate(chips):
        a = np.clip((t - t0 - i * 0.35) / 0.25, 0, 1)
        if a <= 0:
            continue
        tw = d.textlength(c, font=fnt)
        yo = int((1 - a) * 30)
        d.rounded_rectangle((x, 1360 + yo, x + tw + 44, 1418 + yo), 29,
                            fill=(255, 255, 255, int(235 * a)), outline=GREEN + (int(255 * a),), width=4)
        d.text((x + 22, 1368 + yo), c, font=fnt, fill=GREEN + (int(255 * a),))
        x += tw + 44 + 18


# ---------------------------------------------------------------- compositing
_rounded = {}


def card_mask():
    if "m" not in _rounded:
        m = Image.new("L", (CARD_W, CARD_H), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, CARD_W - 1, CARD_H - 1), 40, fill=255)
        _rounded["m"] = m
    return _rounded["m"]


def kb_crop(src, zoom, fx=0.5, fy=0.5, dx=0.0, dy=0.0):
    """Ken Burns: window of card aspect, `zoom`>=1 tighter, focus fx/fy."""
    sw, sh = src.width, src.height
    cw, ch = sw / zoom, sh / zoom
    x0 = np.clip(fx * sw - cw / 2 + dx, 0, sw - cw)
    y0 = np.clip(fy * sh - ch / 2 + dy, 0, sh - ch)
    return src.resize((CARD_W, CARD_H), Image.BICUBIC, box=(x0, y0, x0 + cw, y0 + ch))


def compose(bg_arr, card_img, shake=(0, 0), card_scale=1.0):
    frame = Image.fromarray(bg_arr.astype(np.uint8))
    card = card_img
    if card_scale != 1.0:
        card = card.resize((int(CARD_W * card_scale), int(CARD_H * card_scale)), Image.BICUBIC)
    m = card_mask().resize(card.size)
    x = (W - card.width) // 2 + shake[0]
    y = CARD_Y + (CARD_H - card.height) // 2 + shake[1]
    sh = Image.new("RGBA", (card.width + 60, card.height + 60), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((30, 40, card.width + 30, card.height + 40), 40, fill=(0, 0, 0, 110))
    sh = sh.filter(ImageFilter.GaussianBlur(18))
    frame.paste(sh, (x - 30, y - 30), sh)
    frame.paste(card, (x, y), m)
    return frame


def ease(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


# ---------------------------------------------------------------- scenes
class Scenes:
    def __init__(self):
        c = crops()
        self.c = c
        warm = (40, 18, 0)
        self.src = {k: upscale_for_card(c[k]) for k in ("smile", "shock", "torch", "plant", "thumb", "torches")}
        self.bg = {
            "smile": blurred_bg(c["smile"], warm),
            "shock": blurred_bg(c["shock"], warm),
            "torch": blurred_bg(c["torch"], warm),
            "plant": blurred_bg(c["plant"]),
            "torches": blurred_bg(c["torches"], (0, 0, 20), 0.25),
            "thumb": blurred_bg(c["thumb"], (0, 0, 15), 0.35),
            "prodfull": blurred_bg(c["prodfull"], (0, 0, 0), 0.4),
        }
        # warm "after iftar" interior grade for scene 1-3 cards
        for k in ("smile", "shock", "torch"):
            a = np.asarray(self.src[k]).astype(np.float32)
            a = np.clip(a * np.array([1.06, 0.98, 0.86]) + np.array([10, 4, 0]), 0, 255)
            self.src[k] = Image.fromarray(a.astype(np.uint8))
        self.night_torches = night_layers(self.src["torches"], 0.22)
        self.night_thumb = night_layers(self.src["thumb"], 0.78, box=(0.66, 0.22, 0.98, 0.62))
        pf = c["prodfull"].resize((960, 960), Image.LANCZOS)
        self.prodfull = pf

        # (duration, renderer)
        self.list = [
            (4.5, self.s1), (6.2, self.s2), (3.8, self.s3), (4.2, self.s4),
            (4.6, self.s5), (6.4, self.s6), (4.0, self.s7),
        ]
        self.total = sum(d for d, _ in self.list)

    # Scene 1: relaxing after iftar
    def s1(self, t, d):
        card = kb_crop(self.src["smile"], 1.0 + 0.07 * t / d, 0.5, 0.45)
        f = compose(self.bg["smile"], card)
        draw_top(f, "Selepas berbuka...", ease(t / 0.4) * (1 - ease((t - 2.2) / 0.4)))
        draw_caption(f, "Fuhh... lega dapat berbuka. Tak sabar nak raya!", (t - 0.4) / 3.0)
        return f

    # Scene 2: remembers the pelita
    def s2(self, t, d):
        punch = 1.0 + 0.18 * (1 - ease(t / 0.35))
        shake = (0, 0)
        if t < 0.5:
            amp = 14 * (1 - t / 0.5)
            shake = (int(amp * math.sin(t * 90)), int(amp * math.cos(t * 70)))
        card = kb_crop(self.src["shock"], punch + 0.05 * t / d, 0.5, 0.42)
        f = compose(self.bg["shock"], card, shake)
        if t < 2.9:
            draw_caption(f, "Eh! Pelita solar belum pasang lagi! Raya lagi seminggu ni.", (t - 0.2) / 2.4)
        else:
            draw_caption(f, "Kalau tak pasang pelita, tak meriah la Ramadan tahun ni!", (t - 2.9) / 2.6)
        return f

    # Scene 3: shows the product proudly
    def s3(self, t, d):
        card = kb_crop(self.src["torch"], 1.0 + 0.10 * ease(t / d), 0.62, 0.4)
        f = compose(self.bg["torch"], card, card_scale=0.96 + 0.04 * ease(t / 0.4))
        draw_top(f, "PELITA SOLAR", ease(t / 0.3))
        draw_caption(f, "Nasib baik aku dah ada pelita solar ni!", (t - 0.3) / 2.4)
        return f

    # Scene 4: installs along the garden path
    def s4(self, t, d):
        card = kb_crop(self.src["plant"], 1.12 - 0.10 * ease(t / d), 0.62, 0.62)
        f = compose(self.bg["plant"], card)
        draw_top(f, "Pasang di laluan taman", ease(t / 0.35))
        draw_caption(f, "Cucuk satu... dua... tiga... siap!", (t - 0.4) / 2.8, speaker="Omar")
        return f

    # Scene 5: nightfall, all torches switch on and flicker
    def s5(self, t, d):
        base, flame, glow, _ = self.night_torches
        sw = base.shape[1]
        xs = np.linspace(0, 1, sw, dtype=np.float32)
        on = np.clip((t - 0.7 - xs * 1.3) / 0.25, 0, 1)[None, :, None]  # staggered switch-on
        fl = flicker(t)
        arr = np.clip(base + flame * on * (0.7 + 0.45 * fl) + glow * on * fl * 0.55, 0, 255)
        src = Image.fromarray(arr.astype(np.uint8))
        card = kb_crop(src, 1.0 + 0.08 * t / d, 0.5, 0.5)
        f = compose(self.bg["torches"], card)
        draw_top(f, "Malam tiba... menyala sendiri!", ease((t - 0.2) / 0.4))
        return f

    # Scene 6: Omar's call to action beside the glowing lights
    def s6(self, t, d):
        base, flame, glow, _ = self.night_thumb
        fl = flicker(t, 0.7)
        arr = np.clip(base + flame * (0.2 + 0.25 * fl) + glow * fl * 0.3, 0, 255)
        src = Image.fromarray(arr.astype(np.uint8))
        card = kb_crop(src, 1.0 + 0.06 * t / d, 0.5, 0.45)
        f = compose(self.bg["thumb"], card)
        if t < 3.2:
            draw_caption(f, "Korang kena dapatkan pelita ni! Kalis air, cas guna tenaga solar.", (t - 0.2) / 2.8)
        else:
            draw_caption(f, "Tak perlu susah-susah! Cahaya dia pun terang tau!", (t - 3.2) / 2.4)
        draw_chips(f, ["KALIS AIR", "TENAGA SOLAR", "TERANG"], 1.0, t)
        return f

    # Scene 7: end card with the real product image + yellow-bag CTA
    def s7(self, t, d):
        frame = Image.fromarray(self.bg["prodfull"].astype(np.uint8))
        s = 0.92 + 0.08 * ease(t / 0.5)
        pf = self.prodfull.resize((int(960 * s), int(960 * s)), Image.BICUBIC)
        m = Image.new("L", pf.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, pf.width - 1, pf.height - 1), 36, fill=255)
        frame.paste(pf, ((W - pf.width) // 2, 230 + (960 - pf.height) // 2), m)
        draw_caption(frame, "Dapatkan sekarang di beg kuning!", (t - 0.1) / 1.6, y_top=1320)
        # bouncing yellow-bag button
        bounce = abs(math.sin(t * 4.0)) * 18 if t > 1.2 else 0
        d_ = ImageDraw.Draw(frame, "RGBA")
        fnt = font(FONT_BOLD, 58)
        txt = "TEKAN BEG KUNING"
        tw = d_.textlength(txt, font=fnt)
        y = 1610 - bounce
        d_.rounded_rectangle(((W - tw) / 2 - 130, y, (W + tw) / 2 + 50, y + 120), 60, fill=YELLOW + (255,),
                             outline=(0, 0, 0, 255), width=5)
        bx, by = (W - tw) / 2 - 100, y + 30  # little shopping-bag icon
        d_.rounded_rectangle((bx, by + 18, bx + 56, by + 70), 8, fill=(20, 30, 20))
        d_.arc((bx + 12, by, bx + 44, by + 36), 180, 360, fill=(20, 30, 20), width=6)
        d_.text(((W - tw) / 2 + 10, y + 26), txt, font=fnt, fill=(20, 30, 20))
        return frame

    # ------------------------------------------------------------
    def frame_at(self, T):
        start = 0.0
        for i, (d, fn) in enumerate(self.list):
            if T < start + d or i == len(self.list) - 1:
                t = T - start
                img = fn(t, d)
                # crossfade into next scene
                if i + 1 < len(self.list) and t > d - XFADE:
                    nd, nfn = self.list[i + 1]
                    a = ease((t - (d - XFADE)) / XFADE)
                    img = Image.blend(img, nfn(0.0, nd), a)
                return img
            start += d


_S = None


def _init():
    global _S
    _S = Scenes()


def _render(args):
    idx, out_dir = args
    _S.frame_at(idx / FPS).save(os.path.join(out_dir, f"f{idx:05d}.jpg"), quality=93)
    return idx


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "omar_pelita_animatic.mp4")
    total = Scenes().total
    n = int(total * FPS)
    tmp = tempfile.mkdtemp(prefix="frames_")
    try:
        with Pool(os.cpu_count(), initializer=_init) as p:
            for k, _ in enumerate(p.imap_unordered(_render, [(i, tmp) for i in range(n)], chunksize=8)):
                if k % 150 == 0:
                    print(f"{k}/{n} frames", flush=True)
        subprocess.run([
            "ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(tmp, "f%05d.jpg"),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "medium",
            "-movflags", "+faststart", out,
        ], check=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("wrote", out, f"({total:.1f}s)")


if __name__ == "__main__":
    main()
