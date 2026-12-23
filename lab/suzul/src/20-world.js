/* ---------- World shape. d = metres along the coast (world z = -d), u = metres inland from the cliff edge.
   Every 1000 m the cliff dips into a valley, every 1500 m stands a lighthouse, every 4500 m a new region begins.
   SEED slides the coast along (the daily route), REG0 and DAY0 pick the first region and the first time of day. ---------- */
const STAGE=1500,GAP=1000,BEACH=46,FACE=5,RLEN=4500,BL=140,NREG=4;
let SEED=0,REG0=0,DAY0=0,GK0=0; /* GK0: the valley a trip starts at; valleys widen from there */
const gapW=k=>min(430,130+max(0,k-GK0)*40);
const gapF=d=>{const k=round((d-250)/GAP);if(k<1)return 1;const w=gapW(k);return ss(w*.45,w*1.1,abs(d-k*GAP-250))};
const bioF=d=>{const i=max(1,floor(d/RLEN+.5));return i-1+ss(-1,1,(d-i*RLEN)/BL)};
const rmod=i=>((i%NREG)+NREG)%NREG;
const regI=d=>rmod(round(bioF(d))+REG0);
const regMix=(d,a)=>{const b=bioF(d)+REG0,i=floor(b);return lerp(a[rmod(i)],a[rmod(i+1)],b-i)};
const RH=[1,.94,1.36,.9],MT=[0,10,95,26];
const E=d=>{const q=d+SEED;return 95*sin(q/310)+45*sin(q/137+1.3)+4*n1(q/21)+1.8*n1(q/6.5)};
const Es=d=>{const q=d+SEED;return 95*sin(q/310)+45*sin(q/137+1.3)};
const H=d=>{const q=d+SEED;return lerp(11,(72+20*sin(q/170+1.2)+11*sin(q/83))*regMix(d,RH),gapF(d))};
const land=(u,d)=>{const q=d+SEED,x=u+Es(d),a=ss(50,520,u),m=regMix(d,MT);
 return lerp(H(d),52+16*sin(x/190+q/420)+13*sin(q/260-x/330)+m*ss(120,950,u)*(1+.45*sin(x/140+q/233)+.3*sin(q/97-x/61)),a)+ss(2,40,u)*(2.2*sin(x/23+q/31)+1.6*sin(q/17-x/29))};
const ground=(x,d)=>{const u=x-E(d);return u>=0?land(u,d):u>-FACE?lerp(4,H(d),1+u/FACE):u>-BEACH?4*(u+BEACH)/(BEACH-FACE):0};

/* Warm air: one column before each valley, a practice one at 470 m, extra ones over the valley where balloons fly */
const thC=new Map();
const ths=k=>{let a=thC.get(k);if(!a){a=[k<1?{d:470,u:62,r:42}:{d:k*GAP+250-gapW(k)*.75-60*h1(k),u:52+22*h1(k+9),r:42}];
  const x=k*GAP+250+470;if(regI(x)==1)a.push({d:x,u:-75-45*h1(k+3.3),r:46});
  a.forEach((t,i)=>{t.id=k*2+i;t.bal=regI(t.d)==1});thC.set(k,a)}return a};
const liftAt=(x,d,h)=>{const u=x-Es(d),Hh=H(d);
 let l=5.6*min(1.15,Hh/80)*exp(-(((u+12)/30)**2))*(1-ss(Hh*1.05+12,Hh*1.45+26,h));
 const k=round((d-250)/GAP);for(let i=max(0,k-1);i<=k+1;i++)for(const t of ths(i)){const dx=x-Es(t.d)-t.u,dd=d-t.d;l+=8*exp(-(dx*dx+dd*dd)/(t.r*t.r))*(1-ss(190,240,h))}
 return l};
const thAhead=d=>{const k=max(0,round((d-250)/GAP)-1),o=[];for(let i=k;i<=k+2;i++)for(const t of ths(i))if(t.d>d-70)o.push(t);return o.sort((a,b)=>a.d-b.d)};

/* Letter stops: a mailbox on the cliff top just after each valley, where the cliff is high again */
const stC=new Map();
const stopAt=j=>{let s=stC.get(j);if(!s){let d=j<1?640:j*GAP+250+gapW(j)*1.1+30+25*h1(j*1.7);
  const b=round(d/RLEN)*RLEN;if(b>0&&abs(d-b)<280)d=b+280;
  s={j,d,u:34+18*h1(j*3.1+1),ok:gapF(d)>.9,r:regI(d)};s.x=E(d)+s.u;s.y=land(s.u,d);stC.set(j,s)}return s};
const stopsNear=(d,a,b)=>{const o=[];for(let j=max(0,floor((d-a-1100)/GAP));j*GAP+400<d+b;j++){const s=stopAt(j);if(s.ok&&s.d>=d-a&&s.d<d+b)o.push(s)}return o}; /* >=: the first stop sits exactly where two coast pieces meet */
function setWorld(seed,r0,d0){SEED=seed;REG0=r0;DAY0=d0;thC.clear();stC.clear()}
