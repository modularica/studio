'use strict';
/* Shared helpers: math, springs, the felt texture and drawn stitches. */

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = list => list[(Math.random() * list.length) | 0];
const easeOut = t => 1 - (1 - t) ** 3;
const easeInOut = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeBack = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
/* Ease toward a value at the same pace on any frame rate */
const near = (cur, to, rate, dt) => lerp(to, cur, Math.exp(-rate * dt));
/* Random numbers that come out the same every time (for the painted rooms) */
const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

class Spring {
  constructor(x = 0, k = 200, c = 14) {
    this.x = x;
    this.to = x;
    this.v = 0;
    this.k = k;
    this.c = c;
  }
  kick(v) {
    this.v += v;
    return this;
  }
  set(x) {
    this.x = this.to = x;
    this.v = 0;
    return this;
  }
  step(dt) {
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.v += ((this.to - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/* ---------- color ---------- */
const hex = c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16));
const mix = (a, b, t) => {
  const p = hex(a),
    q = hex(b);
  return (
    '#' +
    p
      .map((v, i) =>
        Math.round(lerp(v, q[i], clamp(t)))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};
const alpha = (c, a) => `rgba(${hex(c).join(',')},${a})`;

/* ---------- canvas ---------- */
let DPR = 1;
function sheet(w, h, scale = DPR) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * scale));
  c.height = Math.max(1, Math.ceil(h * scale));
  const g = c.getContext('2d');
  g.scale(scale, scale);
  return { c, g, w, h };
}

/* Felt fibres: a small seamless tile. It carries only light and shade, no color of its own. */
const FUZZ = {};
function makeFuzz() {
  const tile = (size, count, len, draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d'),
      r = seeded(77);
    g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = r() * size,
        y = r() * size,
        a = r() * TAU,
        l = len * (0.5 + r());
      const light = r() > 0.5;
      g.strokeStyle = light ? `rgba(255,255,255,${0.1 + r() * 0.2})` : `rgba(50,10,35,${0.06 + r() * 0.13})`;
      g.lineWidth = 0.8 + r() * 0.9;
      for (const ox of [-size, 0, size])
        for (const oy of [-size, 0, size]) {
          if (x + ox < -20 || x + ox > size + 20 || y + oy < -20 || y + oy > size + 20) continue;
          g.beginPath();
          draw(g, x + ox, y + oy, a, l, r);
          g.stroke();
        }
    }
    return c;
  };
  const line = (g, x, y, a, l) => {
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.5) * l * 0.6, y + Math.sin(a + 0.5) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l);
  };
  const down = (g, x, y, a, l) => {
    const b = Math.PI / 2 + Math.sin(a) * 0.7;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l);
  };
  const loop = (g, x, y, a, l) => g.arc(x, y, l, a, a + 3.6);
  FUZZ.felt = tile(256, 1500, 8, line);
  FUZZ.fur = tile(256, 2300, 8, down);
  FUZZ.rug = tile(256, 1100, 3.4, loop);
}
/* Scaled by pixel density so the fibres look equally fine on every screen */
const PATTERNS = new WeakMap();
function fuzz(g, kind, scale = 1) {
  const key = kind + (scale / Math.min(DPR, 2)).toFixed(3);
  let own = PATTERNS.get(g);
  if (!own) PATTERNS.set(g, (own = {}));
  if (!own[key]) {
    own[key] = g.createPattern(FUZZ[kind], 'repeat');
    if (own[key].setTransform) own[key].setTransform(new DOMMatrix().scale(scale / Math.min(DPR, 2)));
  }
  return own[key];
}

/* ---------- shapes ---------- */
function spline(g, pts) {
  const n = pts.length;
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n],
      b = pts[i],
      c = pts[(i + 1) % n],
      d = pts[(i + 2) % n];
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  g.closePath();
}
function rr(x, y, w, h, r) {
  const p = new Path2D(),
    q = Math.max(0, Math.min(r, w / 2, h / 2));
  p.moveTo(x + q, y);
  p.arcTo(x + w, y, x + w, y + h, q);
  p.arcTo(x + w, y + h, x, y + h, q);
  p.arcTo(x, y + h, x, y, q);
  p.arcTo(x, y, x + w, y, q);
  p.closePath();
  return p;
}
function oval(x, y, rx, ry = rx, rot = 0) {
  const p = new Path2D();
  p.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
  return p;
}
function poly(list) {
  const p = new Path2D();
  list.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  p.closePath();
  return p;
}
/* A cloud on the rug: an oval with a puffy edge */
function cloudPath(x, y, rx, ry, seed = 3, bumps = 8, inset = 0) {
  const r = seeded(seed * 991 + 7),
    cuts = [];
  let sum = 0;
  for (let i = 0; i < bumps; i++) {
    const w = 0.65 + r() * 0.75;
    cuts.push(w);
    sum += w;
  }
  const p = new Path2D(),
    ix = rx - inset,
    iy = ry - inset;
  let a = r() * 0.5 - 0.3;
  const at = (ang, k) => [x + Math.cos(ang) * ix * k, y + Math.sin(ang) * iy * k];
  const s0 = at(a, 0.86);
  p.moveTo(s0[0], s0[1]);
  cuts.forEach(w => {
    const b = a + (w / sum) * TAU,
      k = 1.12 + (w - 0.65) * 0.16;
    const c1 = at(a + (b - a) * 0.14, k),
      c2 = at(b - (b - a) * 0.14, k),
      e = at(b, 0.86);
    p.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
    a = b;
  });
  p.closePath();
  return p;
}
/* A cloud in the sky: flat at the bottom, three puffs on top */
const PUFFS = [
  [-0.8, 0.62],
  [-0.84, -0.12],
  [-0.4, -0.58],
  [0.2, -0.66],
  [0.72, -0.3],
  [0.8, 0.62]
];
function puffPath(x, y, rx, ry, inset = 0, flip = 1) {
  const p = new Path2D(),
    ix = rx - inset,
    iy = ry - inset,
    pts = PUFFS.map(([a, b]) => [x + a * ix * flip, y + b * iy]);
  p.moveTo(pts[0][0], pts[0][1]);
  const bump = (a, b, k) => {
    const mx = (a[0] + b[0]) / 2 - x,
      my = (a[1] + b[1]) / 2 - y,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy),
      s = dy * mx - dx * my > 0 ? 1 : -1,
      nx = (dy / l) * s,
      ny = (-dx / l) * s,
      h = l * k;
    p.bezierCurveTo(a[0] + nx * h + dx * 0.06, a[1] + ny * h + dy * 0.06, b[0] + nx * h - dx * 0.06, b[1] + ny * h - dy * 0.06, b[0], b[1]);
  };
  for (let i = 1; i < pts.length; i++) bump(pts[i - 1], pts[i], [0, 0.66, 0.5, 0.52, 0.48, 0.66][i]);
  const e = pts[5],
    f = pts[0],
    n = 3;
  for (let i = 0; i < n; i++) {
    const a = [lerp(e[0], f[0], i / n), e[1]],
      b = [lerp(e[0], f[0], (i + 1) / n), e[1]],
      h = iy * 0.42;
    p.bezierCurveTo(a[0], a[1] + h, b[0], b[1] + h, b[0], b[1]);
  }
  p.closePath();
  return p;
}
function starPath(x, y, r, points = 5, inner = 0.52, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i * Math.PI) / points,
      k = i % 2 ? r * inner : r;
    pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k]);
  }
  return poly(pts);
}
function heartPath(x, y, s) {
  const p = new Path2D();
  p.moveTo(x, y + s * 0.9);
  p.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.15, x, y - s * 0.35);
  p.bezierCurveTo(x + s * 0.8, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  return p;
}

/* ---------- felt patches and stitches ---------- */
function stitch(g, path, color, o = {}) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.setLineDash(o.dash || [6, 6]);
  g.lineWidth = o.w || 2.2;
  g.strokeStyle = 'rgba(50,10,40,.22)';
  g.translate(0, 1);
  g.stroke(path);
  g.strokeStyle = color;
  g.translate(0, -1);
  g.stroke(path);
  g.restore();
}
function felt(g, path, color, o = {}) {
  const sh = o.shadow ?? 7;
  g.save();
  if (sh) {
    g.shadowColor = o.shadowColor || 'rgba(70,20,60,.3)';
    g.shadowBlur = sh * DPR;
    g.shadowOffsetY = sh * 0.5 * DPR;
  }
  g.fillStyle = color;
  g.fill(path);
  g.shadowColor = 'transparent';
  g.clip(path);
  if (o.fuzz !== 0) {
    g.globalAlpha = o.fuzz ?? 0.6;
    g.fillStyle = fuzz(g, o.kind || 'felt');
    g.fill(path);
    g.globalAlpha = 1;
  }
  const e = o.edge ?? 2.4;
  if (e) {
    g.lineWidth = e;
    g.translate(0, e / 2);
    g.strokeStyle = 'rgba(255,255,255,.38)';
    g.stroke(path);
    g.translate(0, -e);
    g.strokeStyle = 'rgba(60,10,45,.17)';
    g.stroke(path);
  }
  g.restore();
  if (o.stitch) stitch(g, o.seam || path, o.stitch, o);
}
