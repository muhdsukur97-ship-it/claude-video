#!/usr/bin/env python3
"""Potong produk dari poster & buang latar cerah -> PNG lutsinar.

Guna: python3 -I scripts/cutout.py poster.jpg out.png X0 Y0 X1 Y1 [--thresh 185] [--bottom 0.7]

Cara: piksel cerah & kurang warna yang bersambung dengan tepi = latar. Kawasan cerah tertutup di
bahagian bawah (cth. ruang dalam kaki lampu) juga dibuang. Hanya objek terbesar disimpan.
Perlu: Pillow, numpy.
"""
import argparse
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("out")
ap.add_argument("box", nargs=4, type=int)
ap.add_argument("--thresh", type=int, default=185, help="kecerahan minimum latar (0-255)")
ap.add_argument("--bottom", type=float, default=0.7, help="kawasan cerah tertutup di bawah pecahan ini turut dibuang")
a = ap.parse_args()

im = Image.open(a.src).convert("RGB").crop(tuple(a.box))
px = np.asarray(im).astype(np.int32)
h, w, _ = px.shape
bgish = (px.mean(2) > a.thresh) & ((px.max(2) - px.min(2)) < 40)


def components(m):
    lab = np.zeros(m.shape, np.int32)
    info = {}
    n = 0
    for y in range(h):
        for x in range(w):
            if m[y, x] and not lab[y, x]:
                n += 1
                q = deque([(y, x)]); lab[y, x] = n
                size, edge, low = 0, False, False
                while q:
                    cy, cx = q.popleft(); size += 1
                    edge |= cy in (0, h - 1) or cx in (0, w - 1)
                    low |= cy > a.bottom * h
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = n; q.append((ny, nx))
                info[n] = (size, edge, low)
    return lab, info


lab, info = components(bgish)
remove = np.zeros((h, w), bool)
for k, (size, edge, low) in info.items():
    if edge or (low and size > 150):
        remove |= lab == k
lab2, info2 = components(~remove)
fg = lab2 == max(info2, key=lambda k: info2[k][0])
alpha = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
out = im.convert("RGBA"); out.putalpha(alpha)
out = out.crop(out.getbbox())
out.save(a.out)
print(a.out, out.size)
