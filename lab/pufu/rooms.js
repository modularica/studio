'use strict';
/* The rooms. Backgrounds are painted once and kept; only moving parts are drawn every frame.
   Same unit as Pufu; (0,0) is the middle of the line where the wall meets the floor. */

const L = { W: 390, H: 750, top: 60, dock: 112, floor: 580, hor: 520, cx: 195, u: 1 };
const C = {
  lilac: '#b9a4fb',
  lilacDeep: '#8f76ea',
  butter: '#ffd976',
  butterPale: '#ffe9ad',
  coral: '#ff7a5c',
  rasp: '#f0447d',
  pink: '#ff8fb6',
  aqua: '#2cc3d2',
  aquaPale: '#a9ecf0',
  mint: '#63d6ac',
  mustard: '#ffb42e',
  cream: '#fff5e1',
  ink: '#3b1a2b',
  indigo: '#2c2072',
  night: '#1b1450',
  leaf: '#3fae6a'
};
const PATCH = ['#ff7f66', '#ffd25e', '#49c8d6', '#ff8db7', '#79dbad', '#a48df7'];

function layout(W, H, top, dock) {
  const free = H - top - dock;
  L.W = W;
  L.H = H;
  L.top = top;
  L.dock = dock;
  L.cx = W / 2;
  L.u = Math.max(0.42, Math.min((free * 0.545) / 300, (W * 0.6) / 232, 1.5));
  L.floor = H - dock - Math.max(20, free * 0.085);
  L.hor = L.floor - 66 * L.u;
}
function inUnits(g, fn) {
  g.save();
  g.translate(L.cx, L.hor);
  g.scale(L.u, L.u);
  fn(L.W / 2 / L.u, -L.hor / L.u, (L.H - L.hor) / L.u);
  g.restore();
}
function vgrad(g, y0, y1, stops) {
  const f = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c));
  return f;
}
function dayPart(h = new Date().getHours()) {
  return h >= 20 || h < 6 ? 'night' : h < 9 ? 'morning' : h < 17 ? 'day' : 'evening';
}

/* ---------- shared furniture ---------- */
function paintWindow(g, x, y, w, h, part, curtain) {
  const arch = (i = 0) => {
    const p = new Path2D(),
      l = x - w / 2 + i,
      r = x + w / 2 - i,
      t = y - h / 2 + i,
      b = y + h / 2 - i,
      q = w / 2 - i;
    p.moveTo(l, b);
    p.lineTo(l, t + q);
    p.arc(x, t + q, q, Math.PI, 0);
    p.lineTo(r, b);
    p.closePath();
    return p;
  };
  felt(g, arch(-9), C.cream, { stitch: '#e9b98a', seam: arch(-4.6), w: 1.8, dash: [5, 5], shadow: 9 });
  const sky = { day: ['#4fb9f7', '#b8ecff'], morning: ['#ff9d8a', '#ffe3a8'], evening: ['#6a4fd0', '#ff8f7d'], night: ['#171250', '#4536a5'] }[part];
  const glass = arch(3);
  g.save();
  g.fillStyle = vgrad(g, y - h / 2, y + h / 2, sky);
  g.fill(glass);
  g.clip(glass);
  const r = seeded(21);
  if (part === 'night' || part === 'evening') {
    g.fillStyle = '#fff';
    for (let i = 0; i < 24; i++) {
      g.globalAlpha = (part === 'night' ? 0.9 : 0.5) * (0.3 + r() * 0.7);
      g.fill(starPath(x + (r() - 0.5) * w, y - h / 2 + r() * h * 0.75, 0.8 + r() * 2, 4, 0.4));
    }
    g.globalAlpha = 1;
    const mx = x + w * 0.16,
      my = y - h * 0.2;
    g.fillStyle = 'rgba(255,240,190,.25)';
    g.fill(oval(mx, my, 21));
    g.fillStyle = '#fff0bd';
    g.fill(oval(mx, my, 14));
    g.fillStyle = '#efd68f';
    g.fill(oval(mx - 4, my - 3, 3));
    g.fill(oval(mx + 5, my + 4, 2.2));
  } else {
    const sx = x + w * 0.2,
      sy = y - h * 0.18;
    g.fillStyle = 'rgba(255,244,190,.5)';
    g.fill(oval(sx, sy, 22));
    g.fillStyle = '#ffe27a';
    g.fill(oval(sx, sy, 14));
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.fill(cloudPath(x - w * 0.2, y + 2, 22, 9, 4, 7));
    g.fill(cloudPath(x + w * 0.3, y + 20, 18, 8, 8, 7));
  }
  const hill = part === 'night' ? ['#3b2f93', '#2a2172'] : part === 'evening' ? ['#9c56b8', '#6d3f9f'] : ['#8fdf9a', '#4fbf83'];
  g.fillStyle = hill[0];
  g.fill(oval(x - w * 0.3, y + h * 0.56, w * 0.55, h * 0.24));
  g.fillStyle = hill[1];
  g.fill(oval(x + w * 0.35, y + h * 0.6, w * 0.6, h * 0.24));
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.fill(
    poly([
      [x - w * 0.42, y + h / 2],
      [x - w * 0.1, y - h / 2],
      [x + w * 0.06, y - h / 2],
      [x - w * 0.24, y + h / 2]
    ])
  );
  g.restore();
  felt(g, rr(x - 2.6, y - h / 2, 5.2, h, 2), C.cream, { shadow: 0, edge: 1.4 });
  felt(g, rr(x - w / 2, y + 4, w, 5.2, 2), C.cream, { shadow: 0, edge: 1.4 });
  if (curtain) {
    for (const d of [-1, 1]) {
      const p = new Path2D(),
        e = x + d * (w / 2 + 15),
        m = x + d * (w / 2 - 13);
      p.moveTo(e, y - h / 2 - 10);
      p.lineTo(x + d * 6, y - h / 2 - 10);
      p.bezierCurveTo(x + d * (w / 2 - 12), y - h * 0.24, m + d * 2, y, m + d * 7, y + 16);
      p.bezierCurveTo(m, y + 28, m - d * 3, y + h * 0.36, m - d * 2, y + h / 2 + 12);
      p.lineTo(e + d * 3, y + h / 2 + 12);
      p.closePath();
      felt(g, p, curtain, { shadow: 6 });
      g.save();
      g.clip(p);
      g.strokeStyle = 'rgba(90,10,50,.16)';
      g.lineWidth = 3;
      for (const k of [5, 13, 21]) {
        g.beginPath();
        g.moveTo(e - d * k * 1.5, y - h / 2 - 10);
        g.quadraticCurveTo(e - d * k * 0.9, y, e - d * k * 0.5, y + h / 2 + 12);
        g.stroke();
      }
      g.restore();
      felt(g, rr(Math.min(e, m + d * 4) - 1, y + 12, Math.abs(e - m) - 2, 7, 3), C.butter, { shadow: 2, edge: 1.4 });
    }
    felt(g, rr(x - w / 2 - 24, y - h / 2 - 17, w + 48, 11, 5.5), C.butter, {
      stitch: '#fff',
      w: 1.6,
      dash: [4, 4],
      seam: rr(x - w / 2 - 20, y - h / 2 - 11.5, w + 40, 0.1, 0)
    });
  }
}
function paintGarland(g, hw, y, sag, n, colors) {
  const at = t => [lerp(-hw - 10, hw + 10, t), y + Math.sin(t * Math.PI) * sag];
  g.strokeStyle = '#fff3da';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= 30; i++) {
    const p = at(i / 30);
    i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
  }
  g.stroke();
  for (let i = 0; i < n; i++) {
    const a = at((i + 0.14) / n),
      b = at((i + 0.86) / n),
      c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.98];
    const s = k => [a, b, c].map(p => [lerp(p[0], (a[0] + b[0] + c[0]) / 3, k), lerp(p[1], (a[1] + b[1] + c[1]) / 3, k)]);
    felt(g, poly([a, b, c]), colors[i % colors.length], {
      shadow: 4,
      edge: 1.8,
      stitch: 'rgba(255,255,255,.9)',
      seam: poly(s(0.24)),
      w: 1.5,
      dash: [3.4, 3.4]
    });
  }
}
function paintPlant(g, x, y, s, pot, seed = 3) {
  const r = seeded(seed * 77);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const leaf = (a, l, c) => {
    g.save();
    g.rotate(a);
    const p = new Path2D();
    p.moveTo(0, 0);
    p.bezierCurveTo(-15, -l * 0.35, -11, -l * 0.85, 0, -l);
    p.bezierCurveTo(11, -l * 0.85, 15, -l * 0.35, 0, 0);
    felt(g, p, c, { shadow: 4, edge: 1.8 });
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 1.6;
    g.setLineDash([4, 4]);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -8);
    g.lineTo(0, -l + 9);
    g.stroke();
    g.restore();
  };
  [-0.95, 0.9, -0.5, 0.48, 0].forEach((a, i) =>
    leaf(a + (r() - 0.5) * 0.14, [56, 58, 74, 72, 88][i], ['#2f9c64', '#37ab6b', '#48bd78', '#3fb072', '#5bcd86'][i])
  );
  const p = poly([
    [-23, -6],
    [23, -6],
    [17, 34],
    [-17, 34]
  ]);
  felt(g, p, pot, { shadow: 6 });
  felt(g, rr(-27, -12, 54, 13, 6), mix(pot, '#ffffff', 0.18), { shadow: 3, stitch: '#fff', seam: rr(-22, -5.6, 44, 0.1, 0), w: 1.6, dash: [4, 4] });
  g.restore();
}
function paintBlock(g, x, y, s, color, ch, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  felt(g, rr(-s / 2, -s, s, s, 4), color, {
    shadow: 4,
    edge: 1.8,
    stitch: 'rgba(255,255,255,.85)',
    seam: rr(-s / 2 + 2.6, -s + 2.6, s - 5.2, s - 5.2, 2.6),
    w: 1.2,
    dash: [2.6, 2.6]
  });
  g.fillStyle = '#fff';
  g.font = `700 ${s * 0.62}px DynaPuff, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, 0, -s * 0.47);
  g.restore();
}
function paintBall(g, x, y, r) {
  const b = oval(x, y, r);
  felt(g, b, '#ff6f91', { shadow: 6 });
  g.save();
  g.clip(b);
  [
    ['#ffd25e', -0.5],
    ['#49c8d6', 0.55]
  ].forEach(([c, k]) => {
    const p = oval(x + r * k * 1.7, y - r * 0.1, r * 0.62, r * 1.3, k * 0.5);
    felt(g, p, c, { shadow: 0, edge: 1.5, stitch: '#fff', w: 1.4, dash: [3, 3] });
  });
  const f = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.1);
  f.addColorStop(0, 'rgba(255,255,255,.45)');
  f.addColorStop(0.5, 'rgba(255,255,255,0)');
  f.addColorStop(1, 'rgba(70,0,60,.3)');
  g.fillStyle = f;
  g.fill(b);
  g.restore();
  felt(g, oval(x, y - r * 0.12, r * 0.2), C.cream, { shadow: 0, edge: 1 });
}
function paintLamp(g, x, y, on) {
  felt(g, rr(x - 22, y - 3, 44, 9, 4.5), '#c65a86', { shadow: 4, edge: 1.4 });
  felt(g, rr(x - 3.5, y - 40, 7, 40, 3), '#ffcf6b', { shadow: 0, edge: 1.4 });
  const p = new Path2D();
  p.moveTo(x - 17, y - 84);
  p.lineTo(x + 17, y - 84);
  p.quadraticCurveTo(x + 27, y - 60, x + 31, y - 40);
  for (let i = 0; i < 5; i++) {
    const a = x + 31 - i * 12.4;
    p.quadraticCurveTo(a - 6.2, y - 31, a - 12.4, y - 40);
  }
  p.quadraticCurveTo(x - 27, y - 60, x - 17, y - 84);
  p.closePath();
  felt(g, p, on ? '#ffd65c' : '#8a76d8', {
    shadow: on ? 10 : 4,
    shadowColor: on ? 'rgba(255,200,90,.9)' : undefined,
    stitch: on ? '#fff' : '#b9abf2',
    seam: rr(x - 18, y - 76, 36, 0.1, 0),
    w: 1.6,
    dash: [4, 4]
  });
}

const lampX = hw => Math.min(hw - 37, 186);

/* ---------- backgrounds ---------- */
const PAINT = {
  home(g) {
    inUnits(g, (hw, top, bot) => {
      const part = dayPart();
      g.fillStyle = vgrad(g, top, 0, ['#8c72ee', '#b29cfb', '#cbbaff']);
      g.fillRect(-hw, top, hw * 2, -top);
      g.globalAlpha = 0.5;
      g.fillStyle = fuzz(g, 'felt', 1 / L.u);
      g.fillRect(-hw, top, hw * 2, -top);
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.34)';
      g.lineWidth = 1.8;
      g.lineCap = 'round';
      g.beginPath();
      for (let j = 0, y = -18; y > top; y -= 34, j++)
        for (let x = -Math.ceil(hw / 44) * 44 + (j % 2) * 22; x < hw + 20; x += 44) {
          g.moveTo(x - 3.4, y - 3.4);
          g.lineTo(x + 3.4, y + 3.4);
          g.moveTo(x + 3.4, y - 3.4);
          g.lineTo(x - 3.4, y + 3.4);
        }
      g.stroke();
      const gy = top + (L.top + 2) / L.u;
      paintGarland(g, Math.min(hw, 330), gy, 16, Math.max(7, Math.round(Math.min(hw, 330) / 24)), [
        '#ff7a5c',
        '#ffd25e',
        '#49c8d6',
        '#ff8db7',
        '#79dbad'
      ]);
      const wx = -Math.min(hw - 54, 178),
        wy = Math.max(-196, gy + 92);
      paintWindow(g, wx, wy, 76, 104, part, '#ff6a7f');
      /* shelf */
      const sx = Math.min(hw - 54, 172),
        sy = Math.max(-168, gy + 118);
      felt(g, heartPath(sx + 3, sy - 54, 15), C.rasp, { shadow: 5, stitch: '#ffd6e4', seam: heartPath(sx + 3, sy - 54, 10.8), w: 1.5, dash: [3, 3] });
      felt(g, rr(sx - 48, sy, 100, 10, 5), '#ffb85c', { shadow: 7, stitch: '#fff', seam: rr(sx - 43, sy + 5, 90, 0.1, 0), w: 1.5, dash: [4, 4] });
      'PUFU'
        .split('')
        .forEach((c, i) =>
          paintBlock(g, sx - 32 + i * 22.5, sy, 21, ['#ff7a5c', '#3dbccb', '#f0569a', '#7a63e6'][i], c, [0.02, -0.05, 0.04, -0.03][i])
        );
      if (hw > 250) {
        paintPlant(g, -hw + 70, -10, 1.35, '#ff7a5c', 5);
        paintWindow(g, Math.min(hw - 90, 300), wy, 76, 104, part, '#ff6a7f');
      }
      /* skirting board and rug */
      felt(g, rr(-hw - 10, -13, hw * 2 + 20, 16, 2), C.cream, {
        shadow: 0,
        stitch: '#e7bd8e',
        seam: rr(-hw - 10, -5.5, hw * 2 + 20, 0.1, 0),
        w: 1.6,
        dash: [6, 6]
      });
      paintRug(g, hw, bot);
      paintPlant(g, hw > 250 ? 210 : hw - 20, 8, 0.78, '#49c8d6', 3);
    });
  },
  kitchen(g) {
    inUnits(g, (hw, top, bot) => {
      g.fillStyle = vgrad(g, top, 0, ['#ff7f63', '#ff9d78', '#ffbd94']);
      g.fillRect(-hw, top, hw * 2, -top);
      g.globalAlpha = 0.5;
      g.fillStyle = fuzz(g, 'felt', 1 / L.u);
      g.fillRect(-hw, top, hw * 2, -top);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,.28)';
      for (let j = 0, y = -96; y > top; y -= 30, j++)
        for (let x = -Math.ceil(hw / 52) * 52 + (j % 2) * 26; x < hw + 20; x += 52) g.fill(oval(x, y, 2.6));
      /* band of tiles */
      const r = seeded(5);
      for (let j = 0; j < 3; j++)
        for (let x = -Math.ceil(hw / 26) * 26; x < hw; x += 26)
          felt(g, rr(x + 1, -78 + j * 26, 24, 24, 4), (((x / 26 + j) % 2) + 2) % 2 ? '#fff1dc' : pick2(r, ['#5fd3bd', '#6edbc6']), {
            shadow: 0,
            edge: 1.6,
            fuzz: 0.4
          });
      felt(g, rr(-hw - 10, -87, hw * 2 + 20, 9, 2), '#ffcf5f', { shadow: 3, edge: 1.4 });
      felt(g, rr(-hw - 10, 0, hw * 2 + 20, bot + 10, 2), '#e8607a', { shadow: 0 });
      /* jars */
      const aw = top + (L.top + 6) / L.u;
      paintAwning(g, hw, top, aw);
      const sx = -Math.min(hw - 54, 176),
        sy = Math.max(-142, aw + 128);
      felt(g, rr(sx - 52, sy, 100, 10, 5), '#c94a68', { shadow: 7, stitch: '#ffc2cf', seam: rr(sx - 46, sy + 5, 88, 0.1, 0), w: 1.5, dash: [4, 4] });
      [
        ['#49c8d6', 26, 34],
        ['#ffd25e', 24, 27],
        ['#a48df7', 26, 38]
      ].forEach(([c, w, h], i) => {
        const x = sx - 31 + i * 31;
        felt(g, rr(x - w / 2, sy - h, w, h, 6), c, { shadow: 5 });
        felt(g, rr(x - w / 2 - 1.5, sy - h - 6, w + 3, 9, 4), C.cream, { shadow: 2, edge: 1.3 });
        felt(g, i === 1 ? heartPath(x, sy - h / 2, 6) : i ? starPath(x, sy - h / 2, 8) : oval(x, sy - h / 2, 6.5), '#fff', { shadow: 0, edge: 1 });
      });
      const ry = Math.max(sy - 100, aw + 34);
      if (sy - ry > 84) {
        felt(g, rr(sx - 50, ry, 96, 6, 3), '#ffe3b0', { shadow: 4, edge: 1.3 });
        [
          ['#3fb8a2', 0],
          ['#ffb42e', 1],
          ['#7a63e6', 2]
        ].forEach(([c, i]) => {
          const x = sx - 30 + i * 29;
          g.strokeStyle = '#ffe3b0';
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(x, ry + 4);
          g.lineTo(x, ry + 15);
          g.stroke();
          felt(g, rr(x - 2.4, ry + 13, 4.8, 18, 2.4), c, { shadow: 3, edge: 1 });
          felt(g, i === 1 ? rr(x - 8, ry + 28, 16, 17, 5) : oval(x, ry + 36, 9), c, { shadow: 3, edge: 1.3 });
        });
      }
      /* a hanging lamp, on tall screens only */
      const gap = -300 + 66 - aw;
      if (gap > 120) {
        const ly = aw + Math.min(gap * 0.5, 96);
        g.fillStyle = vgrad(g, ly, ly + 150, ['rgba(255,240,170,.5)', 'rgba(255,240,170,0)']);
        g.fill(
          poly([
            [-34, ly],
            [34, ly],
            [110, ly + 150],
            [-110, ly + 150]
          ])
        );
        g.strokeStyle = '#8e2f4a';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(0, aw - 4);
        g.lineTo(0, ly - 42);
        g.stroke();
        felt(g, oval(0, ly + 1, 12, 10), '#fff6c9', { shadow: 10, shadowColor: 'rgba(255,220,120,.9)' });
        const p = new Path2D();
        p.moveTo(-7, ly - 46);
        p.lineTo(7, ly - 46);
        p.bezierCurveTo(16, ly - 34, 38, ly - 26, 42, ly);
        for (let i = 0; i < 6; i++) {
          const a = 42 - i * 14;
          p.quadraticCurveTo(a - 7, ly + 9, a - 14, ly);
        }
        p.bezierCurveTo(-38, ly - 26, -16, ly - 34, -7, ly - 46);
        p.closePath();
        felt(g, p, '#3dbfae', { shadow: 8, edge: 2.6, stitch: '#d4fff6', seam: rr(-31, ly - 9, 62, 0.1, 0), w: 1.8, dash: [4.4, 4.4] });
      }
      const [kx, ky] = clockPos(hw, top);
      felt(g, oval(kx, ky, 38), '#49c8d6', { shadow: 9, stitch: '#d9f8fa', seam: oval(kx, ky, 33.6), w: 1.8, dash: [5, 5] });
      felt(g, oval(kx, ky, 29), '#fff7e8', { shadow: 3, edge: 1.6 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        g.fillStyle = i % 3 ? '#e8a98c' : C.rasp;
        g.fill(oval(kx + Math.sin(a) * 24, ky - Math.cos(a) * 24, i % 3 ? 1.5 : 2.5));
      }
      if (hw > 300) {
        paintPlant(g, hw - 70, -86, 0.95, '#7a63e6', 4);
        paintWindow(g, 290, -182, 84, 104, dayPart(), '#ffd25e');
      }
    });
  },
  bath(g) {
    inUnits(g, (hw, top, bot) => {
      g.fillStyle = vgrad(g, top, 0, ['#12a5bd', '#2fc6d3', '#7be0e4']);
      g.fillRect(-hw, top, hw * 2, -top);
      const r = seeded(13),
        t = 42;
      for (let j = 0, y = -t; y > top - t; y -= t, j++)
        for (let x = -Math.ceil(hw / t) * t - t / 2; x < hw; x += t) {
          g.globalAlpha = 0.16 + r() * 0.34;
          g.fillStyle = r() > 0.5 ? '#ffffff' : '#0b86a4';
          g.fill(rr(x + 1.6, y + 1.6, t - 3.2, t - 3.2, 6));
          g.globalAlpha = 1;
          const k = r();
          if (k < 0.16) felt(g, starPath(x + t / 2, y + t / 2, 10), '#ffe27a', { shadow: 2, edge: 1.2 });
          else if (k < 0.28) {
            felt(g, oval(x + t / 2 - 2, y + t / 2, 10, 6.5), '#ff8db7', { shadow: 2, edge: 1.2 });
            felt(
              g,
              poly([
                [x + t / 2 + 6, y + t / 2],
                [x + t / 2 + 14, y + t / 2 - 6],
                [x + t / 2 + 14, y + t / 2 + 6]
              ]),
              '#ff8db7',
              { shadow: 2, edge: 1 }
            );
            g.fillStyle = C.ink;
            g.fill(oval(x + t / 2 - 7, y + t / 2 - 1.5, 1.4));
          }
        }
      g.strokeStyle = 'rgba(255,255,255,.5)';
      g.lineWidth = 1.7;
      g.lineCap = 'round';
      g.setLineDash([6, 6]);
      g.beginPath();
      for (let y = -t; y > top; y -= t) {
        g.moveTo(-hw, y);
        g.lineTo(hw, y);
      }
      for (let x = -Math.ceil(hw / t) * t - t / 2; x < hw; x += t) {
        g.moveTo(x, top);
        g.lineTo(x, 0);
      }
      g.stroke();
      g.setLineDash([]);
      /* round window */
      const wx = -Math.min(hw - 50, 170),
        wy = Math.max(-224, top + (L.top + 52) / L.u),
        part = dayPart();
      const sky = { day: ['#ffe9a6', '#fff7dc'], morning: ['#ffb59a', '#ffe3a8'], evening: ['#7a5fe0', '#ff9d8d'], night: ['#1c1560', '#4a3ab0'] }[
        part
      ];
      felt(g, oval(wx, wy, 40), C.cream, { shadow: 9, stitch: '#f0b489', seam: oval(wx, wy, 35.5), w: 1.8, dash: [5, 5] });
      const gl = oval(wx, wy, 30);
      g.save();
      g.fillStyle = vgrad(g, wy - 30, wy + 30, sky);
      g.fill(gl);
      g.clip(gl);
      g.fillStyle = '#fff';
      g.globalAlpha = 0.85;
      g.fill(cloudPath(wx - 8, wy + 8, 20, 8, 4, 7));
      g.globalAlpha = 1;
      if (part === 'night') {
        g.fillStyle = '#fff0bd';
        g.fill(oval(wx + 9, wy - 10, 8));
      }
      g.restore();
      felt(g, rr(wx - 2, wy - 30, 4, 60, 2), C.cream, { shadow: 0, edge: 1 });
      felt(g, rr(wx - 30, wy - 2, 60, 4, 2), C.cream, { shadow: 0, edge: 1 });
      /* shampoo shelf */
      const sx = Math.min(hw - 50, 168),
        sy = wy + 36;
      felt(g, rr(sx - 46, sy, 92, 9, 4.5), C.cream, { shadow: 7, stitch: '#f0b489', seam: rr(sx - 41, sy + 4.5, 82, 0.1, 0), w: 1.5, dash: [4, 4] });
      felt(g, rr(sx - 37, sy - 40, 24, 40, 8), '#ff6f9f', { shadow: 5 });
      felt(g, rr(sx - 30, sy - 50, 10, 12, 3), '#fff', { shadow: 2, edge: 1 });
      felt(g, heartPath(sx - 25, sy - 20, 6.5), '#fff', { shadow: 0, edge: 1 });
      felt(g, rr(sx - 8, sy - 30, 20, 30, 7), '#ffd25e', { shadow: 5 });
      felt(g, rr(sx - 5, sy - 37, 14, 9, 3), '#ff7a5c', { shadow: 2, edge: 1 });
      felt(g, oval(sx + 29, sy - 9, 13, 9), '#b7a4ff', { shadow: 5 });
      felt(g, oval(sx + 27, sy - 20, 9, 7), '#d6caff', { shadow: 3 });
      /* towel */
      const tx = wx,
        ty = wy + 62;
      if (-ty > 50) {
        const p = rr(tx - 27, ty, 54, 66, 5);
        felt(g, rr(tx - 36, ty - 5, 72, 6, 3), '#ffd25e', { shadow: 4, edge: 1.2 });
        felt(g, p, '#f0447d', { shadow: 6 });
        g.save();
        g.clip(p);
        g.fillStyle = '#ffb6cf';
        g.fillRect(tx - 30, ty + 42, 60, 5);
        g.fillRect(tx - 30, ty + 51, 60, 3);
        g.restore();
        stitch(g, rr(tx - 23, ty + 5, 46, 57, 3), '#ffc7da', { w: 1.5, dash: [4, 4] });
      }
      if (hw > 250) paintPlant(g, hw - 80, 20, 1.25, '#ff8db7', 6);
      /* floor */
      g.fillStyle = vgrad(g, 0, bot, ['#ffe3ef', '#ffc4dc']);
      g.fillRect(-hw, 0, hw * 2, bot);
      g.fillStyle = 'rgba(240,68,125,.2)';
      for (let j = 0; j < 7; j++) {
        const y0 = bot * (j / 7) ** 1.5,
          y1 = bot * ((j + 1) / 7) ** 1.5,
          k0 = 1 + y0 / 120,
          k1 = 1 + y1 / 120;
        for (let i = -12; i < 12; i++)
          if ((i + j) & 1)
            g.fill(
              poly([
                [i * 38 * k0, y0],
                [(i + 1) * 38 * k0, y0],
                [(i + 1) * 38 * k1, y1],
                [i * 38 * k1, y1]
              ])
            );
      }
      g.globalAlpha = 0.4;
      g.fillStyle = fuzz(g, 'felt', 1 / L.u);
      g.fillRect(-hw, 0, hw * 2, bot);
      g.globalAlpha = 1;
      felt(g, rr(-hw - 10, -8, hw * 2 + 20, 11, 2), C.cream, { shadow: 0, edge: 1.4 });
    });
  },
  bedroom(g) {
    inUnits(g, (hw, top, bot) => {
      g.fillStyle = vgrad(g, top, 0, ['#2a1d78', '#4630a6', '#7350cf']);
      g.fillRect(-hw, top, hw * 2, -top);
      g.globalAlpha = 0.5;
      g.fillStyle = fuzz(g, 'felt', 1 / L.u);
      g.fillRect(-hw, top, hw * 2, -top);
      g.globalAlpha = 1;
      const r = seeded(31);
      g.fillStyle = 'rgba(255,233,170,.5)';
      for (let j = 0, y = -24; y > top; y -= 40, j++)
        for (let x = -Math.ceil(hw / 54) * 54 + (j % 2) * 27; x < hw + 20; x += 54) g.fill(starPath(x, y, r() > 0.5 ? 3.6 : 2.4, 4, 0.36));
      const wx = -Math.min(hw - 54, 190),
        wy = Math.max(-262, top + (L.top + 84) / L.u);
      paintWindow(g, wx, wy, 78, 106, 'night', '#f0569a');
      g.fillStyle = vgrad(g, 0, bot, ['#3b2a90', '#2b1f72']);
      g.fillRect(-hw, 0, hw * 2, bot);
      /* headboard and pillow */
      const head = new Path2D();
      head.moveTo(-152, 40);
      head.lineTo(-152, -128);
      head.bezierCurveTo(-152, -214, 152, -214, 152, -128);
      head.lineTo(152, 40);
      head.closePath();
      const seam = new Path2D();
      seam.moveTo(-142, 40);
      seam.lineTo(-142, -126);
      seam.bezierCurveTo(-142, -202, 142, -202, 142, -126);
      seam.lineTo(142, 40);
      felt(g, head, '#ff6a88', { shadow: 12, stitch: '#ffd0da', seam, w: 2, dash: [6, 6] });
      for (let j = 0; j < 4; j++)
        for (let i = -2; i <= 2; i++) {
          const x = i * 54 + (j % 2 ? 27 : 0),
            y = -150 + j * 42;
          if (Math.abs(x) > 128 || (j === 0 && Math.abs(x) > 90)) continue;
          g.fillStyle = 'rgba(120,0,60,.25)';
          g.fill(oval(x, y + 2, 7));
          felt(g, oval(x, y, 5), '#ffd25e', { shadow: 2, edge: 1.2 });
        }
      const pil = rr(-118, -142, 236, 126, 48);
      felt(g, pil, '#fff6ea', { shadow: 10, stitch: '#f5b7c8', seam: rr(-110, -134, 220, 110, 42), w: 1.9, dash: [5, 5] });
      /* bedside table */
      const nx = lampX(hw);
      felt(g, rr(nx - 36, -62, 72, 90, 8), '#39b9c6', { shadow: 8, stitch: '#c8f5f7', seam: rr(nx - 30, -48, 60, 34, 5), w: 1.5, dash: [4, 4] });
      felt(g, rr(nx - 40, -70, 80, 11, 5), '#ffd25e', { shadow: 5, edge: 1.6 });
      felt(g, oval(nx, -31, 4.5), '#ffd25e', { shadow: 2, edge: 1 });
    });
  }
};
const pick2 = (r, list) => list[(r() * list.length) | 0];
function paintAwning(g, hw, top, y) {
  const st = 30,
    n = Math.ceil(hw / st) + 1;
  for (let i = -n; i < n; i++) {
    const x = i * st,
      p = new Path2D();
    p.moveTo(x, top - 10);
    p.lineTo(x + st, top - 10);
    p.lineTo(x + st, y);
    p.bezierCurveTo(x + st, y + 19, x, y + 19, x, y);
    p.closePath();
    felt(g, p, i & 1 ? '#fff3dc' : '#ffb938', { shadow: 6, edge: 1.8 });
    const q = new Path2D();
    q.moveTo(x + 4, y + 1);
    q.bezierCurveTo(x + 6, y + 12, x + st - 6, y + 12, x + st - 4, y + 1);
    stitch(g, q, i & 1 ? '#ffb938' : '#fff', { w: 1.5, dash: [3.4, 3.4] });
  }
  g.fillStyle = vgrad(g, top, y, ['rgba(140,40,20,.22)', 'rgba(140,40,20,0)']);
  g.fillRect(-hw, top, hw * 2, y - top);
}
/* The kitchen clock shows the real time */
const clockPos = (hw, top) => [Math.min(hw - 48, 166), Math.max(-196, top + (L.top + 6) / L.u + 66)];
function drawClock(g, t) {
  const d = new Date(),
    h = (d.getHours() % 12) + d.getMinutes() / 60,
    m = d.getMinutes() + d.getSeconds() / 60;
  inUnits(g, (hw, top) => {
    const [x, y] = clockPos(hw, top);
    g.translate(x, y);
    g.lineCap = 'round';
    const hand = (a, l, w, c) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.sin(a) * l, -Math.cos(a) * l);
      g.stroke();
    };
    hand((h / 12) * TAU, 15, 5, C.ink);
    hand((m / 60) * TAU, 22, 3.6, C.ink);
    hand((Math.floor(d.getSeconds()) / 60) * TAU, 23, 1.6, C.rasp);
    g.fillStyle = C.rasp;
    g.fill(oval(0, 0, 3.6));
  });
}

function paintRug(g, hw, bot) {
  g.fillStyle = vgrad(g, 0, bot, ['#ffcf63', '#ffdd83', '#ffe6a0']);
  g.fillRect(-hw, 0, hw * 2, bot);
  const list = [
    [-150, 26, 70, 15, 3],
    [96, 20, 64, 12, 5],
    [-20, 62, 84, 20, 8],
    [172, 74, 74, 22, 12],
    [-184, 96, 80, 26, 14],
    [62, 128, 100, 30, 17],
    [-96, 168, 96, 32, 21],
    [190, 176, 90, 32, 24],
    [-290, 50, 80, 20, 29],
    [310, 40, 84, 20, 33],
    [-340, 140, 110, 32, 35],
    [350, 130, 110, 32, 37]
  ];
  for (const [x, y, rx, ry, s] of list) {
    if (Math.abs(x) - rx > hw || y - ry > bot) continue;
    const p = cloudPath(x, y, rx, ry, s, 9);
    g.fillStyle = '#c3b0fb';
    g.fill(p);
    g.save();
    g.clip(p);
    g.translate(0, 2.4);
    g.strokeStyle = 'rgba(90,50,170,.28)';
    g.lineWidth = 4;
    g.stroke(p);
    g.restore();
  }
  g.globalAlpha = 0.95;
  g.fillStyle = fuzz(g, 'rug', 1.15 / L.u);
  g.fillRect(-hw, 0, hw * 2, bot);
  g.globalAlpha = 1;
  g.fillStyle = vgrad(g, 0, 26, ['rgba(120,50,60,.3)', 'rgba(120,50,60,0)']);
  g.fillRect(-hw, 0, hw * 2, 26);
}

const ROOM = {
  home: { rim: '#d8c8ff', rimA: 0.42, dot: '#a48df7' },
  kitchen: { rim: '#ffc08a', rimA: 0.5, dot: '#ff7a5c' },
  bath: { rim: '#9ff3f5', rimA: 0.5, dot: '#2cc3d2' },
  bedroom: { rim: '#a99bff', rimA: 0.5, dot: '#5b45c9' }
};
const BG = {};
let bgPart = '';
function background(name) {
  if (!BG[name]) {
    const s = sheet(L.W, L.H);
    PAINT[name](s.g);
    BG[name] = s.c;
  }
  return BG[name];
}
function dropBackgrounds() {
  for (const k in BG) delete BG[k];
  for (const k in FRONT) delete FRONT[k];
  bgPart = dayPart();
}

/* ---------- things in front of Pufu: table, tub, quilt ---------- */
const FRONT = {};
function front(name) {
  if (!FRONT[name]) {
    const s = sheet(L.W, L.H);
    s.g.translate(L.cx, L.floor);
    s.g.scale(L.u, L.u);
    PAINT_FRONT[name](s.g, L.W / 2 / L.u, (L.H - L.floor) / L.u);
    FRONT[name] = s.c;
  }
  return FRONT[name];
}
/* Here (0,0) is under Pufu's feet */
const TABLE_TOP = -94,
  TUB_TOP = -112,
  QUILT_TOP = -132;
const PAINT_FRONT = {
  kitchen(g, hw, bot) {
    const y = TABLE_TOP,
      w = Math.min(hw + 20, 330),
      cloth = rr(-w, y, w * 2, bot - y + 30, 16);
    felt(g, cloth, '#fffaf0', { shadow: 14, fuzz: 0.3 });
    g.save();
    g.clip(cloth);
    g.fillStyle = 'rgba(255,92,120,.42)';
    const t = 23;
    for (let x = -Math.ceil(w / t) * t; x < w; x += t * 2) g.fillRect(x, y, t, bot - y + 30);
    for (let yy = y; yy < bot + 30; yy += t * 2) g.fillRect(-w, yy, w * 2, t);
    g.globalAlpha = 0.5;
    g.fillStyle = fuzz(g, 'felt', 1 / L.u);
    g.fillRect(-w, y, w * 2, bot - y + 30);
    g.globalAlpha = 1;
    g.fillStyle = vgrad(g, y, y + 44, ['rgba(110,20,40,.24)', 'rgba(110,20,40,0)']);
    g.fillRect(-w, y, w * 2, 44);
    g.restore();
    const lace = new Path2D();
    lace.moveTo(-w - 4, y - 5);
    lace.lineTo(w + 4, y - 5);
    lace.lineTo(w + 4, y + 9);
    const n = Math.round((w * 2 + 8) / 20),
      st = (w * 2 + 8) / n;
    for (let i = 0; i < n; i++) {
      const a = w + 4 - i * st;
      lace.quadraticCurveTo(a - st / 2, y + 27, a - st, y + 9);
    }
    lace.closePath();
    felt(g, lace, '#ffd25e', { shadow: 6, stitch: '#fff', seam: rr(-w, y + 3.5, w * 2, 0.1, 0), w: 1.9, dash: [5, 5] });
  },
  bath(g) {
    const y = TUB_TOP,
      w = 142;
    for (const d of [-1, 1]) felt(g, oval(d * 104, 22, 17, 13), '#ffc94d', { shadow: 6 });
    const tub = new Path2D();
    tub.moveTo(-w, y);
    tub.lineTo(w, y);
    tub.bezierCurveTo(w, y + 70, w - 12, 22, w - 52, 22);
    tub.lineTo(-w + 52, 22);
    tub.bezierCurveTo(-w + 12, 22, -w, y + 70, -w, y);
    tub.closePath();
    felt(g, tub, '#ff6f9f', { shadow: 12 });
    g.save();
    g.clip(tub);
    let f = g.createLinearGradient(-w, 0, w, 0);
    f.addColorStop(0, 'rgba(255,255,255,.26)');
    f.addColorStop(0.3, 'rgba(255,255,255,.05)');
    f.addColorStop(1, 'rgba(120,0,80,.26)');
    g.fillStyle = f;
    g.fillRect(-w, y, w * 2, 160);
    g.restore();
    for (const d of [-1, 1]) {
      /* pockets for the tools */
      const p = new Path2D(),
        x = d * 70;
      p.moveTo(x - 39, y + 52);
      p.lineTo(x + 39, y + 52);
      p.lineTo(x + 36, y + 92);
      p.quadraticCurveTo(x + 33, y + 120, x, y + 122);
      p.quadraticCurveTo(x - 33, y + 120, x - 36, y + 92);
      p.closePath();
      felt(g, p, d < 0 ? '#ffd25e' : '#49c8d6', { shadow: 5 });
      const q = new Path2D();
      q.moveTo(x - 34, y + 60);
      q.lineTo(x - 31, y + 92);
      q.quadraticCurveTo(x - 28, y + 115, x, y + 116);
      q.quadraticCurveTo(x + 28, y + 115, x + 31, y + 92);
      q.lineTo(x + 34, y + 60);
      stitch(g, q, '#fff', { w: 2, dash: [5, 5] });
    }
    const rim = rr(-w - 12, y - 11, w * 2 + 24, 23, 11.5);
    felt(g, rim, C.cream, { shadow: 8, stitch: '#f5a6bf', seam: rr(-w - 2, y + 1, w * 2 + 4, 0.1, 0), w: 2, dash: [6, 6] });
  },
  bedroom(g, hw, bot) {
    const y = QUILT_TOP,
      w = 166,
      h = bot - y + 40,
      q = new Path2D();
    q.moveTo(-w, y + 26);
    q.quadraticCurveTo(-w, y, -w + 30, y - 2);
    q.bezierCurveTo(-60, y - 15, 60, y - 15, w - 30, y - 2);
    q.quadraticCurveTo(w, y, w, y + 26);
    q.lineTo(w + 14, y + h);
    q.lineTo(-w - 14, y + h);
    q.closePath();
    felt(g, q, '#ff8db7', { shadow: 14 });
    g.save();
    g.clip(q);
    const t = 44,
      r = seeded(8);
    let last = -1;
    for (let j = 0, yy = y + 4; yy < bot + 40; yy += t, j++)
      for (let i = -5; i < 5; i++) {
        let k = (r() * PATCH.length) | 0;
        if (k === last) k = (k + 1) % PATCH.length;
        last = k;
        const x = i * t,
          c = PATCH[k],
          p = rr(x + 0.5, yy + 0.5, t - 1, t - 1, 3);
        felt(g, p, c, { shadow: 0, edge: 2.2 });
        const m = r(),
          cx = x + t / 2,
          cy = yy + t / 2,
          lite = mix(c, '#ffffff', 0.62);
        if (m < 0.2) felt(g, heartPath(cx, cy, 9), lite, { shadow: 2, edge: 1 });
        else if (m < 0.38) felt(g, starPath(cx, cy, 12), lite, { shadow: 2, edge: 1 });
        else if (m < 0.58) {
          g.fillStyle = lite;
          for (const [a, b] of [
            [-10, -10],
            [10, -10],
            [0, 0],
            [-10, 10],
            [10, 10]
          ])
            g.fill(oval(cx + a, cy + b, 3));
        } else if (m < 0.76) {
          g.fillStyle = alpha('#ffffff', 0.42);
          for (const a of [-14, -2, 10]) g.fillRect(cx + a - 1, yy + 2, 5, t - 4);
        } else if (m < 0.88) felt(g, cloudPath(cx, cy, 14, 8, 4, 7), lite, { shadow: 2, edge: 1 });
      }
    g.strokeStyle = '#fff8ea';
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.setLineDash([5, 5]);
    g.beginPath();
    for (let yy = y + 4 + t; yy < bot + 40; yy += t) {
      g.moveTo(-w - 20, yy);
      g.lineTo(w + 20, yy);
    }
    for (let i = -4; i < 5; i++) {
      g.moveTo(i * t, y);
      g.lineTo(i * t, bot + 40);
    }
    g.stroke();
    g.setLineDash([]);
    let f = g.createLinearGradient(-w, 0, w, 0);
    f.addColorStop(0, 'rgba(70,0,80,.26)');
    f.addColorStop(0.3, 'rgba(255,255,255,.1)');
    f.addColorStop(0.7, 'rgba(70,0,80,0)');
    f.addColorStop(1, 'rgba(70,0,80,.32)');
    g.fillStyle = f;
    g.fillRect(-w - 20, y - 20, w * 2 + 40, h + 20);
    g.restore();
    const fold = new Path2D();
    fold.moveTo(-w - 3, y + 8);
    fold.bezierCurveTo(-100, y - 20, 100, y - 20, w + 3, y + 8);
    fold.lineTo(w + 3, y + 26);
    for (let i = 0; i < 14; i++) {
      const st = (w * 2 + 6) / 14,
        a = w + 3 - i * st,
        c = k => y + 26 - Math.sin(((a - k + w) / (2 * w)) * Math.PI) * 18;
      fold.quadraticCurveTo(a - st / 2, c(st / 2) + 17, a - st, c(st));
    }
    fold.closePath();
    felt(g, fold, '#fff6ea', { shadow: 7, edge: 2 });
  }
};
/* Back rim and water of the tub, drawn before Pufu */
function drawTubBack(g, t) {
  g.save();
  g.translate(L.cx, L.floor);
  g.scale(L.u, L.u);
  g.fillStyle = '#ffe9d6';
  g.fill(oval(0, TUB_TOP - 2, 153, 25));
  g.fillStyle = '#d94b80';
  g.fill(oval(0, TUB_TOP, 142, 18));
  g.fillStyle = '#6fe0ea';
  g.fill(oval(0, TUB_TOP + 5, 136, 14));
  g.fillStyle = '#fff';
  for (let i = 0; i < 15; i++) {
    const a = (i / 14) * Math.PI,
      x = Math.cos(a) * 128,
      y = TUB_TOP + 1 - Math.sin(a) * 9;
    g.fill(oval(x, y + Math.sin(t * 1.4 + i * 1.7) * 1.4, 10 + ((i * 37) % 7), 8 + ((i * 53) % 5)));
  }
  g.restore();
}
