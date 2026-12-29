// Ağ kurucu: anıtlar ve araçlar için basit geometri dili
import * as T from './three.js';
const v = new T.Vector3(), n3 = new T.Matrix3(), c = new T.Color();
export const PAINT = 'BOYA';                         // örnek rengiyle boyanan yüzey
export class MB {
  constructor() { this.P = []; this.N = []; this.C = []; this.M = []; this.U = []; this.I = []; this.m = new T.Matrix4(); this.st = []; this.set('#ffffff'); }
  set(col, pat = 0, rough = .85, metal = 0, ex = 0) { if (col === PAINT) this.c = [0, 2, 0]; else { c.set(col); this.c = [c.r, c.g, c.b]; } this.k = [pat, rough, metal, ex]; return this; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new T.Matrix4().makeTranslation(x, y, z)).multiply(new T.Matrix4().makeRotationY(ry)).multiply(new T.Matrix4().makeScale(s, s, s)); return this; }
  rot(ax, a) { this.m.multiply(new T.Matrix4().makeRotationAxis(v.set(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0), a)); return this; }
  pop() { this.m = this.st.pop(); return this; }
  vert(x, y, z, nx, ny, nz, u = 0, w = 0) { v.set(x, y, z).applyMatrix4(this.m); this.P.push(v.x, v.y, v.z); v.set(nx, ny, nz).applyMatrix3(n3.setFromMatrix4(this.m)).normalize(); this.N.push(v.x, v.y, v.z); this.C.push(...this.c); this.M.push(...this.k); this.U.push(u, w); return this.P.length / 3 - 1; }
  tri(a, b, d) { this.I.push(a, b, d); return this; }
  quad(p, uv) { // p: 4 nokta saat yönü tersine
    const [a, b, , d] = p, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], i = this.P.length / 3;
    p.forEach((q, k) => this.vert(...q, ...n, ...(uv ? uv[k] : [0, 0]))); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  // taban ortası (x,y,z), boyut w(x) h(y) d(z)
  box(x, y, z, w, h, d, ry = 0) {
    this.push(x, y, z, ry); const a = w / 2, b = d / 2;
    this.quad([[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]]).quad([[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]]).quad([[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]]).quad([[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]]).quad([[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]]); return this.pop();
  }
  slab(x, y, z, w, h, d, ry = 0) { this.box(x, y, z, w, h, d, ry); this.push(x, y, z, ry); const a = w / 2, b = d / 2; this.quad([[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]]); return this.pop(); }
  // pencereli kütle: katman, kat yüksekliği, açıklık genişliği
  fac(x, y, z, w, h, d, layer, fh = 3.1, bw = 3.2, ry = 0, top = true) {
    const k = this.k; this.k = [4, .85, 0, layer]; this.push(x, y, z, ry); const a = w / 2, b = d / 2, V = Math.max(1, Math.round(h / fh)), nw = Math.max(1, Math.round(w / bw)), nd = Math.max(1, Math.round(d / bw)), uv = n => [[0, 0], [n, 0], [n, V], [0, V]];
    this.quad([[-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]], uv(nw)).quad([[a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]], uv(nw)).quad([[a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]], uv(nd)).quad([[-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]], uv(nd));
    this.k = [0, .9, 0, 0]; if (top) this.quad([[-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]]); this.k = k; return this.pop();
  }
  // döner yüzey: pr=[[r,y],...] ; sx,sz elips; a0..a1 yay
  lathe(x, y, z, pr, seg = 20, o = {}) {
    const { a0 = 0, a1 = Math.PI * 2, sx = 1, sz = 1, rib = 0, flat = false, uvs = 0 } = o; this.push(x, y, z, o.ry || 0); const m = pr.length; let L = 0;
    for (let i = 0; i < m - 1; i++) {
      const [r0, y0] = pr[i], [r1, y1] = pr[i + 1], sl = Math.hypot(r1 - r0, y1 - y0) || 1, sm = (j) => { if (o.hard) return [(y1 - y0) / sl, -(r1 - r0) / sl]; const p = pr[Math.max(0, j - 1)], q = pr[Math.min(m - 1, j + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; };
      const A = sm(i), B = sm(i + 1), b = this.P.length / 3;
      for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, c = Math.cos(a), s = Math.sin(a), u = rib ? k / seg * rib : uvs ? k / seg * uvs : k / seg * r0 * 6.28 / 3.2; this.vert(c * r0 * sx, y0, s * r0 * sz, c * A[0] / sx, A[1], s * A[0] / sz, u, L); this.vert(c * r1 * sx, y1, s * r1 * sz, c * B[0] / sx, B[1], s * B[0] / sz, u, uvs ? L + (y1 - y0) / 3.1 : L + sl); if (k) { const q = b + (k - 1) * 2; this.I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } L += uvs ? (y1 - y0) / 3.1 : sl;
    } return this.pop();
  }
  cyl(x, y, z, r0, r1, h, seg = 12, o) { this.lathe(x, y, z, [[r0, 0], [r1, h]], seg, { hard: 1, ...o }); if (r1 > .02) this.disc(x, y + h, z, r1, seg, o); return this; }
  disc(x, y, z, r, seg = 12, o = {}) { const i = this.vert(x, y, z, 0, 1, 0); for (let k = 0; k <= seg; k++) { const a = k / seg * 6.2832 + (o.ph || 0); this.vert(x + Math.cos(a) * r * (o.sx || 1), y, z + Math.sin(a) * r * (o.sz || 1), 0, 1, 0, Math.cos(a) * r, Math.sin(a) * r); if (k) this.I.push(i, i + k + 1, i + k); } return this; }
  dome(x, y, z, r, h = r, seg = 24, rib = 24, o = {}) { const p = [], K = o.rings || 8; for (let i = 0; i <= K; i++) { const a = i / K * Math.PI / 2; p.push([Math.max(.001, Math.cos(a) * r), Math.sin(a) * h]); } return this.lathe(x, y, z, p, seg, { rib, ...o }); }
  // beşik/kırma çatı
  roof(x, y, z, w, h, d, ry = 0, hip = 0) {
    this.push(x, y, z, ry); const a = w / 2, b = d / 2, e = a - hip, s = Math.hypot(b, h), uv = [[0, 0], [w, 0], [w - hip, s], [hip, s]]; this.quad([[-a, 0, b], [a, 0, b], [e, h, 0], [-e, h, 0]], uv).quad([[a, 0, -b], [-a, 0, -b], [-e, h, 0], [e, h, 0]], uv);
    const g = (q) => { const i = this.P.length / 3, [A, B, C] = q, e1 = B.map((t, k) => t - A[k]), f = C.map((t, k) => t - A[k]), n = [e1[1] * f[2] - e1[2] * f[1], e1[2] * f[0] - e1[0] * f[2], e1[0] * f[1] - e1[1] * f[0]]; this.vert(...A, ...n, 0, 0); this.vert(...B, ...n, d, 0); this.vert(...C, ...n, b, s); this.I.push(i, i + 1, i + 2); }; g([[a, 0, b], [a, 0, -b], [e, h, 0]]); g([[-a, 0, -b], [-a, 0, b], [-e, h, 0]]); return this.pop();
  }
  pyr(x, y, z, w, h, d, ry = 0) { return this.roof(x, y, z, w, h, d, ry, w / 2 - .01); }
  // kemer dizisi: p0→p1 boyunca n açıklık
  arcade(x0, z0, x1, z1, y, h, th, n, ow, spring, o = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0); this.push(x0, y, z0, ry); const bw = L / n, r = ow / 2, K = o.seg || 7, pts = []; for (let k = 0; k <= K; k++) { const a = Math.PI * (1 - k / K); pts.push([Math.cos(a) * r, spring + Math.sin(a) * r * (o.pt || 1)]); }
    for (let i = 0; i < n; i++) { const cx = (i + .5) * bw, l = cx - bw / 2, rr = cx + bw / 2; for (const s of [1, -1]) { const zz = s * th / 2, Q = (a, b, c, d) => this.quad((s > 0 ? [a, b, c, d] : [b, a, d, c]).map(p => [p[0], p[1], zz])); Q([l, 0], [cx - r, 0], [cx - r, h], [l, h]); Q([cx + r, 0], [rr, 0], [rr, h], [cx + r, h]); for (let k = 0; k < K; k++) Q([cx + pts[k][0], pts[k][1]], [cx + pts[k + 1][0], pts[k + 1][1]], [cx + pts[k + 1][0], h], [cx + pts[k][0], h]); }
      const t = th / 2; this.quad([[cx - r, 0, t], [cx - r, 0, -t], [cx - r, spring, -t], [cx - r, spring, t]]); this.quad([[cx + r, 0, -t], [cx + r, 0, t], [cx + r, spring, t], [cx + r, spring, -t]]); for (let k = 0; k < K; k++) this.quad([[cx + pts[k][0], pts[k][1], t], [cx + pts[k][0], pts[k][1], -t], [cx + pts[k + 1][0], pts[k + 1][1], -t], [cx + pts[k + 1][0], pts[k + 1][1], t]]); }
    this.quad([[0, h, th / 2], [L, h, th / 2], [L, h, -th / 2], [0, h, -th / 2]]); this.quad([[L, 0, th / 2], [L, 0, -th / 2], [L, h, -th / 2], [L, h, th / 2]]); this.quad([[0, 0, -th / 2], [0, 0, th / 2], [0, h, th / 2], [0, h, -th / 2]]); return this.pop();
  }
  // iki nokta arası çubuk
  bar(a, b, r, seg = 4) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), l = d.length(); this.st.push(this.m.clone()); this.m.multiply(new T.Matrix4().makeTranslation(...a)).multiply(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))); this.lathe(0, 0, 0, [[r, 0], [r, l]], seg, { hard: 1 }); return this.pop(); }
  // halkalardan gövde: st=[{p:[[x,y,z]..]}], kapalı halka; grup: f(i,j) → renk anahtarı
  loft(rings, o = {}) {
    const n = rings.length, m = rings[0].length, cl = o.closed !== false, J = cl ? m : m - 1, N = rings.map(() => []); const g = (i, j) => rings[i][(j + m) % m];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = g(Math.min(n - 1, i + 1), j), b = g(Math.max(0, i - 1), j), c1 = cl || j < m - 1 ? g(i, j + 1) : g(i, j), d = cl || j > 0 ? g(i, j - 1) : g(i, j), e = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], f = [c1[0] - d[0], c1[1] - d[1], c1[2] - d[2]]; let q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...q) || 1; N[i][j] = q.map(t => t / l * (o.flip ? -1 : 1)); }
    const cache = new Map(); for (let i = 0; i < n - 1; i++) for (let j = 0; j < J; j++) { const s = o.style ? o.style(i, j) : null; if (s === false) continue; if (s) this.set(...s); const id = (a, b) => { b = (b + m) % m; const k = JSON.stringify(s) + a + ',' + b; let t = cache.get(k); if (t === undefined) { t = this.vert(...rings[a][b], ...N[a][b], b / m * 8, a); cache.set(k, t); } return t; }; const A = id(i, j), B = id(i + 1, j), C = id(i + 1, j + 1), D = id(i, j + 1); o.flip ? this.I.push(A, C, B, A, D, C) : this.I.push(A, B, C, A, C, D); }
    if (o.cap) this.set(...o.cap); if (o.caps) for (const [i, s] of [[0, -1], [n - 1, 1]]) { const cn = q => rings[q].reduce((a, p) => [a[0] + p[0] / m, a[1] + p[1] / m, a[2] + p[2] / m], [0, 0, 0]), ce = cn(i), c2 = cn(i ? i - 1 : 1), nn = [ce[0] - c2[0], ce[1] - c2[1], ce[2] - c2[2]], k = this.vert(...ce, ...nn); rings[i].forEach(p => this.vert(...p, ...nn)); for (let j = 0; j < m; j++) { const a = k + 1 + j, b = k + 1 + (j + 1) % m; (s > 0) !== !!o.flip ? this.I.push(k, b, a) : this.I.push(k, a, b); } }
    return this;
  }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(this.M, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(this.U, 2)); g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
