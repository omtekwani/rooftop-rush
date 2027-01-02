"""Painting tools shared by every city's textures."""
import numpy as np
from PIL import Image

TILE = 512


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


def save(arr, path, size=None, quality=86):
    img = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype('uint8'))
    if size:
        img = img.resize((size, size), Image.LANCZOS)
    img.save(path, quality=quality, method=6)


def orm(s, first=None):
    """Roughness and metal in green and blue. Red is spare: a roof keeps its puddle map there."""
    return np.stack([np.ones_like(s.rough) if first is None else first, np.clip(s.rough, 0.04, 1), np.clip(s.metal, 0, 1)], -1)


def save_sheets(out, names, tiles, wall, glow, roof, pools=None):
    """Writes the three texture sets a city uses: rooftop pieces, building fronts and the roof floor."""
    def sheet(fn):
        rows = [np.concatenate([fn(tiles[n]) for n in names[r * 4:r * 4 + 4]], 1) for r in range(4)]
        return np.concatenate(rows, 0)
    save(sheet(lambda s: s.col), f'{out}/kit_color.webp', quality=84)
    save(sheet(lambda s: normals(s.h, 0.45)), f'{out}/kit_normal.webp', size=1024, quality=84)
    save(sheet(orm), f'{out}/kit_orm.webp', size=1024, quality=82)
    lamp = tiles['lamp']
    save(sheet(lambda s: s.col if s is lamp else s.col * 0), f'{out}/kit_glow.webp', size=256)
    save(wall.col, f'{out}/wall_color.webp', quality=82)
    save(normals(wall.h, 0.4), f'{out}/wall_normal.webp', size=1024, quality=82)
    save(orm(wall), f'{out}/wall_orm.webp', size=1024, quality=80)
    save(glow, f'{out}/wall_glow.webp', size=1024, quality=82)
    save(roof.col, f'{out}/roof_color.webp', quality=86)
    save(normals(roof.h, 0.5), f'{out}/roof_normal.webp', size=512, quality=86)
    save(orm(roof, pools), f'{out}/roof_orm.webp', size=512, quality=86)
