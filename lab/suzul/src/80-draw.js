/* ---------- Drawing one frame: pilot poses, cameras, and everything alive in the sky ---------- */
const A=(x,y,z)=>new T.Vector3(x,y,z),knee=A(),FW=A(0,0,-1),mm=new T.Matrix4(),qq=new T.Quaternion(),eu=new T.Euler(0,0,0,'YXZ'),sc=A();
/* hands on the ground: [out, up, back] for the right hand; mirrored for the left */
const GP={ready:[.4,.56,.2],lift:[.44,.86,.05],ctl:[.45,.78,0],run:[.46,.82,.09],land:[.42,.34,0],box:[.38,.12,-.06]};
function pose(p,dt,t){const g=p.g,m=p.mode,menu=S.mode=='menu',fly=m=='fly',end=m=='down',gr=!fly&&!end,amt=gr&&!menu?min(1,p.v/3.4):0,ph=p.step*PI*2,run=m=='run',
  wa=menu||!gr?1:p.wa,wl=run?min(1,p.v/LOFF)**2:0,back=wa<1?(1-wa)*2.1:(1-wa)*1.9,over=clamp(wa,0,1),cr=m=='land'&&!menu?.15*exp(-p.lt*4):0; /* back: how far the wing leans behind; wl: the weight it carries; cr: knees giving way on landing */
 g.rig.position.set(p.x,p.h+wl*.1,-p.d);g.rig.rotation.set(0,-p.psi,0,'YXZ');
 p.sw+=((-p.bank*.95)-p.sw)*4*dt;const bob=sin(t*1.7+p.i*2)*.025,ez=min(1,dt*9);
 p.lean=lerp(p.lean||0,menu?0:!gr?.06+p.push*-.16:m=='lift'&&!p.fall?-.36*clamp(p.ww*1.6,0,1):run?-.22-.16*wl:m=='land'?.16*exp(-p.lt*3):0,ez);p.look=lerp(p.look||0,!gr?-.03:m=='ctl'&&!menu&&p.ctl<.9?.5:.12*amt,ez);
 g.canopy.rotation.set(p.push*-.1+(gr?(.12-.06*amt)*over+back:0)+sin(t*1.1+p.i)*.015+(end?-min(1.25,p.downT*.9):0),0,(p.sw*.72+sin(t*.9)*.02)*over+(end?p.downT*.05:0));
 g.canopy.position.set(0,.4*(1-cos(back)),-.4*sin(back)); /* it swings about the risers, not the hips */
 g.body.rotation.set(p.lean+bob*.4,0,p.sw*.42);g.body.position.y=(gr?abs(sin(ph))*.07*amt*(1-wl*.6):bob)-cr;
 g.head.rotation.set(p.look,p.bank*-.55+sin(t*.5)*.06*(gr&&!amt?3:1),p.bank*-.1);g.upper.rotation.y=sin(ph)*.12*amt;if(g.spin)g.spin.rotation.y=t*(fly?24:8);
 for(const a of g.arms){const pull=clamp(a.s*p.bank*.42+max(0,-p.push)*.3,-.1,.34),sh=A(a.s*.235,.44,0),h=A(a.s*(.45+pull*.2),.78-pull*.95+bob,-.02+pull*.15);
  if(gr&&!menu){const q=GP[m]||GP.ctl;h.set(a.s*q[0],q[1]+sin(ph)*.04*a.s*amt,q[2]);if(m=='lift')h.lerp(A(a.s*GP.ready[0],GP.ready[1],GP.ready[2]),1-over);if(m=='box'&&a.s>0)h.set(.28,.3,-.44)}
  if(!a.c)a.c=h.clone();a.c.lerp(h,min(1,dt*10));h.copy(a.c);ik(sh,h,.3,.3,A(a.s*.9,-.8,.25),knee);span(a.u,sh,knee);span(a.f,h,knee);a.h.position.copy(h).y+=.03;a.h.rotation.z=a.s*.2}
 for(const l of g.legs){const hp=A(l.s*.12,-.2,0);let f;if(gr){const q=ph+(l.s>0?PI:0);f=A(l.s*.12,-.86+cr+max(0,cos(q))*.36*amt,-sin(q)*(.42+.16*wl)*amt+.12*amt*max(0,cos(q))+(menu||run?0:l.s*.09*(1-amt)))}else if(end)f=A(l.s*.16,-.45,-.55);else{const k=ss(0,1.4,p.air),wv=sin(t*1.9+l.s*.9)*.05;f=A(l.s*(.11),lerp(-.84,-.74,k),lerp(l.s>0?.34:-.26,-.12+wv,k)+p.v*.004)}ik(hp,f,.36,.36,gr?FW:A(l.s*.1,.3,-1),knee);span(l.t,hp,knee);span(l.c,f,knee);l.b.position.copy(f);l.b.rotation.x=gr?-(f.y+.86-cr)*1.7*amt:end?.8:.28+sin(t*1.9+l.s)*.08}
 g.rig.updateMatrixWorld(true)}
/* behind the pilot in flight; from the side for the take-off, to see the wing come up; a little to one side on the menu; circling in the shop */
function camera(p,dt,t){const cam=cams[p.i],v=views[TWO?p.i:0],por=v.h>v.w,menu=S.mode=='menu',shop=menu&&shopOpen,m=p.mode,gr=!menu&&onGrass(p),side=gr&&(m=='ready'||m=='lift'||m=='ctl'),low=menu||gr;
 const want=p.psi+(shop?.5+sin(t*.35)*.9:menu?.38+sin(t*.2)*.06:side?.78:m=='run'?.5:m=='box'?.8:gr?.3:0),xd=side?2.6:m=='run'?1.6:gr?1.3:0;if(p.ci){p.cy=want;p.ch=p.h;p.cd=menu?0:xd;p.cl=side?1:0}
 p.cy+=wrapA(want-p.cy)*min(1,dt*(shop?5:low?2.2:p.tk&&p.air<3?1.5:2.9));p.ch=lerp(p.ch,p.h,min(1,dt*9));p.cd+=((menu?0:xd)-p.cd)*min(1,dt*1.8);p.cl+=((side?1:0)-p.cl)*min(1,dt*2);
 const D=shop?14:(por?5.7:5.6)+p.push*.5+p.cd,f=A(sin(p.cy),0,-cos(p.cy)),q=A(p.x,p.ch,-p.d).addScaledVector(f,-D);q.y+=shop?2.2:m=='down'?1.9:low?1.35:1.75;q.y=max(q.y,ground(q.x,-q.z)+.8);cam.position.copy(q);
 const tg=A(p.x,p.ch+(por?1.2:1.35),-p.d).addScaledVector(f,shop?0:3.2-2.4*p.cl),w=p.cl*1.2*(1-clamp(p.wa,0,1));tg.x-=sin(p.psi)*w;tg.z+=cos(p.psi)*w;tg.y+=shop?.5:(low?0:-.35)+(por?0:.35)+p.cl*.3;cam.up.set(0,1,0);cam.lookAt(tg);cam.rotateZ(-p.bank*.16);
 const fv=shop?52:(por?67:59)+clamp((p.v-14)*.55,0,7);cam.fov+=(fv-cam.fov)*min(1,dt*(menu?8:3));
 if(menu)por?cam.setViewOffset(v.w,v.h,0,v.h*(shop?.29:.26),v.w,v.h):cam.setViewOffset(v.w,v.h,v.w*(shop?.25:.2),0,v.w,v.h);else if(cam.view&&cam.view.enabled)cam.clearViewOffset();
 cam.updateProjectionMatrix();p.ci=false}
function life(dt,t){const L=lead(),play=S.mode=='play',ts=thAhead(L.d);let n=0;const put=(p,yaw,roll,s)=>{if(n>=GM)return;mm.compose(p,qq.setFromEuler(eu.set(0,yaw,roll,'YXZ')),sc.setScalar(s));gulls.setMatrixAt(n++,mm)};
 /* gulls: waiting ones circle, the flock follows whoever gathered it, three wheel above a warm-air column */
 for(const[k,w]of S.wild)if(w.d>L.d-150)put(w.p,-(t*.8+k)-PI/2+PI,.3,1.25);else S.wild.delete(k);
 S.flock.forEach((g,i)=>{if(i>19)return;const o=P[g.o].on?P[g.o]:P[0],s=i%2?1:-1,j=(i>>1)+1,tx=s*(1.55+j*.75),ty=.9+sin(t*1.1+i*1.7)*.3+j*.16-o.bank*s*.6,tz=3+j*1.5+sin(t*.7+i)*.4,dn=o.mode=='down';
  const q=dn?A(o.x+cos(t*.7+i)*(4+j),o.h+4+j*.5,-o.d+sin(t*.7+i)*(4+j)):A(o.x+cos(o.psi)*tx+sin(o.psi)*tz,o.h+ty,-o.d+sin(o.psi)*tx-cos(o.psi)*tz);
  g.f=min(1,g.f+dt*.5);g.p.lerp(q,1-exp(-dt*lerp(3,12,g.f)));put(g.p,dn?-(t*.7+i)-PI/2+PI:-o.psi,-o.bank*.7,.8)});
 for(let i=0;i<2;i++){const h=ts[i],c=cols[i];c.visible=!!h;if(h){c.position.set(Es(h.d)+h.u,(h.u>0?land(h.u,h.d):0)-2,-h.d);c.scale.set(h.r*.8,210,h.r*.8)}}
 if(ts[0]&&!ts[0].bal){const h=ts[0],X=Es(h.d)+h.u;for(let i=0;i<3;i++){const a=t*.55+i*2.1;put(A(X+cos(a)*17,125+i*14,-h.d+sin(a)*17),-a+PI*1.5,.45,1.5)}}
 gulls.count=n;gulls.instanceMatrix.needsUpdate=true;
 /* the next two letters: envelope above the mailbox, landing ring on the grass */
 const sp=play?S.stops.filter(s=>!S.del.has(s.j)):[];for(let i=0;i<2;i++){const s=sp[i],e=envs[i],u=U.uStop.value[i];e.visible=!!s;if(s){e.position.set(s.x,s.y+6.5+sin(t*2+i)*.5,-s.d);e.rotation.y=t*1.1;u.set(s.x,-s.d,12,1)}else u.w=0}
 /* balloons: one rides each warm-air column among the chimneys, others drift over the valley */
 BAL.length=0;let bn=0;const bal=(id,x,y,z)=>{if(bn>=BN)return;BAL.push({id,x,y,z});mm.compose(A(x,y,z),qq.identity(),sc.setScalar(7));balM.setMatrixAt(bn,mm);balM.setColorAt(bn++,_pc.set(BCOL[floor(h1(id*7.7)*BCOL.length)]))};
 for(const h of ts)if(h.bal)bal(1e5+h.id,Es(h.d)+h.u,125+72*sin(t*.1+h.id*2.1),-h.d);
 for(let m=max(1,floor((L.d-300)/260)),e=m+11;m<e;m++){const d=m*260+80*h1(m*3.1);if(regI(d)==1&&abs(round(d/RLEN)*RLEN-d)>200)bal(m,Es(d)-150-520*h1(m*1.9),70+110*h1(m+.5)+6*sin(t*.4+m),-d)}
 balM.count=bn;if(bn){balM.instanceMatrix.needsUpdate=true;balM.instanceColor.needsUpdate=true}
 /* wind ribbons where the air rises */
 const O=ribG.attributes.ro,Dd=ribG.attributes.rd,th=ts[0];for(const r of ribs){r.t+=dt*.62;if(r.t>1){r.t=9;for(let c=0;c<3;c++){const dd=L.d+15+random()*170;let x,y;
   if(th&&random()<.35&&abs(th.d-L.d)<260){const a=random()*6.3,q=random()*22;x=Es(th.d)+th.u+cos(a)*q;y=30+random()*110;O.setXYZW(r.i,x,y,-th.d+sin(a)*q,0);Dd.setXYZW(r.i,cos(a+1.6)*.5,sin(a+1.6)*.5,random()*6,16+random()*14);r.t=-random()*.3;break}
   x=Es(dd)-34+random()*42;y=random()*H(dd)*1.35+3;if(random()<.5)y=L.h-14+random()*18;if(x>E(dd)-6&&y<H(dd))x=E(dd)-8-random()*10;if(liftAt(x,dd,y)>1.7&&y>1){O.setXYZW(r.i,x,y,-dd,0);Dd.setXYZW(r.i,.8,-(random()*.5),random()*6,9+random()*11);r.t=-random()*.5;break}}}O.setW(r.i,r.t>1?0:max(0,r.t))}O.needsUpdate=Dd.needsUpdate=true;
 /* trails behind the pilots (and on show in the shop) */
 for(const p of P){if(!p.on)continue;const show=shopOpen&&shopK=='t'&&p.i==0;if(!(play&&p.mode=='fly')&&!show)continue;const k=p.g.look.t,tr=TRAS[k];if(!tr||!tr.c)continue;p.tr+=dt;if(p.tr<.07)continue;p.tr=0;
  const c=tr.c[floor(t*6)%tr.c.length],big=k=='bulut',bx=p.x-sin(p.psi)*1.7,bz=-p.d+cos(p.psi)*1.7,w=big?.3:1.2;
  puff(bx+(random()-.5)*w,p.h+.3+(random()-.5)*w*.8,bz+(random()-.5)*.6,show?(random()-.5)*2:0,show?1.2:big?.2:.6,show?(random()-.5)*2:0,big?.16+random()*.1:k=='gokkusagi'?.085:.05+random()*.05,big?1.6:1,c,big?-.2:.6)}
 puffs.forEach((p,i)=>{p.t+=dt/p.l;if(p.t<1){p.v.y-=dt*p.g;p.p.addScaledVector(p.v,dt)}mm.compose(p.p,qq.identity(),sc.setScalar(p.t<1?p.s*sin(PI*min(1,p.t*.8+.2)):0));puffM.setMatrixAt(i,mm)});puffM.instanceMatrix.needsUpdate=true;
 const ls=max(1,round(L.d/STAGE+.3)),ld=ls*STAGE;beam.position.set(E(ld)-66,42.4,-ld);beam.rotation.y=t*.7;beam.visible=U.uNight.value>.1&&abs(ld-L.d)<1400;
 farSea.position.set(L.x-E(L.d),0,-L.d);snowM.visible=U.uAur.value>.02}
