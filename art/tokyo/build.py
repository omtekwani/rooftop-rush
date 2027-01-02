"""Models the Tokyo kit in Blender, bakes its contact shading and exports it for the game.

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

OUT = os.path.normpath(os.path.join(HERE, '../../public/worlds/tokyo'))


# ------------------------------------------------------------------ obstacles (sizes match the hit boxes)
def ac_unit(m, top=True):
    m.box((0, 0.5, 0), (1.66, 0.84, 1.02), 'white_paint', faces={'-x': 'louvre', '+x': 'louvre'}, skip='-y', bevel=0.035)
    for x in (-0.4, 0.4):
        m.box((x, 0.5, 0.512), (0.74, 0.74, 0.03), 'white_paint', faces={'+z': 'fan'}, skip='-z')
    for x in (-0.66, 0.66):
        m.box((x, 0.04, 0), (0.12, 0.08, 1.08), 'dark_metal', skip='-y')
    if top:
        m.box((0, 0.955, 0), (1.70, 0.09, 1.10), 'hazard', skip='-y', scale=1.2)


def duct_run(m):
    m.box((0, 0.56, 0), (1.52, 0.70, 0.78), 'duct', bevel=0.03)
    for x in (-0.79, 0, 0.79):
        m.box((x, 0.56, 0), (0.09, 0.80, 0.88), 'galvanised')
    for x in (-0.6, 0.6):
        m.box((x, 0.11, 0), (0.1, 0.22, 0.95), 'dark_metal', skip='-y')
    m.tube((-0.45, 0.10, 0.5), (0.45, 0.10, 0.5), 0.06, 'rust', 8, caps='ab')
    m.box((0, 0.955, 0), (1.70, 0.09, 0.95), 'hazard', scale=1.2)


def ladder(m, x, z, y0, y1):
    for dx in (-0.16, 0.16):
        m.box((x + dx, (y0 + y1) / 2, z), (0.035, y1 - y0, 0.035), 'galvanised', skip='-y')
    y = y0 + 0.2
    while y < y1:
        m.box((x, y, z), (0.32, 0.03, 0.03), 'galvanised', skip='+x -x')
        y += 0.32


def frame(m, half, height):
    for x in (-half, half):
        for z in (-half, half):
            m.box((x, height / 2, z), (0.12, height, 0.12), 'dark_metal', skip='-y')
    brace = math.atan2(height * 0.8, half * 2)
    for r in (brace, -brace):
        m.box((0, height / 2, half), (math.hypot(half * 2, height * 0.8), 0.05, 0.04), 'rust', rot=(0, 0, r))
    m.box((0, height, 0), (half * 2 + 0.24, 0.1, half * 2 + 0.24), 'galvanised')


def tank_round(m, seg=20, simple=False):
    frame(m, 0.72, 1.1)
    m.tube((0, 1.15, 0), (0, 3.25, 0), 0.94, 'white_paint', seg)
    m.tube((0, 3.25, 0), (0, 3.55, 0), 0.97, 'galvanised', seg, r2=0.18, caps='b')
    for y in (1.35, 2.25, 3.1):
        m.tube((0, y, 0), (0, y + 0.1, 0), 0.97, 'blue_paint', seg, caps='ab')
    if not simple:
        ladder(m, 0.3, 1.0, 1.15, 3.2)
    m.tube((-0.5, 0, 0.75), (-0.5, 1.3, 0.75), 0.06, 'rust', 8)
    m.box((0, 1.1, 0.87), (1.7, 0.16, 0.05), 'hazard', scale=1.7)


def tank_panel(m, simple=False):
    frame(m, 0.84, 0.9)
    m.box((0, 2.2, 0), (1.86, 2.5, 1.86), 'tank_panel', faces={'+z': 'tank_panel', '+x': 'tank_panel', '-x': 'tank_panel'}, bevel=0.04)
    m.box((0, 3.49, 0), (1.94, 0.1, 1.94), 'galvanised')
    m.tube((0.45, 3.5, 0.3), (0.45, 3.6, 0.3), 0.24, 'blue_paint', 12, caps='b')
    if not simple:
        ladder(m, -0.55, 0.97, 0.95, 3.5)
    m.tube((0.7, 0, 0.9), (0.7, 1.5, 0.98), 0.06, 'rust', 8)
    m.box((0, 0.92, 0.97), (1.94, 0.18, 0.05), 'hazard', scale=1.9)


def sign_frame(m):
    for x in (-1.12, 1.12):
        m.tube((x, 0, 0), (x, 3.0, 0), 0.06, 'galvanised', 8, caps='b')
        m.box((x, 0.05, 0), (0.3, 0.1, 0.3), 'concrete', skip='-y')
        m.box((x, 1.2, -0.22), (0.05, 2.3, 0.05), 'rust', rot=(-0.19, 0, 0))
    m.box((0, 1.85, 0), (2.36, 1.22, 0.12), 'dark_metal', bevel=0.02)
    m.box((0, 2.78, 0), (2.3, 0.07, 0.07), 'galvanised')
    for x in (-0.75, 0, 0.75):
        m.box((x, 2.70, 0.16), (0.05, 0.05, 0.36), 'dark_metal')
        m.box((x, 2.66, 0.36), (0.34, 0.07, 0.14), 'dark_metal', faces={'-y': 'lamp'})


# ------------------------------------------------------------------ roof dressing
def parapet(m):
    m.box((0, 0.17, 0), (0.26, 0.46, 5), 'concrete', skip='-y', scale=3)
    m.box((0, 0.43, 0), (0.36, 0.07, 5), 'galvanised', skip='+z -z', scale=3)


def railing(m):
    for k in range(4):
        m.box((0, 0.5, -1.875 + k * 1.25), (0.05, 1.0, 0.05), 'dark_metal', skip='-y')
    for y, w in ((1.0, 0.07), (0.66, 0.035), (0.33, 0.035)):
        m.box((0, y, 0), (w, w, 5), 'dark_metal', skip='+z -z', scale=3)


def pipes(m):
    for x, y, r, tile in ((-0.11, 0.16, 0.075, 'duct'), (0.08, 0.14, 0.055, 'rust'), (0.22, 0.13, 0.04, 'blue_paint')):
        m.tube((x, y, -2.5), (x, y, 2.5), r, tile, 8)
    for z in (-1.6, 0, 1.6):
        m.box((0.05, 0.05, z), (0.48, 0.1, 0.1), 'dark_metal', skip='-y')


def vent_box(m):
    m.box((0, 0.35, 0), (0.56, 0.70, 0.56), 'galvanised', faces={'+z': 'louvre', '+x': 'louvre', '-x': 'louvre'}, skip='-y')
    m.box((0, 0.73, 0), (0.70, 0.07, 0.70), 'rust')


def vent_round(m):
    m.tube((0, 0, 0), (0, 0.55, 0), 0.16, 'duct', 12)
    m.tube((0, 0.5, 0), (0, 0.72, 0), 0.30, 'galvanised', 12, r2=0.27, caps='a')
    m.tube((0, 0.72, 0), (0, 0.84, 0), 0.27, 'galvanised', 12, r2=0.05, caps='b')


def crates(m):
    for x, y, z, r, tile in ((0, 0.16, 0, 0.1, 'blue_paint'), (0, 0.48, 0, -0.08, 'hazard'), (0, 0.80, 0.02, 0.2, 'blue_paint'), (0.02, 0.16, 0.52, -0.15, 'rust')):
        m.box((x, y, z), (0.44, 0.30, 0.40), tile, bevel=0.02, rot=(0, r, 0))


def antenna(m, simple=False):
    m.tube((0, 0, 0), (0, 3.2, 0), 0.035, 'galvanised', 3 if simple else 6)
    if simple:
        for y, w in ((3.0, 0.9), (2.75, 0.8), (2.4, 0.6)):
            m.box((0, y, 0), (w, 0.03, 0.03), 'galvanised', skip='-z +x -x')
        return
    for y, n, w in ((3.0, 6, 0.9), (2.4, 4, 0.6)):
        m.box((0, y, 0), (0.03, 0.03, 1.3), 'galvanised')
        for k in range(n):
            m.box((0, y, -0.55 + k * 1.1 / (n - 1)), (w - k * 0.05, 0.02, 0.02), 'galvanised')
    m.tube((0, 1.55, 0.1), (0, 1.6, 0.24), 0.06, 'white_paint', 12, r2=0.42)
    m.tube((0, 1.61, 0.24), (0, 1.56, 0.11), 0.42, 'white_paint', 12, r2=0.06)
    m.box((0, 0.06, 0), (0.5, 0.12, 0.5), 'concrete', skip='-y')


def stair_house(m, w=2.6, h=2.7, d=3.2, tile='concrete'):
    m.box((0, h / 2, 0), (w, h, d), tile, skip='-y', scale=3.2)
    m.box((0, h + 0.07, 0.15), (w + 0.3, 0.16, d + 0.5), 'concrete_dark', scale=3)
    m.box((-0.35, 1.05, d / 2 + 0.02), (1.0, 2.1, 0.08), 'dark_metal', faces={'+z': 'door'}, skip='-z -y')
    m.box((0.75, 1.75, d / 2 + 0.02), (0.6, 0.5, 0.06), 'galvanised', faces={'+z': 'louvre'}, skip='-z')
    m.box((-0.35, 2.34, d / 2 + 0.07), (0.5, 0.12, 0.14), 'dark_metal', faces={'+z': 'lamp', '-y': 'lamp'}, skip='-z')
    m.tube((w / 2 - 0.15, 0, d / 2 + 0.08), (w / 2 - 0.15, h, d / 2 + 0.08), 0.05, 'rust', 6)


def shaft(m, w, d, top, tile):
    """The wall below a roof extension, dropping out of sight."""
    for k, t in enumerate((1.0, 0.85, 0.65, 0.45)):
        m.box((0, top - 2 - k * 4, 0), (w, 4, d), tile, skip='-y -z' if k else '-y -z', tint=t, scale=4)


def annex_stairs(m):
    stair_house(m, tile='mosaic')
    shaft(m, 2.6, 3.2, 0, 'mosaic')


def annex_ac(m):
    shaft(m, 2.4, 6, -0.9, 'concrete')
    m.box((0, -0.86, 0), (2.6, 0.1, 6.2), 'concrete_dark', skip='-y', scale=4)
    for z in (-2, 0, 2):
        m.place = Matrix.Translation((0.1, -0.8, z))
        ac_unit(m, top=False)
    m.place = Matrix.Translation((-0.85, -0.8, 0))
    pipes(m)
    m.place = Matrix()


def annex_tank(m):
    shaft(m, 2.6, 2.6, -0.6, 'concrete')
    m.box((0, -0.55, 0), (2.8, 0.12, 2.8), 'concrete_dark', skip='-y')
    m.place = Matrix.Translation((0, -0.5, 0)) @ Matrix.Scale(1.15, 4)
    tank_round(m, 16)
    m.place = Matrix()


def sign_mast(m):
    """Holds a tall neon sign 1.5 m wide, reaching from 1.2 m to 4.6 m above the roof edge."""
    m.tube((0, -0.6, 0), (0, 4.9, 0), 0.07, 'dark_metal', 8, caps='b')
    for y in (1.3, 4.5):
        m.box((0, y, 0.06), (1.5, 0.06, 0.06), 'galvanised')
    m.box((0, 0.3, 0), (0.3, 0.3, 0.3), 'dark_metal')


# ------------------------------------------------------------------ buildings
# Every building is a list of wall pieces for the side facing the runner and the side facing the street.
B, R, M, C, G, P, S, K = WALLS
BUILDINGS = [
    ((10, 80, 10), [B, S, B], [C, B, B]),
    ((14, 95, 12), [C, R, R, C], [R, R, R, C]),
    ((8, 70, 14), [P, C], [P, P, C, P]),
    ((16, 110, 14), [G, G, S, G, G], [G, G, G, G]),
    ((12, 85, 10), [M, M, S, M], [M, M, C]),
    ((18, 120, 16), [K, K, R, R, K], [K, R, R, R, K]),
]
TRIM = ['concrete', 'concrete_dark', 'white_paint', 'dark_metal', 'concrete', 'galvanised']


def relief(m, name, x, width, out, top, along_x, sign, n):
    """Balconies, air conditioners, fins and landings standing out from one strip of wall."""
    def put(a, y, depth, size, tile, **kw):
        w, h = size
        if along_x:
            m.box((a, y, out + depth / 2), (w, h, depth), tile, skip='-z', **kw)
        else:
            skip, face = ('-x', '+x') if sign > 0 else ('+x', '-x')
            if 'faces' in kw:
                kw['faces'] = {face: kw['faces']['+z']}
            m.box((sign * (out + depth / 2), y, a), (depth, h, w), tile, skip=skip, **kw)
    for f in range(n):
        y = top - f * STOREY
        if name == B:
            put(x, y - STOREY + 0.5, 0.95, (width - 0.12, 1.05), TRIM[2] if f % 3 else 'concrete')
        elif name == P and f % 2 == 0:
            put(x + width * 0.22, y - 2.55, 0.42, (0.8, 0.62), 'white_paint', faces={'+z': 'fan'})
        elif name == S:
            put(x, y - STOREY + 0.1, 0.8, (width * 0.8, 0.12), 'dark_metal')
            put(x, y - STOREY + 1.0, 0.8, (width * 0.8, 0.06), 'rust')
        elif name == M and f % 2:
            put(x, y - 0.35, 0.5, (width * 0.62, 0.1), 'blue_paint')
    if name in (G, R, K):
        put(x + width / 2, top - n * STOREY / 2, 0.28, (0.2, n * STOREY), 'galvanised' if name != K else 'dark_metal', scale=4)
    if name == C:
        put(x - width * 0.3, top - n * STOREY / 2, 0.16, (0.16, n * STOREY), 'rust', scale=4)


def building(m, k, near):
    (w, h, d), front, street = BUILDINGS[k]
    top, bottom = h / 2, -h / 2
    m.wall((-w / 2, 0, d / 2), (1, 0, 0), w, front, top, bottom)
    m.wall((w / 2, 0, d / 2), (0, 0, -1), d, street, top, bottom)
    m.wall((-w / 2, 0, -d / 2), (0, 0, 1), d, street[::-1], top, bottom)
    if not near:
        m.wall_box((0, top + 0.3, 0), (w + 0.3, 0.7, d + 0.3))
        m.wall_box((w * 0.18, top + 1.9, 0), (3, 2.8, 3.4))
        m.wall_box((-w * 0.25, top + 1.5, d * 0.1), (1.8, 2.2, 1.8), 'plaster')
        return
    for (x, z, sx, sz) in ((0, d / 2, w + 0.5, 0.35), (w / 2, 0, 0.35, d), (-w / 2, 0, 0.35, d), (0, -d / 2, w + 0.5, 0.35)):
        m.box((x, top + 0.25, z), (sx, 1.1, sz), TRIM[k], skip='-y', scale=4)
    for x in (-0.25, 0.25):
        for z in (-0.25, 0.25):
            m.box((x * w, top + 0.05, z * d), (w / 2, 0.04, d / 2), 'tar', skip='-x +x -y -z +z', scale=4)
    n = 7  # storeys with balconies; further down they are out of sight
    bw = w / len(front)
    for c, name in enumerate(front):
        relief(m, name, -w / 2 + bw * (c + 0.5), bw, d / 2, top, True, 1, n)
    bd = d / len(street)
    for s in (-1, 1):
        for c, name in enumerate(street):
            relief(m, name, d / 2 - bd * (c + 0.5), bd, w / 2, top, False, s, n)

    def put(x, z, fn, turn=0, **kw):
        m.place = Matrix.Translation((x * w, top + 0.07, z * d)) @ Matrix.Rotation(turn, 4, 'Y')
        fn(m, **kw)
        m.place = Matrix()
    put(0.18, -0.12, stair_house, tile=('concrete', 'mosaic')[k % 2])
    put(-0.27, 0.12, (lambda q: tank_round(q, 10, simple=True)) if k % 2 else (lambda q: tank_panel(q, simple=True)))
    put(0.28, 0.32, ac_unit, top=False)
    if w > 11:
        put(-0.05, 0.34, ac_unit, top=False)
    put(-0.3, -0.33, antenna, simple=True)


def roof_block(m, length, side, front):
    """The building under the runner. Nobody sees its back or its top."""
    w, h = 10, 90
    bays = round(length / STOREY)
    m.wall((-w / 2, 0, length / 2), (1, 0, 0), w, front, h / 2, -h / 2)
    m.wall((w / 2, 0, length / 2), (0, 0, -1), length, [side[i % len(side)] for i in range(bays)], h / 2, -h / 2)
    m.wall((-w / 2, 0, -length / 2), (0, 0, 1), length, [side[i % len(side)] for i in range(bays)], h / 2, -h / 2)
    m.box((0, h / 2 - 0.5, length / 2 + 0.1), (w + 0.4, 0.8, 0.3), 'concrete', skip='-z', scale=4)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = [material('kit', 'kit', OUT), material('wall', 'wall', OUT)]
    objects = []

    def make(name, fn, *args, ground=False, **kw):
        m = Model(name, NAMES, WALLS, FLOORS)
        fn(m, *args, **kw)
        objects.append(m.finish(mats, ground))
    for fn in (ac_unit, duct_run, tank_round, tank_panel, sign_frame, parapet, railing, pipes, vent_box, vent_round, crates, antenna):
        make(fn.__name__, fn, ground=True)
    for fn in (annex_stairs, annex_ac, annex_tank, sign_mast):
        make(fn.__name__, fn)
    for k in range(len(BUILDINGS)):
        make(f'near_{k}', building, k, True)
        make(f'far_{k}', building, k, False)
    make('roof_45', roof_block, 45, [B, B, C], [B, S, B])
    make('roof_65', roof_block, 65, [R, R, R, C], [R, R, R])
    make('roof_85', roof_block, 85, [M, M, P, C], [M, S, M])
    export(objects, OUT, os.path.join(HERE, 'tokyo_kit.blend'))


if __name__ == '__main__':
    main()
