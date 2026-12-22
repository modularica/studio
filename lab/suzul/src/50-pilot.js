/* ---------- Pilots. A rig is the pilot, the harness and the wing, built from a look {c wing, h helmet, s scarf, j jacket, t trail} ---------- */
const cloth=pm(.55),flat=pm(.12),hairM=pm(.35,.55),scarfM=pm(.3,1.25);
const lineM=new T.ShaderMaterial({vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(.12,.14,.2,.62);}',...KEEP});
const BRN='#5a4338',BLK='#2c2a33',SKIN='#e9b08c',PS=1.18,pilotH=.93*PS,CN=22,SUB=4,AR=1.02,CR=2.75,CY=.35;
const _d=new T.Vector3(),span=(m,a,b)=>{m.position.copy(a);_d.subVectors(b,a);const l=_d.length();m.quaternion.setFromUnitVectors(UPY,_d.divideScalar(l));m.scale.set(1,l,1)};
const ik=(a,c,l1,l2,pole,out)=>{const d=_d.subVectors(c,a),L=min(d.length(),l1+l2-.001);d.normalize();const x=(l1*l1-l2*l2+L*L)/(2*L),h=sqrt(max(0,l1*l1-x*x));const p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();out.copy(a).addScaledVector(d,x).addScaledVector(p,h);c.copy(a).addScaledVector(d,L);return out};
const limbG=(r0,r1,col,id,puff=0)=>{const g=new T.CylinderGeometry(1,1,1,14,10),P=g.attributes.position;for(let i=0;i<P.count;i++){const t=P.getY(i)+.5,r=lerp(r0,r1,t)+puff*sin(t*PI)*(1+.25*sin(t*22)),cap=abs(P.getX(i))+abs(P.getZ(i))<1e-4?0:1;P.setXYZ(i,P.getX(i)*r*cap,P.getY(i),P.getZ(i)*r*cap)}g.computeVertexNormals();return new Bag().add(g,M4(0,.5,0),col,id).add(SPH,M4(0,0,0,r0,.04,r0),col,id)};
/* the wing: 22 cells along an arc, coloured by the pattern f(cell, cells from the tip, chord 0 front..1 back, underside) */
function canopyGeo(f){const P=[],Nn=[],Cc=[],I=[],R=[],K=16;
 const loop=t=>{const low=t<.5,x=low?1-t*2:(t-.5)*2,th=.17*(2.97*sqrt(x)-1.26*x-3.5*x*x+2.84*x**3-1.03*x**4)*.62;return[x,low?-th*.35:th]};
 for(let c=0;c<CN;c++){const o=P.length/3,m=min(c,CN-1-c);for(let s=0;s<=SUB;s++){const fq=s/SUB,a=((c+fq)/CN*2-1),A=a*AR,bul=sin(fq*PI)*.045,ch=1.5*sqrt(1-(a*.86)**2);
   for(let k=0;k<=K;k++){const t=k/K,[x,y]=loop(t),yy=y*ch*1.5+(t<.5?-bul*.8:bul)*(x>.96?.2:1),r=CR+yy;P.push(sin(A)*r,CY+cos(A)*r,(x-.42)*ch+a*a*.1);const sg=t<.5?-1:1;Nn.push(sin(A)*sg+(fq-.5)*.9*sg*cos(A),cos(A)*sg,(x<.1?-.8:0));
    _c.set(f(c,m,x,t<.5));if(x>.86)_c.multiplyScalar(.89);Cc.push(_c.r,_c.g,_c.b,c%2?.92:.98);R.push(x*x)}}
  for(let s=0;s<SUB;s++)for(let k=0;k<K;k++){const a=o+s*(K+1)+k,b=a+K+1;I.push(a,b,a+1,a+1,b,b+1)}}
 return geo(P,Nn,Cc,I,{rip:[R,1]})}
function makeRig(look){const J=JACS[look.j]||JACS.mavi,Hh=HELS[look.h]||HELS.krem,Sc=SCAS[look.s]||SCAS.sari,Cn=CANS[look.c]||CANS.klasik;
 const rig=new T.Group(),body=new T.Group(),canopy=new T.Group(),upper=new T.Group(),head=new T.Group();rig.add(body,canopy);body.add(upper);upper.add(head);head.position.set(0,.6,0);
 const mk=(bag,m,par=body)=>{const x=new T.Mesh(bag.geo?bag.geo():bag,m);x.frustumCulled=false;par.add(x);return x};
 /* jacket, harness and backpack, collar */
 mk(new Bag().add(sq(.75,.85,26,20),M4(0,.24,0,.27,.34,.2),J.a,.10).add(sq(.8,.9,26,18),M4(0,-.12,.02,.31,.27,.27),J.b,.17)
  .add(SPH,M4(-.21,.45,0,.13,.12,.14),J.a,.10).add(SPH,M4(.21,.45,0,.13,.12,.14),J.a,.10),cloth,upper);
 {const b=new Bag();b.add(BOX,M4(0,.1,.235,.2,.16,.12),BRN,.24).add(BOX,M4(0,.02,.32,.16,.075,.06),'#6b5144',.29).add(BOX,M4(0,.19,.33,.13,.012,.03),BLK,.2);
  for(const s of[-1,1])b.add(BOX,M4(s*.125,.36,.185,.032,.17,.03,-.12,0,s*.1),BLK,.22).add(BOX,M4(s*.13,.5,.02,.034,.03,.17),BLK,.22).add(BOX,M4(s*.125,.28,.225,.045,.02,.02),'#c9c2b4',.33);
  b.add(BOX,M4(0,.33,.205,.12,.02,.02),BLK,.22);mk(b,flat,upper)}
 mk(new Bag().add(new T.TorusGeometry(.15,.062,12,24),M4(0,.55,.03,1,1,1.1,PI/2-.25),J.k,.36),cloth,upper);
 /* head, helmet and its extras, hair */
 mk(new Bag().add(CYL,M4(0,.0,0,.07,.16,.07),SKIN,.43).add(sq(.95,.95),M4(0,.17,-.01,.155,.17,.16),SKIN,.43),flat,head);
 let spin=null;{const hb=new Bag().add(new T.SphereGeometry(1,28,16,0,PI*2,0,PI*.56),M4(0,.235,0,.225,.215,.24),Hh.c,.5).add(new T.TorusGeometry(1,Hh.x=='ponpon'?.075:.045,8,30),M4(0,.197,0,.219,.234,.3,PI/2),Hh.r,.55);
  const vent=(a,e,l)=>{const cx=sin(a)*cos(e),cy=sin(e),cz=cos(a)*cos(e);const m=new T.Matrix4().lookAt(new T.Vector3(cx,cy,cz),new T.Vector3(),new T.Vector3(0,1,0));m.setPosition(cx*.222,.235+cy*.212,cz*.237);m.scale(new T.Vector3(l,.02,.012));hb.add(BOX,m,BLK,.62)};
  if(Hh.x!='ponpon'){for(const a of[-.42,.42]){vent(a,.32,.045);vent(a*1.05,.78,.05)}vent(-1.2,.45,.05);vent(1.2,.45,.05)}
  hb.add(new T.TorusGeometry(1,.03,8,30,PI),M4(0,.24,0,.226,.219,.24,0,PI/2),Hh.s,.57);
  if(Hh.x=='kedi')for(const s of[-1,1])hb.add(CONE,M4(s*.125,.43,0,.062,.14,.045,0,0,-s*.38),Hh.c,.58).add(CONE,M4(s*.125,.425,.02,.036,.09,.03,0,0,-s*.38),Hh.s,.59);
  if(Hh.x=='ponpon')hb.add(LOW,M4(0,.475,0,.08),Hh.s,.58);
  if(Hh.x=='pervane'){hb.add(CYL,M4(0,.48,0,.012,.08,.012),BLK,.62);spin=mk(new Bag().add(BOX,M4(0,0,0,.15,.007,.03),Hh.s,.63).add(BOX,M4(0,0,0,.03,.007,.15),'#d94b30',.64).add(SPH,M4(0,0,0,.028),BLK,.62),flat,head);spin.position.set(0,.525,0)}
  mk(hb,flat,head);
  const h=new Bag(),r=rng(9);for(let L=0;L<2;L++)for(let i=0;i<17;i++){const a=(i/16*2-1)*2.05,g=new T.ConeGeometry(.052,1,7,5),P=g.attributes.position,len=.2+r()*.08-L*.03-.03*abs(a),out=.05+r()*.05;for(let j=0;j<P.count;j++){const t=.5-P.getY(j),w=P.getX(j)/.052,z=P.getZ(j)/.052;const rr=.052*(1-t)**.55*(.75+t);P.setXYZ(j,w*rr,-t*len,z*rr*.8+out*t*t*1.6-(t>.8?.02:0))}
    const Q=P.array;for(let j=0;j<P.count;j++){const t=-Q[j*3+1]/len;const a0=(j%8)/7*6.283;const rr=.056*sqrt(max(0,1-t*t*.98))*(t>.97?.2:1);Q[j*3]=cos(a0)*rr;Q[j*3+2]=sin(a0)*rr*.8+out*t*t*1.6}g.computeVertexNormals();
    h.add(g,new T.Matrix4().multiplyMatrices(M4(0,.2-L*.012,0,1,1,1,0,a),M4((r()-.5)*.02,0,.165+L*.03)),['#b3552b','#c4632f','#9c4623'][floor(r()*3)],[.66,.71,.76][i%3])}
  for(const x of h.p.keys())if(x%3==1)h.p[x]-=.2;mk(h,hairM,head).position.y=.2}
 /* scarf */
 mk((()=>{const b=new Bag(),g=new T.BoxGeometry(.065,.5,.02,2,12,1);b.add(g,M4(.04,-.31,0),Sc.a,.83);b.add(g,M4(-.05,-.25,.01,.8,.8,1),Sc.b,.88);return b})(),scarfM,upper).position.set(.05,.55,.17);
 mk(new Bag().add(new T.TorusGeometry(.1,.04,10,20),M4(0,.6,.02,1,1,1,PI/2-.15),Sc.a,.83),flat,upper);
 const arms=[-1,1].map(s=>({s,u:mk(limbG(.1,.085,J.a,.12,.035),cloth),f:mk(limbG(.05,.095,J.a,.19,.03),cloth),h:mk(new Bag().add(sq(.8,.8),M4(0,0,0,.05,.06,.05),SKIN,.43).add(new T.TorusGeometry(.062,.012,6,14),M4(0,-.005,0),'#d94b30',.6),flat)}));
 const legs=[-1,1].map(s=>({s,t:mk(limbG(.115,.085,BLK,.26),cloth),c:mk(limbG(.05,.08,BLK,.31),cloth),b:mk(new Bag().add(BOX,M4(0,-.02,-.05,.062,.055,.13),'#6d5847',.46).add(BOX,M4(0,-.075,-.05,.066,.02,.137),'#efe3cb',.52),flat)}));
 /* wing, lines, risers */
 mk(canopyGeo(Cn.f),canMat,canopy);
 {const L=[];for(const s of[-1,1])for(let i=0;i<9;i++)for(const zf of[-.3,.35]){const a=s*(i+.6)/9.6,A=a*AR,ch=1.5*sqrt(1-(a*.86)**2);L.push(s*.3,1.02,zf*.12,sin(A)*(CR-.03),CY+cos(A)*(CR-.03),zf*ch+a*a*.1)}
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(L,3));const ln=new T.LineSegments(lg,lineM);ln.frustumCulled=false;canopy.add(ln);
  const rg=limbG(.014,.017,BLK,.22).geo();for(const s of[-1,1])for(const z of[-.03,.05])span(mk(rg,flat,canopy),new T.Vector3(s*.15,.46,.02),new T.Vector3(s*.3,1.03,z))}
 rig.scale.setScalar(PS);scene.add(rig);
 return{rig,body,canopy,upper,head,arms,legs,spin,look:{...look},free(){scene.remove(rig);rig.traverse(o=>{if(o.geometry)o.geometry.dispose()})}}}
