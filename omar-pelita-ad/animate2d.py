#!/usr/bin/env python3
"""2D animated version of the Omar x Pelita Solar Ramadan ad (9:16).

Everything is drawn as vector art with cairo: Omar (rigged, with blinking,
lip-flap timed to the Malay lines, IK arms/legs), the solar flame torch, the
kampung house interior and garden, day-to-night lighting and flickering
flames. The end card uses the real product photo. Music and sound effects are
synthesised; there is no voice, so record the lines over it.

Usage: python3 animate2d.py [output.mp4]
Requires: pycairo, numpy, Pillow, ffmpeg
"""
import math
import os
import random
import re
import subprocess
import sys
import tempfile
import wave

import cairo
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1080, 1920, 30
SR = 44100
TS = 1.25  # torch size relative to Omar (cartoon-readable, same everywhere)
PI2 = 2 * math.pi


# ======================================================================= utils
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def lerp(a, b, t):
    return a + (b - a) * t


def lerpc(a, b, t):
    return tuple(lerp(x, y, t) for x, y in zip(a, b))


def ease(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def back_out(x):
    x = clamp(x)
    c = 1.9
    return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2


def rad(d):
    return d * math.pi / 180


def kf(u, keys):
    """Keyframes [(t, value-tuple)], smoothstep between."""
    if u <= keys[0][0]:
        return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if u <= t1:
            return lerpc(v0, v1, ease((u - t0) / (t1 - t0)))
    return keys[-1][1]


def hexc(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


# palette (matches the character sheet)
SKIN = hexc("f5c29e")
SKIN_SH = hexc("dc9d78")
HAIR = hexc("211814")
HAIR_HI = hexc("4a362a")
SHIRT = hexc("3e5a3b")
SHIRT_SH = hexc("30472e")
SHIRT_HI = hexc("4b6b47")
BTN = hexc("ece0c4")
PANTS = hexc("cfb48e")
PANTS_SH = hexc("b49a75")
SANDAL = hexc("1b1b1b")
IRIS = hexc("5a3518")
BEARD = hexc("2a1d17")
OUT = hexc("2a1a12")
BLACK = hexc("141416")
YELLOW = hexc("ffd60a")
GREEN = hexc("2f4830")

# global colour grade: n = night amount, warm = indoor lamplight
G = {"n": 0.0, "warm": 0.0}
GLOWS = []  # lit torches register glows in device space here
LAST_CAGE = [0.0, 0.0]


def C(c):
    n = G["n"]
    if n:
        c = lerpc(c, (c[0] * 0.2 + 0.02, c[1] * 0.24 + 0.035, c[2] * 0.45 + 0.1), n)
    w = G["warm"]
    if w:
        c = (min(1, c[0] * (1 + 0.04 * w) + 0.02 * w), c[1] * (1 - 0.02 * w), c[2] * (1 - 0.13 * w))
    return c


def src(ctx, c, a=1.0):
    r, g, b = C(c)
    ctx.set_source_rgba(r, g, b, a)


def raw(ctx, c, a=1.0):
    ctx.set_source_rgba(c[0], c[1], c[2], a)


def fo(ctx, c, lw=4.0, a=1.0, oa=0.65):
    """fill + ink outline"""
    src(ctx, c, a)
    ctx.fill_preserve()
    src(ctx, OUT, oa * a)
    ctx.set_line_width(lw)
    ctx.stroke()


def fill(ctx, c, a=1.0):
    src(ctx, c, a)
    ctx.fill()


def ell(ctx, x, y, rx, ry):
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(max(rx, 0.01), max(ry, 0.01))
    ctx.new_sub_path()
    ctx.arc(0, 0, 1, 0, PI2)
    ctx.restore()


def rrect(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.close_path()


def line(ctx, a, b, w, c, alpha=1.0, rawc=False):
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(*a)
    ctx.line_to(*b)
    (raw if rawc else src)(ctx, c, alpha)
    ctx.set_line_width(w)
    ctx.stroke()


def limb_chain(ctx, segs):
    """segs: [(a, b, width, colour)] -> outlines first, then fills (clean joints)."""
    for a, b, w, _ in segs:
        line(ctx, a, b, w + 7, OUT, 0.65)
    for a, b, w, c in segs:
        line(ctx, a, b, w, c)


def ik(a, b, l1, l2, s, mode="out"):
    """2-bone IK. Returns (joint, end). Joint bends outward (side s)."""
    ax, ay = a
    dx, dy = b[0] - ax, b[1] - ay
    d = math.hypot(dx, dy)
    if d < 1e-6:
        dx, dy, d = 0.0, 1.0, 1.0
    d2 = clamp(d, abs(l1 - l2) + 1, l1 + l2 - 0.5)
    ux, uy = dx / d, dy / d
    end = (ax + ux * d2, ay + uy * d2)
    A = math.acos(clamp((l1 * l1 + d2 * d2 - l2 * l2) / (2 * l1 * d2), -1, 1))
    cands = []
    for sg in (1, -1):
        ca, sa = math.cos(sg * A), math.sin(sg * A)
        vx, vy = ux * ca - uy * sa, ux * sa + uy * ca
        cands.append((ax + vx * l1, ay + vy * l1))
    if mode == "down":
        j = max(cands, key=lambda p: 0.3 * s * p[0] + p[1])
    else:
        j = max(cands, key=lambda p: s * p[0] + 0.35 * p[1])
    return j, end


def flick(t, ph=0.0):
    return (0.84 + 0.09 * math.sin(PI2 * 7.1 * t + ph) + 0.05 * math.sin(PI2 * 12.3 * t + 1.7 + ph * 1.3)
            + 0.04 * math.sin(PI2 * 2.9 * t + 0.4 + ph * 2.1))


def sparkle(ctx, x, y, r, a, c=(1, 0.95, 0.7)):
    if a <= 0:
        return
    ctx.save()
    ctx.translate(x, y)
    ctx.move_to(0, -r)
    for k in range(4):
        ang = k * math.pi / 2
        ctx.curve_to(r * 0.12 * math.sin(ang + 0.8), -r * 0.12 * math.cos(ang + 0.8),
                     r * 0.12 * math.sin(ang + 0.8), -r * 0.12 * math.cos(ang + 0.8),
                     r * math.sin(ang + math.pi / 2), -r * math.cos(ang + math.pi / 2))
    ctx.close_path()
    raw(ctx, c, a)
    ctx.fill()
    ctx.restore()


# ======================================================================= torch
def cage_path(ctx):
    ctx.new_path()
    ctx.move_to(-27, -322)
    ctx.curve_to(-40, -340, -51, -398, -47, -432)
    ctx.line_to(-45, -452)
    ctx.line_to(45, -452)
    ctx.line_to(47, -432)
    ctx.curve_to(51, -398, 40, -340, 27, -322)
    ctx.close_path()


def torch(ctx, lit, t, ph=0.0, ground_clip=None):
    """Solar flame torch, local origin at the spike tip, up = -y.
    lit 0..1. Matches the product: black slatted oval cage with ornate swirl
    cut-outs, round blue solar panel on top, tapered black handle and spike."""
    ctx.save()
    ctx.scale(TS, TS)
    f = flick(t, ph) if lit > 0 else 0
    # register glow (device space)
    if lit > 0.01:
        gx, gy = ctx.user_to_device(0, -392)
        rr = math.hypot(*ctx.user_to_device_distance(260, 0))
        bx, by = ctx.user_to_device(0, -20)
        GLOWS.append(("orb", gx, gy, rr, lit * f))
        GLOWS.append(("ground", bx, by, rr * 0.8, lit * f * 0.7))
    LAST_CAGE[:] = list(ctx.user_to_device(0, -392))
    ink = OUT
    # spike + handle
    ctx.move_to(-6, -62)
    ctx.line_to(6, -62)
    ctx.line_to(0, 0)
    ctx.close_path()
    fo(ctx, BLACK, 3)
    ctx.move_to(-8, -60)
    ctx.line_to(8, -60)
    ctx.line_to(12, -302)
    ctx.line_to(-12, -302)
    ctx.close_path()
    fo(ctx, BLACK, 3)
    line(ctx, (-4, -70), (-6, -295), 3, (0.35, 0.35, 0.38), 0.6)
    for yy in (-64, -190):
        rrect(ctx, -12, yy - 6, 24, 11, 4)
        fo(ctx, (0.1, 0.1, 0.11), 2.5)
    # fork / cup holding the cage
    ctx.move_to(-12, -298)
    ctx.curve_to(-14, -310, -28, -316, -31, -326)
    ctx.line_to(31, -326)
    ctx.curve_to(28, -316, 14, -310, 12, -298)
    ctx.close_path()
    fo(ctx, BLACK, 3)
    # cage interior
    ctx.save()
    cage_path(ctx)
    ctx.clip()
    dark = (0.36, 0.27, 0.19)
    src(ctx, dark)
    ctx.paint()
    if lit > 0:
        g = cairo.LinearGradient(0, -322, 0, -452)
        g.add_color_stop_rgba(0, 1, 0.42, 0.04, lit)
        g.add_color_stop_rgba(0.55, 1, 0.62, 0.12, lit * 0.95)
        g.add_color_stop_rgba(1, 0.75, 0.25, 0.03, lit * 0.8)
        ctx.set_source(g)
        ctx.paint()
        for k, x in enumerate((-27, -10, 8, 25)):
            h = (70 + 22 * math.sin(t * 8.3 + k * 1.9 + ph) + 12 * math.sin(t * 13.1 + k + ph)) * (0.6 + 0.4 * f)
            for col, sc in (((1, 0.78, 0.25), 1.0), ((1, 0.95, 0.7), 0.55)):
                hh = h * sc
                ww = 17 * sc
                ctx.move_to(x - ww, -322)
                ctx.curve_to(x - ww * 1.1, -322 - hh * 0.5, x - 3, -322 - hh * 0.75,
                             x + 3 * math.sin(t * 6 + k), -322 - hh)
                ctx.curve_to(x + 5, -322 - hh * 0.7, x + ww * 1.1, -322 - hh * 0.45, x + ww, -322)
                ctx.close_path()
                raw(ctx, col, lit)
                ctx.fill()
    # cylindrical shading
    g = cairo.LinearGradient(-50, 0, 50, 0)
    g.add_color_stop_rgba(0, 0, 0, 0, 0.75)
    g.add_color_stop_rgba(0.3, 0, 0, 0, 0.0)
    g.add_color_stop_rgba(0.65, 0, 0, 0, 0.0)
    g.add_color_stop_rgba(1, 0, 0, 0, 0.8)
    ctx.set_source(g)
    ctx.paint()
    # horizontal slats
    y = -327.0
    while y > -452:
        ctx.rectangle(-60, y - 6.5, 120, 6.5)
        y -= 11
    src(ctx, BLACK)
    ctx.fill()
    y = -327.0
    while y > -452:
        line(ctx, (-38, y - 6.2), (-22, y - 6.2), 1.6, (0.45, 0.45, 0.5), 0.55)
        y -= 11
    # ornate front panel with swirl cut-outs
    ctx.rectangle(-19, -452, 38, 132)
    src(ctx, BLACK)
    ctx.fill()
    swirl_c = (1, 0.72, 0.2) if lit > 0 else dark
    ctx.set_line_width(3.4)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for cy in (-345, -382, -420):
        ctx.new_path()
        ctx.move_to(-12, cy + 11)
        ctx.curve_to(-15, cy - 1, -3, cy - 9, 2, cy - 2)
        ctx.curve_to(6, cy + 4, 13, cy, 11, cy - 10)
        ctx.new_sub_path()
        ctx.arc(-5, cy + 3, 4.2, 0, 4.4)
        ctx.new_sub_path()
        ctx.arc(7, cy - 10, 3.2, 3.1, 7.6)
        if lit > 0:
            raw(ctx, lerpc(dark, swirl_c, lit))
        else:
            src(ctx, dark)
        ctx.stroke()
    ctx.restore()
    cage_path(ctx)
    src(ctx, ink, 0.9)
    ctx.set_line_width(3.5)
    ctx.stroke()
    # top rim + solar panel
    ell(ctx, 0, -452, 48, 11.5)
    fo(ctx, BLACK, 3)
    ell(ctx, 0, -453.5, 39.5, 7.6)
    src(ctx, (0.16, 0.22, 0.58))
    ctx.fill_preserve()
    ctx.save()
    ctx.clip()
    for xx in (-20, 0, 20):
        line(ctx, (xx, -462), (xx, -445), 1.4, (0.45, 0.55, 0.9), 0.8)
    line(ctx, (-40, -453.5), (40, -453.5), 1.4, (0.45, 0.55, 0.9), 0.8)
    ell(ctx, -14, -456, 12, 2.4)
    raw(ctx, (1, 1, 1), 0.25 * (1 - G["n"] * 0.7))
    ctx.fill()
    ctx.restore()
    ctx.restore()


# ======================================================================= Omar
DEF = dict(
    t=0.0, hip_y=-440.0, foot_l=(-62, 0), foot_r=(62, 0), knee_l=None, knee_r=None, tilt=0.0,
    head_tilt=0.0, head_dx=0.0, hand_l=(-118, -455), hand_r=(118, -455), hand_l_type="open",
    hand_r_type="open", blink=0.0, wink=0.0, eye_wide=0.0, brow=0.0, worry=0.0, look=(0.0, 0.0),
    grin=0.25, talk=(0.0, 0.0), smile=1.0, hold=None, before_hands=None, point_ang=-0.6,
)


def blink_at(t, ph=0.0):
    x = (t + ph) % 3.6
    return clamp(1 - abs(x - 0.09) / 0.09) if x < 0.18 else 0.0


def legs(ctx, p):
    hip = p["hip_y"]
    ell(ctx, 0, 2, 150, 22)
    ctx.set_source_rgba(0, 0, 0, 0.18)
    ctx.fill()
    for s, side in ((-1, "l"), (1, "r")):
        hj = (s * 44, hip + 5)
        ft = p["foot_" + side]
        ankle = (ft[0], ft[1] - 26)
        kn = p["knee_" + side]
        if kn is None:
            kn, ankle = ik(hj, ankle, 212, 212, s)
        limb_chain(ctx, [(hj, kn, 86, PANTS), (kn, ankle, 72, PANTS)])
        if p["knee_" + side] is not None:  # bent knee: visible kneecap + thigh top
            line(ctx, hj, kn, 70, lerpc(PANTS, (1, 1, 1), 0.12))
            ell(ctx, kn[0], kn[1] + 4, 46, 40)
            fo(ctx, lerpc(PANTS, (1, 1, 1), 0.1), 3.5)
            ctx.new_path()
            ctx.arc(kn[0], kn[1] + 4, 46, 0.15 * math.pi, 0.85 * math.pi)
            src(ctx, PANTS_SH, 0.9)
            ctx.set_line_width(7)
            ctx.stroke()
        line(ctx, (kn[0] - s * 18, kn[1] + 10), (ankle[0] - s * 16, ankle[1] - 20), 6, PANTS_SH, 0.6)
        # sandal + foot
        fx, fy = ft
        ell(ctx, fx, fy - 6, 42, 13)
        fo(ctx, SANDAL, 3)
        ell(ctx, fx, fy - 16, 31, 15)
        fo(ctx, SKIN, 3)
        for k in (-1, 1):
            ell(ctx, fx + s * 4, fy - 15 + k * 6, 34, 6)
        fill(ctx, SANDAL)
        for k in range(4):
            ell(ctx, fx - 18 + k * 12, fy - 22, 4, 3)
        fill(ctx, SKIN_SH, 0.6)
    rrect(ctx, -92, hip - 50, 184, 78, 24)
    fill(ctx, PANTS)


def torso(ctx, p):
    rrect(ctx, -27, -830, 54, 70, 12)
    fo(ctx, SKIN_SH, 3)
    ctx.move_to(-40, -772)
    ctx.curve_to(-72, -770, -102, -760, -108, -722)
    ctx.line_to(-99, -480)
    ctx.curve_to(-98, -450, -101, -420, -101, -402)
    ctx.curve_to(-40, -394, 40, -394, 101, -402)
    ctx.curve_to(101, -420, 98, -450, 99, -480)
    ctx.line_to(108, -722)
    ctx.curve_to(102, -760, 72, -770, 40, -772)
    ctx.close_path()
    fo(ctx, SHIRT, 4.5)
    # side shading + fabric folds
    ctx.move_to(60, -760)
    ctx.curve_to(95, -740, 100, -600, 98, -405)
    ctx.line_to(70, -400)
    ctx.curve_to(80, -560, 75, -700, 60, -760)
    fill(ctx, SHIRT_SH, 0.7)
    line(ctx, (-60, -540), (-40, -470), 4, SHIRT_SH, 0.7)
    line(ctx, (30, -520), (55, -455), 4, SHIRT_SH, 0.6)
    # placket + buttons
    rrect(ctx, -11, -776, 22, 128, 6)
    fo(ctx, SHIRT_HI, 3)
    for yy in (-755, -715, -675):
        ell(ctx, 0, yy, 5.5, 5.5)
        fo(ctx, BTN, 2)
    # chest pocket (Omar's left = viewer right)
    rrect(ctx, 28, -705, 52, 60, 6)
    src(ctx, SHIRT_SH, 0.9)
    ctx.set_line_width(3.5)
    ctx.stroke()
    line(ctx, (28, -690), (80, -690), 3, SHIRT_SH, 0.9)
    # mandarin collar
    ctx.move_to(-43, -770)
    ctx.curve_to(-42, -798, -30, -806, 0, -806)
    ctx.curve_to(30, -806, 42, -798, 43, -770)
    ctx.curve_to(25, -760, -25, -760, -43, -770)
    ctx.close_path()
    fo(ctx, SHIRT_HI, 3.5)


def head(ctx, p):
    ctx.save()
    ctx.translate(0, -790)
    ctx.rotate(rad(p["head_tilt"]))
    ctx.translate(p["head_dx"], 790)
    # ears
    for s in (-1, 1):
        ell(ctx, s * 90, -905, 17, 27)
        fo(ctx, SKIN, 3.5)
        ell(ctx, s * 92, -905, 8, 15)
        fill(ctx, SKIN_SH, 0.7)
    # face
    ctx.move_to(0, -1012)
    ctx.curve_to(55, -1012, 92, -975, 92, -915)
    ctx.curve_to(92, -858, 64, -800, 0, -797)
    ctx.curve_to(-64, -800, -92, -858, -92, -915)
    ctx.curve_to(-92, -975, -55, -1012, 0, -1012)
    ctx.close_path()
    fo(ctx, SKIN, 4.5)
    for s in (-1, 1):
        ell(ctx, s * 58, -872, 18, 10)
        raw(ctx, (1, 0.5, 0.45), 0.18)
        ctx.fill()
    # beard (goatee) + soul patch
    ctx.move_to(-36, -833)
    ctx.curve_to(-38, -812, -18, -799, 0, -798)
    ctx.curve_to(18, -799, 38, -812, 36, -833)
    ctx.curve_to(22, -817, -22, -817, -36, -833)
    ctx.close_path()
    fill(ctx, BEARD, 0.85)
    ell(ctx, 0, -834, 8, 6)
    fill(ctx, BEARD, 0.85)
    # nose
    ctx.move_to(-5, -898)
    ctx.curve_to(-11, -882, -3, -873, 9, -878)
    src(ctx, SKIN_SH)
    ctx.set_line_width(5)
    ctx.stroke()
    # mouth
    o, rnd = p["talk"]
    o = max(o, p["grin"])
    sm = p["smile"]
    w = 40 * (1 - 0.45 * rnd)
    if o < 0.05:
        ctx.move_to(-w, -858)
        ctx.curve_to(-w * 0.5, -858 + 16 * sm, w * 0.5, -858 + 16 * sm, w, -858)
        src(ctx, (0.35, 0.12, 0.09))
        ctx.set_line_width(5)
        ctx.stroke()
    else:
        depth = (16 + 26 * sm * (1 - rnd) + 16 * rnd) * o * 1.5
        top = -860 + 3 * sm
        ctx.move_to(-w, top - 4 * sm)
        ctx.curve_to(-w * 0.4, top + 2, w * 0.4, top + 2, w, top - 4 * sm)
        ctx.curve_to(w * 0.75, top + depth, -w * 0.75, top + depth, -w, top - 4 * sm)
        ctx.close_path()
        src(ctx, (0.36, 0.07, 0.08))
        ctx.fill_preserve()
        ctx.save()
        ctx.clip_preserve()
        ctx.new_path()
        ctx.rectangle(-w, top - 10, 2 * w, 9 + 4 * (1 - rnd))
        src(ctx, (1, 1, 1))
        ctx.fill()
        ell(ctx, 0, top + depth * 0.8, w * 0.55, depth * 0.35)
        src(ctx, (0.85, 0.38, 0.38))
        ctx.fill()
        ctx.restore()
        src(ctx, OUT, 0.8)
        ctx.set_line_width(3.5)
        ctx.stroke()
    # moustache
    ctx.move_to(-24, -867)
    ctx.curve_to(-10, -873, 10, -873, 24, -867)
    src(ctx, BEARD, 0.75)
    ctx.set_line_width(5)
    ctx.stroke()
    # eyes
    lx, ly = p["look"]
    for s in (-1, 1):
        ex, ey = s * 38, -918
        if p["wink"] > 0.5 and s == -1:
            ctx.move_to(ex - 19, ey + 2)
            ctx.curve_to(ex - 8, ey - 14, ex + 8, ey - 14, ex + 19, ey + 2)
            src(ctx, OUT)
            ctx.set_line_width(5.5)
            ctx.stroke()
            continue
        ry = 26 + 5 * p["eye_wide"]
        ell(ctx, ex, ey, 22 + 2 * p["eye_wide"], ry)
        fo(ctx, (1, 1, 1), 3)
        ctx.save()
        ell(ctx, ex, ey, 22 + 2 * p["eye_wide"], ry)
        ctx.clip()
        ir = 17 - 3 * p["eye_wide"]
        ix, iy = ex + lx * 6, ey + 2 + ly * 6
        ell(ctx, ix, iy, ir, ir)
        fill(ctx, IRIS)
        ell(ctx, ix, iy, ir * 0.55, ir * 0.55)
        fill(ctx, (0.05, 0.03, 0.02))
        ell(ctx, ix - 5, iy - 6, 4.2, 4.2)
        raw(ctx, (1, 1, 1))
        ctx.fill()
        b = p["blink"]
        if b > 0:
            ctx.rectangle(ex - 30, ey - ry - 2, 60, (2 * ry + 4) * b)
            fill(ctx, SKIN)
            line(ctx, (ex - 22, ey - ry + (2 * ry + 2) * b), (ex + 22, ey - ry + (2 * ry + 2) * b), 4, OUT, 0.9)
        ctx.restore()
        ctx.new_sub_path()
        ctx.arc(ex, ey + 3, 24 + 2 * p["eye_wide"], math.pi * 1.18, math.pi * 1.82)
        src(ctx, OUT)
        ctx.set_line_width(4)
        ctx.stroke()
    # hair: swept-up wavy quiff (as on the character sheet)
    ctx.new_path()
    ctx.move_to(-93, -925)
    ctx.curve_to(-104, -990, -98, -1040, -72, -1066)
    ctx.curve_to(-62, -1096, -26, -1106, -10, -1090)
    ctx.curve_to(2, -1114, 42, -1118, 50, -1096)
    ctx.curve_to(66, -1106, 102, -1094, 102, -1056)
    ctx.curve_to(110, -1015, 104, -975, 96, -935)
    ctx.curve_to(90, -965, 84, -985, 70, -992)
    ctx.curve_to(55, -1000, 38, -990, 26, -975)
    ctx.curve_to(18, -995, 0, -1000, -18, -995)
    ctx.curve_to(-45, -990, -72, -990, -82, -965)
    ctx.curve_to(-86, -950, -88, -940, -93, -925)
    ctx.close_path()
    fo(ctx, HAIR, 3.5)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for a_, b_, c_, d_ in (((-80, -990), (-75, -1040), (-45, -1070), (-5, -1080)),
                           ((-40, -1000), (-30, -1040), (0, -1062), (45, -1068)),
                           ((10, -1000), (30, -1035), (60, -1055), (88, -1040)),
                           ((40, -990), (60, -1010), (80, -1015), (95, -995))):
        ctx.move_to(*a_)
        ctx.curve_to(*b_, *c_, *d_)
        src(ctx, HAIR_HI, 0.9)
        ctx.set_line_width(6)
        ctx.stroke()
    # wavy top bumps
    for bx, by, br in ((-50, -1068, 22), (-10, -1088, 20), (35, -1090, 22), (78, -1070, 20)):
        ctx.new_path()
        ctx.arc(bx, by, br, math.pi * 1.05, math.pi * 1.95)
        src(ctx, HAIR_HI, 0.5)
        ctx.set_line_width(4)
        ctx.stroke()
    # eyebrows (thick)
    for s in (-1, 1):
        bu = 12 * p["brow"] + 5
        wi, wo = 11 * p["worry"], -5 * p["worry"]
        ctx.new_path()
        ctx.move_to(s * 13, -957 - bu - wi)
        ctx.curve_to(s * 30, -980 - bu - wi * 0.6, s * 55, -980 - bu, s * 72, -962 - bu - wo)
        ctx.curve_to(s * 56, -968 - bu, s * 32, -968 - bu - wi * 0.6, s * 15, -946 - bu - wi)
        ctx.close_path()
        src(ctx, HAIR)
        ctx.fill_preserve()
        ctx.set_line_width(3)
        ctx.stroke()
    ctx.restore()


def hand(ctx, pos, ang, kind, s, p):
    x, y = pos
    ctx.save()
    ctx.translate(x, y)
    if kind in ("open", "palm"):
        ctx.rotate(ang)
        ell(ctx, 18, 0, 33, 24)
        fo(ctx, SKIN, 3.5)
        ell(ctx, 4, s * 21 if kind == "open" else -s * 21, 11, 15)
        fo(ctx, SKIN, 3)
        for k in (-9, 0, 9):
            line(ctx, (36, k), (50, k * 1.1), 2.5, SKIN_SH, 0.9)
    elif kind == "thumb":
        rrect(ctx, -9, -62, 19, 50, 9)
        fo(ctx, SKIN, 3.5)
        ell(ctx, 0, 0, 28, 25)
        fo(ctx, SKIN, 3.5)
        for k in (-8, 2, 12):
            line(ctx, (-14, k), (14, k), 2.5, SKIN_SH, 0.9)
    elif kind == "point":
        ctx.save()
        ctx.rotate(p["point_ang"])
        rrect(ctx, 10, -8, 56, 17, 8)
        fo(ctx, SKIN, 3.5)
        ctx.restore()
        ell(ctx, 0, 0, 27, 25)
        fo(ctx, SKIN, 3.5)
        line(ctx, (-12, 6), (10, 6), 2.5, SKIN_SH, 0.9)
    else:  # grip / fist
        ell(ctx, 0, 0, 26, 24)
        fo(ctx, SKIN, 3.5)
        for k in (-8, 2, 12):
            line(ctx, (-15, k), (13, k), 2.5, SKIN_SH, 0.9)
        ell(ctx, -s * 18, -8, 9, 12)
        fo(ctx, SKIN, 3)
    ctx.restore()


def arms(ctx, p, m0):
    hands = []
    for s, side in ((-1, "l"), (1, "r")):
        sh = (s * 90, -722)
        el, hd = ik(sh, p["hand_" + side], 160, 150, s, p.get("elbow_" + side, "down"))
        cuff = lerpc(el, hd, 0.33)
        limb_chain(ctx, [(el, hd, 38, SKIN), (sh, el, 50, SHIRT), (el, cuff, 52, SHIRT)])
        line(ctx, lerpc(el, cuff, 0.62), cuff, 54, SHIRT_HI)
        line(ctx, lerpc(sh, el, 0.3), lerpc(sh, el, 0.9), 6, SHIRT_SH, 0.6)
        ang = math.atan2(hd[1] - el[1], hd[0] - el[0])
        if side == "r":  # black watch on Omar's left wrist
            wx, wy = lerpc(el, hd, 0.8)
            ctx.save()
            ctx.translate(wx, wy)
            ctx.rotate(ang)
            rrect(ctx, -10, -24, 20, 48, 6)
            fo(ctx, BLACK, 2.5)
            rrect(ctx, -8, -11, 16, 22, 4)
            src(ctx, (0.25, 0.27, 0.3))
            ctx.fill()
            ctx.restore()
        hands.append((hd, ang, p["hand_" + side + "_type"], s, side))
    h = p["hold"]
    if h:
        for hd, ang, kind, s, side in hands:
            if side == h["side"]:
                ctx.save()
                ctx.translate(*hd)
                ctx.rotate(rad(h.get("angle", 0)))
                ctx.translate(0, 250 * TS)
                torch(ctx, h.get("lit", 0), p["t"], h.get("ph", 0))
                ctx.restore()
    if p["before_hands"]:
        ctx.save()
        ctx.set_matrix(m0)
        p["before_hands"](ctx)
        ctx.restore()
    for hd, ang, kind, s, side in hands:
        hand(ctx, hd, ang, kind, s, p)


def omar(ctx, P, x, y, sc):
    p = dict(DEF)
    p.update(P)
    m0 = ctx.get_matrix()
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(sc, sc)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    legs(ctx, p)
    ctx.save()
    ctx.translate(0, p["hip_y"])
    ctx.rotate(rad(p["tilt"]))
    ctx.translate(0, 440)
    torso(ctx, p)
    head(ctx, p)
    arms(ctx, p, m0)
    ctx.restore()
    ctx.restore()


def world_to_upper(P, x, y, sc, wx, wy):
    """World point -> Omar upper-body coords (for hand targets)."""
    lx, ly = (wx - x) / sc, (wy - y) / sc
    ly -= P.get("hip_y", -440)
    a = -rad(P.get("tilt", 0))
    rx, ry = lx * math.cos(a) - ly * math.sin(a), lx * math.sin(a) + ly * math.cos(a)
    return (rx, ry - 440)


# ======================================================================= sets
def ketupat(ctx, x, y, s, t, ph=0):
    ctx.save()
    ctx.translate(x, y)
    line(ctx, (0, -400), (0, -38 * s), 2.5, (0.85, 0.75, 0.4))
    ctx.rotate(0.06 * math.sin(t * 1.5 + ph))
    ctx.scale(s, s)
    for k in (-1, 1):  # ribbon tails
        ctx.move_to(k * 6, 30)
        ctx.curve_to(k * 14, 60, k * 2, 85, k * 12, 110)
        src(ctx, (0.85, 0.75, 0.25))
        ctx.set_line_width(7)
        ctx.stroke()
    ctx.save()
    ctx.rotate(math.pi / 4)
    rrect(ctx, -30, -30, 60, 60, 6)
    fo(ctx, (0.27, 0.55, 0.2), 3)
    rrect(ctx, -30, -30, 60, 60, 6)
    ctx.clip()
    for i in range(4):
        for j in range(4):
            if (i + j) % 2 == 0:
                ctx.rectangle(-30 + i * 15, -30 + j * 15, 15, 15)
    src(ctx, (0.96, 0.82, 0.3))
    ctx.fill()
    ctx.restore()
    ctx.restore()


def coconut_tree(ctx, x, y, h, lean, t, c_trunk=(0.45, 0.32, 0.2), c_leaf=(0.2, 0.45, 0.18)):
    tx, ty = x + lean, y - h
    ctx.move_to(x - 14, y)
    ctx.curve_to(x - 10, y - h * 0.5, tx - 10 - lean * 0.2, ty + h * 0.2, tx - 6, ty)
    ctx.line_to(tx + 6, ty)
    ctx.curve_to(tx + 10 - lean * 0.2, ty + h * 0.2, x + 10, y - h * 0.5, x + 14, y)
    ctx.close_path()
    fill(ctx, c_trunk)
    for k in range(7):
        a = -math.pi / 2 + (k - 3) * 0.55 + 0.04 * math.sin(t * 1.3 + k)
        L = 170
        ex, ey = tx + math.cos(a) * L, ty + math.sin(a) * L * 0.6 + 70
        cx, cy = tx + math.cos(a) * L * 0.5, ty + math.sin(a) * L * 0.5 - 40
        ctx.move_to(tx, ty)
        ctx.curve_to(cx, cy - 20, cx, cy, ex, ey)
        ctx.curve_to(cx, cy + 25, cx, cy + 20, tx, ty + 6)
        fill(ctx, c_leaf)
    for k in (-1, 1):
        ell(ctx, tx + k * 10, ty + 12, 11, 11)
        fill(ctx, (0.35, 0.3, 0.15))


def interior(ctx, t):
    G["n"], G["warm"] = 0.0, 1.0
    # wooden plank wall
    rnd = random.Random(3)
    for i in range(-4, 18):
        v = rnd.uniform(-0.04, 0.04)
        ctx.rectangle(i * 86 - 20, -400, 86, 1900)
        fill(ctx, (0.6 + v, 0.41 + v * 0.8, 0.25 + v * 0.5))
        line(ctx, (i * 86 - 20, -400), (i * 86 - 20, 1500), 4, (0.42, 0.27, 0.15), 0.8)
    ctx.rectangle(-400, 940, 1900, 26)
    fill(ctx, (0.45, 0.29, 0.17))
    # window with dusk sky
    wx, wy, ww, wh = 90, 300, 400, 500
    rrect(ctx, wx - 22, wy - 22, ww + 44, wh + 44, 10)
    fill(ctx, (0.36, 0.22, 0.12))
    g = cairo.LinearGradient(0, wy, 0, wy + wh)
    for o, c in ((0, (0.2, 0.15, 0.4)), (0.55, (0.75, 0.4, 0.45)), (1, (1, 0.62, 0.35))):
        g.add_color_stop_rgb(o, *c)
    ctx.rectangle(wx, wy, ww, wh)
    ctx.set_source(g)
    ctx.fill()
    ctx.save()
    ctx.rectangle(wx, wy, ww, wh)
    ctx.clip()
    ctx.save()
    ctx.rectangle(0, 0, W, H)
    ctx.arc(wx + 290 + 14, wy + 105 - 8, 34, 0, PI2)
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    ctx.clip()
    ctx.arc(wx + 290, wy + 105, 36, 0, PI2)
    raw(ctx, (1, 0.95, 0.75))
    ctx.fill()
    ctx.restore()
    for k in range(8):
        sparkle(ctx, wx + 40 + k * 47, wy + 40 + (k * 37) % 120, 5, 0.5 + 0.5 * math.sin(t * 3 + k))
    coconut_tree(ctx, wx + 90, wy + wh + 10, 330, 30, t, (0.15, 0.1, 0.15), (0.12, 0.09, 0.16))
    ctx.restore()
    line(ctx, (wx + ww / 2, wy), (wx + ww / 2, wy + wh), 16, (0.36, 0.22, 0.12))
    line(ctx, (wx, wy + wh / 2), (wx + ww, wy + wh / 2), 16, (0.36, 0.22, 0.12))
    # wall lamp + warm glow
    rrect(ctx, 880, 420, 70, 90, 20)
    raw(ctx, (1, 0.85, 0.55))
    ctx.fill()
    g = cairo.RadialGradient(915, 465, 10, 915, 465, 420)
    g.add_color_stop_rgba(0, 1, 0.85, 0.5, 0.45)
    g.add_color_stop_rgba(1, 1, 0.7, 0.3, 0)
    ctx.set_source(g)
    ctx.arc(915, 465, 420, 0, PI2)
    ctx.fill()
    ketupat(ctx, 640, 230, 1.0, t)
    ketupat(ctx, 760, 320, 0.85, t, 1.3)
    # floor + woven mat (tikar)
    ctx.rectangle(-400, 1470, 1900, 900)
    fill(ctx, (0.47, 0.3, 0.17))
    for k in range(10):
        line(ctx, (-400, 1470 + k * 60), (1500, 1470 + k * 60), 3, (0.38, 0.23, 0.13), 0.6)
    ctx.move_to(170, 1500)
    ctx.line_to(910, 1500)
    ctx.line_to(1000, 1800)
    ctx.line_to(80, 1800)
    ctx.close_path()
    fill(ctx, (0.85, 0.74, 0.5))
    for k in range(1, 8):
        yy = 1500 + k * 38
        line(ctx, (170 - k * 12, yy), (910 + k * 12, yy), 3, (0.7, 0.55, 0.32), 0.7)
    # sofa
    rrect(ctx, 150, 1000, 780, 310, 60)
    fo(ctx, (0.55, 0.2, 0.18), 5)
    for k, xx in enumerate((230, 720)):
        ctx.save()
        ctx.translate(xx + 65, 1110)
        ctx.rotate(0.12 if k else -0.12)
        rrect(ctx, -70, -70, 140, 140, 30)
        fo(ctx, (0.93, 0.8, 0.5), 4)
        for a in range(6):
            ell(ctx, -35 + (a % 3) * 35, -25 + (a // 3) * 50, 9, 9)
        fill(ctx, (0.75, 0.45, 0.2))
        ctx.restore()
    rrect(ctx, 170, 1255, 740, 110, 34)
    fo(ctx, (0.64, 0.26, 0.22), 5)
    rrect(ctx, 150, 1335, 780, 95, 22)
    fo(ctx, (0.45, 0.16, 0.14), 5)
    for xx in (110, 860):
        rrect(ctx, xx, 1100, 110, 320, 50)
        fo(ctx, (0.5, 0.18, 0.16), 5)
    for xx in (180, 880):
        rrect(ctx, xx, 1425, 22, 50, 6)
        fill(ctx, (0.3, 0.18, 0.1))
    # side table with iftar leftovers (sirap bandung, kurma)
    rrect(ctx, -30, 1290, 140, 22, 6)
    fo(ctx, (0.36, 0.22, 0.12), 4)
    rrect(ctx, 20, 1310, 20, 170, 6)
    fill(ctx, (0.3, 0.18, 0.1))
    rrect(ctx, 50, 1200, 40, 92, 8)
    fo(ctx, (1, 0.62, 0.7), 3, a=0.95)
    ell(ctx, 10, 1288, 40, 9)
    fo(ctx, (0.95, 0.95, 0.92), 3)
    for k in range(3):
        ell(ctx, -6 + k * 14, 1281, 8, 5)
        fill(ctx, (0.35, 0.15, 0.08))


def ground_scale(y):
    return 0.22 + (y - 1130) * 0.00133


TORCH_POS = [(265, 1680), (815, 1680), (350, 1450), (730, 1450), (405, 1290), (675, 1290), (440, 1180), (640, 1180)]


def exterior(ctx, t, n, torches, actors=()):
    """torches: list of dicts {x,y,pop,lit,ph} ; actors: [(y, draw_fn)] depth-sorted with torches."""
    G["warm"] = 0.0
    G["n"] = 0.0
    # sky (blended manually)
    day = ((0.47, 0.72, 0.95), (1.0, 0.82, 0.58))
    night = ((0.03, 0.05, 0.17), (0.13, 0.12, 0.33))
    top, bot = lerpc(day[0], night[0], n), lerpc(day[1], night[1], n)
    g = cairo.LinearGradient(0, -300, 0, 1100)
    g.add_color_stop_rgb(0, *top)
    g.add_color_stop_rgb(1, *bot)
    ctx.rectangle(-500, -500, 2100, 1700)
    ctx.set_source(g)
    ctx.fill()
    if n < 1:
        sy = 700 + 420 * n
        g = cairo.RadialGradient(830, sy, 10, 830, sy, 260)
        g.add_color_stop_rgba(0, 1, 0.8, 0.4, 0.6 * (1 - n))
        g.add_color_stop_rgba(1, 1, 0.6, 0.3, 0)
        ctx.set_source(g)
        ctx.arc(830, sy, 260, 0, PI2)
        ctx.fill()
        ctx.arc(830, sy, 70, 0, PI2)
        raw(ctx, (1, 0.78, 0.4), 1 - n * 0.5)
        ctx.fill()
    if n > 0.2:
        rnd = random.Random(7)
        a = clamp((n - 0.2) / 0.6)
        for k in range(60):
            x, y = rnd.uniform(-200, 1300), rnd.uniform(-300, 650)
            sparkle(ctx, x, y, rnd.uniform(3, 8), a * (0.55 + 0.45 * math.sin(t * rnd.uniform(1, 4) + k)))
        ctx.save()
        ctx.rectangle(-500, -500, 2100, 2500)
        ctx.arc(250 + 20, 300 - 10, 52, 0, PI2)
        ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        ctx.clip()
        ctx.arc(250, 300, 56, 0, PI2)
        raw(ctx, (1, 0.96, 0.78), a)
        ctx.fill()
        ctx.restore()
    G["n"] = n
    # distant treeline
    ctx.move_to(-500, 1000)
    for k in range(-5, 18):
        ctx.curve_to(k * 90 - 40, 880 + (k * 53) % 70, k * 90 + 40, 880 + (k * 31) % 60, k * 90 + 90, 990)
    ctx.line_to(1600, 1200)
    ctx.line_to(-500, 1200)
    fill(ctx, (0.26, 0.45, 0.25))
    coconut_tree(ctx, 70, 1100, 620, 60, t)
    coconut_tree(ctx, 1010, 1110, 560, -50, t + 1)
    # grass
    ctx.rectangle(-500, 1085, 2100, 1300)
    g = cairo.LinearGradient(0, 1085, 0, 1920)
    for o, c in ((0, (0.47, 0.68, 0.3)), (1, (0.3, 0.55, 0.2))):
        g.add_color_stop_rgb(o, *C(c))
    ctx.set_source(g)
    ctx.fill()
    # house on stilts
    for xx in (280, 380, 480, 600, 700, 800):
        ctx.rectangle(xx - 9, 990, 18, 130)
        fill(ctx, (0.32, 0.2, 0.12))
    ctx.rectangle(255, 760, 570, 235)
    fill(ctx, (0.62, 0.42, 0.25))
    for k in range(13):
        line(ctx, (255 + k * 44, 760), (255 + k * 44, 995), 3, (0.45, 0.29, 0.16), 0.8)
    winc = lerpc(C((0.25, 0.15, 0.1)), (1, 0.8, 0.45), clamp((n - 0.4) / 0.4))
    for xx in (300, 690):
        rrect(ctx, xx - 8, 800 - 8, 106, 136, 6)
        fill(ctx, (0.38, 0.23, 0.13))
        ctx.rectangle(xx, 800, 90, 120)
        raw(ctx, winc)
        ctx.fill()
        line(ctx, (xx + 45, 800), (xx + 45, 920), 6, (0.38, 0.23, 0.13))
        ctx.rectangle(xx - 40, 800, 32, 120)
        ctx.rectangle(xx + 98, 800, 32, 120)
        fill(ctx, (0.55, 0.3, 0.18))
    rrect(ctx, 485, 800, 110, 190, 6)
    fill(ctx, (0.4, 0.24, 0.13))
    ctx.rectangle(495, 812, 90, 178)
    raw(ctx, winc, 0.85)
    ctx.fill()
    ctx.rectangle(225, 985, 630, 22)
    fill(ctx, (0.4, 0.25, 0.14))
    for k in range(15):
        line(ctx, (240 + k * 43, 940), (240 + k * 43, 985), 5, (0.48, 0.31, 0.18))
    line(ctx, (230, 940), (850, 940), 7, (0.48, 0.31, 0.18))
    # roof
    ctx.move_to(180, 775)
    ctx.line_to(540, 470)
    ctx.line_to(900, 775)
    ctx.close_path()
    fill(ctx, (0.5, 0.22, 0.15))
    for k in range(1, 9):
        line(ctx, (540, 470), (180 + k * 80, 775), 3, (0.4, 0.16, 0.1), 0.7)
    ctx.move_to(540, 500)
    ctx.line_to(430, 600)
    ctx.line_to(650, 600)
    ctx.close_path()
    fill(ctx, (0.88, 0.8, 0.62))
    ketupat(ctx, 330, 780, 0.55, t, 0.5)
    ketupat(ctx, 750, 780, 0.55, t, 2.0)
    if n > 0.4:
        a = clamp((n - 0.4) / 0.4)
        for xx, yy in ((345, 860), (735, 860), (540, 890)):
            gg = cairo.RadialGradient(xx, yy, 5, xx, yy, 200)
            gg.add_color_stop_rgba(0, 1, 0.75, 0.35, 0.35 * a)
            gg.add_color_stop_rgba(1, 1, 0.6, 0.2, 0)
            ctx.set_source(gg)
            ctx.arc(xx, yy, 200, 0, PI2)
            ctx.fill()
    # stairs
    for k in range(6):
        yy = 1005 + k * 21
        ctx.rectangle(478 - k * 3, yy, 124 + k * 6, 12)
        fill(ctx, (0.45, 0.28, 0.16))
    # garden path
    ctx.move_to(468, 1125)
    ctx.line_to(612, 1125)
    ctx.line_to(860, 1980)
    ctx.line_to(220, 1980)
    ctx.close_path()
    fill(ctx, (0.8, 0.67, 0.5))
    rnd = random.Random(11)
    yy = 1150
    while yy < 1950:
        s = ground_scale(yy)
        ell(ctx, 540 + rnd.uniform(-30, 30) * s, yy, 70 * s, 22 * s)
        fill(ctx, (0.66, 0.62, 0.58))
        yy += 120 * s + 20
    # bushes + hibiscus
    rnd = random.Random(5)
    for bx, by, bs in ((230, 1100, 0.7), (850, 1100, 0.7), (60, 1260, 1.0), (1020, 1260, 1.0),
                       (-20, 1560, 1.3), (1100, 1560, 1.3)):
        for k in range(6):
            ell(ctx, bx + rnd.uniform(-70, 70) * bs, by + rnd.uniform(-35, 20) * bs, 55 * bs, 45 * bs)
        fill(ctx, (0.2, 0.42, 0.18))
        for k in range(4):
            fx, fy = bx + rnd.uniform(-60, 60) * bs, by + rnd.uniform(-40, 10) * bs
            ell(ctx, fx, fy, 11 * bs, 11 * bs)
            fill(ctx, (0.9, 0.18, 0.2))
    # grass tufts
    rnd = random.Random(9)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for k in range(140):
        y = rnd.uniform(1120, 1950)
        x = rnd.uniform(-100, 1180)
        lo, hi = 468 - (y - 1125) * 0.29, 612 + (y - 1125) * 0.29
        if lo - 10 < x < hi + 10:
            continue
        s = ground_scale(y)
        for d in (-1, 0, 1):
            ctx.move_to(x, y)
            ctx.line_to(x + d * 10 * s, y - 26 * s)
        src(ctx, (0.25, 0.48, 0.17))
        ctx.set_line_width(4 * s)
        ctx.stroke()
    # torches + actors depth-sorted
    items = [(tc["y"], "t", tc) for tc in torches if tc.get("pop", 1) > 0] + [(y, "a", fn) for y, fn in actors]
    items.sort(key=lambda it: it[0])
    for y, kind, obj in items:
        if kind == "a":
            apply_glows(ctx)
            obj(ctx)
            continue
        tc = obj
        s = ground_scale(tc["y"]) * tc.get("pop", 1)
        ctx.save()
        ctx.translate(tc["x"], tc["y"])
        ell(ctx, 0, 0, 30 * s, 9 * s)
        fill(ctx, (0.35, 0.25, 0.15), 0.8)
        ctx.scale(s, s)
        ctx.translate(0, 55)  # spike in soil
        ctx.save()
        ctx.rectangle(-300, -900, 600, 900 - 55 + 2)
        ctx.clip()
        torch(ctx, tc.get("lit", 0), t, tc.get("ph", 0))
        ctx.restore()
        ctx.restore()


def apply_glows(ctx):
    ctx.save()
    ctx.identity_matrix()
    ctx.reset_clip()
    ctx.set_operator(cairo.OPERATOR_SCREEN)
    for kind, x, y, r, a in GLOWS:
        if kind == "orb":
            g = cairo.RadialGradient(x, y, 0, x, y, r)
            g.add_color_stop_rgba(0, 1, 0.7, 0.3, 0.6 * a)
            g.add_color_stop_rgba(0.3, 1, 0.48, 0.1, 0.3 * a)
            g.add_color_stop_rgba(1, 1, 0.4, 0.05, 0)
            ctx.set_source(g)
            ctx.arc(x, y, r, 0, PI2)
            ctx.fill()
        else:
            ctx.save()
            ctx.translate(x, y)
            ctx.scale(1, 0.32)
            g = cairo.RadialGradient(0, 0, 0, 0, 0, r)
            g.add_color_stop_rgba(0, 1, 0.55, 0.2, 0.45 * a)
            g.add_color_stop_rgba(1, 1, 0.45, 0.1, 0)
            ctx.set_source(g)
            ctx.arc(0, 0, r, 0, PI2)
            ctx.fill()
            ctx.restore()
    ctx.restore()
    GLOWS.clear()


def camera(ctx, zoom, cx, cy, rot=0.0, shake=(0, 0)):
    ctx.translate(W / 2 + shake[0], H / 2 + shake[1])
    ctx.rotate(rad(rot))
    ctx.scale(zoom, zoom)
    ctx.translate(-cx, -cy)


# ======================================================================= dialogue
VOICE_FILE = os.path.join(HERE, "assets", "voice_omar.mp3")


def _load_voice():
    if not os.path.exists(VOICE_FILE):
        return None, None
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", VOICE_FILE, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    v = np.frombuffer(pcm, dtype=np.float32).astype(np.float64)
    hop = SR // 200  # 5 ms loudness envelope drives the mouth
    m = len(v) // hop
    rms = np.sqrt(np.mean(v[: m * hop].reshape(m, hop) ** 2, axis=1))
    rms = np.convolve(rms, np.ones(4) / 4, "same")
    ref = np.percentile(rms[rms > rms.max() * 0.05], 90)
    return v, rms / ref


VOICE, VENV = _load_voice()

# Word start times (seconds) inside voice_omar.mp3 for every script word, plus
# the end of the line's audio. Taken from a word-level transcription of the
# ElevenLabs recording. A new recording needs new numbers here.
TIMING = {
    "L1": [0.00, 1.00, 1.64, 1.86, 3.02, 3.15, 3.68, 3.86, 4.25],
    "L2a": [4.92, 5.55, 5.85, 6.06, 6.28, 6.66, 7.70, 7.92, 8.16, 8.72, 9.11],
    "L2b": [9.50, 9.72, 9.88, 10.20, 10.94, 11.08, 11.50, 11.78, 12.08, 12.36, 12.85],
    "L3": [13.32, 13.64, 14.10, 14.42, 14.56, 14.70, 14.96, 15.40, 15.77],
    "L6a": [16.22, 16.46, 16.98, 17.44, 17.80, 18.49, 18.76, 19.54, 19.72, 20.28, 20.56, 21.03],
    "L6b": [21.49, 21.62, 21.82, 23.12, 23.44, 23.58, 23.76, 24.18, 24.56],
    "L6c": [24.97, 25.42, 25.84, 26.14, 26.46, 27.20],
}


class Line:
    def __init__(self, text, start, timing=None, rate=6.0):
        self.text, self.start, self.words = text, start, []
        words = text.split()
        self.voiced = timing is not None and VOICE is not None
        if self.voiced:
            assert len(timing) == len(words) + 1, text
            self.v0, self.vend = timing[0], timing[-1]
            for i, w in enumerate(words):
                vow = re.findall(r"[aeiou]+", w.lower()) or ["a"]
                self.words.append((w, start + timing[i] - self.v0, start + timing[i + 1] - self.v0, vow))
            self.end = start + self.vend - self.v0
            return
        t = start
        for w in words:
            vow = re.findall(r"[aeiou]+", w.lower()) or ["a"]
            d = len(vow) / rate
            self.words.append((w, t, t + d, vow))
            t += d
            if w[-1] in ".!?…":
                t += 0.28
            elif w[-1] == ",":
                t += 0.14
        self.end = self.words[-1][2]

    def mouth(self, t):
        if self.voiced:  # lip-sync from the real voice loudness
            i = int((self.v0 + t - self.start) * 200)
            e = VENV[i] if 0 <= i < len(VENV) else 0.0
            op = clamp((e - 0.08) * 1.15) * 0.85
            rnd = 0.0
            for w, a, b, vow in self.words:
                if a <= t < b:
                    k = int(clamp((t - a) / max(b - a, 1e-3), 0, 0.999) * len(vow))
                    rnd = 1.0 if vow[k][0] in "ou" else 0.0
            return op, rnd
        for w, a, b, vow in self.words:
            if a <= t < b:
                n = len(vow)
                k = (t - a) / (b - a) * n
                i = min(int(k), n - 1)
                op = math.sin(math.pi * (k - int(k))) ** 0.6
                v = vow[i][0]
                return op * (0.75 if v in "ae" else 0.55), (1.0 if v in "ou" else 0.0)
        return 0.0, 0.0


def font(ctx, size, fam="Inter ExtraBold"):
    ctx.select_font_face(fam, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)


def caption(ctx, ln, T, top=1540, speaker="Omar", hold_after=0.45):
    if not (ln.words[0][1] - 0.02 <= T <= ln.end + hold_after):
        return
    font(ctx, 62)
    sp = ctx.text_extents(" ").x_advance
    rows, cur, cw = [], [], 0
    for i, (w, a, b, v) in enumerate(ln.words):
        tw = ctx.text_extents(w).x_advance
        if cur and cw + sp + tw > 900:
            rows.append(cur)
            cur, cw = [], 0
        cw += (sp if cur else 0) + tw
        cur.append((i, w, tw))
    rows.append(cur)
    lh = 80
    a_in = ease((T - ln.words[0][1] + 0.02) / 0.15)
    rrect(ctx, 50, top - 30, W - 100, len(rows) * lh + 46, 34)
    ctx.set_source_rgba(0, 0, 0, 0.5 * a_in)
    ctx.fill()
    if speaker:
        font(ctx, 34, "Inter")
        ctx.select_font_face("Inter", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
        tw = ctx.text_extents(speaker).x_advance
        rrect(ctx, 80, top - 60, tw + 40, 50, 22)
        raw(ctx, GREEN, a_in)
        ctx.fill()
        ctx.move_to(100, top - 24)
        ctx.set_source_rgba(1, 1, 1, a_in)
        ctx.show_text(speaker)
    font(ctx, 62)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    cur_i = max([i for i, (w, a, b, v) in enumerate(ln.words) if T >= a] or [0])
    for ri, row in enumerate(rows):
        tw = sum(x[2] for x in row) + sp * (len(row) - 1)
        x = (W - tw) / 2
        y = top + ri * lh + 50
        for i, w, wd in row:
            if T >= ln.words[i][1] - 0.02:
                ctx.move_to(x, y)
                ctx.text_path(w)
                ctx.set_source_rgba(0, 0, 0, 1)
                ctx.set_line_width(10)
                ctx.stroke_preserve()
                active = i == cur_i and T <= ln.end
                raw(ctx, YELLOW if active else (1, 1, 1))
                ctx.fill()
            x += wd + sp


def title(ctx, text, a, y=150, size=54):
    if a <= 0:
        return
    font(ctx, size)
    tw = ctx.text_extents(text).x_advance
    s = 0.85 + 0.15 * back_out(a)
    ctx.save()
    ctx.translate(W / 2, y + size / 2)
    ctx.scale(s, s)
    rrect(ctx, -tw / 2 - 36, -size / 2 - 20, tw + 72, size + 44, 40)
    raw(ctx, YELLOW, a)
    ctx.fill()
    ctx.move_to(-tw / 2, size * 0.36)
    ctx.set_source_rgba(0.08, 0.12, 0.08, a)
    ctx.show_text(text)
    ctx.restore()


def chip(ctx, text, icon, x, y, a):
    if a <= 0:
        return
    font(ctx, 40)
    tw = ctx.text_extents(text).x_advance
    ctx.save()
    ctx.translate(x - (1 - ease_out(a)) * 500, y)
    rrect(ctx, 0, 0, tw + 120, 76, 38)
    ctx.set_source_rgba(1, 1, 1, 0.94)
    ctx.fill_preserve()
    raw(ctx, GREEN)
    ctx.set_line_width(5)
    ctx.stroke()
    ix, iy = 44, 38
    if icon == "drop":
        ctx.move_to(ix, iy - 24)
        ctx.curve_to(ix + 8, iy - 10, ix + 20, iy, ix + 18, iy + 10)
        ctx.curve_to(ix + 16, iy + 26, ix - 16, iy + 26, ix - 18, iy + 10)
        ctx.curve_to(ix - 20, iy, ix - 8, iy - 10, ix, iy - 24)
        raw(ctx, (0.15, 0.55, 0.95))
        ctx.fill()
    elif icon == "sun":
        for k in range(8):
            a2 = k * math.pi / 4
            line(ctx, (ix + 15 * math.cos(a2), iy + 15 * math.sin(a2)),
                 (ix + 24 * math.cos(a2), iy + 24 * math.sin(a2)), 5, (1, 0.65, 0.05), rawc=True)
        ctx.arc(ix, iy, 11, 0, PI2)
        raw(ctx, (1, 0.75, 0.1))
        ctx.fill()
    else:
        sparkle(ctx, ix, iy, 26, 1, (1, 0.6, 0.05))
    ctx.move_to(84, 52)
    raw(ctx, GREEN)
    ctx.show_text(text)
    ctx.restore()


def bag_icon(ctx, x, y, s, a=1.0):
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    rrect(ctx, -40, -20, 80, 70, 12)
    raw(ctx, YELLOW, a)
    ctx.fill_preserve()
    ctx.set_source_rgba(0, 0, 0, a)
    ctx.set_line_width(5)
    ctx.stroke()
    ctx.arc(0, -20, 22, math.pi, 2 * math.pi)
    ctx.set_line_width(7)
    ctx.stroke()
    ctx.restore()


# ======================================================================= timeline
L1 = Line("Fuhh... lega dapat berbuka. Tak sabar nak raya!", 0.7, TIMING["L1"])
S2 = L1.end + 0.55
TAP = S2 + 0.35
L2a = Line("Eh! Pelita solar belum pasang lagi! Raya lagi seminggu ni.", S2 + 0.5, TIMING["L2a"])
L2b = Line("Kalau tak pasang pelita, tak meriah la Ramadan tahun ni!", L2a.end + 0.35, TIMING["L2b"])
S3 = L2b.end + 0.45
L3 = Line("Nasib baik aku dah ada pelita solar ni!", S3 + 1.75, TIMING["L3"])
S4 = L3.end + 0.7
S5 = S4 + 5.2
S6 = S5 + 5.4
L6a = Line("Korang kena dapatkan pelita ni! Kalis air, cas guna tenaga solar.", S6 + 0.4, TIMING["L6a"])
L6b = Line("Tak perlu susah-susah! Cahaya dia pun terang tau!", L6a.end + 0.35, TIMING["L6b"])
L6c = Line("Dapatkan sekarang di beg kuning!", L6b.end + 0.35, TIMING["L6c"])
S7 = L6c.end + 0.5
END = S7 + 3.6
LINES = [L1, L2a, L2b, L3, L6a, L6b, L6c]
PLANT_PUSHES = (S4 + 0.55, S4 + 1.25)
POP_T0 = S4 + 2.9
ON_T0 = S5 + 2.0

OMAR_IN = (540, 1580, 1.05)  # seated position on sofa
SOFA_TORCH = dict(tip=(838, 1580), angle=-11.0)


def talk(T):
    for ln in LINES:
        if ln.start <= T <= ln.end:
            return ln.mouth(T)
    return (0.0, 0.0)


def seated_base(T):
    br = 3 * math.sin(T * 2.1)
    return dict(t=T, hip_y=-262 + br, knee_l=(-90, -246), knee_r=(90, -246), foot_l=(-80, 0), foot_r=(80, 0),
                blink=blink_at(T), talk=talk(T))


def sofa_torch_grip():
    tx, ty = SOFA_TORCH["tip"]
    a = rad(SOFA_TORCH["angle"])
    gx, gy = 0, -250 * TS * OMAR_IN[2]
    return tx + gx * math.cos(a) - gy * math.sin(a), ty + gx * math.sin(a) + gy * math.cos(a)


def draw_sofa_torch(ctx, T):
    ctx.save()
    ctx.translate(*SOFA_TORCH["tip"])
    ctx.scale(OMAR_IN[2], OMAR_IN[2])
    ctx.rotate(rad(SOFA_TORCH["angle"]))
    torch(ctx, 0, T)
    ctx.restore()


def scene_interior(ctx, T):
    """Scenes 1-3 (one continuous set)."""
    x, y, sc = OMAR_IN
    P = seated_base(T)
    hx, hy = 540, 812  # head on screen (approx)
    cam = (1.0, 540, 1080, 0.0)
    shake = (0, 0)
    picked = False
    hold_angle = 0.0
    if T < S2:  # ---- Scene 1: relaxing after iftar
        u = T
        P.update(tilt=-2, head_tilt=-4 + 2 * math.sin(u * 1.2), grin=0.3,
                 hand_l=(-25 + 14 * math.sin(u * 4.2), -560 + 8 * math.cos(u * 4.2)), hand_l_type="open",
                 hand_r=(125, -440), blink=max(P["blink"], 0.35 if u < L1.start else 0))
        cam = kf(u, [(0, (1.0, 540, 1120, 0)), (S2, (1.22, 540, 1020, 0))])
    elif T < S3:  # ---- Scene 2: remembers the pelita
        u = T - S2
        tap = clamp((T - (TAP - 0.18)) / 0.18)
        on_head = tap if T < L2a.end - 0.3 else 1 - ease((T - (L2a.end - 0.3)) / 0.35)
        rest_r = (125, -440)
        gest = 0.0
        if T > L2b.start - 0.2:
            gest = ease((T - (L2b.start - 0.2)) / 0.35)
        wob = math.sin(T * 5) * 12 * gest
        hr = lerpc(rest_r, (40, -965), ease(on_head))
        hr = lerpc(hr, (175, -620 + wob), gest)
        hl = lerpc((-25, -560), (-175, -620 - wob), gest)
        P.update(tilt=-1, head_tilt=-6 * ease(on_head) + 3 * gest * math.sin(T * 3), eye_wide=ease(u / 0.2),
                 brow=ease(u / 0.2) * (1 - 0.6 * gest), worry=gest, grin=0.0, smile=1 - 1.6 * gest,
                 hand_r=hr, hand_r_type="palm" if on_head > 0.5 and gest < 0.5 else "open", elbow_r="out",
                 hand_l=hl, look=(0.4 * gest * math.sin(T * 2), -0.2))
        if u < 0.3:
            P["talk"] = (0.5 * ease(u / 0.2), 1.0)
        punch = ease(u / 0.25)
        z = lerp(1.22, 1.75, punch)
        if T > L2b.start:
            z = lerp(1.75, 1.35, ease((T - L2b.start) / 0.6))
        cam = (z, hx, hy + 40 + 200 * (1 - punch), 0)
        if 0.3 < T - TAP + 0.3 < 0.65:
            k = 1 - (T - TAP) / 0.35
            shake = (int(16 * k * math.sin(T * 95)), int(12 * k * math.cos(T * 77)))
    else:  # ---- Scene 3: picks up and shows the pelita
        u = T - S3
        reach = ease(u / 0.8)
        lift = ease((u - 0.85) / 0.75)
        tilt = 13 * reach * (1 - lift)
        P.update(tilt=tilt)
        grip_up = world_to_upper(P, x, y, sc, *sofa_torch_grip())
        present = (168, -730)
        if u < 0.85:
            hr = lerpc((125, -440), grip_up, reach)
        else:
            picked = True
            hr = lerpc(grip_up, present, lift)
            hold_angle = lerp(SOFA_TORCH["angle"] - tilt, -4, lift)
        show = ease((u - 1.6) / 0.4)
        P.update(hand_r=hr, hand_r_type="grip", hand_l=(-30, -555),
                 head_tilt=8 * reach * (1 - lift) - 3 * show, look=(lerp(0.9 * reach, 0.25, show), 0.3 * (1 - show)),
                 grin=0.15 + 0.35 * show, eye_wide=0.3 * show)
        if picked:
            P["hold"] = dict(side="r", angle=hold_angle, lit=0)
        cam = kf(u, [(0, (1.22, 560, 1080, 0)), (1.6, (1.22, 590, 1060, 0)), (2.4, (1.6, 640, 880, -1.5)),
                     (S4 - S3, (1.7, 640, 870, 1.0))])
    ctx.save()
    camera(ctx, cam[0], cam[1], cam[2], cam[3], shake)
    interior(ctx, T)
    if not picked:
        draw_sofa_torch(ctx, T)
    omar(ctx, P, x, y, sc)
    ctx.restore()
    if T >= S3 + 1.6:  # sparkles around the presented product
        a = ease((T - S3 - 1.6) / 0.3)
        cx_, cy_ = LAST_CAGE
        for k in range(5):
            ang = T * 1.5 + k * PI2 / 5
            sparkle(ctx, cx_ + 150 * math.cos(ang), cy_ + 190 * math.sin(ang), 22 + 8 * math.sin(T * 6 + k),
                    a * (0.6 + 0.4 * math.sin(T * 7 + k)))
    apply_glows(ctx)
    if T < S2:
        title(ctx, "Selepas berbuka...", ease((T - 0.1) / 0.3) * (1 - ease((T - 2.6) / 0.3)))
    if T > S3 + 1.6:
        title(ctx, "PELITA SOLAR", ease((T - S3 - 1.6) / 0.3))


def torch_states(T, n_on_t0=None, pop=True):
    out = []
    for i, (tx, ty) in enumerate(TORCH_POS):
        d = dict(x=tx, y=ty, ph=i * 1.37, lit=0.0, pop=1.0)
        if pop and i != 1:
            order = [6, 7, 4, 5, 2, 3, 0].index(i)
            d["pop"] = back_out((T - (POP_T0 + order * 0.2)) / 0.3)
        if n_on_t0 is not None:
            order = [0, 1, 2, 3, 4, 5, 6, 7].index(i)
            d["lit"] = ease((T - (n_on_t0 + order * 0.17)) / 0.2)
        out.append(d)
    return out


def scene_garden(ctx, T):
    """Scene 4: planting along the path (day)."""
    u = T - S4
    ox, oy, osc = 1010, 1752, 1.0
    tx, ty = TORCH_POS[1]
    ts = ground_scale(ty)
    # torch tip height above soil: two pushes
    p1 = ease((T - PLANT_PUSHES[0]) / 0.3)
    p2 = ease((T - PLANT_PUSHES[1]) / 0.3)
    tip_y = ty - 70 * ts + 70 * ts * (0.5 * p1 + 0.5 * p2) + 55 * ts * p2
    grip_w = (tx, tip_y - 250 * TS * ts)
    release = ease((u - 2.0) / 0.4)
    P = dict(t=T, hip_y=-232 + 6 * math.sin(T * 2), knee_l=(-128, -244), knee_r=(128, -244), foot_l=(-86, 0),
             foot_r=(86, 0), tilt=-9 * (1 - release), blink=blink_at(T, 1.0), grin=0.3 + 0.2 * release)
    gl = world_to_upper(P, ox, oy, osc, *grip_w)
    gr = (125, -505)
    P.update(hand_l=lerpc(gl, (-125, -470), release), hand_r=lerpc(gr, (60, -650), release),
             hand_l_type="grip" if release < 0.5 else "open", hand_r_type="open" if release < 0.5 else "thumb",
             look=(lerp(-0.8, 0.1, release), lerp(0.6, 0, release)), head_tilt=lerp(-8, 2, release))

    def planted(c):
        c.save()
        c.translate(tx, tip_y)
        c.scale(ts, ts)
        c.save()
        c.rectangle(-400, -1000, 800, 1000 + (ty - tip_y) / ts + 2)
        c.clip()
        torch(c, 0, T)
        c.restore()
        c.restore()
        if T > PLANT_PUSHES[0]:  # dirt specks
            for k in range(6):
                a = 1 - clamp((T - PLANT_PUSHES[0]) / 0.6)
                ell(c, tx + (k - 2.5) * 12 * (1 + (1 - a) * 2), ty - 8 - (1 - a) * 30 * math.sin(k + 1), 4, 4)
                fill(c, (0.4, 0.28, 0.15), a)

    tors = torch_states(T)
    tors = [d for i, d in enumerate(tors) if i != 1]
    P["before_hands"] = planted if release < 0.5 else None
    actors = [(oy, lambda c: omar(c, P, ox, oy, osc))]
    if release >= 0.5:
        actors.append((ty, planted))
    cam = kf(u, [(0, (1.55, 880, 1420, 0)), (2.3, (1.5, 880, 1410, 0)), (3.2, (1.0, 640, 960, 0))])
    ctx.save()
    camera(ctx, *cam)
    exterior(ctx, T, 0.0, tors, actors)
    ctx.restore()
    apply_glows(ctx)
    title(ctx, "Pasang di laluan taman", ease((u - 0.2) / 0.3))


def scene_night(ctx, T):
    """Scene 5: night falls, every torch switches on by itself."""
    u = T - S5
    n = ease((u - 0.2) / 1.6)
    tors = torch_states(T, ON_T0, pop=False)
    cx, cy = TORCH_POS[0][0], TORCH_POS[0][1] - 392 * TS * ground_scale(TORCH_POS[0][1])
    cam = kf(u, [(0, (1.0, 540, 960, 0)), (3.3, (1.0, 540, 960, 0)), (5.4, (2.3, cx + 40, cy + 60, -2))])
    ctx.save()
    camera(ctx, *cam)
    exterior(ctx, T, n, tors)
    ctx.restore()
    apply_glows(ctx)
    for i, d in enumerate(tors):  # switch-on sparkle bursts
        tt = T - (ON_T0 + i * 0.17)
        if 0 < tt < 0.6:
            pass
    title(ctx, "Malam tiba... menyala sendiri!", ease((u - 1.2) / 0.3))


def scene_cta(ctx, T):
    """Scene 6: Omar beside the glowing pelita, call to action."""
    u = T - S6
    ox, oy, osc = 545, 1850, 1.1
    tors = torch_states(T, -99, pop=False)
    P = dict(t=T, hip_y=-440 + 4 * math.sin(T * 2.4), foot_l=(-70, 0), foot_r=(70, 0), blink=blink_at(T, 0.5),
             talk=talk(T), grin=0.3, head_tilt=2 * math.sin(T * 1.7))
    raise_t = ease((T - (L6b.words[4][1])) / 0.3) * (1 - ease((T - L6b.end - 0.2) / 0.3))
    torch_hand = lerpc((175, -560), (190, -700), raise_t)
    # left hand: point at camera -> thumb -> point to yellow bag (bottom-left)
    if T < L6a.words[5][1]:
        hl, kind, pang = (-170, -585), "point", -1.0
    elif T < L6c.start - 0.2:
        hl, kind, pang = (-165, -600 + 6 * math.sin(T * 6)), "thumb", 0
    else:
        hl, kind, pang = (-190, -500), "point", 2.4
    P.update(hand_r=torch_hand, hand_r_type="grip", hand_l=hl, hand_l_type=kind, point_ang=pang,
             hold=dict(side="r", angle=-3, lit=1.0, ph=0.3), eye_wide=0.35 * raise_t,
             look=(-0.6, 0.6) if T > L6c.start else (0, 0))
    cam = kf(u, [(0, (1.5, 560, 1170, 0)), (END - S6, (1.62, 560, 1140, 0))])
    ctx.save()
    G["n"] = 1.0
    camera(ctx, *cam)
    def actor(c):
        G["n"] = 0.35
        omar(c, P, ox, oy, osc)
        G["n"] = 1.0

    exterior(ctx, T, 1.0, tors, [(oy, actor)])
    ctx.restore()
    apply_glows(ctx)
    chip(ctx, "KALIS AIR", "drop", 60, 210, ease((T - L6a.words[5][1]) / 0.35))
    chip(ctx, "TENAGA SOLAR", "sun", 60, 305, ease((T - L6a.words[8][1]) / 0.35))
    chip(ctx, "CAHAYA TERANG", "spark", 60, 400, ease((T - L6b.words[3][1]) / 0.35))
    if T > L6c.start:
        a = ease((T - L6c.start) / 0.3)
        b = abs(math.sin(T * 5)) * 18
        bag_icon(ctx, 120, 1400 - b, 1.1, a)


PRODUCT_PNG = None


def scene_end(ctx, T):
    u = T - S7
    g = cairo.RadialGradient(W / 2, 700, 50, W / 2, 900, 1300)
    g.add_color_stop_rgb(0, 0.2, 0.36, 0.2)
    g.add_color_stop_rgb(1, 0.06, 0.13, 0.07)
    ctx.set_source(g)
    ctx.paint()
    G["n"], G["warm"] = 0.0, 0.0
    for k in range(10):
        sparkle(ctx, (k * 233) % W, 80 + (k * 397) % 1700, 8, 0.4 + 0.4 * math.sin(T * 3 + k))
    ketupat(ctx, 110, 230, 1.0, T)
    ketupat(ctx, 970, 230, 1.0, T, 1.0)
    s = 0.9 + 0.1 * back_out(u / 0.45)
    img = PRODUCT_PNG
    iw = img.get_width()
    ctx.save()
    ctx.translate(W / 2, 760)
    ctx.scale(s * 900 / iw, s * 900 / iw)
    ctx.translate(-iw / 2, -iw / 2)
    rrect(ctx, 0, 0, iw, iw, 40)
    ctx.clip()
    ctx.set_source_surface(img, 0, 0)
    ctx.paint()
    ctx.restore()
    for x, ph in ((130, 0.2), (950, 1.1)):
        ctx.save()
        ctx.translate(x, 1910)
        ctx.scale(0.75, 0.75)
        torch(ctx, 1, T, ph)
        ctx.restore()
    apply_glows(ctx)
    font(ctx, 60)
    txt = "Dapatkan sekarang di beg kuning!"
    tw = ctx.text_extents(txt).x_advance
    if tw > 960:
        font(ctx, 60 * 960 / tw)
        tw = ctx.text_extents(txt).x_advance
    ctx.move_to((W - tw) / 2, 1330)
    ctx.text_path(txt)
    ctx.set_source_rgb(0, 0, 0)
    ctx.set_line_width(10)
    ctx.stroke_preserve()
    ctx.set_source_rgb(1, 1, 1)
    ctx.fill()
    b = abs(math.sin(u * 4.2)) * 20 if u > 0.6 else 0
    font(ctx, 58)
    txt = "TEKAN BEG KUNING"
    tw = ctx.text_extents(txt).x_advance
    y = 1430 - b
    rrect(ctx, (W - tw) / 2 - 120, y, tw + 170, 124, 62)
    raw(ctx, YELLOW)
    ctx.fill_preserve()
    ctx.set_source_rgb(0, 0, 0)
    ctx.set_line_width(6)
    ctx.stroke()
    bag_icon(ctx, (W - tw) / 2 - 55, y + 58, 0.6)
    ctx.move_to((W - tw) / 2 + 10, y + 82)
    ctx.set_source_rgb(0.08, 0.12, 0.08)
    ctx.show_text(txt)


SCENES = [(0, S4, scene_interior), (S4, S5, scene_garden), (S5, S6, scene_night), (S6, S7, scene_cta),
          (S7, END + 1, scene_end)]
XF = {S4: ("wipe", 0.45), S5: ("fade", 0.35), S6: ("fade", 0.4), S7: ("fade", 0.4)}


def render_scene(fn, T):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    c = cairo.Context(s)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    GLOWS.clear()
    fn(c, T)
    return s


def frame(T):
    for a, b, fn in SCENES:
        if a <= T < b:
            break
    surf = render_scene(fn, T)
    # transition into next scene
    if b in XF:
        kind, d = XF[b]
        if T > b - d:
            nxt = [f for a2, b2, f in SCENES if a2 == b][0]
            k = ease((T - (b - d)) / d)
            s2 = render_scene(nxt, b)
            c = cairo.Context(surf)
            if kind == "wipe":  # circular iris wipe
                c.arc(W / 2, H / 2, k * 1150, 0, PI2)
                c.clip()
                c.set_source_surface(s2)
                c.paint()
            else:
                c.set_source_surface(s2)
                c.paint_with_alpha(k)
    c = cairo.Context(surf)
    for ln in LINES:
        caption(c, ln, T, hold_after=0.05 if ln is L6c else 0.45)
    return surf


# ======================================================================= audio
def build_audio(total):
    n = int(total * SR) + SR
    mus, sfx, voice = np.zeros(n), np.zeros(n), np.zeros(n)
    rnd = np.random.default_rng(4)

    def add(sig, t0, gain=1.0, dst=None):
        dst = sfx if dst is None else dst
        i = int(t0 * SR)
        if i >= n:
            return
        j = min(n, i + len(sig))
        dst[i:j] += sig[: j - i] * gain

    def addm(sig, t0, gain=1.0):
        add(sig, t0, gain, mus)

    def env(d, a=0.005, r=None):
        m = int(d * SR)
        e = np.ones(m)
        ai = max(1, int(a * SR))
        e[:ai] = np.linspace(0, 1, ai)
        e *= np.exp(-np.arange(m) / SR / (r or d / 4))
        return e

    def pluck(freq, d=0.9):
        p = int(SR / freq)
        buf = rnd.uniform(-1, 1, p)
        out = np.zeros(int(d * SR))
        for i in range(len(out)):
            out[i] = buf[i % p]
            buf[i % p] = 0.996 * 0.5 * (buf[i % p] + buf[(i + 1) % p])
        return out

    def tone(freq, d, harm=(1, 0.3, 0.1)):
        x = np.arange(int(d * SR)) / SR
        return sum(a * np.sin(PI2 * freq * (k + 1) * x) for k, a in enumerate(harm))

    nf = lambda m: 440 * 2 ** ((m - 69) / 12)
    bpm = 104
    beat = 60 / bpm
    prog = [(55, 59, 62), (60, 64, 67), (62, 66, 69), (55, 59, 62)]  # G C D G
    melody = [79, 76, 74, 76, 79, 81, 79, 76, 74, 71, 74, 76, 74, 71, 69, 67]
    pl_cache = {}
    nbars = int(total / (4 * beat)) + 2
    for bar in range(nbars):
        t0 = bar * 4 * beat
        ch = prog[bar % 4]
        intensity = 0.55 if t0 < S4 else 1.0
        if t0 > END - 0.5:
            break
        for m in ch:  # soft pad
            addm(tone(nf(m), 4 * beat, (1, 0.15)) * env(4 * beat, 0.4, 2.0) * 0.022 * intensity, t0)
        addm(tone(nf(ch[0] - 12), 4 * beat, (1, 0.4)) * env(4 * beat, 0.02, 1.2) * 0.05 * intensity, t0)
        for k in range(8):  # pluck melody (original)
            if t0 + k * beat / 2 > END - 1:
                break
            m = melody[(bar % 2) * 8 + k]
            if (bar + k) % 5 == 3:
                continue
            if m not in pl_cache:
                pl_cache[m] = pluck(nf(m))
            addm(pl_cache[m] * 0.10 * intensity, t0 + k * beat / 2)
        if t0 >= S4 - 0.1:  # kompang-style percussion from scene 4
            for k in range(4):
                tb = t0 + k * beat
                if k in (0, 2):
                    d = tone(85, 0.25, (1,)) * env(0.25, 0.002, 0.08)
                    addm(d * 0.35, tb)
                slap = rnd.uniform(-1, 1, int(0.08 * SR)) * env(0.08, 0.001, 0.02)
                slap = np.convolve(slap, np.ones(3) / 3, "same")
                addm(slap * 0.12, tb + beat / 2)
                if k == 3:
                    addm(slap * 0.08, tb + beat * 0.75)
    # SFX
    ding = (tone(1568, 1.0, (1, 0.5, 0.2)) + tone(2350, 1.0, (0.4,))) * env(1.0, 0.002, 0.25)
    add(ding * 0.25, TAP)
    boing = np.sin(PI2 * np.cumsum(np.linspace(300, 120, int(0.3 * SR))) / SR) * env(0.3, 0.002, 0.1)
    add(boing * 0.18, S2 + 0.02)
    for k in range(6):  # sparkle on product reveal
        add(tone(nf(84 + [0, 4, 7, 12, 16, 19][k]), 0.5, (1,)) * env(0.5, 0.002, 0.12) * 0.07, S3 + 1.6 + k * 0.06)
    wl = int(0.6 * SR)
    wh = rnd.uniform(-1, 1, wl) * np.sin(np.linspace(0, math.pi, wl)) ** 2
    wh = np.convolve(wh, np.ones(20) / 20, "same")
    add(wh * 0.35, S4 - 0.45)
    add(wh * 0.25, S6 - 0.4)
    for pt in PLANT_PUSHES:  # stake into soil
        th = tone(70, 0.18, (1, 0.5)) * env(0.18, 0.002, 0.05)
        add(th * 0.45, pt + 0.25)
    for k in range(7):  # pops
        pop = np.sin(PI2 * np.cumsum(np.linspace(500 + k * 40, 1100 + k * 60, int(0.09 * SR))) / SR)
        add(pop * env(0.09, 0.001, 0.03) * 0.2, POP_T0 + k * 0.2)
    rise = np.sin(PI2 * np.cumsum(np.linspace(200, 800, int(1.6 * SR))) / SR) * np.linspace(0, 1, int(1.6 * SR)) ** 2
    add(rise * 0.05, S5 + 0.3)
    for k in range(8):  # switch-on chimes
        add(tone(nf(76 + [0, 2, 4, 7, 9, 12, 14, 16][k]), 0.7, (1, 0.2)) * env(0.7, 0.002, 0.2) * 0.08,
            ON_T0 + k * 0.17)
        fw = rnd.uniform(-1, 1, int(0.3 * SR)) * env(0.3, 0.05, 0.1)
        add(np.convolve(fw, np.ones(40) / 40, "same") * 0.25, ON_T0 + k * 0.17)
    for k in range(int((S7 - S5 - 1.5) * 1.6)):  # crickets
        t0 = S5 + 1.5 + k / 1.6
        c = np.sin(PI2 * 4600 * np.arange(int(0.12 * SR)) / SR) * (np.sin(PI2 * 30 * np.arange(int(0.12 * SR)) / SR) > 0)
        add(c * env(0.12, 0.005, 0.1) * 0.015, t0)
    for k, m in enumerate((67, 71, 74, 79)):  # end sting
        add(tone(nf(m), 2.0, (1, 0.3)) * env(2.0, 0.005, 0.8) * 0.06, S7 + 0.05 + k * 0.05)
    # voice: each line's chunk of the recording placed at its spot in the video
    for ln in LINES:
        if not ln.voiced:
            continue
        c0, c1 = max(0.0, ln.v0 - 0.06), min(len(VOICE) / SR, ln.vend + 0.12)
        seg = VOICE[int(c0 * SR):int(c1 * SR)].copy()
        f = int(0.01 * SR)
        seg[:f] *= np.linspace(0, 1, f)
        seg[-f:] *= np.linspace(1, 0, f)
        i = int((ln.start - (ln.v0 - c0)) * SR)
        voice[i:i + len(seg)] += seg[: max(0, min(len(seg), n - i))]
    # duck the music under the voice (fast attack, slow release)
    k = int(0.02 * SR)
    blocks = np.abs(voice[: n // k * k]).reshape(-1, k).max(1)
    tgt = np.clip(blocks / (blocks.max() + 1e-9) * 5, 0, 1)
    d = np.zeros_like(tgt)
    for i in range(len(tgt)):
        prev = d[i - 1] if i else 0.0
        d[i] = tgt[i] if tgt[i] > prev else prev * 0.93
    duck = np.repeat(d, k)
    duck = np.concatenate([duck, np.zeros(n - len(duck))])

    def norm(x, peak):
        m = np.abs(x).max()
        return x / m * peak if m > 0 else x

    mix = norm(mus, 0.34) * (1 - 0.6 * duck) + norm(sfx, 0.45) + norm(voice, 0.9)
    mix = np.tanh(mix * 1.2) / np.tanh(1.2)
    # fade out
    fo_ = int(1.0 * SR)
    e_i = int(total * SR)
    mix[e_i - fo_:e_i] *= np.linspace(1, 0, fo_)
    mix = mix[:e_i]
    mix /= max(1e-6, np.abs(mix).max()) / 0.92
    return mix


def write_wav(path, x):
    st = np.stack([x, x], 1)
    data = (np.clip(st, -1, 1) * 32767).astype("<i2").tobytes()
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)


def load_product():
    global PRODUCT_PNG
    tmp = tempfile.mktemp(suffix=".png")
    im = Image.open(os.path.join(HERE, "assets", "product_reference.jpg")).convert("RGB")
    im.crop((0, 30, 1170, 1200)).save(tmp)
    PRODUCT_PNG = cairo.ImageSurface.create_from_png(tmp)
    os.remove(tmp)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "omar_pelita_2d.mp4")
    load_product()
    nfr = int(END * FPS)
    wav = tempfile.mktemp(suffix=".wav")
    write_wav(wav, build_audio(END))
    proc = subprocess.Popen([
        "ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}",
        "-r", str(FPS), "-i", "-", "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19",
        "-preset", "medium", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out,
    ], stdin=subprocess.PIPE)
    for i in range(nfr):
        s = frame(i / FPS)
        proc.stdin.write(bytes(s.get_data()))
        if i % 150 == 0:
            print(f"{i}/{nfr}", flush=True)
    proc.stdin.close()
    proc.wait()
    os.remove(wav)
    print("wrote", out, f"({END:.1f}s)")


if __name__ == "__main__":
    main()
