"""Models the Mumbai kit in Blender, bakes its contact shading and exports it for the game.

Run `python textures.py` first, then `python build.py` with Blender's Python (pip install bpy).
Shapes are described in game space: x right, y up, z towards the camera, in metres.
"""
import math
import os
import sys

import bpy  # first: it makes mathutils available
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..')]
from kit import STOREY, Model, export, material  # noqa: E402
from textures import FLOORS, NAMES, WALLS  # noqa: E402

OUT = os.path.normpath(os.path.join(HERE, '../../public/worlds/mumbai'))


def saree(k):
    """One of the four cloths on the saree tile."""
    return ((k + 0.03) / 4, 0, (k + 0.97) / 4, 1)


# ------------------------------------------------------------------ obstacles (sizes match the hit boxes)
def cart(m):
    """A thela: the wooden handcart street food is sold from."""
    m.box((0, 0.58, 0), (1.66, 0.10, 0.96), 'wood', bevel=0.01)
    m.box((0, 0.70, 0.46), (1.66, 0.16, 0.05), 'hazard', scale=1.7)
    m.box((0, 0.70, -0.46), (1.66, 0.16, 0.05), 'teal', skip='-z')
    for x in (-0.81, 0.81):
        m.box((x, 0.70, 0), (0.05, 0.16, 0.9), 'teal')
    for x in (-0.56, 0.56):
        for z in (-0.5, 0.5):
            m.tube((x, 0.30, z - 0.03), (x, 0.30, z + 0.03), 0.30, 'dark_metal', 11, caps='ab')
            m.tube((x, 0.30, z), (x, 0.30, z + 0.04), 0.21, 'wood', 7, caps='b', tint=0.8)
        m.box((x, 0.42, 0), (0.07, 0.26, 0.96), 'wood')
    m.tube((-0.45, 0.63, 0), (-0.45, 0.86, 0), 0.24, 'dark_metal', 12)
    m.tube((-0.45, 0.86, 0), (-0.45, 0.93, 0), 0.24, 'tin', 12, r2=0.34, caps='b')
    for x, z, k in ((0.15, 0.12, 0), (0.48, -0.1, 2), (0.15, -0.24, 2)):
        m.box((x, 0.76, z), (0.30, 0.24, 0.28), 'tin', bevel=0.02)
        m.tube((x, 0.88, z), (x, 0.97, z), 0.14, 'lamp' if k else 'hazard', 8, r2=0.05, caps='b', tint=0.8)
    m.box((0.62, 0.78, 0.25), (0.24, 0.28, 0.24), 'saree')


def crates(m):
    """Mango crates stacked for the morning market."""
    for x, y, z, w in ((-0.42, 0.24, 0, 0.80), (0.42, 0.24, 0.03, 0.80), (-0.22, 0.68, 0, 0.80), (0.52, 0.66, 0, 0.58)):
        for k in (-1, 0, 1):
            m.box((x, y + k * 0.145, z), (w, 0.11, 0.84), 'wood', tint=0.9 + 0.1 * k)
        m.box((x, y, z), (w - 0.06, 0.38, 0.78), 'wood', tint=0.4)
        for dx in (-w / 2 + 0.05, w / 2 - 0.05):
            m.box((x + dx, y, z), (0.07, 0.42, 0.88), 'wood', skip='-z')
    for x, z in ((-0.45, 0.2), (-0.2, 0.15), (0.03, 0.2), (0.4, 0.15), (0.62, 0.2), (-0.35, -0.15), (-0.05, -0.1), (0.52, -0.15)):
        m.tube((x, 0.86, z), (x, 0.99, z), 0.13, 'plaster', 7, r2=0.05, caps='b', tint=1.25)
    m.box((0, 0.90, 0.44), (1.70, 0.10, 0.05), 'hazard', scale=1.7)


def drum(m, seg=18, r=0.94, tall=1.9, ribs=3):
    """The black water tank on every Mumbai terrace."""
    m.tube((0, 0, 0), (0, tall, 0), r, 'sintex', seg)
    for k in range(ribs):
        y = 0.25 + k * (tall - 0.5) / 2
        m.tube((0, y - 0.05, 0), (0, y + 0.05, 0), r + 0.03, 'sintex', seg, caps='ab', tint=1.3)
    m.tube((0, tall, 0), (0, tall + 0.32, 0), r, 'sintex', seg, r2=0.34)
    m.tube((0, tall + 0.32, 0), (0, tall + 0.44, 0), 0.34, 'sintex', max(6, seg // 2), caps='b', tint=1.4)


def tank_drum(m):
    m.box((0, 0.55, 0), (1.86, 1.1, 1.86), 'brick', skip='-y')
    m.box((0, 1.10, 0), (1.96, 0.1, 1.96), 'concrete')
    m.place = Matrix.Translation((0, 1.14, 0))
    drum(m)
    m.tube((0, 1.02, 0), (0, 1.30, 0), 0.975, 'white_paint', 18)
    m.place = Matrix()
    m.box((0, 0.88, 0.96), (1.92, 0.22, 0.04), 'hazard', scale=1.9)
    m.tube((0.62, 0, 0.98), (0.62, 1.5, 0.98), 0.05, 'tin', 8)


def tank_brick(m):
    """A plastered cistern under a tied-down tarpaulin."""
    m.box((0, 1.5, 0), (1.86, 3.0, 1.86), 'teal', skip='-y', scale=3)
    m.box((0, 0.3, 0), (1.94, 0.6, 1.94), 'brick', skip='-y')
    for s in (-1, 1):
        m.box((s * 0.5, 3.20, 0), (1.12, 0.06, 2.06), 'tarp', rot=(0, 0, -s * 0.40))
    for x, z in ((-0.98, 0), (0.98, 0)):
        m.box((x, 2.78, z), (0.04, 0.44, 2.06), 'tarp')
    for z in (-0.95, 0.95):
        m.box((0, 2.98, z), (1.9, 0.12, 0.05), 'wood')
    m.box((0, 0.82, 0.95), (1.90, 0.24, 0.04), 'hazard', scale=1.9)
    m.box((0.35, 1.65, 0.94), (0.62, 0.84, 0.05), 'shutter', faces={'+z': 'shutter'}, skip='-z')
    m.tube((-0.66, 0, 0.98), (-0.66, 2.8, 0.98), 0.05, 'tin', 8)


def pole(m, x, h=2.7):
    m.tube((x, 0, 0), (x, h, 0), 0.06, 'wood', 7, caps='b')
    m.tube((x, 0, 0), (x, 0.22, 0), 0.22, 'concrete', 8, r2=0.18, caps='b')


def line_posts(m):
    """Holds a clothesline over one lane."""
    for x in (-1.15, 1.15):
        pole(m, x)
    m.box((0, 2.56, 0), (2.4, 0.03, 0.03), 'white_paint')


def line_wide(m):
    """Holds a clothesline that runs the whole width of the roof, so the washing can be blown along it."""
    for x in (-3.98, 3.98):
        pole(m, x, 2.9)
        m.box((x, 2.45, -0.25), (0.05, 1.0, 0.05), 'wood', rot=(-0.5, 0, 0))
    for y in (2.56, 2.64):
        m.box((0, y, 0), (8.0, 0.025, 0.025), 'white_paint')


def clothes(m):
    """Washing that fills one lane from 1.25 m up. Its bright hem marks how low to slide."""
    x = -1.13
    for w, drop, k in ((0.62, 1.30, 0), (0.40, 1.02, 3), (0.66, 1.30, 1), (0.52, 1.24, 2)):
        m.sheet([(x, 2.56, 0.02), (x + w, 2.56, 0.02), (x + w, 2.56 - drop, 0.02), (x, 2.56 - drop, 0.02)], 'saree', saree(k), rows=4)
        for px in (x + 0.06, x + w - 0.06):
            m.box((px, 2.57, 0.03), (0.03, 0.10, 0.03), 'wood')
        x += w + 0.02
    m.tube((-1.12, 2.56, 0), (1.12, 2.56, 0), 0.025, 'hazard', 5)


# ------------------------------------------------------------------ terrace dressing
def parapet(m):
    m.box((0, 0.19, 0), (0.26, 0.50, 5), 'plaster', skip='-y', scale=3)
    m.box((0, 0.47, 0), (0.40, 0.08, 5), 'clay_tile', skip='+z -z', scale=2.4)


def railing(m):
    """A row of plaster balusters with a wide cap."""
    for k in range(8):
        z = -2.1875 + k * 0.625
        m.tube((0, 0, z), (0, 0.44, z), 0.10, 'plaster', 4, r2=0.06)
    m.box((0, 0.49, 0), (0.28, 0.10, 5), 'plaster', skip='+z -z', scale=3)


def pots(m):
    for x, z, r, h in ((0, -0.35, 0.20, 0.55), (0.04, 0.12, 0.16, 0.42), (-0.05, 0.52, 0.18, 0.62)):
        m.tube((x, 0, z), (x, r * 1.5, z), r * 0.72, 'clay_tile', 8, r2=r)
        m.tube((x, r * 1.35, z), (x, r * 1.6, z), r * 1.12, 'clay_tile', 8, caps='b')
        for k in range(4):
            a = k * 1.571 + z
            tip = (x + math.sin(a) * r * 1.3, r * 1.5 + h * (0.8 + 0.2 * (k % 2)), z + math.cos(a) * r * 1.3)
            m.tube((x, r * 1.4, z), tip, 0.03, 'leaf', 3, r2=0.09)


def pipes(m):
    for x, y, r, tile in ((-0.10, 0.15, 0.06, 'tin'), (0.06, 0.13, 0.045, 'white_paint'), (0.19, 0.13, 0.04, 'tarp')):
        m.tube((x, y, -2.5), (x, y, 2.5), r, tile, 7)
    for z in (-1.6, 0, 1.6):
        m.box((0.05, 0.05, z), (0.44, 0.1, 0.12), 'brick', skip='-y')


def baskets(m):
    for x, y, z, r in ((0, 0, 0, 0.30), (0.05, 0.24, 0.02, 0.26), (0.02, 0, 0.58, 0.26)):
        m.tube((x, y, z), (x, y + 0.24, z), r * 0.8, 'wood', 10, r2=r, tint=1.25)
        m.tube((x, y + 0.20, z), (x, y + 0.34, z), r * 0.9, 'hazard' if y else 'leaf', 8, r2=0.06)


def dish(m, simple=False):
    m.tube((0, 0, 0), (0, 1.25, 0), 0.04, 'dark_metal', 3 if simple else 6)
    m.tube((0, 1.25, 0.02), (0, 1.38, 0.20), 0.07, 'white_paint', 8 if simple else 14, r2=0.56)
    if not simple:
        m.tube((0, 1.39, 0.20), (0, 1.27, 0.03), 0.56, 'white_paint', 14, r2=0.07, tint=0.85)
        m.box((0, 1.42, 0.42), (0.03, 0.03, 0.55), 'dark_metal', rot=(0.5, 0, 0))
        m.box((0, 0.05, 0), (0.4, 0.1, 0.4), 'brick', skip='-y')


def bunting(m):
    """Festival flags and bulbs strung right across the terrace."""
    n = 16
    for k in range(n):
        a, b = -5.3 + 10.6 * k / n, -5.3 + 10.6 * (k + 1) / n
        ya, yb = (4.0 + 0.55 * (x / 5.3) ** 2 for x in (a, b))
        m.box(((a + b) / 2, (ya + yb) / 2, 0), (math.hypot(b - a, yb - ya), 0.025, 0.025), 'dark_metal', rot=(0, 0, math.atan2(yb - ya, b - a)), skip='+x -x')
        x, y = (a + b) / 2, (ya + yb) / 2
        m.sheet([(x - 0.17, y, 0), (x + 0.17, y, 0), (x + 0.02, y - 0.42, 0), (x - 0.02, y - 0.42, 0)], 'saree', saree((0, 2, 1)[k % 3]), rows=2)
        if k % 2:
            m.tube((a, ya - 0.14, 0), (a, ya, 0), 0.06, 'lamp', 4, r2=0.02)
    for x in (-5.3, 5.3):
        m.tube((x, 0, 0), (x, 4.6, 0), 0.06, 'wood', 6)


def palm(m):
    """A coconut palm rising from the street beside the building."""
    top = None
    for k in range(7):
        a, b = k / 7, (k + 1) / 7
        p, q = ((1.5 * t * t, -14 + 19.5 * t, 0) for t in (a, b))
        m.tube(p, q, 0.28 - 0.14 * a, 'wood', 7, r2=0.28 - 0.14 * b, tint=0.5 + 0.5 * b)
        top = q
    for k in range(11):
        turn = k / 11 * math.tau + (k % 2) * 0.2
        rise = (0.9, 0.35, 0.65)[k % 3]
        pts = []
        for t in (0, 0.33, 0.66, 1):
            reach = 3.1 * t
            pts.append((reach, rise * 2.2 * t - 3.3 * t * t))
        for (r0, y0), (r1, y1), w0, w1 in zip(pts, pts[1:], (0.12, 0.50, 0.42), (0.50, 0.42, 0.04)):
            d, s = (math.cos(turn), math.sin(turn)), (-math.sin(turn), math.cos(turn))

            def at(r, y, w, side):
                return (top[0] + d[0] * r + s[0] * w * side, top[1] + y - abs(side) * w * 0.35, d[1] * r + s[1] * w * side)
            for side in (-1, 1):  # two halves folded along the spine
                m.sheet([at(r0, y0, 0, 0), at(r1, y1, 0, 0), at(r1, y1, w1, side), at(r0, y0, w0, side)], 'leaf', cloth=False, tint=1.1 if side > 0 else 0.85)
    for a in (0.4, 2.4, 4.4):
        m.tube((top[0] + 0.2 * math.cos(a), top[1] - 0.4, 0.2 * math.sin(a)), (top[0] + 0.2 * math.cos(a), top[1] - 0.05, 0.2 * math.sin(a)), 0.15, 'clay_tile', 6, r2=0.08, caps='a')


def shaft(m, w, d, top, tile):
    """The wall below a neighbouring terrace, dropping out of sight."""
    for k, t in enumerate((1.0, 0.85, 0.65, 0.45)):
        m.box((0, top - 2 - k * 4, 0), (w, 4, d), tile, skip='-y -z', tint=t, scale=4)


def door(m, x, z, h=1.9):
    m.box((x, h / 2, z), (0.9, h, 0.07), 'wood', faces={'+z': 'shutter'}, skip='-z -y')


def annex_shed(m):
    """A tin room with a tarpaulin stretched over it."""
    shaft(m, 2.6, 4.2, 0, 'brick')
    m.box((0, 1.1, 0), (2.4, 2.2, 3.6), 'tin', skip='-y', scale=2.4)
    door(m, -0.45, 1.83)
    m.box((0.62, 1.35, 1.82), (0.7, 0.6, 0.05), 'dark_metal', faces={'+z': 'lamp'}, skip='-z', tint=0.9)
    for s in (-1, 1):
        m.box((s * 0.74, 2.44, 0.1), (1.62, 0.05, 4.3), 'tarp', rot=(0, 0, -s * 0.24))
    for x, z in ((-0.9, 1.4), (0.8, 0.6), (-0.4, -0.9), (0.7, -1.2)):
        m.box((x, 2.62 - abs(x) * 0.24, z), (0.34, 0.14, 0.22), 'brick', rot=(0, x * 2, 0))


def tiled_roof(m, w, d, y):
    for s in (-1, 1):
        m.box((s * w * 0.27, y + 0.36, 0), (w * 0.62, 0.09, d), 'clay_tile', rot=(0, 0, -s * 0.50), scale=2.2)
    m.tube((0, y + 0.72, -d / 2), (0, y + 0.72, d / 2), 0.10, 'clay_tile', 6, caps='ab')


def annex_house(m):
    """A rooftop room with a clay-tile roof."""
    shaft(m, 2.6, 4.2, 0, 'plaster')
    m.box((0, 1.15, 0), (2.4, 2.3, 3.6), 'plaster', skip='-y', scale=3)
    tiled_roof(m, 3.0, 4.4, 2.15)
    door(m, -0.5, 1.83)
    m.box((0.6, 1.35, 1.82), (0.72, 0.8, 0.06), 'wood', faces={'+z': 'shutter'}, skip='-z')
    m.box((-0.5, 2.06, 1.88), (0.34, 0.10, 0.14), 'dark_metal', faces={'+z': 'lamp', '-y': 'lamp'}, skip='-z')
    for s, skip in ((-1, '+x'), (1, '-x')):
        m.box((s * 1.22, 1.35, 0), (0.06, 0.9, 1.0), 'wood', faces={'-x' if s < 0 else '+x': 'shutter'}, skip=skip)


def annex_tanks(m):
    """Three water tanks on a neighbour's stair tower."""
    shaft(m, 2.6, 5.4, -0.5, 'teal')
    m.box((0, -0.45, 0), (2.8, 0.12, 5.6), 'concrete', skip='-y', scale=4)
    for z, tall, r in ((-1.75, 1.7, 0.82), (0, 2.0, 0.86), (1.75, 1.5, 0.80)):
        m.box((0, -0.15, z), (1.7, 0.5, 1.6), 'brick', skip='-y')
        m.place = Matrix.Translation((0, 0.10, z))
        drum(m, 10, r, tall, ribs=1)
        m.place = Matrix()
    m.tube((1.05, -0.4, -2.6), (1.05, -0.4, 2.6), 0.05, 'tin', 6)


def sign_mast(m):
    """Holds a tall sign 1.5 m wide, reaching from 1.2 m to 4.6 m above the roof edge."""
    m.tube((0, -0.6, 0), (0, 4.9, 0), 0.07, 'dark_metal', 8, caps='b')
    for y in (1.3, 4.5):
        m.box((0, y, 0.06), (1.5, 0.06, 0.06), 'tin')
    m.box((0, 0.3, 0), (0.3, 0.3, 0.3), 'brick')


# ------------------------------------------------------------------ buildings
# Every building is a list of wall pieces for the side facing the runner and the side facing the street.
G, A, W, B, J, D, S, H = WALLS
BUILDINGS = [
    ((10, 80, 10), [G, S, G], [G, G, G]),
    ((14, 95, 12), [D, D, J, D], [D, D, D, D]),
    ((8, 70, 14), [H, W], [W, H, H, W]),
    ((16, 110, 14), [W, A, S, A, W], [A, W, W, A]),
    ((12, 85, 10), [A, G, G, A], [G, G, G]),
    ((18, 120, 16), [B, W, J, W, B], [W, B, W, W, B]),
]
TRIM = ['plaster', 'white_paint', 'teal', 'plaster', 'clay_tile', 'concrete']


def relief(m, name, x, width, out, top, along_x, sign, n):
    """Galleries, window boxes and shades standing out from one strip of wall."""
    ends = '+x -x' if along_x else '+z -z'  # hidden where a gallery meets the next one

    def put(a, y, depth, size, tile, tilt=0.0, hide='', **kw):
        w, h = size
        if along_x:
            m.box((a, y, out + depth / 2), (w, h, depth), tile, skip=f'-z {hide}', rot=(tilt, 0, 0), **kw)
        else:
            skip, face = ('-x', '+x') if sign > 0 else ('+x', '-x')
            if 'faces' in kw:
                kw['faces'] = {face: kw['faces']['+z']}
            m.box((sign * (out + depth / 2), y, a), (depth, h, w), tile, skip=f'{skip} {hide}', rot=(0, 0, -sign * tilt), **kw)
    if name == G:
        put(x + width / 2, top - n * STOREY / 2, 0.98, (0.13, n * STOREY), 'wood')
    for f in range(n):
        y = top - f * STOREY
        if name == G:  # the chawl's wooden gallery
            put(x, y - STOREY + 0.06, 1.05, (width, 0.16), 'concrete', hide=ends)
            put(x, y - STOREY + 0.62, 1.02, (width, 0.80), ('shutter', 'wood')[f % 2], scale=2.6, hide=ends)
        elif name == W:
            put(x, y - 0.62, 0.7, (width * 0.74, 0.07), 'tin', tilt=0.35)
            if f % 2 == 0:
                put(x, y - 2.45, 0.45, (width * 0.66, 0.42), 'dark_metal')
        elif name == A and f % 2 == 0:
            put(x, y - 2.95, 0.55, (width * 0.7, 0.5), 'white_paint')
        elif name == H:
            put(x, y - 0.55, 0.6, (width * 0.62, 0.08), 'clay_tile', tilt=0.4)
        elif name == S:
            put(x, y - STOREY + 0.1, 0.6, (width * 0.8, 0.12), 'concrete')
        elif name == D:  # deco sun shades
            put(x, y - 0.66, 0.75, (width, 0.12), 'white_paint', hide=ends)


def building(m, k, near):
    (w, h, d), front, street = BUILDINGS[k]
    top, bottom = h / 2, -h / 2
    m.wall((-w / 2, 0, d / 2), (1, 0, 0), w, front, top, bottom)
    m.wall((w / 2, 0, d / 2), (0, 0, -1), d, street, top, bottom)
    m.wall((-w / 2, 0, -d / 2), (0, 0, 1), d, street[::-1], top, bottom)
    if not near:
        m.wall_box((0, top + 0.3, 0), (w + 0.3, 0.7, d + 0.3), D)
        m.wall_box((w * 0.18, top + 1.7, 0), (3, 2.4, 3.4), W)
        m.wall_box((-w * 0.25, top + 1.4, d * 0.1), (1.8, 2.0, 1.8), G)
        return
    for (x, z, sx, sz) in ((0, d / 2, w + 0.5, 0.35), (w / 2, 0, 0.35, d), (-w / 2, 0, 0.35, d), (0, -d / 2, w + 0.5, 0.35)):
        m.box((x, top + 0.25, z), (sx, 1.1, sz), TRIM[k], skip='-y', scale=4)
    for x in (-0.25, 0.25):
        for z in (-0.25, 0.25):
            m.box((x * w, top + 0.05, z * d), (w / 2, 0.04, d / 2), 'concrete', skip='-x +x -y -z +z', scale=4)
    n = 5  # storeys with galleries; further down they are out of sight
    bw = w / len(front)
    for c, name in enumerate(front):
        relief(m, name, -w / 2 + bw * (c + 0.5), bw, d / 2, top, True, 1, n)
    bd = d / len(street)
    for s in (-1, 1):
        for c, name in enumerate(street):
            relief(m, name, d / 2 - bd * (c + 0.5), bd, w / 2, top, False, s, n)

    def put(x, z, fn, *args, **kw):
        m.place = Matrix.Translation((x * w, top + 0.07, z * d))
        fn(m, *args, **kw)
        m.place = Matrix()

    def room(q):
        q.box((0, 1.1, 0), (2.6, 2.2, 3.2), ('brick', 'plaster', 'tin')[k % 3], skip='-y', scale=3)
        if k % 2:
            tiled_roof(q, 3.2, 3.9, 2.05)
        else:
            for s in (-1, 1):
                q.box((s * 0.78, 2.42, 0), (1.68, 0.05, 3.8), 'tarp', rot=(0, 0, -s * 0.24))
    put(0.18, -0.12, room)
    put(-0.27, 0.12, drum, 8, 0.9, 1.8, 0)
    put(-0.27, -0.14, drum, 8, 0.8, 1.5, 0)
    if w > 11:
        put(-0.05, 0.3, drum, 8, 0.8, 1.5, 0)
    put(0.32, 0.34, dish, simple=True)


def roof_block(m, length, side, front):
    """The building under the runner. Nobody sees its back or its top."""
    w, h = 10, 90
    bays = round(length / STOREY)
    m.wall((-w / 2, 0, length / 2), (1, 0, 0), w, front, h / 2, -h / 2)
    m.wall((w / 2, 0, length / 2), (0, 0, -1), length, [side[i % len(side)] for i in range(bays)], h / 2, -h / 2)
    m.wall((-w / 2, 0, -length / 2), (0, 0, 1), length, [side[i % len(side)] for i in range(bays)], h / 2, -h / 2)
    m.box((0, h / 2 - 0.5, length / 2 + 0.1), (w + 0.4, 0.8, 0.3), 'clay_tile', skip='-z', scale=4)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = [material('kit', 'kit', OUT), material('wall', 'wall', OUT), material('cloth', 'kit', OUT)]
    objects = []

    def make(name, fn, *args, ground=False, **kw):
        m = Model(name, NAMES, WALLS, FLOORS)
        fn(m, *args, **kw)
        objects.append(m.finish(mats, ground))
    for fn in (cart, crates, tank_drum, tank_brick, line_posts, line_wide, clothes, parapet, railing, pots, pipes, baskets, dish, bunting):
        make(fn.__name__, fn, ground=True)
    for fn in (palm, annex_shed, annex_house, annex_tanks, sign_mast):
        make(fn.__name__, fn)
    for k in range(len(BUILDINGS)):
        make(f'near_{k}', building, k, True)
        make(f'far_{k}', building, k, False)
    make('roof_45', roof_block, 45, [G, G, S], [G, A, G])
    make('roof_65', roof_block, 65, [H, W, H, J], [W, H, W])
    make('roof_85', roof_block, 85, [D, D, A, D], [D, S, D])
    export(objects, OUT, os.path.join(HERE, 'mumbai_kit.blend'))


if __name__ == '__main__':
    main()
