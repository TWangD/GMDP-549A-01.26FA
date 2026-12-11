// Landing page: draws and animates a glass jellyfish, built from the anatomy of a real one.
//   bell        the dome of clear jelly; it squeezes and relaxes to swim, and its rim curls in as it squeezes
//   canals      fine lines running from the top of the bell to its rim, and rings of muscle near the rim
//   gonads      the four pale loops you see through the top of a jellyfish
//   lappets     the scalloped edge of the bell, with a sense organ (a dark dot) in each notch
//   manubrium   the throat hanging under the middle of the bell
//   oral arms   the crumpled, frilly veils that hang from the throat in a dense cluster
//   tentacles   hair-thin threads from the rim
// Nothing is a picture: every part is drawn fresh each frame so the whole animal moves as one soft body.
// Measurements are in units where the relaxed bell is 200 wide from centre to rim.
(() => {
  'use strict';

  // x, y: where the top of the bell sits, as a fraction of the window. size: bell-top-to-tentacle-tip
  // length as a fraction of the window height. tilt: lean in radians. current: how hard the water pushes
  // the trailing parts sideways (+ right, - left). tempo: speed. tentacles, arms: how many.
  const JELLIES = [
    { x: .70, y: .17, size: 1.45, tilt: .36, current: -.20, tempo: .62, tentacles: 30, arms: 9, seed: 2.6 },
  ];
  const LENGTH = 960;        // units from bell top to the longest tentacle tip, used for sizing
  const R = 200, TALL = 158; // relaxed bell: rim radius and height
  const VIEW = .30;          // how much of the bell's underside we see (0 = exactly side-on)
  const VEIL = 96;           // points along each oral arm
  const INK = '8,10,12', SMOKE = '52,58,64';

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

  // Adds a smooth curve through the points to the current path.
  function smooth(xs, ys, dx = 0) {
    ctx.moveTo(xs[0] + dx, ys[0]);
    for (let i = 1; i < xs.length - 1; i++) ctx.quadraticCurveTo(xs[i] + dx, ys[i], (xs[i] + xs[i + 1]) / 2 + dx, (ys[i] + ys[i + 1]) / 2);
    ctx.lineTo(xs[xs.length - 1] + dx, ys[ys.length - 1]);
  }
  function line(xs, ys, dx, colour, width) {
    ctx.beginPath(); smooth(xs, ys, dx);
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke();
  }

  // The bell at one moment. c = how squeezed it is (0 relaxed, 1 fully contracted).
  // at(th, phi) gives a point on its surface: th runs from the top (0) to the rim (PI/2), phi around it
  // (0 = facing us, +-PI/2 = the left and right edges, PI = the far side).
  function bellAt(c) {
    const rw = R * (1 - .20 * c), hb = TALL * (1 + .17 * c);
    const prof = th => {
      const edge = sstep(.60, 1, th / (Math.PI / 2));
      return [rw * Math.pow(Math.sin(th), .82) * (1 - .22 * c * edge + .05 * (1 - c) * edge), hb * (1 - Math.cos(th))];
    };
    const at = (th, phi, inset = 1) => { const [r, y] = prof(th); return [r * inset * Math.sin(phi), hb + (y - hb) * inset + r * inset * Math.cos(phi) * VIEW]; };
    return { hb, rim: prof(Math.PI / 2)[0], at, c };
  }
  function curve(b, f, n, from, to) {                    // points of f(u) for u from..to
    const xs = [], ys = [];
    for (let i = 0; i <= n; i++) { const p = f(from + (to - from) * i / n); xs.push(p[0]); ys.push(p[1]); }
    return [xs, ys];
  }
  const lappet = (b, phi) => 9 * Math.pow(Math.abs(Math.sin(8 * phi)), .7) * (1 + .6 * b.c);   // scallops hanging from the rim
  const rimPoint = (b, phi) => [b.rim * Math.sin(phi), b.hb + b.rim * Math.cos(phi) * VIEW + lappet(b, phi)];

  // What is seen through the opening before anything hangs in front of it: the far wall and the far rim.
  function bellBack(b, px) {
    const [xs, ys] = curve(b, u => rimPoint(b, u), 64, 0, Math.PI * 2);
    ctx.beginPath(); smooth(xs, ys); ctx.closePath();
    ctx.fillStyle = `rgba(${SMOKE},.10)`; ctx.fill();
    const [bx, by] = curve(b, u => rimPoint(b, u), 40, Math.PI / 2, Math.PI * 1.5);
    line(bx, by, 0, `rgba(${INK},.22)`, .7 * px);
    for (let k = 0; k < 8; k++) {                        // canals on the far side, faint
      const phi = Math.PI / 2 + (k + .5) * Math.PI / 8, [cx, cy] = curve(b, u => b.at(u, phi), 20, .25, Math.PI / 2);
      line(cx, cy, 0, `rgba(${INK},.07)`, .6 * px);
    }
  }

  // The throat: a soft tube from inside the bell down to where the oral arms begin.
  function manubrium(b, t, j, px) {
    const top = b.hb * .22, end = b.hb + 46, sway = 5 * Math.sin(t * .5 * j.tempo + j.seed);
    ctx.beginPath();
    ctx.moveTo(0, top); ctx.bezierCurveTo(-46, b.hb * .55, -16 + sway, b.hb + 4, -24 + sway, end);
    ctx.lineTo(24 + sway, end); ctx.bezierCurveTo(16 + sway, b.hb + 4, 46, b.hb * .55, 0, top);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, end);                       // it fades into the jelly at the top
    g.addColorStop(0, `rgba(${SMOKE},0)`); g.addColorStop(.6, `rgba(${SMOKE},.14)`); g.addColorStop(1, `rgba(${SMOKE},.20)`);
    ctx.fillStyle = g; ctx.fill();
    return [sway, end];
  }

  // The dome itself, drawn over the throat and arms because it is clear glass in front of them.
  function bellFront(b, px) {
    const left = curve(b, u => b.at(u, -Math.PI / 2), 28, Math.PI / 2, 0), right = curve(b, u => b.at(u, Math.PI / 2), 28, 0, Math.PI / 2);
    const front = curve(b, u => rimPoint(b, u), 48, Math.PI / 2, -Math.PI / 2);
    const xs = left[0].concat(right[0].slice(1), front[0].slice(1)), ys = left[1].concat(right[1].slice(1), front[1].slice(1));
    ctx.beginPath(); smooth(xs, ys); ctx.closePath();
    const g = ctx.createRadialGradient(-b.rim * .18, b.hb * .50, R * .12, 0, b.hb * .62, R * 1.12);   // clear in the middle, denser at the edges
    g.addColorStop(0, `rgba(${SMOKE},.03)`); g.addColorStop(.62, `rgba(${SMOKE},.12)`); g.addColorStop(1, `rgba(${SMOKE},.42)`);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = `rgba(${INK},.50)`; ctx.lineWidth = .9 * px; ctx.stroke();

    // the inner surface of the jelly: a second, paler dome just inside the first
    const il = curve(b, u => b.at(u, -Math.PI / 2, .90), 28, Math.PI / 2 * .96, 0), ir = curve(b, u => b.at(u, Math.PI / 2, .90), 28, 0, Math.PI / 2 * .96);
    line(il[0].concat(ir[0].slice(1)), il[1].concat(ir[1].slice(1)), 0, 'rgba(255,255,255,.80)', 1.4 * px);

    for (let k = 0; k < 8; k++) {                        // radial canals on the near side
      const phi = -Math.PI / 2 + (k + .5) * Math.PI / 8, [cx, cy] = curve(b, u => b.at(u, phi), 24, .22, Math.PI / 2);
      line(cx, cy, 0, `rgba(${INK},.13)`, .6 * px);
    }
    for (const th of [1.30, 1.42, 1.50]) {               // rings of muscle near the rim
      const [cx, cy] = curve(b, u => b.at(th, u), 40, -Math.PI / 2, Math.PI / 2);
      line(cx, cy, 0, `rgba(${INK},.14)`, .6 * px);
    }
    for (let k = 0; k < 4; k++) {                        // the four gonads: pale loops seen through the top
      const phi0 = Math.PI / 4 + k * Math.PI / 2, near = Math.cos(phi0) > 0;
      const [cx, cy] = curve(b, u => b.at(.46 + .13 * Math.cos(u), phi0 + .30 * Math.sin(u)), 28, 0, Math.PI * 2);
      ctx.beginPath(); smooth(cx, cy); ctx.closePath();
      ctx.fillStyle = `rgba(${SMOKE},${near ? .10 : .05})`; ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${near ? .9 : .45})`; ctx.lineWidth = 1.5 * px; ctx.stroke();
      line(cx, cy, 1.2 * px, `rgba(${INK},${near ? .22 : .10})`, .6 * px);
    }
    // light on the glass: a long soft highlight on the shoulder, a smaller one opposite, a glint at the top
    ctx.lineCap = 'round';
    let [hx, hy] = curve(b, u => b.at(u, -.95), 20, .42, 1.18); line(hx, hy, 0, 'rgba(255,255,255,.34)', 22);
    line(hx, hy, 0, 'rgba(255,255,255,.75)', 7);
    [hx, hy] = curve(b, u => b.at(u, 1.05), 12, 1.0, 1.34); line(hx, hy, 0, 'rgba(255,255,255,.55)', 5);
    [hx, hy] = curve(b, u => b.at(.16, u), 12, -1.2, .2); line(hx, hy, 0, 'rgba(255,255,255,.6)', 3.5);
    ctx.lineCap = 'butt';
    const [fx, fy] = curve(b, u => rimPoint(b, u), 48, -Math.PI / 2, Math.PI / 2);    // lit edge of the rim
    line(fx, fy, -1.5 * px, 'rgba(255,255,255,.85)', 1.2 * px);
    for (let k = -3; k <= 3; k++) {                      // a sense organ in each notch of the rim
      const p = rimPoint(b, k * Math.PI / 8);
      ctx.beginPath(); ctx.arc(p[0], p[1] + 1.5, 2.6, 0, 7); ctx.fillStyle = `rgba(${INK},.62)`; ctx.fill();
      ctx.beginPath(); ctx.arc(p[0] - .8, p[1] + .7, .9, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
    }
  }

  // A tentacle: one hair-thin thread from the rim. Each pulse of the bell flicks it, and the flick travels down.
  function tentacle(b, j, t, k, az, phase, px) {
    const N = 56, len = LENGTH * (.45 + .45 * Math.abs(Math.sin(k * 5.3 + j.seed))), step = len / N;
    const xs = [], ys = [];
    let [x, y] = rimPoint(b, az);
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      xs.push(x); ys.push(y);
      const a = j.current * 1.05 * Math.pow(s, .8)
        + (.05 + .40 * s) * Math.sin(t * .9 * j.tempo - s * 7.5 + k * 1.7 + j.seed)       // slow wave down the thread
        + .16 * s * Math.sin(t * .37 * j.tempo - s * 3.1 + k)
        + Math.sin(az) * (.20 + .38 * (1 - s) * (1 - b.c * 1.2 + .5 * Math.sin(phase - s * 4.5)));   // spread from the rim, pulled in by each squeeze
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    line(xs, ys, 0, `rgba(${INK},.40)`, .8 * px);
    line(xs, ys, 1.1 * px, 'rgba(255,255,255,.8)', .7 * px);
  }

  // An oral arm: a crumpled veil of thin glass hanging from the throat. A centre line streams with slow
  // waves; the veil billows around it and both edges frill on their own. Many arms of different lengths
  // overlap into one dense, ragged cluster that is widest under the bell and thins to wisps.
  function arm(j, t, k, phase, x0, y0, px, c) {
    const side = (k - (j.arms - 1) / 2) / ((j.arms - 1) / 2);          // -1 .. 1 across the cluster
    const h = Math.abs(Math.sin(k * 2.4 + j.seed)), len = LENGTH * (.30 + .52 * h * h), step = len / VEIL;
    for (let layer = 0; layer < 2; layer++) {
      const cx = [], cy = [], nx = [], ny = [], wl = [], wr = [];
      let x = x0 + side * 16, y = y0 - 8;
      for (let i = 0; i <= VEIL; i++) {
        const s = i / VEIL;
        const a = j.current * .55 * s
          + (.08 + .55 * s) * Math.sin(t * .50 * j.tempo - s * 4.6 + k * 2.1 + j.seed + layer * .6)    // the long streaming wave
          + .30 * s * Math.sin(t * .85 * j.tempo - s * 10 + k * 1.3 + layer * 1.1)                      // a curl toward the tip
          + side * (.16 + .34 * Math.pow(1 - s, 2.2) * (1.1 - c + .25 * Math.sin(phase - s * 6)));      // fan out under the bell; each squeeze gathers them
        cx.push(x); cy.push(y); nx.push(Math.cos(a)); ny.push(-Math.sin(a));
        const billow = (8 + 58 * Math.pow(Math.sin(Math.PI * Math.pow(s, .42)), 1.2) * (1 - .62 * s)) * (1 - .3 * layer)
          * (1 + .16 * Math.sin(t * .6 * j.tempo - s * 4 + k));
        const grow = Math.min(1, s * 7);
        wl.push(billow * (.60 + grow * (.26 * Math.sin(s * 30 - t * 1.5 * j.tempo + k * 3.1 + layer * 2.0) + .16 * Math.sin(s * 71 - t * 2.1 * j.tempo + k))));
        wr.push(billow * (.60 + grow * (.26 * Math.sin(s * 23 - t * 1.2 * j.tempo + k * 1.7 + layer * 2.9) + .16 * Math.sin(s * 59 - t * 1.8 * j.tempo + k * 2))));
        x += Math.sin(a) * step; y += Math.cos(a) * step;
      }
      const ex = [], ey = [];
      for (let i = 0; i <= VEIL; i++) { ex.push(cx[i] + nx[i] * wl[i]); ey.push(cy[i] + ny[i] * wl[i]); }
      for (let i = VEIL; i >= 0; i--) { ex.push(cx[i] - nx[i] * wr[i]); ey.push(cy[i] - ny[i] * wr[i]); }
      ctx.beginPath(); smooth(ex, ey); ctx.closePath();
      ctx.fillStyle = `rgba(${SMOKE},.085)`; ctx.fill();                       // the smoke-grey body of the glass
      ctx.strokeStyle = `rgba(${INK},.30)`; ctx.lineWidth = .8 * px; ctx.stroke();
      for (let f = 0; f < 3; f++) {                                            // folds: lines of light and shade inside the veil
        const fx = [], fy = [];
        for (let i = 0; i <= VEIL; i++) {
          const s = i / VEIL, o = (f - 1) * .45 + .40 * Math.sin(s * 17 - t * 1.0 * j.tempo + f * 2.6 + k + layer);
          const w = o > 0 ? wl[i] * o : wr[i] * o;
          fx.push(cx[i] + nx[i] * w); fy.push(cy[i] + ny[i] * w);
        }
        line(fx, fy, 0, f === 1 ? `rgba(${INK},.16)` : 'rgba(255,255,255,.85)', (f === 1 ? .7 : 1.3) * px);
      }
    }
  }

  function jelly(j, t) {
    const u = j.size * Math.min(H, W * .8) / LENGTH * dpr;   // pixels per unit; narrow windows size it by width
    const phase = t * 1.5 * j.tempo + j.seed, beat = (phase / (2 * Math.PI)) % 1;
    const c = beat < .32 ? sstep(0, .32, beat) : 1 - sstep(.32, 1, beat);     // a quick squeeze, then a slow relax
    const glide = Math.sin(Math.PI * Math.min(1, beat / .7));                 // the push forward that each squeeze gives
    const tilt = j.tilt + .05 * Math.sin(t * .21 + j.seed);
    const cos = Math.cos(tilt) * u, sin = Math.sin(tilt) * u;
    const cx = (j.x + .018 * Math.sin(t * .13 + j.seed)) * W * dpr + 14 * glide * sin;
    const cy = (j.y + .025 * Math.sin(t * .09 + j.seed * 2)) * H * dpr - 14 * glide * cos;
    ctx.setTransform(cos, sin, -sin, cos, cx, cy);
    const px = dpr / u, b = bellAt(c);
    ctx.lineJoin = 'round';
    const back = [], front = [];
    for (let k = 0; k < j.tentacles; k++) {
      const az = (k + .5) / j.tentacles * Math.PI * 2;
      (Math.cos(az) < 0 ? back : front).push([k, az]);
    }
    for (const [k, az] of back) tentacle(b, j, t, k, az, phase, px);
    bellBack(b, px);
    const [mx, my] = manubrium(b, t, j, px);
    for (let k = 0; k < j.arms; k++) arm(j, t, (k * 4) % j.arms, phase, mx, my, px, c);   // shuffled, so long and short arms interleave
    bellFront(b, px);
    for (const [k, az] of front) tentacle(b, j, t, k, az, phase, px);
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
