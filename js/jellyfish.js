// Landing page: a jellyfish drawn as a moving technical drafting, in ink hairlines only.
//   bell        a rounded veil in three tiers, tipped on its side. Each tier is hundreds of fine pleat
//               lines from its top to a crisp wavy hem, a few of them beaded, so tone comes from how
//               closely the lines crowd. It gathers in and opens out to swim.
//   oral arms   four long ribbons from the mouth, joined in one stalk at first: a firm rib with a thin
//               membrane gathered into layers of tight frills, thickest in a crumpled mass by the mouth. They arch up and over, then fall
//               down the page, twisting and crossing
//   tentacles   eight long smooth threads from the rim that sweep away in wide arcs
//   drafting    hidden hems dashed, dash-dot centre lines, a live dimension across the hem
// Everything is drawn fresh each frame. Units: see R and TALL below.
(() => {
  'use strict';

  // x, y: where the top of the bell sits, as a fraction of the window. size: scale. tilt: which way the
  // bell points (0 = straight up, -1.57 = to the left). tempo: speed. tentacles: how many.
  const JELLIES = [
    { x: .17, y: .47, size: .86, tilt: -1.38, tempo: .62, tentacles: 8, seed: 2.6 },
  ];
  const LENGTH = 960;        // units that `size: 1` fits into the window height
  const R = 200, TALL = 195; // open bell: radius of its hem and its height
  const VIEW = .40;          // how much of the bell's opening we see (0 = exactly side-on)
    const INK = '0,0,0';

  const canvas = document.getElementById('jellies');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, dpr = 1, start = performance.now();
  const sstep = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, cap);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
  }

  // ---- drafting pens ----
  let px = 1;                                            // one screen pixel, in units (set per jellyfish)
  const SOLID = [], HIDDEN = [5, 4], CENTRE = [14, 4, 2, 4];
  function pen(alpha, width, dash) {
    ctx.strokeStyle = `rgba(${INK},${alpha})`; ctx.lineWidth = width * px;
    ctx.setLineDash((dash || SOLID).map(d => d * px));
  }
  // Adds a smooth curve through the points to the current path.
  function smooth(xs, ys) {
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 1; i < xs.length - 1; i++) ctx.quadraticCurveTo(xs[i], ys[i], (xs[i] + xs[i + 1]) / 2, (ys[i] + ys[i + 1]) / 2);
    ctx.lineTo(xs[xs.length - 1], ys[ys.length - 1]);
  }
  function line(xs, ys) { ctx.beginPath(); smooth(xs, ys); ctx.stroke(); }
  function seg(x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function curve(f, n, from, to) {                       // points of f(u) for u from..to
    const xs = [], ys = [];
    for (let i = 0; i <= n; i++) { const p = f(from + (to - from) * i / n); xs.push(p[0]); ys.push(p[1]); }
    return [xs, ys];
  }
  // Small upright numerals, placed at a point given in the jellyfish's own units.
  function label(m, x, y, text, alpha) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = `600 ${9 * dpr}px "Inter Tight", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(${INK},${alpha})`;
    ctx.fillText(text, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
    ctx.restore();
  }

  // The bell at one moment. c = how gathered it is (0 open, 1 fully squeezed), t = time.
  // A rounded dome made as a veil: three tiers, one inside the other, each flaring to a wavy hem when
  // open and gathering in when it squeezes. at(q, phi, tier) gives a point on a tier: q runs from the
  // top (0) to the hem (1), phi around it (0 = facing us, PI = the far side).
  const TIERS = [                                        // drawn in this order: innermost first
    { inset: .50, hem: .88, flare: .10, wave: .6, turn: 4.4, pleats: 120 },
    { inset: .76, hem: .95, flare: .20, wave: .8, turn: 2.2, pleats: 170 },
    { inset: 1.00, hem: 1.00, flare: .28, wave: 1.0, turn: 0.0, pleats: 220 },
  ];
  function bellAt(c, t, tempo) {
    const rw = R * (1 - .22 * c), hb = TALL * (1 + .17 * c);
    const at = (q, phi, k = TIERS[2]) => {
      const th = q * Math.PI / 2, edge = sstep(.55, 1, q);
      const ruffle = edge * edge * k.wave * (.070 * Math.sin(7 * phi + k.turn - t * .9 * tempo) + .038 * Math.sin(13 * phi - k.turn + t * .6 * tempo));
      const r = rw * k.inset * Math.pow(Math.sin(th), .80) * (1 + edge * (k.flare * (1 - 1.5 * c) + ruffle));
      return [r * Math.sin(phi), hb * k.hem * (1 - Math.cos(th)) * (1 - .10 * edge * (1 - c)) + ruffle * 60 + r * Math.cos(phi) * VIEW];
    };
    return { hb, rim: rw * (1 + TIERS[2].flare * (1 - 1.5 * c)), at, c };
  }

  function bell(b, m) {
    const HALF = Math.PI / 2;
    for (const k of TIERS) {
      const hemAll = curve(u => b.at(1, u, k), 150, 0, 2 * Math.PI);
      // the far side of the tier: its pleats, faint, and its hem as a hidden line
      ctx.beginPath();
      for (let n = 0; n < k.pleats; n++) { const phi = (n + .5) / k.pleats * 2 * Math.PI; if (Math.cos(phi) < 0) smooth(...curve(u => b.at(u, phi, k), 7, .03, 1)); }
      pen(.07, .4); ctx.stroke();
      pen(.28, .55, HIDDEN); line(...curve(u => b.at(1, u, k), 70, HALF, 3 * HALF));
      // a faint wash of white: each tier veils what is behind it
      const left = curve(u => b.at(u, -HALF, k), 16, 1, .03), right = curve(u => b.at(u, HALF, k), 16, .03, 1);
      const front = curve(u => b.at(1, u, k), 90, HALF, -HALF);
      ctx.beginPath(); smooth(left[0].concat(right[0].slice(1), front[0].slice(1)), left[1].concat(right[1].slice(1), front[1].slice(1))); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
      // the near side: hundreds of hairline pleats; tone comes from how closely they crowd together
      ctx.beginPath();
      for (let n = 0; n < k.pleats; n++) { const phi = (n + .5) / k.pleats * 2 * Math.PI; if (Math.cos(phi) >= 0) smooth(...curve(u => b.at(u, phi, k), 7, .03, 1)); }
      pen(.17, .4); ctx.stroke();
      ctx.beginPath();                                   // every so often a pleat is beaded: a row of dots
      for (let n = 0; n < k.pleats; n += 7) { const phi = (n + .5) / k.pleats * 2 * Math.PI; if (Math.cos(phi) >= -.2) smooth(...curve(u => b.at(u, phi, k), 7, .10, .96)); }
      ctx.lineCap = 'round'; pen(.75, 1.15, DOTS); ctx.stroke(); ctx.lineCap = 'butt';
      pen(.16, .45);
      for (const q of [.55, .80]) line(...curve(u => b.at(q, u, k), 60, -HALF, HALF));               // faint seams around the tier
      pen(.95, 1.2); line(...curve(u => b.at(1, u, k), 110, -HALF, HALF));                           // the hem, crisp
      pen(.45, .6); line(...left); line(...right);
      void hemAll;
    }
    // a cluster of fine dots near the top, where the tiers gather
    ctx.fillStyle = `rgba(${INK},.8)`;
    for (let n = 0; n < 90; n++) {
      const h1 = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin(n * 78.233) * 12543.123) % 1;
      const p = b.at(.12 + .40 * h1 * h1, (h2 - .5) * 2.8, TIERS[2]);
      ctx.beginPath(); ctx.arc(p[0], p[1], (.7 + .7 * h1) * px, 0, 7); ctx.fill();
    }
    // drafting marks: centre line, a cross on the top, a live dimension across the hem
    pen(.45, .6, CENTRE); seg(0, -70, 0, b.hb + 120);
    pen(.8, .7); seg(-7, 0, 7, 0); seg(0, -7, 0, 7);
    const y = -44, r = b.rim;
    pen(.35, .5); seg(-r, b.hb - 6, -r, y - 7); seg(r, b.hb - 6, r, y - 7);
    pen(.7, .6); seg(-r, y, -22, y); seg(22, y, r, y);
    pen(.9, .9); seg(-r - 4, y + 4, -r + 4, y - 4); seg(r - 4, y + 4, r + 4, y - 4);
    label(m, 0, y, String(Math.round(2 * r)), .75);
  }

  // Which way a trailing part points, as an angle on the page (0 = to the right, 1.57 = straight down,
  // negative = upward), turned into the jellyfish's own frame.
  const heading = (j, psi) => j.tilt + Math.PI / 2 - psi;

  // A tentacle: one long, smooth thread from the rim of the bell. There are only a few, spaced around
  // the rim, and they are much longer than the arms: they leave the rim outward, then sweep away in
  // wide, slow arcs, crossing the arms and each other.
  const DOTS = [.1, 3.2];
  function tentacle(b, j, t, k, az, phase) {
    const h1 = Math.abs(Math.sin(k * 12.9898 + j.seed) * 43758.5453) % 1, h2 = Math.abs(Math.sin(k * 78.233 + j.seed) * 12543.123) % 1;
    const N = 90, len = LENGTH * (1.0 + .6 * h1), step = len / N;
    const xs = [], ys = [];
    let [x, y] = b.at(1, az);
    const a0 = Math.atan2(Math.sin(az), .55 + Math.cos(az) * VIEW);       // out from the rim, and a little back along the body
    let flow = heading(j, .95 + .95 * h2);                              // where it ends up pointing on the page: between right-and-down and down-and-left
    while (flow - a0 > Math.PI) flow -= 2 * Math.PI;
    while (flow - a0 < -Math.PI) flow += 2 * Math.PI;   // turn the short way round
    for (let i = 0; i <= N; i++) {
      const s = i / N, turn = sstep(.02, .45, s);
      xs.push(x); ys.push(y);
      const a = a0 * (1 - turn) + flow * turn
        + (.04 + .30 * s) * Math.sin(t * .45 * j.tempo - s * 4.2 + k * 1.7 + j.seed)                    // a wide slow wave
        + .14 * s * Math.sin(t * .8 * j.tempo - s * 9 + k)
        + (k % 2 ? 1 : -1) * 1.6 * Math.pow(s, 5)                                                       // a loose curl at the very end
        + .22 * (1 - s) * (.5 - b.c) + .10 * (1 - s) * Math.sin(phase - s * 4.5);                       // each pulse flicks it
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    pen(.80, .85); line(xs, ys);
    if (k % 3 === 0) { ctx.lineCap = 'round'; pen(.8, 1.2, DOTS); line(xs.map((v, i) => v + 3 * px), ys); ctx.lineCap = 'butt'; }   // a beaded twin on some
  }

  // The oral arms. In the animal they are four long ribbons that grow from the mouth: joined in one
  // thick stalk as they leave the bell, then separate. Each has a firm rib down its middle and a thin
  // membrane on both sides whose edge is gathered into tight, irregular frills. Here they leave the bell
  // together, arch up and over, then fall down the page, twisting and crossing, and curl at the ends.
  const VEIL = 260, LINES = 5, FRILLS = 3;                          // points along an arm, fine lines across it
  const ARMS = [                                         // where it falls to, how far it swings at the bottom, length, width
    { fall: 1.74, back: .55,  len: 1.95, wide: 1.00, phase: 0.0 },
    { fall: 1.98, back: -.35, len: 1.70, wide: .92,  phase: 2.1 },
    { fall: 1.60, back: .30,  len: 1.40, wide: .80,  phase: 4.0 },
    { fall: 1.86, back: .80,  len: 1.20, wide: .70,  phase: 5.6 },
  ];
  function arm(b, j, t, k) {
    const A = ARMS[k], step = LENGTH * A.len / VEIL, psi0 = j.tilt + Math.PI / 2, side = (k - 1.5) / 1.5;
    const cx = [], cy = [], nx = [], ny = [], w = [], fl = [[], [], []], fr = [[], [], []];
    let x = side * 9, y = b.hb * .55;
    for (let i = 0; i <= VEIL; i++) {
      const s = i * A.len / VEIL / 1.95;                 // position along the arm, on the longest arm's scale: all share the first stretch
      const own = sstep(.10, .30, s);                    // 0 while the arms are one stalk, 1 once they have separated
      const psi = psi0 + (-.62 - psi0) * sstep(0, .17, s)                                               // arch up and over
        + (A.fall + .62) * sstep(.16 - .03 * side * own, .46 + .05 * side * own, s)                     // then fall
        + A.back * sstep(.60, 1, s)                                                                     // and swing at the bottom
        + own * ((.05 + .36 * s) * Math.sin(t * .50 * j.tempo - s * 7.5 + A.phase + j.seed)             // slow travelling wave
        + .24 * s * Math.sin(t * .85 * j.tempo - s * 15 + A.phase * 1.7))
        - .10 * b.c * (1 - s);
      const a = heading(j, psi);
      cx.push(x); cy.push(y); nx.push(Math.cos(a)); ny.push(-Math.sin(a));
      const twist = s * 9 + A.phase - t * .30 * j.tempo;
      const turnOn = (.45 + .55 * Math.abs(Math.cos(twist))) * (1 - sstep(.86, 1, i / VEIL));           // face-on or edge-on as it twists; thins away at the tip
      const mass = sstep(0, .07, s) * (1 - sstep(.10, .42, s));                                       // the crumpled mass under the bell
      const half = 24 * A.wide * (1 - .50 * s) * turnOn * (.5 + .5 * sstep(0, .08, s)) * (1 + .5 * mass);
      const frill = A.wide * (30 * (1 - .45 * s) + 46 * mass) * turnOn * sstep(.01, .08, s);
      w.push(half);
      for (let n = 0; n < FRILLS; n++) {                                                               // several frills, one over another
        const amp = 1 - .27 * n, f = 1 + .23 * n, ph = A.phase * (n + 1) + n * 1.9;
        fl[n].push(half + frill * amp * (.50 + .30 * Math.sin(s * 165 * f - t * 2.0 * j.tempo + ph * 3) + .20 * Math.sin(s * 71 * f + t * .9 * j.tempo + ph) * Math.sin(s * 23 + k + n)));
        fr[n].push(half + frill * amp * (.50 + .30 * Math.sin(s * 141 * f - t * 1.7 * j.tempo + ph) + .20 * Math.sin(s * 83 * f + t * .8 * j.tempo + ph * 2) * Math.sin(s * 19 + k * 2 + n)));
      }
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    const edge = (o, wd) => { const xs = [], ys = []; for (let i = 0; i <= VEIL; i++) { xs.push(cx[i] + nx[i] * wd[i] * o); ys.push(cy[i] + ny[i] * wd[i] * o); } return [xs, ys]; };
    const L = edge(1, fl[0]), Rr = edge(-1, fr[0]);
    ctx.beginPath(); smooth(...L); for (let i = VEIL; i >= 0; i--) ctx.lineTo(Rr[0][i], Rr[1][i]); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.24)'; ctx.fill();                   // a faint wash so overlapping arms separate
    ctx.beginPath();                                                       // the gathered folds of the frill, fanning from the rib
    for (let i = 4; i <= VEIL; i++) {
      const lean = 3 * Math.sin(i * .7 + k);                               // folds lean a little, unevenly, like gathered cloth
      const a = Math.min(VEIL, Math.max(0, Math.round(i + lean))), c2 = Math.min(VEIL, Math.max(0, Math.round(i - lean)));
      ctx.moveTo(cx[i] + nx[i] * w[i], cy[i] + ny[i] * w[i]); ctx.lineTo(L[0][a], L[1][a]);
      ctx.moveTo(cx[i] - nx[i] * w[i], cy[i] - ny[i] * w[i]); ctx.lineTo(Rr[0][c2], Rr[1][c2]);
    }
    pen(.20, .4); ctx.stroke();
    ctx.beginPath();                                                       // fine lines along the rib
    for (let n = 0; n < LINES; n++) smooth(...edge(-1 + 2 * (n + .5) / LINES, w));
    pen(.22, .4); ctx.stroke();
    pen(.60, .7); line(...edge(1, w)); line(...edge(-1, w));               // the rib, where the membrane joins it
    ctx.lineCap = 'round'; pen(.75, 1.1, DOTS); line(cx, cy); ctx.lineCap = 'butt';   // beaded line down the middle
    for (let n = FRILLS - 1; n >= 0; n--) {                                // the frilled edges: inner ones lighter, the outer one crisp
      pen(n ? .62 - .12 * n : .95, n ? .7 : 1.1);
      line(...(n ? edge(1, fl[n]) : L)); line(...(n ? edge(-1, fr[n]) : Rr));
    }
  }

  function jelly(j, t) {
    const u = j.size * Math.min(H, W * .8) / LENGTH * dpr;   // pixels per unit; narrow windows size it by width
    const phase = t * 1.5 * j.tempo + j.seed, beat = (phase / (2 * Math.PI)) % 1;
    const c = beat < .32 ? sstep(0, .32, beat) : 1 - sstep(.32, 1, beat);     // a quick squeeze, then a slow relax
    const glide = Math.sin(Math.PI * Math.min(1, beat / .7));                 // the push forward that each squeeze gives
    const tilt = j.tilt + .05 * Math.sin(t * .21 + j.seed);
    const cos = Math.cos(tilt) * u, sin = Math.sin(tilt) * u;
    const cx = (j.x + .012 * Math.sin(t * .13 + j.seed)) * W * dpr + 12 * glide * sin;
    const cy = (j.y + .020 * Math.sin(t * .09 + j.seed * 2)) * H * dpr - 12 * glide * cos;
    const m = [cos, sin, -sin, cos, cx, cy];
    ctx.setTransform(...m);
    px = dpr / u;
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    const b = bellAt(c, t, j.tempo);
    const around = k => (k + .5) / j.tentacles * 2 * Math.PI;
    for (let k = 0; k < j.tentacles; k++) if (Math.cos(around(k)) < 0) tentacle(b, j, t, k, around(k), phase);   // those on the far side
    for (let k = ARMS.length - 1; k >= 0; k--) arm(b, j, t, k);
    bell(b, m);
    for (let k = 0; k < j.tentacles; k++) if (Math.cos(around(k)) >= 0) tentacle(b, j, t, k, around(k), phase);
    ctx.setLineDash([]);
  }

  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const j of JELLIES) jelly(j, t);
  }

  // If the computer can't keep up, draw at a lower resolution instead of stuttering.
  let slow = 0, cap = 2, last = 0;
  function frame(now) {
    if (!document.hidden) {
      draw(reduce.matches ? 3 : (now - start) / 1000);
      slow = last && now - last > 30 ? slow + 1 : 0;   // frames arriving slower than about 33 a second
      if (slow > 30 && cap > 1) { cap = 1; slow = 0; resize(); }
    }
    last = now;
    if (!reduce.matches) requestAnimationFrame(frame);
  }
  new ResizeObserver(() => { resize(); draw(reduce.matches ? 3 : (performance.now() - start) / 1000); }).observe(canvas);
  reduce.addEventListener('change', () => { if (!reduce.matches) requestAnimationFrame(frame); });
  resize(); requestAnimationFrame(frame);
  window.jelliesAt = t => draw(t);                     // for making still captures
})();
