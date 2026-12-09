"""Render a 30s 9:16 TikTok draft for the foldable storage box from one product photo.

Usage:  python3 render.py [--preview]   (writes out/storage_box_tiktok.mp4)
Needs:  Pillow, numpy, ffmpeg on PATH.
"""
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

ROOT = Path(__file__).parent
W, H, FPS, DUR = 1080, 1920, 30, 30.0
SRC = Image.open(ROOT / "assets/product.jpg").convert("RGB")

FONT_DIR = "/usr/share/fonts/opentype/inter/"
EMOJI_FONT = "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf"
RED = (229, 35, 42)
YELLOW = (255, 214, 0)
WHITE = (255, 255, 255)
INK = (20, 20, 24)


def font(weight, size):
    return ImageFont.truetype(f"{FONT_DIR}Inter-{weight}.otf", size)


# ---------- regions of the source photo (x0, y0, x1, y1) ----------
R_HERO = (205, 150, 1048, 930)       # both boxes, no badges
R_BLACK_TOP = (220, 140, 700, 620)   # black box, brown lid, duvet
R_WHITE_TOP = (510, 330, 1040, 640)  # white box with folded clothes
R_WHEELS = (205, 700, 575, 965)      # black box wheels
B_COD = (20, 935, 450, 1115)
B_SHIP = (755, 920, 1146, 1106)
B_PAYLATER = (15, 5, 495, 90)
B_INSTALL = (750, 20, 1146, 125)
B_WARRANTY = (40, 188, 212, 360)


def crop(box):
    return SRC.crop(box)


# ---------- easing / timing helpers ----------
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease(x):  # easeInOutCubic
    x = clamp(x)
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def ease_out_back(x):
    x = clamp(x)
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def lerp(a, b, t):
    return a + (b - a) * t


# ---------- image helpers ----------
def cover(img, w, h, box=None):
    """Crop img (optionally sub-box in img coords, floats ok) to cover w x h."""
    if box is None:
        box = (0, 0, img.width, img.height)
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    target = w / h
    if bw / bh > target:
        nw = bh * target
        x0 += (bw - nw) / 2
        x1 = x0 + nw
    else:
        nh = bw / target
        y0 += (bh - nh) / 2
        y1 = y0 + nh
    return img.resize((w, h), Image.LANCZOS, box=(x0, y0, x1, y1))


def blurred_bg(img, dim=0.55, radius=40):
    bg = cover(img, W // 4, H // 4).filter(ImageFilter.GaussianBlur(radius / 4))
    bg = bg.resize((W, H), Image.BICUBIC)
    return ImageEnhance.Brightness(bg).enhance(dim)


def rounded(img, r):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, img.width - 1, img.height - 1), r, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def shadow(size, r, blur=30, alpha=140):
    pad = blur * 2
    s = Image.new("RGBA", (size[0] + pad * 2, size[1] + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(s).rounded_rectangle((pad, pad, pad + size[0], pad + size[1]), r, fill=(0, 0, 0, alpha))
    return s.filter(ImageFilter.GaussianBlur(blur)), pad


def paste_card(canvas, img, cx, cy, scale=1.0, r=36, alpha=1.0, with_shadow=True):
    if scale <= 0.01 or alpha <= 0.01:
        return
    iw, ih = max(1, int(img.width * scale)), max(1, int(img.height * scale))
    im = img.resize((iw, ih), Image.LANCZOS)
    im = rounded(im, int(r * scale)) if r else im.convert("RGBA")
    if alpha < 1:
        a = im.getchannel("A").point(lambda v: int(v * alpha))
        im.putalpha(a)
    x, y = int(cx - iw / 2), int(cy - ih / 2)
    if with_shadow:
        sh, pad = shadow((iw, ih), int(r * scale), alpha=int(150 * alpha))
        canvas.alpha_composite(sh, (x - pad, y - pad + 14))
    canvas.alpha_composite(im, (x, y))


_emoji_cache = {}


def emoji(ch, size):
    key = (ch, size)
    if key not in _emoji_cache:
        f = ImageFont.truetype(EMOJI_FONT, 109)
        im = Image.new("RGBA", (136, 128), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((0, 0), ch, font=f, embedded_color=True)
        im = im.crop(im.getbbox())
        _emoji_cache[key] = im.resize((size, int(size * im.height / im.width)), Image.LANCZOS)
    return _emoji_cache[key]


def text_block(canvas, lines, cy, size=78, weight="Black", fill=WHITE, box=None, pad=(44, 26),
               alpha=1.0, dy=0, stroke=0, stroke_fill=INK, line_gap=14, emo=None, radius=30):
    """Centered multi-line text, optional pill background, optional trailing emoji."""
    if alpha <= 0.01:
        return
    f = font(weight, size)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    sizes = [d.textbbox((0, 0), ln, font=f, stroke_width=stroke) for ln in lines]
    widths = [b[2] - b[0] for b in sizes]
    lh = size + line_gap
    emo_img = emoji(emo, int(size * 1.05)) if emo else None
    extra = (emo_img.width + 18) if emo_img else 0
    total_h = lh * len(lines) - line_gap
    maxw = max(widths) + extra
    top = cy - total_h / 2 + dy
    if box:
        d.rounded_rectangle((W / 2 - maxw / 2 - pad[0], top - pad[1], W / 2 + maxw / 2 + pad[0],
                             top + total_h + pad[1] + 8), radius, fill=box)
    for i, ln in enumerate(lines):
        wln = widths[i] + (extra if (emo_img and i == len(lines) - 1) else 0)
        x = W / 2 - wln / 2 - sizes[i][0]
        y = top + i * lh - sizes[i][1] + (size - (sizes[i][3] - sizes[i][1])) / 2
        d.text((x, y), ln, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
        if emo_img and i == len(lines) - 1:
            layer.alpha_composite(emo_img, (int(x + widths[i] + 18 + sizes[i][0]), int(top + i * lh - 6)))
    if alpha < 1:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    canvas.alpha_composite(layer)


def subtitle(canvas, text, t, t0, t1):
    """Voiceover caption at the bottom (TikTok safe area)."""
    a = clamp((t - t0) / 0.25) * clamp((t1 - t) / 0.25)
    if a <= 0:
        return
    words = text.split()
    lines, cur = [], ""
    f = font("SemiBold", 46)
    d = ImageDraw.Draw(canvas)
    for w_ in words:
        test = (cur + " " + w_).strip()
        if d.textlength(test, font=f) > 860 and cur:
            lines.append(cur)
            cur = w_
        else:
            cur = test
    lines.append(cur)
    text_block(canvas, lines, 1560, size=46, weight="SemiBold", box=(0, 0, 0, 150), alpha=a,
               pad=(34, 20), line_gap=12, radius=22)


# ---------- prebuilt assets ----------
HERO = crop(R_HERO)
BG_HERO = blurred_bg(HERO, dim=0.6)
BG_SRC = blurred_bg(SRC, dim=0.45).convert("RGBA")
BG_DARK = ImageEnhance.Color(blurred_bg(SRC, dim=0.35)).enhance(0.25)
BADGES = {k: crop(b) for k, b in dict(cod=B_COD, ship=B_SHIP, pay=B_PAYLATER, inst=B_INSTALL,
                                     war=B_WARRANTY).items()}


def kenburns(box_a, box_b, t):
    """Interpolate a sub-box of SRC from box_a to box_b and cover the full frame."""
    e = ease(t)
    box = tuple(lerp(a, b, e) for a, b in zip(box_a, box_b))
    return cover(SRC, W, H, box)


# ---------- scenes: each returns an RGBA frame for local time lt ----------
def scene1(lt):  # 0-4s problem
    c = BG_DARK.copy().convert("RGBA")
    # slow push-in + slight handheld wobble on a dim, desaturated product shot
    z = lerp(1.0, 1.12, ease(lt / 4))
    wob = math.sin(lt * 5.3) * 6
    w2, h2 = int(W * z), int(H * z)
    big = c.resize((w2, h2), Image.BICUBIC)
    c = big.crop(((w2 - W) // 2 + int(wob), (h2 - H) // 2, (w2 - W) // 2 + int(wob) + W, (h2 - H) // 2 + H))
    vign = Image.new("RGBA", (W, H), (60, 0, 0, int(70 + 30 * math.sin(lt * 3))))
    c.alpha_composite(vign)
    a = clamp((lt - 0.2) / 0.5)
    pop = ease_out_back((lt - 0.2) / 0.6)
    text_block(c, ["Bilik bersepah…"], 720, size=int(92 * (0.8 + 0.2 * pop)), alpha=a, box=(*RED, 235))
    a2 = clamp((lt - 0.9) / 0.5)
    text_block(c, ["takde ruang", "nak simpan"], 900, size=84, alpha=a2, emo="😩", dy=(1 - ease(a2)) * 30,
               stroke=6)
    subtitle(c, "Pakaian, bantal, selimut… semua berselerak. Almari penuh, takde tempat nak simpan.", lt, 0.4, 4.0)
    return c


PHONE_W, PHONE_H = 600, 1180


def fit_on_bg(w, h, img=HERO):
    out = cover(img, w, h).filter(ImageFilter.GaussianBlur(18))
    out = ImageEnhance.Brightness(out).enhance(0.6)
    fg = img.resize((w - 20, int((w - 20) * img.height / img.width)), Image.LANCZOS)
    out.paste(fg, (10, (h - fg.height) // 2))
    return out


PHONE_TILE = fit_on_bg(PHONE_W - 36, PHONE_H - 60)


def scene2(lt):  # 4-8s discovery
    c = BG_SRC.copy()
    if lt < 2.6:
        # phone mock-up: feed scrolls then stops on the product
        phone = Image.new("RGBA", (PHONE_W, PHONE_H), (12, 12, 14, 255))
        scr_w, scr_h = PHONE_W - 36, PHONE_H - 60
        screen = Image.new("RGB", (scr_w, scr_h), (25, 25, 28))
        stop = ease(clamp(lt / 1.6))
        off = int(lerp(2 * (scr_h + 10), 0, stop))  # content scrolls upward, product tile lands last
        tiles = [ImageEnhance.Color(BG_SRC.convert("RGB").resize((scr_w, scr_h))).enhance(0.1),
                 ImageEnhance.Brightness(BG_HERO.resize((scr_w, scr_h))).enhance(0.6),
                 PHONE_TILE]
        for i, tile in enumerate(tiles):
            y = off + (i - 2) * (scr_h + 10)
            if -scr_h < y < scr_h:
                screen.paste(tile, (0, y))
        phone.paste(screen, (18, 30))
        phone = rounded(phone, 70)
        sc = 1.0 + 0.04 * ease(clamp((lt - 1.6) / 0.8))
        paste_card(c, phone, W / 2, H / 2 - 60, scale=sc, r=0)
        # thumb tap
        if lt > 1.7:
            ta = clamp((lt - 1.7) / 0.2) * clamp((2.5 - lt) / 0.3)
            d = ImageDraw.Draw(c)
            rr = 40 + 30 * clamp((lt - 1.7) / 0.6)
            d.ellipse((W / 2 - rr, 1150 - rr, W / 2 + rr, 1150 + rr), outline=(255, 255, 255, int(220 * ta)), width=6)
    else:
        # cut to the two boxes "arriving"
        k = (lt - 2.6) / 1.4
        c = BG_HERO.copy().convert("RGBA")
        card_kb(c, R_HERO, (255, 197, 998, 883), k, width=1000, cy=980)
        flash = int(200 * clamp(1 - (lt - 2.6) / 0.25))
        if flash:
            c.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, flash)))
    a = clamp((lt - 0.3) / 0.4)
    text_block(c, ["Jumpa solusi ni…"], 300, size=84, alpha=a, box=(*RED, 235), emo="👀")
    subtitle(c, "Sampai aku jumpa box ni… nampak simple je tapi capacity besar.", lt, 0.3, 4.0)
    return c


FEATURES = ["Large Capacity", "Foldable Structure", "Silent Rollers"]


def checklist(c, lt, start, gap=0.6, y0=330):
    for i, f_ in enumerate(FEATURES):
        t = lt - start - i * gap
        if t <= 0:
            continue
        p = ease_out_back(t / 0.45)
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        fnt = font("ExtraBold", 54)
        tw = d.textlength(f_, font=fnt)
        bw = tw + 150
        x = 70 - (1 - p) * 500
        y = y0 + i * 118
        d.rounded_rectangle((x, y, x + bw, y + 96), 48, fill=(255, 255, 255, 240))
        d.ellipse((x + 18, y + 16, x + 82, y + 80), fill=(34, 177, 76))
        d.line([(x + 34, y + 49), (x + 46, y + 61), (x + 67, y + 36)], fill=WHITE, width=9, joint="curve")
        d.text((x + 102, y + 48), f_, font=fnt, fill=INK, anchor="lm")
        c.alpha_composite(layer)


def card_kb(c, box_a, box_b, t, width=1000, cy=1080):
    """Ken Burns inside a rounded card: interpolate a source sub-box, keep box_a's aspect."""
    e = ease(t)
    box = tuple(lerp(a, b, e) for a, b in zip(box_a, box_b))
    bw, bh = box[2] - box[0], box[3] - box[1]
    img = SRC.resize((width, int(width * bh / bw)), Image.LANCZOS, box=box)
    paste_card(c, img, W / 2, cy, r=40)


SHOTS3 = [  # (start, end, box_a, box_b) -- box_b keeps box_a's aspect ratio
    (0.0, 2.4, (215, 140, 705, 640), (265, 330, 665, 738)),    # black box: brown lid -> duvet inside
    (2.4, 4.7, (505, 320, 1045, 650), (560, 380, 1010, 655)),  # white box: folded clothes
    (4.7, 7.0, (205, 690, 580, 940), (215, 720, 545, 940)),    # wheels, low angle
]


def scene3(lt):  # 8-15s features
    c = BG_HERO.copy().convert("RGBA")
    for s0, s1, a_, b_ in SHOTS3:
        if s0 <= lt < s1 or (s1 == 7.0 and lt >= s0):
            card_kb(c, a_, b_, (lt - s0) / (s1 - s0), cy=1060)
            # quick flash-cut between shots
            f_ = clamp(1 - (lt - s0) / 0.2) if s0 > 0 else 0
            if f_ > 0:
                c.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(120 * f_))))
            break
    checklist(c, lt, 0.4, gap=1.9, y0=200)
    subtitle(c, "Muat selimut, bantal, baju… semua masuk. Roda senyap, senang nak tolak.", lt, 0.3, 7.0)
    return c


def scene4(lt):  # 15-21s tidy room, tracking
    c = BG_HERO.copy().convert("RGBA")
    k = ease(lt / 6)
    # tracking: start tight on black box, pull out to the full pair
    box = (205, lerp(380, 150, k), lerp(640, 1048, k), 930)
    bw, bh = box[2] - box[0], box[3] - box[1]
    target_w = 1000
    img = SRC.resize((target_w, int(target_w * bh / bw)), Image.LANCZOS, box=box)
    if img.height > 1000:
        img = SRC.resize((int(1000 * bw / bh), 1000), Image.LANCZOS, box=box)
    paste_card(c, img, W / 2, 980, r=40)
    a = clamp((lt - 0.4) / 0.4)
    text_block(c, ["Bilik terus kemas", "dalam 5 minit!"], 330, size=80, alpha=a, box=(*RED, 240),
               emo="✨", dy=(1 - ease(a)) * 40)
    subtitle(c, "Tolak je… senyap. Lipat bila tak guna. Bilik terus nampak luas.", lt, 0.3, 6.0)
    return c


def scene5(lt):  # 21-28s proof + offers
    z = lerp(1.0, 1.06, ease(lt / 7))
    c = BG_HERO.copy().convert("RGBA")
    paste_card(c, HERO, W / 2, 740, scale=900 / HERO.width * z, r=40)
    # "tap tap" on the black lid as a satisfaction cue
    for tap in (0.6, 1.0):
        tt = lt - tap
        if 0 < tt < 0.4:
            d = ImageDraw.Draw(c)
            rr = 20 + 90 * tt / 0.4
            d.ellipse((470 - rr, 450 - rr, 470 + rr, 450 + rr), outline=(255, 255, 255, int(255 * (1 - tt / 0.4))),
                      width=6)
    # offer badges taken from the listing image, popping in one by one
    for k, x, s_, st in (("cod", 215, 0.84, 2.9), ("war", W / 2, 0.95, 3.3), ("ship", 870, 0.84, 3.7)):
        p = ease_out_back((lt - st) / 0.5)
        paste_card(c, BADGES[k], x, 1310, scale=s_ * p, r=24 if k != "war" else 0, with_shadow=k != "war")
    for i, (ln, st) in enumerate((("COD Available", 2.9), ("24 Hours Fast Shipping", 3.4), ("1 Month Warranty", 3.9))):
        a = clamp((lt - st) / 0.35)
        text_block(c, [ln], 1475 + i * 86, size=58, weight="ExtraBold", alpha=a, fill=YELLOW if i == 0 else WHITE,
                   stroke=6, dy=(1 - ease(a)) * 20)
    a = clamp((lt - 0.2) / 0.4)
    text_block(c, ["Worth it gila!"], 200, size=88, alpha=a, box=(*RED, 240), emo="🔥")
    subtitle(c, "Sekarang bilik aku kemas. Korang yang bilik bersepah, cuba box ni.", lt, 0.2, 2.8)
    return c


def scene6(lt):  # 28-30s CTA
    c = BG_HERO.copy().convert("RGBA")
    c.alpha_composite(Image.new("RGBA", (W, H), (*RED, 90)))
    paste_card(c, HERO, W / 2, 900, scale=880 / HERO.width * lerp(0.96, 1.0, ease(lt / 2)), r=40)
    paste_card(c, BADGES["pay"], W / 2, 250, scale=1.6 * ease_out_back(lt / 0.4), r=20)
    paste_card(c, BADGES["inst"], W / 2, 400, scale=1.45 * ease_out_back((lt - 0.15) / 0.4), r=40)
    a = clamp((lt - 0.2) / 0.3)
    text_block(c, ["Dapatkan Sekarang!"], 1450, size=92, alpha=a, stroke=7, fill=YELLOW)
    pulse = 1 + 0.05 * math.sin(lt * 10)
    text_block(c, ["Klik keranjang"], 1610, size=int(70 * pulse), alpha=a, box=(*WHITE, 255), fill=RED, emo="🛒",
               radius=60, pad=(56, 30))
    return c


SCENES = [(0, 4, scene1), (4, 8, scene2), (8, 15, scene3), (15, 21, scene4), (21, 28, scene5), (28, 30, scene6)]
XF = 0.35  # crossfade seconds


def frame_at(t):
    for i, (s, e, fn) in enumerate(SCENES):
        if s <= t < e or (i == len(SCENES) - 1 and t >= s):
            img = fn(t - s)
            # crossfade into the next scene over its first XF seconds
            if i > 0 and t - s < XF:
                ps, pe, pfn = SCENES[i - 1]
                prev = pfn(t - ps)
                img = Image.blend(prev, img, ease((t - s) / XF))
            return img.convert("RGB")


def main():
    preview = "--preview" in sys.argv
    out = ROOT / "out"
    out.mkdir(exist_ok=True)
    if preview:
        for t in [1.5, 3.5, 5.0, 7.0, 9.0, 11.5, 14.0, 17.0, 20.5, 25.5, 29.5]:
            frame_at(t).resize((540, 960)).save(out / f"preview_{t:04.1f}.jpg", quality=85)
        return
    target = out / "storage_box_tiktok.mp4"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
           "-r", str(FPS), "-i", "-", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
           "-shortest", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-movflags", "+faststart", str(target)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n = int(DUR * FPS)
    for i in range(n):
        p.stdin.write(np.asarray(frame_at(i / FPS)).tobytes())
        if i % 90 == 0:
            print(f"frame {i}/{n}", flush=True)
    p.stdin.close()
    p.wait()
    print("wrote", target)


if __name__ == "__main__":
    main()
