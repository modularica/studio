// Ortak yardımcılar + harita sorguları (yükseklik, kıyı, yol, çarpışma)
import { GRID, GEO, ROADS, H_B64, SDF_B64, LU_B64 } from '../data/map.js';

// Kayıt iki anahtarda: ilerleme (yedi-tepe.v1) hesaba eşitlenir, cihaz tercihleri (yedi-tepe.device) cihazda kalır
const PRG = 'yedi-tepe.v1', DEV = 'yedi-tepe.device', OLD = 'yeditepe.s';
const rd = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, wr = (k, v) => { try { const t = JSON.stringify(v); if (localStorage.getItem(k) !== t) localStorage.setItem(k, t); } catch { } };
export const store = {
  read() { const o = rd(OLD) || {}; return { ...o, ...rd(DEV), ...rd(PRG) }; },
  device({ look, ql, inv, flow, cm, zm }) { wr(DEV, { look, ql, inv, flow, cm, zm }); },
  progress({ found, pos, hour }) { wr(PRG, { found, pos: pos.map(v => +v.toFixed(1)), hour: +hour.toFixed(2) }); }
};
// Görünüm: 1 tycoon (oyuncak şehir), 0 gerçekçi. Ayarlardan değişir, sayfa yeniden yüklenir
export const TY = (store.read().look ?? 1) === 1;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function b64(s, T) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }

const { x0, z0, cell, nx, nz } = GRID;
export const X0 = x0, Z0 = z0, X1 = x0 + (nx - 1) * cell, Z1 = z0 + (nz - 1) * cell, CELL = cell, NX = nx, NZ = nz;
export const HI16 = b64(H_B64, Int16Array), SD16 = b64(SDF_B64, Int16Array), LU = b64(LU_B64, Uint8Array);
export const ll = (lon, lat) => ({ x: (lon - GEO.lon0) * GEO.kx, z: (lat - GEO.lat0) * GEO.kz });

const cx = v => clamp(v, 0, nx - 1.001), cz = v => clamp(v, 0, nz - 1.001);
// Arazi üçgenleriyle birebir aynı yükseklik
export function terrain(x, z) {
  const gx = cx((x - x0) / cell), gz = cz((z - z0) / cell), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * nx + i;
  const a = HI16[k], b = HI16[k + 1], c = HI16[k + nx], d = HI16[k + nx + 1];
  return (fx + fz < 1 ? a + fx * (b - a) + fz * (c - a) : d + (1 - fx) * (c - d) + (1 - fz) * (b - d)) / 50;
}
// Kıyıya işaretli uzaklık (+ kara, - deniz), metre
export function sdf(x, z) {
  const out = Math.max(x0 - x, x - X1, z0 - z, z - Z1, 0);
  const gx = cx((x - x0) / cell), gz = cz((z - z0) / cell), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * nx + i;
  const v = (SD16[k] * (1 - fx) * (1 - fz) + SD16[k + 1] * fx * (1 - fz) + SD16[k + nx] * (1 - fx) * fz + SD16[k + nx + 1] * fx * fz) / 50;
  return out > 0 && v < 0 ? v - out : v;
}
export function sdfGrad(x, z) { const e = 6, gx = sdf(x + e, z) - sdf(x - e, z), gz = sdf(x, z + e) - sdf(x, z - e), l = Math.hypot(gx, gz) || 1; return { x: gx / l, z: gz / l }; }
export function landUse(x, z) { const i = clamp(Math.round((x - x0) / cell), 0, nx - 1), j = clamp(Math.round((z - z0) / cell), 0, nz - 1); return LU[j * nx + i]; }
// En yakın kıyı noktası ve denize bakan yön
export function coastPoint(x, z) {
  for (let i = 0; i < 80; i++) { const s = sdf(x, z); if (Math.abs(s) < .3) break; const g = sdfGrad(x, z); x -= g.x * s * .8; z -= g.z * s * .8; }
  const g = sdfGrad(x, z); return { x, z, nx: -g.x, nz: -g.z, yaw: Math.atan2(-g.x, -g.z) };
}

// ---------------- Yollar
export const RW = { 3: 20, 2: 13, 1: 9, 0: 11 };        // asfalt genişliği
export const SW = { 3: 1.2, 2: 3, 1: 2.2, 0: .6 };       // kaldırım
export const roads = ROADS.map(([a, b, cls, br, f], id) => {
  const n = f.length / 3, p = new Float32Array(f), s = new Float32Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]);
  return { id, a, b, cls, br, p, s, n, len: s[n - 1], hw: RW[cls] / 2 };
});
export const nodes = []; for (const r of roads) { (nodes[r.a] ||= []).push(r); (nodes[r.b] ||= []).push(r); }
const RC = 32, rhash = new Map(); const key = (i, j) => (i + 4096) * 8192 + (j + 4096);
for (const r of roads) for (let i = 0; i < r.n - 1; i++) {
  const ax = r.p[i * 3], az = r.p[i * 3 + 2], bx = r.p[i * 3 + 3], bz = r.p[i * 3 + 5], m = r.hw + 4;
  for (let u = Math.floor((Math.min(ax, bx) - m) / RC); u <= Math.floor((Math.max(ax, bx) + m) / RC); u++)
    for (let v = Math.floor((Math.min(az, bz) - m) / RC); v <= Math.floor((Math.max(az, bz) + m) / RC); v++) { const k = key(u, v); let l = rhash.get(k); if (!l) rhash.set(k, l = []); l.push(r, i); }
}
export function roadsNear(x, z, cb) {
  const l = rhash.get(key(Math.floor(x / RC), Math.floor(z / RC))); if (!l) return;
  for (let q = 0; q < l.length; q += 2) {
    const r = l[q], i = l[q + 1], p = r.p, ax = p[i * 3], az = p[i * 3 + 2], dx = p[i * 3 + 3] - ax, dz = p[i * 3 + 5] - az, L2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    cb(r, i, t, d, p[i * 3 + 1] + (p[i * 3 + 4] - p[i * 3 + 1]) * t);
  }
}
export function pointOn(r, s, out = {}) {
  let lo = 0, hi = r.n - 1; s = clamp(s, 0, r.len); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.s[m] <= s) lo = m; else hi = m; }
  const p = r.p, t = (s - r.s[lo]) / (r.s[hi] - r.s[lo] || 1), dx = p[hi * 3] - p[lo * 3], dz = p[hi * 3 + 2] - p[lo * 3 + 2], L = Math.hypot(dx, dz) || 1;
  out.x = p[lo * 3] + dx * t; out.y = lerp(p[lo * 3 + 1], p[hi * 3 + 1], t); out.z = p[lo * 3 + 2] + dz * t; out.dx = dx / L; out.dz = dz / L; return out;
}
// Yol kenarına uzaklık ızgarası (bina yerleşimi ve zemin için), 8 m
const DC = 8, dnx = Math.ceil((X1 - x0) / DC) + 1, dnz = Math.ceil((Z1 - z0) / DC) + 1; export const rdist = new Float32Array(dnx * dnz).fill(60);
for (const r of roads) for (let i = 0; i < r.n - 1; i++) {
  if (r.br === 1 && i > 0 && i < r.n - 2 && sdf(r.p[i * 3], r.p[i * 3 + 2]) < 0) continue;
  const ax = r.p[i * 3], az = r.p[i * 3 + 2], dx = r.p[i * 3 + 3] - ax, dz = r.p[i * 3 + 5] - az, L2 = dx * dx + dz * dz || 1, m = 52;
  for (let v = Math.max(0, Math.floor((Math.min(az, az + dz) - m - z0) / DC)); v <= Math.min(dnz - 1, (Math.max(az, az + dz) + m - z0) / DC); v++)
    for (let u = Math.max(0, Math.floor((Math.min(ax, ax + dx) - m - x0) / DC)); u <= Math.min(dnx - 1, (Math.max(ax, ax + dx) + m - x0) / DC); u++) {
      const x = x0 + u * DC, z = z0 + v * DC, t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - r.hw - SW[r.cls]; const k = v * dnx + u; if (d < rdist[k]) rdist[k] = d;
    }
}
export function roadEdge(x, z) {
  const gx = clamp((x - x0) / DC, 0, dnx - 1.001), gz = clamp((z - z0) / DC, 0, dnz - 1.001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * dnx + i;
  return rdist[k] * (1 - fx) * (1 - fz) + rdist[k + 1] * fx * (1 - fz) + rdist[k + dnx] * (1 - fx) * fz + rdist[k + dnx + 1] * fx * fz;
}

// ---------------- Çarpışma kutuları (dönmüş dikdörtgen veya daire)
const CC = 32, chash = new Map(); export const colliders = [];
export function addBox(x, z, hw, hd, yaw, y0, y1, extra) {
  const c = Math.cos(yaw), s = Math.sin(yaw), o = { x, z, hw, hd, c, s, y0, y1, r: 0, q: 0, ...extra }; insert(o, Math.abs(c) * hw + Math.abs(s) * hd, Math.abs(s) * hw + Math.abs(c) * hd); return o;
}
export function addCyl(x, z, r, y0, y1, extra) { const o = { x, z, hw: r, hd: r, c: 1, s: 0, y0, y1, r, q: 0, ...extra }; insert(o, r, r); return o; }
function insert(o, ex, ez) {
  colliders.push(o);
  for (let u = Math.floor((o.x - ex) / CC); u <= Math.floor((o.x + ex) / CC); u++) for (let v = Math.floor((o.z - ez) / CC); v <= Math.floor((o.z + ez) / CC); v++) { const k = key(u, v); let l = chash.get(k); if (!l) chash.set(k, l = []); l.push(o); }
}
// Kubbe (dm) ve kırma çatı (rf) üstünde gerçek yükseklik
const topAt = (o, x, z) => { if (!o.rf && !o.dm) return o.y1; const dx = x - o.x, dz = z - o.z; if (o.dm) return o.y1 + o.dm * Math.sqrt(Math.max(0, 1 - (dx * dx + dz * dz) / (o.r * o.r))); let a = Math.abs(o.c * dx - o.s * dz) / (o.hw + .45), b = Math.abs(o.s * dx + o.c * dz) / (o.hd + .45); if (o.hw < o.hd) [a, b] = [b, a]; return o.y1 + o.rf * clamp(Math.min(1 - b, (1 - a) / .56), 0, 1); };
// Daireyi dönmüş bir kutudan iter (hareketli nesneler için). b: {x,z,yaw}, kutu merkezi (ox,oz)
export function boxPush(p, r, b, ox, oz, hw, hd) {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = p.x - b.x, dz = p.z - b.z, lx = c * dx - s * dz - ox, lz = s * dx + c * dz - oz, qx = clamp(lx, -hw, hw), qz = clamp(lz, -hd, hd), ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez); if (d >= r) return false; let nx_, nz_;
  if (d > 1e-4) { nx_ = qx + ex / d * r; nz_ = qz + ez / d * r; } else if (hw - Math.abs(lx) < hd - Math.abs(lz)) { nx_ = Math.sign(lx || 1) * (hw + r); nz_ = lz; } else { nx_ = lx; nz_ = Math.sign(lz || 1) * (hd + r); }
  nx_ += ox; nz_ += oz; p.x = b.x + c * nx_ + s * nz_; p.z = b.z - s * nx_ + c * nz_; return true;
}
// İki dönmüş kutu: a'yı b'den çıkaran en kısa öteleme (yoksa null)
export function boxMtv(a, ahw, ahd, b, bhw, bhd) {
  const dx = a.x - b.x, dz = a.z - b.z, ac = Math.cos(a.yaw), as = Math.sin(a.yaw), bc = Math.cos(b.yaw), bs = Math.sin(b.yaw); let best = 1e9, r = null;
  for (const [u, v] of [[ac, -as], [as, ac], [bc, -bs], [bs, bc]]) { const d = dx * u + dz * v, ra = ahw * Math.abs(ac * u - as * v) + ahd * Math.abs(as * u + ac * v), rb = bhw * Math.abs(bc * u - bs * v) + bhd * Math.abs(bs * u + bc * v), o = ra + rb - Math.abs(d); if (o <= 0) return null; if (o < best) { best = o; const g = d < 0 ? -1 : 1; r = [u * o * g, v * o * g]; } } return r;
}
let stamp = 1;
export function near(x, z, r, cb) {
  stamp++; for (let u = Math.floor((x - r) / CC); u <= Math.floor((x + r) / CC); u++) for (let v = Math.floor((z - r) / CC); v <= Math.floor((z + r) / CC); v++) { const l = chash.get(key(u, v)); if (l) for (const o of l) if (o.q !== stamp) { o.q = stamp; cb(o); } }
}
// yerel eksen: x'=c*dx - s*dz , z'=s*dx + c*dz  (three.js rotation.y ile uyumlu)
export function overlaps(x, z, hw, hd, yaw, pad = 0) {
  let hit = false; const c = Math.cos(yaw), s = Math.sin(yaw), R = Math.hypot(hw, hd);
  near(x, z, R + pad, o => {
    if (hit) return; const dx = o.x - x, dz = o.z - z;
    const ax = [[c, -s], [s, c], [o.c, -o.s], [o.s, o.c]];
    for (const [a, b] of ax) {
      const d = Math.abs(dx * a + dz * b);
      const ra = hw * Math.abs(c * a - s * b) + hd * Math.abs(s * a + c * b), rb = o.hw * Math.abs(o.c * a - o.s * b) + o.hd * Math.abs(o.s * a + o.c * b);
      if (d > ra + rb + pad) return;
    } hit = true;
  }); return hit;
}
// Daireyi duvarlardan dışarı iter. p:{x,z}
export function pushOut(p, y, h, r) {
  let hit = false;
  near(p.x, p.z, r, o => {
    if (y + h < o.y0 || y > o.y1 - .45 || (o.rf || o.dm) && y > topAt(o, p.x, p.z) - .45) return;
    const dx = p.x - o.x, dz = p.z - o.z;
    if (o.r) { const d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; hit = o; } return; }
    const lx = o.c * dx - o.s * dz, lz = o.s * dx + o.c * dz, qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hd, o.hd); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), nx_, nz_;
    if (d >= r) return;
    if (d > 1e-4) { nx_ = qx + ex / d * r; nz_ = qz + ez / d * r; }
    else { const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz); if (px < pz) { nx_ = Math.sign(lx || 1) * (o.hw + r); nz_ = lz; } else { nx_ = lx; nz_ = Math.sign(lz || 1) * (o.hd + r); } }
    p.x = o.x + o.c * nx_ + o.s * nz_; p.z = o.z - o.s * nx_ + o.c * nz_; hit = o;
  }); return hit;
}
// Kamera ışını: ilk engelin uzaklığı
export function rayHit(x, y, z, dx, dy, dz, max) {
  const step = .5; for (let t = .4; t < max; t += step) { const px = x + dx * t, py = y + dy * t, pz = z + dz * t; if (sdf(px, pz) > 0 && py < terrain(px, pz) + .25) return t; let h = false; near(px, pz, .3, o => { if (h || o.thin || py < o.y0 || py > o.y1) return; const ax = px - o.x, az = pz - o.z; if (o.r) { if (Math.hypot(ax, az) < o.r + .3) h = true; } else if (Math.abs(o.c * ax - o.s * az) < o.hw + .3 && Math.abs(o.s * ax + o.c * az) < o.hd + .3) h = true; }); if (h) return t; } return max;
}
export const WATER = 0;
// y'nin altındaki en yüksek yürünür yüzey. Yoksa su: -Infinity
export function ground(x, z, y, step = .6, roofs = true) {
  let g = -1e9, k = 'su'; const s = sdf(x, z);
  if (s > 0) { g = terrain(x, z); k = 'kara'; }
  roadsNear(x, z, (r, i, t, d, ry) => { const w = r.hw + SW[r.cls]; if (d < w && ry <= y + step + (r.br ? 0 : 3)) { const q = ry + (d > r.hw ? .16 : 0); if (q > g) { g = q; k = r.br ? 'köprü' : 'yol'; } } });
  if (roofs) near(x, z, .05, o => { if (o.y1 > y + step || o.noTop) return; const ty = topAt(o, x, z); if (ty > y + step || ty < g) return; const dx = x - o.x, dz = z - o.z; if (o.r ? Math.hypot(dx, dz) < o.r : Math.abs(o.c * dx - o.s * dz) < o.hw && Math.abs(o.s * dx + o.c * dz) < o.hd) { g = ty; k = 'çatı'; } });
  ground.kind = k; return g;
}
