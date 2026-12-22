/* ---------- Screens: menu, end card, shop, letters, daily route, guide ---------- */
const ICON=n=>`<svg class="ic"><use href="#i-${n}"/></svg>`,PC=n=>`<span class="pc">${ICON('pul')}${n}</span>`;
const questsHTML=()=>store.q.map(x=>{const q=QD[x.id];return`<div><span>${esc(q.tx(x.t))}</span>${PC('+'+q.rw(x.t))}<i><u style="width:${clamp(x.n/x.t*100,0,100).toFixed(0)}%"></u></i></div>`}).join('');
const froms=()=>{const o=[];for(let r=0;r<=min(store.reg,3);r++)o.push({k:''+r,n:REGS[r].n});if(store.last>400)o.push({k:'last',n:'Kaldığın yer · '+fmt(store.last)});return o};
function menuRefresh(){$('wpul').textContent=pul();$('best').textContent=store.best?`En uzun yolculuğun ${fmt(store.best)}`:'Koş, atla, rüzgâra bırak.';$('quests').innerHTML=questsHTML();
 const fs=froms(),f=fs.find(x=>x.k==store.from)||fs[0];$('from').className=fs.length>1?'o':'o hide';$('from').textContent='Başlangıç: '+f.n+' ›';
 const nr=store.mail-store.read;$('bmail').innerHTML='Mektuplar'+(nr>0?`<span class="dot">${nr}</span>`:'');
 $('bdaily').innerHTML='Günün rotası'+(store.day.k==dayK()&&store.day.f?'':'<span class="dot">!</span>')}
function menu(){S.mode='menu';S.daily=S.room=false;S.free=true;if(TWO){TWO=false;if(dpr1)dpr=dpr1;size()}if(SEED||REG0||DAY0){setWorld(0,0,0);GK0=-9}place(startD());
 $('menu').className='';$('end').className='hide';$('hud').className='hide';$('wallet').className='';$('p0s').className=$('p1s').className='ps o hide';hideMarks();menuRefresh()}
function endCard(sea,rec){$('eh').textContent=S.done?'Rotayı bitirdin!':S.daily?'Günün rotası':REGS[regI(lead().d)].end[sea?0:1];$('ed').textContent=S.done?dayT(DAYLEN+max(1,3600-round(S.time))):fmt(S.trip);
 $('ep').textContent=(rec?'Yeni rekor! ':'')+(S.daily?`Bugünkü en iyin ${dayScore(store.day.best)}.`:TWO?'Birlikte uçtunuz.':S.mailN?'':'Zarfın olduğu halkaya inersen mektup teslim edersin.');
 $('es').innerHTML=`<span>${ICON('gull')}${S.flock.length}</span><span>${ICON('mail')}${S.mailN}</span><span>${ICON('pul')}+${S.earn}</span>`;
 $('eq').innerHTML=questsHTML();$('again').textContent=S.daily?'Tekrar dene':'Tepeye çık, devam et';
 const nr=store.mail-store.read;$('email').innerHTML='Mektuplar'+(nr>0?`<span class="dot">${nr}</span>`:'')}

/* panels over the game: the guide pauses a flight, the others open from the menu or the end card */
function openPanel(html,cls=''){$('pcard').className='card '+cls;$('pcard').innerHTML=html;$('panel').className='scroll';$('panel').scrollTop=0;panelOn=true}
function closePanel(){$('panel').className='hide scroll';panelOn=false;paused=false;if(S.after){S.after=0;store.g=2;save();begin()}}
const GUIDE=`<h2>Nasıl uçulur?</h2>
<section><svg viewBox="0 0 112 92"><path fill="#7fb8dd" d="M0 0h112v92H0z"/><path fill="#2f7f92" d="M0 78h60v14H0z"/><path fill="#f6ecd9" stroke="#1d2a3a" stroke-width="2.5" d="M66 94V40h50v54z"/><path fill="#8c9a3e" stroke="#1d2a3a" stroke-width="2.5" d="M63 34h52v9H63z"/><g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M8 68h24q18 0 18-22V34"/><path d="M8 54h12q14 0 14-18v-8"/><path d="m43 40 7-8 7 8M27 34l7-8 7 8"/></g><path d="M34 18q14-15 30 0" fill="none" stroke="#1d2a3a" stroke-width="9" stroke-linecap="round"/><path d="M34 18q14-15 30 0" fill="none" stroke="#e0563a" stroke-width="5" stroke-linecap="round"/></svg><p><b>Falez rüzgârı</b>Rüzgâr falezin önünde yukarı çıkar. Kenara yakın uçtukça yükselirsin.</p></section>
<section><svg viewBox="0 0 112 92"><path fill="#7fb8dd" d="M0 0h112v92H0z"/><path fill="#8c9a3e" d="M0 78h112v14H0z"/><path fill="#ffd36b" opacity=".55" d="M34 0h44v80H34z"/><g fill="none" stroke="#fff3c4" stroke-width="4" stroke-linecap="round"><path d="M34 70q22 14 44 0"/><path d="M34 22q22 14 44 0"/></g><path d="M56 62c-22 0-22-16 0-16s26 14 26-14" fill="none" stroke="#1d2a3a" stroke-width="3.5" stroke-dasharray="6 5"/><path d="m75 38 7-8 7 8" fill="none" stroke="#1d2a3a" stroke-width="3.5"/><path d="M76 20q10-12 22 0" fill="none" stroke="#1d2a3a" stroke-width="9" stroke-linecap="round"/><path d="M76 20q10-12 22 0" fill="none" stroke="#e0563a" stroke-width="5" stroke-linecap="round"/></svg><p><b>Sıcak hava</b>Sarı sütunun içine gir. Parmağını bir yana sürükle ve öyle tut: daire çizerek yükselirsin.</p></section>
<section><svg viewBox="0 0 112 92"><path fill="#7fb8dd" d="M0 0h112v92H0z"/><path fill="#8c9a3e" d="M0 50h112v42H0z"/><ellipse cx="60" cy="72" rx="40" ry="12" fill="none" stroke="#f6ecd9" stroke-width="3.5" stroke-dasharray="7 6"/><path d="M60 58v14" stroke="#1d2a3a" stroke-width="4"/><rect x="52" y="50" width="16" height="10" rx="2" fill="#e0563a" stroke="#1d2a3a" stroke-width="2.5"/><rect x="48" y="20" width="24" height="16" rx="2" fill="#fffaf0" stroke="#1d2a3a" stroke-width="2.5"/><path d="M49 22l11 8 11-8" fill="none" stroke="#1d2a3a" stroke-width="2.5"/><path d="M8 14q12-13 26 0" fill="none" stroke="#1d2a3a" stroke-width="9" stroke-linecap="round"/><path d="M8 14q12-13 26 0" fill="none" stroke="#e0563a" stroke-width="5" stroke-linecap="round"/><path d="M24 26l12 16m0-9v9h-9" fill="none" stroke="#1d2a3a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg><p><b>Mektuplar</b>Zarfın altındaki halkaya in. Aşağı sürükleyince yavaşlar ve alçalırsın; yumuşak inersen fazladan pul alırsın.</p></section>
<section><svg viewBox="0 0 112 92"><path fill="#4a90c8" d="M0 0h112v92H0z"/><rect x="70" y="8" width="20" height="76" rx="10" fill="#8fc4e2" stroke="#1d2a3a" stroke-width="3"/><path fill="#f6ecd9" d="M71.500 46h17v28a8.500 8.500 0 0 1-17 0z"/><path stroke="#7f9a3a" stroke-width="5" d="M71 46h18"/><rect x="64" y="20" width="32" height="11" rx="5.500" fill="#e0563a" stroke="#1d2a3a" stroke-width="3"/><g font-family="Grandstander,sans-serif" font-weight="700" font-size="14" fill="#fff"><text x="24" y="31">sen</text><text x="20" y="51">falez</text></g></svg><p><b>Yükseklik çubuğu</b>Kırmızı sensin, yeşil çizgi falezin tepesi. Alttaki ok yeşilse yükseliyor, pembeyse alçalıyorsun.</p></section>
<div class="col"><div class="pair"><button data-a="close">Anladım</button><button type="button" class="alt sm" data-nasildi="mola">Nasıldı?</button></div></div>`;
function guide(){if(S.mode=='play'){paused=true;padUp()}openPanel(GUIDE,'g')}
function lettersPanel(){const n=store.mail,rows=[];for(let i=n-1;i>=0&&rows.length<60;i--){const L=letterAt(i);rows.push(`<div class="let${i>=store.read?' new':''}"><small>${i+1}. ${esc(L.f)} → ${esc(L.t)}</small><p>${esc(L.x)}</p></div>`)}
 openPanel(`<h2>Mektuplar</h2><p class="sub">${n?`${min(n,LETTERS.length)} / ${LETTERS.length} mektup teslim edildi`:'Henüz mektup teslim etmedin. Zarfın altındaki halkaya in, posta kutusuna koş.'}</p>${rows.join('')}<div class="col"><button data-a="close">Kapat</button></div>`);
 if(store.read!=n){store.read=n;save()}if(S.mode=='menu')menuRefresh();else $('email').textContent='Mektuplar'}
/* today's route: the same coast for every player in the Lab, with today's list (best per player since the day began) */
const boardRows=(rows,f)=>rows.map((r,i)=>`<li class="${r.me?'me':''}"><span>${i+1}.</span><i style="background:${r.c}"></i><span>${esc(r.n)}</span><b>${f(r.m)}</b></li>`).join('');
function dailyPanel(){const k=dayK(),w=dayW(k),D=store.day.k==k?store.day:{best:0,ms:0},st=store.st.k>=k-1?store.st.n||0:0,when=new Date().toLocaleDateString('tr-TR',{day:'numeric',month:'long',timeZone:'Europe/Istanbul'});
 openPanel(`<h2>Günün rotası</h2><p class="sub">${when} · ${REGS[w.r0].n} · ${PAL[w.d0].n.toLowerCase()}</p><p>Bugün herkes aynı kıyıda uçuyor. 6 km'lik rotayı denize inmeden bitirebilir misin?</p>
${D.best?`<div class="big" style="font-size:44px">${dayScore(D.best)}</div>`:''}<p>${D.best?'bugünkü en iyin':'Bugün henüz uçmadın.'}${st>1?` · ${st} gündür üst üste`:''}</p>
<div class="ms">${DAYMS.map(([m,r],i)=>`<span class="${D.ms>>i&1?'ok':''}">${m/1000} km<br>${PC('+'+r)}</span>`).join('')}</div>
<ol class="board hide" id="board"></ol><div class="col"><button data-a="daily">Uç</button><button class="alt sm" data-a="close">Kapat</button></div>`);
 labBoard('suzul-gunluk',dayStart(k).toISOString()).then(rows=>{const e=$('board');if(!e||!rows||!rows.length)return;e.innerHTML=boardRows(rows,dayScore);e.className='board'})}
/* the lists: today's route, and the longest trip of this week and of all time */
const RANKS={day:['Bugün','Günün rotası · bugün','suzul-gunluk',()=>dayStart(dayK()).toISOString(),m=>dayScore(m)],
 week:['Bu hafta','En uzun yolculuk · bu hafta','suzul',()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString()},fmt],
 all:['Tüm zamanlar','En uzun yolculuk · tüm zamanlar','suzul',()=>null,fmt]};
function rankPanel(tab){const R=RANKS[tab]||RANKS.day;
 openPanel(`<h2>Sıralama</h2><div class="seg">${Object.keys(RANKS).map(k=>`<button data-a="rank" data-t="${k}" class="${RANKS[k]==R?'on':''}">${RANKS[k][0]}</button>`).join('')}</div><p class="sub">${R[1]}</p>
<ol class="board" id="board"><li class="none">${LAB?'Yükleniyor…':'Sıralama Lab’de açılır.'}</li></ol><div class="col"><button class="alt sm" data-a="close">Kapat</button></div>`);
 if(LAB)labBoard(R[2],R[3]()).then(rows=>{const e=$('board');if(!e||!e.isConnected||!$('pcard').querySelector(`.seg [data-t="${tab}"].on`))return;
  e.innerHTML=!rows?'<li class="none">Liste yüklenemedi. Biraz sonra yeniden dene.</li>':rows.length?boardRows(rows,R[4]):'<li class="none">Henüz kimse uçmadı. İlk sen ol!</li>'})}

/* shop: tap a thing to try it on, then buy it with stamps or wear it */
let shopOpen=false,shopK='c',shopSel=null;
function swatch(k,id){const it=ITEMS[k][id],K='stroke="#1d2a3a" stroke-width="2" stroke-linejoin="round"';let s='';
 if(k=='c')for(let i=0;i<11;i++){const a0=(-52+i*104/11)*PI/180,a1=(-52+(i+1)*104/11)*PI/180,c=i*2,Q=(R,a)=>(32+R*sin(a)).toFixed(1)+' '+(46-R*cos(a)).toFixed(1);s+=`<path d="M${Q(40,a0)}A40 40 0 0 1 ${Q(40,a1)}L${Q(27,a1)}A27 27 0 0 0 ${Q(27,a0)}Z" fill="${it.f(c,min(c,21-c),.5,false)}" stroke="#1d2a3a" stroke-width="1.2"/>`}
 else if(k=='h')s=(it.x=='kedi'?`<path d="M18 19l0-14 11 8zM46 19l0-14-11 8z" fill="${it.c}" ${K}/>`:'')+`<path d="M14 33a18 20 0 0 1 36 0z" fill="${it.c}" ${K}/><path d="M32 13v20" stroke="${it.s}" stroke-width="5"/><path d="M12 33h40" stroke="#1d2a3a" stroke-width="8" stroke-linecap="round"/><path d="M12 33h40" stroke="${it.r}" stroke-width="4.5" stroke-linecap="round"/>`+(it.x=='ponpon'?`<circle cx="32" cy="10" r="6" fill="${it.s}" ${K}/>`:it.x=='pervane'?`<path d="M32 13V7" ${K}/><ellipse cx="32" cy="7" rx="14" ry="3.2" fill="${it.s}" ${K}/>`:'');
 else if(k=='s')s=`<rect x="20" y="15" width="10" height="22" rx="3" fill="${it.a}" ${K}/><rect x="31" y="15" width="9" height="17" rx="3" fill="${it.b}" ${K}/><rect x="14" y="6" width="36" height="11" rx="5.500" fill="${it.a}" ${K}/>`;
 else if(k=='j')s=`<path d="M16 38V17q0-9 16-9t16 9v21z" fill="${it.a}" ${K}/><path d="M16 30h32v8H16z" fill="${it.b}" ${K}/><path d="M23 10h18" stroke="#1d2a3a" stroke-width="8" stroke-linecap="round"/><path d="M23 10h18" stroke="${it.k}" stroke-width="4.5" stroke-linecap="round"/>`;
 else s=it.c?[[11,28,7],[24,17,6],[37,25,5],[48,14,4],[56,24,3]].map(([x,y,r],i)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${it.c[i%it.c.length]}" ${K}/>`).join(''):`<path d="M22 20h20" stroke="#1d2a3a" stroke-width="4" stroke-linecap="round"/>`;
 return`<svg class="sw" viewBox="0 0 64 40">${s}</svg>`}
function shopDraw(){const eq=lookNow(),sel=shopSel||eq[shopK],it=ITEMS[shopK][sel],ow=owned(shopK,sel),b=$('buy');
 $('tabs').innerHTML=KINDS.split('').map(k=>`<button data-k="${k}" class="${k==shopK?'on':''}">${KNAME[k]}</button>`).join('');
 $('items').innerHTML=Object.keys(ITEMS[shopK]).map(id=>{const x=ITEMS[shopK][id];return`<button data-id="${id}" class="${id==sel?'on':''}">${swatch(shopK,id)}<span>${x.n}</span><small>${id==eq[shopK]?'Seçili':owned(shopK,id)?'Sende':ICON('pul')+x.p}</small></button>`}).join('');
 b.disabled=sel==eq[shopK]||!ow&&pul()<it.p;b.textContent=sel==eq[shopK]?'Seçili':ow?'Giy':pul()<it.p?`${it.p-pul()} pul daha gerek`:`Al · ${it.p} pul`;$('wpul').textContent=pul()}
function shopBuy(){const eq=lookNow(),sel=shopSel||eq[shopK],it=ITEMS[shopK][sel];if(!owned(shopK,sel)){if(pul()<it.p)return;store.ps+=it.p;store.own[shopK].push(sel);fanfare();labNote('Dükkân · '+it.n+' ('+KNAME[shopK].toLowerCase()+') alındı')}else coin();store.eq[shopK]=sel;save();shopDraw()}
function openShop(){audio();shopOpen=true;shopSel=null;$('shop').className='';$('menu').className='hide';shopDraw()}
function closeShop(){shopOpen=false;$('shop').className='hide';$('menu').className='';dress(0,lookNow());menuRefresh()}

/* buttons */
$('go').onclick=()=>startRun('go');$('btwo').onclick=()=>startRun('two');$('bdaily').onclick=dailyPanel;$('bmail').onclick=$('email').onclick=lettersPanel;$('bshop').onclick=openShop;$('shopx').onclick=closeShop;$('buy').onclick=shopBuy;$('home').onclick=menu;$('brank').onclick=()=>rankPanel('day');
$('q').onclick=()=>{if(oda&&oda.odada){if(oda.aktif){paused=true;padUp()}oda.menu(()=>{paused=false})}else guide()}; /* in a room the ? opens the room's own menu: only this pilot waits */
$('again').onclick=()=>{if(S.daily)startRun('daily');else{place(lead().d);begin()}};
$('from').onclick=()=>{const fs=froms(),i=fs.findIndex(x=>x.k==store.from);store.from=fs[(max(0,i)+1)%fs.length].k;save();place(startD());menuRefresh()};
$('tabs').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;shopK=b.dataset.k;shopSel=null;dress(0,lookNow());shopDraw()};
$('items').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;shopSel=b.dataset.id;dress(0,{...lookNow(),[shopK]:shopSel});shopDraw()};
$('panel').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;if(a=='daily'){closePanel();startRun('daily')}else if(a=='rank')rankPanel(b.dataset.t);else closePanel()};
