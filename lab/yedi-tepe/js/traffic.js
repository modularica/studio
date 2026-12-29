// Araç sahnesi: örneklenmiş otomobiller, trafik yapay zekâsı, park halindekiler, gemi trafiği, martılar
import * as T from './three.js';
import { solidMaterial, U } from './mat.js';
import { CARS, wheelGeo } from './vehicles.js';
import { roads, nodes, pointOn, rng, clamp, lerp, damp, angDiff, sdf, TAU, SW, hash2, ground, coastPoint, terrain } from './core.js';
const M = new T.Matrix4(), M2 = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), V = new T.Vector3(), S1 = new T.Vector3(1, 1, 1), S = new T.Vector3(), C = new T.Color();
export function makeCars(scene, max) {
  const mat = solidMaterial({ phys: true }), wm = solidMaterial({}), P = {}, WMAX = max * 4;
  for (const k in CARS) { const im = new T.InstancedMesh(CARS[k].geo(), mat, max); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.setColorAt(0, C.set('#fff')); im.instanceColor.setUsage(T.DynamicDrawUsage); scene.add(im); P[k] = im; }
  const wh = new T.InstancedMesh(wheelGeo(), wm, WMAX); wh.count = 0; wh.frustumCulled = false; scene.add(wh);
  const n = {}; let w = 0; const api = {
    begin() { for (const k in P) n[k] = 0; w = 0; },
    // c: {kind,x,y,z,yaw,pitch,roll,steer,spin,color}
    put(c, wheels = true) { const im = P[c.kind], d = CARS[c.kind]; if (n[c.kind] >= max) return; M.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.pitch || 0, c.yaw, c.roll || 0)), S1); im.setMatrixAt(n[c.kind], M); im.setColorAt(n[c.kind]++, C.set(c.color)); if (!wheels) return; for (let i = 0; i < 4 && w < WMAX; i++) { const s = i & 1 ? 1 : -1, z = d.ax[i >> 1]; Q2.setFromEuler(E.set(c.spin || 0, (i > 1 ? c.steer || 0 : 0) + (s < 0 ? Math.PI : 0), 0)); if (s < 0) Q2.setFromEuler(E.set(-(c.spin || 0), (i > 1 ? c.steer || 0 : 0) + Math.PI, 0)); M2.compose(V.set(s * d.tw, d.wr, z), Q2, S.set(1, d.wr, d.wr)); wh.setMatrixAt(w++, M2.premultiply(M)); } },
    end() { for (const k in P) { P[k].count = n[k]; P[k].instanceMatrix.needsUpdate = true; P[k].instanceColor.needsUpdate = true; } wh.count = w; wh.instanceMatrix.needsUpdate = true; }
  }; return api;
}
const KIND = ['sedan', 'taxi', 'hatch', 'sedan', 'taxi', 'hatch', 'minibus', 'sedan', 'taxi', 'bus'];
export function makeTraffic(want) {
  const r = rng(34), L = [], P = {}, pick = a => a[Math.floor(r() * a.length)], drive = roads.filter(q => q.cls > 0);
  const off = (rd, lane) => rd.cls === 3 ? 1.9 + lane * 3.1 : rd.cls === 2 ? 1.75 + lane * 3.1 : 2.1; const vmax = { 3: 19, 2: 11.5, 1: 8 };
  function next(c) { const nd = c.dir > 0 ? c.rd.b : c.rd.a; pointOn(c.rd, c.dir > 0 ? c.rd.len : 0, P); const hx = P.dx * c.dir, hz = P.dz * c.dir, op = []; for (const q of nodes[nd]) { if (q.cls === 0) continue; for (const d of [1, -1]) { if ((d > 0 ? q.a : q.b) !== nd || (q === c.rd && q.a !== q.b)) continue; pointOn(q, d > 0 ? 0 : q.len, P); const dot = (P.dx * hx + P.dz * hz) * d; if (dot > -.75) op.push([q, d, dot + (q.cls === c.rd.cls ? .5 : 0) + r() * 1.1]); } } if (!op.length) { c.dir *= -1; return; } op.sort((a, b) => b[2] - a[2]); c.rd = op[0][0]; c.dir = op[0][1]; c.s = c.dir > 0 ? 0 : c.rd.len; c.lane = Math.min(c.lane, c.rd.cls === 1 ? 0 : c.rd.cls === 2 ? 1 : 2); }
  const place = (c, o) => { pointOn(c.rd, c.s, P); const q = off(c.rd, c.lane); o.x = P.x - P.dz * q * c.dir; o.z = P.z + P.dx * q * c.dir; o.y = P.y + .03; o.yaw = Math.atan2(P.dx * c.dir, P.dz * c.dir); return o; }; const o = {};
  const near = []; // her karede yakındaki yollar
  let tick = 0; const api = { L, want, spawnAt(kind, x, z) { },
    update(dt, px, pz, obs) {
      if ((tick -= dt) < 0) { tick = .7; near.length = 0; for (const q of drive) { for (let i = 0; i < q.n; i += 2) { const d = Math.hypot(q.p[i * 3] - px, q.p[i * 3 + 2] - pz); if (d < 330) { near.push([q, q.s[i], d]); if (q.len < 80) break; } } } }
      let t = 0; while (L.length < api.want && near.length && t++ < 3) { const [q, s, d] = pick(near); if (d < (L.length < api.want * .6 ? 30 : 130)) continue; const kind = pick(KIND); if (kind === 'bus' && q.cls === 1) continue; const c = { rd: q, s, dir: r() < .5 ? 1 : -1, lane: q.cls === 1 ? 0 : Math.floor(r() * (q.cls === 2 ? 2 : 3)), v: vmax[q.cls] * .6, kind, color: pick(CARS[kind].cols), spin: 0, k: .8 + r() * .35 }; place(c, c); if (L.some(e => Math.hypot(e.x - c.x, e.z - c.z) < 11)) continue; L.push(c); }
      for (let i = L.length - 1; i >= 0; i--) {
        const c = L[i], d = Math.hypot(c.x - px, c.z - pz); if (d > 420 || L.length > api.want + 3) { L.splice(i, 1); continue; }
        const D = CARS[c.kind]; let vt = vmax[c.rd.cls] * c.k; const toEnd = c.dir > 0 ? c.rd.len - c.s : c.s; if (toEnd < 16 && c.rd.cls < 3) vt = Math.min(vt, 5.5); const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
        const chk = (x, z, hl, v) => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx), gap = f - D.hl - hl; if (f > 0 && l < 1.7 && gap < 5 + c.v * 1.1) { vt = Math.min(vt, gap < 2 ? 0 : v * .9 + Math.max(0, gap - 3) * .5); return 1; } };
        for (const e of L) if (e !== c && Math.abs(e.x - c.x) < 34 && Math.abs(e.z - c.z) < 34 && Math.cos(angDiff(e.yaw, c.yaw)) > .2) chk(e.x, e.z, CARS[e.kind].hl, e.v); for (const e of obs) if (Math.abs(e.y - c.y) < 4 && chk(e.x, e.z, e.r, e.v || 0)) { c.wait = (c.wait || 0) + dt; if (c.wait > 1.5 && c.v < 1) { c.wait = -4; api.horn?.(c); } }
        c.v = c.v < vt ? Math.min(vt, c.v + 3.6 * dt) : Math.max(vt, c.v - 9 * dt); c.s += c.v * dt * c.dir; if (c.s > c.rd.len || c.s < 0) next(c); place(c, o); const k = 1 - Math.exp(-dt * (2.2 + c.v * .32)); const ox = c.x, oz = c.z, tx = o.x + Math.sin(o.yaw) * c.v * .28, tz = o.z + Math.cos(o.yaw) * c.v * .28; if (Math.hypot(tx - c.x, tz - c.z) > 40) { c.x = o.x; c.z = o.z; c.yaw = o.yaw; } c.x += (tx - c.x) * k; c.z += (tz - c.z) * k; const mv = Math.hypot(c.x - ox, c.z - oz); if (mv > .012) c.yaw += clamp(angDiff(c.yaw, Math.atan2(c.x - ox, c.z - oz)), -2.4 * dt, 2.4 * dt); const y2 = o.y; c.pitch = damp(c.pitch || 0, -Math.atan2((y2 - c.y) / Math.max(dt, .001), Math.max(c.v, 4)) * .8, 4, dt); c.y = damp(c.y, y2, 14, dt); c.spin = (c.spin + c.v * dt / D.wr) % TAU;
      }
    } }; return api;
}
// ---- Martılar
export function makeGulls(scene, n) {
  const g = new T.BufferGeometry(), P = [0, 0, .28, .09, 0, 0, -.09, 0, 0, 0, .06, .02, 0, 0, -.32, .06, .02, .12, .06, .02, -.1, .42, .08, .03, .42, .08, -.13, .86, .02, -.12, -.06, .02, .12, -.06, .02, -.1, -.42, .08, .03, -.42, .08, -.13, -.86, .02, -.12], I = [0, 1, 3, 0, 3, 2, 1, 4, 3, 3, 4, 2, 5, 7, 6, 6, 7, 8, 7, 9, 8, 10, 11, 12, 11, 13, 12, 12, 13, 14]; g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const a = new Float32Array(n * 4), r = rng(5); for (let i = 0; i < n; i++) a.set([r() * TAU, 7 + r() * 34, 5 + r() * 24, .3 + r() * .5], i * 4); g.setAttribute('iG', new T.InstancedBufferAttribute(a, 4)); const un = { uTime: U.time, uO: { value: new T.Vector3() } };
  const m = new T.MeshStandardMaterial({ color: '#f1f3f4', side: T.DoubleSide, roughness: .8 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;uniform vec3 uO;attribute vec4 iG;varying float vX;').replace('#include <begin_vertex>', 'float sp=iG.w,an=iG.x+uTime*sp*(12./iG.y+.25);float fl=sin(uTime*7.+iG.x*9.)*smoothstep(-.2,.6,sin(uTime*.6+iG.x*3.));vec3 transformed=position*1.25;vX=abs(position.x);transformed.y+=vX*vX*fl*.75;float cc=cos(an),ss=sin(an);transformed=vec3(transformed.x*cc-transformed.z*-ss,transformed.y+transformed.x*-.35,-transformed.x*ss+transformed.z*cc);transformed+=uO+vec3(-cc*iG.y,iG.z+sin(uTime*.4+iG.x)*2.,ss*iG.y);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vX;').replace('#include <color_fragment>', 'diffuseColor.rgb*=mix(1.,.12,smoothstep(.74,.8,vX));'); };
  const im = new T.InstancedMesh(g, m, n), I4 = new T.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, I4); im.frustumCulled = false; scene.add(im); return { mesh: im, o: un.uO.value };
}
