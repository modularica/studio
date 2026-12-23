/* ---------- On the ground. The take-off as pilots do it: face the wind, pull the wing up off the grass, stop it overhead,
   then a few strides until it carries you. Nobody runs about: after a landing the walk to the mailbox or back to the edge is skipped.
   A pilot on the ground is 'ready' (wing laid out behind), 'lift' (wing coming up), 'ctl' (held overhead), 'run' (the strides),
   'land' (just touched down) or 'box' (at a mailbox). wa is the wing's angle: 0 on the grass behind, 1 overhead, above 1 it tips over the front. ---------- */
const LU=12,LPSI=1.15,LOFF=5.4,tanAt=d=>Math.atan((Es(d+14)-Es(d-6))/20),onGrass=p=>p.mode!='fly'&&p.mode!='down';
const tell=(p,a,b='')=>{if(TWO){p.say=a;p.sayT=1.8}else toast(a,b,b?2.4:1.5)};
/* the take-off place: a few strides from the edge, facing the sea wind. From low ground it goes back to the last high cliff top */
function toLaunch(p,d){for(let i=0;i<80&&gapF(d)<.98;i++)d-=20;
 Object.assign(p,{d,pd:d,psi:tanAt(d)-LPSI,bank:0,v:0,vy:0,push:0,mode:'ready',step:0,air:0,cool:0,lift:0,inT:false,th:null,gapIn:0,softJ:-1,downT:0,lag:0,sea:false,thT:0,wa:0,ww:0,fall:0,ctl:0,lt:0,rel:false,tk:false,hold:false,ci:true});
 p.x=E(d)+LU;p.h=land(LU,d)+pilotH}
/* landed near a mailbox: stand beside it, facing it */
function toBox(p,s){const d=s.d-1.7,x=s.x-1.7;Object.assign(p,{d,pd:d,x,psi:atan2(s.x+.6-x,s.d+.9-d),h:ground(x,d)+pilotH,v:0,vy:0,bank:0,push:0,mode:'box',lt:0,wa:0,ww:0,fall:0,ci:true})}
/* a short dip to paper over this pilot's view hides the walk */
function cut(p,fn){if(p.cf)return;p.cf=fn;p.ct=0;const v=views[TWO?p.i:0];$('cut'+p.i).style.cssText=`left:${v.x}px;bottom:${v.y}px;width:${v.w}px;height:${v.h}px;opacity:0`}
function cutStep(p,dt){if(p.ct<0)return;p.ct+=dt;if(p.cf&&p.ct>.22){const f=p.cf;p.cf=null;f()}$('cut'+p.i).style.opacity=p.cf?p.ct/.22:clamp(1-(p.ct-.3)/.28,0,1);if(p.ct>.6)p.ct=-1}
const uncut=()=>{for(const p of P){p.cf=null;p.ct=-1;$('cut'+p.i).style.opacity=0}};

const catchWing=p=>{p.q=abs(p.wa-1);p.mode='ctl';p.ctl=0;p.fails=0;p.rel=false;thud(58,.24);if(AC)note(196,AC.currentTime,.5,.04,'sine')};
function takeOff(p){Object.assign(p,{mode:'fly',air:0,vy:.55,gapIn:0,lt:0,tk:true,hold:true,fall:0,wa:1,ww:0});cnt('kalk');dirty=1;
 thud(110,.14);if(AC)[0,7,12].forEach((n,i)=>note(392*2**(n/12),AC.currentTime+i*.09,1.2,.05,'sine'));if(p.q<.13)tell(p,'Temiz kalkış!')}
function onGround(p,dt,I){const up=max(0,I.y),br=max(0,-I.y),m=p.mode;let go=0,rate=4;p.lt+=dt;if(up<.2)p.rel=true; /* go: the speed the legs are after */
 if(m=='ready'){if(up>.3&&p.lt>.3){p.mode='lift';p.lt=0;p.ww=0;p.fall=0;for(let i=0;i<9;i++)puff(p.x-sin(p.psi)*3.4+random()*4-2,p.h-pilotH+.1,-p.d+cos(p.psi)*3.4+random()*4-2,random()-.5,.8,random()-.5,.06+random()*.06,.6)}}
 else if(m=='lift'){
  if(p.fall>0){p.ww+=(1.7-p.ww)*3*dt;p.wa-=p.ww*dt;if(p.wa<=0){p.wa=p.ww=p.fall=0;p.mode='ready';p.lt=0;thud(70,.14);if(p.x-E(p.d)<LU-3)cut(p,()=>toLaunch(p,p.d))}} /* back onto the grass */
  else if(p.fall<0){p.ww+=(1.9-p.ww)*3*dt;p.wa=min(2,p.wa+p.ww*dt);if(p.lt>1.5)cut(p,()=>toLaunch(p,p.d))} /* over the front: lay it out again */
  else if(up>.25){go=1.15;p.ww+=(.76*min(1,up*1.5)-p.ww)*5*dt;p.wa+=p.ww*dt;
   if(p.wa>=1&&p.fails>1)catchWing(p); /* missed twice in a row: this time it stops by itself */
   else if(p.wa>1.32){p.fall=-1;p.lt=0;p.fails++;tell(p,'Kanat öne geçti','Tepene gelince bırak, dursun')}}
  else if(p.wa>.6)catchWing(p);
  else{p.fall=1;p.ww=0;if(p.wa>.16){p.fails++;tell(p,'Kanat geri düştü','Tepene gelene kadar çek')}}}
 else if(m=='ctl'){p.ctl+=dt;p.ww+=(-(p.wa-1)*30-p.ww*7)*dt;p.wa+=p.ww*dt;if(up>.3&&(p.rel||p.ctl>.8)){p.mode='run';p.lt=0}}
 else if(m=='run'){rate=up>.2?1.05:2.4;go=up>.2?6.7*min(1,up*1.5):0;p.wa+=(1-p.wa)*5*dt;p.psi+=I.x*.5*dt;
  if(br>.5){p.mode='lift';p.fall=1;p.ww=0;p.lt=0;tell(p,'Kalkıştan vazgeçtin','Emin değilsen durmak en doğrusu')}
  else if(!go&&p.v<.5){p.mode='ctl';p.ctl=.5;p.rel=true;p.ww=0}}
 else if(m=='land'){rate=p.hard?3.6:1.7;if(p.lt>.3)p.wa=max(0,p.wa-dt*.85);
  if(p.lt>1.9){const s=S.stops.find(s=>!S.del.has(s.j)&&hypot(s.x-p.x,s.d-p.d)<75);cut(p,s?()=>toBox(p,s):()=>toLaunch(p,p.d))}}
 else if(p.lt>2.2)cut(p,()=>toLaunch(p,p.d+2));
 p.v+=(go-p.v)*rate*dt;if(!go&&p.v<.06)p.v=0;p.x+=sin(p.psi)*p.v*dt;p.d+=cos(p.psi)*p.v*dt;
 let u=p.x-E(p.d);if(u<.6&&p.mode!='run'){p.x=E(p.d)+.6;u=.6}p.h+=(land(max(u,0),p.d)+pilotH-p.h)*min(1,14*dt);
 const wl=p.mode=='run'?min(1,p.v/LOFF)**2:0,o=p.step;p.step+=p.v*dt*lerp(.62,.4,wl); /* strides grow longer and lighter as the wing takes the weight */
 if(floor(o*2)!=floor(p.step*2)&&p.v>.4){thud(75,.07*(1-wl*.7));for(let i=0;i<3;i++)puff(p.x+random()*.4-.2,p.h-pilotH+.03,-p.d+.2,random()-.5,.7*(1-wl*.5),1,.035+random()*.03,.4)}
 if(p.mode=='run'&&(p.v>=LOFF||u<1))takeOff(p)}
/* what to do next, written over the pilot: in full for the first take-offs, a word or two after that */
const GST={ready:'Kalkışa hazır',lift:'Kanat kalkıyor',ctl:'Kanat tepende',run:'Koşuyorsun',land:'Yere indin',box:'Posta kutusu'};
function groundTip(p){const n=TWO||(store.cnt.kalk||0)>4,m=p.mode,k=touch?'Yukarı sürükle':'Yukarı oka bas';if(p.fall||p.cf||p.ct>=0&&p.ct<.3)return'';
 return m=='ready'?(n?'Kanadı kaldır ↑':`Rüzgâr karşıdan, 18 km/s\n${k} ve tut:\nkanadı kaldır`):m=='lift'?(p.wa>.6?'Şimdi bırak!':'Çek…'):m=='ctl'?(n?'Koş ↑':`Kanat tepende!\n${k}, koş`):m=='run'&&!n?'Koş! Kanat seni taşıyacak':''}
