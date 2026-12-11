// Landing page: draws and animates the cyborg jellyfish. The bell, its hub and the small beads are glass
// and chrome parts from img/jelly/ (made by tools/chrome_jellyfish.py). Everything that trails is drawn
// live so it can flow: the oral arms are billowing veils of thin glass, the tentacles hair-thin fibres.
// All measurements are in the same units as the Python script (bell radius = 200).
(() => {
  'use strict';

  // One entry per jellyfish (there is one, filling the page). x, y: where the top of the bell sits, as a
  // fraction of the window. size: bell-to-tentacle-tip length as a fraction of the window height.
  // tilt: lean in radians. current: how hard the water pushes the trailing parts sideways (+ right, - left).
  const JELLIES = [
    { x: .76, y: .15, size: 1.62, tilt: .34, current: -.26, tempo: .62, tentacles: 26, arms: 6, seed: 2.6, depth: 1 },
  ];
  const LENGTH = 960;        // units from bell top to the longest tentacle tip, used for sizing
        const R = 200, RIM = 196;  // bell radius and the y of its rim

  const canvas = document.getElementById('jellies');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const parts = {}, mips = {};
  let pending = 0, W = 0, H = 0, dpr = 1, start = performance.now();
  for (const name of ['bell', 'hub', 'joint']) {
    const im = new Image(); pending++;
    im.onload = () => { mips[name] = shrink(im); if (--pending === 0) { resize(); requestAnimationFrame(frame); } };
    im.src = 'img/jelly/' + name + '.png';
    parts[name] = im;
  }

  // Smaller copies of each part (half, quarter, ...), so tiny links are not drawn from a huge image every frame.
  function shrink(im) {
    const levels = [im];
    let w = im.naturalWidth, h = im.naturalHeight, src = im;
    while (w > 24 && h > 24) {
      w = Math.ceil(w / 2); h = Math.ceil(h / 2);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(src, 0, 0, w, h);
      levels.push(c); src = c;
    }
    return levels;
  }
  function pick(name, pixelsWide) {
    const levels = mips[name];
    let i = 0;
    while (i + 1 < levels.length && levels[i + 1].width >= pixelsWide) i++;
    return levels[i];
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, cap);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
  }

  // Draws one part so that its point (px, py) lands on (x, y), turned by `angle`, `k` times its unit size
  // (`long`, if given, is a separate scale along the part's length).
  // m is the jellyfish's own transform [a, b, c, d, e, f].
  function part(m, name, uw, uh, px, py, x, y, angle, k, flip, long) {
    const im = pick(name, uw * k * m[6]);
    const c = Math.cos(angle) * k, s = Math.sin(angle) * k, f = flip ? -1 : 1, l = (long || k) / k;
    ctx.setTransform(
      (m[0] * c + m[2] * s) * f, (m[1] * c + m[3] * s) * f,
      (-m[0] * s + m[2] * c) * l, (-m[1] * s + m[3] * c) * l,
      m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
    ctx.drawImage(im, -px, -py, uw, uh);
  }

  // A hair-thin tentacle: one continuous glass fibre with a few small glass beads strung on it.
  function tentacle(m, j, t, k, az, squeeze, phase) {
    const N = 56, len = LENGTH * (.50 + .42 * Math.abs(Math.sin(k * 5.3 + j.seed))), step = len / N;
    const xs = [], ys = [];
    let x = .88 * R * Math.sin(az) * squeeze, y = RIM - 6;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      xs.push(x); ys.push(y);
      const a = j.current * 1.05 * Math.pow(s, .8)
        + (.05 + .40 * s) * Math.sin(t * .9 * j.tempo - s * 7.5 + k * 1.7 + j.seed)       // slow wave down the fibre
        + .16 * s * Math.sin(t * .37 * j.tempo - s * 3.1 + k)
        + Math.sin(az) * .34 * (1 - s) * (1 + .7 * Math.sin(phase - s * 4.5));            // flicked outward by each pulse
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    const px = dpr / m[6];                               // one screen pixel, in units
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    line(xs, ys, 0, 'rgba(8,10,12,.42)', .8 * px);
    line(xs, ys, 1.1 * px, 'rgba(255,255,255,.8)', .7 * px);
    for (let i = 9 + k % 5; i < N; i += 11) part(m, 'joint', 22, 22, 11, 11, xs[i], ys[i], i, .34 * (1 - .6 * i / N) + .08);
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

  // One oral arm: a long veil of thin glass, not a chain of parts. A centre line streams and curls with slow
  // waves; the veil billows out around it, and both edges ruffle on their own, like silk in water. It is
  // drawn as a few see-through layers with fine dark edges and white lines of light along the folds.
  const VEIL = 110;                                      // points along each veil
  function arm(m, j, t, k, phase) {
    const side = k - (j.arms - 1) / 2, px = dpr / m[6];
    const len = LENGTH * (.62 + .30 * Math.abs(Math.sin(k * 2.4 + j.seed))), step = len / VEIL;
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    for (let layer = 0; layer < 3; layer++) {
      const cx = [], cy = [], nx = [], ny = [], wl = [], wr = [], spread = 1 - .28 * layer;
      let x = side * 12, y = RIM + 78;
      for (let i = 0; i <= VEIL; i++) {
        const s = i / VEIL;
        const a = j.current * .55 * s
          + (.10 + .70 * s) * Math.sin(t * .50 * j.tempo - s * 5.2 + k * 2.1 + j.seed + layer * .45)   // the long streaming wave
          + .34 * s * Math.sin(t * .85 * j.tempo - s * 11 + k * 1.3 + layer * 1.1)                      // a curl toward the tip
          + side * (.08 + .26 * Math.pow(1 - s, 2) * (1.2 + Math.sin(phase - s * 6)));                  // splay with each pulse
        cx.push(x); cy.push(y); nx.push(Math.cos(a)); ny.push(-Math.sin(a));
        const billow = (10 + 60 * Math.pow(Math.sin(Math.PI * Math.pow(s, .55)), 1.3) * (1 - .45 * s)) * spread
          * (1 + .18 * Math.sin(t * .6 * j.tempo - s * 4 + k));
        wl.push(billow * (.62 + .38 * Math.sin(s * 21 - t * 1.5 * j.tempo + k * 3.1 + layer * 2.0) * Math.min(1, s * 5)));
        wr.push(billow * (.62 + .38 * Math.sin(s * 16 - t * 1.2 * j.tempo + k * 1.7 + layer * 2.9) * Math.min(1, s * 5)));
        x += Math.sin(a) * step; y += Math.cos(a) * step;
      }
      const ex = [], ey = [];
      for (let i = 0; i <= VEIL; i++) { ex.push(cx[i] + nx[i] * wl[i]); ey.push(cy[i] + ny[i] * wl[i]); }
      for (let i = VEIL; i >= 0; i--) { ex.push(cx[i] - nx[i] * wr[i]); ey.push(cy[i] - ny[i] * wr[i]); }
      ctx.beginPath(); smooth(ex, ey); ctx.closePath();
      ctx.fillStyle = 'rgba(58,64,70,.075)'; ctx.fill();                       // the smoke-grey body of the glass
      ctx.strokeStyle = 'rgba(8,10,12,.30)'; ctx.lineWidth = .8 * px; ctx.stroke();
      for (let f = 0; f < 3; f++) {                                            // folds: lines of light and shade inside the veil
        const fx = [], fy = [];
        for (let i = 0; i <= VEIL; i++) {
          const s = i / VEIL, o = (f - 1) * .45 + .40 * Math.sin(s * 13 - t * 1.0 * j.tempo + f * 2.6 + k + layer);
          const w = o > 0 ? wl[i] * o : wr[i] * o;
          fx.push(cx[i] + nx[i] * w); fy.push(cy[i] + ny[i] * w);
        }
        ctx.beginPath(); smooth(fx, fy);
        ctx.strokeStyle = f === 1 ? 'rgba(8,10,12,.16)' : 'rgba(255,255,255,.85)';
        ctx.lineWidth = (f === 1 ? .7 : 1.3) * px; ctx.stroke();
      }
    }
  }

  function jelly(j, t) {
    const u = j.size * Math.min(H, W * .8) / LENGTH * dpr;   // pixels per unit; narrow windows size it by width
    const phase = t * 1.5 * j.tempo + j.seed, pulse = Math.sin(phase);
    const cx = (j.x + .018 * Math.sin(t * .13 + j.seed)) * W * dpr;
    const cy = (j.y + .025 * Math.sin(t * .09 + j.seed * 2)) * H * dpr - 9 * u * Math.cos(phase);
    const tilt = j.tilt + .05 * Math.sin(t * .21 + j.seed);
    const c = Math.cos(tilt) * u, s = Math.sin(tilt) * u;
    const m = [c, s, -s, c, cx, cy, u];
    const squeeze = 1 - .05 * pulse;                   // the bell narrows as it pushes water out
    ctx.globalAlpha = j.depth || 1;
    const back = [], front = [];
    for (let k = 0; k < j.tentacles; k++) {
      const az = (k + .5) / j.tentacles * Math.PI * 2;
      (Math.cos(az) < 0 ? back : front).push([k, az]);
    }
    for (const [k, az] of back) tentacle(m, j, t, k, az, squeeze, phase);
    part(m, 'hub', 150, 190, 75, 0, 0, RIM - 96, 0, 1.25);   // the hub reaches up inside the glass bell
    for (let k = 0; k < j.arms; k++) arm(m, j, t, k, phase);
    for (const [k, az] of front) tentacle(m, j, t, k, az, squeeze, phase);
    // the bell, squeezed about the middle of its rim
    const sx = squeeze, sy = 1 + .045 * pulse;
    ctx.setTransform(m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[2] * RIM * (1 - sy) + m[4], m[3] * RIM * (1 - sy) + m[5]);
    ctx.drawImage(pick('bell', 440 * u), -220, -14, 440, 236);
  }

  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const j of [...JELLIES].sort((a, b) => a.size - b.size)) jelly(j, t);   // small (far) ones first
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
  new ResizeObserver(() => { resize(); if (!pending) draw(reduce.matches ? 3 : (performance.now() - start) / 1000); }).observe(canvas);
  reduce.addEventListener('change', () => { if (!reduce.matches) requestAnimationFrame(frame); });
  window.jelliesAt = t => draw(t);                     // for making still captures
})();
