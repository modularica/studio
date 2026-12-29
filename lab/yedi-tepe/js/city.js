// Şehir dokusu: binalar, çatılar, ağaçlar, sokak eşyaları
import * as T from './three.js';
import { buildingMaterial, roofMaterial, U, solidMaterial, CUT_GLSL } from './mat.js';
import { BU, BV, ST, toStreet, fromStreet, streetYaw, massOf } from './terrain.js';
import { X0, Z0, X1, Z1, roads, SW, sdf, terrain, landUse, roadEdge, roadsNear, addBox, addCyl, overlaps, rng, hash2, clamp, lerp, pointOn, sdfGrad, coastPoint, TAU, LU, NX, NZ, CELL, TY } from './core.js';
import { COAST, WALL } from '../data/map.js';

const col = h => new T.Color(h);
const PAL = { apt: ['#e9dfcc', '#f1ead9', '#d9c3a0', '#e6c9a8', '#cfd4d0', '#e8d9c9', '#c9b79c', '#efe6d6', '#d8b48e', '#c8ccd2', '#e3d3b0', '#d9a88a', '#b9c4bd', '#f4efe4', '#dcc7b6', '#c79a7a'].map(col), hist: ['#e7d8bd', '#d8b98e', '#cfa37c', '#e9e1d0', '#c98f74', '#b9c2b6', '#d6c7ab', '#a8b4bd', '#dba98c', '#e8cfa6', '#c4b295', '#b5705a'].map(col), yali: ['#ffffff', '#f7f3e8', '#a63d2f', '#8f2f27', '#f0e2b8', '#d9e4e6', '#f6efe0', '#cfd9c4', '#ead6c2'].map(col), roof: ['#a8553a', '#b5613f', '#9a4a34', '#bd6c48', '#8f4a36', '#a65f45'].map(col), mod: ['#ffffff', '#e9ecee', '#cfd6da', '#d8d2c6', '#f1eee8'].map(col), glass: ['#a9c6d8', '#c9dbe3', '#8fb0c4', '#d5d2c8', '#9fbfba', '#7f9db5'].map(col) };
if (TY) Object.assign(PAL, { apt: ['#ffc940', '#ff9a5c', '#5fd3f0', '#ff9ec4', '#9be87c', '#ffeaa8', '#ff7f8f', '#82b4ff', '#ffffff', '#b9a2ff', '#ffd45e', '#6fe0b8'].map(col), hist: ['#ffcf7d', '#ffa468', '#ffe39a', '#ff8674', '#ffb98c', '#fff2d2', '#ffc13f', '#9fe3c8', '#ffa8b4', '#8fd0ff'].map(col), yali: ['#ffffff', '#fff3cf', '#ff6a55', '#ffd45e', '#a5e8ff', '#ffb3c7', '#c4f2b0'].map(col), roof: ['#ff6a45', '#ff7c4f', '#f2563e', '#ff8a5c', '#e94f3f', '#ff7048'].map(col), mod: ['#ffffff', '#dff3ff', '#ffe9c9', '#d9d4ff', '#fff'].map(col), glass: ['#8fd8ff', '#6fc3ff', '#9ff0ea', '#b8c8ff', '#7ee0d0', '#ffffff'].map(col) });
const PCH = 512, chunks = new Map();
export const chunkOf = (x, z) => { const k = Math.floor((x - X0) / PCH) + ',' + Math.floor((z - Z0) / PCH); let c = chunks.get(k); if (!c) { const [i, j] = k.split(',').map(Number); chunks.set(k, c = { b: [], r: [], t: [], x: X0 + (i + .5) * PCH, z: Z0 + (j + .5) * PCH }); } return c; };
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
export const props = { lamp: [], bench: [], parked: [], ac: [], bin: [], tables: [], moor: [], fisher: [], cats: [], roof: [[], [], []] };
let count = 0;
// yaw: yerel +x cepheye paralel, yerel +z sokağa bakar
function building(x, z, w, d, yaw, floors, layer, color, o = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), g0 = terrain(x, z); let lo = g0, hi = g0;
  for (const [a, b] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) { const h = terrain(x + c * a + s * b, z - s * a + c * b); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const gf = terrain(x + s * d / 2, z + c * d / 2), base = lo - .6, top = Math.max(gf, hi - 1.5) + floors * 3.1 + (o.par ?? .4), H = top - base, seed = hash2(x * 10, z * 10), ch = chunkOf(x, z);
  ch.b.push([x, base, z, w, H, d, yaw, layer, seed, gf - base, o.shop ? 1 : 0, color]);
  const roof = o.roof; if (roof) { ch.r.push([x, top - .05, z, w + .9, roof === 2 ? 1.6 : Math.min(w, d) * .3, d + .9, yaw, PAL.roof[Math.floor(seed * 97) % PAL.roof.length]]); }
  if (TY && !roof && seed < .85) { const k = Math.floor(seed * 31) % 3, u = (seed * 7 % 1 - .5) * (w - 5), t = (seed * 13 % 1 - .5) * (d - 5); props.roof[k].push([x + c * u + s * t, top, z - s * u + c * t, yaw]); } addBox(x, z, w / 2, d / 2, yaw, base - 3, top, roof ? { b: 1, rf: roof === 2 ? 1.6 : Math.min(w, d) * .3 } : { b: 1 }); count++; return top;
}
function fits(x, z, w, d, yaw, pad, lu, edge = .4) {
  const c = Math.cos(yaw), s = Math.sin(yaw); let lo = 1e9, hi = -1e9;
  for (const [a, b] of [[0, 0], [-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5], [0, .5], [0, -.5]]) { const px = x + c * a * w + s * b * d, pz = z - s * a * w + c * b * d; if (sdf(px, pz) < 9 || roadEdge(px, pz) < edge || !lu(landUse(px, pz))) return false; const h = terrain(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return hi - lo < 9 && !overlaps(x, z, w / 2, d / 2, yaw, pad);
}
const URB = t => t <= 2 || t === 10 || t === 9;
function tree(x, z, kind, s, y) { chunkOf(x, z).t.push([x, y ?? terrain(x, z), z, kind, s]); }

export function buildCity(progress) {
  const r = rng(1453);
  // 1) ana cadde cepheleri
  for (const rd of roads) {
    if (rd.br || rd.cls === 3) continue; const off = rd.hw + SW[rd.cls] + .5, P = {};
    for (const side of [-1, 1]) { let s = 9; while (s < rd.len - 9) {
      const ist = rd.cls === 0, w = ist ? 11 + r() * 7 : 11 + r() * 8, d = ist ? 14 : 11 + r() * 4; pointOn(rd, s + w / 2, P); const nx = -P.dz * side, nz = P.dx * side, x = P.x + nx * (off + d / 2), z = P.z + nz * (off + d / 2), yaw = Math.atan2(-nx, -nz), t = landUse(x, z);
      if (s + w < rd.len - 6 && URB(t) && fits(x, z, w, d, yaw, -.35, URB, .1)) {
        const h = hash2(x * 3, z * 3), hist = t === 1 || ist; let fl, lay, pal = PAL.apt, roof = 0;
        if (t === 10 || t === 9) { fl = 2 + Math.floor(h * 2); lay = 3; pal = PAL.yali; roof = 1; if (r() < .35) { s += w; continue; } }
        else if (t === 2) { const tall = h < .22; fl = tall ? 16 + Math.floor(r() * 24) : 8 + Math.floor(h * 6); lay = tall ? 4 : h > .6 ? 5 : 1; pal = tall ? PAL.glass : PAL.mod; }
        else if (hist) { fl = ist ? 4 + Math.floor(h * 3) : 3 + Math.floor(h * 2.6); lay = h < (ist ? 1 : .55) ? 2 : 0; pal = PAL.hist; roof = h > .35 ? 1 : 0; }
        else { fl = 5 + Math.floor(h * 4); lay = h < .5 ? 1 : h < .8 ? 0 : 5; roof = h > .3 && h < .8 ? 1 : 0; }
        building(x, z, w, d, yaw, fl, lay, pal[Math.floor(r() * pal.length)], { shop: t !== 9 && t !== 10 && !(t === 2 && h < .22), roof }); s += w + (r() < .1 ? 3 : .02);
      } else s += 5;
    } }
    // lamba ve ağaç
    if (rd.cls) for (let s = 15; s < rd.len - 10; s += 30) for (const sd of [-1, 1]) { pointOn(rd, s, P); const o = (rd.hw + .9) * sd; props.lamp.push([P.x - P.dz * o, P.y + .15, P.z + P.dx * o, Math.atan2(P.dz * sd, -P.dx * sd)]); if (rd.cls < 3 && r() < .6) { pointOn(rd, s + 11, P); const q = (rd.hw + SW[rd.cls] - .7) * sd, tx = P.x - P.dz * q, tz = P.z + P.dx * q; if (sdf(tx, tz) > 3) tree(tx, tz, 0, .75 + r() * .4, P.y); } }
  }
  progress(.35);
  // 2) ada içi parseller
  const R = Math.hypot(X1 - X0, Z1 - Z0) / 2, mx = (X0 + X1) / 2, mz = (Z0 + Z1) / 2;
  for (let m = 0; m < 3; m++) {
    const [cu, cv] = toStreet(mx, mz, m);
    for (let iu = Math.floor((cu - R) / BU); iu < (cu + R) / BU; iu++) for (let iv = Math.floor((cv - R) / BV); iv < (cv + R) / BV; iv++) {
      const C = fromStreet((iu + .5) * BU, (iv + .5) * BV, m); if (C.x < X0 || C.x > X1 || C.z < Z0 || C.z > Z1 || massOf(C.x, C.z) !== m) continue; const sd = sdf(C.x, C.z); if (sd < -40) continue; const t = landUse(C.x, C.z);
      const q = rng((iu * 73856093) ^ (iv * 19349663) ^ m); const row = [];
      for (const sv of [-1, 1]) {
        let u = iu * BU + ST + .2; const uEnd = (iu + 1) * BU - ST - .2;
        while (u < uEnd - 8) {
          let w = t === 10 ? 11 + q() * 5 : t === 2 ? 17 + q() * 8 : 11.5 + q() * 5; if (uEnd - u - w < 9) w = uEnd - u; const d = t === 10 ? 11 + q() * 2 : 14.5 + q() * 2.5, v = (iv + .5) * BV + sv * (BV / 2 - ST - .2 - d / 2), uc = u + w / 2; const p = fromStreet(uc, v, m), yaw = streetYaw(uc, v, m) + (sv < 0 ? Math.PI : 0); u += w;
          const lu = landUse(p.x, p.z); if (!URB(lu) || lu === 9) { continue; } const h = q();
          if (lu === 10 && h < .5) { if (q() < .8) tree(p.x, p.z, q() < .3 ? 1 : q() < .3 ? 3 : 0, .8 + q() * .5); continue; }
          if (h > .965 && lu !== 2) { tree(p.x, p.z, 0, 1 + q() * .3); continue; }
          const ww = w - (lu === 10 ? 4 : lu === 2 ? 5 : .04); if (!fits(p.x, p.z, ww, d, yaw, -.6, URB)) { if (sdf(p.x, p.z) > 14 && roadEdge(p.x, p.z) > 2 && !overlaps(p.x, p.z, 2, 2, 0, .5) && q() < .7) tree(p.x, p.z, 0, .7 + q() * .5); continue; }
          let fl, lay, pal = PAL.apt, roof = 0, shop = q() < .22;
          if (lu === 2) { const tall = h < .2; fl = tall ? 14 + Math.floor(q() * 26) : 7 + Math.floor(q() * 7); lay = tall ? 4 : q() < .5 ? 5 : 1; pal = tall ? PAL.glass : PAL.mod; shop = shop && !tall; }
          else if (lu === 1) { fl = 2 + Math.floor(q() * 3.4); lay = q() < .3 ? 2 : q() < .22 ? 3 : 0; pal = lay === 3 ? PAL.yali : PAL.hist; roof = q() < .82 ? 1 : 0; }
          else if (lu === 10) { fl = 2 + (q() < .4 ? 1 : 0); lay = q() < .5 ? 3 : 0; pal = PAL.yali; roof = 1; shop = false; }
          else { fl = 3 + Math.floor(q() * 4.2); lay = q() < .42 ? 1 : q() < .75 ? 0 : 5; roof = q() < .62 ? 1 : 0; }
          building(p.x, p.z, ww, d, yaw, fl, lay, pal[Math.floor(q() * pal.length)], { shop, roof });
        }
        if (TY && URB(t)) for (let k = 0; k < 4; k++) if (q() < .62) { const uu = iu * BU + 7 + k * 17 + q() * 6, vv = (iv + (sv < 0 ? 0 : 1)) * BV - sv * 3.55, p = fromStreet(uu, vv, m); if (sdf(p.x, p.z) > 9 && roadEdge(p.x, p.z) > 1.5 && URB(landUse(p.x, p.z))) tree(p.x, p.z, q() < .12 ? 3 : 0, .5 + q() * .16); }
        // park halindeki araçlar
        if (URB(t)) for (let k = 0; k < 4; k++) if (q() < .55) { const uu = iu * BU + 8 + k * 15 + q() * 5, vv = (iv + (sv < 0 ? 0 : 1)) * BV - sv * 1.75, p = fromStreet(uu, vv, m); if (sdf(p.x, p.z) > 9 && roadEdge(p.x, p.z) > 2.5 && URB(landUse(p.x, p.z)) && landUse(p.x, p.z) !== 9) props.parked.push([p.x, p.z, streetYaw(uu, vv, m) + Math.PI / 2 + (sv < 0 ? Math.PI : 0), q()]); }
      }
    }
    progress(.35 + (m + 1) * .15);
  }
  // 3) yalılar: Boğaz kıyısı
  for (const line of COAST) { let acc = 0; for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i]; acc += Math.hypot(bx - ax, bz - az); if (acc < 15) continue; const g = sdfGrad(bx, bz), w = 11 + hash2(bx, bz) * 8, d = 11, x = bx + g.x * (d / 2 + 2.6), z = bz + g.z * (d / 2 + 2.6);
    if (landUse(bx + g.x * 14, bz + g.z * 14) !== 9 || hash2(bz, bx) < .3) { acc = 6; continue; } const yaw = Math.atan2(-g.x, -g.z); const c = Math.cos(yaw), s = Math.sin(yaw); let ok = !overlaps(x, z, w / 2, d / 2, yaw, .8); for (const a of [-.5, 0, .5]) { const px = x + c * a * w - s * d * .5, pz = z - s * a * w - c * d * .5; if (roadEdge(px, pz) < .3) ok = false; const fx = x + c * a * w + s * d * .5, fz = z - s * a * w + c * d * .5; if (sdf(fx, fz) < .8) ok = false; }
    if (ok) { building(x, z, w, d, yaw, 2 + (hash2(bx, 9) < .4 ? 1 : 0), 3, PAL.yali[Math.floor(hash2(bx, bz + 5) * PAL.yali.length)], { roof: 1 }); acc = -w * .6; } else acc = 4;
  } }
  // 4) ağaçlar: park, koru, mezarlık + rıhtım
  const q = rng(88); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) {
    const t = LU[j * NX + i]; if (t === 255 || t === 6 || t === 7 || t < 3 || t === 5) continue; const dens = { 3: .85, 4: 2.3, 8: 1.7, 9: .4, 10: .7 }[t] || 0; let n = Math.floor(dens + q());
    while (n--) { const x = X0 + (i + q() - .5) * CELL, z = Z0 + (j + q() - .5) * CELL; if (sdf(x, z) < 5 || roadEdge(x, z) < 1 || overlaps(x, z, 1.6, 1.6, 0, .4)) continue; const k = t === 8 ? (q() < .85 ? 1 : 0) : t === 4 ? (q() < .3 ? 2 : q() < .16 ? 3 : q() < .15 ? 1 : 0) : q() < .16 ? 3 : q() < .25 ? 2 : q() < .12 ? 1 : 0; tree(x, z, k, .8 + q() * .6); }
  }
  // 5) rıhtım: bank, lamba, bağlı tekneler
  for (const line of COAST) { let a = 0; for (let i = 1; i < line.length; i++) { a += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); if (a < 22) continue; a = 0; const [x, z] = line[i]; if (Math.abs(x) > 4200 || x < X0 + 20 || x > X1 - 20 || z < Z0 + 20 || z > Z1 - 20) continue; const g = sdfGrad(x, z), yaw = Math.atan2(-g.x, -g.z), px = x + g.x * 5.6, pz = z + g.z * 5.6, h = hash2(x, z); if (roadEdge(px, pz) > 1 && !overlaps(px, pz, .8, .8, 0)) { props.lamp.push([px, Math.max(1.4, terrain(px, pz)), pz, yaw + Math.PI, 1]); if (h < .55) { const bx = px + g.z * 6, bz = pz - g.x * 6; if (sdf(bx, bz) > 4 && !overlaps(bx, bz, 1, 1, 0)) props.bench.push([bx, Math.max(1.4, terrain(bx, bz)), bz, yaw]); } } if (h > .62 && x > -1400) props.moor.push([x - g.x * 4.6, z - g.z * 4.6, yaw + Math.PI / 2 + (h > .8 ? Math.PI : 0), h]); } }
  // başka bir yolun asfaltına düşen ağaç ve lambaları kaldır
  const onRoad = (x, z, y, m) => { let h = false; roadsNear(x, z, (r, i, t, d, ry) => { if (d < r.hw + m && Math.abs(ry - y) < 4) h = true; }); return h; };
  for (const c of chunks.values()) c.t = c.t.filter(t => !onRoad(t[0], t[2], t[1], (TY ? (t[3] !== 2 && t[4] < 1.1 ? 1.25 : .45) : .32) * t[4] + .1)); props.lamp = props.lamp.filter(l => !onRoad(l[0], l[2], l[1], .3));
  // ağaç gövdeleri, lambalar, banklar, çatı eşyası: içinden geçilmez
  for (const c of chunks.values()) for (const t of c.t) { const s = t[4], k = t[3]; addCyl(t[0], t[2], k === 1 ? (TY ? 1.15 : .55) * s : TY ? (k !== 2 && s < 1.1 ? 1.25 : .45) * s : .32 * s, t[1] - 1, t[1] + (TY ? 5 : 4) * s, { noTop: 1, thin: 1 }); }
  for (const l of props.lamp) addCyl(l[0], l[2], .16, l[1] - .3, l[1] + 6.6, { noTop: 1, thin: 1 });
  for (const b of props.bench) addBox(b[0], b[2], .88, .34, b[3], b[1] - .3, b[1] + 1, { noTop: 1, thin: 1 });
  props.roof.forEach((L, k) => { for (const b of L) k === 0 ? addCyl(b[0], b[2], 1.4, b[1] - .2, b[1] + 2.8, { thin: 1 }) : k === 1 ? addBox(b[0], b[2], 2.5, .85, b[3], b[1] - .2, b[1] + 1.5, { thin: 1 }) : addCyl(b[0], b[2], 1.7, b[1] - .2, b[1] + 2.8, { noTop: 1, thin: 1 }); });
  return { count, trees: [...chunks.values()].reduce((a, c) => a + c.t.length, 0), props };
}
// ---------------- Çizim
export function makeCityMeshes(scene, q) {
  const bg = new T.BoxGeometry(1, 1, 1); bg.translate(0, .5, 0); { const I = bg.index.array, keep = []; for (let f = 0; f < 6; f++) if (f !== 3) for (let k = 0; k < 6; k++) keep.push(I[f * 6 + k]); bg.setIndex(keep); }
  const rg = new T.BufferGeometry(); { const p = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5], [-.22, 1, 0], [.22, 1, 0]], F = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4]], P = []; for (const f of F) for (const i of f) P.push(...p[i]); rg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); rg.computeVertexNormals(); }
  const bm = buildingMaterial(), rm = roofMaterial(), out = [];
  for (const c of chunks.values()) {
    if (c.b.length) {
      const g = bg.clone(), n = c.b.length, a = new Float32Array(n * 4), im = new T.InstancedMesh(g, bm, n); c.b.forEach((b, i) => { M.compose(V.set(b[0], b[1], b[2]), Q.setFromEuler(E.set(0, b[6], 0)), S.set(b[3], b[4], b[5])); im.setMatrixAt(i, M); im.setColorAt(i, b[11]); a.set([b[7], b[8], b[9], b[10]], i * 4); }); g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); c.mb = im; out.push(im);
    }
    if (c.r.length) { const im = new T.InstancedMesh(rg, rm, c.r.length); c.r.forEach((b, i) => { M.compose(V.set(b[0], b[1], b[2]), Q.setFromEuler(E.set(0, b[6] + (b[3] < b[5] ? Math.PI / 2 : 0), 0)), b[3] < b[5] ? S.set(b[5], b[4], b[3]) : S.set(b[3], b[4], b[5])); im.setMatrixAt(i, M); im.setColorAt(i, b[7]); }); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); c.mr = im; }
  }
  // uzak görünüm: 32 m'lik kümeler tek kutu
  for (const c of chunks.values()) { if (!c.mb) continue; const cl = new Map(); for (const b of c.b) { const k = Math.floor(b[0] / 34) * 9999 + Math.floor(b[2] / 34); let q = cl.get(k); if (!q) cl.set(k, q = { A: 0, x: 0, z: 0, h: 0, y: 1e9, b, r: 0, n: 0 }); const a = b[3] * b[5]; q.A += a; q.x += b[0] * a; q.z += b[2] * a; q.h += (b[1] + b[4]) * a; q.y = Math.min(q.y, b[1]); q.n++; if (b[4] > q.b[4]) q.b = b; if (b[7] === 4 || b[4] > 45) q.big = 1; }
    const L = []; for (const k of cl.values()) { if (k.big) { L.push([k.b[0], k.b[1], k.b[2], k.b[3], k.b[4], k.b[5], k.b[6], k.b, 0]); continue; } const s = Math.sqrt(k.A), w = Math.min(s * 1.25, 34), d = k.A / w * 1.08; L.push([k.x / k.A, k.y, k.z / k.A, w, k.h / k.A - k.y + .8, d, k.b[6], k.b, 2]); }
    const n = L.length, g = bg.clone(), a = new Float32Array(n * 4), im = new T.InstancedMesh(g, bm, n); L.forEach((b, i) => { M.compose(V.set(b[0], b[1], b[2]), Q.setFromEuler(E.set(0, b[6], 0)), S.set(b[3], b[4], b[5])); im.setMatrixAt(i, M); im.setColorAt(i, b[7][11]); a.set([b[7][7], b[7][8], b[7][9], b[8] && c.r.length > c.b.length * .3 ? 2 : 0], i * 4); }); g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4)); im.computeBoundingSphere(); im.visible = false; scene.add(im); c.mf = im; }
  const tr = makeTrees(scene, q); tr.lod = (x, y, z, D) => { for (const c of chunks.values()) { if (!c.mb) continue; const n = Math.max(0, Math.hypot(c.x - x, c.z - z, y * .8) - 256) < D * (c.near ? 1.08 : 1); if (n === c.near) continue; c.near = n; c.mb.visible = n; if (c.mr) c.mr.visible = n; c.mf.visible = !n; } }; return tr;
}
// ---- Ağaçlar: yaprak kümeleri (yakın), çapraz kart (uzak)
function leafTexture() {
  const N = 256, c = document.createElement('canvas'); c.width = N * 4; c.height = N; const g = c.getContext('2d'), r = rng(3);
  for (let k = 0; k < 4; k++) { g.save(); g.beginPath(); g.rect(k * N, 0, N, N); g.clip(); // 0 yaprak kümesi, 1 geniş taç, 2 selvi, 3 fıstık çamı
    const put = (x, y, s, l) => { g.save(); g.translate(k * N + x, y); g.rotate(r() * 7); g.fillStyle = `hsl(${78 + r() * 22} ${30 + r() * 18}% ${l}%)`; g.beginPath(); g.ellipse(0, 0, s, s * .46, 0, 0, 7); g.fill(); g.restore(); };
    if (k === 0) for (let i = 0; i < 420; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 112; put(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 9 + r() * 8, 34 + r() * 34); }
    if (k === 1) { g.fillStyle = '#4b3b2c'; g.fillRect(k * N + 121, 170, 14, 86); const B = []; for (let i = 0; i < 9; i++) B.push([60 + r() * 136, 40 + r() * 105, 34 + r() * 26]); for (let i = 0; i < 1500; i++) { const b = B[i % 9], a = r() * TAU, d = Math.sqrt(r()) * b[2], x = b[0] + Math.cos(a) * d, y = b[1] + Math.sin(a) * d * .85; put(x, y, 5 + r() * 5, clamp(58 - (y - b[1]) / b[2] * 14 - y * .06 + r() * 12, 18, 74)); } }
    if (k === 2) for (let i = 0; i < 1500; i++) { const y = 6 + r() * 246, w = 34 * Math.pow(Math.sin(Math.min(1, (y + 8) / 235) * Math.PI * .62), .8), x = 128 + (r() - .5) * 2 * w * (.8 + r() * .3); put(x, y, 4 + r() * 5, 24 + (x - 100) * .22 + r() * 16); }
    if (k === 3) { g.fillStyle = '#6b4a36'; g.beginPath(); g.moveTo(k * N + 120, 256); g.lineTo(k * N + 124, 90); g.lineTo(k * N + 134, 90); g.lineTo(k * N + 137, 256); g.fill(); for (let i = 0; i < 1500; i++) { const a = r() * TAU, d = Math.sqrt(r()), x = 128 + Math.cos(a) * d * 118, y = 64 + Math.sin(a) * d * 40 - (1 - Math.abs(x - 128) / 120) * 12; put(x, y, 4 + r() * 5, clamp(54 - (y - 40) * .42 + r() * 12, 16, 66)); } }
    g.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const TK = [{ h: 9, w: 8.4, c: ['#ffffff', '#e8f0d8', '#fff6d8'] }, { h: 11, w: 5.6, c: ['#cfe0d0', '#dfe8d8'] }, { h: 10.5, w: 10, c: ['#e0ead6', '#ffffff'] }, { h: 6.4, w: 6.6, c: ['#ff9fd0', '#f7b0d8'] }];
export const NEAR_T = 170;
// Oyuncak ağaçlar: düz yüzlü toplar ve koniler
function toyTrees(scene) {
  const NR = 230, C = [['#6fd44f', '#8be35c', '#57c24a', '#a4e85f'], ['#35a862', '#2f9a58', '#47b970'], ['#5cc465', '#49b25a'], ['#ff8fd0', '#ff74bf', '#ffa8dc']].map(a => a.map(col)), list = []; const merge = parts => { const P = [], I = [], K = []; for (const [g0, x, y, z, sx, sy, sz, k] of parts) { const g = g0.toNonIndexed ? (g0.index ? g0.toNonIndexed() : g0) : g0, p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) * sx + x, p.getY(i) * sy + y, p.getZ(i) * sz + z); K.push(k); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 1)); g.computeVertexNormals(); return g; };
  const ico = new T.IcosahedronGeometry(1, 1), ic0 = new T.IcosahedronGeometry(1, 0), cone = new T.ConeGeometry(1, 1, 7), cyl = new T.CylinderGeometry(.8, 1, 1, 6);
  const near = [merge([[cyl, 0, 1.3, 0, .42, 2.6, .42, 0], [ico, 0, 4.6, 0, 2.7, 2.5, 2.7, 1], [ico, 1.5, 3.7, .7, 1.7, 1.5, 1.7, .93], [ico, -1.3, 3.9, -.9, 1.8, 1.6, 1.8, .97], [ic0, .3, 6.6, -.3, 1.5, 1.3, 1.5, 1.08]]), merge([[cyl, 0, .6, 0, .32, 1.2, .32, 0], [cone, 0, 3, 0, 1.7, 4.2, 1.7, .92], [cone, 0, 5.4, 0, 1.4, 4, 1.4, 1], [cone, 0, 7.8, 0, 1.0, 3.6, 1.0, 1.08]]), merge([[cyl, 0, 2.6, 0, .36, 5.2, .36, 0], [ico, 0, 6.4, 0, 3.6, 1.25, 3.6, 1], [ico, .4, 7.3, 0, 2.3, .95, 2.3, 1.08]]), merge([[cyl, 0, 1, 0, .3, 2, .3, 0], [ico, 0, 3.5, 0, 2.1, 1.9, 2.1, 1], [ic0, 1, 2.9, .6, 1.3, 1.1, 1.3, .92], [ic0, -.8, 4.4, -.5, 1.3, 1.1, 1.3, 1.07]])];
  const far = [merge([[ic0, 0, 4.4, 0, 2.9, 3.0, 2.9, 1]]), merge([[new T.ConeGeometry(1, 1, 5), 0, 5, 0, 1.7, 9.4, 1.7, 1]]), merge([[ic0, 0, 6.2, 0, 3.6, 1.7, 3.6, 1]]), merge([[ic0, 0, 3.4, 0, 2.2, 2.4, 2.2, 1]])];
  const mk = fr => { const m = new T.MeshStandardMaterial({ roughness: 1, flatShading: true }); m.onBeforeCompile = s => { s.uniforms.uC = U.cam; s.uniforms.uTime = U.time; s.uniforms.uPl = U.pl; s.uniforms.uCut = U.cut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;uniform vec3 uPl;attribute float aK;varying float vK;varying vec3 vWp;').replace('#include <begin_vertex>', fr ? `vec3 transformed=position;vK=aK;if(distance(uPl.xz,instanceMatrix[3].xz)<${NR}.)transformed*=0.;vWp=(instanceMatrix*vec4(transformed,1.)).xyz;` : 'vec3 transformed=position;vK=aK;transformed.xz+=sin(uTime*1.6+instanceMatrix[3].x)*.012*position.y*vec2(1.,.6);vWp=(instanceMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;varying vec3 vWp;\n' + CUT_GLSL).replace('#include <color_fragment>', 'cutaway(vWp);diffuseColor.rgb=vK<.5?vec3(.42,.20,.09):vColor*vK;'); }; m.customProgramCacheKey = () => 'toyagac' + fr; return m; }; const nm = mk(false), fm = mk(true);
  for (const c of chunks.values()) { if (!c.t.length) continue; for (let k = 0; k < 4; k++) { const L = c.t.filter(t => t[3] === k); if (!L.length) continue; const im = new T.InstancedMesh(far[k], fm, L.length); L.forEach((t, i) => { t.yaw = hash2(t[0], t[2]) * 6; t.c = C[k][Math.floor(hash2(t[2], t[0]) * C[k].length)]; M.compose(V.set(t[0], t[1] - .1, t[2]), Q.setFromEuler(E.set(0, t.yaw, 0)), S.set(t[4], t[4], t[4])); im.setMatrixAt(i, M); im.setColorAt(i, t.c); }); im.computeBoundingSphere(); scene.add(im); } }
  const CAP = [700, 420, 420, 260], pools = near.map((g, k) => { const im = new T.InstancedMesh(g, nm, CAP[k]); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.setColorAt(0, C[k][0]); scene.add(im); return im; });
  return { update(x, z) { const n = [0, 0, 0, 0]; for (const c of chunks.values()) { if (Math.abs(c.x - x) > PCH / 2 + NR || Math.abs(c.z - z) > PCH / 2 + NR) continue; for (const t of c.t) { const k = t[3]; if (n[k] >= CAP[k] || Math.hypot(t[0] - x, t[2] - z) >= NR + 14) continue; M.compose(V.set(t[0], t[1] - .1, t[2]), Q.setFromEuler(E.set(0, t.yaw, 0)), S.set(t[4], t[4], t[4])); pools[k].setMatrixAt(n[k], M); pools[k].setColorAt(n[k]++, t.c); } } pools.forEach((p, k) => { p.count = n[k]; p.instanceMatrix.needsUpdate = true; p.instanceColor.needsUpdate = true; }); } };
}
function makeTrees(scene, q) {
  if (TY) return toyTrees(scene);
  const tex = leafTexture(), un = { uC: U.cam, uTime: U.time };
  const mk = nearM => { const m = new T.MeshStandardMaterial({ map: tex, alphaTest: .42, side: T.DoubleSide, roughness: .9, envMapIntensity: .6 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uC;uniform float uTime;attribute vec4 iT;attribute vec3 aN;varying vec3 vTi;').replace('#include <beginnormal_vertex>', nearM ? 'vec3 objectNormal=aN;' : 'vec3 objectNormal=normalize(vec3(position.x*1.2,.75,position.z*1.2));')
        .replace('#include <begin_vertex>', nearM ? 'vec3 transformed=position;vTi=instanceColor;transformed.xz+=sin(uTime*1.3+instanceMatrix[3].x+position.y*.6+position.x)*.018*max(position.y-.2,0.)*vec2(1.,.6);' : `vec3 transformed=position;vTi=instanceColor;float dd=distance(uC.xz,instanceMatrix[3].xz);if(dd<${NEAR_T}.)transformed*=0.;`)
        .replace('#include <uv_vertex>', nearM ? '#include <uv_vertex>' : '#include <uv_vertex>\nvMapUv=vec2((uv.x+iT.x)*.25,uv.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTi;').replace('#include <color_fragment>', '').replace('#include <map_fragment>', `#include <map_fragment>\n${nearM ? '' : 'diffuseColor.rgb*=.66;'}float pk=step(1.35,vTi.r/max(vTi.g,.01));diffuseColor.rgb=mix(diffuseColor.rgb*vTi*.5,vTi*(.22+dot(diffuseColor.rgb,vec3(.8))),pk);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;'); };
    m.customProgramCacheKey = () => 'agac' + nearM; return m; };
  // uzak
  const cg = new T.BufferGeometry(); { const P = [], N = [], Uv = [], I = []; for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2 + .4, c = Math.cos(a) / 2, s = Math.sin(a) / 2, b = k * 4; P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); Uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) N.push(0, 1, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } cg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); cg.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); cg.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); cg.setIndex(I); }
  const fm = mk(false), C = TK.map(k => k.c.map(col)); const list = [];
  for (const c of chunks.values()) { const n = c.t.length; if (!n) continue; const g = cg.clone(), a = new Float32Array(n * 4), im = new T.InstancedMesh(g, fm, n); c.t.forEach((t, i) => { const K = TK[t[3]], s = t[4], yaw = hash2(t[0], t[2]) * 6; M.compose(V.set(t[0], t[1] - .1, t[2]), Q.setFromEuler(E.set(0, yaw, 0)), S.set(K.w * s, K.h * s, K.w * s)); im.setMatrixAt(i, M); const cc = C[t[3]]; im.setColorAt(i, cc[i % cc.length]); a[i * 4] = [1, 2, 3, 1][t[3]]; t.c = cc[i % cc.length]; t.yaw = yaw; list.push(t); }); g.setAttribute('iT', new T.InstancedBufferAttribute(a, 4)); im.computeBoundingSphere(); scene.add(im); c.mt = im; }
  // yakın: gövde + küme kartları
  const nm = mk(true), pools = TK.map((K, k) => {
    const P = [], N = [], Uv = [], I = [], r = rng(50 + k); const quad = (c, n, up, sz, ph) => { const x = new T.Vector3().crossVectors(up, n).normalize(), y = new T.Vector3().crossVectors(n, x), b = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c.x + (x.x * u + y.x * v) * sz, c.y + (x.y * u + y.y * v) * sz, c.z + (x.z * u + y.z * v) * sz); N.push(ph.x, ph.y, ph.z); Uv.push((u * .5 + .5) * .25, v * .5 + .5); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    const H = K.h, W = K.w, n = [34, 26, 26, 22][k]; for (let i = 0; i < n; i++) { const a = i * 2.4, t = (i + .5) / n; let c, sz, ph; if (k === 1) { const y = .06 + t * .9, rr = W * .13 * Math.pow(Math.sin(Math.min(1, (1 - y) * 1.15) * 1.9), .8); c = new T.Vector3(Math.cos(a) * rr, y * H, Math.sin(a) * rr); sz = W * .17; ph = new T.Vector3(Math.cos(a), .25, Math.sin(a)); } else { const lo = k === 2 ? .68 : k === 3 ? .34 : .34, th = Math.acos(1 - 1.75 * t), rr = Math.sin(th) * W * .36, yy = Math.cos(th); c = new T.Vector3(Math.cos(a) * rr, H * (lo + (1 - lo) * .46 * (1 + yy * (k === 2 ? .55 : .85))), Math.sin(a) * rr); sz = W * (.17 + r() * .06); ph = new T.Vector3(Math.cos(a) * Math.sin(th), .35 + yy * .8, Math.sin(a) * Math.sin(th)); } ph.normalize(); const nr = new T.Vector3(ph.x + r() - .5, ph.y + r() - .5, ph.z + r() - .5).normalize(); quad(c, nr, Math.abs(nr.y) > .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), sz, ph); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aN', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); g.setIndex(I);
    const im = new T.InstancedMesh(g, nm, 260); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.setColorAt(0, C[k][0]); scene.add(im); im.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, alphaTest: .4 }); return im;
  });
  const tg = new T.CylinderGeometry(.11, .24, 1, 7, 1, true); tg.translate(0, .5, 0); const tr = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ color: '#5d4b3b', roughness: 1 }), 900); tr.count = 0; tr.frustumCulled = false; tr.castShadow = true; scene.add(tr);
  return { update(x, z) {
    const n = [0, 0, 0, 0]; let tn = 0; for (const c of chunks.values()) { if (Math.abs(c.x - x) > PCH / 2 + NEAR_T || Math.abs(c.z - z) > PCH / 2 + NEAR_T) continue; for (const t of c.t) { const d = Math.hypot(t[0] - x, t[2] - z); if (d >= NEAR_T + 12) continue; const k = t[3], s = t[4]; if (n[k] < 260) { M.compose(V.set(t[0], t[1] - .1, t[2]), Q.setFromEuler(E.set(0, t.yaw, 0)), S.set(s, s, s)); pools[k].setMatrixAt(n[k], M); pools[k].setColorAt(n[k]++, t.c); if (tn < 900 && k !== 1) { const hh = [.5, 0, .8, .45][k] * TK[k].h; M.compose(V, Q, S.set(s * (k === 3 ? .7 : 1.15), s * hh, s * (k === 3 ? .7 : 1.15))); tr.setMatrixAt(tn++, M); } } } }
    pools.forEach((p, k) => { p.count = n[k]; p.instanceMatrix.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true; }); tr.count = tn; tr.instanceMatrix.needsUpdate = true;
  } };
}
