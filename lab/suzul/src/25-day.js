/* ---------- Palettes through the day ---------- */
const C=h=>new T.Color(h),V=(x,y,z)=>new T.Vector3(x,y,z).normalize();
const PAL=[
 {n:'Öğle',top:C('#123c7a'),mid:C('#2f74bb'),hor:C('#a9cfe0'),cl:C('#fff3dc'),cs:C('#8398b4'),lit:C('#fff6e2'),shd:C('#7f8bb0'),haze:C('#a4c6d8'),sea:C('#ffffff'),sun:V(-.5,.66,.36),night:0,disc:0},
 {n:'Akşamüstü',top:C('#2b5a94'),mid:C('#6fa6c4'),hor:C('#f3dcae'),cl:C('#ffe6b0'),cs:C('#a08d9c'),lit:C('#ffe5ae'),shd:C('#83799c'),haze:C('#e3cfae'),sea:C('#ffeccb'),sun:V(-.72,.42,.1),night:0,disc:.6},
 {n:'Gün batımı',top:C('#3b3f7d'),mid:C('#c9688a'),hor:C('#ffb765'),cl:C('#ffc290'),cs:C('#7a5a8a'),lit:C('#ffbb85'),shd:C('#66588f'),haze:C('#f0a27c'),sea:C('#f0a3a0'),sun:V(-.62,.2,-.42),night:.12,disc:1},
 {n:'Gece',top:C('#0a1433'),mid:C('#1b3566'),hor:C('#4a6f9c'),cl:C('#8fa9d6'),cs:C('#2c4170'),lit:C('#86a2d8'),shd:C('#4a5f98'),haze:C('#3a5a88'),sea:C('#5c7fc0'),sun:V(-.4,.5,-.5),night:1,disc:1},
 {n:'Şafak',top:C('#4d78b0'),mid:C('#a6b6d8'),hor:C('#ffd9c4'),cl:C('#fff0e4'),cs:C('#a99ec2'),lit:C('#ffe8d6'),shd:C('#8c8cba'),haze:C('#e9cfcf'),sea:C('#f2dcea'),sun:V(-.6,.45,.2),night:0,disc:.3}];
const U={uT:{value:0},uTop:{value:C(0)},uMid:{value:C(0)},uHor:{value:C(0)},uCl:{value:C(0)},uCs:{value:C(0)},uLit:{value:C(0)},uShd:{value:C(0)},uHaze:{value:C(0)},uSea:{value:C(0)},uSun:{value:V(0,1,0)},uNight:{value:0},uDisc:{value:0},uNoise:{value:null},
 uCan:{value:new T.Vector3()},uCanM:{value:new T.Matrix3()},uPil:{value:new T.Vector3()},
 uBP:{value:[]},uBQ:{value:[]},uStop:{value:[new T.Vector4(),new T.Vector4()]},uR0:{value:0},uFar:{value:C(0)},uDry:{value:0},uAur:{value:0}};
const col=v=>Array.isArray(v)?new T.Color(v[0],v[1],v[2]):new T.Color(v);
for(const r of REGS){r.far=col(r.far);U.uBQ.value.push(new T.Vector4(...r.q))}
for(let s=0;s<32;s++)for(const r of REGS)U.uBP.value.push(col(r.pal[s]));
const DLEN=900; /* one time of day lasts 900 m, so every region runs from noon to dawn */
function setDay(d){const s=max(0,d)/DLEN,i=floor(s),f=ss(.62,1,s-i),a=PAL[(i+DAY0)%5],b=PAL[(i+1+DAY0)%5];
  for(const[k,u]of[['top','uTop'],['mid','uMid'],['hor','uHor'],['cl','uCl'],['cs','uCs'],['lit','uLit'],['shd','uShd'],['haze','uHaze'],['sea','uSea']])U[u].value.copy(a[k]).lerp(b[k],f);
  U.uSun.value.copy(a.sun).lerp(b.sun,f).normalize();U.uNight.value=lerp(a.night,b.night,f);U.uDisc.value=lerp(a.disc,b.disc,f);
  /* region the camera is in: far sea colour, dry valley, northern lights */
  const bb=bioF(d)+REG0,j=floor(bb),g=bb-j,A=REGS[rmod(j)],B=REGS[rmod(j+1)];U.uR0.value=REG0;U.uFar.value.copy(A.far).lerp(B.far,g);U.uDry.value=lerp(A.q[1],B.q[1],g);U.uAur.value=lerp(A.q[0],B.q[0],g)}
const dayName=d=>PAL[(floor(max(0,d)/DLEN+.38)+DAY0)%5].n;

