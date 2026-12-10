"""Landing page: renders the cyborg blue whale as high-contrast chrome (black ink + white light, transparent ground).

Usage: python tools/chrome_whale.py img/whale.png [scale]
  scale = pixels per sheet unit of the working render (default 3); the sheet is 1920 x 1080 units.

How it works: the whale is a real surface, not a flat drawing. Every pixel gets a depth (how far the
surface bulges toward the viewer), the depth gives a surface direction, and that direction mirrors an
imaginary studio (ENV below). The mirror image is then cut to pure black and white. The same tables
(TOP, BOT, WIDTH and the fins) describe the whale in depth, so they can become a 3D model later.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

W, H = 1920, 1080
X0, L = 215, 1470                      # snout x and body length, in sheet units

# (position along the body 0..1, distance from the centre line as a fraction of length)
TOP = [(0, 0), (.008, .012), (.03, .024), (.08, .040), (.16, .056), (.26, .068), (.38, .074), (.5, .070),
       (.62, .058), (.72, .044), (.82, .029), (.9, .018), (.96, .012), (1, .010)]
BOT = [(0, 0), (.008, .014), (.03, .034), (.08, .062), (.15, .086), (.23, .098), (.31, .097), (.4, .086),
       (.5, .070), (.6, .054), (.7, .040), (.8, .027), (.9, .017), (.96, .012), (1, .010)]
WIDTH = [(0, 1.05), (.3, 1.0), (.6, .9), (.85, .62), (1, .5)]   # half-width toward the viewer / half-height
SEAMS = [.300, .470, .560, .640, .705, .760, .808, .850, .886, .917, .943, .965, .983]   # ring joints
TAIL_FROM = .705                       # from here back, every segment bulges like an articulated tail
MOUTH_END = .222
PLEATS = 11


def hermite(table):
    xs, ys = np.array(table, float).T
    m = np.gradient(ys, xs)
    def f(x):
        x = np.clip(np.asarray(x, float), xs[0], xs[-1])
        i = np.clip(np.searchsorted(xs, x, side='right') - 1, 0, len(xs) - 2)
        h = xs[i + 1] - xs[i]; t = (x - xs[i]) / h
        return ((2*t**3 - 3*t**2 + 1) * ys[i] + (t**3 - 2*t**2 + t) * h * m[i]
                + (-2*t**3 + 3*t**2) * ys[i + 1] + (t**3 - t**2) * h * m[i + 1])
    return f

top_f, bot_f, width_f = hermite(TOP), hermite(BOT), hermite(WIDTH)
Xu = lambda u: X0 + np.asarray(u, float) * L
yc = lambda u: 548 - 78 * np.clip((np.asarray(u, float) - .55) / .45, 0, 1) ** 2 + 14 * np.sin(np.asarray(u, float) * np.pi)
ytop = lambda u: yc(u) - top_f(u) * L
ybot = lambda u: yc(u) + bot_f(u) * L
ymid = lambda u: (ytop(u) + ybot(u)) / 2
half = lambda u: (ybot(u) - ytop(u)) / 2
band = lambda u, f: ymid(u) + f * half(u)

def jaw_edge(v):
    """The mouth line, continued behind the jaw as the seam between back and belly."""
    v = np.asarray(v, float)
    mouth = yc(v) - .30 * top_f(v) * L + 30 * np.clip((v - .15) / (MOUTH_END - .15), 0, 1) ** 2.2
    t = np.clip((v - MOUTH_END) / (.52 - MOUTH_END), 0, 1)
    back = (1 - t) * (yc(MOUTH_END) - .30 * top_f(MOUTH_END) * L + 30) + t * band(v, .55)
    return np.where(v <= MOUTH_END, mouth, back)

sstep = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
gauss = lambda d, s: np.exp(-(d / s) ** 2)


def noise(shape, cell, rng):
    small = rng.standard_normal((max(2, shape[0] // cell + 2), max(2, shape[1] // cell + 2))).astype(np.float32)
    im = Image.fromarray(small).resize((shape[1], shape[0]), Image.BICUBIC)
    return np.asarray(im, dtype=np.float32)


def blade(x, y, root, angle, length, chord, thick, sweep=0.0, power=.6, taper=1.0):
    """A fin: a lens-shaped blade from `root`, pointing along `angle` (degrees, 0 = toward the tail, 90 = down)."""
    a0 = np.deg2rad(angle)
    dx, dy = x - root[0], y - root[1]
    a = dx * np.cos(a0) + dy * np.sin(a0)
    b = -dx * np.sin(a0) + dy * np.cos(a0)
    s = np.clip(a / length, 0, 1)
    c = chord * np.sin(np.pi * s ** power) ** taper + 1e-6
    q = (b - sweep * s ** 2) / c
    inside = (a > 0) & (a < length) & (np.abs(q) < 1)
    return np.where(inside, thick * np.sqrt(np.clip(1 - q ** 2, 0, 1)) * (.35 + .65 * np.sin(np.pi * s ** .5)), np.nan)


def disc(x, y, cx, cy, R, rise, rings=(), dome=None, bolts=0):
    """A machined round boss: flat raised disc with grooves, optional centre dome and bolt circle."""
    r = np.hypot(x - cx, y - cy)
    z = rise * (1 - sstep(R - 1.6, R + 1.6, r))
    for rr in rings:
        z -= rise * .9 * gauss(r - rr, 1.5) * (r < R)
    if dome:
        z += dome[1] * np.sqrt(np.clip(1 - (r / dome[0]) ** 2, 0, 1))
    if bolts:
        for k in range(bolts):
            bx, by = cx + (R - 7) * np.cos(2 * np.pi * k / bolts), cy + (R - 7) * np.sin(2 * np.pi * k / bolts)
            z += 2.2 * np.sqrt(np.clip(1 - (np.hypot(x - bx, y - by) / 2.8) ** 2, 0, 1))
    return z


# ENV: what the chrome mirrors, as bands of light. Positions run from 0 (facing the viewer) to 1 (the upper
# rim of a round form) and to -1 (the lower rim). Everything outside a band is ink.
LIGHT_BANDS = [(.04, .30), (.50, .585), (.81, .90),          # wall light, ceiling strip, rim light on the back
               (-.40, -.07), (-.70, -.60)]                  # floor bounce, low fill light


def studio(rx, ry, rz, wob):
    """Returns 1 for light, 0 for ink, for a mirrored ray (rx, ry, rz)."""
    p = np.arctan2(-ry, rz) / np.pi
    q = p + .035 * np.sin(4.6 * rx + 1.7) + .02 * np.sin(11 * rx - 6 * p) + wob
    s = .009
    light = np.zeros_like(q)
    for lo, hi in LIGHT_BANDS:
        light += sstep(lo - s, lo + s, q) * (1 - sstep(hi - s, hi + s, q))
    return np.clip(light, 0, 1)


def render(scale):
    w, h = int(W * scale), int(H * scale)
    xs = (np.arange(w, dtype=np.float32) + .5) / scale
    ys = (np.arange(h, dtype=np.float32) + .5) / scale
    x, y = xs[None, :], ys[:, None]
    u = (xs - X0) / L
    uc = np.clip(u, 0, 1)
    ym, hf, edge, yb = [f(uc).astype(np.float32)[None, :] for f in (ymid, half, jaw_edge, ybot)]
    u2 = u[None, :]
    t = (y - ym) / np.maximum(hf, 1e-3)
    inside = (np.abs(t) < 1) & (u2 > 0) & (u2 < 1)
    round_ = np.sqrt(np.clip(1 - t ** 2, 0, 1))
    z = width_f(uc).astype(np.float32)[None, :] * hf * round_

    # throat pleats: a ribbed grille under the jaw
    s = np.clip((y - edge) / np.maximum(yb - edge, 1e-3), 0, 1)
    fade = sstep(.015, .07, u2) * (1 - sstep(.44, .56, u2)) * (y > edge)
    z += 0.8 * np.cos(2 * np.pi * PLEATS * s ** .9) * fade * sstep(0, .06, s)
    # mouth line, and the seam it becomes behind the jaw
    z -= (5.5 * (u2 <= MOUTH_END + .004) + 3.2 * (u2 > MOUTH_END + .004) * (1 - sstep(.48, .54, u2))) * gauss(y - edge, 2.1) * sstep(.004, .02, u2)
    # ring joints, drawn as arcs so the body reads as round; tail segments bulge
    for us in SEAMS:
        z -= 4.2 * gauss(x - (Xu(us) + .16 * hf * round_), 1.7)
    st = np.array([s_ for s_ in SEAMS if s_ >= TAIL_FROM] + [1.0])
    seg = np.clip(np.searchsorted(st, uc, side='right') - 1, 0, len(st) - 2)
    frac = np.clip((uc - st[seg]) / (st[seg + 1] - st[seg]), 0, 1) * (uc >= TAIL_FROM)
    z += (2.6 * np.sin(np.pi * frac)).astype(np.float32)[None, :] * round_
    # side seam along the flank
    z -= 3.0 * gauss((t - .13) * hf, 1.6) * sstep(.30, .33, u2) * (1 - sstep(.94, .97, u2))
    # cooling louvres behind the eye
    for k in range(6):
        xl = Xu(.262 + k * .0135) + .32 * (y - ym)
        slot = (t > -.62) & (t < -.12)
        z += (-4.6 * gauss(x - xl, 2.3) + 2.0 * gauss(x - xl - 5.5, 2.6)) * slot
    # bolts beside the ring joints
    for us in SEAMS[1:8]:
        for f in (-.62, -.2, .5):
            bx, by = Xu(us) + .16 * half(us) * np.sqrt(1 - f * f) + 9, band(us, f)
            z += 2.4 * np.sqrt(np.clip(1 - (np.hypot(x - bx, y - by) / 3.1) ** 2, 0, 1))
    # lens eye and the big round hatch on the flank
    ex, ey = Xu(.238), jaw_edge(.238) - 13
    z += disc(x, y, ex, ey, 22, 2.6, rings=(16.5,), dome=(12, 8))
    hx, hy = Xu(.405), band(.405, -.14)
    z += disc(x, y, hx, hy, 46, 3.4, rings=(31, 17), dome=(10, 6.5), bolts=10)

    z = np.where(inside, z, np.nan)
    rng = np.random.default_rng(7)

    # fins sit in front of / behind the body by a depth offset
    fx, fy = Xu(.262), band(.262, .70)
    flip = blade(x, y, (fx - 8, fy - 4), 40, 236, 34, 12, sweep=40, power=.62) + 150
    flip_joint = np.where(np.hypot(x - (fx + 14), y - (fy + 10)) < 21, 165 + disc(x, y, fx + 14, fy + 10, 19, 3, rings=(12.5,), dome=(7, 5)), np.nan)
    dors = blade(x, y, (Xu(.752), ytop(.752) + 5), -27, 62, 15, 5, sweep=-9, power=.5) + 6
    tx, ty = Xu(.992), yc(.992)
    fluke_near = blade(x, y, (tx - 6, ty), 47, 168, 31, 7, sweep=-26, power=.5) + 30
    fluke_far = blade(x, y, (tx - 6, ty), -58, 158, 29, 7, sweep=24, power=.5) - 40
    layers = [fluke_far, z, dors, fluke_near, flip, flip_joint]
    depth = np.full((h, w), np.nan, np.float32)
    for layer in layers:
        layer = layer.astype(np.float32)
        take = ~np.isnan(layer) & (np.isnan(depth) | (layer > depth))
        depth[take] = layer[take]
    mask = ~np.isnan(depth)

    # hand-polished surface: very slight waviness makes the reflections break into liquid shapes
    depth += (2.6 * noise((h, w), int(80 * scale), rng) + .8 * noise((h, w), int(26 * scale), rng)) * mask

    gy, gx = np.gradient(depth, 1 / scale)
    bad = np.isnan(gx) | np.isnan(gy)
    gx, gy = np.nan_to_num(gx), np.nan_to_num(gy)
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    nx, ny = -gx * nz, -gy * nz
    rx, ry, rz = 2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1
    wob = .06 * noise((h, w), int(90 * scale), rng)
    light = studio(rx, ry, rz, wob)
    light[bad] = 0

    alpha = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * int(round(1.1 * scale)) + 1))
    a = np.asarray(alpha, np.float32) / 255
    lum = np.where(mask, light, 0)
    rgba = np.dstack([lum * 255, lum * 255, lum * 255, a * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')


if __name__ == '__main__':
    scale = float(sys.argv[2]) if len(sys.argv) > 2 else 3
    im = render(scale)
    out_w = min(im.width, 3840)
    if im.width != out_w:
        im = im.resize((out_w, out_w * H // W), Image.LANCZOS)
    box = im.getbbox()                               # trim the empty sheet around the whale
    pad = 24 * out_w // W
    im = im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad)))
    im.save(sys.argv[1], optimize=True)
    print(im.size)
