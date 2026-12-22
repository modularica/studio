const $=i=>document.getElementById(i);
if(!window.THREE){$('err').textContent='Oyun yüklenemedi. Bağlantını kontrol edip sayfayı yenile.';throw 0}
const T=THREE,{sin,cos,PI,abs,min,max,exp,sqrt,floor,random,round,atan2,hypot,sign}=Math;
const clamp=(x,a,b)=>min(b,max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const h1=n=>{const x=sin(n*127.1)*43758.5453;return x-floor(x)};
const n1=x=>{const i=floor(x),f=x-i;return lerp(h1(i),h1(i+1),f*f*(3-2*f))*2-1};
const wrapA=a=>atan2(sin(a),cos(a));
const fmt=m=>m>=1000?(m/1000).toFixed(2).replace('.',',')+' km':round(m)+' m';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ---------- Saved progress: one key on this device. In the Lab the account script (hesap.js, data-kayit) carries that key
   to the player's account and back, so the game itself only reads and writes localStorage ---------- */
const KEY='suzul-v1',KINDS='chsjt';
let store={};try{store=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch{}
function fixStore(){const d=(k,v)=>{if(store[k]==null||typeof store[k]!=typeof v||Array.isArray(store[k])!=Array.isArray(v))store[k]=v};
 d('best',0);d('last',0);d('pe',0);d('ps',0);d('mail',0);d('read',0);d('reg',0);d('qp',0);d('t',0);
 d('own',{});d('eq',{});d('q',[]);d('ql',{});d('hints',{});d('day',{});d('st',{});d('cnt',{});
 for(const c of KINDS)if(!Array.isArray(store.own[c]))store.own[c]=[]}
fixStore();
const pul=()=>max(0,store.pe-store.ps);
const save=()=>{store.t=Date.now();try{localStorage.setItem(KEY,JSON.stringify(store))}catch{}};
