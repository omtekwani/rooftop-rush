"""Ren's moves, written as angles in radians. See build.py for what each direction means.

A pose is a dict of bone: (x, y, z). Arms are given as if they hung straight down:
x swings forwards, z lifts out to the side, and `fore` bends the elbow.
"""
import math

from mathutils import Matrix, Quaternion, Vector

FPS = 24
ARM_DOWN = math.radians(48)  # the arms are modelled this far out from straight down
THIGH, SHIN, ANKLE = 0.37, 0.35, 0.10

REST = {b: (0, 0, 0) for b in ('root', 'hips', 'spine', 'chest', 'head', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR',
                               'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR')}


def rot(x=0, y=0, z=0):
    return Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(x, 3, 'X') @ Matrix.Rotation(z, 3, 'Z')


def to_turns(pose):
    turns = {}
    for bone, (x, y, z) in pose.items():
        m = rot(x, y, z)
        if bone[:-1] in ('arm', 'fore', 'hand'):
            s = 1 if bone[-1] == 'R' else -1
            hang = Matrix.Rotation(-s * ARM_DOWN, 3, 'Z')
            if bone[:-1] == 'arm':
                m = Matrix.Rotation(x, 3, 'X') @ Matrix.Rotation(s * z, 3, 'Z') @ Matrix.Rotation(y * s, 3, 'Y') @ hang
            else:  # bend in the plane of the hanging arm
                m = hang.transposed() @ rot(x, y * s, z * s) @ hang
        turns[bone] = m.to_quaternion()
    return turns


def sole_height(pose, s):
    """How far the lowest point of a foot sits above (or below) the ground before any lift."""
    a = pose['root'][0] + pose['hips'][0] + pose[f'leg{s}'][0]
    b = a + pose[f'shin{s}'][0]
    c = b + pose[f'foot{s}'][0]
    ankle = 0.82 - THIGH * math.cos(a) * math.cos(pose[f'leg{s}'][2]) - SHIN * math.cos(b)
    return ankle + min(-ANKLE * math.cos(c) - 0.18 * math.sin(-c), -ANKLE * math.cos(c) + 0.09 * math.sin(-c))


class Clip:
    """Poses at set times (0..1) with smooth blending between them."""

    def __init__(self, seconds, keys, loop=False, ground=False, hop=None):
        self.seconds, self.loop, self.ground, self.hop = seconds, loop, ground, hop
        self.keys = [(t, {**REST, **pose}, Vector(pose.get('lift', (0, 0, 0)))) for t, pose in keys]
        for _, pose, _ in self.keys:
            pose.pop('lift', None)

    def at(self, t):
        ks = self.keys
        if self.loop:
            ks = [(k[0] - 1, k[1], k[2]) for k in ks] + ks + [(k[0] + 1, k[1], k[2]) for k in ks]
        i = max(0, min(len(ks) - 2, next((n for n in range(len(ks) - 1) if t < ks[n + 1][0]), len(ks) - 2)))
        a, b = ks[i], ks[i + 1]
        u = max(0, min(1, (t - a[0]) / (b[0] - a[0])))
        before, after = ks[max(0, i - 1)], ks[min(len(ks) - 1, i + 2)]

        def curve(p0, p1, p2, p3):
            if not self.loop:
                k = u * u * (3 - 2 * u)
                return p1 + (p2 - p1) * k
            return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
        pose = {bone: tuple(curve(before[1][bone][c], a[1][bone][c], b[1][bone][c], after[1][bone][c]) for c in range(3)) for bone in REST}
        lift = Vector([curve(before[2][c], a[2][c], b[2][c], after[2][c]) for c in range(3)])
        if self.ground:
            lift.y -= min(sole_height(pose, 'L'), sole_height(pose, 'R'))
        if self.hop:
            lift.y += self.hop(t)
        return to_turns(pose), lift


def run_cycle(arms=1.0, lean=-0.20, side=0.0):
    # Eight moments of one stride for one leg, starting as its foot lands.
    hip = [0.58, 0.20, -0.30, -0.62, -0.30, 0.42, 0.98, 0.90]
    knee = [-0.32, -0.55, -0.34, -0.70, -1.55, -1.85, -1.35, -0.62]
    ankle = [0.06, 0.26, -0.05, -0.55, -0.50, -0.25, 0.02, 0.12]
    swing = [-0.85, -0.45, 0.10, 0.62, 0.75, 0.40, -0.15, -0.65]  # the arm on the same side goes the other way
    keys = []
    for k in range(8):
        o = (k + 4) % 8
        twist = 0.17 * math.cos(k / 8 * math.tau)
        keys.append((k / 8, {
            'legR': (hip[k], 0, 0.02 + side), 'shinR': (knee[k], 0, 0), 'footR': (ankle[k], 0, 0),
            'legL': (hip[o], 0, -0.02 + side), 'shinL': (knee[o], 0, 0), 'footL': (ankle[o], 0, 0),
            'hips': (-0.05, twist, 0.05 * math.sin(k / 8 * math.tau)),
            'spine': (lean * 0.5, -twist * 0.9, -0.03 * math.sin(k / 8 * math.tau)),
            'chest': (lean * 0.5, -twist * 1.3, 0), 'head': (-lean * 0.8, twist * 0.9, 0),
            'armR': (swing[k] * arms, 0, 0.16), 'armL': (swing[o] * arms, 0, 0.16),
            'foreR': (1.45 + 0.30 * swing[k], 0, 0), 'foreL': (1.45 + 0.30 * swing[o], 0, 0),
        }))
    return keys


def flight(t):  # both feet leave the ground twice in each stride
    return 0.055 * max(0, math.sin((t * 2 - 0.66) % 1 / 0.42 * math.pi)) if (t * 2 - 0.66) % 1 < 0.42 else 0


def lane(s):
    """A hard cut to one side: s is 1 for right, -1 for left."""
    lead, trail = ('R', 'L') if s > 0 else ('L', 'R')
    push = {
        'hips': (-0.10, 0, -s * 0.16), 'spine': (-0.12, -s * 0.12, -s * 0.16), 'chest': (-0.08, -s * 0.14, -s * 0.10), 'head': (0.14, 0, s * 0.22),
        f'leg{lead}': (0.62, 0, s * 0.34), f'shin{lead}': (-0.75, 0, 0), f'foot{lead}': (0.05, 0, 0),
        f'leg{trail}': (-0.42, 0, -s * 0.02), f'shin{trail}': (-0.75, 0, 0), f'foot{trail}': (-0.5, 0, 0),
        f'arm{lead}': (0.35, 0, 0.95), f'arm{trail}': (-0.45, 0, 0.80), f'fore{lead}': (0.85, 0, 0), f'fore{trail}': (0.95, 0, 0),
    }
    return Clip(0.36, [(0, push), (1, {**push, f'leg{lead}': (0.30, 0, s * 0.20), f'leg{trail}': (0.10, 0, s * 0.05), f'shin{trail}': (-1.2, 0, 0)})])


STAND = {'armL': (0.05, 0, 0.14), 'armR': (0.05, 0, 0.14), 'foreL': (0.30, 0, 0), 'foreR': (0.30, 0, 0),
         'legL': (0.04, 0, -0.06), 'legR': (0.04, 0, 0.06), 'shinL': (-0.08, 0, 0), 'shinR': (-0.08, 0, 0), 'footL': (0.04, 0, 0), 'footR': (0.04, 0, 0)}
READY = {**STAND, 'spine': (-0.10, 0, 0), 'chest': (-0.08, 0, 0), 'head': (0.16, 0, 0),
         'legL': (0.42, 0, -0.08), 'shinL': (-0.62, 0, 0), 'footL': (0.20, 0, 0), 'legR': (-0.18, 0, 0.08), 'shinR': (-0.42, 0, 0), 'footR': (-0.30, 0, 0),
         'armL': (-0.45, 0, 0.20), 'armR': (0.55, 0, 0.20), 'foreL': (1.25, 0, 0), 'foreR': (1.35, 0, 0)}
BREATHE = {**READY, 'spine': (-0.13, 0, 0), 'chest': (-0.11, 0, 0), 'legL': (0.47, 0, -0.08), 'shinL': (-0.72, 0, 0), 'footL': (0.25, 0, 0),
           'armL': (-0.40, 0, 0.23), 'armR': (0.50, 0, 0.23)}
SLIDE = {'root': (1.02, 0, 0.08), 'hips': (0.05, 0, 0), 'spine': (-0.25, 0.10, 0), 'chest': (-0.22, 0.12, 0), 'head': (-0.45, -0.1, 0),
         'legR': (0.50, 0, 0.06), 'shinR': (-0.12, 0, 0), 'footR': (0.10, 0, 0), 'legL': (0.95, 0, -0.30), 'shinL': (-1.75, 0, 0), 'footL': (-0.1, 0, 0),
         'armL': (-0.55, 0, 0.75), 'foreL': (0.35, 0, 0), 'armR': (0.75, 0, 0.65), 'foreR': (0.75, 0, 0), 'lift': (0, -0.10, -0.60)}
ZIP = {'hips': (0.10, 0, 0), 'spine': (0.06, 0, 0), 'head': (0.20, 0, 0), 'armL': (3.00, 0, 0.10), 'armR': (3.00, 0, 0.10), 'foreL': (0.10, 0, 0), 'foreR': (0.10, 0, 0),
       'handL': (0.4, 0, 0), 'handR': (0.4, 0, 0), 'legL': (0.50, 0, -0.06), 'shinL': (-0.95, 0, 0), 'footL': (-0.45, 0, 0),
       'legR': (0.15, 0, 0.06), 'shinR': (-0.80, 0, 0), 'footR': (-0.5, 0, 0)}
RISE = {'hips': (-0.10, 0, 0), 'spine': (-0.08, 0, 0), 'head': (0.14, 0, 0), 'armL': (2.10, 0, 0.45), 'foreL': (0.55, 0, 0), 'armR': (-0.70, 0, 0.55), 'foreR': (0.95, 0, 0),
        'legR': (1.25, 0, 0.05), 'shinR': (-1.35, 0, 0), 'footR': (-0.1, 0, 0), 'legL': (-0.50, 0, -0.05), 'shinL': (-0.45, 0, 0), 'footL': (-0.60, 0, 0)}
FLOAT = {'hips': (-0.05, 0, 0), 'spine': (-0.16, 0, 0), 'chest': (-0.06, 0, 0), 'head': (0.05, 0, 0), 'armL': (0.25, 0, 2.20), 'foreL': (0.15, 0, 0.1), 'armR': (0.20, 0, 2.25), 'foreR': (0.15, 0, 0.1),
         'legR': (0.75, 0, 0.42), 'shinR': (-0.75, 0, 0), 'footR': (0.10, 0, 0), 'legL': (-0.25, 0, -0.42), 'shinL': (-0.60, 0, 0), 'footL': (-0.45, 0, 0)}
LAND = {**FLOAT, 'armL': (0.30, 0, 1.95), 'armR': (0.25, 0, 2.00), 'legR': (0.70, 0, 0.26), 'shinR': (-0.35, 0, 0), 'legL': (0.10, 0, -0.26), 'shinL': (-0.55, 0, 0)}
TRIP = {'hips': (-0.35, 0, 0), 'spine': (-0.40, 0.2, 0), 'chest': (-0.25, 0.1, 0), 'head': (0.55, 0, 0), 'armL': (1.20, 0, 1.00), 'foreL': (0.30, 0, 0), 'armR': (0.90, 0, 1.20), 'foreR': (0.35, 0, 0),
        'legR': (1.15, 0, 0.05), 'shinR': (-0.95, 0, 0), 'legL': (-0.10, 0, -0.05), 'shinL': (-1.35, 0, 0), 'footL': (-0.5, 0, 0)}
HIT = {'hips': (0.10, 0, 0), 'spine': (-0.45, 0, 0), 'chest': (-0.35, 0, 0), 'head': (-0.35, 0, 0), 'armL': (1.50, 0, 0.60), 'armR': (1.40, 0, 0.70), 'foreL': (0.2, 0, 0), 'foreR': (0.3, 0, 0),
       'legL': (0.75, 0, -0.10), 'legR': (0.45, 0, 0.12), 'shinL': (-0.50, 0, 0), 'shinR': (-0.40, 0, 0), 'lift': (0, 0.05, 0)}
TUMBLE = {'root': (1.00, 0, 0.05), 'spine': (-0.30, 0, 0), 'chest': (-0.20, 0, 0), 'head': (-0.45, 0, 0), 'armL': (1.60, 0, 1.00), 'armR': (1.30, 0, 1.20), 'foreL': (0.5, 0, 0), 'foreR': (0.4, 0, 0),
          'legL': (1.30, 0, -0.20), 'legR': (0.90, 0, 0.25), 'shinL': (-0.60, 0, 0), 'shinR': (-0.35, 0, 0), 'lift': (0, 0.10, -0.35)}
# Flat on the bag, head back, one knee up.
DOWN = {'root': (1.32, 0, 0.06), 'spine': (-0.05, 0, 0), 'head': (0.10, 0.35, 0), 'armL': (0.35, 0, 1.25), 'armR': (0.20, 0, 1.45), 'foreL': (0.55, 0, 0), 'foreR': (0.35, 0, 0),
        'legL': (0.95, 0, -0.14), 'shinL': (-1.45, 0, 0), 'legR': (0.22, 0, 0.22), 'shinR': (-0.22, 0, 0), 'lift': (0, 0.12, -0.70)}
PUMP = {**STAND, 'root': (0, math.pi, 0), 'spine': (0.06, 0, 0.05), 'chest': (0.05, 0.10, 0.04), 'head': (0.06, 0, -0.05), 'armR': (0.35, 0, 2.35), 'foreR': (0.35, 0, 0.75),
        'armL': (-0.40, 0, 0.85), 'foreL': (0.45, 0, -1.75), 'legL': (0.05, 0, -0.13), 'legR': (0.05, 0, 0.13)}
CROUCH = {**PUMP, 'armR': (0.45, 0, 1.60), 'foreR': (0.50, 0, 1.70), 'legL': (0.38, 0, -0.13), 'legR': (0.38, 0, 0.13), 'shinL': (-0.75, 0, 0), 'shinR': (-0.75, 0, 0), 'footL': (0.37, 0, 0), 'footR': (0.37, 0, 0)}


def flail(k):
    s = 1 if k % 2 else -1
    return {'root': (-0.25, 0, 0.08 * s), 'spine': (-0.15, 0, 0), 'head': (0.35, 0, 0), 'armL': (2.50 + 0.45 * s, 0, 0.55), 'armR': (2.50 - 0.45 * s, 0, 0.55), 'foreL': (0.5, 0, 0), 'foreR': (0.5, 0, 0),
            'legL': (0.35 + 0.60 * s, 0, -0.12), 'legR': (0.35 - 0.60 * s, 0, 0.12), 'shinL': (-0.9, 0, 0), 'shinR': (-0.9, 0, 0), 'footL': (-0.4, 0, 0), 'footR': (-0.4, 0, 0)}


def sway(pose, a):
    return {**pose, 'root': (0.05 * a, 0, 0.05 * a), 'legL': (0.50 + 0.14 * a, 0, -0.06), 'legR': (0.15 - 0.14 * a, 0, 0.06)}


CLIPS = {
    'run': Clip(1.0, run_cycle(), loop=True, ground=True, hop=flight),
    'idle': Clip(1.8, [(0, READY), (0.5, BREATHE)], loop=True, ground=True),
    'jump': Clip(0.30, [(0, {**RISE, 'legR': (0.9, 0, 0.05), 'armL': (1.2, 0, 0.35)}), (1, RISE)]),
    'air': Clip(0.45, [(0, FLOAT), (1, LAND)]),
    'slide': Clip(0.60, [(0, SLIDE), (0.5, {**SLIDE, 'armR': (0.85, 0, 0.75), 'head': (-0.38, 0, 0)}), (1, SLIDE)]),
    'zip': Clip(1.3, [(0, sway(ZIP, 1)), (0.5, sway(ZIP, -1))], loop=True),
    'left': lane(-1),
    'right': lane(1),
    'stumble': Clip(0.55, [(0, TRIP), (0.35, {**TRIP, 'legL': (0.95, 0, -0.05), 'shinL': (-0.8, 0, 0), 'legR': (-0.2, 0, 0.05), 'shinR': (-0.9, 0, 0), 'armL': (0.6, 0, 1.2), 'armR': (1.4, 0, 0.9)}), (1, run_cycle()[3][1])], ground=True),
    'crash': Clip(0.75, [(0, HIT), (0.45, TUMBLE), (1, DOWN)]),
    'fall': Clip(0.5, [(0, flail(0)), (0.5, flail(1))], loop=True),
    'win': Clip(0.9, [(0, CROUCH), (0.35, PUMP), (0.7, PUMP)], loop=True, ground=True, hop=lambda t: 0.14 * max(0, math.sin((t - 0.12) / 0.5 * math.pi)) if 0.12 < t < 0.62 else 0),
}
