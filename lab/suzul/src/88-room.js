/* ---------- Rooms: fly the same coast with friends (page side hesap/oda.js, server fish/sunucu/src/genel-oda.js).
   Every page flies its own pilot from the same seed at the same time and tells the room its distance and where its pilot is;
   the others are drawn as pilots under their own wings, with their names above them. No collisions, and nobody is out:
   whoever comes down is carried back up to the cliff (putBack). When the time is up, the longest distance flown wins. ---------- */
const ghosts=new Map();let oda=null,roomLast={};
/* what this page tells the others, ten times a second: [d, x, h, heading, bank, 0 flying | 1 running | 2 down | 3.. on the ground, wing, helmet, scarf, jacket, trail, the wing's angle] */
const GMODE=['fly','run','down','ready','lift','ctl','land','box'];
const roomState=()=>{const p=P[0],L=p.g.look;return[+p.d.toFixed(1),+p.x.toFixed(1),+p.h.toFixed(1),+p.psi.toFixed(2),+p.bank.toFixed(2),max(0,GMODE.indexOf(p.mode)),L.c,L.h,L.s,L.j,L.t,+p.wa.toFixed(2)]};
function ghostsClear(){for(const g of ghosts.values()){g.g.free();g.tag.remove()}ghosts.clear()}
/* one more state of one other pilot: remember where they are and how fast they move; the rig is built the first time they are heard of */
function ghostSet(x,now){const v=x.v;if(!Array.isArray(v)||v.length<6)return;const n=i=>{const q=+v[i];return q==q&&abs(q)<1e7?q:0},d=n(0),px=n(1),h=n(2),psi=n(3),bank=clamp(n(4),-1.5,1.5),m=GMODE[v[5]|0]||'fly',wa=clamp(v[11]==null?1:n(11),0,2);
 let g=ghosts.get(x.no);
 if(!g){const tag=document.createElement('div');tag.className='gt hide';if(/^#[0-9a-f]{6}$/i.test(x.renk||''))tag.style.borderColor=x.renk;$('tags').append(tag);
  g={i:x.no+1,no:x.no,name:String(x.ad||'?'),g:makeRig({c:v[6],h:v[7],s:v[8],j:v[9],t:v[10]}),tag,st:{on:0,x:0,y:0},x:px,d,h,psi,bank,v:0,vy:0,push:0,mode:m,air:9,step:0,sw:0,downT:0,wa,twa:wa,ww:0,fall:0,ctl:0,lt:0,lean:0,look:0,
   tx:px,td:d,th:h,tp:psi,tb:bank,vx:0,vd:0,vh:0,t:now,moved:now,out:false};ghosts.set(x.no,g)}
 const dt=(now-g.t)/1000;if(dt>.03){const o=hypot(d-g.td,px-g.tx),jump=o>40||o>6&&m!='fly'&&g.mode!='fly'; /* moved to the mailbox or back to the cliff: no gliding across */
  if(d!=g.td||px!=g.tx||h!=g.th)g.moved=now;
  g.vx=jump?0:clamp((px-g.tx)/dt,-45,45);g.vd=jump?0:clamp((d-g.td)/dt,-45,45);g.vh=jump?0:clamp((h-g.th)/dt,-25,25);if(jump){g.x=px;g.d=d;g.h=h;g.psi=psi}
  g.tx=px;g.td=d;g.th=h;g.tp=psi;g.tb=bank;g.t=now}
 g.twa=wa;if(m!=g.mode){g.mode=m;g.air=0;g.downT=0;g.ctl=0;g.lt=0}g.out=!!x.b}
/* every frame: tell the room about this pilot, glide the others towards where they should be by now, and pin their names */
function roomStep(dt,t){const on=S.room&&S.mode=='play';if(on&&oda)oda.gonder(round(S.trip),roomState());if(!ghosts.size)return;const now=performance.now(),me=P[0],k=1-exp(-dt*10);
 for(const g of ghosts.values()){const a=min(.35,(now-g.t)/1000);g.x=lerp(g.x,g.tx+g.vx*a,k);g.d=lerp(g.d,g.td+g.vd*a,k);g.h=lerp(g.h,g.th+g.vh*a,k);g.psi+=wrapA(g.tp-g.psi)*k;g.bank=lerp(g.bank,g.tb,k);g.wa=lerp(g.wa,g.twa,k);g.ctl+=dt;g.lt+=dt;g.ww=g.mode=='lift'?.7:0;
  g.v=hypot(g.vx,g.vd);g.vy=g.vh;g.air+=dt;g.downT+=dt;if(onGrass(g))g.step+=g.v*dt*.55;
  /* a pilot who left the room, or whose page sleeps, stops being told about: after a few seconds they are not drawn */
  const far=hypot(g.x-me.x,g.d-me.d),show=on&&!g.out&&far<520&&now-g.moved<6000;g.g.rig.visible=show;if(show)pose(g,dt,t);
  if(show&&far<380)pin(g.tag,g.st,g.x,g.h+4.7,-g.d,g.name,false,.16,.8);else unpin(g.tag,g.st)}}
/* the live ranking sits under the two round buttons (beside them when the screen is short and wide) */
const roomPlace=()=>{if(oda)oda.canliYer(VW>VH&&VH<=560?{top:'12px',right:'12px'}:{top:'128px',right:'10px'})};
/* in a room but not in a round: the calm cliff top behind the room's sheets, without the game's own menu */
function roomIdle(){menu();$('menu').className='hide'}
function roomOver(){roomLast={mektup:S.mailN,marti:S.flock.length,pul:S.earn};paused=false;ghostsClear();if(S.mode!='play')return;S.mode='end';S.endT=0;padUp();hideMarks();if(S.trip>store.best)store.best=S.trip;dirty=0;save();$('hud').className='hide'}
if(LAB&&window.Oda){oda=Oda.kur({oyun:'suzul',ad:'Süzül',surum:2,skor:'suzul-oda',sira:'puan',saat:true,izle:false,dil:'tr',
 tema:{zemin:'#f6ecd9',yazi:'#1d2a3a',ana:'#d94b30',anaYazi:'#f6ecd9',satir:'#fffaf0',dugme:'#fffaf0',baslik:'Grandstander,system-ui,sans-serif',govde:'Grandstander,system-ui,sans-serif',bildirimUst:'150px'},
 aciklama:'Arkadaşlarınla aynı kıyıda aynı anda uç. Herkes kendi paraşütünü uçurur, diğerlerini gökyüzünde adlarıyla görürsün. Kimse elenmez: denize inen tepeye geri çıkar. Süre bitince en uzağa uçan kazanır.',
 ayarlar:[{k:'sure',ad:'Süre',secenek:[{d:180,ad:'3 dakika'},{d:300,ad:'5 dakika'},{d:600,ad:'10 dakika'}],v:300},{k:'bolge',ad:'Bölge',secenek:REGS.map((r,i)=>({d:i,ad:r.n})),v:0}],
 ayarYazi:a=>(REGS[a.bolge]||REGS[0]).n+' · '+round(a.sure/60)+' dk',puanYazi:p=>fmt(p),skorAyrinti:()=>roomLast,
 /* a round starts (or this page joins one that is on): the room's seed picks the stretch of coast, the host picked the region */
 basla(m){const a=m.ayar||{},s=m.tohum>>>0;ghostsClear();if(shopOpen)closeShop();if(panelOn){S.after=0;closePanel()}paused=false;
  startRun('room',{seed:s%400000,r0:clamp(a.bolge|0,0,3),d0:(s>>>20)%3,slot:max(0,(m.kadro||[]).findIndex(k=>k.no==oda.ben))%8})},
 durum(l){const now=performance.now();for(const x of l)if(!x.ben)ghostSet(x,now)},
 bitti(){roomOver();roomIdle()},
 girdi(){if(S.mode!='play')roomIdle()},
 cikti(){paused=false;ghostsClear();menu()}});
 oda.dugme($('broom'));addEventListener('resize',roomPlace);roomPlace()}
