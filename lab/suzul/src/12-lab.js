/* ---------- The Lab (uzigames.com/lab). Through the account script (hesap/hesap.js) the game leaves a short progress note,
   records finished trips and reads the lists. All of it is optional: without window.Hesap the game plays on from this device alone ---------- */
const LAB=!!window.Hesap;if(LAB)document.documentElement.classList.add('lab');
const labNote=t=>{try{if(LAB)Hesap.not(t)}catch{}};
const labScore=(v,detail,game)=>{try{if(LAB&&Hesap.skor)Promise.resolve(Hesap.skor(v,detail,game)).catch(()=>{})}catch{}};
/* best score per player in a game since a moment (ISO text; null = all time): [{me, n name, c colour, m score}], or null when it can't be read */
const labBoard=async(game,since,limit=20)=>{if(!LAB||!Hesap.istemci)return null;
 const ask=(async()=>{await Hesap.hazir;const r=await Hesap.istemci.rpc('leaderboard',{p_game:game,p_since:since,p_limit:limit});if(r.error)return null;const me=Hesap.profil&&Hesap.profil.id;
  return(r.data||[]).map(x=>({me:x.profile_id==me,n:String(x.name||'Biri'),c:/^#[0-9a-f]{6}$/i.test(x.color||'')?x.color:'#888888',m:+x.best||0})).filter(x=>x.m>0)})();
 try{return await Promise.race([ask,new Promise(r=>setTimeout(()=>r(null),9000))])}catch{return null}};
