// Landing page: a jellyfish drawn as a moving technical drafting. Ink hairlines only: outlines, section
// rings, hidden lines dashed, centre lines dash-dot, a live dimension across the bell, numbered stations.
// The animal itself follows real anatomy and is posed like a swimming Pelagia:
//   bell        a pleated veil in three skirts, tipped on its side; it flares to a wavy hem, then gathers in to swim
//   pleats      fine lines from the top of the bell to its hem
//   manubrium   the throat coming out of the middle of the bell
//   oral arms   four long ribbons with frilled edges that trail behind, twist and sink in big curves
//   tentacles   dotted strands from under the bell that trail with the arms
// Everything is drawn fresh each frame. Units: the relaxed bell is 200 from centre to rim.
(() => {
  'use strict';

  // x, y: where the top of the bell sits, as a fraction of the window. size: scale (1 = an arm about as
  // long as the window is tall). tilt: which way the bell points (0 = straight up, -1.57 = to the left).
  // tempo: speed. arms, tentacles: how many.
  const JELLIES = [
    { x: .33, y: .43, size: 1.05, tilt: -1.22, tempo: .62, tentacles: 26, arms: 4, seed: 2.6 },
  ];
  const LENGTH = 960;        // units that `size: 1` fits into the window height
  const R = 200, TALL = 158; // relaxed bell: rim radius and height
  const VIEW = .30;          // how much of the bell's opening we see (0 = exactly side-on)
  const RIBBON = 170;        // points along each oral arm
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

  // The bell at one moment. c = how squeezed it is (0 relaxed, 1 fully contracted), t = time.
  // It is a pleated veil, not a hard dome: it flares out to a wavy hem when relaxed and gathers in when it
  // squeezes. at(th, phi, skirt) gives a point on it: th runs from the top (0) to the hem (PI/2), phi
  // around it (0 = facing us, PI = the far side). The bell has several skirts, one inside the other.
  const SKIRTS = [                                       // size, how far down it reaches, how much it flares
    { inset: 1.00, hem: 1.00, flare: .30, wave: 1.0, turn: 0 },
    { inset: .74,  hem: .96,  flare: .22, wave: .8,  turn: 1.9 },
    { inset: .46,  hem: .90,  flare: .12, wave: .6,  turn: 4.1 },
  ];
  function bellAt(c, t, tempo) {
    const rw = R * (1 - .22 * c), hb = TALL * (1 + .17 * c);
    const at = (th, phi, k = SKIRTS[0]) => {
      const q = th / (Math.PI / 2), edge = sstep(.55, 1, q);
      const ruffle = edge * edge * k.wave * (.075 * Math.sin(7 * phi + k.turn - t * .9 * tempo) + .04 * Math.sin(13 * phi - k.turn + t * .6 * tempo));
      const r = rw * k.inset * Math.pow(Math.sin(th), .80) * (1 + edge * (k.flare * (1 - 1.5 * c) + ruffle));
      const y = hb * k.hem * (1 - Math.cos(th)) * (1 - .10 * edge * (1 - c)) + ruffle * 60;
      return [r * Math.sin(phi), y + r * Math.cos(phi) * VIEW];
    };
    return { hb, rim: rw * (1 + SKIRTS[0].flare * (1 - 1.5 * c)), at, c };
  }
  const rimPoint = (b, phi, k) => b.at(Math.PI / 2, phi, k);

  function bell(b, m) {
    const HALF = Math.PI / 2, PLEATS = 72;
    for (let i = SKIRTS.length - 1; i >= 0; i--) {       // inner skirts first, so the outer one veils them
      const k = SKIRTS[i], hem = curve(u => rimPoint(b, u, k), 96, 0, 2 * Math.PI);
      const left = curve(u => b.at(u, -HALF, k), 24, HALF, 0), right = curve(u => b.at(u, HALF, k), 24, 0, HALF);
      const front = curve(u => rimPoint(b, u, k), 110, HALF, -HALF);
      ctx.beginPath(); smooth(left[0].concat(right[0].slice(1), front[0].slice(1)), left[1].concat(right[1].slice(1), front[1].slice(1))); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.20)'; ctx.fill();                     // a faint wash: each skirt veils what is behind it
      ctx.beginPath();                                                         // pleats on the far side
      for (let n = 0; n < PLEATS; n++) { const phi = (n + .5) / PLEATS * 2 * Math.PI; if (Math.cos(phi) < 0) smooth(...curve(u => b.at(u, phi, k), 14, .10, HALF)); }
      pen(.13, .45); ctx.stroke();
      pen(.30, .6, HIDDEN); line(...curve(u => rimPoint(b, u, k), 48, HALF, 3 * HALF));     // far hem
      ctx.beginPath();                                                         // pleats on the near side
      for (let n = 0; n < PLEATS; n++) { const phi = (n + .5) / PLEATS * 2 * Math.PI; if (Math.cos(phi) >= 0) smooth(...curve(u => b.at(u, phi, k), 14, .10, HALF)); }
      pen(i ? .26 : .40, .5); ctx.stroke();
      pen(.55, .7); line(...left); line(...right);                             // the two edges
      pen(.95, 1.25); line(...curve(u => rimPoint(b, u, k), 110, -HALF, HALF));   // the near hem, crisp
      pen(.30, .5); line(...curve(u => b.at(1.30, u, k), 40, -HALF, HALF));      // a seam above the hem
    }
    // centre line through the bell, and a cross on its top
    pen(.50, .6, CENTRE); seg(0, -78, 0, b.hb + 150);
    pen(.8, .7); seg(-7, 0, 7, 0); seg(0, -7, 0, 7);
    // live dimension across the opening
    const y = -46, r = b.rim;
    pen(.40, .5); seg(-r, b.hb - 6, -r, y - 7); seg(r, b.hb - 6, r, y - 7);                          // extension lines
    pen(.7, .6); seg(-r, y, -22, y); seg(22, y, r, y);
    pen(.9, .9); seg(-r - 4, y + 4, -r + 4, y - 4); seg(r - 4, y + 4, r + 4, y - 4);                  // tick ends
    label(m, 0, y, String(Math.round(2 * r)), .75);
  }

  // The throat: a short tube out of the bell that the four oral arms grow from.
  function manubrium(b, t, j) {
    const top = b.hb * .30, end = b.hb + 52, sway = 5 * Math.sin(t * .5 * j.tempo + j.seed);
    pen(.55, .7);
    ctx.beginPath(); ctx.moveTo(-30, top); ctx.bezierCurveTo(-30, b.hb * .8, -18 + sway, b.hb + 4, -22 + sway, end); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, top); ctx.bezierCurveTo(30, b.hb * .8, 18 + sway, b.hb + 4, 22 + sway, end); ctx.stroke();
    pen(.3, .5, HIDDEN); ctx.beginPath(); ctx.ellipse(0, top, 30, 30 * VIEW, 0, 0, 7); ctx.stroke();
    pen(.5, .6); ctx.beginPath(); ctx.ellipse(sway, end, 22, 22 * VIEW, 0, 0, 7); ctx.stroke();
    return [sway, end];
  }

  // An oral arm: a long ribbon with frilled edges. It leaves the throat along the bell's axis, then sinks
  // (toward the bottom of the page) in big slow curves, twisting as it goes so it shows now its face, now
  // its edge. Drawn as a drafted surface: centre line, two edges, ribs across, and the frill outside them.
  function arm(j, t, k, x0, y0, m, c) {
    const fan = (k - (j.arms - 1) / 2) / ((j.arms - 1) / 2);            // -1 .. 1 across the arms
    const h = Math.abs(Math.sin(k * 2.4 + j.seed)), len = LENGTH * (.95 + .45 * h), step = len / RIBBON;
    const sink = .10 + .34 * ((k * 2) % j.arms) / j.arms;                  // where along its length it starts to sink
    const cx = [], cy = [], lx = [], ly = [], rx = [], ry = [], flx = [], fly = [], frx = [], fry = [], half = [];
    let x = x0 + fan * 14, y = y0;
    for (let i = 0; i <= RIBBON; i++) {
      const s = i / RIBBON;
      const a = fan * .42 * Math.pow(1 - s, 2) * (1.15 - c)
        + j.tilt * sstep(sink, sink + .42, s) * (.92 + .12 * Math.sin(t * .3 * j.tempo + k))            // sinking
        + (.10 + .48 * s) * Math.sin(t * .50 * j.tempo - s * 5.4 + k * 2.1 + j.seed)                    // the long travelling wave
        + .30 * s * Math.sin(t * .85 * j.tempo - s * 11 + k * 1.3);                                     // a curl toward the tip
      const nx = Math.cos(a), ny = -Math.sin(a);
      const twist = s * 6.5 + k * 1.7 - t * .30 * j.tempo;
      const w = 50 * (1 - .50 * s) * (.30 + .70 * Math.abs(Math.cos(twist))) * Math.min(1, .25 + s * 7);
      const frill = 11 * (1 - .35 * s) * Math.min(1, s * 9);
      const fl = w + frill * (.55 + .45 * Math.sin(s * 210 - t * 2.2 * j.tempo + k * 3.1));
      const fr = w + frill * (.55 + .45 * Math.sin(s * 180 - t * 1.9 * j.tempo + k * 1.3));
      cx.push(x); cy.push(y); half.push(w);
      lx.push(x + nx * w); ly.push(y + ny * w); rx.push(x - nx * w); ry.push(y - ny * w);
      flx.push(x + nx * fl); fly.push(y + ny * fl); frx.push(x - nx * fr); fry.push(y - ny * fr);
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    ctx.beginPath(); smooth(flx, fly); for (let i = RIBBON; i >= 0; i--) ctx.lineTo(frx[i], fry[i]); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.26)'; ctx.fill();                   // a faint wash so overlapping ribbons separate
    pen(.22, .45);
    ctx.beginPath();
    for (let i = 2; i <= RIBBON; i += 3) { ctx.moveTo(lx[i], ly[i]); ctx.lineTo(rx[i], ry[i]); }       // ribs across the ribbon
    ctx.stroke();
    pen(.28, .45);
    ctx.beginPath();
    for (let i = 1; i <= RIBBON; i += 1) { ctx.moveTo(lx[i], ly[i]); ctx.lineTo(flx[i], fly[i]); ctx.moveTo(rx[i], ry[i]); ctx.lineTo(frx[i], fry[i]); }   // pleats of the frill
    ctx.stroke();
    pen(.55, .6); line(lx, ly); line(rx, ry);                              // where the frill joins the ribbon
    pen(.90, 1.0); line(flx, fly); line(frx, fry);                         // the frilled edges
    pen(.45, .55, CENTRE); line(cx, cy);                                   // centre line
    if (k === 1) for (let i = 20, n = 1; i < RIBBON; i += 25, n++) {       // numbered stations along one arm
      const nx = (lx[i] - cx[i]) / (half[i] || 1), ny = (ly[i] - cy[i]) / (half[i] || 1);
      pen(.8, .7, SOLID); seg(lx[i] - nx * (half[i] * 2 + 16), ly[i] - ny * (half[i] * 2 + 16), lx[i] + nx * 16, ly[i] + ny * 16);
      label(m, lx[i] + nx * 30, ly[i] + ny * 30, String(n).padStart(2, '0'), .8);
    }
  }

  // A tentacle: a strand drawn as a dotted line, hanging from under the bell. The strands trail behind
  // with the arms, then sink; each pulse sends a flick down them.
  const DOTS = [.1, 3.4];
  function tentacle(b, j, t, k, az, phase) {
    const N = 60, len = LENGTH * (.55 + .50 * Math.abs(Math.sin(k * 5.3 + j.seed))), step = len / N;
    const xs = [], ys = [];
    let [x, y] = b.at(Math.PI / 2 * .93, az, SKIRTS[1 + k % 2]);
    const sink = .06 + .30 * Math.abs(Math.sin(k * 3.7));
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      xs.push(x); ys.push(y);
      const a = j.tilt * sstep(sink, sink + .5, s) * (.95 + .1 * Math.sin(k))                           // sinking
        + (.05 + .26 * s) * Math.sin(t * .9 * j.tempo - s * 6.5 + k * 1.7 + j.seed)
        + .10 * s * Math.sin(t * .37 * j.tempo - s * 3.1 + k)
        + Math.sin(az) * (.10 + .30 * (1 - s) * (1 - b.c * 1.2 + .5 * Math.sin(phase - s * 4.5)));
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    ctx.lineCap = 'round'; pen(.85, 1.5, DOTS); line(xs, ys); ctx.lineCap = 'butt';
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
    const back = [], front = [];
    for (let k = 0; k < j.tentacles; k++) {
      const az = (k + .5) / j.tentacles * Math.PI * 2;
      (Math.cos(az) < 0 ? back : front).push([k, az]);
    }
    for (const [k, az] of back) tentacle(b, j, t, k, az, phase);
    const [mx, my] = manubrium(b, t, j);
    for (let k = 0; k < j.arms; k++) arm(j, t, k, mx, my, m, c);
    bell(b, m);
    for (const [k, az] of front) tentacle(b, j, t, k, az, phase);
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
