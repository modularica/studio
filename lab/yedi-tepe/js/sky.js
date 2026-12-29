// Gökyüzü, güneş, gün döngüsü, ortam ışığı
import * as T from './three.js';
import { U } from './mat.js';
import { clamp, lerp, TAU, TY } from './core.js';
const C = h => new T.Color(h);
// güneş yüksekliği (derece) → renkler
const K = (TY ? [
  [-18, '#1b2f7a', '#4a4fa6', '#c3ccff', 1.1, '#8fa0ee', '#5c5a9c', .3],
  [-7, '#27409a', '#7a62b4', '#d2c4ff', .9, '#95a2ea', '#64609e', .35],
  [-1, '#3d6fd0', '#ffa07a', '#ffb07a', .9, '#c3b4e6', '#a48a9c', .8],
  [5, '#4a9bea', '#ffd0a0', '#ffc88c', 2.6, '#f3dfe6', '#d2b48e', 1.],
  [14, '#46aaf5', '#d8f0ff', '#ffe6bd', 3.3, '#f2eef4', '#dcd09a', 1.],
  [32, '#3ba6f8', '#cdeeff', '#fff4da', 3.7, '#f3f1f6', '#dfdca0', 1.],
  [65, '#349ff5', '#c8ecff', '#fffaf0', 3.8, '#f4f3f7', '#e2e2a6', 1.]
] : [
  [-18, '#0a1734', '#3a3a58', '#a9bcf0', .75, '#52659c', '#2c2a36', .35],
  [-7, '#122348', '#5a4a68', '#b0a8dc', .5, '#5a648f', '#302c3a', .4],
  [-1, '#1d3566', '#e08a5c', '#ff8a4a', .5, '#5a6590', '#3a2f38', .8],
  [5, '#2f5f9c', '#f2b98a', '#ffae66', 2.4, '#a9a6b4', '#6b5a50', 1.],
  [14, '#2f70b8', '#d9d6cc', '#ffd9a8', 3.4, '#c0c6d2', '#86796a', 1.],
  [32, '#2467b4', '#bcd3e4', '#fff0d8', 3.9, '#c8d2e0', '#94897a', 1.],
  [65, '#1c5aa8', '#b4d0e6', '#fff8ec', 4.1, '#cdd8e6', '#9a9082', 1.]
]).map(r => [r[0], C(r[1]), C(r[2]), C(r[3]), r[4], C(r[5]), C(r[6]), r[7]]);
export const SKY_GLSL = `
uniform vec3 uZen,uHor,uSunC,uSunD;uniform float uGlow,uNight;
vec3 skyCol(vec3 d){float h=max(d.y,0.);float t=1.-exp(-h*4.2);vec3 c=mix(uHor,uZen,pow(t,.8));float s=max(dot(d,uSunD),0.);
  c+=uSunC*uGlow*(pow(s,5.)*.16*(1.-t*.6)+pow(s,42.)*.28);c=mix(c,uHor*.96,smoothstep(.0,-.06,d.y)*.6);return c;}`;
export function makeSky(scene, renderer, q) {
  const S = { hour: 16.4, speed: 1, sunDir: new T.Vector3(), night: 0, fog: C('#bcd3e4') };
  const un = { uZen: { value: C('#2467b4') }, uHor: { value: C('#bcd3e4') }, uSunC: { value: C('#fff') }, uSunD: { value: S.sunDir }, uGlow: { value: 1 }, uNight: U.night, uTime: U.time, uNoise: U.noise, uDisc: { value: 1 }, uCl: { value: 1 } }; S.un = un;
  const mk = env => new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: env ? { ...un, uDisc: { value: 0 }, uCl: { value: .6 } } : un,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `${SKY_GLSL}uniform float uTime,uDisc,uCl;uniform sampler2D uNoise;varying vec3 vD;
      float cl(vec2 p){float a=texture2D(uNoise,p*.021+uTime*.00016).b,b=texture2D(uNoise,p*.071+uTime*.0003).g,c=texture2D(uNoise,p*.29).r;return a*.62+b*.28+c*.12;}
      void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);
      if(d.y>.015){vec2 p=d.xz/(d.y+.12)*3.2;float n=cl(p),m=smoothstep(${TY ? '.54,.57' : '.50,.72'},n)*smoothstep(.015,.2,d.y)*uCl;float n2=cl(p+uSunD.xz*.5+.04);float li=clamp(.62+(n-n2)*3.2,.25,1.15);
        float s=max(dot(d,uSunD),0.);vec3 cc=mix(uHor*.72+uZen*.12,uSunC*(1.-.6*uNight)*.95+uHor*.25,li);cc*=mix(1.,.16,uNight);cc+=uSunC*pow(s,12.)*.35*(1.-m)*uGlow;c=mix(c,cc,m*.82);
        if(uNight>.2&&uDisc>.5){vec3 g=floor(d*210.);float r=fract(sin(dot(g,vec3(12.98,78.23,37.72)))*43758.5);vec3 f=fract(d*210.)-.5;c+=vec3(.9,.95,1.)*step(.9965,r)*smoothstep(.45,.0,length(f))*(uNight-.2)*(1.-m)*smoothstep(.02,.25,d.y);}}
      if(uDisc>.5){float s=dot(d,uSunD);c+=uSunC*(pow(max(s,0.),700.)*1.6+pow(max(s,0.),5000.)*4.)*(1.-uNight);c+=mix(uSunC*26.,vec3(1.9,1.95,2.1),uNight)*smoothstep(mix(.99985,.99962,uNight),.99995,s)*smoothstep(-.02,.01,d.y);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const geo = new T.SphereGeometry(1, 32, 20), dome = new T.Mesh(geo, mk(false)); dome.frustumCulled = false; dome.renderOrder = -10; dome.scale.setScalar(100); scene.add(dome); S.dome = dome;
  const sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; const sc = sun.shadow.camera; sc.near = 10; sc.far = 900; scene.add(sun, sun.target); S.sun = sun;
  const hemi = new T.HemisphereLight('#fff', '#888', 1); scene.add(hemi); S.hemi = hemi;
  scene.fog = new T.FogExp2('#bcd3e4', TY ? .00024 : .00019);
  const pm = new T.PMREMGenerator(renderer), es = new T.Scene(); es.add(new T.Mesh(geo, mk(true))); const gnd = new T.Mesh(new T.CircleGeometry(4, 24), new T.MeshBasicMaterial({ color: '#555' })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -.35; es.add(gnd);
  let rt = null, lastE = 99, lastH = -9;
  S.env = () => { const o = rt; gnd.material.color.copy(hemi.groundColor).multiplyScalar(lerp(1, .15, S.night)); rt = pm.fromScene(es, 0, .1, 10); scene.environment = rt.texture; o?.dispose(); };
  const fw = new T.Vector3(), up = new T.Vector3(), rt2 = new T.Vector3(), tmp = new T.Vector3();
  S.update = (dt, focus, radius) => {
    S.hour = (S.hour + dt * S.speed / 60 * .5 + 24) % 24;     // 1 gerçek dakika = 30 oyun dakikası
    const a = (S.hour - 12) / 24 * TAU, lat = 41 * Math.PI / 180, dec = .16; // güney = +z
    const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(a), sx = -Math.cos(dec) * Math.sin(a), sz = -(Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(a));
    tmp.set(sx, sy, sz).normalize(); const el = Math.asin(tmp.y) * 180 / Math.PI;
    let i = 0; while (i < K.length - 2 && K[i + 1][0] < el) i++; const A = K[i], Bk = K[i + 1], t = clamp((el - A[0]) / (Bk[0] - A[0]), 0, 1);
    un.uZen.value.lerpColors(A[1], Bk[1], t); un.uHor.value.lerpColors(A[2], Bk[2], t); un.uSunC.value.lerpColors(A[3], Bk[3], t); un.uGlow.value = lerp(A[7], Bk[7], t);
    S.night = U.night.value = clamp((2 - el) / 9, 0, 1); S.elev = el;
    const moon = el < -5; if (moon) { S.sunDir.set(-tmp.x * .6 - .2, Math.max(.45, -tmp.y), -tmp.z * .6 - .4).normalize(); } else S.sunDir.set(tmp.x, Math.max(tmp.y, -.02), tmp.z).normalize();
    U.sun.value.copy(S.sunDir); sun.color.copy(un.uSunC.value); sun.intensity = lerp(A[4], Bk[4], t) * (moon ? 1 : clamp((el + 2) / 4, 0, 1)); hemi.color.lerpColors(A[5], Bk[5], t); hemi.groundColor.lerpColors(A[6], Bk[6], t); hemi.intensity = TY ? 1.5 : lerp(1.1, 1.0, clamp(el / 20, 0, 1)); scene.environmentIntensity = TY ? .22 : lerp(.42, .8, S.night);
    S.fog.copy(un.uHor.value).lerp(un.uZen.value, .12); scene.fog.color.copy(S.fog);
    // gölge kutusu, teksele oturtulmuş
    const r = radius, ld = tmp.copy(S.sunDir); if (ld.y < .12) { ld.y = .12; ld.normalize(); }
    if (sc.right !== r) { sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.updateProjectionMatrix(); }
    fw.copy(ld).negate(); rt2.crossVectors(fw, up.set(0, 1, 0)).normalize(); up.crossVectors(rt2, fw); const tx = 2 * r / q.shadow, u = Math.round(focus.dot(rt2) / tx) * tx, v = Math.round(focus.dot(up) / tx) * tx, w = focus.dot(fw);
    sun.target.position.set(0, 0, 0).addScaledVector(rt2, u).addScaledVector(up, v).addScaledVector(fw, w); sun.position.copy(sun.target.position).addScaledVector(ld, 420);
    if (Math.abs(el - lastE) > 1.2 || Math.abs(S.hour - lastH) > .5) { lastE = el; lastH = S.hour; S.env(); }
  };
  return S;
}
