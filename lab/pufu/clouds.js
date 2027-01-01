'use strict';
/* The cloud game: up from the clouds on the rug. 20 units = 1 metre, the column is 360 units wide. */

const GW = 360,
  METER = 20;
const SKY = [
  [0, '#ffe7a3', '#ffc95a'],
  [28, '#ffc49d', '#ffe09a'],
  [55, '#ff94b4', '#ffc49d'],
  [85, '#a67ff5', '#ff94b4'],
  [125, '#5638c4', '#a67ff5'],
  [175, '#1f1465', '#5638c4'],
  [240, '#0c2f6b', '#1f1465'],
  [320, '#0d7c86', '#0c2f6b'],
  [420, '#1f1465', '#0d7c86']
];
const PUFF = { cloud: ['#b9a2fc', '#fff'], drifter: ['#5fd6b4', '#fff'], torn: ['#ff9fc0', '#d8447d'], spring: ['#ffc53d', '#fff'] };

const Clouds = {
  k: 1,
  cam: 0,
  top: 0,
  plats: [],
  drops: [],
  stars: [],
  run: null,

  sx(x) {
    return L.cx + (x - GW / 2) * this.k;
  },
  sy(y) {
    return L.H - (y - this.cam) * this.k;
  },

  /* on a phone held sideways he still needs to see ahead: at least 520 units fit on the screen */
  scale() {
    return Math.min(Math.min(L.W, 470) / GW, L.H / 520);
  },
  start(best) {
    this.k = this.scale();
    this.cam = 0;
    this.top = 0;
    this.plats = [];
    this.drops = [];
    this.best = best;
    this.target = GW / 2;
    this.key = 0;
    this.shake = 0;
    this.passed = false;
    this.run = { x: GW / 2, y: 66, vx: 0, vy: 0, max: 0, honey: 0, hop: 0, alive: true, wait: 0.55, fall: 0, run: 0 };
    this.plats.push({ x: GW / 2, y: 66, w: GW * 1.6, kind: 'rug', hit: 0 });
    this.genY = 66;
    this.lastX = GW / 2;
    this.n = 0;
    const r = seeded(91);
    this.stars = Array.from({ length: 70 }, () => [r() * L.W, r() * L.H, 0.8 + r() * 2.2, r() * 6]);
    this.far = Array.from({ length: 9 }, (_, i) => ({ x: r() * L.W, y: (i / 9) * L.H * 1.3, rx: 50 + r() * 70, s: 2 + i, p: 0.22 + (i % 3) * 0.12 }));
    this.grow();
  },
  grow() {
    while (this.genY < this.cam + L.H / this.k + 260) {
      const m = this.genY / METER,
        d = clamp(m / 170);
      this.genY += lerp(82, 148, d) + rnd(-10, 10);
      this.n++;
      const w = lerp(112, 68, clamp(m / 190)) * rnd(0.92, 1.1),
        half = w / 2 + 6;
      let x = clamp(this.lastX + rnd(70, 190) * (Math.random() < 0.5 ? -1 : 1), half, GW - half);
      if (Math.abs(x - this.lastX) < 46) x = GW - x;
      this.lastX = x;
      let kind = 'cloud';
      const q = Math.random();
      if (this.n > 5 && q < 0.085) kind = 'spring';
      else if (m > 14 && q < 0.085 + clamp((m - 10) / 170, 0, 0.42)) kind = 'drifter';
      else if (m > 34 && q > 1 - clamp((m - 24) / 220, 0, 0.34)) kind = 'torn';
      this.plats.push({
        x,
        y: this.genY,
        w,
        kind,
        hit: 0,
        v: rnd(34, 62 + d * 60) * (Math.random() < 0.5 ? -1 : 1),
        seed: 1 + (this.n % 4),
        gone: 0
      });
      if (this.n > 1 && Math.random() < 0.46) this.drops.push({ x: x + rnd(-10, 10), y: this.genY + rnd(48, 62), big: this.n % 13 === 0, t: rnd(6) });
    }
  },
  puff(kind, w, seed) {
    const size = Math.round(w / 12) * 12,
      key = `p${kind}${size}${seed}${this.tint}`;
    if (!SPRITE[key]) {
      const h = 50,
        s = sheet(size + 24, h + 20, DPR * this.k),
        [c0, st] = PUFF[kind],
        c = kind === 'cloud' ? ['#b9a2fc', '#fff4e2', '#ffdc7c'][this.tint] : c0,
        line = kind === 'cloud' && this.tint ? '#b48cf0' : st;
      s.g.translate(size / 2 + 12, h / 2 + 10);
      const fl = seed % 2 ? 1 : -1,
        ry = clamp(size * 0.2, 15, 20),
        p = puffPath(0, 0, size / 2, ry, 0, fl);
      felt(s.g, p, c, { shadow: 6, edge: 3 });
      if (kind === 'spring') {
        s.g.strokeStyle = '#fff';
        s.g.lineWidth = 3;
        s.g.lineCap = 'round';
        s.g.beginPath();
        for (let i = 0; i <= 26; i++) {
          const a = i * 0.45,
            r = 1 + i * 0.36;
          s.g.lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r);
        }
        s.g.stroke();
      } else if (kind === 'torn') {
        const z = new Path2D();
        z.moveTo(-size * 0.07, -18);
        z.lineTo(size * 0.03, -7);
        z.lineTo(-size * 0.05, 3);
        z.lineTo(size * 0.03, 15);
        s.g.strokeStyle = '#a42a60';
        s.g.lineWidth = 2;
        s.g.stroke(z);
        for (const y of [-11, -2, 8]) {
          s.g.strokeStyle = '#fff';
          s.g.lineWidth = 2.2;
          s.g.lineCap = 'round';
          s.g.beginPath();
          s.g.moveTo(-8, y - 2);
          s.g.lineTo(7, y + 2);
          s.g.stroke();
        }
      } else stitch(s.g, puffPath(0, 0.5, size / 2, ry, 5.4, fl), line, { w: 1.9, dash: [4.5, 4.5] });
      SPRITE[key] = s.c;
    }
    return SPRITE[key];
  },

  point(px) {
    this.target = clamp((px - L.cx) / this.k + GW / 2, 8, GW - 8);
  },

  step(dt, pufu, on) {
    const r = this.run;
    if (!r) return;
    for (const p of this.plats) {
      p.hit = Math.max(0, p.hit - dt * 3.4);
      if (p.kind === 'drifter') {
        p.x += p.v * dt;
        if (p.x < p.w / 2 + 4 || p.x > GW - p.w / 2 - 4) {
          p.v *= -1;
          p.x = clamp(p.x, p.w / 2 + 4, GW - p.w / 2 - 4);
        }
      }
      if (p.gone) {
        p.gone += dt;
        p.y -= dt * 260 * p.gone;
      }
    }
    for (const d of this.drops) d.t += dt;
    if (r.wait > 0) {
      r.wait -= dt;
      if (r.wait <= 0) this.bounce(pufu, this.plats[0], on);
      this.place(pufu);
      return;
    }
    if (!r.alive) {
      r.fall += dt;
      r.vy -= 1750 * dt;
      r.y += r.vy * dt;
      this.place(pufu);
      if (r.fall > 0.95 && !r.done) {
        r.done = true;
        on.end(r);
      }
      return;
    }
    r.run += dt;
    if (this.key) this.target = clamp(r.x + this.key * 90, 8, GW - 8);
    const want = clamp((this.target - r.x) * 11, -760, 760);
    r.vx = near(r.vx, want, 16, dt);
    r.x = clamp(r.x + r.vx * dt, 8, GW - 8);
    const before = r.y;
    r.vy -= 1750 * dt;
    r.y += r.vy * dt;
    if (r.vy < 0)
      for (const p of this.plats) {
        if (p.gone || before < p.y || r.y > p.y || Math.abs(r.x - p.x) > p.w / 2 + 15) continue;
        r.y = p.y;
        this.bounce(pufu, p, on);
        break;
      }
    for (const d of this.drops) {
      if (d.got) continue;
      const dx = d.x - r.x,
        dy = d.y - (r.y + 42);
      if (dx * dx + dy * dy < (d.big ? 54 : 44) ** 2) {
        d.got = true;
        r.honey += d.big ? 5 : 1;
        on.honey(this.sx(d.x), this.sy(d.y), d.big ? 5 : 1, r.honey);
      }
    }
    r.max = Math.max(r.max, (r.y - 66) / METER);
    if (this.best > 4 && !this.passed && r.max > this.best) {
      this.passed = true;
      on.record(this.sx(r.x), this.sy(r.y));
    }
    const go = r.y - (L.H / this.k) * 0.46;
    if (go > this.cam) {
      const d = (go - this.cam) * Math.min(1, dt * 9);
      this.cam += d;
      for (const b of Bits.list) b.y += d * this.k;
    }
    this.plats = this.plats.filter(p => p.y > this.cam - 60);
    this.drops = this.drops.filter(d => !d.got && d.y > this.cam - 40);
    this.grow();
    pufu.look.x = clamp(r.vx / 340, -1, 1);
    pufu.look.y = r.vy > 0 ? -0.7 : 0.6;
    pufu.leanTo = clamp(r.vx / 1500, -0.34, 0.34);
    const up = r.vy > 120;
    pufu.arms(up ? 2.3 + Math.sin(pufu.time * 22) * 0.1 : 1.5 + Math.sin(pufu.time * 30) * 0.45);
    pufu.sqTo = clamp(Math.abs(r.vy) / 5200, 0, 0.14);
    pufu.open.to = r.vy < -620 ? 0.6 : 0;
    pufu.mood = 1;
    this.place(pufu);
    if (r.y < this.cam - 34) {
      r.alive = false;
      r.vy = 420;
      pufu.eye = 'open';
      pufu.open.to = 1;
      pufu.brow = 1;
      on.fall();
    }
  },
  bounce(pufu, p, on) {
    const r = this.run,
      spring = p.kind === 'spring';
    r.vy = spring ? 1290 : p.kind === 'rug' ? 860 : 835;
    p.hit = 1;
    if (p.y > this.top + 1) {
      this.top = p.y;
      r.hop++;
    } else if (p.kind !== 'rug') r.hop = Math.max(0, r.hop - 1);
    pufu.sq.x = -0.3;
    pufu.sq.kick(4.4);
    pufu.ear.forEach(e => e.kick(-7));
    Bits.burst('puff', this.sx(r.x), this.sy(p.y), spring ? 9 : 5, {
      speed: 90 * this.k,
      r: 7 * this.k,
      life: 0.45,
      drag: 3,
      c: '#fff',
      angle: -Math.PI / 2,
      spread: 1.5
    });
    if (p.kind === 'torn') {
      p.gone = 0.01;
      on.rip();
    }
    on.bounce(r.hop, spring);
  },
  place(pufu) {
    const r = this.run;
    pufu.x = this.sx(r.x);
    pufu.y = this.sy(r.y);
    pufu.z = 0;
    pufu.s = this.k * 0.3;
  },

  draw(g, t, pufu) {
    const m = (this.cam + (L.H / this.k) * 0.4) / METER;
    let i = 0;
    while (i < SKY.length - 2 && m > SKY[i + 1][0]) i++;
    const a = SKY[i],
      b = SKY[i + 1],
      u = clamp((m - a[0]) / (b[0] - a[0]));
    this.tint = m < 62 ? 0 : m < 150 ? 1 : 2;
    g.fillStyle = vgrad(g, 0, L.H, [mix(a[1], b[1], u), mix(a[2], b[2], u)]);
    g.fillRect(0, 0, L.W, L.H);
    const night = clamp((m - 78) / 50);
    if (night > 0)
      for (const [x, y, r, p] of this.stars) {
        g.globalAlpha = night * (0.45 + 0.55 * Math.sin(t * 2 + p));
        g.fillStyle = '#fff3c4';
        g.fill(starPath(x, (y + this.cam * 0.05) % L.H, r * 1.5, 4, 0.36));
      }
    g.globalAlpha = 1;
    /* the sun and the moon, far away */
    const orb = (at, r, c, c2) => {
      const y = L.H * 0.5 - (at - m) * 9 * this.k;
      if (y > -r * 2 && y < L.H + r * 2) {
        const x = L.W * 0.74;
        g.fillStyle = alpha(c, 0.22);
        g.fill(oval(x, y, r * 1.5));
        g.fillStyle = c;
        g.fill(oval(x, y, r));
        stitch(g, oval(x, y, r - 6), c2, { w: 2, dash: [6, 6] });
      }
    };
    orb(24, 52, '#fff6cf', '#ffc24a');
    orb(138, 60, '#fff0bd', '#e9c879');
    for (const f of this.far) {
      const h = L.H * 1.3,
        y = ((f.y + this.cam * f.p * this.k * 0.5) % h) - 60;
      g.fillStyle = alpha('#ffffff', 0.13 + f.p * 0.2);
      g.fill(puffPath(f.x, y, f.rx, f.rx * 0.36, 0, f.s % 2 ? 1 : -1));
    }
    if (this.best > 4) {
      const y = this.sy(this.best * METER + 66);
      if (y > -20 && y < L.H) {
        g.save();
        g.strokeStyle = '#f0447d';
        g.lineWidth = 3;
        g.lineCap = 'round';
        g.setLineDash([9, 9]);
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(L.W, y);
        g.stroke();
        g.font = '600 15px DynaPuff, sans-serif';
        g.textAlign = 'left';
        const s = `Rekor ${Math.round(this.best)} m`,
          w = g.measureText(s).width;
        g.setLineDash([]);
        g.fillStyle = '#f0447d';
        g.fill(rr(10, y - 29, w + 20, 23, 11));
        g.fillStyle = '#fff';
        g.fillText(s, 20, y - 12.5);
        g.restore();
      }
    }
    for (const p of this.plats) {
      const x = this.sx(p.x),
        y = this.sy(p.y);
      if (y < -60 || y > L.H + 60) continue;
      if (p.kind === 'rug') {
        g.save();
        g.translate(L.cx, y);
        const s = this.k;
        g.scale(s, s);
        const hw = L.W / 2 / s + 4,
          rug = rr(-hw, -4, hw * 2, 140, 10);
        felt(g, rug, '#ffd976', { shadow: 10, kind: 'rug', fuzz: 0.9 });
        for (const [cx, cy, rx, q] of [
          [-120, 28, 60, 3],
          [40, 40, 70, 5],
          [150, 20, 46, 8]
        ]) {
          g.fillStyle = '#c3b0fb';
          g.fill(cloudPath(cx, cy, rx, 15, q, 8));
        }
        stitch(g, rr(-hw, 3, hw * 2, 0.1, 0), '#fff', { w: 2.2, dash: [7, 7] });
        g.restore();
        continue;
      }
      const im = this.puff(p.kind, p.w, p.seed),
        w = im.width / (DPR * this.k),
        h = im.height / (DPR * this.k),
        q = Math.sin(p.hit * Math.PI) * 0.34;
      g.save();
      g.translate(x, y + 11 * this.k + p.hit * 8 * this.k);
      g.scale(this.k * (1 + q * 0.4), this.k * (1 - q));
      if (p.gone) {
        g.globalAlpha = clamp(1 - p.gone * 1.5);
        g.rotate(p.gone * 0.6);
      }
      g.drawImage(im, -w / 2, -h / 2, w, h);
      g.restore();
    }
    for (const d of this.drops) {
      const y = this.sy(d.y) + Math.sin(d.t * 3.2) * 4;
      if (y > -40 && y < L.H + 40) {
        const k = this.k * (d.big ? 0.78 : 0.56);
        g.fillStyle = 'rgba(255,240,160,.35)';
        g.fill(oval(this.sx(d.x), y + 2, 27 * k * 1.25));
        drawThing(g, d.big ? 'honey' : 'drop', this.sx(d.x), y, k, Math.sin(d.t * 2) * 0.12);
      }
    }
    pufu.draw(g);
  }
};
