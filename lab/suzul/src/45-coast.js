/* ---------- Coast chunks: 160 m slices of land, cliff, beach and sea, each with its own scenery ---------- */
const scene=new T.Scene(),CL=160,SEG=40,FAR=21;
const COLS=[];for(const u of[-3200,-1700,-900,-450,-220,-120,-80,-60,-50,-46])COLS.push([u,0]);for(const u of[-41,-36,-28,-20,-12,-5.01])COLS.push([u,0]);for(const f of[0,.12,.3,.5,.7,.88,1])COLS.push([-4.99+f*4.98,f,1]);for(const u of[.01,2,5,10,18,28,42,60,85,115,150,195,250,320,410,530,700,950,1350,2000,3200])COLS.push([u,1]);
function buildChunk(k){const P=[],Q=[],A=[],B=[],I=[],n=COLS.length;
 for(let j=0;j<=SEG;j++){const d=k*CL+j*CL/SEG,e=E(d),es=Es(d),de=(E(d+2)-E(d-2))/4,h=H(d),bi=bioF(d);
  for(const[u,f,face]of COLS){let x=(u>60||u<-120)?lerp(e,es,min(1,(abs(u)-60)/200)):e,y,nx=0,ny=1,nz=0;
   if(face){const b=sin(f*PI)*(1.6*n1(d/9+f)+1.2*n1(d/4.3));x+=u+b;y=lerp(4,h,f);const l=1/sqrt(1+de*de+.02);nx=-l;ny=.14*l;nz=-de*l}
   else if(u>0){x+=u;y=land(u,d);const gx=(land(u+2,d)-land(max(0,u-2),d))/(u<2?2+u:4),gd=(land(u,d+3)-land(u,d-3))/6,l=1/sqrt(1+gx*gx+gd*gd);nx=-gx*l;ny=l;nz=gd*l}
   else{x+=u;y=u>-BEACH?4*(u+BEACH)/(BEACH-FACE):0}
   P.push(x,y,-d);Q.push(nx,ny,nz);A.push(u,f);B.push(bi)}}
 for(let j=0;j<SEG;j++)for(let i=0;i<n-1;i++){const a=j*n+i,b=a+n;I.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(Q,3));g.setAttribute('uv2',new T.Float32BufferAttribute(A,2));g.setAttribute('bio',new T.Float32BufferAttribute(B,1));g.setIndex(I);
 const m=new T.Mesh(g,landMat);m.frustumCulled=false;const pr=new T.Mesh(props(k),propMat);pr.frustumCulled=false;scene.add(m,pr);return{m,pr}}

/* Homes beside the mailboxes, one style per region. F places a part in the home's own frame; the front faces -x (the sea). */
const HOUSE=[
 (b,F)=>{b.add(QB,F(0,2,0,5,4,7),'#f3e7cf',.76).add(ROOF,F(0,4,0,7.8,2.6,6,0,PI/2),'#c25a3c',.79).add(QB,F(.8,5.6,2.2,.8,2.2,.8),'#a08068',.77).add(QB,F(-2.52,1.1,0,.12,2.2,1.1),'#7a5a44',.8);for(const o of[-2.1,2.1])b.add(QB,F(-2.52,2.3,o,.12,1.1,1.2),'#ffd889',.9)},
 (b,F)=>{b.add(TAP,F(0,5.5,0,3.2,11,3.2),'#f1dcc2',.76).add(PINE,F(0,12.1,0,2.2,2.8,2.2),'#8a7466',.79).add(QB,F(-2.9,1.1,0,.5,2.2,1.1),'#6b4a38',.8).add(QB,F(-2.3,5,.9,.5,.9,.8),'#ffd889',.9).add(QB,F(-1.9,7.2,-.6,.5,.8,.7),'#ffd889',.9)},
 (b,F)=>{b.add(QB,F(0,1.9,0,5,3.4,6.4),'#b8402f',.76).add(ROOF,F(0,3.6,0,7.2,2.3,6,0,PI/2),'#eef3f7',.79).add(QB,F(-2.52,1.2,0,.12,2.2,1.1),'#f4f8fb',.8);for(const o of[-1.9,1.9])b.add(QB,F(-2.52,2.2,o,.12,1.1,1.1),'#ffd889',.9)},
 (b,F)=>{for(const i of[-1,1])for(const j of[-1,1])b.add(TRUNK,F(i*2,.6,j*2,.12,1.2,.12),'#8a6a48',.72);b.add(QB,F(0,1.3,0,5.2,.3,5.2),'#a8835a',.77).add(QB,F(0,2.6,0,4.2,2.4,4.2),'#d9b98a',.76).add(PINE,F(0,5.2,0,4.3,3,4.3),'#e3c77a',.79).add(QB,F(-2.12,2.4,0,.1,1.9,1),'#7a5a44',.8)}];
function props(k){const b=new Bag(),r=rng(k*7919+13+SEED),D=()=>(k+r())*CL,at=(u,d)=>[E(d)+u,land(u,d),-d],rg=regI((k+.5)*CL),beachY=u=>u>-BEACH?4*(u+BEACH)/(BEACH-FACE):0,
  bush=(x,y,z,s,cs)=>{for(let i=0;i<4;i++)b.add(LOW,M4(x+(r()-.5)*s*1.5,y+s*(.35+r()*.35),z+(r()-.5)*s*1.5,s*(.55+r()*.35),s*(.45+r()*.3)),cs[i%cs.length],.7)},
  tufts=(n,cs,fl,spread=52)=>{for(let i=0;i<n;i++){const[x,y,z]=at(.6+r()**1.5*spread,D());for(let j=0;j<4;j++)b.add(TUFT,M4(x+(r()-.5)*.5,y+.2,z+(r()-.5)*.5,.04,.4+r()*.35,.04,(r()-.5)*.9,0,(r()-.5)*.9),cs[j%2],.3);if(fl&&i%4==0)b.add(LOW,M4(x,y+.55,z,.075),fl[(i>>2)%fl.length],.31)}},
  foot=(n,cs,big=2.1)=>{for(let i=0;i<n;i++){const d=D(),u=-6-r()**2*11,s=.3+r()**3*big;b.add(ROCK,M4(E(d)+u,3.6*(u+BEACH)/(BEACH-FACE)+s*.2,-d,s,s*.75,s,r()*3,r()*3),cs[r()<.75?0:1],.74)}},
  shore=(n,cs)=>{for(let i=0;i<n;i++){const d=D(),u=-37-r()*8,s=.5+r()**2*1.6;b.add(ROCK,M4(E(d)+u,.4,-d,s,s*.7,s,r()*3,r()*3),cs[r()<.5?0:1],.74)}},
  boat=(x,z,a,s,hull,s1,s2)=>{const F=(ox,oy,oz,sx,sy,sz)=>new T.Matrix4().multiplyMatrices(M4(x,0,z,s,s,s,0,a),M4(ox,oy,oz,sx,sy,sz));b.add(SPH,F(0,.7,0,1.3,1,4.2),hull,.76).add(TRUNK,F(0,6,0,.09,11,.09),'#5d4630',.8);
   const S=(q,c)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q,3));g.setAttribute('normal',new T.Float32BufferAttribute([-1,.3,0,-1,.3,0,-1,.3,0],3));b.add(g,F(0,0,0,1,1,1),c,.82)};
   S([0,1.8,.2,0,11.4,.1,.9,1.9,4.2],s1);if(s2)S([0,1.8,-.3,0,10,-.2,.6,1.6,-3.8],s2)};
 if(rg==0){ /* white cliffs: bushes, round trees, flowers, sheep, cottages, sails */
  for(let i=0;i<7;i++){const[x,y,z]=at(2+r()*70,D());bush(x,y,z,.7+r()*1.3,['#5d7a35','#4c6a30','#6f8a3c'])}
  for(let i=0;i<9;i++){const[x,y,z]=at(120+r()*500,D()),s=3+r()*3;b.add(TRUNK,M4(x,y+s*.4,z,s*.12,s,s*.12),'#5d4630',.72);bush(x,y+s*.7,z,s*1.1,['#5d7a35','#4c6a30','#6f8a3c'])}
  tufts(150,['#8c9444','#6e7a36'],['#f7efdc','#e86a4c','#f3c24a']);foot(46,['#f6efe0','#d8cbb6']);shore(30,['#6b5a4a','#85705a']);
  if(r()<.6){const d0=D(),u0=36+r()*70,n=4+floor(r()*5);for(let i=0;i<n;i++){const[x,y,z]=at(u0+r()*22,d0+r()*22),a=r()*6.3,cx=cos(a),sz=sin(a);b.add(LOW,M4(x,y+.75,z,.75,.55,.5,0,-a),'#fbf4e6',.78);b.add(SPH,M4(x+cx*.75,y+.95,z+sz*.75,.26,.22,.2,0,-a),'#38322f',.8);for(const q of[-.35,.35])b.add(TRUNK,M4(x+cx*q,y+.2,z+sz*q,.07,.5,.07),'#38322f',.8)}}
  if(r()<.45){const[x,y,z]=at(80+r()*90,D());HOUSE[0](b,frameM(x,y,z,r()*3))}
  if(r()<.5){const d=D();boat(E(d)-170-r()*650,-d,(r()-.5)*1.4,1+r()*.8,'#f4ead6','#fdf6e6','#e0603f')}
 }else if(rg==1){ /* fairy chimneys: dry scrub, poplars, rock spires in the valley and a few on the plateau */
  for(let i=0;i<9;i++){const[x,y,z]=at(2+r()*90,D());bush(x,y,z,.5+r()*.9,['#8a8f4a','#a39a55','#767c3e'])}
  for(let i=0;i<6;i++){const[x,y,z]=at(110+r()*500,D()),s=5+r()*5;b.add(TRUNK,M4(x,y+s*.25,z,s*.05,s*.5,s*.05),'#6b5540',.72);b.add(PINE,M4(x,y+s*.62,z,s*.16,s,s*.16),r()<.5?'#6f8a3a':'#7d9440',.7)}
  tufts(70,['#c9b56a','#b3a05a'],['#b58ad0','#f3c24a']);foot(26,['#f4e2c6','#e3c5a4'],2.6);
  const chim=(x,y,z,h,w)=>{const i=floor(r()*3);b.add(TAP,M4(x,y+h*.5,z,w,h,w,0,r()*6),['#f1dcc2','#ecd0b4','#f6e6d0'][i],.74+.01*i);b.add(PINE,M4(x,y+h*1.09,z,w*.62,h*.24,w*.62,0,r()*6),r()<.5?'#8a7466':'#9c8272',.79)};
  for(let c=0;c<5;c++){const d=D(),u=-58-r()**1.4*620,n=1+floor(r()*4);for(let i=0;i<n;i++){const h=(9+r()*26)*(u>-220?1:.7);chim(E(d)+u+(r()-.5)*26,0,-d+(r()-.5)*26,h,2.2+h*.13)}}
  for(let c=0;c<2;c++){const[x,y,z]=at(170+r()*700,D());chim(x,y-1,z,8+r()*12,3+r()*2)}
 }else if(rg==2){ /* fjords: snowy pines, dark rock, ice floes, red cabins by the water */
  const pine=(x,y,z,s)=>{b.add(TRUNK,M4(x,y+s*.12,z,s*.05,s*.3,s*.05),'#4a3a30',.72);for(let i=0;i<3;i++){const q=1-i*.26,yy=y+s*(.3+i*.24);b.add(PINE,M4(x,yy,z,s*.3*q,s*.42,s*.3*q),i%2?'#2f5d4a':'#356a52',.7+i*.004);b.add(PINE,M4(x,yy+s*.09,z,s*.22*q,s*.26,s*.22*q),'#f4f8fb',.71+i*.004)}};
  for(let c=0;c<6;c++){const d0=D(),u0=14+r()*260,n=2+floor(r()*5);for(let i=0;i<n;i++){const[x,y,z]=at(u0+r()*26,d0+(r()-.5)*30);pine(x,y,z,5+r()*5)}}
  for(let i=0;i<10;i++){const[x,y,z]=at(3+r()*120,D()),s=.6+r()*1.4;b.add(ROCK,M4(x,y+s*.3,z,s,s*.7,s,r()*3,r()*3),'#5a6068',.74);b.add(LOW,M4(x,y+s*.72,z,s*.8,s*.35,s*.8),'#f4f8fb',.75)}
  tufts(26,['#9a8f5a','#857a4c'],null,40);foot(40,['#4a5058','#6a7078'],2.6);shore(26,['#3c4248','#555b62']);
  for(let i=0;i<8;i++){const d=D(),s=2+r()*5;b.add(ROCK,M4(E(d)-70-r()*520,.05,-d,s,.45,s*(.6+r()*.5),0,r()*6),'#f4f8fb',.76+.01*(i%3))}
  if(r()<.5){const d=D(),u=-24-r()*6,x=E(d)+u,y=beachY(u),F=frameM(x,y+1.6,-d,(r()-.5)*.6);for(const i of[-1,1])for(const j of[-1,1])b.add(TRUNK,F(i*2,-.9,j*2.6,.12,2,.12),'#4a3a30',.72);HOUSE[2](b,F)}
  if(r()<.35){const d=D();boat(E(d)-120-r()*400,-d,(r()-.5)*1.4,.8+r()*.4,'#8a3a2e','#f4ead6')}
 }else{ /* tropical islands: palms, bright flowers, huts on the sand, canoes, islets */
  const palm=(x,y,z,s,lean)=>{const a=r()*6.3,dx=sin(a)*lean*s,dz=cos(a)*lean*s,mx=x+dx*.35,my=y+s*.55,mz=z+dz*.35,tx=x+dx,ty=y+s,tz=z+dz;
   b.add(TRUNK,segM(x,y-.3,z,mx,my,mz,s*.04),'#a8835a',.72).add(TRUNK,segM(mx,my,mz,tx,ty,tz,s*.032),'#9a7650',.72);
   for(let i=0;i<7;i++){const yaw=i/7*6.283+r()*.5,p=.25+r()*.35,L=s*(.4+r()*.12),cx=sin(yaw)*cos(p),cz=cos(yaw)*cos(p);b.add(FROND,ypM(tx+cx*L*.5,ty-sin(p)*L*.5,tz+cz*L*.5,s*.1,s*.03,L*.5,yaw,p),['#3f9a3a','#55b045','#2f8a3a'][i%3],.7+.005*(i%3))}};
  for(let i=0;i<12;i++){const d=D(),sand=r()<.3,u=sand?-10-r()*22:2+r()*150;palm(E(d)+u,sand?beachY(u):land(u,d),-d,6+r()*5,.15+r()*.3)}
  for(let i=0;i<10;i++){const[x,y,z]=at(3+r()*120,D());bush(x,y,z,1+r()*1.6,['#2f8a3a','#3f9a3a','#55b045'])}
  tufts(90,['#3f8f3a','#58a840'],['#f0486a','#ffb03a','#ffffff','#ff7ab0']);foot(16,['#5f554c','#756a5e'],2.4);
  if(r()<.4){const d=D(),u=-16-r()*14;HOUSE[3](b,frameM(E(d)+u,beachY(u),-d,(r()-.5)*.8))}
  if(r()<.5){const d=D();boat(E(d)-150-r()*500,-d,(r()-.5)*1.4,.9+r()*.5,'#19a7b5','#ffb03a')}
  if(r()<.3){const d=D(),x=E(d)-260-r()*600,R=9+r()*10;b.add(CYL,M4(x,.25,-d,R,.7,R*.8),'#f6e7b8',.78).add(LOW,M4(x,.6,-d,R*.62,R*.26,R*.5),'#4f9a3a',.7);palm(x+R*.2,.9+R*.2,-d,7+r()*3,.3);palm(x-R*.3,.9+R*.15,-d+2,6+r()*3,.25)}
 }
 /* letter stops: home, mailbox and someone waiting */
 for(const s of stopsNear(k*CL,0,CL)){const a=(h1(s.j*5.7)-.5)*.5,F=frameM(E(s.d+3)+s.u+13,land(s.u+13,s.d+3),-(s.d+3),a);HOUSE[s.r](b,F);
  b.add(TRUNK,M4(s.x,s.y+.55,-s.d,.07,1.1,.07),'#5d4630',.72).add(QB,M4(s.x,s.y+1.28,-s.d,.5,.34,.36),'#d94b30',.8).add(QB,M4(s.x,s.y+1.52,-s.d+.2,.06,.3,.2),'#f6ecd9',.81);
  const vx=s.x+1.4,vz=-s.d-1.8,vy=land(s.u+1.4,s.d+1.8);b.add(PINE,M4(vx,vy+.75,vz,.36,1.5,.36),['#4a7893','#b8483a','#c03a2e','#f08a3c'][s.r],.84).add(SPH,M4(vx,vy+1.6,vz,.24),'#e9b08c',.43).add(PINE,M4(vx,vy+1.9,vz,.44,.24,.44),['#e3c77a','#e3c77a','#3f6fb5','#e3c77a'][s.r],.86)}
 /* a lighthouse (a stone tower among the chimneys) every 1500 m */
 for(let s=max(1,Math.ceil(k*CL/STAGE));s*STAGE<(k+1)*CL;s++){const d=s*STAGE,x=E(d)-66,z=-d,L=REGS[regI(d)].lh;
  for(let i=0;i<14;i++)b.add(ROCK,M4(x+(r()-.5)*15,.4,z+(r()-.5)*15,2+r()*2.4,1.6+r(),2+r()*2,r(),r()),rg==1?'#d8c19c':rg==2?'#4a5058':'#8a7866',.74);
  for(let i=0;i<6;i++)b.add(new T.CylinderGeometry(3.5-(i+1)*.24,3.5-i*.24,6.4,20),M4(x,4.4+i*6.4,z),L[i%2],i%2?.76:.8);
  b.add(CYL,M4(x,40.2,z,3,.7,3),'#2a3442',.7).add(CYL,M4(x,42.4,z,1.5,3.8,1.5),'#ffd889',.9).add(CONE,M4(x,45.4,z,2.1,2.4,2.1),L[2],.8).add(SPH,M4(x,46.8,z,.35),'#2a3442',.7)}
 return b.geo()}
const chunks=new Map(),dropChunk=c=>{scene.remove(c.m,c.pr);c.m.geometry.dispose();c.pr.geometry.dispose()};
function stream(d0,d1,budget){const k0=floor(d0/CL)-1,k1=floor(d1/CL)+FAR;for(const[k,c]of chunks)if(k<k0-1||k>k1+1){dropChunk(c);chunks.delete(k)}
 for(let k=k0;k<=k1&&budget>0;k++)if(!chunks.has(k)){chunks.set(k,buildChunk(k));budget--}}
function resetChunks(){for(const c of chunks.values())dropChunk(c);chunks.clear()}
const farSea=new T.Mesh(geo([-9000,-1.5,2000,1500,-1.5,2000,-9000,-1.5,-9000,1500,-1.5,-9000],[0,1,0,0,1,0,0,1,0,0,1,0],new Array(16).fill(0),[0,1,2,2,1,3]),farMat);farSea.frustumCulled=false;scene.add(farSea);
