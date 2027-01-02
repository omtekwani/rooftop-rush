"""Models, rigs and animates Ren in Blender, then exports one skinned mesh for the game.

Run with Blender's Python: `pip install bpy numpy pillow`, then `python build.py`.
Coordinates are in game space: x right, y up, metres. Ren faces -z, so the bag is on +z.
Every bone is lined up with the world axes, so a rotation means the same thing for each one:
+x swings a hanging limb forwards, and -x bends a knee.
"""
import math
import os
import sys

import bpy  # first: it makes bmesh and mathutils available
import bmesh
from mathutils import Matrix, Quaternion, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '../../public/avatars/ren'))
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
sys.path.insert(0, HERE)
from moves import ARM_DOWN, CLIPS, FPS  # noqa: E402

# Colour zones, in the order the game's palette uses (see ZONES in src/ren.js).
ZONES = ['jacket', 'jacketDark', 'pants', 'pantsDark', 'skin', 'hair', 'bag', 'bagAccent',
         'strap', 'band', 'shoes', 'shoeAccent', 'white', 'dark', 'iris', 'mouth']

S = Vector((0.20, 1.28, 0.0))
ARM = Vector((math.sin(ARM_DOWN), -math.cos(ARM_DOWN), 0))
ELBOW, WRIST = S + ARM * 0.25, S + ARM * 0.47
# name: (parent, position, end of the limb it moves)
BONES = {
    'root': (None, (0, 0, 0), (0, 0.1, 0)),
    'hips': ('root', (0, 0.84, 0), (0, 0.74, 0)),
    'spine': ('hips', (0, 0.92, 0), (0, 1.08, 0)),
    'chest': ('spine', (0, 1.08, 0), (0, 1.34, 0)),
    'head': ('chest', (0, 1.40, 0), (0, 1.70, 0)),
}
for side, sx in (('L', -1), ('R', 1)):
    def at(v, sx=sx):
        return (v[0] * sx, v[1], v[2])
    BONES[f'arm{side}'] = ('chest', at(S), at(ELBOW))
    BONES[f'fore{side}'] = (f'arm{side}', at(ELBOW), at(WRIST))
    BONES[f'hand{side}'] = (f'fore{side}', at(WRIST), at(WRIST + ARM * 0.1))
    BONES[f'leg{side}'] = ('hips', at((0.095, 0.82, 0)), at((0.105, 0.45, 0)))
    BONES[f'shin{side}'] = (f'leg{side}', at((0.105, 0.45, 0)), at((0.105, 0.10, 0)))
    BONES[f'foot{side}'] = (f'shin{side}', at((0.105, 0.10, 0)), at((0.105, 0.04, -0.12)))
    for k in range(3):
        BONES[f'ribbon{side}{k}'] = ('head' if k == 0 else f'ribbon{side}{k - 1}',
                                     at((0.02, 1.60, 0.17 + k * 0.11)), at((0.02, 1.60, 0.28 + k * 0.11)))

low_parts, high_parts = [], []


# ------------------------------------------------------------------ shapes
def loft(bm, rings, seg=16, caps=True):
    """Skin over a list of (centre, half width, half depth, across, out) ovals."""
    loops = []
    for c, a, b, u, w in rings:
        loops.append([bm.verts.new(Vector(c) + Vector(u) * a * math.cos(t) + Vector(w) * b * math.sin(t))
                      for t in (k / seg * math.tau for k in range(seg))])
    for r0, r1 in zip(loops, loops[1:]):
        for k in range(seg):
            bm.faces.new([r0[k], r0[(k + 1) % seg], r1[(k + 1) % seg], r1[k]])
    if caps:
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])


def limb(bm, points, seg=14, flat=1.0, out=(0, 0, 1)):
    """A tube through (position, radius) points. flat below 1 squashes it along `out`."""
    pts = [Vector(p) for p, _ in points]
    rings = []
    for i, (_, r) in enumerate(points):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        w = (Vector(out) - d * Vector(out).dot(d)).normalized()
        rings.append((pts[i], r, r * flat, d.cross(w), w))
    loft(bm, rings, seg)


def oval(bm, centre, radii, seg=16, rings=10, rot=None):
    m = Matrix.Translation(centre) @ (rot or Matrix()) @ Matrix.Diagonal((*radii, 1))
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1, matrix=m)


def slab(bm, centre, size, bevel=0.01, rot=None, segments=1):
    b = bmesh.new()
    bmesh.ops.create_cube(b, size=1, matrix=Matrix.Diagonal((*size, 1)))
    if bevel:
        bmesh.ops.bevel(b, geom=list(b.edges), offset=bevel, segments=segments, profile=0.6, affect='EDGES')
    m = Matrix.Translation(centre) @ (rot or Matrix())
    vs = {v: bm.verts.new(m @ v.co) for v in b.verts}
    for f in b.faces:
        bm.faces.new([vs[v] for v in f.verts])
    b.free()


def turn(axis, angle):
    return Matrix.Rotation(angle, 4, axis)


def mirror(fn):
    for side, sx in (('L', -1), ('R', 1)):
        fn(side, sx)


# ------------------------------------------------------------------ turning shapes into parts
def weights_for(co, bones):
    """Blend between nearby bones, so cloth bends smoothly around a joint."""
    if len(bones) == 1:
        return {bones[0]: 1.0}
    found = {}
    for b in bones:
        _, a, e = BONES[b]
        a, e = Vector(a), Vector(e)
        d = e - a
        t = max(0, min(1, (co - a).dot(d) / d.length_squared))
        gap = (co - a - d * t).length
        if b in ('spine', 'chest') and len(bones) > 2:  # the ribs are wide: don't let a raised arm pull them along
            gap = max(0.02, gap - 0.12)
        found[b] = 1 / (0.0004 + gap * gap) ** 3
    top = sorted(found.items(), key=lambda kv: -kv[1])[:4]
    total = sum(w for _, w in top)
    return {b: w / total for b, w in top if w / total > 0.01}


def make_object(name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def apply(obj, kind, **settings):
    mod = obj.modifiers.new(kind, kind)
    for k, v in settings.items():
        setattr(mod, k, v)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def part(name, bm, zone, bones, soft=0, folds=None, smooth=True, voxel=0.011, relax=4):
    """soft = triangle count: fuse the shapes like cloth or skin, and bake the fine folds."""
    obj = make_object(name, bm)
    if soft:
        apply(obj, 'REMESH', mode='VOXEL', voxel_size=voxel)
        apply(obj, 'SMOOTH', factor=0.5, iterations=relax)
        high = obj.copy()
        high.data = obj.data.copy()
        bpy.context.collection.objects.link(high)
        apply(high, 'SUBSURF', levels=1)
        for o, fine in ((obj, False), (high, True)):
            if folds:
                shift = [v.normal * folds(v.co, fine) for v in o.data.vertices]
                for v, s in zip(o.data.vertices, shift):
                    v.co += s
        count = sum(len(p.vertices) - 2 for p in obj.data.polygons)
        apply(obj, 'DECIMATE', ratio=min(1, soft / count), use_symmetry=True, symmetry_axis='X')
    else:
        high = obj.copy()
        high.data = obj.data.copy()
        bpy.context.collection.objects.link(high)
    groups = {}
    for v in obj.data.vertices:
        for b, w in weights_for(v.co, bones).items():
            groups.setdefault(b, obj.vertex_groups.new(name=b) if b not in obj.vertex_groups else obj.vertex_groups[b])
            groups[b].add([v.index], w, 'REPLACE')
    for o in (obj, high):
        for p in o.data.polygons:
            p.use_smooth = smooth
    zones = obj.data.uv_layers.new(name='Zone')
    u = (ZONES.index(zone) + 0.5) / len(ZONES)
    for loop in zones.data:
        loop.uv = (u, 0.5)
    low_parts.append(obj)
    high_parts.append(high)
    return obj


def cloth(scale, amount, rings):
    """Folds: loose creases everywhere, plus tight ones bunched around the given heights."""
    def fold(co, fine):
        d = noise.noise(co * scale) * amount
        for centre, spread, depth, every in rings:
            near = math.exp(-((co.y - centre) / spread) ** 2)
            wave = math.sin((co.y + 0.35 * abs(co.x) + 0.02 * noise.noise(co * 9)) * math.tau / every)
            d += near * depth * wave
        if fine:
            d += noise.noise(co * 46) * 0.0011 + noise.noise(co * 120) * 0.0004
        return d
    return fold


X, Z = (1, 0, 0), (0, 0, 1)


def body():
    # Jacket: a loose bomber, fused with its sleeves.
    bm = bmesh.new()
    loft(bm, [((0, y, z), a, b, X, Z) for y, a, b, z in (
        (0.83, 0.165, 0.120, 0.0), (0.87, 0.196, 0.146, 0.0), (0.95, 0.200, 0.150, 0.0), (1.06, 0.202, 0.145, 0.0),
        (1.17, 0.212, 0.145, 0.0), (1.265, 0.200, 0.135, 0.004), (1.325, 0.150, 0.115, 0.008), (1.37, 0.095, 0.095, 0.01))], 28)
    mirror(lambda s, sx: limb(bm, [(Vector((p.x * sx, p.y, p.z)), r) for p, r in (
        (S + Vector((-0.060, 0.012, 0)), 0.060), (S + Vector((-0.012, -0.010, 0)), 0.086), (S + ARM * 0.10, 0.084), (ELBOW, 0.076), (S + ARM * 0.36, 0.074),
        (S + ARM * 0.42, 0.070), (S + ARM * 0.45, 0.050))], 18))
    arms = ['armL', 'armR', 'foreL', 'foreR']
    part('jacket', bm, 'jacket', ['spine', 'chest', *arms], soft=1950,
         folds=cloth(11, 0.015, ((0.90, 0.05, 0.006, 0.040), (1.10, 0.06, 0.004, 0.055))))
    bm = bmesh.new()
    loft(bm, [((0, y, 0), a, b, X, Z) for y, a, b in ((0.795, 0.172, 0.126), (0.80, 0.182, 0.135), (0.845, 0.184, 0.137), (0.855, 0.170, 0.125))], 20)
    part('hem', bm, 'jacketDark', ['spine'])
    # Stand-up collar with a dark lining.
    for name, zone, grow, top in (('collar', 'jacket', 0.0, 1.425), ('lining', 'dark', -0.012, 1.43)):
        bm = bmesh.new()
        loft(bm, [((0, y, z), a + grow, b + grow, X, Z) for y, a, b, z in (
            (1.33, 0.120, 0.112, 0.008), (1.37, 0.108, 0.108, 0.012), (top, 0.112, 0.112, 0.016), (top - 0.004, 0.100, 0.100, 0.016), (1.37, 0.092, 0.092, 0.012))], 14)
        part(name, bm, zone, ['chest'])
    # Open front with the black T-shirt showing, and a zip on each edge.
    bm = bmesh.new()
    loft(bm, [((0, y, z), a, 0.012, X, Z) for y, a, z in ((0.86, 0.022, -0.147), (1.0, 0.034, -0.150), (1.17, 0.050, -0.146), (1.28, 0.066, -0.130), (1.36, 0.070, -0.095))], 10)
    part('shirt', bm, 'dark', ['spine', 'chest'])

    def trim(s, sx):
        bm = bmesh.new()
        limb(bm, [((sx * x, y, z), 0.008) for x, y, z in ((0.026, 0.84, -0.150), (0.038, 1.0, -0.158), (0.054, 1.17, -0.153), (0.070, 1.28, -0.136), (0.078, 1.36, -0.098))], 6)
        part(f'zip{s}', bm, 'strap', ['spine', 'chest'])
        bm = bmesh.new()
        for p, r in ((0.435, 0.060), (0.463, 0.056)):
            c = S + ARM * p
            limb(bm, [((c.x * sx, c.y, 0), r)] + [(((c + ARM * 0.028).x * sx, (c + ARM * 0.028).y, 0), r * 0.95)], 16)
        part(f'cuff{s}', bm, 'jacketDark', [f'fore{s}'])
        # Dark flashes on the upper arm, as in the artwork.
        bm = bmesh.new()
        for p in (0.075, 0.115):
            c = S + ARM * p + Vector((0.058, 0.058, 0.012))
            slab(bm, (c.x * sx, c.y, c.z), (0.020, 0.024, 0.075), 0.006, turn('Z', -sx * ARM_DOWN))
        part(f'flash{s}', bm, 'strap', [f'arm{s}'])
        bm = bmesh.new()
        slab(bm, (sx * 0.118, 0.965, -0.140), (0.095, 0.085, 0.022), 0.008, turn('Y', sx * 0.28))
        slab(bm, (sx * 0.118, 1.165, -0.138), (0.085, 0.060, 0.022), 0.008, turn('Y', sx * 0.28))
        part(f'pocket{s}', bm, 'jacketDark', ['spine', 'chest'])
        hand(s, sx)
        foot(s, sx)
    mirror(trim)

    # Cargo trousers.
    bm = bmesh.new()
    loft(bm, [((0, y, 0), a, b, X, Z) for y, a, b in ((0.70, 0.10, 0.09), (0.76, 0.165, 0.122), (0.82, 0.170, 0.125), (0.87, 0.155, 0.115))], 24)
    mirror(lambda s, sx: limb(bm, [((sx * x, y, z), r) for x, y, z, r in (
        (0.085, 0.80, 0, 0.090), (0.093, 0.72, 0, 0.101), (0.100, 0.58, 0, 0.092), (0.105, 0.46, -0.004, 0.083), (0.106, 0.34, 0.008, 0.084),
        (0.106, 0.22, 0.006, 0.080), (0.105, 0.155, 0.002, 0.074), (0.105, 0.125, 0, 0.056))], 18))
    part('trousers', bm, 'pants', ['hips', 'legL', 'legR', 'shinL', 'shinR'], soft=1450,
         folds=cloth(10, 0.014, ((0.46, 0.05, 0.005, 0.040), (0.19, 0.06, 0.008, 0.038), (0.70, 0.05, 0.004, 0.050))))

    def leg_trim(s, sx):
        bm = bmesh.new()
        slab(bm, (sx * 0.192, 0.565, 0.005), (0.030, 0.140, 0.115), 0.010, turn('Z', sx * 0.03))
        slab(bm, (sx * 0.200, 0.625, 0.005), (0.026, 0.040, 0.123), 0.008, turn('Z', sx * 0.03))
        part(f'cargo{s}', bm, 'pantsDark', [f'leg{s}'])
        bm = bmesh.new()
        limb(bm, [((sx * 0.105, 0.145, 0), 0.062), ((sx * 0.105, 0.105, 0), 0.055)], 14)
        part(f'ankle{s}', bm, 'pantsDark', [f'shin{s}'])
    mirror(leg_trim)


def hand(s, sx):
    bm = bmesh.new()
    side = Vector((ARM.y, -ARM.x, 0)) * -1  # towards the back of the hand

    def p(along, across, up):
        v = WRIST + ARM * along + Z3 * across + side * up
        return Vector((v.x * sx, v.y, v.z))
    limb(bm, [(p(-0.03, 0, 0), 0.030), (p(0.02, 0, 0), 0.032)], 10)
    limb(bm, [(p(0.005, 0, 0), 0.030), (p(0.035, 0, 0), 0.043), (p(0.070, 0, 0), 0.042), (p(0.082, 0, 0), 0.032)], 12, flat=0.6, out=(side.x * sx, side.y, 0))
    for k in range(4):  # loosely curled fingers
        z = -0.032 + k * 0.021
        long = (0.030, 0.036, 0.034, 0.026)[k]
        limb(bm, [(p(0.070, z, 0.002), 0.0125), (p(0.072 + long, z, -0.006), 0.0120), (p(0.074 + long, z, -0.030), 0.0115), (p(0.054 + long, z, -0.042), 0.0095)], 8)
    limb(bm, [(p(0.018, -0.030, -0.004), 0.0150), (p(0.045, -0.052, -0.014), 0.0130), (p(0.072, -0.050, -0.026), 0.0105)], 8)
    part(f'hand{s}', bm, 'skin', [f'hand{s}'], soft=340, voxel=0.0055, relax=2)


Z3 = Vector((0, 0, 1))


def foot(s, sx):
    x = 0.105 * sx
    bm = bmesh.new()
    limb(bm, [((x, 0.135, 0.022), 0.046), ((x, 0.085, 0.018), 0.050), ((x, 0.06, 0.0), 0.050)], 14)
    oval(bm, (x, 0.062, 0.030), (0.050, 0.046, 0.060))
    oval(bm, (x, 0.066, -0.040), (0.051, 0.042, 0.075))
    oval(bm, (x + sx * 0.003, 0.052, -0.110), (0.056, 0.036, 0.066))
    part(f'shoe{s}', bm, 'shoes', [f'foot{s}'], soft=320, voxel=0.008, relax=3)
    bm = bmesh.new()
    outline = [(0.0, 0.098), (0.038, 0.088), (0.050, 0.05), (0.047, -0.01), (0.060, -0.09), (0.054, -0.15), (0.028, -0.182), (0.0, -0.188)]
    pts = outline + [(-a * 0.94, z) for a, z in outline[-2:0:-1]]
    rows = [[bm.verts.new((x + sx * a * g, y + (0.014 if z < -0.15 else 0) * (1 - g * 0 if y < 0.01 else 0.4), z * g)) for a, z in pts]
            for y, g in ((0.000, 0.93), (0.006, 1.0), (0.032, 1.02), (0.038, 0.97))]
    for r0, r1 in zip(rows, rows[1:]):
        for k in range(len(pts)):
            bm.faces.new([r0[k], r0[(k + 1) % len(pts)], r1[(k + 1) % len(pts)], r1[k]])
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    part(f'sole{s}', bm, 'white', [f'foot{s}'])
    bm = bmesh.new()
    slab(bm, (x, 0.088, 0.078), (0.052, 0.070, 0.030), 0.010)
    for side in (-1, 1):
        slab(bm, (x + side * 0.047, 0.066, -0.015), (0.016, 0.034, 0.085), 0.006, turn('X', 0.25))
    slab(bm, (x, 0.100, -0.062), (0.050, 0.014, 0.075), 0.006, turn('X', -0.42))
    part(f'stripe{s}', bm, 'shoeAccent', [f'foot{s}'])


def head():
    bm = bmesh.new()
    oval(bm, (0, 1.585, 0.010), (0.130, 0.140, 0.145), 20, 14)
    oval(bm, (0, 1.500, -0.040), (0.098, 0.092, 0.092), 16, 10)
    oval(bm, (0, 1.440, -0.078), (0.045, 0.030, 0.036), 12, 8)
    limb(bm, [((0, 1.505, -0.128), 0.010), ((0, 1.492, -0.146), 0.016), ((0, 1.482, -0.140), 0.012)], 8)
    for sx in (-1, 1):
        oval(bm, (sx * 0.020 - 0.0, 1.486, -0.130), (0.011, 0.009, 0.012), 8, 6)
        oval(bm, (sx * 0.132, 1.545, 0.015), (0.016, 0.036, 0.025), 12, 8, turn('Y', sx * 0.35))
    limb(bm, [((0, 1.34, 0.012), 0.062), ((0, 1.40, 0.008), 0.056), ((0, 1.47, 0.004), 0.060)], 14)
    part('face', bm, 'skin', ['head'], soft=900, voxel=0.0075, relax=3)
    for sx, s in ((-1, 'L'), (1, 'R')):
        out = turn('Y', -sx * 0.30)
        for name, zone, c, r in (('eye', 'white', (0.048, 1.540, -0.1200), (0.029, 0.0215, 0.009)),
                                 ('iris', 'iris', (0.046, 1.540, -0.1275), (0.0155, 0.0185, 0.005)),
                                 ('pupil', 'dark', (0.0455, 1.540, -0.1320), (0.0080, 0.0100, 0.003)),
                                 ('lash', 'dark', (0.049, 1.5605, -0.1235), (0.032, 0.0050, 0.009))):
            bm = bmesh.new()
            oval(bm, (c[0] * sx, c[1], c[2]), r, 10, 4 if name == 'lash' else 5, out)
            part(name + s, bm, zone, ['head'])
        bm = bmesh.new()
        limb(bm, [((sx * 0.022, 1.576, -0.138), 0.005), ((sx * 0.052, 1.587, -0.133), 0.006), ((sx * 0.082, 1.578, -0.113), 0.003)], 6)
        part('brow' + s, bm, 'hair', ['head'])
    # A confident grin: dark mouth with a row of teeth.
    for name, zone, out, thick in (('smile', 'mouth', 0.0, 0.0125), ('teeth', 'white', 0.0030, 0.0095)):
        bm = bmesh.new()
        limb(bm, [((x, 1.452 + 17 * x * x, -0.128 - out + 13 * x * x), thick * (1 - (abs(x) / 0.041) ** 3)) for x in (-0.038, -0.022, 0, 0.022, 0.038)], 6, flat=0.7)
        part(name, bm, zone, ['head'])

    # Hair: a close cap under layers of swept spikes.
    bm = bmesh.new()
    oval(bm, (0, 1.628, 0.018), (0.140, 0.124, 0.152), 14, 9)
    oval(bm, (0, 1.560, 0.075), (0.118, 0.098, 0.088), 12, 7)
    part('haircap', bm, 'hair', ['head'])
    bm = bmesh.new()

    def spike(around, up, length, width, sweep):
        """around: 0 is the back of the head, going round to the forehead at pi."""
        d = Vector((math.sin(around) * math.cos(up), math.sin(up), math.cos(around) * math.cos(up)))
        base = Vector((0, 1.620, 0.018)) + Vector((d.x * 0.120, d.y * 0.105, d.z * 0.130))
        # Tufts leave the head outwards, then curl sideways and a little forwards.
        bend = Vector((math.sin(around + sweep) * 0.8, 0.30, math.cos(around + sweep) * 0.8 - 0.25))
        p1 = base + d * length * 0.42
        tip = p1 + (d * 0.25 + bend).normalized() * length * 0.95
        limb(bm, [(base, width), (p1, width * 0.78), ((p1 + tip) / 2 + d * 0.010, width * 0.44), (tip, width * 0.03)], 5, flat=0.60, out=d.cross(Vector((0.1, 1, 0.2))))
    for up, n, length, width, off in ((0.28, 13, 0.088, 0.050, 0.0), (0.64, 11, 0.104, 0.054, 0.25), (1.04, 7, 0.108, 0.056, 0.1), (1.42, 3, 0.100, 0.054, 0.4)):
        for k in range(n):
            j = noise.noise(Vector((k * 3.7, up * 9, 1.3)))
            a = k / n * math.tau + off + j * 0.25
            front = max(0, -math.cos(a))
            spike(a, up + j * 0.10 + front * (0.28 if up < 0.5 else 0), length * (1 + j * 0.45) * (1 - front * 0.15), width, (0.9, -0.7, 0.35)[k % 3])
    for k in range(7):  # the nape, pointing down
        a = (k - 3) * 0.34
        c = Vector((math.sin(a) * 0.112, 1.545, 0.045 + math.cos(a) * 0.100))
        limb(bm, [(c, 0.032), (c + Vector((math.sin(a) * 0.012, -0.045, 0.014)), 0.022), (c + Vector((math.sin(a) * 0.022, -0.085, 0.026)), 0.001)], 6, flat=0.6, out=(math.sin(a), 0, math.cos(a)))
    for sx in (-1, 1):
        limb(bm, [((sx * 0.131, 1.575, -0.045), 0.020), ((sx * 0.131, 1.530, -0.052), 0.013), ((sx * 0.126, 1.495, -0.054), 0.001)], 6, flat=0.5, out=(1, 0, 0))
    part('hair', bm, 'hair', ['head'])

    # Headband, knot and ribbons.
    bm = bmesh.new()
    tilt = 0.10
    loft(bm, [((0, 1.608 + y, 0.014), a, a * 1.085, X, Vector((0, -tilt, 1)).normalized()) for y, a in (
        (-0.020, 0.136), (-0.022, 0.146), (-0.012, 0.1495), (0.014, 0.1495), (0.022, 0.146), (0.020, 0.136))], 22, caps=False)
    part('band', bm, 'band', ['head'])
    bm = bmesh.new()
    slab(bm, (0, 1.595, 0.178), (0.040, 0.040, 0.028), 0.011)
    for sx in (-1, 1):
        oval(bm, (sx * 0.042, 1.602, 0.180), (0.034, 0.019, 0.010), 8, 5, turn('Z', sx * 0.35))
    part('knot', bm, 'band', ['head'])

    def ribbon(s, sx):
        bm = bmesh.new()
        rows = []
        for k in range(10):
            z = 0.170 + k * 0.0365
            w = 0.021 + 0.004 * math.sin(k * 0.9) + k * 0.0006
            x = sx * 0.020
            notch = 0.018 if k == 9 else 0
            rows.append([bm.verts.new(p) for p in ((x - w, 1.600, z + notch), (x, 1.6035, z - notch), (x + w, 1.600, z + notch), (x, 1.5965, z - notch))])
        for r0, r1 in zip(rows, rows[1:]):
            for k in range(4):
                bm.faces.new([r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]])
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1])
        part(f'ribbon{s}', bm, 'band', [f'ribbon{s}{k}' for k in range(3)])
    mirror(ribbon)


def bag():
    c = Vector((0, 1.105, 0.262))
    bm = bmesh.new()
    slab(bm, c + Vector((0, 0.045, 0)), (0.390, 0.300, 0.200), 0.030, segments=3)
    part('bag', bm, 'bag', ['chest'])
    bm = bmesh.new()
    slab(bm, c + Vector((0, -0.145, 0)), (0.398, 0.110, 0.208), 0.026, segments=2)
    for sx in (-1, 1):
        slab(bm, c + Vector((sx * 0.200, -0.090, 0)), (0.040, 0.170, 0.140), 0.014)
    part('bagbase', bm, 'bagAccent', ['chest'])
    bm = bmesh.new()
    slab(bm, c + Vector((0, 0.180, 0.004)), (0.404, 0.046, 0.214), 0.016)
    slab(bm, c + Vector((0, 0.020, 0.098)), (0.230, 0.150, 0.026), 0.012)
    part('baglid', bm, 'bag', ['chest'])
    bm = bmesh.new()
    slab(bm, c + Vector((0, 0.154, 0.002)), (0.406, 0.012, 0.216), 0.004)
    slab(bm, c + Vector((0, -0.090, 0.002)), (0.408, 0.014, 0.216), 0.005)
    for sx in (-1, 1):
        for z in (-0.088, 0.088):
            slab(bm, c + Vector((sx * 0.184, 0.030, z * 1.05)), (0.014, 0.250, 0.014), 0.004)
        slab(bm, c + Vector((sx * 0.060, 0.098, 0.112)), (0.016, 0.016, 0.006), 0.002)
    slab(bm, c + Vector((0, 0.085, 0.1105)), (0.200, 0.008, 0.006), 0.002)
    limb(bm, [(c + Vector(v), 0.011) for v in ((-0.060, 0.200, -0.050), (-0.055, 0.238, -0.050), (0, 0.250, -0.050), (0.055, 0.238, -0.050), (0.060, 0.200, -0.050))], 5)
    part('bagtrim', bm, 'strap', ['chest'])
    bm = bmesh.new()
    slab(bm, c + Vector((0, -0.040, 0.1125)), (0.190, 0.014, 0.006), 0.002)
    slab(bm, c + Vector((0, -0.150, 0.106)), (0.300, 0.020, 0.006), 0.002)
    part('reflector', bm, 'white', ['chest'])

    def strap(s, sx):
        bm = bmesh.new()
        limb(bm, [((sx * x, y, z), 0.026) for x, y, z in (
            (0.105, 1.270, 0.165), (0.112, 1.335, 0.110), (0.118, 1.362, 0.030), (0.122, 1.335, -0.070), (0.128, 1.255, -0.140),
            (0.135, 1.130, -0.158), (0.150, 1.010, -0.140), (0.190, 0.950, -0.060), (0.205, 0.930, 0.050), (0.180, 0.930, 0.160))], 8, flat=0.34, out=(0, 0.6, -1))
        part(f'strap{s}', bm, 'strap', ['chest'])
    mirror(strap)


# ------------------------------------------------------------------ rig and moves
def rig():
    arm = bpy.data.objects.new('Ren', bpy.data.armatures.new('Ren'))
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, pos, _) in BONES.items():
        b = arm.data.edit_bones.new(name)
        b.head = TO_BLENDER @ Vector(pos)
        b.tail = b.head + Vector((0, 0, 0.06))  # straight up, so bone axes match game axes
        b.roll = 0
        if parent:
            b.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def animate(arm):
    arm.animation_data_create()
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    for name, clip in CLIPS.items():
        action = bpy.data.actions.new(name)
        arm.animation_data.action = action
        last = {}
        frames = round(clip.seconds * FPS)
        for f in range(frames + 1):
            turns, lift = clip.at(f / frames)
            for bone, q in turns.items():
                q = Quaternion(q)
                if bone in last and last[bone].dot(q) < 0:
                    q.negate()
                last[bone] = q
                pb = arm.pose.bones[bone]
                pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=f)
            pb = arm.pose.bones['root']
            pb.location = lift
            pb.keyframe_insert('location', frame=f)
        track = arm.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, action)
        arm.animation_data.action = None
        for pb in arm.pose.bones:
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)


def join(objects, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = obj.data.name = name
    return obj


def bake(low, high):
    """Folds and contact shading from the detailed model, painted onto the light one."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.world = bpy.data.worlds.new('World')
    sc.world.light_settings.distance = 0.35
    mat = bpy.data.materials.new('ren')
    mat.use_nodes = True
    low.data.materials.clear()
    low.data.materials.append(mat)
    for p in low.data.polygons:
        p.material_index = 0
    nodes = mat.node_tree.nodes
    images = {}
    for kind, size in (('NORMAL', 1024), ('AO', 1024)):
        img = bpy.data.images.new(f'ren_{kind.lower()}', size, size)
        img.colorspace_settings.name = 'Non-Color'
        node = nodes.new('ShaderNodeTexImage')
        node.image = img
        nodes.active = node
        bpy.ops.object.select_all(action='DESELECT')
        high.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.012, max_ray_distance=0.03, margin=6)
        images[kind] = img
    return images


def save_sheets(images):
    import numpy as np
    from PIL import Image
    for kind, img in images.items():
        w, h = img.size
        a = np.empty(w * h * 4, 'f4')
        img.pixels.foreach_get(a)
        a = a.reshape(h, w, 4)[::-1, :, :3]
        if kind == 'AO':
            a = 0.12 + 0.88 * a
        out = Image.fromarray((a.clip(0, 1) * 255 + 0.5).astype('uint8'))
        size = 1024 if kind == 'NORMAL' else 512
        out.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, f'ren_{kind.lower()}.webp'), quality=86, method=6)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    body()
    head()
    bag()
    for o in low_parts:
        print(f'{o.name:12s} {sum(len(p.vertices) - 2 for p in o.data.polygons):6d}')
    low, high = join(low_parts, 'ren'), join(high_parts, 'ren_detail')
    for o in (low, high):
        o.data.transform(TO_BLENDER)
    print('triangles', sum(len(p.vertices) - 2 for p in low.data.polygons))
    low.data.uv_layers.active = low.data.uv_layers.new(name='Sheet')
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    save_sheets(bake(low, high))
    bpy.data.objects.remove(high)
    arm = rig()
    low.parent = arm
    low.modifiers.new('Armature', 'ARMATURE').object = arm
    animate(arm)
    low.data.materials[0].node_tree.nodes.clear()
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, 'ren.glb'), export_format='GLB', export_image_format='NONE', export_yup=True,
        export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=True,
        export_skins=True, export_all_influences=False, export_extras=False)
    preview_material(low.data.materials[0])
    bpy.context.preferences.filepaths.save_version = 0
    path = os.path.join(HERE, 'ren.blend')
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
    bpy.ops.file.make_paths_relative()
    bpy.ops.wm.save_mainfile()


PREVIEW = {'jacket': 'ee8a2c', 'jacketDark': 'a84e15', 'pants': '24262f', 'pantsDark': '17181f', 'skin': 'e8ad80', 'hair': '241a33',
           'bag': 'ffc21f', 'bagAccent': '22b8c8', 'strap': '16151c', 'band': '3ff0ff', 'shoes': 'f4f6fb', 'shoeAccent': '22b8c8',
           'white': 'f1f5f9', 'dark': '121117', 'iris': '4a2a18', 'mouth': '7c2f2a'}


def preview_material(mat):
    """So the .blend shows Ren's colours; the game paints them itself to support outfits."""
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = 0.65
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    pal = bpy.data.images.new('palette', 16, 1)
    px = []
    for z in ZONES:
        px += [int(PREVIEW[z][i:i + 2], 16) / 255 for i in (0, 2, 4)] + [1]
    pal.pixels = px
    pal.pack()
    uv = nt.nodes.new('ShaderNodeUVMap')
    uv.uv_map = 'Zone'
    sheet = nt.nodes.new('ShaderNodeUVMap')
    sheet.uv_map = 'Sheet'
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image, tex.interpolation = pal, 'Closest'
    nt.links.new(uv.outputs[0], tex.inputs[0])
    shade = nt.nodes.new('ShaderNodeTexImage')
    shade.image = bpy.data.images.load(os.path.join(OUT, 'ren_ao.webp'))
    nt.links.new(sheet.outputs[0], shade.inputs[0])
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1
    nt.links.new(tex.outputs[0], mul.inputs['A'])
    nt.links.new(shade.outputs[0], mul.inputs['B'])
    nt.links.new(mul.outputs['Result'], bsdf.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeTexImage')
    bump.image = bpy.data.images.load(os.path.join(OUT, 'ren_normal.webp'))
    bump.image.colorspace_settings.name = 'Non-Color'
    nt.links.new(sheet.outputs[0], bump.inputs[0])
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.uv_map = 'Sheet'
    nt.links.new(bump.outputs[0], nm.inputs['Color'])
    nt.links.new(nm.outputs[0], bsdf.inputs['Normal'])


if __name__ == '__main__':
    main()
