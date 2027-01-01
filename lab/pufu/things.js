'use strict';
/* Food, bath tools, the duck and the particles. Every thing fits in a box of ±32 units. */

const THING = {
  honey(g, open) {
    const jar = new Path2D();
    jar.moveTo(-17, -14);
    jar.bezierCurveTo(-27, -8, -25, 2, -25, 12);
    jar.bezierCurveTo(-25, 25, -18, 28, 0, 28);
    jar.bezierCurveTo(18, 28, 25, 25, 25, 12);
    jar.bezierCurveTo(25, 2, 27, -8, 17, -14);
    jar.closePath();
    felt(g, jar, '#ffab1f', { shadow: 6, fuzz: 0.4 });
    g.save();
    g.clip(jar);
    g.fillStyle = vgrad(g, -14, 28, ['rgba(255,240,150,.75)', 'rgba(255,170,30,0)', 'rgba(190,70,0,.45)']);
    g.fillRect(-30, -16, 60, 46);
    g.fillStyle = 'rgba(255,255,255,.65)';
    g.fill(rr(-20, -5, 5, 21, 2.5));
    g.restore();
    felt(g, oval(1, 10, 14, 11), '#fff6e3', { shadow: 2, edge: 1.2, stitch: '#f0a04b', seam: oval(1, 10, 11.4, 8.4), w: 1.2, dash: [2.4, 2.4] });
    felt(g, heartPath(1, 9, 5), C.rasp, { shadow: 0, edge: 0.8 });
    if (open) {
      /* without the lid, while he drinks */
      felt(g, oval(0, -15, 19, 6.5), '#ffe08a', { shadow: 3, edge: 1.4 });
      g.fillStyle = '#e88a0c';
      g.fill(oval(0, -15.5, 14.5, 4));
      g.fillStyle = '#ffc23d';
      g.fill(oval(1, -14.6, 12, 2.8));
      const drip = new Path2D();
      drip.moveTo(-15, -12);
      drip.bezierCurveTo(-15, -2, -12, 2, -10, 2);
      drip.bezierCurveTo(-7, 2, -7, -4, -6, -10);
      drip.closePath();
      felt(g, drip, '#ffc23d', { shadow: 0, edge: 1.2 });
      return;
    }
    const lid = new Path2D();
    lid.moveTo(-22, -15);
    for (let i = 0; i < 5; i++) {
      const a = -22 + i * 8.8;
      lid.quadraticCurveTo(a + 4.4, -7, a + 8.8, -15);
    }
    lid.bezierCurveTo(20, -28, 12, -31, 0, -31);
    lid.bezierCurveTo(-12, -31, -20, -28, -22, -15);
    lid.closePath();
    felt(g, lid, '#ff6f91', { shadow: 3, edge: 1.5 });
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (const [x, y] of [
      [-10, -24],
      [0, -27],
      [10, -24],
      [-14, -17.5],
      [-5, -19],
      [5, -19],
      [14, -17.5]
    ])
      g.fill(oval(x, y, 1.7));
    felt(g, rr(-19, -18, 38, 4, 2), '#ffe08a', { shadow: 1, edge: 0.8 });
  },
  honeyOpen(g) {
    THING.honey(g, true);
  },
  simit(g) {
    const ring = new Path2D();
    ring.arc(0, 0, 29, 0, TAU);
    ring.arc(0, 0, 11.5, 0, TAU, true);
    g.save();
    g.shadowColor = 'rgba(90,30,20,.35)';
    g.shadowBlur = 6 * DPR;
    g.shadowOffsetY = 3 * DPR;
    g.fillStyle = '#c56f26';
    g.fill(ring);
    g.restore();
    g.save();
    g.clip(ring);
    const f = g.createRadialGradient(0, -3, 11, 0, 0, 30);
    f.addColorStop(0, '#9c4c14');
    f.addColorStop(0.45, '#eda347');
    f.addColorStop(0.7, '#d98630');
    f.addColorStop(1, '#9c4c14');
    g.fillStyle = f;
    g.fillRect(-32, -32, 64, 64);
    g.strokeStyle = 'rgba(110,45,10,.5)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
      g.quadraticCurveTo(Math.cos(a + 0.5) * 21, Math.sin(a + 0.5) * 21, Math.cos(a + 0.62) * 30, Math.sin(a + 0.62) * 30);
      g.stroke();
    }
    g.globalAlpha = 0.45;
    g.fillStyle = fuzz(g, 'felt');
    g.fillRect(-32, -32, 64, 64);
    g.globalAlpha = 1;
    const r = seeded(19);
    for (let i = 0; i < 62; i++) {
      const a = r() * TAU,
        d = 14.5 + r() * 12;
      g.save();
      g.translate(Math.cos(a) * d, Math.sin(a) * d);
      g.rotate(r() * TAU);
      g.fillStyle = 'rgba(100,40,10,.35)';
      g.fill(oval(0.4, 0.8, 2.3, 1.4));
      g.fillStyle = pick2(r, ['#fff2cf', '#ffe3a6', '#fff8e6']);
      g.fill(oval(0, 0, 2.2, 1.3));
      g.restore();
    }
    g.restore();
  },
  melon(g) {
    g.save();
    g.rotate(-0.16);
    const half = r => {
      const p = new Path2D();
      p.arc(0, -14, r, 0.02, Math.PI - 0.02);
      p.closePath();
      return p;
    };
    felt(g, half(36), '#1f9d61', { shadow: 6 });
    g.fillStyle = '#c9f0a8';
    g.fill(half(31));
    felt(g, half(28.5), '#ff4b62', { shadow: 0, edge: 1.6 });
    g.fillStyle = '#4a1020';
    for (const [x, y, a] of [
      [-15, -5, 0.3],
      [-4, -3, 0],
      [8, -5, -0.3],
      [17, -7, -0.4],
      [-9, 5, 0.2],
      [3, 7, 0]
    ])
      g.fill(oval(x, y, 1.8, 3.1, a));
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fill(rr(-22, -12.4, 44, 2.6, 1.3));
    g.restore();
  },
  strawberry(g) {
    const p = new Path2D();
    p.moveTo(0, 30);
    p.bezierCurveTo(-12, 26, -28, 4, -24, -10);
    p.bezierCurveTo(-20, -22, -6, -18, 0, -15);
    p.bezierCurveTo(6, -18, 20, -22, 24, -10);
    p.bezierCurveTo(28, 4, 12, 26, 0, 30);
    p.closePath();
    felt(g, p, '#ff3f58', { shadow: 6, edge: 3 });
    g.fillStyle = '#ffd98a';
    for (const [x, y] of [
      [-15, -7],
      [-5, -6],
      [6, -7],
      [16, -6],
      [-11, 3],
      [0, 4],
      [11, 4],
      [-6, 13],
      [6, 13],
      [0, 21]
    ])
      g.fill(oval(x, y, 1.3, 2.1));
    const leaf = new Path2D();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.02 + i * 0.196) - 0.05;
      leaf.moveTo(0, -19);
      leaf.quadraticCurveTo(Math.cos(a) * 12 - 3, -19 + Math.sin(a) * 3, Math.cos(a) * 21, -17 + Math.sin(a) * 11);
      leaf.quadraticCurveTo(Math.cos(a) * 12 + 4, -19 + Math.sin(a) * 9, 0, -19);
    }
    felt(g, leaf, '#3fb56b', { shadow: 2, edge: 1.2 });
    felt(g, rr(-2.2, -29, 4.4, 11, 2), '#3fb56b', { shadow: 0, edge: 1 });
  },
  fish(g) {
    g.save();
    g.rotate(-0.1);
    const tail = new Path2D();
    tail.moveTo(14, 0);
    tail.quadraticCurveTo(24, -16, 34, -15);
    tail.quadraticCurveTo(29, 0, 34, 15);
    tail.quadraticCurveTo(24, 16, 14, 0);
    felt(g, tail, '#ff9b3d', { shadow: 5 });
    const fin = new Path2D();
    fin.moveTo(-10, -12);
    fin.quadraticCurveTo(-2, -27, 12, -20);
    fin.quadraticCurveTo(8, -12, 10, -8);
    fin.closePath();
    felt(g, fin, '#ff9b3d', { shadow: 3 });
    const b = new Path2D();
    b.moveTo(-32, 2);
    b.bezierCurveTo(-24, -19, 6, -19, 20, 0);
    b.bezierCurveTo(6, 19, -24, 19, -32, 2);
    felt(g, b, '#3aa5f2', { shadow: 5, edge: 2.6 });
    g.save();
    g.clip(b);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fill(oval(-8, 14, 24, 8));
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    g.setLineDash([2.6, 2.6]);
    for (const x of [-6, 2, 10]) {
      g.beginPath();
      g.arc(x - 6, 0, 10, -0.9, 0.9);
      g.stroke();
    }
    g.restore();
    g.setLineDash([]);
    g.fillStyle = '#fff';
    g.fill(oval(-20, -3, 4.8));
    g.fillStyle = C.ink;
    g.fill(oval(-20.6, -3, 2.7));
    g.fillStyle = '#fff';
    g.fill(oval(-21.4, -4, 0.9));
    g.restore();
  },
  broccoli(g) {
    const t = new Path2D();
    t.moveTo(-9, 29);
    t.bezierCurveTo(-7, 14, -12, 6, -19, 0);
    t.lineTo(19, 0);
    t.bezierCurveTo(12, 6, 7, 14, 9, 29);
    t.quadraticCurveTo(0, 32, -9, 29);
    t.closePath();
    felt(g, t, '#a9d96f', { shadow: 6 });
    for (const [x, y, r, c] of [
      [-18, -4, 12, '#2c9c50'],
      [18, -4, 12, '#2c9c50'],
      [0, -2, 13, '#2c9c50'],
      [-10, -15, 13, '#38b060'],
      [11, -15, 13, '#38b060'],
      [0, -22, 10, '#4cc374']
    ])
      felt(g, cloudPath(x, y, r, r, Math.round(r + x + 40), 7), c, { shadow: 3, edge: 1.8 });
    g.fillStyle = 'rgba(210,255,190,.5)';
    const r = seeded(6);
    for (let i = 0; i < 26; i++) g.fill(oval(-22 + r() * 44, -28 + r() * 26, 1.2));
  },
  sponge(g) {
    felt(g, rr(-30, -19, 60, 40, 11), '#ffc93c', { shadow: 7, edge: 3 });
    g.save();
    g.clip(rr(-30, -19, 60, 40, 11));
    g.fillStyle = '#ff7fae';
    g.fillRect(-30, 9, 60, 14);
    g.restore();
    const r = seeded(14);
    for (let i = 0; i < 17; i++) {
      const x = -24 + r() * 48,
        y = -14 + r() * 19,
        s = 1.4 + r() * 2.8;
      g.fillStyle = 'rgba(190,110,0,.5)';
      g.fill(oval(x, y, s, s * 0.8));
      g.fillStyle = 'rgba(255,245,190,.7)';
      g.fill(oval(x, y + s * 0.55, s * 0.7, s * 0.25));
    }
    for (const [x, y, s] of [
      [-19, -21, 7],
      [-8, -24, 9],
      [4, -22, 7],
      [13, -24, 5]
    ]) {
      g.fillStyle = '#cfe4ff';
      g.fill(oval(x, y + 1, s));
      g.fillStyle = '#fff';
      g.fill(oval(x - 0.8, y, s - 1.4));
    }
  },
  shower(g) {
    g.save();
    g.rotate(-0.5);
    felt(g, rr(-5, -34, 10, 34, 5), '#ffd25e', { shadow: 5, edge: 2, stitch: '#fff', seam: rr(0, -29, 0.1, 22, 0), w: 1.5, dash: [3, 3] });
    g.restore();
    const h = new Path2D();
    h.moveTo(-25, 11);
    h.bezierCurveTo(-25, -10, 25, -10, 25, 11);
    h.closePath();
    felt(g, h, '#f4fbff', { shadow: 7, edge: 2.6 });
    felt(g, rr(-28, 8, 56, 10, 5), '#ff7a5c', { shadow: 4, edge: 1.8 });
    g.fillStyle = 'rgba(90,10,40,.45)';
    for (let i = -4; i <= 4; i++) g.fill(oval(i * 5.6, 14.4, 1.3));
  },
  duck(g) {
    const b = new Path2D();
    b.moveTo(-22, 10);
    b.bezierCurveTo(-26, -4, -12, -4, -4, -2);
    b.bezierCurveTo(6, 0, 16, -4, 25, -11);
    b.bezierCurveTo(28, 6, 20, 24, 0, 24);
    b.bezierCurveTo(-14, 24, -21, 19, -22, 10);
    felt(g, b, '#ffd23f', { shadow: 6, edge: 2.4 });
    const k = new Path2D();
    k.moveTo(-25, -11);
    k.quadraticCurveTo(-37, -13, -35, -7);
    k.quadraticCurveTo(-31, -1, -22, -5);
    k.closePath();
    felt(g, k, '#ff8a3c', { shadow: 2, edge: 1.3 });
    felt(g, oval(-13, -13, 14), '#ffd23f', { shadow: 3, edge: 2.2 });
    g.fillStyle = C.ink;
    g.fill(oval(-18, -16, 2.5));
    g.fillStyle = '#fff';
    g.fill(oval(-18.8, -17, 0.9));
    const w = new Path2D();
    w.moveTo(-3, 8);
    w.quadraticCurveTo(8, 2, 16, 4);
    w.quadraticCurveTo(13, 16, 3, 15);
    w.closePath();
    felt(g, w, '#ffb930', { shadow: 2, edge: 1.2 });
  },
  ball(g) {
    paintBall(g, 0, 0, 27);
  },
  plate(g) {
    felt(g, oval(0, 4, 38, 15), '#7fd9e0', { shadow: 6, edge: 2.4 });
    felt(g, oval(0, 2, 29, 10), '#fff8ea', { shadow: 0, edge: 1.4, stitch: '#8fdfe6', seam: oval(0, 2, 24, 7.4), w: 1.5, dash: [3.6, 3.6] });
  },
  drop(g) {
    /* the honey drop in the clouds */
    const p = new Path2D();
    p.moveTo(0, -24);
    p.bezierCurveTo(6, -10, 20, 0, 20, 11);
    p.bezierCurveTo(20, 23, 11, 28, 0, 28);
    p.bezierCurveTo(-11, 28, -20, 23, -20, 11);
    p.bezierCurveTo(-20, 0, -6, -10, 0, -24);
    p.closePath();
    felt(g, p, '#ffb524', { shadow: 5, edge: 3, stitch: '#fff3c4', seam: oval(0, 11, 13.5, 11.5), w: 1.8, dash: [3.6, 3.6] });
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fill(oval(-8, 7, 3.4, 5.6, 0.4));
  }
};
const FOODS = {
  honey: { name: 'Bal', full: 14, fun: 10, mess: 9, stain: '#ffb72e', crumb: ['#ffc94a', '#ffab1f', '#fff0b0'] },
  simit: { name: 'Simit', full: 22, fun: 3, mess: 4, stain: '#d9964a', crumb: ['#d98630', '#fff2cf', '#b5621f'] },
  melon: { name: 'Karpuz', full: 13, fun: 5, mess: 8, stain: '#ff5d74', crumb: ['#ff4b62', '#ff8a97', '#4a1020'] },
  strawberry: { name: 'Çilek', full: 10, fun: 6, mess: 6, stain: '#ff4a66', crumb: ['#ff3f58', '#ff8a97', '#3fb56b'] },
  fish: { name: 'Balık', full: 26, fun: 4, mess: 5, stain: '#9fc8e6', crumb: ['#3aa5f2', '#a8dcff', '#ff9b3d'] },
  broccoli: { name: 'Brokoli', full: 18, fun: -3, mess: 2, stain: '#6cc27f', crumb: ['#38b060', '#a9d96f', '#2c9c50'] }
};
const SPRITE = {};
/* bites: 0 whole, 1 and 2 bitten */
function sprite(name, bites = 0) {
  const key = name + bites;
  if (!SPRITE[key]) {
    const s = sheet(88, 88, DPR * Math.max(1, L.u * 1.2));
    s.g.translate(44, 44);
    if (!bites) THING[name](s.g);
    else {
      s.g.drawImage(sprite(name), -44, -44, 88, 88);
      s.g.globalCompositeOperation = 'destination-out';
      const cut = (x, y) => {
        for (const [a, b, r] of [
          [0, 0, 15],
          [-12, 5, 10],
          [12, 5, 10]
        ])
          s.g.fill(oval(x + a, y + b, r));
      };
      cut(-12, -27);
      if (bites > 1) {
        cut(14, -20);
        cut(-4, -9);
        s.g.fill(oval(-22, -6, 13));
      }
    }
    SPRITE[key] = s.c;
  }
  return SPRITE[key];
}
function drawThing(g, name, x, y, k = 1, rot = 0, bites = 0, sx = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(k * sx, k);
  g.drawImage(sprite(name, bites), -44, -44, 88, 88);
  g.restore();
}

/* ---------- particles ---------- */
const Bits = {
  list: [],
  add(kind, x, y, o = {}) {
    if (this.list.length > 300) this.list.shift();
    this.list.push({ kind, x, y, vx: 0, vy: 0, g: 0, drag: 0, r: 6, life: 1, t: 0, rot: rnd(TAU), vr: rnd(-4, 4), c: '#fff', ...o });
  },
  burst(kind, x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.angle !== undefined ? o.angle + rnd(-1, 1) * (o.spread ?? 0.7) : rnd(TAU),
        v = rnd(0.35, 1) * (o.speed || 160);
      this.add(kind, x + rnd(-1, 1) * (o.area || 4), y + rnd(-1, 1) * (o.area || 4), {
        ...o,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        c: o.colors ? pick(o.colors) : o.c || '#fff',
        r: rnd(0.6, 1.15) * (o.r || 6),
        life: rnd(0.7, 1.2) * (o.life || 0.9)
      });
    }
  },
  step(dt) {
    for (const b of this.list) {
      b.t += dt;
      b.vy += b.g * dt;
      const k = Math.exp(-b.drag * dt);
      b.vx *= k;
      b.vy *= k;
      b.x += b.vx * dt + (b.wave ? Math.sin(b.t * 5 + b.rot) * b.wave * dt : 0);
      b.y += b.vy * dt;
      if (!b.still) b.rot += b.vr * dt;
    }
    this.list = this.list.filter(b => b.t < b.life && b.y < (b.end || L.H + 60));
  },
  draw(g) {
    for (const b of this.list) {
      const u = b.t / b.life,
        grow = Math.min(1, b.t * 9),
        out = clamp((1 - u) * 3.2);
      g.save();
      g.translate(b.x, b.y);
      g.globalAlpha = out;
      const r = b.r * grow;
      if (b.kind === 'crumb') {
        g.rotate(b.rot);
        g.fillStyle = b.c;
        g.fill(rr(-r / 2, -r / 2, r, r * 0.8, r * 0.3));
      } else if (b.kind === 'heart') {
        g.rotate(Math.sin(b.t * 4 + b.rot) * 0.25);
        g.fillStyle = 'rgba(120,0,60,.25)';
        g.fill(heartPath(0, r * 0.18, r));
        g.fillStyle = b.c;
        g.fill(heartPath(0, 0, r));
        g.fillStyle = 'rgba(255,255,255,.7)';
        g.fill(oval(-r * 0.45, -r * 0.32, r * 0.2, r * 0.13, -0.6));
      } else if (b.kind === 'star') {
        g.rotate(b.rot);
        g.fillStyle = b.c;
        g.fill(starPath(0, 0, r, b.points || 4, 0.36));
      } else if (b.kind === 'bubble') {
        g.fillStyle = 'rgba(255,255,255,.34)';
        g.fill(oval(0, 0, r));
        g.strokeStyle = 'rgba(255,255,255,.95)';
        g.lineWidth = 1.5;
        g.stroke(oval(0, 0, r));
        g.strokeStyle = 'rgba(255,140,200,.8)';
        g.beginPath();
        g.arc(0, 0, r * 0.68, 0.3, 1.5);
        g.stroke();
        g.fillStyle = '#fff';
        g.fill(oval(-r * 0.35, -r * 0.38, r * 0.24, r * 0.16, -0.6));
      } else if (b.kind === 'water') {
        const a = Math.atan2(b.vy, b.vx);
        g.rotate(a);
        const st = clamp(Math.hypot(b.vx, b.vy) / 190, 1.2, 3.4);
        g.fillStyle = b.c;
        g.fill(oval(0, 0, r * st, r * 0.6));
        g.fillStyle = 'rgba(255,255,255,.8)';
        g.fill(oval(r * 0.3, -r * 0.1, r * 0.6, r * 0.2));
      } else if (b.kind === 'note') {
        g.rotate(Math.sin(b.t * 5 + b.rot) * 0.2);
        g.fillStyle = b.c;
        g.strokeStyle = b.c;
        g.lineWidth = r * 0.24;
        g.lineCap = 'round';
        g.fill(oval(-r * 0.3, r * 0.6, r * 0.45, r * 0.34, -0.4));
        g.beginPath();
        g.moveTo(r * 0.1, r * 0.5);
        g.lineTo(r * 0.1, -r * 0.8);
        g.quadraticCurveTo(r * 0.7, -r * 0.6, r * 0.7, -r * 0.05);
        g.stroke();
      } else if (b.kind === 'z') {
        g.rotate(Math.sin(b.t * 2 + b.rot) * 0.2);
        g.fillStyle = b.c;
        g.font = `700 ${r * 2}px DynaPuff, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('z', 0, 0);
      } else if (b.kind === 'text') {
        g.globalAlpha = clamp((1 - u) * 2.4);
        g.font = `700 ${r * 2}px DynaPuff, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = r * 0.5;
        g.strokeStyle = '#fff8ea';
        g.strokeText(b.text, 0, 0);
        g.fillStyle = b.c;
        g.fillText(b.text, 0, 0);
      } else if (b.kind === 'puff') {
        g.globalAlpha = out * 0.8;
        g.fillStyle = b.c;
        g.fill(oval(0, 0, b.r * (0.5 + u * 0.9)));
      }
      g.restore();
    }
  }
};
