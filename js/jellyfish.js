// Landing page: assembles and animates the cyborg jellyfish from the glass and chrome parts in img/jelly/
// (made by tools/chrome_jellyfish.py). Nothing here is a fixed drawing: every tentacle is a chain of
// links and ball joints, every oral arm a chain of pivoting plates, and the bell pulses.
// All measurements are in the same units as the Python script (bell radius = 200).
(() => {
  'use strict';

  // One entry per jellyfish (there is one, filling the page). x, y: where the top of the bell sits, as a
  // fraction of the window. size: bell-to-tentacle-tip length as a fraction of the window height.
  // tilt: lean in radians. current: how hard the water pushes the trailing parts sideways (+ right, - left).
  const JELLIES = [
    { x: .76, y: .15, size: 1.62, tilt: .34, current: -.42, tempo: .62, tentacles: 17, arms: 5, seed: 2.6, depth: 1 },
  ];
  const LENGTH = 960;        // units from bell top to the longest tentacle tip, used for sizing
  const LINKS = 28;          // links per tentacle
  const LINK = 38;           // length of the first link, in units (later links taper)
  const PLATES = 50;         // segments per oral arm: long ribbons of overlapping glass scales
  const R = 200, RIM = 196;  // bell radius and the y of its rim

  const canvas = document.getElementById('jellies');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const parts = {}, mips = {};
  let pending = 0, W = 0, H = 0, dpr = 1, start = performance.now();
  for (const name of ['bell', 'hub', 'link', 'joint', 'plate']) {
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

  function tentacle(m, j, t, k, az, squeeze, phase) {
    let x = .86 * R * Math.sin(az) * squeeze, y = RIM - 6;
    for (let i = 0; i < LINKS; i++) {
      const s = i / LINKS, taper = 1 - .62 * s, seg = LINK * taper;
      // the angle of this link: swept by the current, a wave running down the chain, and a flick from each pulse
      const a = j.current * .95 * Math.pow(s, .8)
        + (.07 + .42 * s) * Math.sin(t * 1.25 * j.tempo - i * .31 + k * 1.7 + j.seed)
        + .12 * s * Math.sin(t * .47 * j.tempo - i * .13 + k)
        + Math.sin(az) * .30 * (1 - s) * (1 + .7 * Math.sin(phase - i * .16));
      part(m, 'link', 18, 44, 9, 3, x, y, -a, seg / 38 * .8);
      part(m, 'joint', 22, 22, 11, 11, x, y, -a + i, .5 * taper + .12);
      x += Math.sin(a) * seg; y += Math.cos(a) * seg;
    }
  }

  // One oral arm: a long ribbon of overlapping glass scales. Slow, wide waves travel down it, so it
  // streams and curls instead of swinging; it starts broad at the hub and thins to a wisp.
  function arm(m, j, t, k, phase) {
    const xs = [], ys = [], as = [];
    const side = k - (j.arms - 1) / 2, n = PLATES - 12 + Math.round(12 * Math.abs(Math.sin(k * 2.4 + j.seed)));   // each arm its own length
    let x = side * 13, y = RIM + 92;
    for (let i = 0; i < n; i++) {
      const s = i / n, step = 25 * (1 - .30 * s);
      const a = j.current * .8 * s
        + (.06 + .85 * s) * Math.sin(t * .80 * j.tempo - i * .115 + k * 2.1 + j.seed)        // the long wave
        + (.03 + .40 * s * s) * Math.sin(t * 1.30 * j.tempo - i * .30 + k * 1.3)             // a quicker curl toward the tip
        + .22 * s * Math.sin(t * .23 * j.tempo + k * 1.9)                                    // slow drift of the whole arm
        + side * (.10 + .22 * Math.pow(1 - s, 2) * (1.2 + Math.sin(phase - i * .12)));               // arms splay as the bell pulses
      xs.push(x); ys.push(y); as.push(a);
      x += Math.sin(a) * step; y += Math.cos(a) * step;
    }
    for (let i = n - 1; i >= 0; i--) {                 // tip first, so each scale overlaps the one below it
      const s = i / n;
      const wide = (.50 - .40 * Math.pow(s, .7)) * (1 + .14 * Math.sin(t * 1.1 * j.tempo - i * .5 + k));   // breathing width
      const ruffle = .30 * Math.sin(t * 1.4 * j.tempo - i * .7 + k * 1.3) * (.25 + s);
      part(m, 'plate', 96, 64, 48, 14, xs[i], ys[i], -as[i] + ruffle, wide, (i + k) % 2, 1.25 - .45 * s);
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
