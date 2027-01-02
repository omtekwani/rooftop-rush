"""Paints the sun-baked surfaces shared by the whole Mumbai kit: one 4x4 sheet, building fronts and the terrace."""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from paint import TILE, Surface, cracks, noise, save_sheets, step  # noqa: E402

NAMES = [
    'plaster', 'teal', 'brick', 'concrete',
    'clay_tile', 'tarp', 'tin', 'white_paint',
    'sintex', 'wood', 'hazard', 'dark_metal',
    'shutter', 'leaf', 'saree', 'lamp',
]


def peel(s, amount, under=(0.62, 0.50, 0.40), seed=60):
    """Paint flaking off plaster, with the damp streaks the monsoon leaves."""
    flakes = noise(s.n, s.n, 1.25, s.seed + seed)
    s.paint(step(1 - amount, 1.01 - amount, flakes) * 0.85, under, rough=0.95, height=-1.5)
    damp = noise(s.n, s.n, 1.35, s.seed + seed + 1, stretch=8)
    return s.paint(step(0.55, 0.95, damp) * 0.45, (0.16, 0.13, 0.11), rough=0.95)


def bricks(s, mask=None, w=64, h=32):
    row = s.yy // h
    x = s.xx + (row % 2) * (w // 2)
    shade = np.random.default_rng(s.seed).uniform(0.72, 1.15, (s.n // h, s.n // w + 1))[row, (x // w) % (s.n // w)]
    joint = (np.minimum(x % w, w - x % w) < 2.2) | (np.minimum(s.yy % h, h - s.yy % h) < 2.2)
    col = np.array([0.56, 0.28, 0.19]) * shade[..., None]
    col = np.where(joint[..., None], (0.50, 0.43, 0.36), col)
    mask = np.ones_like(shade) if mask is None else mask
    s.col = s.col * (1 - mask[..., None]) + col * mask[..., None]
    s.h += np.where(joint, -3.5, 0) * mask
    return s


def make_tiles():
    t = {}
    t['plaster'] = peel(Surface((0.80, 0.58, 0.34), 0.92, seed=101, mottle=0.12), 0.22)
    t['teal'] = peel(Surface((0.20, 0.47, 0.47), 0.8, seed=102, mottle=0.12), 0.26, (0.62, 0.56, 0.44))
    t['brick'] = bricks(Surface((1, 1, 1), 0.95, seed=103, mottle=0.14)).grime(0.4)
    s = Surface((0.56, 0.50, 0.44), 0.93, seed=104, mottle=0.16)
    t['concrete'] = s.line(cracks(TILE, 14), -2, 0.55).grime(0.5)
    # Mangalore roof tiles: overlapping rows, each tile a shallow curve.
    s = Surface((0.66, 0.31, 0.18), 0.88, seed=105, mottle=0.14)
    u, v = (s.xx % 64) / 64, (s.yy % 64) / 64
    per = np.random.default_rng(5).uniform(0.66, 1.18, (8, 8))
    s.col *= per[s.yy // 64, s.xx // 64][..., None]
    s.h += 7 * np.sin(u * np.pi) + 8 * v
    s.col *= (0.45 + 0.55 * step(0.0, 0.22, v))[..., None] * (0.72 + 0.28 * np.sin(u * np.pi))[..., None]
    t['clay_tile'] = s.grime(0.45)
    # Blue tarpaulin: wrinkles, a woven look and faded patches.
    s = Surface((0.07, 0.27, 0.62), 0.42, seed=106, mottle=0.18)
    wrinkle = noise(TILE, TILE, 1.7, 16)
    s.h += 34 * np.abs(wrinkle - 0.5)
    s.col *= (0.82 + 0.5 * np.abs(wrinkle - 0.5))[..., None]
    s.paint(((s.xx % 8 < 1) | (s.yy % 8 < 1)) * 0.16, (0.55, 0.70, 0.92))
    t['tarp'] = s.grime(0.45)
    # Corrugated tin.
    s = Surface((0.52, 0.53, 0.53), 0.5, 0.6, seed=107, mottle=0.12)
    wave = np.sin(s.xx / 32 * 2 * np.pi)
    s.h += 7 * wave
    s.col *= (0.84 + 0.16 * wave)[..., None]
    t['tin'] = s.grime(0.35).rust(0.42)
    t['white_paint'] = Surface((0.82, 0.78, 0.69), 0.6, 0.05, seed=108, mottle=0.06).grime(0.45).rust(0.16)
    # Black plastic water tank with moulded ribs and a dusty bloom.
    s = Surface((0.085, 0.085, 0.10), 0.48, seed=109, mottle=0.16)
    rib = np.minimum(s.yy % 128, 128 - s.yy % 128) < 11
    s.h += rib * 9.0
    s.paint(step(0.45, 0.9, noise(TILE, TILE, 1.5, 19, stretch=4)) * 0.38, (0.42, 0.34, 0.27), rough=0.85)
    t['sintex'] = s
    s = Surface((0.40, 0.25, 0.15), 0.8, seed=110, mottle=0.1)
    grain = noise(TILE, TILE, 1.1, 20, stretch=12)
    s.col *= (0.62 + 0.62 * grain)[..., None]
    s.h += grain * 3
    t['wood'] = s.line((s.xx % 128 < 4).astype(float), -6, 0.7).grime(0.25)
    s = Surface((1.0, 0.66, 0.08), 0.5, seed=111, mottle=0.04)
    s.paint((((s.xx + s.yy) % 128) < 64).astype(float), (0.55, 0.06, 0.05))
    t['hazard'] = s.rust(0.14)
    t['dark_metal'] = Surface((0.15, 0.13, 0.13), 0.6, 0.4, seed=112, mottle=0.2).rust(0.34)
    # Slatted wooden shutters, teal paint worn through.
    s = Surface((0.14, 0.38, 0.38), 0.7, seed=113, mottle=0.08)
    slat = (s.yy % 32) / 32
    s.col *= (0.4 + 0.7 * slat)[..., None]
    s.h += slat * 8
    edge = (np.minimum(s.xx % 256, 256 - s.xx % 256) < 20) | (np.minimum(s.yy, 511 - s.yy) < 22)
    s.paint(edge.astype(float), (0.16, 0.42, 0.42), height=5)
    t['shutter'] = peel(s, 0.2, (0.45, 0.32, 0.20))
    s = Surface((0.16, 0.30, 0.11), 0.6, seed=114, mottle=0.2)
    blade = (s.xx * 1.0 + s.yy * 0.5) % 42
    s.h += blade * 0.2
    s.col *= (0.55 + 0.7 * blade / 42)[..., None]
    t['leaf'] = s
    # Four cloths side by side, each with a printed border and a woven pattern.
    s = Surface((1, 1, 1), 0.88, seed=115, mottle=0.07)
    c = s.xx // 128
    base = np.array([(0.90, 0.36, 0.10), (0.74, 0.09, 0.30), (0.93, 0.70, 0.16), (0.90, 0.86, 0.76)])[c]
    trim = np.array([(0.96, 0.80, 0.34), (0.95, 0.74, 0.30), (0.10, 0.45, 0.42), (0.10, 0.36, 0.55)])[c]
    s.col *= base
    fold = np.sin(s.xx / 128 * 2 * np.pi * 3)
    s.h += fold * 5
    dots = ((s.xx % 32 - 16) ** 2 + (s.yy % 32 - 16) ** 2 < 18) & (c < 3)
    stripes = (s.xx % 32 < 6) & (c == 3)
    border = (s.yy > 430) & (s.yy < 490) | (s.yy > 400) & (s.yy < 410)
    m = (dots | stripes | border)[..., None]
    s.col = np.where(m, trim * s.col.mean(-1, keepdims=True) * 1.5, s.col) * (0.84 + 0.16 * fold)[..., None]
    t['saree'] = s
    t['lamp'] = Surface((1.0, 0.80, 0.46), 0.4, seed=116, mottle=0.02)
    return t


def make_roof(n=1024):
    """Ten metres square of terrace: broken-tile mosaic under worn lime wash. Returns the surface and where water pools."""
    s = Surface((0.60, 0.44, 0.33), 0.92, n=n, seed=121, mottle=0.16)
    # Crazy-paved mosaic shows through where the lime wash has worn away.
    rng = np.random.default_rng(122)
    pts = (rng.random((26, 26, 2)) * 0.8 + 0.1 + np.stack(np.meshgrid(np.arange(26), np.arange(26), indexing='ij'), -1)) / 26 * n
    tint = rng.uniform(0.78, 1.12, (26, 26))
    gy, gx = (s.yy * 26 // n), (s.xx * 26 // n)
    near, second, shade = np.full((n, n), 1e9), np.full((n, n), 1e9), np.ones((n, n))
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            iy, ix = gy + dy, gx + dx
            p = pts[iy % 26, ix % 26]
            d = np.hypot(p[..., 0] + (iy - iy % 26) / 26 * n - s.yy, p[..., 1] + (ix - ix % 26) / 26 * n - s.xx)
            closer = d < near
            second = np.where(closer, near, np.minimum(second, d))
            shade = np.where(closer, tint[iy % 26, ix % 26], shade)
            near = np.where(closer, d, near)
    worn = step(0.42, 0.60, noise(n, n, 1.7, 123))
    joint = (1 - step(1.0, 3.2, second - near)) * worn
    s.col *= (1 + (shade - 1) * worn)[..., None]
    s.line(joint, -3, 0.38)
    s.line(s.grid(512, 512, 6), -5, 0.5).line(cracks(n, 124), -3, 0.5).grime(0.5)
    s.paint(step(0.70, 0.72, noise(n, n, 2.0, 127)) * 0.6, (0.42, 0.36, 0.32), rough=0.85)
    for cx in (384, 640):  # the lines between the three lanes
        dash = (abs(s.xx - cx) < 9) & (s.yy % 256 > 50) & (s.yy % 256 < 190)
        s.paint(dash * step(0.25, 0.45, noise(n, n, 0.9, 126)) * 0.9, (0.96, 0.90, 0.76), rough=0.7, height=0.6)
    # 1 = the lowest spots, which fill first when it rains.
    return s, step(0.25, 0.95, noise(n, n, 1.8, 125))


WALLS = ['gallery', 'arches', 'grille', 'brick', 'jali', 'deco', 'stairs', 'shutters']
FLOORS = 8


def make_facade(n=2048):
    """Eight wall pieces side by side, each 3.2 m wide and eight storeys tall, repeating upwards."""
    cell = n // 8
    s = Surface((1, 1, 1), 0.92, n=n, seed=131, mottle=0.13)
    glow = np.zeros((n, n, 3))
    col = s.xx // cell
    base = np.array([(0.79, 0.57, 0.33), (0.74, 0.40, 0.31), (0.84, 0.69, 0.48), (0.6, 0.4, 0.3),
                     (0.72, 0.62, 0.50), (0.88, 0.80, 0.63), (0.66, 0.52, 0.40), (0.33, 0.54, 0.52)])
    s.col *= base[col]
    bricks(s, (col == 3).astype(float))
    flakes = noise(n, n, 1.25, 132)
    bare = step(0.80, 0.805, flakes) * (col != 3)
    bricks(s, bare)
    s.grime(0.5)
    rng = np.random.default_rng(133)
    warm = np.array([(1.0, 0.70, 0.36), (1.0, 0.80, 0.52), (1.0, 0.60, 0.30), (0.62, 0.95, 0.82), (0.90, 0.95, 0.92)])

    def box(c, f, x0, y0, x1, y1):
        return (slice(int((f + y0) * cell), int((f + y1) * cell)), slice(int((c + x0) * cell), int((c + x1) * cell)))

    def fill(r, rgb, rough=0.85, metal=0.0, h=0.0, mask=None):
        m = np.ones(s.h[r].shape, bool) if mask is None else mask
        s.col[r] = np.where(m[..., None], np.asarray(rgb) * (0.94 + 0.12 * (s.h[r][..., None] * 0.2 + 0.5).clip(0, 1)), s.col[r])
        s.rough[r] = np.where(m, rough, s.rough[r])
        s.metal[r] = np.where(m, metal, s.metal[r])
        s.h[r] = np.where(m, h, s.h[r])

    def arch(r):
        """A pointed-arch outline inside a pixel window."""
        hh, ww = s.h[r].shape
        y, x = np.mgrid[0:hh, 0:ww]
        u, v = abs(x / (ww - 1) * 2 - 1), y / (hh - 1)
        return v > 0.34 * u ** 1.7

    def opening(c, f, x0, y0, x1, y1, lit=0.4, trim=(0.90, 0.82, 0.66), arched=False, bars=0, leaves=None):
        r = box(c, f, x0 - 0.03, y0 - 0.03, x1 + 0.03, y1 + 0.02)
        fill(r, trim, 0.85, 0, 4, arch(r) if arched else None)
        r = box(c, f, x0, y0, x1, y1)
        m = arch(r) if arched else np.ones(s.h[r].shape, bool)
        hh, ww = m.shape
        fill(r, (0.07, 0.06, 0.07), 0.6, 0, -8, m)
        if rng.random() < lit:
            v = np.linspace(0, 1, hh)[:, None]
            light = (1 - 0.5 * v) * (0.75 + 0.25 * rng.random()) * np.ones((hh, ww))
            if rng.random() < 0.6:  # someone's curtain or a cupboard
                fx, fw = int(rng.uniform(0, 0.6) * ww), int(rng.uniform(0.2, 0.45) * ww)
                light[int(hh * rng.uniform(0.3, 0.7)):, fx:fx + fw] *= 0.35
            glow[r] = light[..., None] * warm[rng.choice(5, p=[0.35, 0.25, 0.2, 0.1, 0.1])] * m[..., None]
        for k in range(bars):
            x = x0 + (x1 - x0) * (k + 0.5) / bars
            b = box(c, f, x - 0.008, y0 + 0.02, x + 0.008, y1)
            fill(b, (0.14, 0.12, 0.12), 0.6, 0.3, 2)
            glow[b] *= 0.1
        if leaves is not None:  # open shutters on both sides
            w = (x1 - x0) * 0.42
            for a in (x0 - w - 0.02, x1 + 0.02):
                b = box(c, f, a, y0, a + w, y1)
                slats = 0.55 + 0.45 * ((np.arange(s.h[b].shape[0]) % 10) / 10)[:, None]
                fill(b, leaves, 0.75, 0, 3)
                s.col[b] *= slats[..., None]

    wood, green, teal = (0.36, 0.22, 0.13), (0.17, 0.36, 0.25), (0.13, 0.36, 0.37)
    for f in range(FLOORS):
        # The chawl's long gallery: a row of doors behind it, shaded by the floor above.
        shade = box(0, f, 0, 0, 1, 1)
        s.col[shade] *= 0.62
        opening(0, f, 0.10, 0.22, 0.36, 0.98, lit=0.5, trim=teal)
        opening(0, f, 0.56, 0.30, 0.84, 0.66, lit=0.55, trim=teal, bars=5)
        opening(1, f, 0.30, 0.20, 0.70, 0.84, lit=0.45, arched=True, leaves=None)
        fill(box(1, f, 0.18, 0.86, 0.82, 0.90), (0.88, 0.74, 0.58), 0.85, 0, 5)
        opening(2, f, 0.20, 0.26, 0.80, 0.72, lit=0.45, trim=(0.55, 0.32, 0.20), bars=9)
        if f % 2:
            opening(3, f, 0.34, 0.28, 0.66, 0.70, lit=0.35, trim=(0.55, 0.50, 0.44), bars=4)
        # Concrete lattice, lit from the landing behind it.
        r = box(4, f, 0.18, 0.10, 0.82, 0.90)
        fill(r, (0.76, 0.68, 0.56), 0.9, 0, 2)
        hh, ww = s.h[r].shape
        y, x = np.mgrid[0:hh, 0:ww]
        hole = (abs(x % 27 - 13) + abs(y % 27 - 13)) < 9
        fill(r, (0.09, 0.07, 0.07), 0.9, 0, -8, hole)
        if rng.random() < 0.6:
            glow[r] = hole[..., None] * np.array([1.0, 0.66, 0.34]) * 0.8
        # Marine Drive's curved deco bands.
        for y0 in (0.04, 0.10, 0.90):
            fill(box(5, f, 0, y0, 1, y0 + 0.03), (0.30, 0.56, 0.54), 0.8, 0, 6)
        opening(5, f, 0.10, 0.28, 0.90, 0.70, lit=0.5, trim=(0.95, 0.89, 0.74), bars=3)
        opening(6, f, 0.32, 0.08, 0.68, 0.92, lit=0.8, trim=(0.50, 0.40, 0.32), bars=2)
        opening(7, f, 0.33, 0.24, 0.67, 0.78, lit=0.42, leaves=green if f % 2 else wood)
    streak = noise(n, n, 1.3, 141, stretch=9)
    s.paint(step(0.58, 0.95, streak) * (s.h > -5) * 0.5, (0.15, 0.11, 0.09), rough=0.95)
    return s, glow


if __name__ == '__main__':
    target = os.path.join(HERE, '../../public/worlds/mumbai')
    os.makedirs(target, exist_ok=True)
    roof, pools = make_roof()
    save_sheets(target, NAMES, make_tiles(), *make_facade(), roof, pools)
