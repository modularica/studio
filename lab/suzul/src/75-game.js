/* ---------- Game. P = the pilots (the second only when two fly), S = the trip in progress ---------- */
const newP=i=>({i,x:0,d:0,h:0,psi:0,bank:0,v:0,vy:0,push:0,mode:'run',run:0,step:0,air:0,cool:0,lift:0,inT:false,th:null,td:0,in:{x:0,y:0},sw:0,cy:0,ch:0,ci:true,pd:0,gapIn:0,softJ:-1,downT:0,lag:0,on:i==0,sea:false,thT:0,tr:0,g:null});
const P=[newP(0),newP(1)];
const S={mode:'menu',daily:false,flock:[],got:new Set(),wild:new Map(),del:new Set(),hello:new Set(),balg:new Set(),thr:new Set(),stops:[],hint:{},mk:{on:0,x:0,y:0},mm:{on:0,x:0,y:0},
 d0:0,stage:0,regn:0,trip:0,far:0,time:0,done:false,earn:0,mailN:0,gaps:0,gapRun:0,lights:0,endT:0,sea:false,letT:0,rec:false,after:0,w:'',room:false,free:true};
const lead=()=>TWO&&P[1].on&&P[1].d>P[0].d?P[1]:P[0];
const owned=(k,id)=>!!ITEMS[k][id]&&(ITEMS[k][id].p==0||store.own[k].includes(id));
const lookNow=()=>{const o={};for(const k of KINDS){const id=store.eq[k];o[k]=id&&owned(k,id)?id:LOOK0[k]}return o};
function dress(i,look){const p=P[i];if(p.g)p.g.free();p.g=makeRig(look);p.g.rig.visible=p.on}

/* Put the pilots on the cliff top at d, ready to run. Valleys widen from here on; a start inside a valley moves on to the next high ground. */
function place(d){const gk=round((d-250)/GAP);if(gk!=GK0){GK0=gk;thC.clear();stC.clear();resetChunks()}
 for(let i=0;i<60&&gapF(d)<.98;i++)d+=20;
 const psi=Math.atan((Es(d+5)-Es(d-5))/10)-.62;
 P.forEach((p,i)=>{Object.assign(p,{d:d-i*2.5,psi,bank:0,v:0,vy:0,push:0,mode:'run',run:0,step:0,air:0,cool:0,lift:0,inT:false,th:null,ci:true,gapIn:0,softJ:-1,downT:0,lag:0,on:i==0||TWO,sea:false,thT:0});
  p.x=E(p.d)+20+i*4;p.h=land(20+i*4,p.d)+pilotH;p.pd=p.d;p.in.x=p.in.y=0;if(p.g)p.g.rig.visible=p.on});
 Object.assign(S,{d0:d,stage:floor(d/STAGE),regn:max(0,floor((d-150)/RLEN)),trip:0,far:d,time:0,done:false,earn:0,mailN:0,gaps:0,gapRun:0,lights:0,endT:0,letT:0,rec:false,w:''});
 S.got.clear();S.del.clear();S.hello.clear();S.balg.clear();S.thr.clear();S.flock.length=0;S.wild.clear();S.stops=stopsNear(d,260,1500).filter(s=>s.d>d+250);
 stream(d-3,d,99)}

/* on-screen messages */
let toastT=0,hintT=0,plusT=0,dirty=0,saveT=0,dpr1=0;const touch='ontouchstart'in window;
const toast=(a,b='',t=2.8)=>{const e=$('toast');e.textContent=a;if(b){const s=document.createElement('small');s.textContent=b;e.append(s)}e.className='o';toastT=t};
const plus=n=>{const e=$('plus');e.textContent='+'+n;e.className='o';plusT=1.3};
const hint=(k,t=4.6)=>{if(TWO||S.hint[k]||(store.hints[k]||0)>1||hintT>0)return;S.hint[k]=1;store.hints[k]=(store.hints[k]||0)+1;dirty=1;let s=HN[k];
 if(!touch)s=s.replace('Parmağını sağa sola sürükle, dön.','Sol ve sağ ok tuşlarıyla dön.').replace('parmağını bir yana sürükleyip tut','sağ ya da sol oku basılı tut').replace('Yukarı sürükle: hızlan. Aşağı sürükle:','Yukarı ok: hızlan. Aşağı ok:').replace('aşağı sürükle,','aşağı oka bas,');
 $('hint').textContent=s;$('hint').className='';hintT=t};
const pin=(el,st,x,y,z,txt,mid,lo,hi)=>{const q=_v.set(x,y,z).project(cams[0]);let mx=q.x;if(q.z>=1)mx=mx>0?-2:2;el.classList.remove('hide');const s=(mx<-1?'← ':'')+txt+(mx>1?' →':'');if(el.textContent!=s)el.textContent=s;
 const hw=el.offsetWidth/2+10,X=mid?VW/2:clamp((mx*.5+.5)*VW,hw,VW-hw),Y=mid?VH*lo:clamp((.5-q.y*.5)*VH,VH*lo,VH*hi);st.x=st.on?lerp(st.x,X,.2):X;st.y=st.on?lerp(st.y,Y,.2):Y;st.on=1;el.style.transform=`translate(${st.x}px,${st.y}px) translate(-50%,-50%)`};
const unpin=(el,st)=>{if(st.on){st.on=0;el.classList.add('hide')}},hideMarks=()=>{unpin($('mark'),S.mk);unpin($('mailm'),S.mm)};

/* stamps and quests */
const cnt=k=>{store.cnt[k]=(store.cnt[k]||0)+1};
function earn(n,quiet){store.pe+=n;S.earn+=n;dirty=1;$('hpul').textContent=S.earn;if(!quiet){plus(n);coin()}qev('pul',S.earn)}
const qTarget=id=>{const q=QD[id],i=store.ql[id]|0;return i<q.lv.length?q.lv[i]:round(q.lv[q.lv.length-1]*1.5**(i-q.lv.length+1))};
const fixQ=()=>{store.q=store.q.filter(x=>x&&QD[x.id]&&x.t>0&&typeof x.n=='number').slice(0,3);qFill()}; /* drop anything a saved copy holds that this version does not know */
function qFill(){for(let g=0;store.q.length<3&&g<80;g++){const id=QORDER[store.qp++%QORDER.length],q=QD[id];if(store.q.some(x=>x.id==id)||q.once&&(store.ql[id]|0)>=q.lv.length)continue;store.q.push({id,n:0,t:qTarget(id)})}}
function qev(id,v,add){const x=store.q.find(x=>x.id==id);if(!x)return;const n=add?x.n+v:max(x.n,v);if(n==x.n)return;x.n=n;dirty=1;
 if(n>=x.t){const q=QD[id],rw=q.rw(x.t);store.ql[id]=(store.ql[id]|0)+1;store.q.splice(store.q.indexOf(x),1);qFill();toast('Görev tamam!',q.tx(x.t)+' · +'+rw+' pul',3.4);fanfare();earn(rw,1);save()}}

function deliver(s,p){S.del.add(s.j);const soft=p.softJ==s.j,n=10+(soft?5:0),L=letterAt(store.mail);store.mail++;S.mailN++;cnt('mail');
 $('hmail').textContent=S.mailN;$('lf').textContent=L.f+' → '+L.t;$('lx').textContent=L.x;$('letter').className='';S.letT=8;
 hintT=0;$('hint').className='hide';toast(soft?'Tam isabet!':'Mektup teslim edildi','+'+n+' pul');stampS();earn(n,1);
 for(let k=0;k<18;k++){const a=random()*6.3;puff(s.x,s.y+1.5,-s.d,cos(a)*2.2,2.5+random()*3,sin(a)*2.2,.07+random()*.07,1,['#d94b30','#ffd36b','#fffaf0','#5aa7d8'][k%4],5)}
 qev('mail',1,1);save()}
function wildAt(k){if(!S.wild.has(k)){const d=(k+.5+.35*n1(k*3.3))*110,g=h1(k+.5),Hh=H(d);S.wild.set(k,{k,d,u:-34+52*g,h:max(Hh,40)+18+h1(k*2.7)*48,p:new T.Vector3()})}return S.wild.get(k)}

/* one pilot, one step */
function stepP(p,dt){const tan=Math.atan((Es(p.d+14)-Es(p.d-6))/20),I=p.in;p.pd=p.d;
 if(p.mode=='run'){p.run+=dt;p.v+=(min(11,7.6+p.run*.3)-p.v)*2.4*dt;p.psi+=I.x*1.7*dt;p.bank+=(I.x*.2-p.bank)*5*dt;
  let aim=tan-.62,k=1.4;const s=S.stops.find(s=>!S.del.has(s.j)&&hypot(s.x-p.x,s.d-p.d)<75);if(s){aim=atan2(s.x-p.x,s.d-p.d);k=3.2} /* a mailbox nearby: run to it */
  if(abs(I.x)<.05)p.psi+=wrapA(aim-p.psi)*k*dt;
  p.x+=sin(p.psi)*p.v*dt;p.d+=cos(p.psi)*p.v*dt;const u=p.x-E(p.d);
  if(u<.4){p.mode='fly';p.vy=3.4;p.v=max(p.v,10);p.h+=.1;p.air=0;p.gapIn=0;thud(120,.2);if(AC)[0,7,12].forEach((n,i)=>note(392*2**(n/12),AC.currentTime+i*.09,1.2,.05,'sine'))}
  else{p.h+=(land(u,p.d)+pilotH-p.h)*min(1,14*dt);const o=p.step;p.step+=p.v*dt*.62;if(floor(o*2)!=floor(p.step*2)){thud(75,.07);for(let i=0;i<3;i++)puff(p.x+random()*.4-.2,p.h-pilotH+.03,-p.d+.2,random()-.5,.7,1,.035+random()*.03,.4)}}
 }else if(p.mode=='fly'){p.air+=dt;p.cool-=dt;const u=p.x-Es(p.d);let sx=I.x;
  if(u<-420)sx=max(sx,.7*sign(wrapA(tan+.5-p.psi)));if(u>330)sx=min(sx,.7*sign(wrapA(tan-.5-p.psi)));
  p.bank+=(sx*.8-p.bank)*2.6*dt;p.psi+=p.bank*1.12*dt;const df=wrapA(tan-p.psi);if(abs(I.x)<.05&&abs(df)<1.7)p.psi+=df*.3*dt;
  p.push+=(I.y-p.push)*4*dt;const a=max(0,p.push),b=max(0,-p.push);p.v+=(16+a*9-b*5.5-p.v)*1.3*dt;
  const L=liftAt(p.x,p.d,p.h),agl=p.h-pilotH-ground(p.x,p.d);p.lift=L;const sink=1.45+a*a*3.2+b*lerp(.5,2.2,clamp(agl/8,0,1))+p.bank*p.bank*1.5; /* braking comes down steeply, then flares near the ground */p.vy+=(L-sink-p.vy)*1.5*dt;if(p.air<1.2)p.vy=max(p.vy,3.2-p.air*3.4);
  p.x+=sin(p.psi)*p.v*dt;p.d+=cos(p.psi)*p.v*dt;p.h+=p.vy*dt;
  const uu=p.x-E(p.d),gr=ground(p.x,p.d)+pilotH;
  if(uu>-FACE-1.2&&uu<=1.5&&p.h<H(p.d)-1+pilotH){p.x=E(p.d)-FACE-1.8;p.psi=tan-.55;p.bank=-.5;p.vy=max(p.vy,1.5);if(p.cool<0){thud(110,.3);for(let i=0;i<8;i++)puff(p.x+1,p.h,-p.d,-2+random(),random()*2,random()*3-1.5,.12+random()*.2,.8);p.cool=1}}
  else if(p.h<=gr){if(uu>0)landed(p,gr);else{p.h=max(gr,0)-(uu<-BEACH?.45:.25);down(p,uu<-BEACH)}}
 }else{p.downT+=dt;p.v*=exp(-3*dt);p.bank*=exp(-3*dt)}}
/* touching down on grass: slow and gentle is a soft landing */
function landed(p,gr){const soft=p.v<13.5&&p.vy>-2.5,real=p.air>6,near=S.stops.find(s=>!S.del.has(s.j)&&hypot(s.x-p.x,s.d-p.d)<75);
 p.mode='run';p.run=0;p.h=gr;p.gapIn=0;p.bank=0;S.gapRun=0;p.v=soft?min(p.v,8):3;p.softJ=soft&&near&&hypot(near.x-p.x,near.d-p.d)<13.5?near.j:-1;
 thud(soft?70:95,soft?.14:.32);for(let i=0;i<(soft?5:12);i++)puff(p.x,p.h-pilotH,-p.d,random()*2-1,1,random()*2-1,soft?.1:.16,.6);
 if(real&&soft){cnt('soft');qev('soft',1,1)}else if(real&&!TWO)toast('Sert iniş','Yere yakınken yavaşla',2.2);
 hint(near?'box':'grass')}
/* beach, sea or valley floor: this pilot is down */
function down(p,sea){p.mode='down';p.downT=0;p.sea=sea;p.softJ=-1;const wet=sea&&regMix(p.d,[1,0,1,1])>.5;
 for(let i=0;i<44;i++){const a=random()*6.3;puff(p.x+cos(a)*.6,p.h-.6,-p.d+sin(a)*.6,cos(a)*(1+random()*2),wet?2+random()*5:random()*1.6,sin(a)*(1+random()*2),(wet?.03:.05)+random()**2*.13,.7+random()*.6,'#ffffff',wet?9:1)}thud(wet?160:80,.3);
 const o=P[1-p.i];if(!S.room&&!(TWO&&o.on&&o.mode!='down'))finish(sea)}
function rescue(p,o){const s=p.i?1:-1;Object.assign(p,{d:o.d-3,psi:o.psi,bank:0,v:o.v,vy:max(0,o.vy),push:0,mode:o.mode,air:3,run:0,lag:0,downT:0,gapIn:0,ci:true});p.x=o.x+cos(o.psi)*7*s;
 if(o.mode=='run'){p.x=max(p.x,E(p.d)+5);p.h=land(p.x-E(p.d),p.d)+pilotH}else p.h=o.h+1.5;p.pd=p.d;
 for(let i=0;i<14;i++)puff(p.x+random()*2-1,p.h+random()*2-1,-p.d+random()*2-1,random()*2-1,random()*2,random()*2-1,.15+random()*.15,.8);toast((p.i+1)+'. oyuncu geri geldi','',1.8)}

/* everything the trip keeps track of */
const DAYLEN=6000,DAYMS=[[1000,10],[3000,25],[DAYLEN,60]],dayT=m=>{const s=3600-(m-DAYLEN);return floor(s/60)+':'+String(s%60).padStart(2,'0')},dayScore=m=>m>DAYLEN?DAYLEN/1000+' km · '+dayT(m):fmt(m); /* a finished route scores by its time */
function stepGame(dt){const t=U.uT.value,L=lead();S.time+=dt;
 S.stops=stopsNear(L.d,260,1500).filter(s=>s.d>S.d0+250);
 if(L.d>S.far){if(L.mode=='fly')S.trip+=L.d-S.far;S.far=L.d} /* only the stretch covered in the air counts */
 for(const p of P){if(!p.on||p.mode=='down')continue;const fl=p.mode=='fly';
  let th=null,td=1e9;for(const q of thAhead(p.d)){const dd=hypot(Es(q.d)+q.u-p.x,q.d-p.d);if(dd<td){td=dd;th=q}}p.th=th;p.td=td;p.inT=fl&&!!th&&td<th.r&&p.h<215;
  if(!fl){for(const s of S.stops)if(!S.del.has(s.j)&&hypot(s.x-p.x,s.d-p.d)<6.5)deliver(s,p);continue}
  qev('alt',floor(p.h-pilotH));
  const k=round((p.d-250)/GAP);if(k>0){const c=k*GAP+250,z=gapW(k)*1.1;if(p.pd<c-z&&p.d>=c-z)p.gapIn=k;if(p.pd<c+z&&p.d>=c+z&&p.gapIn==k){p.gapIn=0;S.gaps++;S.gapRun++;earn(3);qev('gap',S.gapRun);if(!TWO&&toastT<=0)toast('Vadiyi geçtin!','',1.6)}}
  const ls=round(p.d/STAGE);if(ls>0&&!S.hello.has(ls)){const ld=ls*STAGE;if(hypot(E(ld)-66-p.x,43-p.h,ld-p.d)<26){S.hello.add(ls);earn(5);bell();toast('Fenerciye selam!','+5 pul',2);qev('hello',1,1)}else if(ld-p.d<420&&ld>p.d&&p.air>6)hint('lamp')}
  for(const b of BAL)if(!S.balg.has(b.id)&&hypot(b.x-p.x,b.y-p.h,b.z+p.d)<16){S.balg.add(b.id);earn(2);bell();toast('Balonculara selam!','+2 pul',2);qev('balon',1,1)}
  if(p.inT&&p.vy>1){p.thT+=dt;if(p.thT>3.5&&!S.thr.has(th.id)){S.thr.add(th.id);qev('therm',1,1)}}else if(!p.inT)p.thT=0}
 /* gulls waiting along the coast */
 const k0=floor(L.d/110);for(let k=k0-1;k<=k0+3;k++){if(k<1||S.got.has(k))continue;const w=wildAt(k),x=Es(w.d)+w.u,a=t*.8+k;w.p.set(x+cos(a)*3.5,w.h+sin(a*.7)*.8,-w.d+sin(a)*3.5);
  for(const p of P){if(!p.on||p.mode!='fly')continue;const q=hypot(w.p.x-p.x,w.p.y-p.h-1,w.p.z+p.d);if(q<70&&p.air>4)hint('gull');
   if(q<17){S.got.add(k);S.wild.delete(k);S.flock.push({p:w.p.clone(),f:.3,o:p.i});p.vy+=1.6;gullCry();earn(1,1);$('gulls').textContent=S.flock.length;qev('gull',S.flock.length);if(S.flock.length%10==0)toast(`${S.flock.length} martı!`);break}}}
 /* lighthouses, regions, records */
 const s=floor(L.d/STAGE);if(s>S.stage){S.stage=s;S.lights++;toast(`${s}. ${REGS[regI(L.d)].mk}`,dayName(L.d));if(S.free)store.last=L.d;earn(5);qev('light',S.lights);save();if(AC)[0,4,7,12].forEach((n,i)=>note(523*2**(n/12),AC.currentTime+i*.13,1.6,.05))}
 const rn=floor((L.d-150)/RLEN);if(rn>S.regn){S.regn=rn;const ri=rmod(rn+REG0);toast(REGS[ri].n,'Yeni bölge',3.6);labNote(REGS[ri].n+' · '+fmt(S.trip));if(S.free&&rn>store.reg)store.reg=rn;earn(10,1);if(ri)qev('reg'+ri,1);save()}
 if(S.daily){const D=store.day;DAYMS.forEach(([m,r],i)=>{if(S.trip>=m&&!(D.ms>>i&1)){D.ms|=1<<i;earn(r,1);toast(fmt(m)+'!','+'+r+' pul')}});if(S.trip>=DAYLEN){S.done=true;finish(false);return}} /* the daily route ends at 6 km */
 if(!S.rec&&store.best>300&&S.trip>store.best){S.rec=true;toast('Yeni rekor!','',2)}
 qev('dist',floor(S.trip));if(U.uNight.value>.7)qev('night',1);
 if(S.room&&P[0].mode=='down'&&P[0].downT>1.8)putBack(P[0]);
 /* two pilots look after each other: whoever goes down or falls far behind is brought back beside the other */
 if(TWO)for(const p of P){const o=P[1-p.i];if(p.mode=='down'){if(o.mode=='down'){finish(p.sea);return}if(p.downT>1.6)rescue(p,o)}else if(o.mode!='down'&&(o.d-p.d>230||abs(o.x-p.x)>430)){p.lag+=dt;if(p.lag>3)rescue(p,o)}else p.lag=0}
 const p=P[0];if(!TWO&&p.mode=='fly'){if(p.air>1.8)hint('steer',4);if(p.air>8)hint('lift',5.5);if(p.air>26)hint('speed',5.5);
  const k=round((p.d-250)/GAP+.35);if(k>0){const c=k*GAP+250-gapW(k)-p.d;if(c>60&&c<190)hint('gap')}
  if(p.th&&p.th.d-p.d<260)hint('th2',7);
  const st=S.stops.find(s=>!S.del.has(s.j)&&s.d>p.d);if(st&&st.d-p.d<520)hint('mail',7);
  const b=round(p.d/RLEN)*RLEN;if(b>0&&b-p.d<420&&b-p.d>180)hint('mist',5);
  if(p.air>14&&p.h<H(p.d)*.6&&p.h<45)hint('low')}}

/* flight read-outs; with two pilots only the shared line and a small one each */
function hud(){const p=P[0],fl=p.mode=='fly',alt=max(0,p.h-pilotH),pc=v=>clamp(v/260*100,3,97)+'%';$('dist').textContent=fmt(S.trip);
 if(TWO){for(const q of P){const e=$('p'+q.i+'s'),v=views[q.i],s=q.mode=='down'?'…':q.lag>0?'Arkadaşına yetiş!':round(max(0,q.h-pilotH))+' m'+(q.mode!='fly'?'':q.vy>.35?' ↑':q.vy<-.35?' ↓':'');if(e.textContent!=s)e.textContent=s;e.style.left=v.x+14+'px';e.style.bottom=v.y+12+'px'}return}
 $('altv').textContent=round(alt)+' m';$('me').style.bottom=pc(alt);$('fill').style.height=pc(H(p.d));$('fill').firstChild.style.opacity=abs(alt-H(p.d))<24?0:1;
 const w=!fl?'Koşuyorsun':p.vy>.35?(p.inT?'Sıcak hava kaldırıyor':'Yükseliyorsun'):p.vy<-.35?'Alçalıyorsun':'Dengedesin';if(w!=S.w){$('stt').textContent=S.w=w;$('st').className='o '+(!fl?'':p.vy>.35?'up':p.vy<-.35?'down':'')}
 $('arr').style.transform=`rotate(${!fl?90:clamp(90-p.vy*45,0,180)}deg)`;
 const th=p.th;if(fl&&p.air>3&&th&&p.td<420&&p.h<200)pin($('mark'),S.mk,Es(th.d)+th.u,p.h+(p.inT?0:9),-th.d,p.inT?(abs(p.bank)>.4?'Böyle dön, yükseliyorsun':'Bir yana sürükle ve tut'):`Sıcak hava · ${round(p.td/10)*10} m`,p.inT,p.inT?.3:.24,.44);else unpin($('mark'),S.mk);
 const s=S.stops.find(s=>!S.del.has(s.j)&&s.d>p.d-90),sd=s?hypot(s.x-p.x,s.d-p.d):0;
 if(s&&sd<900&&(fl?p.air>3:sd<90))pin($('mailm'),S.mm,s.x,s.y+(fl?10:4),-s.d,!fl?'Posta kutusu':sd<70?'Buraya in':`Mektup · ${round(sd/10)*10} m`,false,.47,.72);else unpin($('mailm'),S.mm)}
function timers(dt){if(toastT>0&&(toastT-=dt)<=0)$('toast').className='o hide';if(hintT>0&&((hintT-=dt)<=0||S.mode!='play')){$('hint').className='hide';hintT=0}
 if(plusT>0&&(plusT-=dt)<=0)$('plus').className='o hide';if(S.letT>0&&((S.letT-=dt)<=0||S.mode!='play')){$('letter').className='hide';S.letT=0}
 if(dirty&&(saveT+=dt)>30){saveT=0;dirty=0;save()}}

/* the trip ends when the last pilot is down */
function finish(sea){if(S.mode!='play')return;S.mode='end';S.endT=0;S.sea=sea;padUp();hideMarks();const m=S.trip,rec=m>store.best;if(rec)store.best=m;
 /* every finished trip is one row in the Lab's scores: the daily route under its own name, so its list is today's alone */
 if(S.daily){const D=store.day,sc=S.done?DAYLEN+max(1,3600-round(S.time)):round(m);if(sc>D.best)D.best=sc;if(m>=50)labScore(sc,{k:dayK(),m:round(m),sure:round(S.time)},'suzul-gunluk');
  if(!D.f){D.f=1;earn(10,1)}if(!D.q&&m>=300){D.q=1;qev('daily',1,1)}labNote(S.done?'Günün rotası bitti · '+dayT(sc):'Günün rotası · '+fmt(m))}
 else{store.last=max(0,lead().d);if(!TWO&&m>=50)labScore(round(m),{mektup:S.mailN,marti:S.flock.length,pul:S.earn,bolge:REGS[regI(lead().d)].n,sure:round(S.time)});
  labNote((TWO?'İki kişilik · ':'Yolculuk sonu · ')+fmt(m)+' · '+S.mailN+' mektup · +'+S.earn+' pul')}
 dirty=0;save();endCard(sea,rec);setTimeout(()=>{if(S.mode=='end'){$('end').className='';$('hud').className='hide';$('wallet').className='';$('wpul').textContent=pul();$('p0s').className=$('p1s').className='ps o hide'}},1500)}
function begin(){audio();hintT=0;$('hint').className='hide';$('toast').className='o hide';toastT=0;S.mode='play';
 $('menu').className='hide';$('end').className='hide';$('wallet').className='hide';$('hud').className=TWO?'duo':'';$('tag').className=S.daily?'':'hide';
 $('hpul').textContent=0;$('hmail').textContent=0;$('gulls').textContent=0;$('p0s').className=$('p1s').className=TWO?'ps o':'ps o hide';
 if(TWO)toast(VW>=VH?'Sol yarı 1. oyuncu, sağ yarı 2. oyuncu':'Alt yarı 1. oyuncu, üst yarı 2. oyuncu','Herkes kendi yarısında sürükler',4.5);
 if(S.room)toast('Arkadaşlarla uç!','Süre bitince en uzağa uçan kazanır',3.6);else labNote((S.daily?'Günün rotası':TWO?'İki kişilik':'Yolculuk')+' · '+REGS[regI(P[0].d)].n)}
/* the day of the daily route is the same for every player: days are counted in Turkey's time (UTC+3) */
const dayK=()=>floor((Date.now()+108e5)/864e5),dayStart=k=>new Date(k*864e5-108e5),dayW=k=>({seed:20000+(k*7919)%400000,r0:k%4,d0:(k*3)%5});
const startD=()=>{const f=store.from;if(f=='last'&&store.last>400)return store.last;const r=min(+f||0,min(store.reg,3));return r?r*RLEN+200:0};
function startRun(kind,o){S.daily=kind=='daily';S.room=kind=='room';S.free=!S.daily&&!S.room;const two=kind=='two';if(two!=TWO){TWO=two;if(two){dpr1=dpr;dpr=min(dpr,1.5)}size()}
 if(S.daily){const k=dayK(),w=dayW(k);if(store.day.k!=k)store.day={k,best:0,ms:0};const st=store.st;if(st.k!=k){st.n=st.k==k-1?(st.n||0)+1:1;st.k=k}setWorld(w.seed,w.r0,w.d0);GK0=-9;place(0)}
 else if(S.room){setWorld(20000+o.seed,o.r0,o.d0);GK0=-9;place(40);const p=P[0],d=40-o.slot*3;p.d=p.pd=d;p.x=E(d)+20;p.h=land(20,d)+pilotH} /* a room: everyone lines up along the same cliff */
 else{if(SEED||REG0||DAY0){setWorld(0,0,0);GK0=-9}place(startD())}
 if(!S.room&&(store.g|0)<2){S.after=1;guide()}else begin()} /* the guide opens once before the first flight (not in a room: the others are already flying) */
/* in a room nobody is out: a pilot who comes down is carried back to the last high cliff top behind them. The stretch flown again does not count twice */
function putBack(p){let d=p.d;for(let i=0;i<80&&gapF(d)<.98;i++)d-=20;d=max(d,S.d0-21);Object.assign(p,{d,pd:d,psi:Math.atan((Es(d+5)-Es(d-5))/10)-.62,bank:0,v:0,vy:0,push:0,mode:'run',run:0,air:0,downT:0,gapIn:0,softJ:-1,sea:false,ci:true});
 p.x=E(d)+20;p.h=land(20,d)+pilotH;for(let i=0;i<12;i++)puff(p.x+random()*2-1,p.h+random()*2-1,-p.d+random()*2-1,random()*2-1,random()*2,random()*2-1,.15+random()*.15,.8);toast('Tepeye çıktın','Koş, yeniden atla',2)}
