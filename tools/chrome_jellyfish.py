"""Landing page: renders cyborg jellyfish as high-contrast chrome (black ink + white light, transparent ground).

Usage: python tools/chrome_jellyfish.py img [scale]
  Writes img/jelly-1.png, jelly-2.png, jelly-3.png (three individuals from JELLIES below).
  scale = pixels per unit of the working render (default 2); one jellyfish sheet is 760 x 1400 units.

How it works: each jellyfish is a real surface, not a flat drawing. Every pixel gets a depth (how far the
surface bulges toward the viewer), the depth gives a surface direction, and that direction mirrors an
imaginary studio (LIGHT_BANDS). The mirror image is then cut to pure black and white. The bell is a
surface of revolution and the tentacles are tubes along flowing centre lines, so the same numbers can
become a 3D model later.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

W, H = 760, 1400
CX, Y0 = 380, 70                       # bell centre line and top of the bell

# One entry per jellyfish. R = bell radius, tall = bell height / R, drift = how far the tentacles trail sideways.
JELLIES = [
    dict(seed=3,  R=200, tall=.98, tentacles=15, arms=6, length=1040, sway=30, wave=820, drift=-230),
    dict(seed=11, R=178, tall=1.08, tentacles=13, arms=5, length=900,  sway=26, wave=700, drift=190),
    dict(seed=24, R=156, tall=.90,  tentacles=11, arms=5, length=760,  sway=24, wave=640, drift=-150),
]

# What the chrome mirrors, as bands of light. Positions run from 0 (facing the viewer) to 1 (the upper rim
# of a round form) and to -1 (the lower rim). Everything outside a band is ink.
LIGHT_BANDS = [(.04, .30), (.50, .585), (.81, .90), (-.40, -.07), (-.70, -.60)]

sstep = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
gauss = lambda d, s: np.exp(-(d / s) ** 2)


def noise(shape, cell, rng):
    small = rng.standard_normal((max(2, shape[0] // cell + 2), max(2, shape[1] // cell + 2))).astype(np.float32)
    return np.asarray(Image.fromarray(small).resize((shape[1], shape[0]), Image.BICUBIC), dtype=np.float32)


def studio(rx, ry, rz, wob):
    p = np.arctan2(-ry, rz) / np.pi
    q = p + .035 * np.sin(4.6 * rx + 1.7) + .02 * np.sin(11 * rx - 6 * p) + wob
    s = .009
    light = np.zeros_like(q)
    for lo, hi in LIGHT_BANDS:
        light += sstep(lo - s, lo + s, q) * (1 - sstep(hi - s, hi + s, q))
    return np.clip(light, 0, 1)


def bell(x, y, R, Hb):
    """The bell: a dome of revolution with gores, ring seams, portholes, a bolted rim and a lens cap."""
    bx = x - CX
    v = (y - Y0) / Hb
    vc = np.clip(v, 0, 1.08)
    r = R * np.sqrt(np.clip(1 - (1 - np.minimum(vc, 1)) ** 2, 0, 1)) * (1 - .11 * sstep(.80, 1.02, vc) ** 1.4) + 1e-3
    phi = np.arcsin(np.clip(bx / r, -1, 1))
    lobe = np.abs(np.cos(8 * phi))                       # lappets: a ring of rounded lobes around the rim
    vmax = .985 + .06 * lobe ** .6
    inside = (np.abs(bx) < r) & (v > 0) & (v < vmax)
    z = np.sqrt(np.clip(r ** 2 - bx ** 2, 0, None))
    z += 2.2 * np.cos(16 * phi) * sstep(.14, .32, v)                        # each gore bulges
    for k in range(-4, 4):
        z -= 3.6 * gauss((phi - (k + .5) * np.pi / 8) * r, 1.6) * (v > .125)   # gore seams
    for v0 in (.125, .50, .84):
        z -= 3.6 * gauss((v - v0) * Hb, 1.6)                                # ring seams
    z += 3.0 * (1 - sstep(.115, .135, v)) + 9 * np.sqrt(np.clip(1 - (np.hypot(bx, (v - .0) * Hb * 3.2) / (R * .16)) ** 2, 0, 1))  # cap + apex lens
    z += 8 * np.sqrt(np.clip(np.sin(np.pi * np.clip((v - .85) / .2, 0, 1)), 0, 1)) * (.25 + .75 * lobe ** .5) * (v > .85)   # lappet lobes
    for k in range(-4, 5):                                                  # portholes between the seams
        d = np.hypot((phi - k * np.pi / 8) * r, (v - .67) * Hb)
        z += 2.6 * (1 - sstep(10.5, 12.5, d)) - 2.6 * gauss(d - 7.5, 1.3) * (d < 11) + 5 * np.sqrt(np.clip(1 - (d / 5.5) ** 2, 0, 1))
    for k in range(-4, 5):                                                  # one bolt on every lappet
        d = np.hypot((phi - k * np.pi / 8) * r, (v - .94) * Hb)
        z += 2.4 * np.sqrt(np.clip(1 - (d / 3) ** 2, 0, 1))
    return np.where(inside, z, np.nan)


def core(x, y, R, Hb):
    """The machine throat hanging under the bell: a stack of rings ending in a lens."""
    y1 = Y0 + Hb * .92
    length = R * .62
    s = (y - y1) / length
    w = R * .30 * (1 - .5 * np.clip(s, 0, 1)) * (1 + .07 * np.cos(2 * np.pi * (y - y1) / 15))
    bx = x - CX
    inside = (np.abs(bx) < w) & (s > 0) & (s < 1)
    z = np.sqrt(np.clip(w ** 2 - bx ** 2, 0, None)) - 3.2 * gauss(((y - y1) % 15) - 7.5, 1.4)
    tip = np.hypot(bx, y - (y1 + length))
    lens = np.where(tip < R * .15, np.sqrt(np.clip((R * .15) ** 2 - tip ** 2, 0, None)), np.nan)
    return np.where(inside, z, lens)


def tube(shape, scale, y_start, length, cx_of, rho_of, z_off, ribbon=False, bead=0.0, phase=0.0):
    """A tentacle (round cable) or oral arm (ruffled ribbon) hanging along the centre line cx_of(distance)."""
    h, w = shape
    out = np.full(shape, np.nan, np.float32)
    r0, r1 = max(0, int(y_start * scale)), min(h, int((y_start + length) * scale))
    if r1 <= r0:
        return out
    ys = (np.arange(r0, r1, dtype=np.float32) + .5) / scale
    s = np.clip((ys - y_start) / length, 0, 1)
    cx = cx_of(ys - y_start)
    slope = np.gradient(cx, ys)
    rho = rho_of(s)
    xs = (np.arange(w, dtype=np.float32) + .5) / scale
    d = (xs[None, :] - cx[:, None]) / np.sqrt(1 + slope[:, None] ** 2)
    q = d / np.maximum(rho[:, None], 1e-3)
    inside = np.abs(q) < 1
    arc = np.cumsum(np.sqrt(1 + slope ** 2)) / scale
    if ribbon:
        z = .5 * rho[:, None] * np.sqrt(np.clip(1 - q ** 2, 0, 1)) + 2.6 * np.sin(arc[:, None] * .17 + phase + 2.4 * q) * np.clip(1 - np.abs(q), 0, 1) ** .5
    else:
        z = rho[:, None] * np.sqrt(np.clip(1 - q ** 2, 0, 1))
        if bead:
            z *= 1 - .45 * gauss((arc[:, None] % bead) - bead / 2, 1.3)       # jointed cable segments
    out[r0:r1] = np.where(inside, z + z_off, np.nan)
    return out


def render(j, scale):
    rng = np.random.default_rng(j['seed'])
    w, h = int(W * scale), int(H * scale)
    x = ((np.arange(w, dtype=np.float32) + .5) / scale)[None, :]
    y = ((np.arange(h, dtype=np.float32) + .5) / scale)[:, None]
    R, Hb = j['R'], j['R'] * j['tall']
    rim_y = Y0 + Hb * .97
    base_phase = rng.uniform(0, 2 * np.pi)

    def flow(x_start, length, amp, wave, phase, drift):
        """Centre line of something trailing in the current: grows wavier and drifts further toward its end."""
        def cx(dist):
            dist = np.maximum(dist, 0)
            s = dist / length
            return (x_start + amp * s ** 1.25 * np.sin(2 * np.pi * dist / wave + phase)
                    + .35 * amp * s * np.sin(2 * np.pi * dist / (wave * .43) + 1.7 * phase) + drift * s ** 1.6)
        return cx

    layers = [core(x, y, R, Hb) - R * .15, bell(x, y, R, Hb)]
    for k in range(j['tentacles']):                     # thin jointed cables from all around the rim
        az = 2 * np.pi * (k + rng.uniform(-.25, .25)) / j['tentacles']
        length = j['length'] * rng.uniform(.62, 1.0)
        thick = rng.uniform(1.9, 3.0)
        layers.append(tube((h, w), scale, rim_y - 6, length,
                           flow(CX + .88 * R * np.sin(az), length, j['sway'] * rng.uniform(.7, 1.2), j['wave'] * rng.uniform(.85, 1.2),
                                base_phase + .55 * np.sin(az) + rng.uniform(-.3, .3), j['drift'] * rng.uniform(.7, 1.15)),
                           lambda s, t=thick: t * (1 - .72 * s) + .25, .9 * R * np.cos(az) - 4, bead=11))
    for k in range(j['arms']):                          # wide ruffled ribbons from the throat
        length = j['length'] * rng.uniform(.5, .86)
        wide = R * rng.uniform(.15, .24)
        off = (k - (j['arms'] - 1) / 2) * R * .13
        layers.append(tube((h, w), scale, Y0 + Hb * 1.0 + R * .5, length,
                           flow(CX + off, length, j['sway'] * rng.uniform(.9, 1.6), j['wave'] * rng.uniform(.35, .55),
                                base_phase + k * 1.3, j['drift'] * rng.uniform(.35, .7)),
                           lambda s, t=wide: t * np.sin(np.pi * np.clip(s, 0, 1) ** .45) ** .8 * (1 + .22 * np.sin(s * 47 + t) + .13 * np.sin(s * 113 + 2 * t)) + .3,
                           rng.uniform(-30, 60), ribbon=True, phase=rng.uniform(0, 6)))

    depth = np.full((h, w), np.nan, np.float32)
    for layer in layers:
        layer = layer.astype(np.float32)
        take = ~np.isnan(layer) & (np.isnan(depth) | (layer > depth))
        depth[take] = layer[take]
    mask = ~np.isnan(depth)
    depth += (2.2 * noise((h, w), int(70 * scale), rng) + .7 * noise((h, w), int(24 * scale), rng)) * mask   # hand-polished waviness

    gy, gx = np.gradient(depth, 1 / scale)
    bad = np.isnan(gx) | np.isnan(gy)
    gx, gy = np.nan_to_num(gx), np.nan_to_num(gy)
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    nx, ny = -gx * nz, -gy * nz
    light = studio(2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1, .06 * noise((h, w), int(90 * scale), rng))
    light[bad] = 0

    k = 2 * int(round(.7 * scale)) + 1
    a = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k)), np.float32)
    lum = np.where(mask, light, 0) * 255
    im = Image.fromarray(np.dstack([lum, lum, lum, a]).astype(np.uint8), 'RGBA')
    box = im.getbbox()
    pad = int(10 * scale)
    return im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(w, box[2] + pad), min(h, box[3] + pad)))


if __name__ == '__main__':
    out = sys.argv[1]
    scale = float(sys.argv[2]) if len(sys.argv) > 2 else 2
    for i, j in enumerate(JELLIES, 1):
        im = render(j, scale)
        im.save(f'{out}/jelly-{i}.png', optimize=True)
        print(f'jelly-{i}.png', im.size)
