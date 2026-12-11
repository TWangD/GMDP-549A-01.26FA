// Landing page: jellyfish drawn as a moving technical drafting, in fine ink lines only.
//   bell        a rounded veil in three tiers: hundreds of fine pleat lines down to a wavy hem, a few of them beaded
//   oral arms   four long ribbons from the mouth: a firm rib with a thin membrane gathered into layers of frills
//   tentacles   long smooth threads from the rim, hanging in slack curves
//   drafting    on the main one: centre line, plumb line and lean arcs, construction ellipse, station ticks;
//               ruler ticks on the window's top and left edges and a scale bar bottom right. No figures.
// One main jellyfish (FRONT) and several faint ones behind it (GHOSTS). Everything is drawn fresh as it moves.
(() => {
  'use strict';

  // x, y: where the top of the bell sits, as a fraction of the window. size: scale. tilt: which way the
  // bell points (0 = straight up, -1.57 = to the left). tempo: speed.
  // Two poses of the same animal, layered: the arching one drawn very faintly underneath, the hanging one on top.
  //   hanging   the bell seen from below, the arms hanging as one crumpled frilly column, tentacles hanging loose
  //   arching   the bell at the left seen at three quarters, arms arching over and falling at the right
  // Add ?pose=1 (arching only) or ?pose=2 (hanging only) to the address to see one alone.
  const ONLY = new URLSearchParams(location.search).get('pose');
  // set: 0 = the hanging pose, 1 = the arching pose. x, y: where the top of the bell sits, as a fraction of the window.
  // size: scale. tilt: which way the bell points (0 = straight up, -1.57 = to the left). ink: strength (1 = full).
  const FRONT = { set: 0, x: .30, y: .18, size: 1.4, tilt: -.55, tempo: .62, seed: 2.6, ink: 1, draft: true };
  const GHOSTS = [                                       // the faint ones behind, drawn in this order
    { set: 1, x: .80, y: .22, size: .34, tilt: -.35, tempo: .40, seed: 8.0, ink: .09 },
    { set: 0, x: .90, y: .52, size: .50, tilt: .45,  tempo: .45, seed: 1.2, ink: .10 },
    { set: 0, x: .09, y: .70, size: .38, tilt: -.95, tempo: .50, seed: 3.3, ink: .09 },
    { set: 1, x: .56, y: .97, size: .62, tilt: -2.25, tempo: .42, seed: 5.0, ink: .10 },
    { set: 1, x: .03, y: .40, size: 1.425, tilt: -1.02, tempo: .62, seed: 2.6, ink: .18 },   // the big one: 150%, running off the page
  ];
  const JELLIES = ONLY === '1' ? [{ ...GHOSTS[4], size: .95, x: .10, y: .39, ink: 1 }] : ONLY === '2' ? [FRONT] : [FRONT];
  const BEHIND = ONLY ? [] : GHOSTS;
  // how the arms leave the bell: the direction they lift to (null = straight out of the mouth), where along their
  // length they turn to fall, how big the crumpled mass by the mouth is and how far down it reaches, the bell's turn toward us
  const POSES = [
    { lift: null, turn: [.16, .50], crumple: 1.2, massEnd: .80, longest: 1.55, view: .84 },
    { lift: -.36, turn: [.26, .62], crumple: 1, massEnd: .42, longest: 2.45, view: .60 },
  ];
  let POSE = POSES[0], ARMS, TENTACLES, WARP;
  // How it moves. PACE: speed of everything (1 = the original pace). PULSE: how deep the bell's beat is.
  // DRIFT: how far it leans, rolls and wanders. SWAY: how far the arms and tentacles swing.
  const PACE = .38, PULSE = .26, DRIFT = .40, SWAY = .60;
  const LENGTH = 960;        // units that `size: 1` fits into the window height
  const R = 262, TALL = 250; // open bell: radius of its hem and its height
  let VIEW = -.62;           // how far the bell is turned toward us (0 = exactly side-on; negative = we look up into its opening). It drifts.
  const NEAR = .20;          // perspective: how much bigger the near side of the rim is drawn than the far side
    const INK = '0,0,0';

  const canvas = document.getElementById('jellies');
  if (!canvas) return;
  let ctx = canvas.getContext('2d');
  const front = ctx; let back = null;                      // the faint ones share one sheet, laid behind the main one
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, dpr = 1, start = performance.now();
  const sstep = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / Math.max(1, r.width * r.height)));   // sharp, but never more pixels than can be redrawn smoothly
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
  // Rows of dots. Each row has a fixed number of dots at fixed places along its line, so the dots ride
  // with the line as it moves. All the dots of one call are filled together.
  function dotsBegin() { ctx.beginPath(); }
  function dot(x, y, r) { ctx.rect(x - r * .89, y - r * .89, r * 1.78, r * 1.78); }   // at this size a square reads as a round dot, and draws far faster
  function dotRow(xs, ys, i0, i1, count, r, dx) {         // along the points i0..i1 of a line
    for (let n = 0; n < count; n++) {
      const f = i0 + (i1 - i0) * (n + .5) / count, i = Math.min(i1 - 1, Math.floor(f)), g = f - i;
      dot(xs[i] + (xs[i + 1] - xs[i]) * g + (dx || 0), ys[i] + (ys[i + 1] - ys[i]) * g, r);
    }
  }
  function dotsEnd(alpha) { ctx.fillStyle = `rgba(${INK},${alpha})`; ctx.fill(); }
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
  const TIERS = [                                        // innermost first
    { inset: .50, hem: .88, flare: .10, wave: .6, turn: 4.4, pleats: 120 },
    { inset: .76, hem: .95, flare: .20, wave: .8, turn: 2.2, pleats: 170 },
    { inset: 1.00, hem: 1.00, flare: .28, wave: 1.0, turn: 0.0, pleats: 220 },
  ];
  function bellAt(c, t, tempo) {
    const rw = R * (1 - .22 * c), hb = TALL * (1 + .17 * c);
    const at = (q, phi, k = TIERS[2]) => {
      const th = q * Math.PI / 2, edge = sstep(.55, 1, q);
      const ruffle = edge * edge * k.wave * (.070 * Math.sin(7 * phi + k.turn - t * .9 * tempo) + .038 * Math.sin(13 * phi - k.turn + t * .6 * tempo));
      const lop = 1 + .07 * Math.sin(phi + 1.3 + .4 * Math.sin(t * .23 * tempo)) + .04 * Math.sin(2 * phi - t * .31 * tempo);   // a living bell is never quite round
      const r = rw * k.inset * Math.pow(Math.sin(th), .80) * (1 + edge * (k.flare * (1 - 1.5 * c) + ruffle)) * lop * (1 + NEAR * q * Math.cos(phi));
      const deep = Math.sqrt(1 - VIEW * VIEW);              // turned toward us, the bell looks shorter
      return [r * Math.sin(phi), hb * k.hem * deep * (1 - Math.cos(th)) * (1 - .10 * edge * (1 - c)) + ruffle * 60 + r * Math.cos(phi) * VIEW];
    };
    return { hb, rim: rw * (1 + TIERS[2].flare * (1 - 1.5 * c)), at, c };
  }

  function bell(b, m) {
    for (const k of [...TIERS].reverse()) {             // looking into the bell, the inner tiers are in front
      const hem = curve(u => b.at(1, u, k), 200, 0, 2 * Math.PI);
      // a faint wash of white inside the hem: each tier veils what is behind it
      ctx.beginPath(); smooth(...hem); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.17)'; ctx.fill();
      // hundreds of hairline pleats from the top to the hem; tone comes from how closely they crowd.
      // Those on the side turned away from us are fainter.
      for (const near of [false, true]) {
        ctx.beginPath();
        for (let n = 0; n < k.pleats; n++) { const phi = (n + .5) / k.pleats * 2 * Math.PI; if ((Math.cos(phi) >= 0) === near) smooth(...curve(u => b.at(u, phi, k), 8, .03, 1)); }
        pen(near ? .17 : .11, .4); ctx.stroke();
      }
      dotsBegin();                                       // every so often a pleat is beaded: a row of dots
      const beads = Math.max(4, Math.round(TALL * k.hem * 1.25 / (3.3 * px)));
      for (let n = 0; n < k.pleats; n += 7) {
        const phi = (n + .5) / k.pleats * 2 * Math.PI;
        const [xs, ys] = curve(u => b.at(u, phi, k), 16, .10, .96); dotRow(xs, ys, 0, 16, beads, .53 * px);
      }
      dotsEnd(.55);
      pen(.15, .45);
      for (const q of [.55, .80]) { const [xs, ys] = curve(u => b.at(q, u, k), 100, 0, 2 * Math.PI); ctx.beginPath(); smooth(xs, ys); ctx.closePath(); ctx.stroke(); }   // faint seams around the tier
      pen(.50, .7); ctx.beginPath(); smooth(...hem); ctx.closePath(); ctx.stroke();                  // the hem, a soft line all the way round
    }
    // a cluster of fine dots near the top, where the tiers gather
    ctx.fillStyle = `rgba(${INK},.8)`;
    for (let n = 0; n < 90; n++) {
      const h1 = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, h2 = Math.abs(Math.sin(n * 78.233) * 12543.123) % 1;
      const p = b.at(.12 + .40 * h1 * h1, (h2 - .5) * 2.8, TIERS[2]);
      ctx.beginPath(); ctx.arc(p[0], p[1], (.7 + .7 * h1) * px, 0, 7); ctx.fill();
    }
  }

  // Which way a trailing part points, as an angle on the page (0 = to the right, 1.57 = straight down,
  // negative = upward), turned into the jellyfish's own frame.
  const heading = (j, psi) => j.tilt + Math.PI / 2 - psi;

  // The tentacles: a few long, smooth threads from the rim, each with its own planned sweep that carries it
  // off the page. Directions are angles on the page: 0 = to the right, 1.57 = straight down, -1.57 = up.
  //   side    which side of the bell it starts on  from, via, to   the direction it starts in, bends to, ends in
  //   bend    how far along it bends (0..1)       len             its length
  //   near    perspective: above 1 it comes toward us and thickens along its length, below 1 it recedes and thins
  const TENTACLE_SETS = [[
    { side: 2.6,  from: 1.75, via: 1.50, to: 1.95, bend: .45, len: 1.05, near: 1.6 },                // hanging from the left of the rim
    { side: 2.1,  from: 1.45, via: 1.80, to: 1.30, bend: .40, len: 1.20, near: .5 },
    { side: 1.7,  from: 1.70, via: 1.35, to: 1.75, bend: .50, len: 1.25, near: 2.0, beads: true },
    { side: 1.2,  from: 1.50, via: 1.85, to: 1.45, bend: .45, len: 1.15, near: .45 },
    { side: .7,   from: 1.30, via: 1.70, to: 2.05, bend: .40, len: 1.30, near: 1.5 },                // crossing in front of the arms
    { side: .2,   from: 1.15, via: 1.55, to: 1.20, bend: .50, len: 1.20, near: .4, beads: true },
    { side: -.2,  from: 1.00, via: 1.50, to: .85,  bend: .40, len: 1.35, near: 1.8 },                // from the right of the rim, trailing away right
    { side: -.6,  from: .90,  via: 1.30, to: .60,  bend: .45, len: 1.10, near: .4 },
  ], [
    { side: -1.9, from: .25,  via: -.60, to: -1.75, bend: .40, len: .62, near: .45 },                 // along the top of the bell, then up through the title and off the top
    { side: 3.0,  from: -2.1, via: -2.05, to: -1.9, bend: .50, len: .30, near: 1.8 },                 // straight off the left edge
    { side: 2.2,  from: 2.3,  via: 1.9,  to: 2.6,   bend: .50, len: .60, near: 2.2, beads: true },    // down and off the bottom left
    { side: 1.4,  from: 1.4,  via: .70,  to: 1.30,  bend: .40, len: 1.10, near: .5 },                  // under the arms and off the bottom
    { side: .5,   from: .20,  via: -.20, to: .50,   bend: .50, len: 1.50, near: .4 },                  // far away to the right, off the right edge
    { side: -1.0, from: -.70, via: -.35, to: -.10,  bend: .55, len: 1.40, near: .35, beads: true },    // high across the page, off the top right
  ]];
  function tentacle(b, j, t, k, phase) {
    const T = TENTACLES[k], N = 170, step = LENGTH * T.len / N;
    const xs = [], ys = [];
    // it starts at the point of the rim that lies furthest toward `side` (a direction on the page)
    const want = heading(j, T.side), wx = Math.sin(want), wy = Math.cos(want);
    // (the place round the rim is a blend of those near that extreme, so the root glides round the rim instead of
    // hopping; the root itself is then a point of the hem line, so the tentacle is joined to the bell)
    const ds = []; let best = -1e9;
    for (let n = 0; n < 96; n++) { const p = b.at(1, n / 96 * 2 * Math.PI), d = p[0] * wx + (p[1] - b.hb * .5) * wy; ds.push(d); if (d > best) best = d; }
    let pc = 0, ps = 0;
    for (let n = 0; n < 96; n++) { const w = Math.exp((ds[n] - best) / 7), phi = n / 96 * 2 * Math.PI; pc += Math.cos(phi) * w; ps += Math.sin(phi) * w; }
    const root = Math.atan2(ps, pc), p1 = b.at(1, root), p0 = b.at(.90, root);
    let x = p1[0], y = p1[1];
    const grown = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);   // the way the bell's own pleat runs into the hem: the tentacle grows on from it
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      xs.push(x); ys.push(y);
      const psi = T.from + (T.via - T.from) * sstep(0, T.bend, s) + (T.to - T.via) * sstep(T.bend, T.bend + (1 - T.bend) * .5, s)
        + sstep(.02, .22, s) * (.36 * Math.sin(s * 3.4 + k * 2.3 + .10 * t) + .22 * Math.sin(s * 7.9 + k * 4.1 - .14 * t) + .10 * Math.sin(s * 15 + k * 1.3))   // slack: it hangs in loose uneven curves
        + .55 * s * s * Math.sin(s * 5.2 + k * 3.1 + .08 * t)                                                 // and wanders more and more toward its free end
        + SWAY * (.02 + .10 * s) * Math.sin(t * .45 * j.tempo - s * 5 + k * 1.7 + j.seed)                      // a wide slow wave
        + SWAY * .04 * Math.sin(t * .8 * j.tempo - s * 11 + k)
        + .16 * (1 - s) * (1 - s) * (.5 - b.c) + .07 * (1 - s) * Math.sin(phase - s * 5);               // each pulse flicks it
      let a = heading(j, psi), turn = grown - a;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      a += turn * (1 - sstep(0, .16, s));                  // it leaves the rim the way the bell is going, then eases into its own sweep
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    const PARTS = 8;                                     // drawn in overlapping pieces so its weight can change along it
    for (let n = 0; n < PARTS; n++) {
      const f = (n + .5) / PARTS, grow = 1 + (T.near - 1) * f, i0 = Math.floor(n * N / PARTS), i1 = Math.min(N, Math.floor((n + 1) * N / PARTS) + 1);
      pen(Math.min(.62, .30 + .12 * grow), .55 * grow); line(xs.slice(i0, i1 + 1), ys.slice(i0, i1 + 1));
      if (T.beads) { dotsBegin(); dotRow(xs, ys, i0, Math.min(N, Math.floor((n + 1) * N / PARTS)), Math.max(1, Math.round(LENGTH * T.len / PARTS / (3.3 * Math.max(1, grow * .8) * px))), .45 * Math.max(.8, grow) * px, 3 * grow * px * sstep(0, .3, f)); dotsEnd(.7); }
    }
  }

  // The oral arms. In the animal they are four long ribbons that grow from the mouth: joined in one
  // thick stalk as they leave the bell, then separate. Each has a firm rib down its middle and a thin
  // membrane on both sides whose edge is gathered into tight, irregular frills. Here they leave the bell
  // together, arch up and over, then fall down the page, twisting and crossing, and curl at the ends.
  const VEIL = 320, LINES = 5, FRILLS = 3;                          // points along an arm, fine lines across it
  const WARPS = [3.2, 1.3];                        // how unevenly the frills are spaced
  const ARM_SETS = [[
    { fall: 1.60, back: 1.30, len: 1.55, wide: 1.15, phase: 0.0 },       // the main column: down, then sweeping to the lower left
    { fall: 1.30, back: .75,  len: 1.30, wide: 1.05, phase: 2.1 },
    { fall: 2.05, back: .70, len: 1.15, wide: .95, phase: 4.0 },
    { fall: 2.55, back: .45,  len: 1.20, wide: .85,  phase: 5.6 },       // one trails away to the left
  ], [                                         // where it falls to, how far it swings at the bottom, length, width
    { fall: 1.74, back: .55,  len: 2.45, wide: 1.00, phase: 0.0 },
    { fall: 1.98, back: -.35, len: 2.15, wide: .92,  phase: 2.1 },
    { fall: 1.60, back: .30,  len: 1.80, wide: .80,  phase: 4.0 },
    { fall: 1.86, back: .80,  len: 1.50, wide: .70,  phase: 5.6 },
  ]];
  function arm(b, j, t, k) {
    const A = ARMS[k], step = LENGTH * A.len / VEIL, psi0 = j.tilt + Math.PI / 2, side = (k - 1.5) / 1.5;
    const cx = [], cy = [], nx = [], ny = [], w = [], fl = [[], [], []], fr = [[], [], []];
    let x = side * 9, y = b.hb * .30;
    for (let i = 0; i <= VEIL; i++) {
      const s = i * A.len / VEIL / POSE.longest;                 // position along the arm, on the longest arm's scale: all share the first stretch
      const own = sstep(.10, .30, s);                    // 0 while the arms are one stalk, 1 once they have separated
      const lift = POSE.lift === null ? psi0 : POSE.lift;
      const psi = psi0 + (lift - psi0) * sstep(.02, .24, s)                                              // arch up and over
        + (A.fall - lift) * sstep(POSE.turn[0] + .09 * side * own, POSE.turn[1] + .12 * side * own, s)                     // run across the page, then fall
        + A.back * sstep(.74, 1, s)                                                                     // and swing at the bottom
        + own * SWAY * ((.05 + .36 * s) * Math.sin(t * .50 * j.tempo - s * 7.5 + A.phase + j.seed)             // slow travelling wave
        + .24 * s * Math.sin(t * .85 * j.tempo - s * 15 + A.phase * 1.7))
        - .10 * b.c * (1 - s);
      const a = heading(j, psi);
      cx.push(x); cy.push(y); nx.push(Math.cos(a)); ny.push(-Math.sin(a));
      const twist = s * 9 + A.phase - t * .30 * j.tempo;
      const turnOn = (.45 + .55 * (.5 + .5 * Math.cos(2 * twist))) * (1 - sstep(.86, 1, i / VEIL));           // face-on or edge-on as it twists; thins away at the tip
      const mass = POSE.crumple * sstep(0, .07, s) * (1 - sstep(.10, POSE.massEnd, s));                                       // the crumpled mass under the bell
      const half = 24 * A.wide * (1 - .50 * s) * turnOn * sstep(0, .10, s) * (1 + .5 * mass);
      const frill = A.wide * (30 * (1 - .45 * s) + 46 * mass) * turnOn * sstep(.01, .08, s);
      w.push(half);
      for (let n = 0; n < FRILLS; n++) {                                                               // several frills, one over another
        const amp = 1 - .27 * n, f = 1 + .23 * n, ph = A.phase * (n + 1) + n * 1.9;
        fl[n].push(half + frill * amp * (.50 + .30 * Math.sin(s * 165 * f - t * 2.0 * j.tempo + ph * 3 + WARP * Math.sin(s * 37 + k * 2 + n)) + .20 * Math.sin(s * 71 * f + t * .9 * j.tempo + ph) * Math.sin(s * 23 + k + n)));
        fr[n].push(half + frill * amp * (.50 + .30 * Math.sin(s * 141 * f - t * 1.7 * j.tempo + ph + WARP * Math.sin(s * 29 + k + n * 2)) + .20 * Math.sin(s * 83 * f + t * .8 * j.tempo + ph * 2) * Math.sin(s * 19 + k * 2 + n)));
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
    pen(.40, .55); line(...edge(1, w)); line(...edge(-1, w));               // the rib, where the membrane joins it
    dotsBegin(); dotRow(cx, cy, 0, VEIL, Math.max(8, Math.round(LENGTH * A.len / (3.3 * px))), .55 * px); dotsEnd(.75);   // beaded line down the middle
    for (let n = FRILLS - 1; n >= 0; n--) {                                // the frilled edges: inner ones lighter, the outer one crisp
      pen(.50 - .10 * n, n ? .55 : .7);
      line(...(n ? edge(1, fl[n]) : L)); line(...(n ? edge(-1, fr[n]) : Rr));
    }
    return [cx, cy, nx, ny];
  }

  // The draughtsman's marks on the main jellyfish: centre line, a height dimension set off to one side, a construction
  // ellipse round the rim, the bell's lean measured from the vertical, and station ticks down the longest arm.
  // No figures: the marks alone.
  function drafting(b, j, m, tilt, path) {
    const cross = (x, y, r) => { seg(x - r, y, x + r, y); seg(x, y - r, x, y + r); };
    const tick = (x, y) => seg(x - 6 * px, y + 6 * px, x + 6 * px, y - 6 * px);
    const pa = b.at(1, -Math.PI / 2), pb = b.at(1, Math.PI / 2);
    const hem = (pa[1] + pb[1]) / 2, half = Math.abs(pb[0] - pa[0]) / 2, left = Math.min(pa[0], pb[0]);
    pen(.5, .6, CENTRE); seg(0, -80, 0, hem + 1500);                                     // centre line
    pen(.55, .6); cross(0, 0, 10); cross(0, hem, 7);
    const rim = curve(u => { const p = b.at(1, u); return [p[0] * 1.13, hem + (p[1] - hem) * 1.13]; }, 72, 0, 2 * Math.PI);
    pen(.24, .45, HIDDEN); line(...rim);                                                  // construction ellipse
    const dx = left - 90;                                                                 // height of the bell, set off to the side
    pen(.36, .45); seg(-16, 0, dx - 16, 0); seg(left - 12, hem, dx - 16, hem); seg(dx, 0, dx, hem); tick(dx, 0); tick(dx, hem);
    const down = tilt, a0 = Math.PI / 2, a1 = Math.atan2(Math.cos(down), Math.sin(down));   // lean from the vertical: a plumb line from the top of the bell
    pen(.4, .5, HIDDEN); seg(0, 0, Math.sin(down) * 1700, Math.cos(down) * 1700);
    let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    for (const r of [330, 620]) {
      pen(.45, .5); ctx.beginPath(); ctx.arc(0, 0, r, a0, a0 + d, d < 0); ctx.stroke();
      tick(0, r); tick(Math.cos(a0 + d) * r, Math.sin(a0 + d) * r);
    }
    if (path) {                                                                           // stations down the longest arm
      const [cx, cy, nx, ny] = path;
      for (let n = 1; n <= 11; n++) {
        const i = Math.round(n * VEIL / 12), o = n % 2 ? 1 : -1;
        pen(.55, .55); seg(cx[i] - nx[i] * 14, cy[i] - ny[i] * 14, cx[i] + nx[i] * 14, cy[i] + ny[i] * 14);     // a tick across the rib
        seg(cx[i] + nx[i] * 84 * o, cy[i] + ny[i] * 84 * o, cx[i] + nx[i] * 138 * o, cy[i] + ny[i] * 138 * o);  // leader out past the frill
      }
    }
  }
  // A draughtsman's scale along the top and left edges of the window.
  function rulers() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.setLineDash([]); ctx.strokeStyle = `rgba(${INK},.42)`; ctx.lineWidth = .6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) { const l = x % 100 === 0 ? 12 : x % 50 === 0 ? 8 : 4; ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, l); }
    for (let y = 0; y <= H; y += 10) { const l = y % 100 === 0 ? 12 : y % 50 === 0 ? 8 : 4; ctx.moveTo(0, y + .5); ctx.lineTo(l, y + .5); }
    ctx.stroke();
    // a graphic scale in the bottom right corner
    const x0 = W - 236, y0 = H - 26;
    ctx.strokeStyle = `rgba(${INK},.5)`; ctx.fillStyle = `rgba(${INK},.5)`; ctx.beginPath();
    ctx.moveTo(x0, y0 + .5); ctx.lineTo(x0 + 200, y0 + .5);
    for (let n = 0; n <= 4; n++) { ctx.moveTo(x0 + n * 50 + .5, y0 - 6); ctx.lineTo(x0 + n * 50 + .5, y0); }
    ctx.stroke();
    ctx.fillRect(x0, y0 - 3, 50, 3); ctx.fillRect(x0 + 100, y0 - 3, 50, 3);
  }

  function jelly(j, t) {
    const u = j.size * Math.max(W, H * 1.1) / 1536 * dpr;   // pixels per unit: sized by the window's width, so it spans the page
    const phase = t * 1.5 * j.tempo + j.seed, beat = (phase / (2 * Math.PI)) % 1;
    const c = .86 - .5 * PULSE * Math.cos(2 * Math.PI * beat);                // an even, gentle squeeze and release
    const glide = .5 - .5 * Math.cos(2 * Math.PI * beat);                    // the push forward that each squeeze gives, eased in and out
    const tilt = j.tilt + .10 * DRIFT * Math.sin(t * .21 + j.seed);
    VIEW = -(POSE.view + .10 * DRIFT * Math.sin(t * .17 + j.seed * 3));     // the bell slowly rolls toward us and away
    const cos = Math.cos(tilt) * u, sin = Math.sin(tilt) * u;
    const cx = (j.x + .012 * DRIFT * Math.sin(t * .13 + j.seed)) * W * dpr + 12 * PULSE * glide * sin;
    const cy = (j.y + .020 * DRIFT * Math.sin(t * .09 + j.seed * 2)) * H * dpr - 12 * PULSE * glide * cos;
    const m = [cos, sin, -sin, cos, cx, cy];
    ctx.setTransform(...m);
    px = dpr / u;
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    const b = bellAt(c, t, j.tempo);
    for (let k = 0; k < TENTACLES.length; k++) if (TENTACLES[k].near < 1) tentacle(b, j, t, k, phase);   // those that recede go behind
    bell(b, m);
    let path;
    for (let k = ARMS.length - 1; k >= 0; k--) { const p = arm(b, j, t, k); if (k === 0) path = p; }   // the arms come out of the opening, toward us
    const g = ctx.createRadialGradient(0, b.hb * .30, 0, 0, b.hb * .30, 85);   // the arms fade into the depth of the bell where they begin
    g.addColorStop(0, 'rgba(240,241,243,.96)'); g.addColorStop(.45, 'rgba(240,241,243,.8)'); g.addColorStop(1, 'rgba(240,241,243,0)');
    { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, b.hb * .30, 85, 0, 7); ctx.fill(); ctx.globalAlpha = ga; }
    for (let k = 0; k < TENTACLES.length; k++) if (TENTACLES[k].near >= 1) tentacle(b, j, t, k, phase);   // those that come toward us go in front
    if (j.draft) drafting(b, j, m, tilt, path);
    ctx.setLineDash([]);
  }

  // Nothing pops in: each sheet fades up once it has been drawn.
  function reveal(el, to) { requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = to; })); }
  canvas.style.opacity = 0; canvas.style.transition = 'opacity 2.5s ease'; reveal(canvas, 1);
  function one(j, t) {
    POSE = POSES[j.set]; ARMS = ARM_SETS[j.set]; TENTACLES = TENTACLE_SETS[j.set]; WARP = WARPS[j.set];
    jelly(j, t);
  }
  function draw(t, fresh) {
    t = 2 + t * PACE;
    // The faint ones are drawn once, all on one sheet laid behind the main one, and then left alone: a finished
    // sheet costs nothing to show. Only the main jellyfish is redrawn each frame.
    const keep = dpr; dpr = Math.min(dpr, 1);
    const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
    if (BEHIND.length && !back) {
      back = document.createElement('canvas'); back.setAttribute('aria-hidden', 'true');
      back.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none;opacity:0;transition:opacity 2.5s ease';
      canvas.before(back); reveal(back, 1);
      if (!reduce.matches && back.animate) back.animate(
        [{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(-14px,-9px) scale(1.02)' }],
        { duration: 38000, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
    }
    if (back && (fresh || back.width !== w || back.height !== h)) {
      back.width = w; back.height = h;
      const all = back.getContext('2d'), tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      BEHIND.forEach((j, n) => {
        ctx = tmp.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
        one(j, 2 + n * 1.7);                             // each caught at a different moment of its beat
        all.globalAlpha = j.ink; all.drawImage(tmp, 0, 0);
      });
    }
    ctx = front; dpr = keep;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const j of JELLIES) one(j, t);
    rulers();
  }

  function frame(now) {
    if (!document.hidden) {
      draw(reduce.matches ? 3 : (now - start) / 1000);
    }
    if (!reduce.matches) requestAnimationFrame(frame);
  }
  new ResizeObserver(() => { resize(); draw(reduce.matches ? 3 : (performance.now() - start) / 1000, true); }).observe(canvas);
  reduce.addEventListener('change', () => { if (!reduce.matches) requestAnimationFrame(frame); });
  resize(); requestAnimationFrame(frame);
  window.jelliesAt = (t, fresh = true) => draw(t, fresh);                    // for making still captures
})();
