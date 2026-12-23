/* ---------- One frame, the loop, and start-up ---------- */
let paused=false,panelOn=false,last=0,slow=0,nfr=0;
function frame(dt){U.uT.value+=dt;const t=U.uT.value;
 if(S.mode=='play'){input();for(const p of P)if(p.on)stepP(p,dt);if(S.mode=='play')stepGame(dt);if(S.mode=='play')hud()}
 else if(S.mode=='end'){S.endT+=dt;for(const p of P)if(p.on){p.downT+=dt;p.v*=exp(-3*dt);p.bank*=exp(-3*dt)}}
 timers(dt);const L=lead();setDay(L.d);stream(TWO?min(P[0].d,P[1].d):L.d,L.d,1);for(const p of P)if(p.on){pose(p,dt,t);camera(p,dt,t)}life(dt,t);roomStep(dt,t);
 if(wind){const p=P[0];wind.gain.setTargetAtTime(S.mode=='play'&&p.mode=='fly'?.1+p.v*.007+max(0,p.vy)*.012:.05+(S.mode=='play'&&p.mode!='down'?p.wa*.05+p.v*.012:0),AC.currentTime,.3);wf.frequency.setTargetAtTime(260+p.v*22+p.vy*40,AC.currentTime,.3)}music()}
/* each view: this pilot's shadow, the scene into the target, then the ink pass onto its part of the screen */
function draw(){const n=TWO?2:1;for(let i=0;i<n;i++){const g=P[i].g,v=views[i];U.uCanM.value.setFromMatrix4(g.canopy.matrixWorld);{const e=U.uCanM.value.elements;for(let j=0;j<9;j++)e[j]/=PS}U.uCan.value.set(0,CR+.25,0).applyMatrix4(g.canopy.matrixWorld);U.uPil.value.set(0,.25,0).applyMatrix4(g.body.matrixWorld);
 R.setRenderTarget(RT);R.render(scene,cams[i]);R.setRenderTarget(null);R.setViewport(v.x,v.y,v.w,v.h);R.setScissor(v.x,v.y,v.w,v.h);R.setScissorTest(n>1);R.render(ps,pc)}}
function loop(ts){if(!window.__hold){requestAnimationFrame(loop);const raw=(ts-last)/1000;last=ts;const dt=min(.05,max(.001,raw));if(paused)return;frame(dt);draw();if(raw<.2){slow=slow*.96+raw*.04;if(++nfr>90&&slow>.0235&&dpr>1){dpr=max(1,dpr-.25);size();nfr=0;slow=0}}}}
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():AC.resume();if(document.hidden&&dirty){dirty=0;save()}});
/* for tests and for trying things from the console */
window.__g={fixQ,S,P,frame,draw,keys,place,begin,menu,startRun,finish,E,Es,H,land,store,cams,liftAt,thAhead,stopAt,stopsNear,size,loop,lead,dress,setWorld,resetChunks,earn,qev,deliver,save,putBack,toLaunch,ghosts,rankPanel,dayK,views:()=>views,world:()=>({SEED,REG0,DAY0,GK0}),get oda(){return oda}};
fixQ();dress(0,lookNow());dress(1,LOOK2);menu();requestAnimationFrame(loop);
