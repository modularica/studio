/* ---------- Gulls, wind ribbons, puffs, lighthouse beam, warm-air columns, envelopes, balloons, snow ---------- */
const GM=40,gullG=(()=>{const b=new Bag();b.add(sq(),M4(0,0,0,.1,.09,.3),'#fffaf0',.85).add(SPH,M4(0,.05,-.3,.075,.07,.09),'#fffaf0',.85).add(CONE,M4(0,.04,-.42,.028,.12,.028,-PI/2),'#f0a63c',.9).add(sq(),M4(0,.0,.33,.07,.02,.12),'#fffaf0',.85);
 for(const s of[-1,1]){const g=new T.PlaneGeometry(1,1,8,2),P=g.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i)+.5,y=P.getY(i);const ch=.3*(1-x*.75);P.setXYZ(i,s*(.05+x*.95),.03,-y*ch-.05+x*.06)}const o=b.c.length;g.computeVertexNormals();for(let i=0;i<P.count;i++)g.attributes.normal.setXYZ(i,0,1,0);b.add(g,M4(0,0,0),'#dfe3e6',.85);for(let i=0;i<P.count;i++)if(abs(P.getX(i))>.8){b.c[o+i*4]=.2;b.c[o+i*4+1]=.22;b.c[o+i*4+2]=.27}}
 return b.geo()})(),flA=new T.InstancedBufferAttribute(new Float32Array(GM*2),2);for(let i=0;i<GM;i++){flA.array[i*2]=h1(i+3);flA.array[i*2+1]=.9+h1(i)*.35}gullG.setAttribute('fl',flA);
const gulls=new T.InstancedMesh(gullG,gullMat,GM);gulls.frustumCulled=false;scene.add(gulls);
const RB=46,ribG=(()=>{const n=36,s=[],I=[];for(let i=0;i<=n;i++)s.push(i/n,-1,0,i/n,1,0);for(let i=0;i<n;i++){const a=i*2;I.push(a,a+1,a+2,a+2,a+1,a+3)}const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s,3));g.setIndex(I);g.setAttribute('ro',new T.InstancedBufferAttribute(new Float32Array(RB*4),4));g.setAttribute('rd',new T.InstancedBufferAttribute(new Float32Array(RB*4),4));g.instanceCount=RB;return g})();
const rib=new T.Mesh(ribG,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uT:U.uT,uCl:U.uCl},vertexShader:`attribute vec4 ro,rd;uniform float uT;varying float vA;
vec3 path(float s){float L=rd.w;vec3 p=ro.xyz;float a=s*L;p.y+=a;p.x+=rd.x*(s*s)*L*.55+sin(s*5.+rd.z)*.5;p.z+=rd.y*s*L+cos(s*4.+rd.z)*.5;float c=smoothstep(.62,1.,s);float g=c*5.6;float r=c>0.?1.5*c:0.;p+=vec3(r*sin(g),r*(cos(g)-1.)*.9,0.)*(rd.x>=0.?1.:-1.);return p;}
void main(){float s=position.x;vec3 p=path(s),q=path(s+.01);vec3 t=normalize(q-p),v=normalize(cameraPosition-p),w=normalize(cross(t,v));float h=ro.w*1.5;float k=smoothstep(h-.55,h-.1,s)*(1.-smoothstep(h-.04,h,s));vA=k*.85;float ds=distance(p,cameraPosition);p+=w*position.y*(.02+.0011*ds)*k;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:'uniform vec3 uCl;varying float vA;void main(){gl_FragColor=vec4(uCl,vA);}',...KEEP}));rib.frustumCulled=false;scene.add(rib);
const ribs=Array.from({length:RB},(_,i)=>({t:9,i}));
/* puffs: dust, splashes, confetti and trails; each has its own colour */
const PF=140,puffM=new T.InstancedMesh(new Bag().add(LOW,M4(0,0,0),'#ffffff',.87).geo(),puffMat,PF);puffM.frustumCulled=false;scene.add(puffM);
const puffs=Array.from({length:PF},()=>({t:1,l:1,p:new T.Vector3(),v:new T.Vector3(),s:0,g:1}));let pfi=0;const _pc=new T.Color();
for(let i=0;i<PF;i++)puffM.setColorAt(i,_pc.set('#ffffff'));
const puff=(x,y,z,vx,vy,vz,s,l,c='#ffffff',g=1)=>{const p=puffs[pfi=(pfi+1)%PF];p.t=0;p.l=l;p.p.set(x,y,z);p.v.set(vx,vy,vz);p.s=s;p.g=g;puffM.setColorAt(pfi,_pc.set(c));puffM.instanceColor.needsUpdate=true};
const beam=new T.Mesh(new T.ConeGeometry(16,170,20,1,true).translate(0,-85,0).rotateZ(PI/2),new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uNight:U.uNight},vertexShader:'varying float k;void main(){k=1.-abs(position.x)/170.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float uNight;varying float k;void main(){gl_FragColor=vec4(1.,.9,.6,k*k*.3*smoothstep(.1,.8,uNight));}',...KEEP}));beam.frustumCulled=false;scene.add(beam);
/* warm air: a tall yellow column with rising streaks; the two nearest are shown */
const colMat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uT:U.uT,uNoise:U.uNoise,uNight:U.uNight},vertexShader:'varying vec2 v;varying vec3 p;void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
fragmentShader:`precision highp float;uniform float uT,uNight;uniform sampler2D uNoise;varying vec2 v;varying vec3 p;void main(){float y=v.y*210.,d=distance(p,cameraPosition);float n=texture2D(uNoise,vec2(v.x*2.,y/160.-uT*.05)).r;
 float s=fract(v.x*3.+y/70.-uT*.32+n*.25);float w=.05+.05*n;float line=smoothstep(w+.02,w,abs(s-.5))*smoothstep(.36,.5,texture2D(uNoise,vec2(v.x*3.+y/70.,y/90.-uT*.12)).g+.06);
 float f=smoothstep(0.,.05,v.y)*(1.-smoothstep(.72,1.,v.y))*smoothstep(2.,14.,d)*(1.-smoothstep(500.,900.,d));gl_FragColor=vec4(mix(vec3(1.,.80,.36),vec3(1.,.95,.74),line),f*(.2+line*.65));}`,...KEEP});
const colG=new T.CylinderGeometry(1,.8,1,48,1,true).translate(0,.5,0),cols=[0,1].map(()=>{const m=new T.Mesh(colG,colMat);m.frustumCulled=false;m.visible=false;scene.add(m);return m});
/* the letter waiting above each mailbox */
const envs=[0,1].map(()=>{const b=new Bag().add(QB,M4(0,0,0,2.3,1.5,.22),'#fffaf0',.94).add(ROOF,M4(0,.75,.13,.06,-.95,2.3,0,PI/2,0),'#f0d9b0',.95).add(QB,M4(.72,.36,-.13,.5,.5,.06),'#d94b30',.96);
 const m=new T.Mesh(b.geo(),flat);m.frustumCulled=false;m.visible=false;scene.add(m);return m});
/* hot-air balloons over the valley of the fairy chimneys */
const BN=18,balM=new T.InstancedMesh((()=>{const b=new Bag(),g=new T.SphereGeometry(1,16,12),P=g.attributes.position;for(let i=0;i<P.count;i++){let x=P.getX(i),y=P.getY(i),z=P.getZ(i);if(y<0){const k=1+y*.52;x*=k;z*=k;y*=1.3}P.setXYZ(i,x,y,z)}g.computeVertexNormals();
  let o=b.c.length;b.add(g,M4(0,0,0),'#000000',.93);for(let i=0;i<P.count;i++){const a=atan2(P.getZ(i),P.getX(i));b.c[o+i*4]=floor((a/6.2832+.5)*10+.001)%2}
  o=b.c.length;b.add(QB,M4(0,-1.78,0,.3,.24,.3),'#000000',.95);for(let i=o;i<b.c.length;i+=4)b.c[i+1]=1;
  o=b.c.length;b.add(CYL,M4(0,-1.36,0,.4,.12,.4),'#000000',.93);for(let i=o;i<b.c.length;i+=4)b.c[i]=1;return b.geo()})(),balMat,BN);
balM.frustumCulled=false;balM.count=0;scene.add(balM);for(let i=0;i<BN;i++)balM.setColorAt(i,_pc.set('#d94b30'));
const BCOL=['#d94b30','#f2c230','#2f9fb5','#7a4fa3','#f08a3c','#6fb043','#f59ac0','#27496d'],BAL=[];
/* snowfall around the camera in the fjords */
const SN=160,snowM=new T.Mesh((()=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const s=new Float32Array(SN*3);for(let i=0;i<s.length;i++)s[i]=h1(i*1.37+.2);g.setAttribute('sd',new T.InstancedBufferAttribute(s,3));g.instanceCount=SN;return g})(),
 new T.ShaderMaterial({uniforms:{uT:U.uT,uAur:U.uAur},vertexShader:`attribute vec3 sd;uniform float uT;varying vec2 v;void main(){v=position.xy;vec3 box=vec3(70.,46.,70.);
 vec3 q=mod(sd*box+vec3(uT*(sd.x-.4)*3.,-uT*(2.4+sd.y*2.2),uT*(sd.z-.5)*2.)-cameraPosition,box)-box*.5;vec4 mv=viewMatrix*vec4(cameraPosition+q,1.);mv.xy+=position.xy*(.07+sd.z*.07);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:'uniform float uAur;varying vec2 v;void main(){gl_FragColor=vec4(1.,1.,1.,(1.-smoothstep(.45,1.,length(v)))*.9*uAur);}',...KEEP}));snowM.frustumCulled=false;snowM.visible=false;scene.add(snowM);
