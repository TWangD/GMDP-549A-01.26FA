"""Project 2: draws the cyborg blue whale as one SVG (black ink + hairlines, no text).

Usage: python tools/project2_whale.py project-2/img/whale.svg
The whale faces left on a 1920 x 1080 sheet. The head is animal (solid ink, throat pleats);
behind the break line the body is machine (frames, stringers, plates, core, drive shaft).
Everything is built from the two profile tables below, so reshaping the whale means editing TOP / BOT.
"""
import sys
import numpy as np

W, H = 1920, 1080
X0, L = 215, 1470            # snout x, body length in px
SPLIT_TOP, SPLIT_BOT = 0.50, 0.385   # where the animal ends and the machine starts (fractions of length)

# (position along body 0..1, distance from the centre line as a fraction of length)
TOP = [(0, 0), (.008, .012), (.03, .024), (.08, .040), (.16, .056), (.26, .068), (.38, .074), (.5, .070),
       (.62, .058), (.72, .044), (.82, .029), (.9, .018), (.96, .012), (1, .010)]
BOT = [(0, 0), (.008, .014), (.03, .034), (.08, .062), (.15, .086), (.23, .098), (.31, .097), (.4, .086),
       (.5, .070), (.6, .054), (.7, .040), (.8, .027), (.9, .017), (.96, .012), (1, .010)]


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

top_f, bot_f = hermite(TOP), hermite(BOT)
X = lambda u: X0 + np.asarray(u, float) * L
yc = lambda u: 548 - 78 * np.clip((np.asarray(u, float) - .55) / .45, 0, 1) ** 2 + 14 * np.sin(np.asarray(u, float) * np.pi)
ytop = lambda u: yc(u) - top_f(u) * L
ybot = lambda u: yc(u) + bot_f(u) * L
ymid = lambda u: (ytop(u) + ybot(u)) / 2
half = lambda u: (ybot(u) - ytop(u)) / 2
band = lambda u, f: ymid(u) + f * half(u)          # f = -1 top edge, 0 middle, 1 bottom edge


def pts(xs, ys):
    return ' '.join(f'{a:.1f},{b:.1f}' for a, b in zip(np.atleast_1d(xs), np.atleast_1d(ys)))

def line(u, y):
    return 'M' + pts(X(u), y).replace(' ', 'L')

def smooth(points, closed=True):
    """Catmull-Rom spline through the points, as an SVG path."""
    p = np.array(points, float); n = len(p); d = f'M{p[0,0]:.1f},{p[0,1]:.1f}'
    for i in range(n if closed else n - 1):
        a, b, c, e = p[(i - 1) % n] if closed or i else p[0], p[i], p[(i + 1) % n], p[(i + 2) % n] if closed or i + 2 < n else p[-1]
        c1, c2 = b + (c - a) / 6, c - (e - b) / 6
        d += f'C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {c[0]:.1f},{c[1]:.1f}'
    return d + ('Z' if closed else '')


u = np.linspace(0, 1, 400)
body = 'M' + (pts(X(u), ytop(u)) + ' ' + pts(X(u[::-1]), ybot(u[::-1]))).replace(' ', 'L') + 'Z'

# Mouth line, then the edge of the dark back as it sweeps down behind the jaw.
MOUTH_END = .222
def ink_edge(v):
    v = np.asarray(v, float)
    mouth = yc(v) - .30 * top_f(v) * L + 30 * np.clip((v - .15) / (MOUTH_END - .15), 0, 1) ** 2.2
    t = np.clip((v - MOUTH_END) / (.52 - MOUTH_END), 0, 1)
    back = (1 - t) * (yc(MOUTH_END) - .30 * top_f(MOUTH_END) * L + 30) + t * band(v, .55)
    return np.where(v <= MOUTH_END, mouth, back)

uo = np.linspace(0, .56, 240)
ink = 'M' + (pts(X(uo), ytop(uo)) + ' ' + pts(X(uo[::-1]), ink_edge(uo[::-1]))).replace(' ', 'L') + 'Z'

pleats = []
for k in range(1, 15):
    f = k / 15
    v = np.linspace(.012 + .012 * k, .56, 160)
    e = ink_edge(v)
    pleats.append(line(v, e + (ybot(v) - e) * f ** .9))

split_x_top, split_x_bot = X(SPLIT_TOP), X(SPLIT_BOT)
organic_clip = f'0,0 {split_x_top + 60:.0f},0 {split_x_bot - 60:.0f},{H} 0,{H}'
machine_clip = f'{split_x_top + 60:.0f},0 {W},0 {W},{H} {split_x_bot - 60:.0f},{H}'

# --- machine ---------------------------------------------------------------
frames = []
for v in np.arange(.36, .992, .0195):
    frames.append(f'<ellipse cx="{X(v):.1f}" cy="{ymid(v):.1f}" rx="{max(2.5, half(v) * .17):.1f}" ry="{half(v):.1f}"/>')
um = np.linspace(.34, 1, 220)
stringers = [line(um, band(um, f)) for f in (-.68, -.36, .36, .68)]

def plate(a, b, f0, f1):
    v = np.linspace(a, b, 40)
    return 'M' + (pts(X(v), band(v, f0)) + ' ' + pts(X(v[::-1]), band(v[::-1], f1))).replace(' ', 'L') + 'Z'

plates = [plate(.515, .592, -1, -.36), plate(.612, .651, -1, -.68), plate(.67, .748, -1, -.36),
          plate(.548, .631, .68, 1), plate(.709, .787, .36, 1), plate(.806, .865, -1, -.0), plate(.884, .925, -.36, 1)]
rivets = []
for a, b, f in ((.525, .585, -.5), (.68, .74, -.5), (.555, .625, .84), (.72, .78, .5), (.815, .858, -.2)):
    for v in np.arange(a, b + 1e-6, .0098):
        rivets.append(f'<circle cx="{X(v):.1f}" cy="{band(v, f):.1f}" r="1.7"/>')

core_u = .455
cx, cy, cr = float(X(core_u)), float(ymid(core_u)), float(half(core_u)) * .56
core = ''.join(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{cr * r:.1f}"/>' for r in np.linspace(.3, 1, 9))
shaft_u = np.linspace(core_u, .975, 120)
shaft = line(shaft_u, ymid(shaft_u))
joints = ''.join(f'<circle cx="{X(v):.1f}" cy="{ymid(v):.1f}" r="{5.5 if v < .9 else 4:.1f}"/>' for v in (.6, .7, .8, .88, .94))
pistons = ''
for a, b, fa, fb in ((.612, .668, .5, -.55), (.752, .802, -.5, .25), (.868, .9, .45, -.5)):
    xa, ya, xb, yb = X(a), band(a, fa), X(b), band(b, fb)
    xm, ym = xa + (xb - xa) * .55, ya + (yb - ya) * .55
    pistons += (f'<path d="M{xa:.1f},{ya:.1f}L{xb:.1f},{yb:.1f}" stroke-width="1.6"/>'
                f'<path d="M{xa:.1f},{ya:.1f}L{xm:.1f},{ym:.1f}" stroke-width="6.5"/>'
                f'<circle cx="{xa:.1f}" cy="{ya:.1f}" r="3.4" fill="#000"/><circle cx="{xb:.1f}" cy="{yb:.1f}" r="3.4" fill="#000"/>')

# --- head details ----------------------------------------------------------
eu = .238
ex, ey = float(X(eu)), float(ink_edge(eu)) - 13
eye = ''.join(f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="{r}"/>' for r in (4, 8, 12, 16))
collar = f'<ellipse cx="{X(.325):.1f}" cy="{ymid(.325):.1f}" rx="{half(.325) * .17:.1f}" ry="{half(.325):.1f}"/>'
hv = np.linspace(.085, .165, 30)
hatch = 'M' + (pts(X(hv), band(hv, -.78)) + ' ' + pts(X(hv[::-1]), band(hv[::-1], -.5))).replace(' ', 'L') + 'Z'
jaw_rivets = ''.join(f'<circle cx="{X(v):.1f}" cy="{ink_edge(v) - 7:.1f}" r="1.6"/>' for v in np.arange(.03, .205, .0125))
bu = .178
bx, by = float(X(bu)), float(ytop(bu))
blow = (f'<rect x="{bx - 17:.1f}" y="{by - 7:.1f}" width="34" height="11" fill="#000"/>'
        f'<path d="M{bx + 9:.1f},{by - 7:.1f}V{by - 78:.1f}" stroke="#000" stroke-width="1.3"/><circle cx="{bx + 9:.1f}" cy="{by - 82:.1f}" r="4" fill="#000"/>'
        f'<path d="M{bx - 6:.1f},{by - 7:.1f}V{by - 34:.1f}" stroke="#000" stroke-width="1.3"/>')

# --- fins ------------------------------------------------------------------
fx, fy = float(X(.262)), float(band(.262, .72))
FLIP = .64                   # flipper size
flipper = smooth([(fx + a * FLIP, fy + b * FLIP) for a, b in ((0, 0), (78, 6), (178, 84), (262, 186), (286, 232),
                  (226, 196), (120, 122), (26, 52))])
dv = np.linspace(.742, .792, 12)
dorsal = smooth(list(zip(X(dv), ytop(dv) + 2)) + [(float(X(.804)), float(ytop(.804)) - 30), (float(X(.778)), float(ytop(.778)) - 21)])
tx, ty = float(X(1)), float(yc(1))
FLUKE = .7                   # tail fluke size
fluke_pts = [(tx + a * FLUKE, ty + b * FLUKE) for a, b in ((-50, -14), (28, -70), (92, -168), (128, -196), (108, -122),
             (62, -40), (46, 2), (74, 44), (142, 112), (172, 150), (118, 128), (30, 62), (-50, 14))]
fluke = smooth(fluke_pts)
fluke_ribs = ''.join(f'<path d="M{tx - 30:.1f},{ty:.1f}L{x:.1f},{y:.1f}"/>' for x, y in fluke_pts[2:6] + fluke_pts[7:11])

# --- drawing-board marks ---------------------------------------------------
sx, sy = float(X(0)), float(yc(0))
sonar = ''.join(
    f'<path class="ping" style="animation-delay:{i * .45:.2f}s" d="M{sx - r * np.cos(.62):.1f},{sy - r * np.sin(.62):.1f}A{r},{r} 0 0 0 {sx - r * np.cos(.62):.1f},{sy + r * np.sin(.62):.1f}"/>'
    for i, r in enumerate(range(34, 215, 30)))
ticks = ''.join(f'<path d="M{X(v):.1f},{872 if i % 5 else 862}V884"/>' for i, v in enumerate(np.linspace(0, 1, 31)))
leaders = (f'<path d="M{ex:.1f},{ey - 20:.1f}V{ey - 232:.1f}H{ex + 120:.1f}"/><circle cx="{ex + 120:.1f}" cy="{ey - 232:.1f}" r="3" fill="#000" stroke="none"/>'
           f'<path d="M{cx:.1f},{cy + cr:.1f}V{cy + 262:.1f}H{cx + 150:.1f}"/><circle cx="{cx + 150:.1f}" cy="{cy + 262:.1f}" r="3" fill="#000" stroke="none"/>'
           f'<path d="M{X(.836):.1f},{ytop(.836) - 4:.1f}V{ytop(.836) - 150:.1f}H{X(.836) - 130:.1f}"/><circle cx="{X(.836) - 130:.1f}" cy="{ytop(.836) - 150:.1f}" r="3" fill="#000" stroke="none"/>')

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" fill="none" stroke-linecap="round" stroke-linejoin="round">
<title>Cyborg blue whale</title>
<style>
.ping{{animation:ping 3.2s linear infinite}}
@keyframes ping{{0%,100%{{opacity:.08}}18%{{opacity:.9}}60%{{opacity:.08}}}}
.core{{transform-box:fill-box;transform-origin:center;animation:turn 40s linear infinite}}
@keyframes turn{{to{{transform:rotate(360deg)}}}}
@media (prefers-reduced-motion:reduce){{.ping,.core{{animation:none}}.ping{{opacity:.4}}}}
</style>
<defs>
 <clipPath id="body"><path d="{body}"/></clipPath>
 <clipPath id="animal"><polygon points="{organic_clip}"/></clipPath>
 <clipPath id="machine"><polygon points="{machine_clip}"/></clipPath>
</defs>

<g id="marks" stroke="#000" stroke-width=".8">
 <path d="M70,{sy:.1f}H{W - 70}" stroke-dasharray="26 7 3 7" opacity=".45"/>
 <path d="M{X(0):.1f},884H{X(1):.1f}"/>{ticks}
 <g opacity=".7">{leaders}</g>
 <g id="sonar" stroke-width="1">{sonar}</g>
</g>

<g id="fluke" stroke="#000"><path d="{fluke}" stroke-width="1.8"/><g stroke-width=".8">{fluke_ribs}</g><circle cx="{tx - 30:.1f}" cy="{ty:.1f}" r="6" fill="#000"/></g>

<g id="machine-body" clip-path="url(#machine)">
 <g clip-path="url(#body)" stroke="#000">
  <g id="frames" stroke-width=".9">{''.join(frames)}</g>
  <g id="stringers" stroke-width=".8" opacity=".85">{''.join(f'<path d="{d}"/>' for d in stringers)}</g>
  <g id="plates" fill="#000" stroke="none">{''.join(f'<path d="{d}"/>' for d in plates)}</g>
  <g id="rivets" fill="#fff" stroke="none">{''.join(rivets)}</g>
  <path id="shaft" d="{shaft}" stroke-width="5"/>
  <g id="pistons">{pistons}</g>
  <g id="joints" fill="#fff" stroke-width="1.6">{joints}</g>
 </g>
</g>

<g id="animal-body" clip-path="url(#animal)">
 <g clip-path="url(#body)">
  <g id="pleats" stroke="#000" stroke-width="1.15">{''.join(f'<path d="{d}"/>' for d in pleats)}</g>
  <path id="ink" d="{ink}" fill="#000"/>
  <g id="head-hardware" stroke="#fff" stroke-width="1">
   {collar}<path d="{hatch}"/>
   <g fill="#fff" stroke="none">{jaw_rivets}</g>
  </g>
 </g>
</g>

<g id="core" clip-path="url(#body)"><circle cx="{cx:.1f}" cy="{cy:.1f}" r="{cr + 9:.1f}" fill="#fff" stroke="#000" stroke-width="1.8"/>
 <g stroke="#000" stroke-width=".8">{core}</g>
 <g class="core" stroke="#000" stroke-width="1.4"><circle cx="{cx:.1f}" cy="{cy:.1f}" r="{cr * .64:.1f}" stroke-dasharray="3 9"/><path d="M{cx - cr:.1f},{cy:.1f}H{cx + cr:.1f}M{cx:.1f},{cy - cr:.1f}V{cy + cr:.1f}" stroke-width=".8"/></g>
 <circle cx="{cx:.1f}" cy="{cy:.1f}" r="{cr * .22:.1f}" fill="#000"/></g>

<path id="break" d="M{split_x_top + 60 - (split_x_top - split_x_bot + 120) * (float(ytop(.5)) - 20) / H:.1f},{float(ytop(.5)) - 20:.1f}L{split_x_top + 60 - (split_x_top - split_x_bot + 120) * (float(ybot(.4)) + 20) / H:.1f},{float(ybot(.4)) + 20:.1f}" stroke="#000" stroke-width="1.2"/>
<path id="outline" d="{body}" stroke="#000" stroke-width="2"/>

<g id="eye"><circle cx="{ex:.1f}" cy="{ey:.1f}" r="20" fill="#fff" stroke="#000" stroke-width="1.6"/><g stroke="#000" stroke-width=".9">{eye}</g><circle cx="{ex:.1f}" cy="{ey:.1f}" r="4" fill="#000"/></g>
<g id="blowhole">{blow}</g>
<path id="dorsal" d="{dorsal}" fill="#000"/>
<g id="flipper"><path d="{flipper}" fill="#000"/><circle cx="{fx + 24:.1f}" cy="{fy + 15:.1f}" r="9" fill="#fff" stroke="#000" stroke-width="1.6"/><circle cx="{fx + 24:.1f}" cy="{fy + 15:.1f}" r="3" fill="#000"/></g>
</svg>
'''
open(sys.argv[1], 'w', encoding='utf-8').write(svg)
print(len(svg), 'bytes')
