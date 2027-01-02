"""Models the Paris kit in Blender, bakes its contact shading and exports it for the game.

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

OUT = os.path.normpath(os.path.join(HERE, '../../public/worlds/paris'))

# The ridge you climb and slide down. Same numbers as RIDGE in src/rules.js.
CLIMB, TOP, DOWN, RISE = 8.0, 2.0, 16.0, 3.4


# ------------------------------------------------------------------ obstacles (sizes match the hit boxes)
def chair(m, x, z, turn):
    was = m.place
    m.place = was @ Matrix.Translation((x, 0, z)) @ Matrix.Rotation(turn, 4, 'Y')
    for dx in (-0.15, 0.15):
        for dz in (-0.15, 0.15):
            m.tube((dx * 1.15, 0, dz * 1.15), (dx, 0.45, dz), 0.018, 'iron', 4)
    m.box((0, 0.46, 0), (0.38, 0.04, 0.38), 'awning', skip='-y', scale=1)
    m.box((0, 0.80, -0.19), (0.38, 0.30, 0.03), 'awning', rot=(-0.12, 0, 0), scale=1)
    for dx in (-0.17, 0.17):
        m.tube((dx, 0.45, -0.17), (dx, 0.95, -0.21), 0.018, 'iron', 4)
    m.place = was


def cafe(m):
    """A marble bistro table laid for breakfast, with two chairs."""
    m.tube((0, 0, 0), (0, 0.06, 0), 0.26, 'iron', 10, r2=0.10)
    m.tube((0, 0.06, 0), (0, 0.70, 0), 0.045, 'iron', 6)
    m.tube((0, 0.70, 0), (0, 0.75, 0), 0.44, 'marble', 16, caps='ab')
    m.tube((0, 0.715, 0), (0, 0.735, 0), 0.455, 'hazard', 16)
    chair(m, -0.62, 0.05, 1.4)
    chair(m, 0.62, 0.0, -1.5)
    for x, z, a in ((-0.15, 0.12, 0.5), (0.12, 0.2, -0.4), (0.0, -0.05, 1.2)):  # croissants
        dx, dz = math.cos(a) * 0.11, math.sin(a) * 0.11
        m.tube((x - dx, 0.78, z - dz), (x, 0.81, z), 0.02, 'bread', 6, r2=0.06)
        m.tube((x, 0.81, z), (x + dx, 0.78, z + dz), 0.06, 'bread', 6, r2=0.02)
    for x, z in ((-0.24, -0.16), (0.26, -0.1)):
        m.tube((x, 0.75, z), (x, 0.84, z), 0.035, 'marble', 7, r2=0.05)
        m.tube((x, 0.825, z), (x, 0.83, z), 0.045, 'wood', 7, caps='b', tint=0.5)


def bakery(m):
    """Crates of baguettes and a flour sack waiting for the morning round."""
    for x, y, w in ((-0.42, 0.22, 0.80), (0.42, 0.22, 0.80)):
        m.box((x, y, 0), (w, 0.44, 0.86), 'wood', bevel=0.015, skip='-y')
    m.box((0, 0.22, 0.44), (1.68, 0.12, 0.03), 'hazard', scale=1.7)
    for k in range(5):
        x = -0.70 + k * 0.17
        m.tube((x, 0.46, -0.36), (x + 0.03, 0.56, 0.38), 0.065, 'bread', 6, caps='ab')
    m.box((0.40, 0.58, -0.05), (0.72, 0.30, 0.56), 'wood', bevel=0.015, tint=0.9)
    for k in range(5):
        x = 0.14 + k * 0.13
        m.tube((x, 0.74, -0.20), (x + 0.02, 0.96, 0.10), 0.055, 'bread', 6, caps='ab')


def pots_row(m, y, xs, z=0.0, seg=8, tall=0.62):
    """Chimney pots: no Paris roof goes without them."""
    for k, x in enumerate(xs):
        h = tall * (0.82 + 0.18 * ((k * 7) % 3) / 2)
        m.tube((x, y, z), (x, y + h, z), 0.15, 'terracotta', seg, r2=0.115)
        m.tube((x, y + h - 0.06, z), (x, y + h, z), 0.15, 'terracotta', seg, caps='ab', tint=0.9)


def chimney(m):
    """A wide brick stack with a row of clay pots."""
    m.box((0, 1.25, 0), (1.80, 2.5, 1.72), 'brick', skip='-y', scale=2.4)
    for y, out in ((0.12, 0.16), (2.50, 0.14), (2.66, 0.22)):
        m.box((0, y, 0), (1.80 + out, 0.18, 1.72 + out), 'limestone', skip='-y' if y < 1 else '')
    for z in (-0.42, 0.42):
        pots_row(m, 2.74, (-0.60, -0.20, 0.20, 0.60), z, tall=0.78)
    m.box((0, 0.90, 0.88), (1.84, 0.24, 0.04), 'hazard', scale=1.9)
    m.tube((0.55, 0.2, 0.92), (0.55, 2.4, 0.92), 0.05, 'copper', 6)


def chimney_stone(m):
    """A limestone stack with a dormer's worth of cornice."""
    m.box((0, 1.45, 0), (1.66, 2.9, 1.66), 'limestone', skip='-y', scale=2.6)
    m.box((0, 0.24, 0), (1.90, 0.48, 1.90), 'limestone', skip='-y', scale=2.6, tint=0.85)
    for y, out in ((2.86, 1.84), (3.00, 1.98)):
        m.box((0, y, 0), (out, 0.14, out), 'limestone')
    pots_row(m, 3.07, (-0.55, 0, 0.55), 0.35, tall=0.52)
    pots_row(m, 3.07, (-0.28, 0.28), -0.35, tall=0.52)
    m.box((0, 0.94, 0.85), (1.70, 0.24, 0.05), 'hazard', scale=1.9)
    m.box((0, 1.85, 0.85), (0.62, 0.84, 0.06), 'copper')
    m.box((0, 1.85, 0.89), (0.42, 0.64, 0.02), 'iron')


def awning(m):
    """A café awning over one lane. Its striped valance hangs to 1.25 m: slide under it."""
    for x in (-1.12, 1.12):
        m.tube((x, 0, 0), (x, 2.95, 0), 0.05, 'iron', 7)
        m.tube((x, 0, 0), (x, 0.14, 0), 0.16, 'iron', 8, r2=0.07)
        m.tube((x, 2.95, 0), (x, 3.07, 0), 0.08, 'copper', 7, r2=0.01)
    m.sheet([(-1.16, 2.90, -0.42), (1.16, 2.90, -0.42), (1.16, 2.42, 0.48), (-1.16, 2.42, 0.48)], 'awning', cloth=False)
    m.sheet([(-1.16, 2.42, 0.48), (1.16, 2.42, 0.48), (1.16, 2.16, 0.50), (-1.16, 2.16, 0.50)], 'awning', (0, 0, 1, 0.3), cloth=False, tint=0.85)
    m.box((0, 2.06, 0), (2.24, 0.05, 0.05), 'iron')
    m.box((0, 1.27, 0), (2.24, 0.06, 0.06), 'hazard', scale=2.2)
    for k in range(6):
        m.tube((-0.95 + k * 0.38, 2.02, 0.44), (-0.95 + k * 0.38, 2.13, 0.44), 0.055, 'lamp', 6, r2=0.03, caps='a')


# ------------------------------------------------------------------ roof dressing
def parapet(m):
    m.box((0, 0.19, 0), (0.28, 0.50, 5), 'limestone', skip='-y', scale=3)
    m.box((0, 0.47, 0), (0.42, 0.08, 5), 'zinc', skip='+z -z', scale=2.4)


def railing(m):
    """Wrought iron between two stone posts."""
    m.box((0, 0.06, 0), (0.34, 0.24, 5), 'limestone', skip='-y +z -z', scale=3)
    for y in (0.26, 0.74):
        m.box((0, y, 0), (0.06, 0.045, 5), 'iron', skip='+z -z')
    for k in range(9):
        z = -2.2 + k * 0.55
        m.box((0, 0.5, z), (0.04, 0.46, 0.04), 'iron', skip='+y -y -z')
    m.box((0, 0.44, -2.42), (0.36, 0.9, 0.16), 'limestone', skip='-y')


def flowers(m):
    """A window box of geraniums."""
    m.box((0, 0.17, 0), (0.34, 0.30, 1.4), 'terracotta', skip='-y')
    for z, r in ((-0.48, 0.24), (-0.05, 0.28), (0.42, 0.25)):
        m.tube((0, 0.28, z), (0, 0.50, z), r * 0.9, 'leaf', 7, r2=r)
        m.tube((0, 0.50, z), (0, 0.66, z), r, 'leaf', 7, r2=0.07, caps='b', tint=1.15)


def vents(m):
    """A small brick stack of pots at the roof edge."""
    m.box((0, 0.42, 0), (0.42, 0.84, 1.2), 'brick', skip='-y')
    m.box((0, 0.88, 0), (0.54, 0.10, 1.32), 'limestone')
    for z in (-0.38, 0, 0.38):
        m.tube((0, 0.92, z), (0, 1.36, z), 0.13, 'terracotta', 7, r2=0.10)


def skylight(m):
    """A lit attic window set in the zinc."""
    m.box((0, 0.14, 0), (0.62, 0.30, 1.3), 'zinc', skip='-y')
    m.box((0, 0.31, 0), (0.48, 0.03, 1.14), 'lamp', skip='-y')
    m.box((0, 0.34, 0), (0.05, 0.03, 1.2), 'iron')
    for z in (-0.2, 0.2):
        m.box((0, 0.34, z), (0.5, 0.03, 0.04), 'iron')


def lights(m):
    """Café bulbs strung right across the roof."""
    n = 10
    for k in range(n):
        a, b = -5.3 + 10.6 * k / n, -5.3 + 10.6 * (k + 1) / n
        ya, yb = (4.0 + 0.6 * (x / 5.3) ** 2 for x in (a, b))
        m.box(((a + b) / 2, (ya + yb) / 2, 0), (math.hypot(b - a, yb - ya), 0.025, 0.025), 'iron', rot=(0, 0, math.atan2(yb - ya, b - a)), skip='+x -x')
        m.tube((b, yb - 0.18, 0), (b, yb, 0), 0.085, 'lamp', 5, r2=0.03, caps='a')
    for x in (-5.3, 5.3):
        m.tube((x, 0, 0), (x, 4.7, 0), 0.05, 'iron', 6)


def street_lamp(m):
    """A Paris lamp post, five lanterns tall in the evening."""
    m.tube((0, 0, 0), (0, 0.5, 0), 0.17, 'copper', 8, r2=0.09)
    m.tube((0, 0.5, 0), (0, 3.0, 0), 0.06, 'copper', 7)
    m.box((0, 2.75, 0), (0.9, 0.05, 0.05), 'copper')
    for x, y in ((-0.42, 2.80), (0.42, 2.80), (0, 3.0)):
        m.tube((x, y, 0), (x, y + 0.34, 0), 0.10, 'lamp', 6, r2=0.17)
        m.tube((x, y + 0.34, 0), (x, y + 0.56, 0), 0.21, 'copper', 6, r2=0.02, caps='a')


def shaft(m, w, d, top, tile):
    """The wall below a neighbouring roof, dropping out of sight."""
    for k, t in enumerate((1.0, 0.85, 0.65, 0.45)):
        m.box((0, top - 2 - k * 4, 0), (w, 4, d), tile, skip='-y -z', tint=t, scale=4)


def dormer(m, x, y, z, face='+z', w=1.0, bars=True):
    """An attic window in a stone frame with a little zinc hood. face: the way it looks."""
    was = m.place
    turn = {'+z': 0, '+x': math.pi / 2, '-x': -math.pi / 2}[face]
    m.place = was @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Y')
    m.box((0, 0.75, -0.5), (w, 1.5, 1.2), 'limestone', skip='-y -z')
    m.box((0, 0.80, 0.11), (w * 0.62, 1.1, 0.03), 'lamp', skip='-z', tint=0.9)
    if bars:
        m.box((0, 0.80, 0.14), (0.05, 1.1, 0.03), 'limestone', skip='-z +y -y')
        m.box((0, 0.90, 0.14), (w * 0.62, 0.05, 0.03), 'limestone', skip='-z +x -x')
    for s in (-1, 1):
        m.box((s * w * 0.29, 1.66, -0.42), (w * 0.68, 0.06, 1.45), 'zinc', rot=(0, 0, -s * 0.5), skip='-y -z')
    m.place = was


def annex_mansard(m):
    """The steep slate attic of the house next door."""
    shaft(m, 2.6, 5.0, 0, 'limestone')
    m.box((0, 0.10, 0), (2.9, 0.24, 5.3), 'limestone', skip='-y', scale=3)
    for s in (-1, 1):
        m.box((s * 1.02, 1.30, 0), (0.10, 2.35, 5.0), 'slate', rot=(0, 0, s * 0.24), scale=3)
    m.box((0, 1.25, 2.34), (1.9, 2.3, 0.1), 'slate', skip='-z -y', scale=3)
    m.box((0, 2.45, 0), (1.75, 0.12, 5.1), 'zinc', skip='-y', scale=2.5)
    dormer(m, 0, 0.35, 2.45)
    for s in (-1, 1):
        dormer(m, s * 1.22, 0.35, 0.2, '+x' if s > 0 else '-x')
    m.box((0.1, 2.95, -1.6), (1.3, 1.0, 0.6), 'brick', skip='-y')
    pots_row(m, 3.45, (-0.35, 0.1, 0.55), -1.6, 7, 0.5)


def annex_chimneys(m):
    """A party wall crowned with a forest of chimney pots."""
    shaft(m, 2.6, 4.6, -0.6, 'limestone')
    m.box((0, -0.5, 0), (2.8, 0.2, 4.8), 'zinc', skip='-y', scale=2.4)
    m.box((0.2, 1.0, 0), (0.95, 3.0, 3.9), 'brick', skip='-y', scale=3)
    m.box((0.2, 2.55, 0), (1.15, 0.16, 4.1), 'limestone', scale=3)
    for k in range(6):
        z = -1.6 + k * 0.64
        m.tube((0.2, 2.62, z), (0.2, 3.15 + 0.12 * (k % 3), z), 0.17, 'terracotta', 7, r2=0.13)
    m.tube((-0.7, -0.5, 1.2), (-0.7, 1.7, 1.2), 0.03, 'iron', 4)  # aerial
    for y in (1.35, 1.6):
        m.box((-0.7, y, 1.2), (0.7, 0.03, 0.03), 'iron')


def annex_studio(m):
    """A painter's studio with a wall of glass, lamps on inside."""
    shaft(m, 2.6, 4.6, 0, 'limestone')
    m.box((0, 0.9, 0), (2.4, 1.8, 4.0), 'limestone', skip='-y', scale=3)
    m.box((0, 2.15, 0), (2.5, 0.10, 4.2), 'zinc', rot=(0.16, 0, 0), scale=2.5)
    m.box((0, 1.05, 2.01), (1.9, 1.3, 0.04), 'lamp', skip='-z', tint=0.85)
    for x in (-0.95, -0.48, 0, 0.48, 0.95):
        m.box((x, 1.05, 2.05), (0.05, 1.36, 0.05), 'iron', skip='-z')
    for y in (0.4, 1.05, 1.7):
        m.box((0, y, 2.05), (1.95, 0.05, 0.05), 'iron', skip='-z')
    for s, skip in ((-1, '+x'), (1, '-x')):
        m.box((s * 1.21, 1.05, 0.5), (0.04, 1.0, 1.6), 'lamp', skip=skip, tint=0.85)
        for z in (-0.3, 0.23, 0.76, 1.3):
            m.box((s * 1.24, 1.05, z), (0.05, 1.06, 0.05), 'iron', skip=skip)


def sign_mast(m):
    """Holds a tall sign 1.5 m wide, reaching from 1.2 m to 4.6 m above the roof edge."""
    m.tube((0, -0.6, 0), (0, 4.9, 0), 0.06, 'iron', 7)
    m.tube((0, 4.9, 0), (0, 5.15, 0), 0.10, 'copper', 7, r2=0.01)
    for y in (1.3, 4.5):
        m.box((0, y, 0.06), (1.5, 0.05, 0.05), 'iron')
    m.box((0, 0.3, 0), (0.3, 0.3, 0.3), 'limestone')


def ridge(m):
    """A whole mansard to climb and slide down, ten metres wide. The climb faces the runner (+z)."""
    half = 4.7
    z0 = (CLIMB + TOP + DOWN) / 2
    z1, z2, z3 = z0 - CLIMB, z0 - CLIMB - TOP, -z0

    def panels(za, ya, zb, yb, rows, tile, cols=4):
        for r in range(rows):
            for c in range(cols):
                x0, x1 = (-half + 2 * half * (c + i) / cols for i in (0, 1))
                a, b = r / rows, (r + 1) / rows
                (za1, ya1), (zb1, yb1) = ((za + (zb - za) * t, ya + (yb - ya) * t) for t in (a, b))
                m.sheet([(x0, yb1, zb1), (x1, yb1, zb1), (x1, ya1, za1), (x0, ya1, za1)], tile, cloth=False, tint=0.92 + 0.12 * ((r + c) % 2))
    panels(z0, 0.02, z1, RISE, 4, 'slate')
    panels(z1, RISE, z2, RISE, 1, 'zinc')
    panels(z2, RISE, z3, 0.02, 7, 'zinc')
    for k in range(1, 9):  # wooden treads up the slate, one set for each lane
        t = k / 9
        for x in (-2.5, 0, 2.5):
            m.box((x, RISE * t + 0.03, z0 - CLIMB * t), (1.5, 0.07, 0.20), 'wood', skip='-y', scale=1.5)
    for x in (-half, half):  # stone side walls with a lead cap
        for (za, ya), (zb, yb), n in (((z0, 0), (z1, RISE), 4), ((z1, RISE), (z2, RISE), 1), ((z2, RISE), (z3, 0), 7)):
            for k in range(n):
                (zc, yc), (zd, yd) = ((za + (zb - za) * t, ya + (yb - ya) * t) for t in (k / n, (k + 1) / n))
                m.sheet([(x, yc, zc), (x, yd, zd), (x, -0.1, zd), (x, -0.1, zc)], 'limestone', cloth=False)
            length = math.hypot(zb - za, yb - ya)
            m.box((x, (ya + yb) / 2 + 0.10, (za + zb) / 2), (0.30, 0.16, length + 0.1), 'zinc', rot=(math.atan2(yb - ya, za - zb), 0, 0), skip='-y')
    for z in (z1, z2):
        m.tube((-half, RISE + 0.0, z), (half, RISE + 0.0, z), 0.07, 'copper', 6)
    for x in (-3.9, 3.9):  # attic windows either side of the climb
        m.place = Matrix.Translation((x, 0.55, z0 - 1.6))
        dormer(m, 0, 0, 0, w=0.9)
        m.place = Matrix()


def pigeon_body(m):
    m.tube((0, 0.15, 0.20), (0, 0.17, -0.06), 0.03, 'feather', 6, r2=0.10)
    m.tube((0, 0.17, -0.06), (0, 0.25, -0.17), 0.10, 'feather', 6, r2=0.045, tint=0.8)
    m.tube((0, 0.25, -0.17), (0, 0.32, -0.21), 0.05, 'feather', 5, r2=0.03, caps='b', tint=0.6)
    m.box((0, 0.285, -0.25), (0.02, 0.02, 0.06), 'bread')
    m.box((0, 0.14, 0.27), (0.10, 0.015, 0.18), 'feather', tint=0.7)
    for x in (-0.035, 0.035):
        m.box((x, 0.04, -0.01), (0.014, 0.08, 0.014), 'terracotta', skip='+y -y')


def pigeon_wing(m):
    """Lies along +x from the shoulder; the game mirrors and flaps it."""
    inner = [(0, 0, -0.10), (0.20, 0, -0.13), (0.20, 0, 0.08), (0, 0, 0.10)]
    outer = [(0.20, 0, -0.13), (0.42, 0, 0.02), (0.38, 0, 0.10), (0.20, 0, 0.08)]
    for corners, tint in ((inner, 1.0), (outer, 0.7)):
        m.sheet(corners, 'feather', cloth=False, tint=tint)
        m.sheet([(x, -0.006, z) for x, _, z in corners[::-1]], 'feather', cloth=False, tint=tint)  # seen from below


# ------------------------------------------------------------------ buildings
W, B, H, P, T, O, K, S = WALLS
BUILDINGS = [
    ((10, 80, 10), [W, B, W], [W, P, W]),
    ((14, 95, 12), [T, B, B, T], [W, B, B, W]),
    ((8, 70, 14), [H, H], [W, H, H, W]),
    ((16, 110, 14), [W, B, O, B, W], [T, P, P, T]),
    ((12, 85, 10), [H, B, B, H], [H, P, H]),
    ((18, 120, 16), [B, W, T, W, B], [W, B, S, B, W]),
]


def building(m, k, near):
    """A limestone house under a steep slate mansard."""
    (w, h, d), front, street = BUILDINGS[k]
    top, bottom = h / 2 - 3.0, -h / 2  # the attic makes up the height
    m.wall((-w / 2, 0, d / 2), (1, 0, 0), w, front, top, bottom)
    m.wall((w / 2, 0, d / 2), (0, 0, -1), d, street, top, bottom)
    m.wall((-w / 2, 0, -d / 2), (0, 0, 1), d, street[::-1], top, bottom)
    roof, lean = top + 2.9, 0.9
    lo = [(-w / 2, d / 2), (w / 2, d / 2), (w / 2, -d / 2), (-w / 2, -d / 2)]
    hi = [(x - math.copysign(lean, x), z - math.copysign(lean, z)) for x, z in lo]
    for i in (0, 1, 3):
        (x0, z0), (x1, z1), (x2, z2), (x3, z3) = lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]
        n = max(1, round(math.hypot(x1 - x0, z1 - z0) / 4)) if near else 1
        for c in range(n):
            a, b = c / n, (c + 1) / n

            def at(x, z, xx, zz, y, t):
                return (x + (xx - x) * t, y, z + (zz - z) * t)
            m.sheet([at(x3, z3, x2, z2, roof, a), at(x3, z3, x2, z2, roof, b), at(x0, z0, x1, z1, top, b), at(x0, z0, x1, z1, top, a)], 'slate', cloth=False)
    m.box((0, roof + 0.06, 0), (w - 1.6, 0.16, d - 1.6), 'zinc', skip='-y', scale=4)
    m.box((0, top, 0), (w + 0.7, 0.4, d + 0.7), 'limestone', skip='-y', scale=4)
    # Chimney walls at both ends, as on every Paris street.
    for s in (-1, 1):
        m.box((s * (w / 2 - 1.3), roof + 0.9, -d * 0.12), (0.8, 1.9, d * 0.42), 'brick', skip='-y', scale=3)
        if near:
            m.box((s * (w / 2 - 1.3), roof + 1.9, -d * 0.12), (1.0, 0.14, d * 0.42 + 0.2), 'limestone', skip='-y')
            for j in range(3):
                z = -d * 0.12 + (j - 1) * d * 0.13
                m.tube((s * (w / 2 - 1.3), roof + 1.95, z), (s * (w / 2 - 1.3), roof + 2.5, z), 0.2, 'terracotta', 5, r2=0.14)
    if not near:
        return
    bays, sides = len(front), len(street)
    for c in range(bays):
        dormer(m, -w / 2 + w / bays * (c + 0.5), top + 0.35, d / 2 - 0.25, w=1.3)
    for s, face in ((-1, '-x'), (1, '+x')):
        for c in range(sides):
            if c < 2:  # only the ones nearest the runner are ever seen
                dormer(m, s * (w / 2 - 0.25), top + 0.35, d / 2 - d / sides * (c + 0.5), face, 1.3, bars=False)
    # Real balconies on the top two storeys with one; further down they are painted.
    for f in (0, 3):
        y = top - (f + 1) * STOREY + 0.10
        for (x, z, sx, sz) in ((0, d / 2 + 0.35, w + 1.4, 0.7), (w / 2 + 0.35, 0, 0.7, d), (-w / 2 - 0.35, 0, 0.7, d)):
            m.box((x, y, z), (sx, 0.16, sz), 'limestone', scale=4)
            long_x = sx > sz
            out = (0, 0.32) if long_x else (math.copysign(0.32, x), 0)
            for yy, t in ((0.92, 0.06), (0.28, 0.05)):
                m.box((x + out[0], y + yy, z + out[1]), (sx if long_x else 0.05, t, 0.05 if long_x else sz), 'iron')
            n = int(max(sx, sz) / (1.8 if f == 0 else 6))
            for j in range(n + 1):
                at = (j / n - 0.5) * (max(sx, sz) - 0.1)
                m.box((x + (at if long_x else out[0]), y + 0.5, z + (out[1] if long_x else at)), (0.05, 0.86, 0.05), 'iron', skip='+y -y -z')


def roof_block(m, length, side, front):
    """The building under the runner. Nobody sees its back or its top."""
    w, h = 10, 90
    bays = round(length / STOREY)
    m.wall((-w / 2, 0, length / 2), (1, 0, 0), w, front, h / 2, -h / 2)
    m.wall((w / 2, 0, length / 2), (0, 0, -1), length, [side[i % len(side)] for i in range(bays)], h / 2, -h / 2)
    m.wall((-w / 2, 0, -length / 2), (0, 0, 1), length, [side[i % len(side)] for i in range(bays)], h / 2, -h / 2)
    m.box((0, h / 2 - 0.5, length / 2 + 0.15), (w + 0.5, 0.8, 0.4), 'limestone', skip='-z', scale=4)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = [material('kit', 'kit', OUT), material('wall', 'wall', OUT), material('cloth', 'kit', OUT)]
    objects = []

    def make(name, fn, *args, ground=False, **kw):
        m = Model(name, NAMES, WALLS, FLOORS)
        fn(m, *args, **kw)
        objects.append(m.finish(mats, ground))
    for fn in (cafe, bakery, chimney, chimney_stone, awning, parapet, railing, flowers, vents, skylight, lights, street_lamp, ridge):
        make(fn.__name__, fn, ground=True)
    for fn in (annex_mansard, annex_chimneys, annex_studio, sign_mast, pigeon_body, pigeon_wing):
        make(fn.__name__, fn)
    for k in range(len(BUILDINGS)):
        make(f'near_{k}', building, k, True)
        make(f'far_{k}', building, k, False)
    make('roof_45', roof_block, 45, [W, B, W], [W, B, W])
    make('roof_65', roof_block, 65, [T, H, H], [H, T, H])
    make('roof_85', roof_block, 85, [B, W, W, O], [W, T, W])
    export(objects, OUT, os.path.join(HERE, 'paris_kit.blend'))


if __name__ == '__main__':
    main()
