/* ---------- Input: drag anywhere (each player in their own half when two fly); WASD and arrows ---------- */
const keys={},pads=[{pt:null},{pt:null}];
const KM={KeyA:'l0',KeyD:'r0',KeyW:'u0',KeyS:'d0',ArrowLeft:'l1',ArrowRight:'r1',ArrowUp:'u1',ArrowDown:'d1'};
addEventListener('keydown',e=>{if(panelOn){if(e.code=='Escape')closePanel();return}if(KM[e.code]){keys[KM[e.code]]=1;e.preventDefault()}
 if((e.code=='Enter'||e.code=='Space')&&!e.repeat&&e.target.tagName!='BUTTON'){if(S.mode=='menu'&&!shopOpen)$('go').click();else if(S.mode=='end'&&S.endT>1.6)$('again').click()}});
addEventListener('keyup',e=>{if(KM[e.code])keys[KM[e.code]]=0});
const cv=$('c'),padOf=e=>!TWO?0:VW>=VH?(e.clientX<VW/2?0:1):(e.clientY>VH/2?0:1);
cv.addEventListener('pointerdown',e=>{if(S.mode!='play')return;const i=padOf(e),p=pads[i];if(p.pt)return;p.pt={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};try{cv.setPointerCapture(e.pointerId)}catch{}const s=$('stick'+i);s.style.cssText=`left:${p.pt.x}px;top:${p.pt.y}px`;s.className='stick'});
cv.addEventListener('pointermove',e=>{for(let i=0;i<2;i++){const pt=pads[i].pt;if(!pt||e.pointerId!=pt.id)continue;pt.dx=e.clientX-pt.x;pt.dy=e.clientY-pt.y;const l=hypot(pt.dx,pt.dy),m=min(1,46/(l||1));$('stick'+i).firstChild.style.transform=`translate(${pt.dx*m}px,${pt.dy*m}px)`}});
const padUp=e=>{for(let i=0;i<2;i++){const p=pads[i];if(p.pt&&(!e||e.pointerId==p.pt.id)){p.pt=null;const s=$('stick'+i);s.className='stick hide';s.firstChild.style.transform=''}}};
cv.addEventListener('pointerup',padUp);cv.addEventListener('pointercancel',padUp);addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
document.addEventListener('touchmove',e=>{if(!e.target.closest?.('.scroll,#tabs'))e.preventDefault()},{passive:false});
function input(){for(let i=0;i<2;i++){const k=n=>min(1,(keys[n+i]||0)+(TWO?0:keys[n+(1-i)]||0));let x=k('r')-k('l'),y=k('u')-k('d');const pt=pads[i].pt;
 if(pt){const f=v=>{const a=clamp((abs(v)-5)/50,0,1);return sign(v)*a**1.15};x=f(pt.dx);y=-f(pt.dy)*(abs(pt.dy)>16?1:0)}P[i].in.x=clamp(x,-1,1);P[i].in.y=clamp(y,-1,1)}}
