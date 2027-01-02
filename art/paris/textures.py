"""Paints the zinc, limestone and ironwork shared by the whole Paris kit: one 4x4 sheet, building fronts and the roof."""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from paint import TILE, Surface, cracks, noise, save_sheets, step  # noqa: E402

NAMES = [
    'limestone', 'zinc', 'slate', 'concrete',
    'terracotta', 'brick', 'iron', 'awning',
    'wood', 'hazard', 'leaf', 'marble',
    'bread', 'copper', 'feather', 'lamp',
]


def soot(s, amount, seed=60):
    """Dark streaks that rain leaves below every ledge."""
    streaks = noise(s.n, s.n, 1.3, s.seed + seed, stretch=9)
    return s.paint(step(0.52, 0.95, streaks) * amount, (0.20, 0.18, 0.18), rough=0.95)


def blocks(s, w, h, depth=-2.5):
    """Cut stone: rows of long blocks, each a slightly different shade."""
    row = s.yy // h
    x = s.xx + (row % 2) * (w // 2)
    shade = np.random.default_rng(s.seed).uniform(0.90, 1.08, (s.n // h + 1, s.n // w + 2))[row, x // w % (s.n // w)]
    s.col *= shade[..., None]
    joint = (np.minimum(x % w, w - x % w) < 1.8) | (np.minimum(s.yy % h, h - s.yy % h) < 1.8)
    return s.line(joint.astype(float), depth, 0.28)


def patina(s, seed=40):
    """Zinc turns cloudy: pale bloom, darker drips and a few bright scratches."""
    s.paint(step(0.45, 0.9, noise(s.n, s.n, 1.7, s.seed + seed)) * 0.45, (0.60, 0.66, 0.72), rough=0.62)
    s.paint(step(0.55, 0.95, noise(s.n, s.n, 1.3, s.seed + seed + 1, stretch=7)) * 0.5, (0.20, 0.24, 0.30), rough=0.55)
    return s


def make_tiles():
    t = {}
    t['limestone'] = soot(blocks(Surface((0.82, 0.74, 0.60), 0.9, seed=201, mottle=0.08), 256, 128), 0.38)
    # Sheets of zinc joined by raised seams.
    s = patina(Surface((0.40, 0.46, 0.54), 0.48, 0.45, seed=202, mottle=0.09))
    seam = np.minimum(s.xx % 128, 128 - s.xx % 128) < 6
    s.h += seam * 9.0
    s.col *= np.where(seam, 1.25, 1.0)[..., None]
    t['zinc'] = s.line((s.yy % 512 < 4).astype(float), -4, 0.4)
    # Slates, overlapping like fish scales.
    s = Surface((0.25, 0.29, 0.37), 0.62, 0.05, seed=203, mottle=0.14)
    row = s.yy // 64
    x = s.xx + (row % 2) * 32
    v = (s.yy % 64) / 64
    s.col *= np.random.default_rng(6).uniform(0.68, 1.25, (8, 8))[row, x // 64 % 8][..., None]
    s.col *= (0.5 + 0.5 * step(0.0, 0.15, v))[..., None]
    s.h += 8 * v
    t['slate'] = s.line((np.minimum(x % 64, 64 - x % 64) < 2).astype(float), -5, 0.5)
    s = Surface((0.66, 0.62, 0.55), 0.93, seed=204, mottle=0.14)
    t['concrete'] = soot(s.line(cracks(TILE, 24), -2, 0.5), 0.4)
    t['terracotta'] = soot(Surface((0.70, 0.35, 0.21), 0.88, seed=205, mottle=0.16), 0.55)
    s = Surface((0.60, 0.33, 0.24), 0.95, seed=206, mottle=0.16)
    t['brick'] = soot(blocks(s, 64, 32, -3.5), 0.5)
    t['iron'] = Surface((0.085, 0.10, 0.115), 0.5, 0.45, seed=207, mottle=0.2).rust(0.1)
    s = Surface((0.90, 0.86, 0.76), 0.85, seed=208, mottle=0.06)
    s.paint(((s.xx % 128) < 64).astype(float), (0.62, 0.10, 0.12))
    s.h += 4 * np.sin(s.xx / 128 * 2 * np.pi)
    t['awning'] = s.grime(0.18)
    s = Surface((0.42, 0.25, 0.14), 0.7, seed=209, mottle=0.1)
    grain = noise(TILE, TILE, 1.1, 30, stretch=12)
    s.col *= (0.62 + 0.62 * grain)[..., None]
    s.h += grain * 3
    t['wood'] = s.line((s.xx % 128 < 4).astype(float), -6, 0.7)
    s = Surface((1.0, 0.72, 0.14), 0.5, seed=210, mottle=0.04)
    s.paint((((s.xx + s.yy) % 128) < 64).astype(float), (0.55, 0.07, 0.08))
    t['hazard'] = s.rust(0.1)
    s = Surface((0.17, 0.30, 0.13), 0.65, seed=211, mottle=0.3)
    flower = noise(TILE, TILE, 0.75, 31)
    s.paint(step(0.76, 0.80, flower), (0.86, 0.13, 0.20))  # geraniums
    s.h += noise(TILE, TILE, 1.0, 32) * 14
    t['leaf'] = s
    s = Surface((0.88, 0.87, 0.84), 0.25, seed=212, mottle=0.05)
    vein = np.abs(noise(TILE, TILE, 1.5, 33) - 0.5)
    t['marble'] = s.paint((1 - step(0.004, 0.03, vein)) * 0.5, (0.45, 0.46, 0.5))
    s = Surface((0.80, 0.47, 0.18), 0.6, seed=213, mottle=0.16)
    s.col *= (0.72 + 0.4 * step(0.2, 0.8, np.sin((s.xx + s.yy) / 64 * np.pi) * 0.5 + 0.5))[..., None]
    t['bread'] = s
    t['copper'] = soot(Surface((0.17, 0.33, 0.28), 0.55, 0.3, seed=214, mottle=0.2), 0.3)
    s = Surface((0.44, 0.47, 0.54), 0.8, seed=215, mottle=0.12)
    bars = ((s.yy % 256) > 150) & ((s.yy % 256) < 180)
    t['feather'] = s.paint(bars.astype(float), (0.13, 0.14, 0.18))
    t['lamp'] = Surface((1.0, 0.77, 0.42), 0.4, seed=216, mottle=0.02)
    return t


def make_roof(n=1024):
    """Ten metres square of zinc roof. The seams run the way you do, so speed reads well."""
    s = patina(Surface((0.36, 0.41, 0.49), 0.5, 0.4, n=n, seed=221, mottle=0.1))
    sheet = n // 16
    row = (s.yy + (s.xx // sheet % 2) * 256) // 512 % 2
    s.col *= np.random.default_rng(222).uniform(0.86, 1.12, (2, 16))[row, s.xx // sheet][..., None]
    seam = np.minimum(s.xx % sheet, sheet - s.xx % sheet) < 3.5
    s.h += seam * 7.0
    s.col *= np.where(seam, 1.22, 1.0)[..., None]
    lap = (s.yy + (s.xx // sheet % 2) * 256) % 512 < 4
    s.line(lap.astype(float), -5, 0.5).grime(0.3)
    for cx in (384, 640):  # the lines between the three lanes
        dash = (abs(s.xx - cx) < 9) & (s.yy % 256 > 50) & (s.yy % 256 < 190)
        s.paint(dash * step(0.2, 0.4, noise(n, n, 0.9, 226)) * 0.9, (0.95, 0.88, 0.70), rough=0.7, metal=0)
    return s


WALLS = ['window', 'balcony', 'shutters', 'stone', 'tall', 'round', 'brick', 'stairs']
FLOORS = 8


def make_facade(n=2048):
    """Eight wall pieces side by side, each 3.2 m wide and eight storeys tall, repeating upwards."""
    cell = n // 8
    s = Surface((1, 1, 1), 0.9, n=n, seed=231, mottle=0.08)
    glow = np.zeros((n, n, 3))
    col = s.xx // cell
    s.col *= np.array([(0.82, 0.74, 0.60), (0.86, 0.78, 0.64), (0.78, 0.71, 0.60), (0.80, 0.72, 0.58),
                       (0.87, 0.80, 0.68), (0.83, 0.75, 0.62), (0.58, 0.34, 0.25), (0.76, 0.69, 0.58)])[col]
    brick = (col == 6)
    jx, jy = np.where(brick, 32, 128), np.where(brick, 16, 64)
    x = s.xx + (s.yy // jy % 2) * (jx // 2)
    joint = (x % jx < 2) | (s.yy % jy < 2)
    s.line(joint.astype(float), -2.5, 0.25)
    soot(s, 0.5)
    rng = np.random.default_rng(233)
    warm = np.array([(1.0, 0.72, 0.38), (1.0, 0.82, 0.54), (1.0, 0.62, 0.32), (0.95, 0.90, 0.78)])

    def box(c, f, x0, y0, x1, y1):
        return (slice(int((f + y0) * cell), int((f + y1) * cell)), slice(int((c + x0) * cell), int((c + x1) * cell)))

    def fill(r, rgb, rough=0.85, metal=0.0, h=0.0, mask=None):
        m = np.ones(s.h[r].shape, bool) if mask is None else mask
        s.col[r] = np.where(m[..., None], np.asarray(rgb), s.col[r])
        s.rough[r] = np.where(m, rough, s.rough[r])
        s.metal[r] = np.where(m, metal, s.metal[r])
        s.h[r] = np.where(m, h, s.h[r])

    def opening(c, f, x0, y0, x1, y1, lit=0.5, leaves=None, curtains=True):
        """A French window: stone surround, white frame, glass and often somebody's curtains."""
        fill(box(c, f, x0 - 0.06, y0 - 0.05, x1 + 0.06, y1 + 0.02), (0.92, 0.86, 0.74), 0.85, 0, 5)
        fill(box(c, f, x0 - 0.09, y0 - 0.09, x1 + 0.09, y0 - 0.04), (0.95, 0.89, 0.78), 0.85, 0, 8)
        fill(box(c, f, x0, y0, x1, y1), (0.86, 0.85, 0.80), 0.6, 0, 1)
        panes, rows = 2, 3
        on, tone = rng.random() < lit, warm[rng.choice(4, p=[0.4, 0.3, 0.2, 0.1])] * rng.uniform(0.75, 1)
        for i in range(panes):
            for j in range(rows):
                w, h = (x1 - x0) / panes, (y1 - y0) / rows
                r = box(c, f, x0 + i * w + 0.018, y0 + j * h + 0.014, x0 + (i + 1) * w - 0.018, y0 + (j + 1) * h - 0.014)
                fill(r, (0.09, 0.11, 0.15), 0.12, 0.1, -5)
                if on:
                    hh, ww = s.h[r].shape
                    light = np.ones((hh, ww)) * (1 - 0.18 * j)
                    if curtains:
                        edge = np.linspace(0, 1, ww) if i == 0 else np.linspace(1, 0, ww)
                        light *= 0.55 + 0.45 * step(0.25, 0.5, edge)
                    glow[r] = light[..., None] * tone
        if leaves is not None:
            w = (x1 - x0) * 0.46
            for a in (x0 - w - 0.05, x1 + 0.05):
                b = box(c, f, a, y0, a + w, y1)
                slats = 0.6 + 0.4 * ((np.arange(s.h[b].shape[0]) % 9) / 9)[:, None]
                fill(b, leaves, 0.7, 0, 4)
                s.col[b] *= slats[..., None]

    def railing(c, f, x0, x1, y0=0.66, y1=0.93):
        """Painted ironwork; the near buildings add real balconies in front of some of it."""
        r = box(c, f, x0, y0, x1, y1)
        hh, ww = s.h[r].shape
        y, x = np.mgrid[0:hh, 0:ww]
        m = (x % 11 < 2) | (y < 4) | (y > hh - 4) | (abs(np.hypot(x % 44 - 22, y - hh / 2) - 14) < 1.6)
        fill(r, (0.07, 0.08, 0.10), 0.5, 0.4, 6, m)
        glow[r] *= np.where(m, 0.1, 1)[..., None]

    grey, green = (0.52, 0.57, 0.62), (0.24, 0.35, 0.33)
    for f in range(FLOORS):
        for c in range(8):  # the ledge between storeys
            if c not in (6,):
                fill(box(c, f, 0, 0.0, 1, 0.035), (0.90, 0.83, 0.70), 0.85, 0, 7)
                s.col[box(c, f, 0, 0.035, 1, 0.065)] *= 0.62
        opening(0, f, 0.33, 0.24, 0.67, 0.82)
        railing(0, f, 0.29, 0.71, 0.64, 0.84)
        opening(1, f, 0.30, 0.16, 0.70, 0.95, lit=0.6)
        railing(1, f, 0.0, 1.0)
        opening(2, f, 0.34, 0.24, 0.66, 0.80, lit=0.45, leaves=green if f % 2 else grey)
        if f % 3 == 1:
            opening(3, f, 0.40, 0.34, 0.60, 0.66, lit=0.35, curtains=False)
        opening(4, f, 0.12, 0.18, 0.40, 0.90, lit=0.55)
        opening(4, f, 0.60, 0.18, 0.88, 0.90, lit=0.55)
        railing(4, f, 0.08, 0.92, 0.68, 0.92)
        # A carved round window.
        r = box(5, f, 0.22, 0.20, 0.78, 0.76)
        hh, ww = s.h[r].shape
        y, x = np.mgrid[0:hh, 0:ww]
        d = np.hypot(x / ww - 0.5, y / hh - 0.5)
        fill(r, (0.93, 0.87, 0.75), 0.85, 0, 7, d < 0.5)
        fill(r, (0.09, 0.11, 0.15), 0.12, 0.1, -5, d < 0.34)
        bars = (abs(x / ww - 0.5) < 0.02) | (abs(y / hh - 0.5) < 0.02)
        fill(r, (0.86, 0.85, 0.80), 0.6, 0, 1, (d < 0.34) & bars)
        if rng.random() < 0.55:
            glow[r] = ((d < 0.34) & ~bars)[..., None] * warm[rng.integers(3)]
        if f % 2:
            opening(6, f, 0.36, 0.30, 0.64, 0.72, lit=0.4, curtains=False)
        opening(7, f, 0.38, 0.06, 0.62, 0.94, lit=0.85, curtains=False)
    return s, glow


if __name__ == '__main__':
    target = os.path.join(HERE, '../../public/worlds/paris')
    os.makedirs(target, exist_ok=True)
    save_sheets(target, NAMES, make_tiles(), *make_facade(), make_roof())
