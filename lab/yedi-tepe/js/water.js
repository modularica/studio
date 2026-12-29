// Boğaz suyu
import * as T from './three.js';
import { U } from './mat.js';
import { SKY_GLSL } from './sky.js';
import { TY, SD16, NX, NZ, X0, Z0, CELL, rng, TAU, clamp } from './core.js';
function waveNormals(N = 256) {
  const r = rng(77), W = []; for (let i = 0; i < 60; i++) { const k = 2 + Math.floor(Math.pow(r(), 1.3) * 26), a = (r() - .5) * 3.0 + (r() < .3 ? 1.4 : 0); W.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * TAU, 1 / Math.pow(k, .96)]); }
  const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let h = 0, gx = 0, gy = 0; for (const [i, j, p, a] of W) { const q = TAU * (i * x + j * y) / N + p, c = Math.cos(q) * a; h += Math.sin(q) * a; gx += c * i; gy += c * j; } const k = (y * N + x) * 4; d[k] = clamp(128 + gx * 4.4, 0, 255); d[k + 1] = clamp(128 + gy * 4.4, 0, 255); d[k + 2] = clamp(128 + h * 24, 0, 255); d[k + 3] = 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export function makeWater(scene, sky, q) {
  const s8 = new Uint8Array(NX * NZ); for (let i = 0; i < s8.length; i++) s8[i] = clamp(128 + SD16[i] / 50, 0, 255);
  const st = new T.DataTexture(s8, NX, NZ, T.RedFormat); st.minFilter = st.magFilter = T.LinearFilter; st.unpackAlignment = 1; st.needsUpdate = true;
  const un = { ...sky.un, uTime: U.time, uNrm: { value: waveNormals() }, uSdf: { value: st }, uNoise: U.noise, uRef: { value: null }, uRefOn: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uFog: { value: TY ? .00024 : .00019 }, uFogC: { value: sky.fog } };
  const mat = new T.ShaderMaterial({
    uniforms: un, vertexShader: 'varying vec3 vP;varying vec4 vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vC=projectionMatrix*viewMatrix*w;gl_Position=vC;}',
    fragmentShader: `${SKY_GLSL}uniform float uTime,uRefOn,uFog;uniform sampler2D uNrm,uSdf,uNoise,uRef;uniform vec2 uRes;uniform vec3 uFogC;varying vec3 vP;varying vec4 vC;
      void main(){vec3 V=cameraPosition-vP;float D=length(V);V/=D;vec2 p=vP.xz;
      vec2 n1=texture2D(uNrm,p*.0105+vec2(uTime*.006,uTime*.003)).xy-.5,n2=texture2D(uNrm,p*.034-vec2(uTime*.011,-uTime*.008)).xy-.5,n3=texture2D(uNrm,p*.13+vec2(-uTime*.02,uTime*.028)).xy-.5;
      float big=texture2D(uNoise,p*.0012+uTime*.0004).b;float am=mix(.5,1.15,smoothstep(.3,.7,big));
      vec2 g=(n1*.55+n2*.75+n3*.62*clamp(90./D,0.,1.))*am;float fl=1./(1.+D*.0011);g*=fl;vec3 N=normalize(vec3(-g.x,1.,-g.y));
      float sd=(texture2D(uSdf,vec2((p.x-(${(X0 - CELL / 2).toFixed(1)}))/${(NX * CELL).toFixed(1)},(p.y-(${(Z0 - CELL / 2).toFixed(1)}))/${(NZ * CELL).toFixed(1)})).r*255.-128.);
      float nv=max(dot(N,V),.0);float F=.02+.98*pow(1.-nv,5.);F=min(F,.62);
      vec3 R=reflect(-V,N);R.y=abs(R.y)+.10+.10*am;vec3 sk=skyCol(normalize(R));
      float li=mix(1.,.05,uNight);vec3 deep=mix(vec3(.006,.058,.078),vec3(.012,.115,.125),big)*li;vec3 sh=vec3(.03,.19,.17)*li;
      float cl=smoothstep(-34.,0.,sd);vec3 body=mix(deep,sh,cl*.45);body+=vec3(.0,.10,.09)*max(texture2D(uNrm,p*.034-vec2(uTime*.011,-uTime*.008)).b-.55,0.)*li*max(uSunD.y+.2,0.);
      if(uRefOn>.5){vec2 uv=gl_FragCoord.xy/uRes;uv.y=1.-uv.y;uv+=N.xz*vec2(.16,.30)*clamp(140./D,.12,1.);vec4 rf=texture2D(uRef,clamp(uv,.002,.998));sk=mix(sk,rf.rgb,rf.a*.92);}
      vec3 c=mix(body,sk,F);
      vec3 H=normalize(V+uSunD);float sp=pow(max(dot(N,H),0.),mix(520.,140.,clamp(D/900.,0.,1.)));c+=uSunC*sp*mix(5.5,.7,uNight)*smoothstep(-.03,.06,uSunD.y);
      float fo=texture2D(uNoise,p*.09+uTime*.012).r*.6+texture2D(uNoise,p*.31-uTime*.02).r*.4;float e=smoothstep(-2.6,.2,sd+sin(uTime*.9+p.x*.12+p.y*.1)*.7);float foam=smoothstep(.62-.24*e,.84-.2*e,fo)*e*.8;
      foam+=smoothstep(.84,.95,texture2D(uNrm,p*.021+uTime*.004).b*.55+fo*.5)*.22*clamp(1.-D/700.,0.,1.);c=mix(c,vec3(.80,.86,.87)*mix(1.,.10,uNight),clamp(foam,0.,1.)*.75);
${TY ? `
      {float day=mix(1.,.20,uNight);vec3 dp=vec3(.012,.33,.66),md=vec3(.03,.50,.76),lt=vec3(.20,.76,.86);
      float edge=sd+sin(uTime*.8+p.x*.10+p.y*.08)*.9;c=mix(dp,md,smoothstep(.35,.65,big));c=mix(c,md*1.12,smoothstep(-46.,-20.,edge));c=mix(c,lt,smoothstep(-15.,-13.6,edge));
      float a1=texture2D(uNoise,p*.0135+vec2(uTime*.003,0.)).g,a2=texture2D(uNoise,p*.0135-vec2(.37,uTime*.0026)).g;float ln=abs(a1-a2),fw=fwidth(ln)+.004;float rip=(1.-smoothstep(.012,.012+fw,ln))*smoothstep(.50,.66,texture2D(uNoise,p*.006).b)*clamp(1.15-D/420.,.12,1.);
      c=mix(c,vec3(.80,.97,1.),rip*.55);c=mix(c,vec3(1.),smoothstep(-3.2,-2.7,edge)*(1.-smoothstep(-1.9,-1.5,edge))*.75+smoothstep(-1.2,-.8,edge));
      float gl=step(.93,texture2D(uNrm,p*.03+uTime*.006).b)*clamp(1.-D/500.,0.,1.);c+=uSunC*gl*.25*(1.-uNight);c*=day;c=mix(c,sk*mix(1.,.8,uNight),F*.35);}` : ''}
      float f=1.-exp(-uFog*uFog*D*D);c=mix(c,uFogC,f);gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const g = new T.CircleGeometry(14000, 48); g.rotateX(-Math.PI / 2); const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = -5; scene.add(mesh);
  const W = { mesh, un, rt: null };
  // Düzlemsel yansıma (yüksek kalite)
  const cam = new T.PerspectiveCamera(), pl = new T.Plane(), v4 = new T.Vector4(), qv = new T.Vector4(), cc = new T.Color();
  W.reflect = (renderer, camera, on, hide) => {
    if (!on || camera.position.y < .3) { un.uRefOn.value = 0; return; }
    const sz = renderer.getDrawingBufferSize(new T.Vector2()); const w = Math.round(sz.x * q.refl), h = Math.round(sz.y * q.refl); if (!W.rt) W.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 0 }); else if (W.rt.width !== w || W.rt.height !== h) W.rt.setSize(w, h);
    un.uRes.value.set(sz.x, sz.y); un.uRef.value = W.rt.texture; un.uRefOn.value = 0;
    cam.copy(camera, false); cam.projectionMatrix.copy(camera.projectionMatrix); const m = camera.matrixWorld.elements;
    // y=0 düzleminde aynala
    const M = new T.Matrix4().makeScale(1, -1, 1).multiply(camera.matrixWorld).multiply(new T.Matrix4().makeScale(1, -1, 1)); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false; cam.matrixWorld.copy(M); cam.matrixWorldInverse.copy(M).invert();
    pl.set(new T.Vector3(0, 1, 0), -.05).applyMatrix4(cam.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = cam.projectionMatrix, e = P.elements;
    qv.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(qv)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w; cam.projectionMatrixInverse.copy(P).invert();
    const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); mesh.visible = false; sky.dome.visible = false; const sm = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const tm = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping;
    renderer.getClearColor(cc); const ca = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(W.rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sm; mesh.visible = true; sky.dome.visible = true; hide.forEach((o, i) => o.visible = vis[i]); un.uRefOn.value = 1;
  };
  return W;
}
