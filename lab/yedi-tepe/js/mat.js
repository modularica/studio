// Dokular ve malzemeler
import * as T from './three.js';
import { rng, TAU, TY } from './core.js';

export const U = { night: { value: 0 }, time: { value: 0 }, sun: { value: new T.Vector3(0, 1, 0) }, cam: { value: new T.Vector3() }, wet: { value: 0 }, pl: { value: new T.Vector3() }, cut: { value: 0 } };

// ---- Yinelenen gürültü dokusu (R: ince, G: orta, B: kaba, A: benek)
export function noiseTex(N = 256) {
  const r = rng(11), grid = n => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r(); return g; };
  const samp = (g, n, x, y) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const q = (a, b) => g[((b % n) + n) % n * n + ((a % n) + n) % n]; return (q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy; };
  const G = [4, 8, 16, 32, 64, 128].map(n => [grid(n), n]), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = G.map(([g, n]) => samp(g, n, x / N, y / N)), k = (y * N + x) * 4;
    d[k] = 255 * (v[3] * .25 + v[4] * .35 + v[5] * .4); d[k + 1] = 255 * (v[1] * .3 + v[2] * .4 + v[3] * .3); d[k + 2] = 255 * (v[0] * .55 + v[1] * .3 + v[2] * .15); d[k + 3] = 255 * r();
  }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const noise = noiseTex(); U.noise = { value: noise };

// ---- Cephe dokuları: her katman 4 açıklık x 4 kat. alfa: 0 duvar (boyanır), .5 söve/korkuluk, 1 cam
const FS = 512, B = FS / 4;
function facade(draw) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = FS; return c.getContext('2d', { willReadFrequently: true }); };
  const c = mk(), m = mk(); c.fillStyle = '#fff'; c.fillRect(0, 0, FS, FS); m.fillStyle = '#000'; m.fillRect(0, 0, FS, FS);
  // P: hem renk hem maske çizer
  const P = {
    c, m, wall(x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }, trim(x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); m.fillStyle = '#808080'; m.fillRect(x, y, w, h); },
    glass(x, y, w, h, tone = 40) { const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, `rgb(${tone * .7},${tone * .85},${tone})`); g.addColorStop(1, `rgb(${tone * 1.3},${tone * 1.45},${tone * 1.55})`); c.fillStyle = g; c.fillRect(x, y, w, h); m.fillStyle = '#fff'; m.fillRect(x, y, w, h); },
    path(fn, col, mk) { for (const [t, f] of [[c, col], [m, mk]]) { t.fillStyle = f; t.beginPath(); fn(t); t.fill(); } }
  };
  const r = rng(draw.length * 7 + 3); draw(P, r);
  // sıva lekeleri
  c.globalCompositeOperation = 'multiply'; if (!TY) for (let i = 0; i < 90; i++) { const x = r() * FS, y = r() * FS, w = 4 + r() * 26, h = 20 + r() * 90; const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(120,110,100,${.03 + r() * .07})`); g.addColorStop(1, 'rgba(120,110,100,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); }
  const a = c.getImageData(0, 0, FS, FS).data, b = m.getImageData(0, 0, FS, FS).data, o = new Uint8Array(FS * FS * 4);
  for (let y = 0; y < FS; y++) for (let x = 0; x < FS; x++) { const s = (y * FS + x) * 4, d = ((FS - 1 - y) * FS + x) * 4; o[d] = a[s]; o[d + 1] = a[s + 1]; o[d + 2] = a[s + 2]; o[d + 3] = b[s]; } return o;
}
const cells = f => (P, r) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) f(P, i * B, j * B, r, i, j); };
const railing = (P, x, y, w, h, col = '#22262a') => { P.trim(x, y, w, 3, col); P.trim(x, y + h - 3, w, 3, col); for (let k = x; k <= x + w - 2; k += 6) P.trim(k, y, 1.6, h, col); };
const LAYERS = [
  // 0 sıvalı apartman
  cells((P, x, y, r, i, j) => {
    P.wall(x, y, B, B, `hsl(40 8% ${94 + r() * 3}%)`); P.wall(x, y + B - 5, B, 5, '#d9d4cc'); P.wall(x, y + B - 6, B, 1.5, '#a9a49b');
    P.trim(x + 27, y + 22, 74, 80, '#f7f6f2'); P.glass(x + 32, y + 27, 30, 70); P.glass(x + 66, y + 27, 30, 70); P.trim(x + 32, y + 46, 64, 3, '#f1f0ec');
    P.trim(x + 22, y + 101, 84, 6, '#e6e2da'); P.wall(x + 22, y + 107, 84, 5, '#b9b4aa'); P.wall(x + 24, y + 17, 80, 5, '#e9e5dd');
    if (r() < .35) { P.trim(x + 34, y + 108, 26, 16, '#dcdedd'); P.c.fillStyle = '#8b8f90'; P.c.beginPath(); P.c.arc(x + 47, y + 116, 6, 0, 7); P.c.fill(); }
    if (r() < .3) railing(P, x + 25, y + 74, 78, 28);
  }),
  // 1 balkonlu apartman
  cells((P, x, y, r, i) => {
    P.wall(x, y, B, B, `hsl(36 7% ${93 + r() * 4}%)`);
    if (i % 2) { P.wall(x + 4, y + 12, 120, 100, '#8f8a84'); P.glass(x + 16, y + 26, 44, 84, 34); P.glass(x + 64, y + 26, 44, 84, 34); P.trim(x + 60, y + 24, 5, 86, '#efeeea'); P.trim(x + 12, y + 22, 100, 4, '#efeeea'); P.wall(x, y, B, 12, '#c9c4bb'); P.wall(x + 4, y + 12, 120, 8, '#6d6963'); railing(P, x + 3, y + 76, 122, 38); P.trim(x, y + 114, B, 10, '#d8d3ca'); if (r() < .4) { for (let k = 0; k < 6; k++) P.trim(x + 14 + k * 15, y + 62, 10, 20 + r() * 12, `hsl(${r() * 360} 45% ${45 + r() * 35}%)`); } }
    else { P.trim(x + 30, y + 26, 66, 74, '#f4f3ef'); P.glass(x + 35, y + 31, 56, 64, 42); P.trim(x + 61, y + 31, 4, 64, '#f4f3ef'); P.wall(x + 26, y + 100, 74, 5, '#bdb8ae'); }
  }),
  // 2 tarihi kagir (Beyoğlu)
  cells((P, x, y, r, i, j) => {
    P.wall(x, y, B, B, '#f1ece2'); for (let k = 0; k < 6; k++) P.wall(x, y + k * 21.3, B, 1.2, '#d8d1c4');
    P.wall(x, y + 112, B, 16, '#e3dccd'); P.wall(x, y + 112, B, 2.5, '#fff'); P.wall(x, y + 125, B, 3, '#a59d8d'); for (let k = 0; k < 10; k++) P.wall(x + 4 + k * 13, y + 118, 6, 6, '#c6bdac');
    P.wall(x - 6, y, 12, 112, '#fbf7ee'); P.wall(x + 6, y, 2, 112, '#c0b7a6'); P.wall(x + B - 6, y, 6, 112, '#fbf7ee');
    const W = (g, a, b) => t => { t.moveTo(x + 64 - a, y + 104); t.lineTo(x + 64 - a, y + 40); t.arc(x + 64, y + 40, a, Math.PI, 0); t.lineTo(x + 64 + a, y + 104); };
    P.path(W(0, 34), '#fffaf0', '#000'); P.path(W(0, 28), '#8d8475', '#808080'); P.path(W(0, 25), '#2d3a40', '#fff'); P.trim(x + 62, y + 16, 4, 88, '#e9e2d2'); P.trim(x + 38, y + 44, 52, 4, '#e9e2d2'); P.wall(x + 26, y + 100, 76, 7, '#fffaf0');
    P.wall(x + 58, y + 2, 12, 12, '#e8dfcc'); if (j % 2) railing(P, x + 26, y + 78, 76, 24, '#1c1f21');
  }),
  // 3 ahşap yalı
  cells((P, x, y) => {
    P.wall(x, y, B, B, '#fbfbf8'); for (let k = 0; k < 16; k++) { P.wall(x, y + k * 8 + 6, B, 1.6, '#b9b7b0'); }
    P.wall(x, y + 120, B, 8, '#fff'); P.wall(x, y + 118, B, 2, '#9b998f');
    for (const q of [14, 72]) { P.trim(x + q, y + 20, 42, 88, '#ffffff'); P.glass(x + q + 6, y + 27, 30, 76, 38); P.trim(x + q + 19.5, y + 27, 3, 76, '#fff'); P.trim(x + q + 6, y + 62, 30, 3, '#fff'); P.trim(x + q - 3, y + 15, 48, 6, '#fff'); P.wall(x + q, y + 108, 42, 3, '#8f8d86'); }
  }),
  // 4 cam giydirme cephe
  cells((P, x, y, r) => { P.glass(x, y, B, B, 70 + r() * 16); for (let k = 0; k < 4; k++) P.trim(x + k * 32, y, 2.2, B, '#aeb8bd'); P.trim(x, y + 108, B, 20, '#5a686f'); P.trim(x, y + 107, B, 2, '#cfd8dc'); }),
  // 5 yeni site
  cells((P, x, y, r, i, j) => { P.wall(x, y, B, B, i === 1 ? '#b7b2aa' : '#f5f4f1'); P.trim(x + 12, y + 20, 104, 78, '#3c4247'); P.glass(x + 15, y + 23, 48, 72, 48); P.glass(x + 66, y + 23, 47, 72, 48); P.wall(x, y + 116, B, 12, '#e3e1dc'); P.wall(x, y + 114, B, 2, '#9a9790'); if (i === 2) { P.trim(x + 4, y + 70, 120, 34, 'rgb(150,172,178)'); P.trim(x + 4, y + 68, 120, 3, '#dfe4e5'); } }),
  // 6 dükkanlar: her satır farklı 4 dükkan
  (P, r) => {
    const N = ['SİMİT', 'KEBAP', 'ÇAY EVİ', 'ECZANE', 'BAKKAL', 'LOKUM', 'BALIKÇI', 'KİTABEVİ', 'BERBER', 'PİDE', 'KAHVE', 'MANAV', 'DÖNER', 'FIRIN', 'ANTİKA', 'TERZİ'], C = ['#b3261e', '#14532d', '#1d3f8f', '#c8102e', '#e0a100', '#6b1d5c', '#0e6b7c', '#5b3a1e', '#222', '#b84a00', '#3b2417', '#2f7d32', '#a61c1c', '#8a5a19', '#46371f', '#33506b'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const k = j * 4 + i, x = i * B, y = j * B; P.trim(x, y, B, B, '#77716a'); P.glass(x + 7, y + 44, 72, 76, 56); P.glass(x + 84, y + 44, 37, 80, 40); P.trim(x + 79, y + 42, 5, 84, '#d9d6cf'); P.trim(x + 102, y + 44, 2, 80, '#d9d6cf');
      const g = P.c; for (let s = 0; s < 9; s++) { g.fillStyle = `hsl(${r() * 60 + (k * 40) % 360} 60% ${35 + r() * 30}%)`; g.fillRect(x + 10 + s * 7.6, y + 92 + r() * 8, 6, 26); } g.fillStyle = 'rgba(255,225,170,.28)'; g.fillRect(x + 7, y + 44, 72, 76);
      P.trim(x + 3, y + 10, B - 6, 28, C[k]); g.fillStyle = '#fff'; g.font = '700 21px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(N[k], x + 64, y + 25, 112);
      for (let s = 0; s < 8; s++) P.trim(x + s * 16, y + 38, 16, 9, s % 2 ? '#f4f1ea' : C[k]); P.trim(x, y, B, 8, '#cfcac0'); P.trim(x, y, 3, B, '#8d877e');
    }
  },
  // 7 kesme taş, küçük kemerli pencere (kamu/sanayi)
  cells((P, x, y, r, i, j) => {
    for (let a = 0; a < 8; a++) for (let b = 0; b < 4; b++) P.wall(x + ((b * 32 + (a % 2) * 16) % B), y + a * 16, 31, 15, `hsl(38 ${8 + r() * 8}% ${86 + r() * 9}%)`); for (let a = 0; a < 8; a++) P.wall(x, y + a * 16 + 15, B, 1, '#b5ad9d');
    const W = a => t => { t.moveTo(x + 64 - a, y + 100); t.lineTo(x + 64 - a, y + 48); t.arc(x + 64, y + 48, a, Math.PI, 0); t.lineTo(x + 64 + a, y + 100); }; P.path(W(27), '#efe8d8', '#000'); P.path(W(20), '#26343a', '#fff'); P.trim(x + 62.5, y + 28, 3, 72, '#cfc7b4'); P.trim(x + 44, y + 62, 40, 3, '#cfc7b4');
  })
];
// ---- Tycoon cepheleri: düz renk, iri çerçeve, açık mavi cam
const rr = (t, x, y, w, h, r) => { t.moveTo(x + r, y); t.arcTo(x + w, y, x + w, y + h, r); t.arcTo(x + w, y + h, x, y + h, r); t.arcTo(x, y + h, x, y, r); t.arcTo(x, y, x + w, y, r); };
const toyWin = (P, x, y, w, h, o = {}) => { const r = o.r ?? 9, f = o.f ?? 8; P.path(t => rr(t, x, y, w, h, r), o.fr || '#ffffff', '#808080'); P.path(t => rr(t, x + f, y + f, w - 2 * f, h - 2 * f, r * .55), o.gl || '#8edcff', '#fff'); const c = P.c; c.save(); c.beginPath(); rr(c, x + f, y + f, w - 2 * f, h - 2 * f, r * .55); c.clip(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(x + w * .25, y); c.lineTo(x + w * .55, y); c.lineTo(x + w * .2, y + h); c.lineTo(x - w * .1, y + h); c.fill(); c.fillStyle = 'rgba(40,120,190,.28)'; c.fillRect(x, y + f, w, 7); c.restore(); if (o.bar !== false) { P.trim(x + w / 2 - 2.5, y + f, 5, h - 2 * f, o.fr || '#fff'); } if (o.sill !== false) { P.trim(x - 5, y + h - 1, w + 10, 9, '#ffffff'); P.wall(x - 5, y + h + 8, w + 10, 5, '#c9c4ce'); } };
const TOYS = [
  cells((P, x, y, r, i, j) => { P.wall(x, y, B, B, '#ffffff'); P.wall(x, y + B - 8, B, 8, '#dcd7e2'); toyWin(P, x + 26, y + 24, 76, 78); if ((i + j) % 3 === 0) { P.trim(x + 22, y + 100, 84, 15, '#c9763c'); for (let k = 0; k < 6; k++) P.path(t => t.arc(x + 31 + k * 13, y + 99, 8, 0, 7), k % 2 ? '#ff6fa5' : '#5fd068', '#808080'); } }),
  cells((P, x, y, r, i) => { P.wall(x, y, B, B, '#ffffff'); P.wall(x, y + B - 8, B, 8, '#dcd7e2'); if (i % 2) { toyWin(P, x + 14, y + 16, 100, 92, { sill: false }); P.trim(x + 4, y + 72, 120, 44, '#ffffff'); for (let k = 0; k < 6; k++) P.trim(x + 12 + k * 18.5, y + 82, 10, 26, '#b9c6dd'); } else toyWin(P, x + 28, y + 24, 72, 76); }),
  cells((P, x, y, r, i, j) => { P.wall(x, y, B, B, '#ffffff'); P.wall(x, y + 114, B, 14, '#ffffff'); P.trim(x, y + 113, B, 9, '#fff7e6'); P.wall(x, y + 122, B, 6, '#cfc6d2'); P.trim(x - 7, y, 14, 113, '#fff7e6'); P.trim(x + B - 7, y, 7, 113, '#fff7e6'); const W = a => t => { t.moveTo(x + 64 - a, y + 102); t.lineTo(x + 64 - a, y + 44); t.arc(x + 64, y + 44, a, Math.PI, 0); t.lineTo(x + 64 + a, y + 102); }; P.path(W(34), '#ffffff', '#808080'); P.path(W(25), '#86d6fb', '#fff'); P.trim(x + 61, y + 18, 6, 84, '#fff'); P.trim(x + 38, y + 54, 52, 6, '#fff'); P.trim(x + 24, y + 98, 80, 9, '#fff7e6'); }),
  cells((P, x, y) => { P.wall(x, y, B, B, '#ffffff'); for (let k = 0; k < 6; k++) P.wall(x, y + k * 21.3 + 18, B, 3.4, '#e3dfe8'); P.trim(x, y + 116, B, 12, '#ffffff'); for (const q of [12, 70]) toyWin(P, x + q, y + 20, 46, 84, { r: 6, f: 7 }); }),
  cells((P, x, y) => { P.glass(x, y, B, B); P.c.fillStyle = '#7fd0fb'; P.c.fillRect(x, y, B, B); P.c.fillStyle = 'rgba(255,255,255,.30)'; P.c.beginPath(); P.c.moveTo(x + 40, y); P.c.lineTo(x + 84, y); P.c.lineTo(x + 34, y + B); P.c.lineTo(x - 10, y + B); P.c.fill(); P.trim(x, y, 7, B, '#ffffff'); P.trim(x + 64, y, 5, B, '#ffffff'); P.trim(x, y + 112, B, 16, '#ffffff'); }),
  cells((P, x, y, r, i) => { P.wall(x, y, B, B, i === 1 ? '#ffe9a8' : '#ffffff'); toyWin(P, x + 10, y + 26, 108, 70, { r: 12 }); P.wall(x, y + B - 8, B, 8, '#dcd7e2'); }),
  (P, r) => { const N = ['SİMİT', 'KEBAP', 'ÇAY EVİ', 'ECZANE', 'BAKKAL', 'LOKUM', 'BALIKÇI', 'KİTAP', 'BERBER', 'PİDE', 'KAHVE', 'MANAV', 'DÖNER', 'FIRIN', 'ANTİKA', 'TERZİ'], C = ['#ff5b4d', '#2ec27e', '#3d8bff', '#ff4d6d', '#ffb020', '#b35cff', '#19b5c9', '#ff8a3d', '#3b4a6b', '#ff7a1a', '#9b5a34', '#43c25a', '#f04438', '#f2a531', '#8f6bff', '#3aa0e8'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const k = j * 4 + i, x = i * B, y = j * B, g = P.c; P.trim(x, y, B, B, '#fff3dc'); toyWin(P, x + 8, y + 58, 66, 60, { sill: false, bar: false, gl: '#a5e6ff' }); P.path(t => rr(t, x + 82, y + 56, 38, 72, 8), '#ffffff', '#808080'); P.path(t => rr(t, x + 88, y + 62, 26, 66, 5), C[(k + 5) % 16], '#808080'); P.trim(x, y + 4, B, 32, C[k]); g.fillStyle = '#fff'; g.font = '800 25px "Baloo 2","Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(N[k], x + 64, y + 22, 116); for (let s = 0; s < 6; s++) { const X = x + s * 21.4; P.path(t => { t.rect(X, y + 36, 21.6, 13); t.arc(X + 10.7, y + 49, 10.7, 0, Math.PI); }, s % 2 ? '#ffffff' : C[k], '#808080'); } } },
  cells((P, x, y) => { P.wall(x, y, B, B, '#ffffff'); for (let a = 0; a < 4; a++) P.wall(x, y + a * 32 + 29, B, 3, '#e6e0e6'); const W = a => t => { t.moveTo(x + 64 - a, y + 102); t.lineTo(x + 64 - a, y + 50); t.arc(x + 64, y + 50, a, Math.PI, 0); t.lineTo(x + 64 + a, y + 102); }; P.path(W(29), '#ffffff', '#808080'); P.path(W(20), '#78c9f2', '#fff'); P.trim(x + 61, y + 30, 6, 72, '#fff'); })
];
let facTex = null;
export function facadeTexture() {
  if (facTex) return facTex; const LS = TY ? TOYS : LAYERS, d = new Uint8Array(FS * FS * 4 * LAYERS.length); LS.forEach((l, i) => d.set(facade(l), i * FS * FS * 4));
  const t = facTex = new T.DataArrayTexture(d, FS, FS, LAYERS.length); t.format = T.RGBAFormat; t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.fac = { value: t }; return t;
}
// Cephe örnekleme GLSL'i. fuv: (açıklık, kat), lay: katman, sd: tohum, shop: zemin dükkan mı
// Kamera ile oyuncu arasındaki her şeyi noktalı biçimde açar (tycoon kamerası)
export const CUT_GLSL = `uniform vec3 uPl;uniform float uCut;
void cutaway(vec3 w){if(uCut<.5)return;vec3 a=cameraPosition,d=uPl-a;float L=length(d);d/=L;float t=dot(w-a,d);if(t>L-1.2||w.y<uPl.y-.2)return;float r=length(w-a-d*t);float R=uCut*(.75+.25*t/L);if(r>R)return;vec2 g=mod(floor(gl_FragCoord.xy*.5),4.);float b=fract(dot(g,vec2(.25,.5625))+.06);if(smoothstep(R,R*.86,r)>b)discard;}`;
export const FAC_GLSL = `
uniform sampler2DArray uFac; uniform float uNight; uniform sampler2D uNoise;
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
struct Fac{vec3 col;float rough;float metal;vec3 emi;float glass;};
Fac facade(vec2 fuv,float lay,float sd,float shop,vec3 tint){
  vec2 q=fuv/4.;vec2 gx=dFdx(q),gy=dFdy(q);float L=lay;vec2 cellId=floor(fuv);
  if(shop>.5&&fuv.y<1.){L=6.;q.y=(fract(fuv.y)+floor(sd*4.))/4.;q.x+=floor(sd*13.)*.25;}
  vec4 t=textureGrad(uFac,vec3(q,L),gx,gy);vec3 c=t.rgb*t.rgb;float a=t.a;
  float wall=1.-smoothstep(.12,.4,a),gl=smoothstep(.62,.9,a);
  float r=h21(cellId+floor(sd*91.)*7.);float r2=h21(cellId*1.7+3.1+sd*17.);
  Fac f;c*=mix(vec3(1.),tint,max(wall,step(3.5,lay)*step(lay,4.5)));
  vec3 cur=mix(vec3(.55,.5,.42),vec3(.32,.33,.36),r2);
  ${TY ? 'c=mix(c,vec3(.98,.86,.52),gl*step(.86,r)*.55);' : 'c=mix(c,mix(c,cur,step(.62,r)*.55),gl*(1.-step(3.5,lay)*step(lay,4.5)));'}
  f.col=c;f.glass=gl;${TY ? 'f.rough=mix(.9,.38,gl);f.metal=0.;' : 'f.rough=mix(.88,.09,gl);f.metal=gl*.35*step(3.5,lay)*step(lay,4.5);'}
  float on=step(r,mix(.0,.46,uNight));vec3 warm=mix(vec3(1.,.66,.32),vec3(1.,.86,.62),r2);
  float low=exp(-max(fuv.y,0.)*.62);if(L==6.)f.emi=gl*vec3(1.,.76,.46)*uNight*(.28+.35*t.g)+c*uNight*.42*(1.-gl);else f.emi=gl*on*warm*uNight*(.3+.6*r2)+c*vec3(1.,.68,.38)*uNight*low*.5*(1.-gl);
  return f;}`;

// ---- Binalar (InstancedMesh): özellik iA = katman, tohum, zemin kotu, dükkan
export function buildingMaterial() {
  facadeTexture(); const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uFac = U.fac; s.uniforms.uNight = U.night; s.uniforms.uNoise = U.noise; s.uniforms.uPl = U.pl; s.uniforms.uCut = U.cut;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 iA;varying vec3 vF;flat varying vec4 vA;varying vec2 vW;varying vec3 vWp;varying vec4 vTop;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));bool sx=abs(normal.x)>.5;
      float w=sx?sc.z:sc.x,p=sx?position.z*-normal.x:position.x*normal.z;float nb=max(1.,floor(w/3.2+.5));
      vF=vec3((p+.5)*nb+floor(iA.y*4.),(position.y*sc.y-iA.z)/3.1,abs(normal.y));vA=iA;vWp=(instanceMatrix*vec4(position,1.)).xyz;vW=vWp.xz;vTop=vec4(position.xz*sc.xz,sc.xz*.5);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FAC_GLSL}\n${CUT_GLSL}\nvarying vec3 vF;flat varying vec4 vA;varying vec2 vW;varying vec3 vWp;varying vec4 vTop;`)
      .replace('#include <color_fragment>', `cutaway(vWp);Fac fc;if(vF.z<.5){fc=facade(vF.xy,vA.x,vA.y,step(.5,vA.w)*step(vA.w,1.5),vColor);fc.col*=mix(${TY ? '.86' : '.62'},1.,smoothstep(-.2,1.6,vF.y));}
        else{fc.col=mix(vec3(.30,.285,.27),vColor*.5,.25)*(.75+.5*texture2D(uNoise,vW*.11).g);fc.rough=.95;fc.metal=0.;fc.emi=vec3(0.);fc.glass=0.;${TY ? 'vec2 rm=vTop.zw-abs(vTop.xy);float e=min(rm.x,rm.y);fc.col=mix(vec3(.62,.66,.74),vColor,.35);fc.col*=1.-.10*step(.5,fract((vTop.x+vTop.y)*.22));fc.col=mix(fc.col,vec3(.96),1.-step(.7,e));fc.col*=1.-.35*(1.-smoothstep(.7,1.15,e))*step(.7,e);' : ''}if(vA.w>1.5)fc.col=${TY ? 'vec3(.92,.20,.09)*(.85+.25*fract(vA.y*7.3))' : 'vec3(.36,.115,.06)*(.75+.5*fract(vA.y*7.3))'};}diffuseColor.rgb=fc.col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fc.rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fc.metal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fc.emi;');
  }; m.customProgramCacheKey = () => 'bina'; return m;
}
// ---- Kiremit çatı
export function roofMaterial() {
  const m = new T.MeshStandardMaterial({ roughness: .92, flatShading: true, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = U.noise; s.uniforms.uPl = U.pl; s.uniforms.uCut = U.cut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;varying vec3 vWp;').replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vR=position*sc;vWp=(instanceMatrix*vec4(position,1.)).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;varying vec3 vR;varying vec3 vWp;\n' + CUT_GLSL).replace('#include <color_fragment>', `
      vec3 dn=normalize(cross(dFdx(vR),dFdy(vR)));float al=abs(dn.x)>abs(dn.z)?vR.z:vR.x,up=vR.y*2.6;float fw=fwidth(al)*3.;
      float t=(.5+.5*sin(al*25.));float rw=fract(up*1.5);float d=mix(mix(.62,1.12,t)*mix(.72,1.05,rw),.88,clamp(fw,0.,1.));
      float n=texture2D(uNoise,vR.xz*.35+vR.y).r;diffuseColor.rgb=vColor*d*(.72+.55*n);${TY ? 'float rk=step(.5,fract(up*.55));diffuseColor.rgb=vColor*mix(.90,1.04,rk)*mix(1.,.62,step(vR.y,.16));' : ''}cutaway(vWp);`);
  }; m.customProgramCacheKey = () => 'kiremit'; return m;
}
// ---- Anıtlar ve araçlar: köşe rengi + aM (desen, pürüz, metal, ek) + uv
//  0 düz  1 kesme taş  2 kurşun kubbe  4 cephe (ek=katman)  5 kiremit  8 ışıklı (ek=gündüz payı)
export function solidMaterial(opt = {}) {
  const toy = `{vec3 v=vColor;float lm=dot(v,vec3(.3,.6,.1));v=max(mix(vec3(lm),v,${opt.flood ? '1.55' : '1.25'}),0.);if(md==1.){float row=floor(tp.y/1.6);v=min(v*1.5,1.)*mix(.92,1.,mod(row,2.));}else if(md==2.){v=vec3(.13,.50,.74)*mix(.88,1.06,step(.5,fract(vQ.x*.5)));fc.metal=0.;fc.rough=.55;}else if(md==4.)v=min(bc*1.25,1.);else if(md==5.)v=mix(vec3(.93,.26,.12),v*1.8,.35)*mix(.9,1.04,step(.5,fract(vQ.y*.55)));else if(md==8.)v=bc;else v=min(v*${opt.flood ? '1.3' : '1.05'},1.);bc=v;}`;
  facadeTexture(); const m = opt.phys ? new T.MeshPhysicalMaterial({ vertexColors: true, clearcoat: .9, clearcoatRoughness: .08 }) : new T.MeshStandardMaterial({ vertexColors: true });
  if (opt.double) m.side = T.DoubleSide; const flood = opt.flood ? 1 : 0;
  m.onBeforeCompile = s => {
    s.uniforms.uFac = U.fac; s.uniforms.uNight = U.night; s.uniforms.uNoise = U.noise; s.uniforms.uPl = U.pl; s.uniforms.uCut = U.cut;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM;varying vec4 vM;varying vec2 vQ;varying vec3 vL;varying vec3 vNl;varying vec3 vWp;')
      .replace('#include <color_vertex>', `vColor=vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          if(color.g>1.5)vColor=instanceColor;else vColor=color;
        #else
          vColor=color.g>1.5?vec3(.8):color;
        #endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;vQ=uv;vL=position;vNl=normal;{vec4 q=vec4(position,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWp=(modelMatrix*q).xyz;}').replace('#include <uv_vertex>', '#include <uv_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FAC_GLSL}\nvarying vec4 vM;varying vec2 vQ;varying vec3 vL;varying vec3 vNl;varying vec3 vWp;\n${CUT_GLSL}`)
      .replace('#include <color_fragment>', `${flood ? 'cutaway(vWp);' : ''}float md=floor(vM.x+.5);vec3 bc=vColor;Fac fc;fc.rough=vM.y;fc.metal=vM.z;fc.emi=vec3(0.);fc.glass=0.;
        vec2 tp=abs(vNl.y)>.7?vL.xz:(abs(vNl.x)>abs(vNl.z)?vL.zy:vL.xy);float ns=texture2D(uNoise,tp*.16).g;float nf=texture2D(uNoise,tp*.7).r;
        if(md==1.){vec2 q=tp/vec2(1.5,.62);vec2 w=fwidth(q)*1.2;float row=floor(q.y);q.x+=.5*mod(row,2.);vec2 f=fract(q);vec2 e=smoothstep(vec2(.0),vec2(.035,.07)+w,f)*smoothstep(vec2(.0),vec2(.035,.07)+w,1.-f);float ed=mix(1.,e.x*e.y,clamp(1.5-max(w.x,w.y)*3.,0.,1.));float bl=h21(vec2(floor(q.x),row));bc*=(.7+.3*ed)*(.86+.24*bl)*(.78+.42*ns);}
        else if(md==2.){float a=vQ.x;float fw=fwidth(a);float sm=1.-smoothstep(.03+fw,.09+fw,abs(fract(a)-.5));bc*=(1.-.35*sm*clamp(1.-fw*2.5,0.,1.))*(.75+.5*ns);}
        else if(md==4.){fc=facade(vQ,vM.w,.37,0.,bc);bc=fc.col*(.84+.32*ns);}
        else if(md==5.){float t=.5+.5*sin(vQ.x*25.);float rw=fract(vQ.y*2.);float fw=clamp(fwidth(vQ.x)*3.,0.,1.);bc*=mix(mix(.62,1.12,t)*mix(.74,1.05,rw),.88,fw)*(.7+.6*nf);}
        else if(md==8.){fc.emi=bc*(vM.w+uNight*2.4);}
        else bc*=.93+.14*ns;
        ${TY ? toy : ''}diffuseColor.rgb=bc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fc.rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fc.metal;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=fc.emi;${flood ? 'if(md!=8.)totalEmissiveRadiance+=bc*vec3(1.,.70,.40)*uNight*.42*(.55+.45*clamp(1.-vNl.y,0.,1.));' : ''}`);
  }; m.customProgramCacheKey = () => 'kati' + flood + (opt.phys ? 'p' : '') + (opt.double ? 'd' : ''); return m;
}
