"""Landing page: renders the PARTS of the cyborg jellyfish as realistically shaded glass and chrome sprites.

Usage: python tools/chrome_jellyfish.py img/jelly [scale]
  Writes bell.png, hub.png, link.png, joint.png, plate.png. js/jellyfish.js assembles and animates them:
  tentacles are chains of link + joint, oral arms are chains of plate, the bell pulses on its bearing ring.
  scale = pixels per unit (default 3). All sizes below are in units; js/jellyfish.js uses the same units.

How it works: every part is a real surface, not a flat drawing. Each pixel gets a depth (how far the
surface bulges toward the viewer), the depth gives a surface direction, and that direction mirrors an
imaginary photo studio (studio() and SOFTBOXES): polished metal reflects it fully, glass mostly at its edges. Because the parts
are described in depth, the same numbers can become a 3D model later.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

R = 200                                # bell radius
BELL_TALL = .98                        # bell height / radius
GORES = 8                              # shell plates across the visible half of the bell

sstep = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
gauss = lambda d, s: np.exp(-(d / s) ** 2)
dome = lambda d, r: np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))      # 1 at the centre of a ball, 0 at its edge


def grid(w, h, scale):
    x = ((np.arange(int(w * scale), dtype=np.float32) + .5) / scale)[None, :]
    y = ((np.arange(int(h * scale), dtype=np.float32) + .5) / scale)[:, None]
    return x, y


def noise(shape, cell, rng):
    small = rng.standard_normal((max(2, shape[0] // cell + 2), max(2, shape[1] // cell + 2))).astype(np.float32)
    return np.asarray(Image.fromarray(small).resize((shape[1], shape[0]), Image.BICUBIC), dtype=np.float32)


# The studio every part mirrors, as soft grey values. Position 0 faces the viewer, +1 is the upper rim of a
# round form, -1 the lower rim. A bright sky above a dark floor gives polished metal its horizon line.
def studio(q):
    sky = .93 - .55 * sstep(.05, .95, q)                    # bright at the horizon, deeper overhead
    floor = .06 + .40 * sstep(.10, .95, -q)                 # dark just under the horizon, lifting toward the bottom
    L = np.where(q >= 0, sky, floor)
    L = L + (.93 - .06) * (sstep(-.02, .02, q) - (q >= 0))  # soften the horizon itself
    for lo, hi, gain in SOFTBOXES:                          # studio lights
        L = L + gain * sstep(lo - .02, lo + .02, q) * (1 - sstep(hi - .02, hi + .02, q))
    return np.clip(L, 0, 1)


SOFTBOXES = [(.12, .26, .10), (.50, .585, .45), (.81, .90, .30), (-.70, -.60, .30)]

# Glass: clear in the middle so you see what is inside. It shows the way thick glass does: a light smoke-grey body, a thin dark line
# at the very edge, a bright band of light just inside it, reflections that grow where the surface turns
# away, a soft shadow on the underside with a glow of gathered light in it, and small sharp highlights.
GLASS_TINT = .10                       # how much the glass body shows in the clear middle (0 = invisible)
GLASS_SMOKE = .30                      # grey of the glass body: it has to be darker than the page to read as glass
GLASS_THICK = .34                      # extra body where you look through more glass, toward the edges
GLASS_SHEEN = .50                      # broad soft reflection of a window across each form
GLASS_EDGE = .80                       # darkness of the thin line at the very edge
GLASS_RIM = .55                        # brightness of the band of light just inside the edge
GLASS_REFLECT = .7                    # strength of the mirror-like reflections at grazing angles
GLASS_SHADE = .22                      # soft shadow on the underside of each form
GLASS_CAUSTIC = .50                    # glow of gathered light inside the underside
GLASS_HIGHLIGHTS = [(.52, .57), (.84, .88)]


def over(c0, a0, c1, a1):
    """Lay (c1, a1) over (c0, a0); colours are straight, not premultiplied."""
    a = a1 + a0 * (1 - a1)
    return (c1 * a1 + c0 * a0 * (1 - a1)) / np.maximum(a, 1e-6), a


def chrome(depth, scale, seed=1, polish=1.0, outline=.7, glass=None):
    """Depth map (NaN = empty) -> RGBA image with soft, photographic shading on a transparent ground.
    glass: optional mask of the pixels that are glass and not metal."""
    rng = np.random.default_rng(seed)
    h, w = depth.shape
    mask = ~np.isnan(depth)
    depth = depth + polish * (2.2 * noise((h, w), int(70 * scale), rng) + .7 * noise((h, w), int(24 * scale), rng)) * mask
    gy, gx = np.gradient(depth, 1 / scale)
    bad = np.isnan(gx) | np.isnan(gy)
    gx, gy = np.nan_to_num(gx), np.nan_to_num(gy)
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    rx, ry, rz = -2 * nz * nz * gx, -2 * nz * nz * gy, 2 * nz * nz - 1
    p = np.arctan2(-ry, rz) / np.pi
    q = p + .035 * np.sin(4.6 * rx + 1.7) + .02 * np.sin(11 * rx - 6 * p) + .05 * polish * noise((h, w), int(90 * scale), rng)
    grain = .018 * rng.standard_normal((h, w)).astype(np.float32)           # micro texture of the surface
    metal = studio(q) * (.80 + .20 * sstep(.05, .5, nz)) + grain            # edges that turn away fall off a little
    metal = np.where(bad, .04, np.clip(metal, 0, 1))
    k = 2 * int(round(outline * .5 * scale)) + 1
    a = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k)), np.float32) / 255
    lum = np.where(mask, metal, .03)
    if glass is not None:
        band = lambda lo, hi: sstep(lo - .012, lo + .012, q) * (1 - sstep(hi - .012, hi + .012, q))
        graze = 1 - nz
        c, al = np.full_like(q, GLASS_SMOKE), GLASS_TINT + GLASS_THICK * sstep(.12, .8, graze)   # smoky body, deeper where the glass is thicker
        c, al = over(c, al, .10, GLASS_SHADE * sstep(.05, .7, -q) * sstep(.3, .75, graze))  # shadow on the underside
        c, al = over(c, al, 1.0, GLASS_CAUSTIC * gauss(q + .40, .05) * sstep(.35, .7, graze))   # gathered light
        fres = .03 + .97 * graze ** 5
        c, al = over(c, al, studio(q), np.clip(GLASS_REFLECT * fres, 0, 1))               # reflections
        c, al = over(c, al, 1.0, GLASS_RIM * gauss(graze - .74, .07))                     # light just inside the edge
        c, al = over(c, al, .03, GLASS_EDGE * sstep(.84, .95, graze))                     # thin dark edge line
        c, al = over(c, al, 1.0, GLASS_SHEEN * sstep(.24, .31, q) * (1 - sstep(.36, .47, q)))   # window sheen
        spec = np.clip(sum(band(lo, hi) for lo, hi in GLASS_HIGHLIGHTS), 0, 1)
        c, al = over(c, al, 1.0, .95 * spec)                                              # highlights
        c = np.clip(c + grain * .5, 0, 1)
        c, al = np.where(bad, .05, c), np.where(bad, .55, al)
        g = glass & mask
        lum = np.where(g, c, lum)
        a = np.where(g, al, a)
    rgba = np.dstack([lum * 255, lum * 255, np.clip(lum * 1.02, 0, 1) * 255, a * 255]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    return im.filter(ImageFilter.GaussianBlur(.35 * scale / 3))                           # take the digital edge off


def bell(scale):
    """440 x 236 units. Separate shell plates over an inner frame, split by a ball-bearing ring; hinged lobes at the rim."""
    x, y = grid(440, 236, scale)
    cx, y0, Hb = 220, 14, R * BELL_TALL
    bx, v = x - cx, (y - y0) / Hb
    vc = np.clip(v, 0, 1.08)
    r = R * np.sqrt(np.clip(1 - (1 - np.minimum(vc, 1)) ** 2, 0, 1)) * (1 - .11 * sstep(.80, 1.02, vc) ** 1.4) + 1e-3
    phi = np.arcsin(np.clip(bx / r, -1, 1))
    step = np.pi / GORES
    lobe = np.abs(np.cos(GORES * phi))
    inside = (np.abs(bx) < r) & (v > 0) & (v < .985 + .06 * lobe ** .6)
    z = np.sqrt(np.clip(r ** 2 - bx ** 2, 0, None))

    # gaps between the shell plates: along every gore and around the bearing ring
    d_seam = np.abs(((phi / step + .5) % 1) - .5) * step * r                 # distance to the nearest gore seam
    d_ring = np.abs(v - .50) * Hb
    gap = np.minimum(np.where(v > .14, d_seam - 4.2, 99), d_ring - 10)
    gap = np.where(v > .86, 99, gap)                                         # the rim lobes are one hinged row
    shell = z + 2.4 * np.cos(2 * GORES * phi) * sstep(.14, .3, v) - 4.5 * np.exp(-np.clip(gap, 0, None) / 2.2)
    frame = z - 12 - 1.8 * np.cos(v * Hb * .8)                               # ribbed inner frame seen through the gaps
    balls = np.zeros_like(z)
    for k in range(-11, 12):                                                 # the bearing: a ring of balls
        d = np.hypot((phi - k * np.pi / 22) * r, (v - .50) * Hb)
        balls = np.maximum(balls, 12.5 * dome(d, 7.2))
    frame = np.where((d_ring < 10) & (balls > 0), z - 12 + balls, frame)
    z = np.where(gap > 0, shell, frame)

    z -= 3.4 * gauss((v - .14) * Hb, 1.6)                                    # cap seam
    z += 3.0 * (1 - sstep(.13, .15, v)) + 9 * dome(np.hypot(bx, v * Hb * 3.2), R * .16)   # cap + apex lens
    for k in range(-GORES // 2, GORES // 2):                                 # bolts at the corners of each plate
        for dv in (.22, .42, .58, .80):
            for side in (-1, 1):
                d = np.hypot((phi - (k + .5 + side * .33) * step) * r, (v - dv) * Hb)
                z += 2.3 * dome(d, 2.8)
    z += 8 * np.sqrt(np.clip(np.sin(np.pi * np.clip((v - .86) / .2, 0, 1)), 0, 1)) * (.25 + .75 * lobe ** .5) * (v > .86)   # rim lobes
    z -= 3.2 * gauss((v - .86) * Hb, 1.5)                                    # hinge line of the lobes
    for k in range(-GORES // 2, GORES // 2 + 1):                             # one hinge pin per lobe
        z += 3.0 * dome(np.hypot((phi - k * step) * r, (v - .90) * Hb), 3.4)
    bolts = z - np.where(gap > 0, shell, frame) > 1.2                       # bolts, hinge pins and the cap lens stay chrome
    return chrome(np.where(inside, z, np.nan), scale, seed=3, glass=(gap > 0) & ~bolts)


def hub(scale):
    """150 x 190 units. The machine throat: a bearing collar, a ribbed bellows and a ball joint the arms hang from."""
    x, y = grid(150, 190, scale)
    bx = x - 75
    s = (y - 34) / 100
    w = 58 * (1 - .42 * np.clip(s, 0, 1)) * (1 + .08 * np.cos(2 * np.pi * (y - 34) / 14))
    round_ = lambda rad: np.sqrt(np.clip(rad ** 2 - bx ** 2, 0, None))
    z = np.where((np.abs(bx) < w) & (s > 0) & (s < 1), round_(w) - 3 * gauss(((y - 34) % 14) - 7, 1.4), np.nan)
    ends = 68 * np.clip(1 - ((y - 21) / 15.5) ** 6, 0, 1) ** .25                # rounded ends, not a box
    collar = np.where((np.abs(bx) < ends) & (y > 6) & (y < 36), round_(68) - 6 * ((y > 12) & (y < 30)), np.nan)
    phi = np.arcsin(np.clip(bx / 68, -1, 1))
    for k in range(-5, 6):                                                   # balls in the collar
        d = np.hypot((phi - k * np.pi / 11) * 68, y - 21)
        collar = np.where((d < 7.5) & (np.abs(bx) < ends), round_(68) - 6 + 11 * dome(d, 7.5), collar)
    d = np.hypot(bx, y - 150)
    ball = np.where(d < 34, 34 * dome(d, 34) - 2.5 * gauss(d - 22, 1.5) + 4 * dome(d, 8) + 6, np.nan)
    return chrome(np.fmax(np.fmax(z, collar), ball), scale, seed=5)


def link(scale):
    """18 x 44 units. One tentacle link: a rod with a collar at each end. Chains of these make a tentacle."""
    x, y = grid(18, 44, scale)
    bx = x - 9
    rho = 3.1 + 2.3 * (gauss(y - 9, 3.2) + gauss(y - 35, 3.2)) + .5 * np.cos((y - 22) * .9) * (np.abs(y - 22) < 9)
    z = np.where((np.abs(bx) < rho) & (y > 3) & (y < 41), np.sqrt(np.clip(rho ** 2 - bx ** 2, 0, None)), np.nan)
    return chrome(z, scale, seed=7, polish=.25, outline=.35, glass=rho < 4.3)      # glass rod, chrome collars


def joint(scale):
    """22 x 22 units. A ball joint with a pin through it, drawn between links."""
    x, y = grid(22, 22, scale)
    d = np.hypot(x - 11, y - 11)
    z = np.where(d < 9, 9 * dome(d, 9) - 1.6 * gauss(d - 5.4, .9) + 2.2 * dome(d, 2.6), np.nan)
    return chrome(z, scale, seed=9, polish=.2, outline=.45, glass=d > 3)             # glass bead on a chrome pin


def plate(scale):
    """96 x 64 units. One arm segment: a curved, scalloped armour plate on a pivot. Overlapping chains make an oral arm."""
    x, y = grid(96, 64, scale)
    bx = x - 48
    top = 8 + 10 * (bx / 44) ** 2
    bottom = 50 + 6 * np.abs(np.cos(bx * np.pi / 29.3)) ** .7 - 9 * (bx / 44) ** 2
    inside = (np.abs(bx) < 44) & (y > top) & (y < bottom)
    t = (y - top) / np.maximum(bottom - top, 1)
    z = 15 * np.sqrt(np.clip(1 - (bx / 44) ** 2, 0, 1)) * (.55 + .45 * np.sin(np.pi * np.clip(t, 0, 1) ** .8))
    z += 2.6 * np.sin(bx * .43 + 3 * t) * t                                 # ruffle toward the free edge
    z -= 3 * gauss(y - top - 9, 1.4) * (np.abs(bx) < 36)                    # seam under the pivot bar
    d = np.hypot(bx, y - 14)
    z += 3 * (1 - sstep(8, 9.5, d)) + 4 * dome(d, 4)                        # the pivot bearing
    return chrome(np.where(inside, z, np.nan), scale, seed=11, polish=.5, outline=.4, glass=d > 9.5)   # glass plate, chrome pivot


if __name__ == '__main__':
    out = sys.argv[1]
    scale = float(sys.argv[2]) if len(sys.argv) > 2 else 3
    for name, make, s in (('bell', bell, scale), ('hub', hub, scale), ('link', link, scale * 2), ('joint', joint, scale * 2), ('plate', plate, scale)):
        im = make(s)
        im.save(f'{out}/{name}.png', optimize=True)
        print(f'{name}.png', im.size)
