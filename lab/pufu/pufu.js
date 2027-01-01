'use strict';
/* Pufu himself. Measured from a photo of the real plush: 300 units tall, 0 under his feet, y goes up. */

const FUR = {
  core: '#6b3622',
  mid: '#7f462d',
  edge: '#aa6b45',
  low: '#43190f',
  line: '#1f0d0a',
  claw: '#a5653f',
  hairL: '#b97a50',
  hairD: '#6b3823',
  cream: '#fff6e8',
  creamLow: '#e6d4c3'
};
/* Outline of the right half (x, y), from the top of the head to the feet */
const SIDE = [
  [0, 300],
  [29, 297],
  [53, 285],
  [71, 262],
  [86, 225],
  [99, 180],
  [108, 130],
  [112, 84],
  [110, 54],
  [101, 29],
  [84, 11],
  [60, 2],
  [30, 0]
];
const OUTLINE = [
  ...SIDE,
  [0, -1],
  ...SIDE.slice(1)
    .reverse()
    .map(([x, y]) => [-x, y])
];
const halfWidth = y => {
  if (y <= 0) return 60;
  if (y >= 300) return 0;
  for (let i = 1; i < SIDE.length; i++) {
    const a = SIDE[i - 1],
      b = SIDE[i];
    if (y <= a[1] && y >= b[1]) return lerp(b[0], a[0], (y - b[1]) / (a[1] - b[1] || 1));
  }
  return 60;
};
/* The real plush has stains in these places. They wash off in the bath. */
const PHOTO_SPOTS = [
  { x: 31, y: 208, r: 8.5, sx: 0.62, c: '#d9b193' },
  { x: 2, y: 154, r: 8, sx: 1.5, c: '#d9b193' },
  { x: 70, y: 244, r: 5, sx: 1.2, c: '#d9b193' },
  { x: 79, y: 224, r: 4.6, sx: 1.4, c: '#d9b193' },
  { x: 50, y: 230, r: 3.4, sx: 0.7, c: '#d9b193' }
];
/* More stains, added one by one as he gets dirty */
const MUD = [
  { x: -46, y: 148, r: 12, sx: 1.3, c: '#b98d68' },
  { x: 44, y: 92, r: 14, sx: 1.2, c: '#b98d68' },
  { x: -30, y: 62, r: 13, sx: 1.4, c: '#c79d79' },
  { x: -58, y: 226, r: 8, sx: 1, c: '#c79d79' },
  { x: 62, y: 150, r: 10, sx: 0.9, c: '#b98d68' },
  { x: 6, y: 34, r: 11, sx: 1.6, c: '#c79d79' },
  { x: -76, y: 96, r: 9, sx: 0.8, c: '#b98d68' }
];

const HAIRS = (() => {
  const r = seeded(51),
    out = [],
    n = OUTLINE.length;
  for (let i = 0; i < n; i++) {
    const a = OUTLINE[(i - 1 + n) % n],
      b = OUTLINE[i],
      c = OUTLINE[(i + 1) % n],
      d = OUTLINE[(i + 2) % n];
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]),
      m = Math.max(2, Math.round(len / 2.1));
    for (let k = 0; k < m; k++) {
      const t = (k + r() * 0.8) / m,
        t2 = t * t,
        t3 = t2 * t;
      const f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      const x = f(0),
        y = f(1),
        tx = c[0] - b[0],
        ty = c[1] - b[1],
        tl = Math.hypot(tx, ty) || 1;
      const tilt = (r() - 0.5) * 1.3,
        nx = -ty / tl,
        ny = tx / tl;
      const s = nx * x + ny * (y - 140) < 0 ? -1 : 1;
      out.push({
        x,
        y,
        nx: s * nx * Math.cos(tilt) - (tx / tl) * Math.sin(tilt),
        ny: s * ny * Math.cos(tilt) - (ty / tl) * Math.sin(tilt),
        l: 1.5 + r() * 2.3,
        light: r() < 0.62
      });
    }
  }
  return out;
})();

class Pufu {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.s = 1;
    this.sq = new Spring(0, 250, 11);
    this.lean = new Spring(0, 130, 9);
    this.sway = new Spring(0, 110, 7);
    this.ear = [new Spring(0, 220, 9), new Spring(0, 220, 9)];
    this.arm = [new Spring(0, 150, 13), new Spring(0, 150, 13)];
    this.open = new Spring(0, 340, 24);
    this.lx = 0;
    this.ly = 0;
    this.look = { x: 0, y: 0 };
    this.turn = 0;
    this.smile = -0.75;
    this.mood = -0.75;
    this.eye = 'open';
    this.lid = 0;
    this.brow = 0;
    this.blush = 0;
    this.blushTo = 0;
    this.fat = 0;
    this.wet = 0;
    this.cheek = 0;
    this.spots = [];
    this.foam = [];
    this.drops = [];
    this.rim = '#d9c8ff';
    this.rimA = 0.5;
    this.acts = [];
    this.blinkIn = 2;
    this.blinkT = 0;
    this.earIn = 3;
    this.time = 0;
    this.breath = 1;
    this.still = false;
    const r = seeded(9);
    for (let i = 0; i < 26; i++) {
      const y = 25 + r() * 235;
      this.drops.push({ x: (r() * 2 - 1) * halfWidth(y) * 0.85, y, r: 1.6 + r() * 2.6, k: r() });
    }
  }

  /* ---------- soft body: leaning, squashing, belly ---------- */
  spine(y) {
    const t = clamp(y / 300, -0.1, 1.2),
      b = this.lean.x + 1e-5,
      H = 300 * (1 + this.sq.x),
      a = b * t;
    return [(H * (1 - Math.cos(a))) / b + this.sway.x * Math.sin(Math.PI * clamp(t)), (H * Math.sin(a)) / b, a];
  }
  wide(y) {
    const t = clamp(y / 300),
      q = this.sq.x;
    return (
      (1 - q * 0.62) *
      (1 + Math.max(0, -q) * 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.25))) *
      (1 + this.fat * 0.08 * Math.exp(-(((y - 92) / 76) ** 2)))
    );
  }
  at(x, y) {
    const [sx, sy, a] = this.spine(y),
      w = x * this.wide(y);
    return [sx + w * Math.cos(a), -(sy - w * Math.sin(a)), a];
  }
  /* A point on his body -> where it is on the screen */
  screen(x, y) {
    const p = this.at(x, y);
    return [this.x + p[0] * this.s, this.y - this.z + p[1] * this.s];
  }
  /* A point on the screen -> where it is on his body */
  local(px, py) {
    const y = (this.y - this.z - py) / this.s / (1 + this.sq.x),
      sp = this.spine(y);
    return [((px - this.x) / this.s - sp[0]) / this.wide(y), y];
  }
  hit(px, py, pad = 0) {
    const [x, y] = this.local(px, py);
    return y > -14 - pad && y < 318 + pad && Math.abs(x) < Math.max(halfWidth(y), y > 290 ? 62 : 0) + pad;
  }
  get mouthXY() {
    return this.screen(this.lx * 8, 233);
  }
  get headTop() {
    return this.screen(0, 322);
  }

  /* ---------- moves ---------- */
  act(dur, fn, done, tag) {
    if (tag) this.acts = this.acts.filter(a => a.tag !== tag);
    this.acts.push({ t: 0, dur, fn, done, tag });
    return this;
  }
  after(sec, fn) {
    return this.act(sec, null, fn);
  }
  calm() {
    this.acts.length = 0;
    this.turn = 0;
    this.z = 0;
    this.open.to = 0;
    this.cheek = 0;
    this.arm[0].to = this.arm[1].to = 0;
  }
  arms(l, r = l) {
    this.arm[0].to = l;
    this.arm[1].to = r;
  }
  hop(h = 46, done) {
    this.sq.kick(-1.6);
    this.act(0.11, null, () => {
      this.sq.kick(3.2);
      this.act(
        0.3 + h / 420,
        u => {
          this.z = h * this.s * 4 * u * (1 - u);
        },
        () => {
          this.z = 0;
          this.sq.kick(-3.4);
          this.ear.forEach(e => e.kick(-6));
          if (done) done();
        },
        'hop'
      );
    });
  }
  no(n = 3) {
    this.act(
      0.24 * n,
      u => {
        this.turn = Math.sin(u * n * TAU) * (1 - u * 0.5);
      },
      () => {
        this.turn = 0;
      },
      'turn'
    );
    this.ear.forEach(e => e.kick(5));
  }
  cheer() {
    this.arms(2.5);
    this.hop(54);
    this.after(0.95, () => this.arms(0));
  }
  wobble(v = 1) {
    this.lean.kick(v * 0.9 * (Math.random() < 0.5 ? -1 : 1));
    this.sq.kick(-1.3 * v);
    this.ear.forEach(e => e.kick(rnd(-6, 6)));
  }
  shakeDry(onDrop) {
    this.act(
      1.15,
      (u, dt) => {
        const k = Math.sin(u * Math.PI);
        this.lean.x = Math.sin(u * 52) * 0.11 * k;
        this.sway.x = Math.sin(u * 52 + 1.4) * 9 * k;
        this.ear[0].x = Math.sin(u * 60) * 0.7 * k;
        this.ear[1].x = -this.ear[0].x;
        this.wet = Math.min(this.wet, 1 - u);
        this.eye = 'closed';
        if (onDrop && Math.random() < dt * 90 * k) onDrop();
      },
      () => {
        this.eye = 'open';
        this.wet = 0;
      },
      'dry'
    );
  }
  yawn() {
    this.arms(1.5);
    this.eye = 'closed';
    this.open.to = 1;
    this.sq.kick(1);
    this.act(
      1.25,
      u => {
        this.open.to = u < 0.75 ? 1 : 0;
      },
      () => {
        this.eye = 'open';
        this.open.to = 0;
        this.arms(0);
      },
      'yawn'
    );
  }

  step(dt, beat) {
    this.time += dt;
    for (const a of [...this.acts]) {
      a.t += dt;
      const u = clamp(a.t / a.dur);
      if (a.fn) a.fn(u, dt);
      if (u >= 1) {
        this.acts.splice(this.acts.indexOf(a), 1);
        if (a.done) a.done();
      }
    }
    const sleepy = this.eye === 'sleep';
    /* breathing, and a small sway to the beat of the music */
    const br = Math.sin(this.time * (sleepy ? 1.5 : 2.3)) * (sleepy ? 0.02 : 0.009) * this.breath;
    let bop = 0,
      tilt = 0;
    if (beat != null && !sleepy && !this.still) {
      const f = beat % 1;
      bop = -0.022 * (1 - f) ** 2 * (f < 0.06 ? f / 0.06 : 1);
      tilt = Math.sin(beat * Math.PI) * 0.024;
    }
    this.sq.to = br + bop + (this.sqTo || 0);
    this.lean.to = tilt + (this.leanTo || 0);
    for (const s of [this.sq, this.lean, this.sway, this.open, ...this.ear, ...this.arm]) s.step(dt);
    this.sq.x = clamp(this.sq.x, -0.5, 0.45);
    this.lean.x = clamp(this.lean.x, -0.7, 0.7);
    this.sway.x = clamp(this.sway.x, -26, 26);
    this.open.x = clamp(this.open.x, 0, 1.15);
    this.lx = near(this.lx, this.look.x, 9, dt);
    this.ly = near(this.ly, this.look.y, 9, dt);
    this.smile = near(this.smile, this.mood, 9, dt);
    this.blush = near(this.blush, this.blushTo, 5, dt);
    this.blinkIn -= dt;
    if (this.blinkIn < 0) {
      this.blinkT = 0.15;
      this.blinkIn = rnd(1.8, 5);
      if (Math.random() < 0.2) this.blinkIn = 0.3;
    }
    this.blinkT = Math.max(0, this.blinkT - dt);
    this.earIn -= dt;
    if (this.earIn < 0) {
      this.earIn = rnd(2, 6);
      if (!this.still) pick(this.ear).kick(rnd(5, 9));
    }
  }

  /* ---------- drawing ---------- */
  shadow(g, color = 'rgba(80,30,70,.28)') {
    const k = clamp(1 - this.z / (this.s * 190), 0.35, 1);
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(this.x, this.y + 3 * this.s, 122 * this.s * k * (1 - this.sq.x * 0.5), 15 * this.s * k, 0, 0, TAU);
    g.fill();
  }
  bodyPath(g) {
    g.beginPath();
    spline(
      g,
      OUTLINE.map(([x, y]) => this.at(x, y))
    );
  }

  draw(g, o = {}) {
    const rich = this.s > 0.5;
    g.save();
    g.translate(this.x, this.y - this.z);
    g.scale(this.s, this.s);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    this.drawFeet(g, rich);
    this.drawEars(g, rich);

    /* fur along the edge */
    for (const light of [false, true]) {
      g.beginPath();
      for (const h of HAIRS) {
        if (h.light !== light || (!rich && h.l < 3)) continue;
        const p = this.at(h.x, h.y),
          c = Math.cos(p[2]),
          s = Math.sin(p[2]),
          l = rich ? h.l : h.l * 1.5;
        const nx = h.nx * c + h.ny * s,
          ny = -(h.ny * c - h.nx * s);
        g.moveTo(p[0] - nx * 2, p[1] - ny * 2);
        g.lineTo(p[0] + nx * l, p[1] + ny * l);
      }
      g.strokeStyle = light ? FUR.hairL : FUR.hairD;
      g.lineWidth = rich ? 1.25 : 2;
      g.stroke();
    }

    /* body: like velvet, darker in the middle and lighter at the edge */
    const c = this.at(-6, 128),
      top = this.at(0, 300)[1];
    let f = g.createRadialGradient(c[0], c[1], 20, c[0], c[1], 186);
    f.addColorStop(0, FUR.core);
    f.addColorStop(0.5, FUR.mid);
    f.addColorStop(0.86, FUR.edge);
    f.addColorStop(1, '#bb7a50');
    this.bodyPath(g);
    g.fillStyle = f;
    g.fill();
    g.save();
    g.clip();
    for (const sp of this.spots) this.drawSpot(g, sp);
    if (rich) {
      g.globalAlpha = 0.5;
      g.fillStyle = fuzz(g, 'fur', 1 / this.s);
      g.fillRect(-190, top - 20, 380, 40 - top);
      g.globalAlpha = 1;
    }
    f = g.createLinearGradient(0, top, 0, 0);
    f.addColorStop(0, 'rgba(255,205,150,.24)');
    f.addColorStop(0.32, 'rgba(255,190,140,0)');
    f.addColorStop(0.62, 'rgba(50,10,20,0)');
    f.addColorStop(1, 'rgba(50,8,25,.5)');
    g.fillStyle = f;
    g.fillRect(-180, top - 20, 360, 40 - top);
    /* the light of the room falls on his right side */
    if (this.rimA > 0.01) {
      const q = this.at(-70, 165);
      f = g.createRadialGradient(q[0], q[1], 128, q[0], q[1], 232);
      f.addColorStop(0, alpha(this.rim, 0));
      f.addColorStop(0.5, alpha(this.rim, 0.3 * this.rimA));
      f.addColorStop(1, alpha(this.rim, 0.95 * this.rimA));
      g.fillStyle = f;
      g.fillRect(-190, top - 20, 380, 40 - top);
    }
    /* seam at the bottom */
    const q = this.at(-52, 17),
      m = this.at(0, 12),
      e = this.at(52, 17);
    g.beginPath();
    g.moveTo(q[0], q[1]);
    g.quadraticCurveTo(m[0], m[1] + 2, e[0], e[1]);
    g.lineWidth = 1.6;
    g.strokeStyle = 'rgba(30,8,8,.4)';
    g.stroke();
    if (this.wet > 0.02) this.drawWet(g);
    g.restore();

    this.drawFace(g, rich);
    this.drawArm(g, -1, rich);
    this.drawArm(g, 1, rich);
    if (this.foam.length) this.drawFoam(g);
    g.restore();
  }

  drawFeet(g, rich) {
    const air = clamp(this.z / (this.s * 30));
    for (const d of [-1, 1]) {
      const w = this.wide(10);
      g.save();
      g.translate(d * 66 * w + this.spine(0)[0], -11 + air * 9);
      g.rotate(d * (0.06 + air * 0.28));
      const p = new Path2D();
      p.moveTo(-26, 4);
      p.bezierCurveTo(-29, -20, 24, -24, 27, 2);
      p.bezierCurveTo(29, 15, 20, 17, 0, 17);
      p.bezierCurveTo(-20, 17, -27, 16, -26, 4);
      const f = g.createLinearGradient(0, -18, 0, 18);
      f.addColorStop(0, '#5d2c1b');
      f.addColorStop(0.55, '#8a4f33');
      f.addColorStop(1, '#4b2014');
      g.fillStyle = f;
      g.fill(p);
      if (rich) {
        g.globalAlpha = 0.6;
        g.fillStyle = fuzz(g, 'fur', 1 / this.s);
        g.fill(p);
        g.globalAlpha = 1;
      }
      g.restore();
    }
  }
  drawEars(g, rich) {
    [-1, 1].forEach((d, i) => {
      const p = this.at(d * 45, 288);
      g.save();
      g.translate(p[0], p[1]);
      g.rotate(p[2] + d * (0.42 + this.ear[i].x * 0.12));
      g.scale(1, 1 + this.ear[i].x * 0.05);
      const e = new Path2D();
      e.moveTo(-16, 9);
      e.bezierCurveTo(-21, -10, -19, -27, -4, -28);
      e.bezierCurveTo(12, -29, 21, -22, 19, -6);
      e.bezierCurveTo(18, 3, 17, 7, 16, 10);
      e.closePath();
      const f = g.createRadialGradient(-d * 2, -2, 3, 0, -6, 27);
      f.addColorStop(0, '#5f2d1c');
      f.addColorStop(0.6, '#814830');
      f.addColorStop(1, '#b57650');
      g.strokeStyle = FUR.hairL;
      g.lineWidth = rich ? 1.6 : 2.4;
      g.setLineDash([1.1, 2.1]);
      g.stroke(e);
      g.setLineDash([]);
      g.fillStyle = f;
      g.fill(e);
      if (rich) {
        g.globalAlpha = 0.6;
        g.fillStyle = fuzz(g, 'fur', 1 / this.s);
        g.fill(e);
        g.globalAlpha = 1;
      }
      g.restore();
    });
  }

  drawFace(g, rich) {
    const lx = clamp(this.lx + this.turn, -1.3, 1.3),
      ly = this.ly,
      op = this.open.x;
    const p = this.at(lx * 9, 238 + ly * 5);
    g.save();
    g.translate(p[0], p[1]);
    g.rotate(p[2] * 0.9);

    /* eyes */
    let shut = this.eye === 'open' ? 0 : 1;
    if (this.blinkT > 0 && this.eye === 'open') shut = Math.sin((this.blinkT / 0.15) * Math.PI);
    shut = Math.max(shut, this.lid);
    for (const d of [-1, 1]) {
      const ex = d * 27.5 - lx * 2.5,
        ey = -22 - ly * 1,
        rx = 8.4 * (1 - 0.16 * clamp(d * lx)),
        ry = 7.8;
      if (shut < 0.9) {
        g.fillStyle = `rgba(35,8,10,${0.28 * (1 - shut)})`;
        g.beginPath();
        g.ellipse(ex, ey + 0.5, rx * 1.4, ry * 1.4, 0, 0, TAU);
        g.fill();
      }
      g.strokeStyle = FUR.line;
      g.fillStyle = '#150807';
      g.lineWidth = 3.6;
      if (this.eye === 'happy') {
        g.beginPath();
        g.arc(ex, ey + 4.5, 7.6, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else if (this.eye === 'sleep' || this.eye === 'closed' || shut > 0.86) {
        g.beginPath();
        g.arc(ex, ey - 3.6, 7.6, Math.PI * 0.14, Math.PI * 0.86);
        g.stroke();
      } else {
        const k = 1 - shut * 0.9;
        g.beginPath();
        g.ellipse(ex, ey + shut * 2.4, rx, ry * k, 0, 0, TAU);
        g.fill();
        if (shut < 0.55) {
          g.fillStyle = '#fff';
          g.beginPath();
          g.ellipse(ex + 1 + lx * 1.8, ey - 2.4 - ly * 1.6, 2.7, 3.2 * k, 0, 0, TAU);
          g.fill();
          g.globalAlpha = 0.5;
          g.beginPath();
          g.ellipse(ex - 3.2 + lx * 1.2, ey + 3 - ly, 1.3, 1.2 * k, 0, 0, TAU);
          g.fill();
          g.globalAlpha = 1;
        }
      }
      if (Math.abs(this.brow) > 0.05) {
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(ex - d * 7, ey - 14 - this.brow * 3.4);
        g.lineTo(ex + d * 6, ey - 14 + this.brow * 3.4);
        g.stroke();
      }
    }
    /* cheeks */
    if (this.blush > 0.02) {
      for (const d of [-1, 1]) {
        const bx = d * 36 - lx * 4,
          f = g.createRadialGradient(bx, -3, 1, bx, -3, 13);
        f.addColorStop(0, `rgba(255,112,118,${0.75 * this.blush})`);
        f.addColorStop(1, 'rgba(255,112,118,0)');
        g.fillStyle = f;
        g.fillRect(bx - 13, -16, 26, 26);
      }
    }
    /* nose and mouth on a felt patch */
    const mw = 21 + this.cheek * 3.4 + op * 1.5,
      mh = 20.5 + op * 8,
      my = op * 7;
    g.fillStyle = 'rgba(35,8,10,.3)';
    g.beginPath();
    g.ellipse(0, my + 2, mw + 1.6, mh + 1.6, 0, 0, TAU);
    g.fill();
    let f = g.createLinearGradient(0, my - mh, 0, my + mh);
    f.addColorStop(0, '#fffaf0');
    f.addColorStop(0.6, FUR.cream);
    f.addColorStop(1, FUR.creamLow);
    const patch = oval(0, my, mw, mh);
    g.fillStyle = f;
    g.fill(patch);
    if (rich) {
      g.globalAlpha = 0.5;
      g.fillStyle = fuzz(g, 'felt', 1 / this.s);
      g.fill(patch);
      g.globalAlpha = 1;
    }
    g.strokeStyle = 'rgba(196,164,140,.9)';
    g.lineWidth = 1.3;
    g.setLineDash([2.6, 2.4]);
    g.stroke(oval(0, my, mw - 2.4, mh - 2.4));
    g.setLineDash([]);

    g.strokeStyle = FUR.line;
    g.fillStyle = '#150807';
    g.lineWidth = 2.7;
    if (op > 0.07) {
      const ow = 5.5 + op * 7.5,
        oh = 1.5 + op * 12.5,
        oy = 0.5 + op * 11.5,
        hole = oval(0, oy, ow, oh);
      g.save();
      g.fillStyle = '#5a1420';
      g.fill(hole);
      g.clip(hole);
      g.fillStyle = '#ff7f88';
      g.beginPath();
      g.ellipse(0, oy + oh * 0.72, ow * 0.82, oh * 0.62, 0, 0, TAU);
      g.fill();
      g.restore();
      g.lineWidth = 2.2;
      g.stroke(hole);
    } else {
      const m = (clamp(this.smile, -1, 1) + 1) / 2,
        cx = lerp(2.6, 5.4, m),
        cy = lerp(3, 11, m),
        x = lerp(8.6, 10.6, m),
        y = lerp(9.6, 2.6, m);
      g.beginPath();
      g.moveTo(-x, y);
      g.quadraticCurveTo(-cx, cy, 0, 1.6);
      g.quadraticCurveTo(cx, cy, x, y);
      g.moveTo(0, -4);
      g.lineTo(0, 1.8);
      g.stroke();
    }
    g.fillStyle = '#150807';
    g.beginPath();
    g.moveTo(-6.6, -13.4);
    g.bezierCurveTo(-4, -15.4, 4, -15.4, 6.6, -13.4);
    g.bezierCurveTo(8.6, -11, 3.4, -4.6, 0, -4.2);
    g.bezierCurveTo(-3.4, -4.6, -8.6, -11, -6.6, -13.4);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.beginPath();
    g.ellipse(-2, -12, 2.5, 1.2, -0.15, 0, TAU);
    g.fill();
    g.restore();
  }

  drawArm(g, d, rich) {
    const a = this.arm[d < 0 ? 0 : 1].x,
      p = this.at(d * 84, 186);
    g.save();
    g.translate(p[0], p[1]);
    g.rotate(p[2] * 0.7 - d * a);
    g.scale(-d, 1);
    /* inner edge is +x: drawn as the left arm, mirrored for the right */
    const arm = new Path2D();
    arm.moveTo(10.7, 2);
    arm.bezierCurveTo(16, 26, 17.5, 48, 15, 59);
    arm.bezierCurveTo(12, 71, 8, 77, 1.5, 77);
    arm.bezierCurveTo(-9, 77, -16, 70, -18.5, 62);
    const body = new Path2D(arm);
    body.bezierCurveTo(-20, 42, -19, 20, -16, 2);
    body.bezierCurveTo(-12, -14, 8, -14, 10.7, 2);
    const outer = new Path2D();
    outer.moveTo(-18.5, 62);
    outer.bezierCurveTo(-20, 42, -19.5, 30, -18, 16);
    const lift = clamp(Math.abs(a) * 7 - 0.6);
    const claws = [14, 50, 86, 120];
    for (const deg of claws) {
      const r = (deg * Math.PI) / 180;
      g.save();
      g.translate(-1 + Math.cos(r) * 15.5, 61 + Math.sin(r) * 15.5);
      g.rotate(r);
      const c = new Path2D();
      c.moveTo(-2, -5.4);
      c.bezierCurveTo(6, -6.4, 11, -3.4, 11, 0);
      c.bezierCurveTo(11, 3.4, 6, 6.4, -2, 5.4);
      g.fillStyle = FUR.claw;
      g.fill(c);
      g.strokeStyle = FUR.line;
      g.lineWidth = 2;
      g.stroke(c);
      g.restore();
    }
    if (lift > 0.02) {
      g.globalAlpha = lift;
      const f = g.createLinearGradient(0, -14, 0, 80);
      f.addColorStop(0, 'rgba(141,84,55,0)');
      f.addColorStop(0.24, 'rgba(141,84,55,1)');
      f.addColorStop(0.7, '#9a5c3b');
      f.addColorStop(1, '#a8683f');
      g.fillStyle = f;
      g.fill(body);
      if (rich) {
        g.globalAlpha = 0.45 * lift;
        g.fillStyle = fuzz(g, 'fur', 1 / this.s);
        g.fill(body);
      }
      g.globalAlpha = lift;
      g.strokeStyle = FUR.line;
      g.lineWidth = 2;
      g.stroke(outer);
      g.globalAlpha = 1;
    } else {
      const f = g.createLinearGradient(-20, 0, 16, 0);
      f.addColorStop(0, 'rgba(176,112,74,0)');
      f.addColorStop(1, 'rgba(140,82,54,.5)');
      g.fillStyle = f;
      g.fill(body);
    }
    g.strokeStyle = FUR.line;
    g.lineWidth = 2.9;
    g.stroke(arm);
    g.strokeStyle = 'rgba(190,130,95,.5)';
    g.lineWidth = 0.9;
    g.setLineDash([1.4, 2.6]);
    g.stroke(arm);
    g.restore();
  }

  drawSpot(g, sp) {
    if (sp.a <= 0.01) return;
    const p = this.at(sp.x, sp.y),
      r = seeded(Math.round(sp.x * 7 + sp.y * 3 + 900)),
      pts = [];
    for (let i = 0; i < 14; i++) {
      const an = (i / 14) * TAU,
        k = sp.r * (i % 2 ? 0.74 + r() * 0.2 : 0.95 + r() * 0.35);
      pts.push([p[0] + Math.cos(an) * k * (sp.sx || 1), p[1] + Math.sin(an) * k]);
    }
    g.fillStyle = sp.c;
    g.beginPath();
    spline(g, pts);
    g.globalAlpha = sp.a * 0.35;
    g.lineWidth = 4;
    g.strokeStyle = sp.c;
    g.stroke();
    g.globalAlpha = sp.a * 0.72;
    g.fill();
    g.globalAlpha = sp.a * 0.55;
    g.beginPath();
    g.arc(p[0] + sp.r * 1.5 * (sp.sx || 1), p[1] - sp.r * 0.7, sp.r * 0.2, 0, TAU);
    g.arc(p[0] - sp.r * 1.2, p[1] + sp.r * 1.05, sp.r * 0.16, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }
  drawWet(g) {
    g.fillStyle = `rgba(30,20,70,${0.14 * this.wet})`;
    g.fillRect(-180, -330, 360, 350);
    for (const d of this.drops) {
      if (d.k > this.wet) continue;
      const y = (d.y - this.time * 14 * (0.4 + d.k)) % 250,
        p = this.at(d.x, y < 10 ? y + 245 : y);
      g.fillStyle = 'rgba(190,235,255,.75)';
      g.beginPath();
      g.ellipse(p[0], p[1], d.r * 0.8, d.r * 1.25, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(p[0] - d.r * 0.25, p[1] - d.r * 0.4, d.r * 0.3, 0, TAU);
      g.fill();
    }
  }
  drawFoam(g) {
    const pos = this.foam.map(b => {
      const p = this.at(b.x, b.y);
      return [p[0] + (b.ox || 0), p[1] + (b.oy || 0), Math.max(0, b.r * (1 + Math.sin(this.time * 2 + b.k * 9) * 0.03)), b.k];
    });
    const blob = (k, dx, dy) => {
      g.beginPath();
      for (const [x, y, r] of pos) {
        const q = r * k;
        if (q < 0.4) continue;
        g.moveTo(x + r * dx + q, y + r * dy);
        g.arc(x + r * dx, y + r * dy, q, 0, TAU);
      }
      g.fill();
    };
    g.fillStyle = 'rgba(70,90,190,.45)';
    blob(1.09, 0, 0.1);
    g.fillStyle = '#c3dcff';
    blob(1, 0, 0);
    g.fillStyle = '#eaf3ff';
    blob(0.86, -0.05, -0.09);
    g.fillStyle = '#fff';
    blob(0.66, -0.13, -0.2);
    g.lineWidth = 1.3;
    g.strokeStyle = 'rgba(255,140,195,.55)';
    g.beginPath();
    for (const [x, y, r, k] of pos)
      if (r > 8 && k > 0.78) {
        g.moveTo(x + r * 0.62, y + r * 0.1);
        g.arc(x, y + r * 0.1, r * 0.62, 0, 1.25);
      }
    g.stroke();
  }
}
