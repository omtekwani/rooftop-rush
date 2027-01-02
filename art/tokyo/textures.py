"""Paints the worn surfaces shared by the whole Tokyo kit: one 4x4 sheet plus the roof floor."""
import numpy as np
from PIL import Image

TILE = 512
NAMES = [
    'concrete', 'concrete_dark', 'white_paint', 'galvanised',
    'dark_metal', 'rust', 'hazard', 'blue_paint',
    'mosaic', 'tank_panel', 'fan', 'louvre',
    'door', 'duct', 'tar', 'lamp',
]


def noise(h, w, beta, seed, stretch=1.0):
    """Seamless cloudy noise, 0..1. `stretch` above 1 smears it vertically (rain streaks)."""
    rng = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None] * h * stretch
    fx = np.fft.fftfreq(w)[None, :] * w
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    spec = np.fft.fft2(rng.standard_normal((h, w))) / f ** beta
    spec[0, 0] = 0
    n = np.fft.ifft2(spec).real
    lo, hi = np.percentile(n, [1, 99])
    return np.clip((n - lo) / (hi - lo), 0, 1)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, m):
    return a * (1 - m[..., None]) + np.asarray(b, float) * m[..., None]


def normals(height, strength):
    """Height in pixels to an OpenGL-style normal map."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * strength
    n = np.stack([-dx, dy, np.ones_like(dx)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5


class Surface:
    def __init__(self, rgb, rough, metal=0.0, n=TILE, seed=0, mottle=0.12):
        self.n, self.seed = n, seed
        big, fine = noise(n, n, 1.6, seed), noise(n, n, 0.6, seed + 1)
        self.col = np.ones((n, n, 3)) * np.asarray(rgb, float)
        self.col *= (1 + (big - 0.5) * 2 * mottle + (fine - 0.5) * mottle * 0.7)[..., None]
        self.h = (fine - 0.5) * 0.8
        self.rough = np.full((n, n), float(rough)) + (big - 0.5) * 0.12
        self.metal = np.full((n, n), float(metal))
        self.yy, self.xx = np.mgrid[0:n, 0:n]

    def paint(self, mask, rgb, rough=None, metal=None, height=0.0):
        self.col = mix(self.col, rgb, mask)
        if rough is not None:
            self.rough = self.rough * (1 - mask) + rough * mask
        if metal is not None:
            self.metal = self.metal * (1 - mask) + metal * mask
        self.h = self.h + mask * height
        return self

    def rust(self, amount, seed=50):
        """Patches of chipped paint with streaks running down from them."""
        n = self.n
        chips = noise(n, n, 1.15, self.seed + seed)
        streaks = noise(n, n, 1.3, self.seed + seed + 1, stretch=9)
        t = 1 - amount
        self.paint(step(t + 0.02, t + 0.16, streaks) * 0.55, (0.42, 0.24, 0.14), rough=0.9)
        chip = step(t + 0.06, t + 0.09, chips)
        return self.paint(chip, (0.33, 0.17, 0.10), rough=0.95, metal=0.1, height=-1.6)

    def grime(self, amount, seed=70):
        g = noise(self.n, self.n, 1.4, self.seed + seed, stretch=5)
        return self.paint(step(0.45, 0.95, g) * amount, (0.10, 0.09, 0.10), rough=0.95)

    def line(self, mask, depth=-3.0, dark=0.5):
        self.col *= (1 - mask * dark)[..., None]
        self.h += mask * depth
        return self

    def grid(self, sx, sy, width):
        def d(v, s):
            return np.minimum(v % s, s - v % s)
        return 1 - step(width * 0.5, width * 0.5 + 1.5, np.minimum(d(self.xx, sx), d(self.yy, sy)))


def cracks(n, seed):
    a = np.abs(noise(n, n, 1.5, seed) - 0.5)
    return (1 - step(0.002, 0.008, a)) * step(0.5, 0.75, noise(n, n, 1.6, seed + 9))


def make_tiles():
    t = {}
    s = Surface((0.52, 0.50, 0.49), 0.9, seed=1, mottle=0.16)
    s.line(cracks(TILE, 11), -2, 0.6).grime(0.55)
    t['concrete'] = s
    s = Surface((0.27, 0.26, 0.29), 0.88, seed=2, mottle=0.2)
    t['concrete_dark'] = s.line(cracks(TILE, 12), -2, 0.5).grime(0.5)
    t['white_paint'] = Surface((0.80, 0.79, 0.74), 0.5, 0.1, seed=3, mottle=0.05).grime(0.35).rust(0.26)
    t['galvanised'] = Surface((0.56, 0.58, 0.60), 0.42, 0.75, seed=4, mottle=0.14).grime(0.3).rust(0.2)
    t['dark_metal'] = Surface((0.13, 0.13, 0.15), 0.5, 0.5, seed=5, mottle=0.2).rust(0.24)
    t['rust'] = Surface((0.40, 0.22, 0.13), 0.92, 0.2, seed=6, mottle=0.4)
    s = Surface((1.0, 0.68, 0.05), 0.5, seed=7, mottle=0.04)
    s.paint((((s.xx + s.yy) % 128) < 64).astype(float), (0.06, 0.06, 0.07))
    t['hazard'] = s.rust(0.16)
    t['blue_paint'] = Surface((0.12, 0.30, 0.56), 0.48, 0.1, seed=8, mottle=0.1).grime(0.3).rust(0.24)
    s = Surface((0.62, 0.50, 0.42), 0.35, seed=9, mottle=0.06)
    per = np.random.default_rng(9).uniform(0.84, 1.12, (32, 16))
    s.col *= per[s.yy // 16, s.xx // 32][..., None]
    t['mosaic'] = s.line(s.grid(32, 16, 2), -2, 0.45).grime(0.35)
    # Panelled plastic water tank, a fixture of Tokyo roofs.
    s = Surface((0.80, 0.77, 0.66), 0.55, seed=10, mottle=0.05)
    u, v = (s.xx % 256 - 128) / 128, (s.yy % 256 - 128) / 128
    s.h += 9 * np.clip(1 - np.maximum(abs(u), abs(v)) * 1.25, 0, 0.5)
    s.h += 4 * np.clip(1 - np.abs(np.abs(u) - np.abs(v)) * 14, 0, 1)
    t['tank_panel'] = s.line(s.grid(256, 256, 9), -5, 0.45).grime(0.45).rust(0.1)
    # Air conditioner front: fan behind a wire guard.
    s = Surface((0.78, 0.77, 0.72), 0.5, 0.1, seed=11, mottle=0.04)
    r, a = np.hypot(s.xx - 256, s.yy - 256), np.arctan2(s.yy - 256, s.xx - 256)
    s.paint(1 - step(214, 218, r), (0.05, 0.05, 0.06), rough=0.8, height=-8)
    blade = (np.sin(a * 4 + r * 0.012) > 0.1) * (r < 196) * (r > 44)
    s.paint(blade.astype(float), (0.17, 0.18, 0.20), rough=0.5, height=3)
    wire = ((r % 22) < 4) * (r < 214) | (np.abs(np.sin(a * 6)) < 0.022) * (r < 214)
    s.paint(wire.astype(float), (0.60, 0.60, 0.58), rough=0.4, metal=0.5, height=5)
    s.paint((r < 42).astype(float), (0.50, 0.50, 0.48), height=3)
    t['fan'] = s.grime(0.3).rust(0.18)
    s = Surface((0.55, 0.56, 0.56), 0.5, 0.4, seed=12, mottle=0.06)
    slat = (s.yy % 32) / 32
    s.col *= (0.35 + 0.75 * slat)[..., None]
    s.h += slat * 9
    edge = np.minimum.reduce([s.xx, 511 - s.xx, s.yy, 511 - s.yy]) < 26
    s.paint(edge.astype(float), (0.50, 0.51, 0.51), height=4)
    t['louvre'] = s.grime(0.35).rust(0.18)
    s = Surface((0.30, 0.40, 0.42), 0.5, 0.2, seed=13, mottle=0.06)
    frame = np.minimum.reduce([s.xx, 511 - s.xx, s.yy]) < 30
    s.paint(frame.astype(float), (0.18, 0.19, 0.20), height=5)
    win = (abs(s.xx - 256) < 120) & (abs(s.yy - 150) < 70)
    s.paint(win.astype(float), (0.72, 0.62, 0.42), rough=0.2, height=-4)
    s.paint(((np.hypot(s.xx - 410, (s.yy - 290) * 0.5)) < 14).astype(float), (0.7, 0.7, 0.68), rough=0.3, metal=0.8, height=6)
    t['door'] = s.grime(0.4).rust(0.2)
    s = Surface((0.62, 0.64, 0.66), 0.35, 0.8, seed=14, mottle=0.1)
    t['duct'] = s.line(1 - step(3, 6, np.minimum(s.xx % 128, 128 - s.xx % 128)), 7, 0.25).grime(0.25).rust(0.14)
    t['tar'] = Surface((0.10, 0.10, 0.115), 0.85, seed=15, mottle=0.25).grime(0.3)
    t['lamp'] = Surface((1.0, 0.86, 0.62), 0.4, seed=16, mottle=0.02)
    return t


def make_roof(n=1024):
    """Ten metres square of rooftop: slabs, patched cracks, puddles and worn lane paint."""
    s = Surface((0.36, 0.34, 0.38), 0.88, n=n, seed=21, mottle=0.2)
    slab = np.random.default_rng(21).uniform(0.88, 1.1, (4, 4))
    s.col *= slab[s.yy // 256, s.xx // 256][..., None]
    s.grime(0.6).line(cracks(n, 22), -3, 0.6).line(s.grid(256, 256, 7), -6, 0.6)
    patch = step(0.66, 0.68, noise(n, n, 2.0, 27))
    s.paint(patch * 0.7, (0.20, 0.19, 0.22), rough=0.8)
    for cx in (384, 640):  # the lines between the three lanes
        dash = (abs(s.xx - cx) < 9) & (s.yy % 256 > 50) & (s.yy % 256 < 190)
        s.paint(dash * step(0.3, 0.5, noise(n, n, 0.9, 23)) * 0.8, (0.86, 0.72, 0.42), rough=0.6, height=0.6)
    damp = noise(n, n, 1.9, 25)
    s.col *= (1 - 0.42 * step(0.55, 0.72, damp))[..., None]
    water = step(0.68, 0.80, damp)
    s.rough = s.rough * (1 - water) + 0.12 * water
    s.h *= 1 - step(0.62, 0.70, damp) * 0.97  # water lies flat, right up to its edge
    return s

WALLS = ['balcony', 'ribbon', 'mosaic', 'concrete', 'glass', 'plaster', 'stairs', 'cladding']
FLOORS = 8


def make_facade(n=2048):
    """Eight wall pieces side by side, each 3.2 m wide and eight storeys tall, repeating upwards."""
    cell = n // 8
    s = Surface((1, 1, 1), 0.85, n=n, seed=31, mottle=0.13)
    glow = np.zeros((n, n, 3))
    col = s.xx // cell
    base = [(0.50, 0.47, 0.46), (0.30, 0.32, 0.38), (0.48, 0.36, 0.31), (0.42, 0.41, 0.43),
            (0.14, 0.17, 0.23), (0.56, 0.50, 0.42), (0.37, 0.36, 0.40), (0.33, 0.38, 0.42)]
    s.col *= np.array(base)[col]
    small = s.grid(32, 16, 2) * (col == 2)
    s.line(small, -1.5, 0.35)
    ribs = (s.xx % 32 < 5) * (col == 7)
    s.line(ribs.astype(float), -4, 0.35)
    s.metal = np.where(col == 7, 0.5, s.metal)
    joint = (1 - step(1, 3, np.minimum(s.yy % cell, cell - s.yy % cell))) * np.isin(col, [1, 3, 6])
    s.line(joint, -4, 0.5)
    s.grime(0.75)
    rng = np.random.default_rng(33)
    warm = np.array([(1.0, 0.72, 0.40), (1.0, 0.80, 0.55), (1.0, 0.64, 0.34), (0.70, 0.88, 1.0), (0.92, 0.95, 0.90)])

    def box(c, f, x0, y0, x1, y1):
        """Pixel window from fractions of one cell."""
        return (slice(int((f + y0) * cell), int((f + y1) * cell)), slice(int((c + x0) * cell), int((c + x1) * cell)))

    def fill(r, rgb, rough=0.8, metal=0.0, h=0.0):
        s.col[r] = np.asarray(rgb) * (0.94 + 0.12 * (s.h[r][..., None] + 0.5).clip(0, 1))
        s.rough[r], s.metal[r] = rough, metal
        s.h[r] = h

    def window(c, f, x0, y0, x1, y1, panes=2, lit=0.4, frame=(0.16, 0.16, 0.18)):
        fill(box(c, f, x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02), frame, 0.5, 0.4, 3)
        on, tint = rng.random() < lit, warm[rng.choice(5, p=[0.3, 0.25, 0.2, 0.1, 0.15])]
        curtain = rng.random()
        for p in range(panes):
            w = (x1 - x0) / panes
            r = box(c, f, x0 + p * w + 0.012, y0 + 0.012, x0 + (p + 1) * w - 0.012, y1 - 0.012)
            hh, ww = s.h[r].shape
            v = np.linspace(0, 1, hh)[:, None]
            fill(r, (0.06, 0.08, 0.12), 0.12, 0.0, -7)
            s.col[r] += (0.05 * (1 - v))[..., None]
            if curtain > 0.55 and p == panes - 1:
                folds = 0.75 + 0.25 * np.sin(np.linspace(0, 9 * np.pi, ww))[None, :]
                s.col[r] = (np.array([0.55, 0.52, 0.47]) * folds[..., None]) * np.ones((hh, ww, 1))
            if on:
                room = (1.0 - 0.55 * v) * (0.78 + 0.22 * rng.random())
                light = room * np.ones((hh, ww))
                if curtain > 0.55 and p == panes - 1:
                    light = light * 0.55 * folds
                elif rng.random() < 0.6:  # furniture against the light
                    fx, fw = int(rng.uniform(0, 0.6) * ww), int(rng.uniform(0.2, 0.5) * ww)
                    light[int(hh * rng.uniform(0.55, 0.8)):, fx:fx + fw] *= 0.35
                glow[r] = light[..., None] * tint

    for f in range(FLOORS):
        window(0, f, 0.10, 0.16, 0.90, 0.92, panes=3, lit=0.5)
        window(1, f, 0.02, 0.26, 0.98, 0.72, panes=4, lit=0.42, frame=(0.10, 0.11, 0.13))
        window(2, f, 0.24, 0.22, 0.76, 0.74, panes=2, lit=0.4, frame=(0.62, 0.60, 0.56))
        fill(box(2, f, 0.20, 0.77, 0.80, 0.81), (0.55, 0.52, 0.48), 0.8, 0, 5)
        if f % 4 == 1:
            fill(box(3, f, 0.36, 0.30, 0.64, 0.62), (0.20, 0.20, 0.22), 0.6, 0.4, -3)
            for k in range(7):
                fill(box(3, f, 0.38, 0.32 + k * 0.042, 0.62, 0.345 + k * 0.042), (0.42, 0.42, 0.43), 0.5, 0.4, 3)
        window(4, f, 0.01, 0.03, 0.99, 0.80, panes=2, lit=0.34, frame=(0.09, 0.10, 0.12))
        window(5, f, 0.12, 0.28, 0.44, 0.72, panes=2, lit=0.45, frame=(0.45, 0.30, 0.20))
        if f % 3:
            window(5, f, 0.60, 0.28, 0.84, 0.60, panes=1, lit=0.3, frame=(0.45, 0.30, 0.20))
        window(6, f, 0.34, 0.06, 0.66, 0.90, panes=1, lit=0.8)
        window(7, f, 0.18, 0.34, 0.82, 0.62, panes=3, lit=0.3, frame=(0.20, 0.22, 0.24))
    streak = noise(n, n, 1.3, 41, stretch=9)
    stain = step(0.62, 0.95, streak) * (s.h > -5)
    s.paint(stain * 0.5, (0.12, 0.10, 0.10), rough=0.95)
    s.paint(step(0.86, 0.9, noise(n, n, 1.2, 43)) * (s.h > -3) * np.isin(col, [5, 7]), (0.34, 0.19, 0.12), rough=0.95, height=-1)
    return s, glow


def save(arr, path, size=None, quality=86):
    img = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype('uint8'))
    if size:
        img = img.resize((size, size), Image.LANCZOS)
    img.save(path, quality=quality, method=6)


def orm(s):
    return np.stack([np.ones_like(s.rough), np.clip(s.rough, 0.04, 1), np.clip(s.metal, 0, 1)], -1)


def build(out):
    tiles = make_tiles()

    def sheet(fn):
        rows = [np.concatenate([fn(tiles[n]) for n in NAMES[r * 4:r * 4 + 4]], 1) for r in range(4)]
        return np.concatenate(rows, 0)
    save(sheet(lambda s: s.col), f'{out}/kit_color.webp', quality=84)
    save(sheet(lambda s: normals(s.h, 0.45)), f'{out}/kit_normal.webp', size=1024, quality=84)
    save(sheet(orm), f'{out}/kit_orm.webp', size=1024, quality=82)
    lamp = tiles['lamp']
    save(sheet(lambda s: s.col if s is lamp else s.col * 0), f'{out}/kit_glow.webp', size=256)
    wall, glow = make_facade()
    save(wall.col, f'{out}/wall_color.webp', quality=82)
    save(normals(wall.h, 0.4), f'{out}/wall_normal.webp', size=1024, quality=82)
    save(orm(wall), f'{out}/wall_orm.webp', size=1024, quality=80)
    save(glow, f'{out}/wall_glow.webp', size=1024, quality=82)
    roof = make_roof()
    save(roof.col, f'{out}/roof_color.webp', quality=86)
    save(normals(roof.h, 0.5), f'{out}/roof_normal.webp', size=512, quality=86)
    save(orm(roof), f'{out}/roof_orm.webp', size=512, quality=86)


if __name__ == '__main__':
    import os
    target = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/worlds/tokyo')
    os.makedirs(target, exist_ok=True)
    build(target)
