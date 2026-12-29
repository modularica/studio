// Zemin, sokak dokusu, rıhtım duvarı, ana yollar
import * as T from './three.js';
import { U } from './mat.js';
import { COAST } from '../data/map.js';
import { X0, Z0, NX, NZ, CELL, HI16, SD16, LU, roads, nodes, sdf, terrain, sdfGrad, SW, clamp, rdist, TY } from './core.js';

// ---- Ara sokak ızgarası: kara parçasına göre döndürülmüş, hafif dalgalı koordinat
export const BU = 70, BV = 46, ST = 4.2;            // ada ölçüsü ve sokak yarı genişliği
const ROT = [-.42, .30, .52];                       // Tarihi yarımada, Avrupa kuzeyi, Anadolu
const pw = (T, v) => { if (v >= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v >= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (v - a) / (b - a); } return T[T.length - 1][1]; };
const BOG = [[3000, 700], [100, 800], [-200, 900], [-700, 1300], [-1000, 1950], [-1300, 2250], [-1700, 2420], [-2100, 2600], [-2500, 2640], [-2800, 2960], [-3800, 2950]]; // Boğaz orta hattı x(z)
const HAL = [[3000, 800], [100, 800], [40, 450], [0, 0], [-220, -300], [-1050, -1085], [-1300, -1240], [-1500, -1150], [-1650, -950], [-1950, -890], [-3800, -700]];   // Haliç orta hattı
export function massOf(x, z) { return x > pw(BOG, z) ? 2 : x < pw(HAL, z) ? 0 : 1; }   // hangi kara parçası
const A = 14, W = Math.PI * 2 / 440;
export function toStreet(x, z, m = massOf(x, z)) { const r = ROT[m], c = Math.cos(r), s = Math.sin(r), a = c * x - s * z, b = s * x + c * z; return [a + A * Math.sin(b * W + m), b + A * Math.sin(a * W * .87 + 2 + m)]; }
export function fromStreet(u, v, m) { let a = u, b = v; for (let i = 0; i < 6; i++) { const na = u - A * Math.sin(b * W + m), nb = v - A * Math.sin(a * W * .87 + 2 + m); a = na; b = nb; } const r = ROT[m], c = Math.cos(r), s = Math.sin(r); return { x: c * a + s * b, z: -s * a + c * b }; }
export function streetYaw(u, v, m) { const p = fromStreet(u - 3, v, m), q = fromStreet(u + 3, v, m); return Math.atan2(-(q.z - p.z), q.x - p.x); } // yerel +x sokağa paralel

const WLU = { 0: [1, 0, 0, 0], 1: [1, 0, 0, 1], 2: [1, 0, 0, 0], 3: [0, 1, 0, 0], 4: [0, .15, 1, 0], 5: [0, 0, 0, 1], 6: [0, 1, 0, 0], 7: [0, 0, 0, 1], 8: [0, .3, .8, 0], 9: [.3, .5, 0, .2], 10: [.55, .45, 0, 0], 255: [0, 0, 0, 0] };
function groundMaterial(cut) {
  const m = new T.MeshStandardMaterial({ roughness: .95 });
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = U.noise; s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aS;attribute vec4 aW;attribute vec2 aD;varying vec2 vS;varying vec4 vW4;varying vec3 vP;varying vec2 vD2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;vW4=aW;vP=position;vD2=aD;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uNoise;uniform float uNight;varying vec2 vS;varying vec4 vW4;varying vec3 vP;varying vec2 vD2;
      float gRough;vec3 gEmi;float hh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      vec3 tiles(vec2 p,vec2 sz,vec3 c,float gap){vec2 q=p/sz;vec2 w=fwidth(q);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);float e=max(smoothstep(.5-gap/sz.x-w.x,.5-gap/sz.x*.4,f.x),smoothstep(.5-gap/sz.y-w.y,.5-gap/sz.y*.4,f.y));float k=clamp(1.4-max(w.x,w.y)*2.5,0.,1.);return c*(1.-.34*e*k)*(1.+(hh(floor(q))-.5)*.2*k);}`)
      .replace('#include <color_fragment>', `${cut ? 'if(vD2.x<0.)discard;' : ''}
      vec2 p=vP.xz;vec4 n1=texture2D(uNoise,p*.013),n2=texture2D(uNoise,p*.11),n3=texture2D(uNoise,p*.9);float far=clamp(1.-length(fwidth(p))*1.6,0.,1.);gEmi=vec3(0.);
      float hist=clamp(vW4.w*vW4.x*2.,0.,1.);float plaza=vW4.w*(1.-vW4.x);
      // sokak
      vec2 c=vec2(mod(vS.x+35.,70.)-35.,mod(vS.y+23.,46.)-23.);vec2 ac=abs(c);float d=min(ac.x,ac.y);float al=ac.x<ac.y?vS.y:vS.x;float w=fwidth(d);
      vec3 asp=vec3(.085,.087,.09)*(.72+.5*n2.g+.32*n3.r*far);asp*=1.-.25*smoothstep(.62,.7,n1.g*.6+n2.r*.4);
      vec3 cob=tiles(ac.x<ac.y?vS:vS.yx,vec2(.26,.16),vec3(.20,.195,.185)*(.7+.6*n2.g),.013);vec3 st=mix(asp,cob,step(.5,hist));
      vec3 pav=tiles(vS,vec2(.8,.8),vec3(.36,.345,.32)*(.8+.4*n2.g),.02);
      vec3 yard=mix(tiles(vS,vec2(.6,.6),vec3(.31,.295,.27),.02),vec3(.15,.18,.075),smoothstep(.56,.64,n1.g*.5+n2.g*.5))*(.78+.44*n3.r);
      vec3 urb=mix(st,pav,smoothstep(2.75-w,2.75+w,d));urb*=1.-.45*(1.-smoothstep(.0,.09+w,abs(d-2.8)));urb=mix(urb,yard,smoothstep(ST-w,ST+w,d));urb*=mix(1.,.62,smoothstep(2.9,ST,d)*(1.-smoothstep(ST,ST+.4,d)));
      vec3 gr=mix(vec3(.085,.15,.035),vec3(.17,.21,.07),n1.g*.5+n2.g*.5)*(.6+.75*mix(.5,n3.r,far));gr=mix(gr,vec3(.30,.25,.17)*(.8+.4*n3.r),smoothstep(.63,.70,n1.b*.35+n1.r*.25+n2.g*.4)*.7);
      vec3 fr=mix(vec3(.055,.085,.028),vec3(.13,.10,.055),n2.g)*(.6+.8*mix(.5,n3.r,far));
      vec3 pl=tiles(p,vec2(1.1,.55),mix(vec3(.42,.405,.375),vec3(.36,.35,.34),n1.g)*(.78+.4*n2.g),.012);
      float nn=(n2.g-.5)*.5+(n1.r-.5)*.25;float wu=vW4.x,wg=vW4.y+nn,wf=vW4.z-nn*.8,wp=plaza;vec3 col=urb;float b=wu;
      float k=smoothstep(-.06,.06,wg-b);col=mix(col,gr,k);b=mix(b,wg,k);k=smoothstep(-.06,.06,wf-b);col=mix(col,fr,k);b=mix(b,wf,k);k=smoothstep(-.02,.02,wp-b);col=mix(col,pl,k);
      float isU=step(wg,wu)*step(wf,wu)*step(wp,wu);
${TY ? `
      {float ck=mod(floor(p.x/8.)+floor(p.y/8.),2.);vec3 g1=vec3(.25,.66,.08)*mix(.93,1.05,ck);vec3 rd=vec3(.24,.29,.40),sw=vec3(.93,.80,.58);
      vec3 cobl=vec3(.50,.40,.36);rd=mix(rd,cobl,step(.5,hist)*.75);float dash=(1.-smoothstep(.09,.09+w,d))*step(.5,fract(al/3.2))*step(hist,.5);rd=mix(rd,vec3(.95),dash*step(6.,min(max(ac.x,ac.y),99.)));
      float jt=1.-smoothstep(.03,.06+w,abs(fract(al/1.4)-.5)*1.4);vec3 u2=mix(rd,sw*mix(1.,.9,jt*far),smoothstep(2.75-w,2.75+w,d));u2=mix(u2,vec3(.97),(1.-smoothstep(.16,.16+w,abs(d-2.8))));u2=mix(u2,mix(g1,g1*vec3(1.12,1.04,.9),hist),smoothstep(ST-w,ST+w,d));
      vec2 pc=mod(floor(p/3.),2.);vec3 pz=mix(vec3(.93,.80,.62),vec3(.86,.70,.52),abs(pc.x-pc.y));vec3 fr2=vec3(.13,.44,.09)*mix(.95,1.05,ck);
      col=u2;float b2=vW4.x;float kk=smoothstep(-.02,.02,vW4.y-b2);col=mix(col,g1,kk);b2=max(b2,vW4.y);kk=smoothstep(-.02,.02,vW4.z-b2);col=mix(col,fr2,kk);b2=max(b2,vW4.z);kk=smoothstep(-.02,.02,wp-b2);col=mix(col,pz,kk);}` : ''}
      // rıhtım kaplaması
      float q=vD2.x;vec3 qy=tiles(p,vec2(1.2,.6),vec3(.44,.425,.40)*(.8+.35*n2.g),.013);${TY ? 'qy=mix(vec3(.93,.84,.68),vec3(.86,.75,.58),step(.5,fract(q/2.2)));col=mix(col,qy,1.-smoothstep(6.4,6.6,q));col=mix(col,vec3(1.),1.-smoothstep(.22,.34,abs(q-6.6)));' : 'col=mix(col,qy,1.-smoothstep(6.4,6.7,q));col*=1.-.4*(1.-smoothstep(.0,.12,abs(q-6.7)))*far;'}
      gRough=mix(.95,.8,step(.5,isU)*(1.-step(2.8,d)));
      // sokak lambaları
      vec2 lp=vec2(mod(al+17.5,35.)-17.5,d-3.3);float L=exp(-dot(lp,lp)*.022)*isU;float Lq=exp(-pow((mod(p.x*.7+p.y*.7+12.,24.)-12.)*.16,2.))*(1.-smoothstep(4.,16.,q));gEmi=col*vec3(1.,.66,.32)*uNight*(L*2.1+Lq*1.1+plaza*.45);
      ${TY ? 'gRough=.95;' : ''}diffuseColor.rgb=col;`.replaceAll('ST', ST.toFixed(1)))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEmi;');
  }; m.customProgramCacheKey = () => 'zemin' + cut; return m;
}
export const CH = 32;                                // parça = 32 hücre = 512 m
export function makeTerrain(scene) {
  const gm = [groundMaterial(false), groundMaterial(true)]; const chunks = [];
  // iki sokak ızgarasının birleştiği hat: yeşil bant
  for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const q = j * NX + i; if (LU[q] === 255 || LU[q] === 6) continue; const x = X0 + i * CELL, z = Z0 + j * CELL, m = massOf(x, z); if (massOf(x + 16, z) !== m || massOf(x, z + 16) !== m || massOf(x - 16, z) !== m || massOf(x, z - 16) !== m) LU[q] = 3; }
  const nrm = (i, j) => { const q = (a, b) => HI16[clamp(b, 0, NZ - 1) * NX + clamp(a, 0, NX - 1)] / 50; const L = Math.max(q(i, j), 1.3); const f = v => v < 1 ? L : v; const x = f(q(i - 1, j)) - f(q(i + 1, j)), z = f(q(i, j - 1)) - f(q(i, j + 1)), y = 2 * CELL, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  for (let cj = 0; cj < NZ - 1; cj += CH) for (let ci = 0; ci < NX - 1; ci += CH) {
    const w = Math.min(CH, NX - 1 - ci), h = Math.min(CH, NZ - 1 - cj); let land = false, coast = false;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const s = SD16[(cj + j) * NX + ci + i]; if (s > 0) land = true; if (s < 0) coast = true; }
    if (!land) continue; const n = (w + 1) * (h + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), S = new Float32Array(n * 2), L = new Float32Array(n * 4), D = new Float32Array(n * 2);
    // sokak koordinatı parça boyunca kopmasın diye kara parçası merkezden seçilir
    let k = 0; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++, k++) {
      const gi = ci + i, gj = cj + j, q = gj * NX + gi, x = X0 + gi * CELL, z = Z0 + gj * CELL; P[k * 3] = x; P[k * 3 + 1] = SD16[q] / 50 <= -26 ? -4 : HI16[q] / 50; P[k * 3 + 2] = z; N.set(nrm(gi, gj), k * 3);
      let lx = x, lz = z; if (SD16[q] < 0) { const g = sdfGrad(x, z), s = SD16[q] / 50; lx -= g.x * (s - 12); lz -= g.z * (s - 12); }
      const u = toStreet(x, z, massOf(lx, lz)); S[k * 2] = u[0]; S[k * 2 + 1] = u[1]; let t = LU[q]; if (t === 255) { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const v = LU[(gj + b) * NX + gi + a]; if (v !== undefined && v !== 255) { t = v; break; } } } L.set(WLU[t] || WLU[7], k * 4); D[k * 2] = SD16[q] / 50;
    }
    const I = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1; if (D[a * 2] <= 0 && D[b * 2] <= 0 && D[c * 2] <= 0 && D[d * 2] <= 0) continue; I.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('aS', new T.BufferAttribute(S, 2)); g.setAttribute('aW', new T.BufferAttribute(L, 4)); g.setAttribute('aD', new T.BufferAttribute(D, 2)); g.setIndex(I); g.computeBoundingSphere();
    const m = new T.Mesh(g, gm[coast ? 1 : 0]); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); chunks.push({ mesh: m, x: X0 + (ci + w / 2) * CELL, z: Z0 + (cj + h / 2) * CELL, ci, cj });
  }
  return chunks;
}
// ---- Rıhtım duvarı
export function makeQuay(scene, solid) {
  for (const line of COAST) for (let a = 0; a < line.length - 1; a += 60) {
    const seg = line.slice(a, a + 61), P = [], N = [], C = [], M = [], Uv = [], I = []; let s = 0; const g0 = sdfGrad(...seg[0]), rev = (seg[1][0] - seg[0][0]) * g0.z - (seg[1][1] - seg[0][1]) * g0.x < 0;
    seg.forEach(([x, z], i) => { const g = sdfGrad(x, z); if (i) s += Math.hypot(x - seg[i - 1][0], z - seg[i - 1][1]); const o = (dx, y, ny, c) => { P.push(x - g.x * dx, y, z - g.z * dx); N.push(ny ? 0 : -g.x, ny, ny ? 0 : -g.z); C.push(...c); M.push(TY ? 0 : 1, .9, 0, 0); Uv.push(s, y); }; const top = 1.52; o(.12, -2.5, 0, [.16, .17, .14]); o(.12, .35, 0, [.17, .19, .13]); const q1 = TY ? [.80, .66, .48] : [.40, .385, .35], q2 = TY ? [.88, .74, .56] : [.46, .445, .41], q3 = TY ? [1, .98, .94] : [.52, .505, .47]; o(.12, .4, 0, q1); o(.12, top, 0, q2); o(.12, top, 1, q3); o(-.75, top, 1, q3); o(-.75, top - .5, 1, [.4, .39, .36]); if (i) { const b = (i - 1) * 7, c = i * 7; for (const r of [0, 1, 2, 4, 5]) rev ? I.push(b + r, b + r + 1, c + r, b + r + 1, c + r + 1, c + r) : I.push(b + r, c + r, b + r + 1, b + r + 1, c + r, c + r + 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(M, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); g.setIndex(I);
    const m = new T.Mesh(g, solid); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
  }
}
// ---- Ana yollar: asfalt şerit + kaldırım
function roadMaterial() {
  const m = new T.MeshStandardMaterial({ roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = s => {
    s.uniforms.uNoise = U.noise; s.uniforms.uNight = U.night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aR;varying vec4 vR;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;vP=position;');
    // aR: enine (m), boyuna (m), sınıf, uçlara uzaklık
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;uniform float uNight;varying vec4 vR;varying vec3 vP;vec3 gE;float ln(float d,float w){float f=fwidth(d);return 1.-smoothstep(w,w+f,abs(d));}').replace('#include <color_fragment>', `
      float cl=floor(vR.z+.5),hw=cl==3.?10.:cl==2.?6.5:cl==1.?4.5:5.5;float x=vR.x,y=vR.y;vec4 n2=texture2D(uNoise,vP.xz*.11),n3=texture2D(uNoise,vP.xz*.9),n1=texture2D(uNoise,vP.xz*.017);
      vec3 c=vec3(.075,.077,.08)*(.75+.42*n2.g+.35*n3.r);float mark=0.,yel=0.;float end=smoothstep(7.,9.,vR.w);float f=clamp(1.-fwidth(y)*.4,0.,1.);
      if(cl==3.){float dash=step(fract(y/9.),.38);mark=ln(abs(x)-hw+.5,.09)+(ln(abs(x)-3.55,.075)+ln(abs(x)-6.6,.075))*dash;}
      else if(cl==2.){float dash=step(fract(y/7.),.42);mark=ln(x,.07)+ln(abs(x)-3.35,.06)*dash+ln(abs(x)-hw+.35,.06);}
      else if(cl==1.){mark=ln(x,.06)*step(fract(y/6.),.5);}
      else{vec2 q=vec2(x,y)/vec2(.9,.45);vec2 w=fwidth(q);q.x+=.5*mod(floor(q.y),2.);vec2 a=abs(fract(q)-.5);float e=max(smoothstep(.46-w.x,.5,a.x),smoothstep(.43-w.y,.5,a.y))*clamp(1.4-max(w.x,w.y)*2.5,0.,1.);c=vec3(.34,.325,.30)*(.8+.4*n2.g)*(1.-.35*e);end=1.;}
      // yaya geçidi
      if(cl>.5&&cl<2.5){float z=1.-smoothstep(1.4,1.5,abs(vR.w-10.6));mark=mix(mark*end,step(fract(x/1.05+.25),.5)*step(abs(x),hw-.6),z);}else mark*=end;
      if(cl==0.){float r=ln(abs(x)-.72,.05);c=mix(c,vec3(.32,.33,.35),r);mark=0.;}
      c*=1.-.22*smoothstep(.56,.62,n1.g)*step(.5,cl);${TY ? 'c=cl==0.?mix(vec3(1.,.82,.60),vec3(.95,.72,.50),step(.5,fract(y/3.)))*(1.-.5*ln(abs(x)-.72,.09)):vec3(.24,.29,.40);c=mix(c,vec3(.98),clamp(mark,0.,1.));' : 'c=mix(c,vec3(.62,.62,.6),clamp(mark,0.,1.)*(.62+.3*n3.r)*mix(.6,1.,f));'}
      float ly=(mod(y+15.,30.)-15.)*.13,lx=(abs(x)-hw)*.12;gE=c*vec3(1.,.66,.34)*uNight*exp(-ly*ly-lx*lx)*(cl==0.?1.3:2.4);diffuseColor.rgb=c;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;');
  }; m.customProgramCacheKey = () => 'yol'; return m;
}
export function makeRoads(scene, solid) {
  const rm = roadMaterial(), B = new Map(), get = (x, z) => { const k = Math.floor((x - X0) / 512) + ',' + Math.floor((z - Z0) / 512); let b = B.get(k); if (!b) B.set(k, b = { P: [], R: [], N: [], I: [], sP: [], sN: [], sC: [], sM: [], sU: [], sI: [] }); return b; };
  for (const r of roads) {
    const dir = i => { const a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 1), x = r.p[b * 3] - r.p[a * 3], z = r.p[b * 3 + 2] - r.p[a * 3 + 2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    const hw = r.hw, sw = SW[r.cls]; let b = null, prev = -1, sprev = -1;
    for (let i = 0; i < r.n; i++) {
      const x = r.p[i * 3], y = r.p[i * 3 + 1] + .03, z = r.p[i * 3 + 2]; const nb = get(x, z), change = nb !== b; if (change && b && i) i--; if (change) { b = nb; prev = -1; sprev = -1; }
      const X = r.p[i * 3], Y = r.p[i * 3 + 1] + .03, Z = r.p[i * 3 + 2], [dx, dz] = dir(i), end = Math.min(nodes[r.a].length > 2 ? r.s[i] : 99, nodes[r.b].length > 2 ? r.len - r.s[i] : 99), base = b.P.length / 3;
      for (let k = 0; k < 3; k++) { const o = (k - 1) * hw; b.P.push(X - dz * o, Y, Z + dx * o); b.N.push(0, 1, 0); b.R.push(o, r.s[i], r.cls, end); }
      if (prev >= 0) for (let k = 0; k < 2; k++) b.I.push(prev + k, prev + k + 1, base + k, prev + k + 1, base + k + 1, base + k); prev = base;
      // kaldırım (sağ+sol): bordür, üst, dış etek
      const sb = b.sP.length / 3, near = end < hw + 3 && r.cls > 0, H = near ? -.05 : .15, sk = r.br ? .0 : 1.3; const gc = TY ? (r.cls === 3 ? [.80, .82, .86] : [.86, .78, .63]) : r.cls === 3 ? [.38, .38, .37] : [.44, .425, .40];
      for (const sd of [-1, 1]) { const q = (o, h, nx, ny) => { b.sP.push(X - dz * o * sd, Y + h, Z + dx * o * sd); b.sN.push(-dz * nx * sd, ny, dx * nx * sd); b.sC.push(...gc); b.sM.push(TY ? 0 : 1, .92, 0, 0); b.sU.push(o, r.s[i]); }; q(hw, -.05, -1, 0); q(hw, H, -1, 0); q(hw, H, 0, 1); q(hw + sw, H, 0, 1); q(hw + sw, H, 1, 0); q(hw + sw, H - sk - .02, 1, 0); }
      if (sprev >= 0) for (const o of [0, 6]) for (const k of [0, 2, 4]) { const a = sprev + o + k, c = sb + o + k; o ? b.sI.push(a, a + 1, c, a + 1, c + 1, c) : b.sI.push(a, c, a + 1, a + 1, c, c + 1); } sprev = sb;
    }
  }
  // kavşak yamaları
  nodes.forEach((l, ni) => { if (l.length < 3) return; const r0 = l[0], at = r0.p, i0 = r0.a === ni ? 0 : r0.n - 1; const x = at[i0 * 3], y = at[i0 * 3 + 1] + .05, z = at[i0 * 3 + 2], R = Math.max(...l.map(r => r.hw)) + 1.5, b = get(x, z), s = b.P.length / 3; b.P.push(x, y, z); b.N.push(0, 1, 0); b.R.push(99, 7, 3, 0); for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2; b.P.push(x + Math.cos(a) * R, y, z + Math.sin(a) * R); b.N.push(0, 1, 0); b.R.push(99, 7, 3, 0); if (k) b.I.push(s, s + k + 1, s + k); } });
  for (const b of B.values()) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.N, 3)); g.setAttribute('aR', new T.Float32BufferAttribute(b.R, 4)); g.setIndex(b.I); const m = new T.Mesh(g, rm); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
    const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(b.sP, 3)); h.setAttribute('normal', new T.Float32BufferAttribute(b.sN, 3)); h.setAttribute('color', new T.Float32BufferAttribute(b.sC, 3)); h.setAttribute('aM', new T.Float32BufferAttribute(b.sM, 4)); h.setAttribute('uv', new T.Float32BufferAttribute(b.sU, 2)); h.setIndex(b.sI); const k = new T.Mesh(h, solid); k.receiveShadow = true; k.matrixAutoUpdate = false; scene.add(k);
  }
}
