/* ---------- Regions. Each palette lists 32 colours in the order the land shader reads them:
   grass ×3, dark patch, path, edge soil, fields ×4, hedge, cliff ×2, cliff band, top bands ×2, cliff foot,
   beach ×3, pebbles light/dark, wet sand, sea ×3, shallows, wave daubs, valley floor ×4.
   q = [snow, dry valley instead of sea, fields, layered cliff] ---------- */
const SEA0=[[.13,.37,.47],[.17,.46,.55],[.10,.30,.41],[.36,.66,.66],[.75,.88,.88]];
const REGS=[
 {n:'Beyaz Falezler',end:['Denize indin','Kumsala indin'],mk:'fener',lh:['#d94b30','#f8efdd','#d94b30'],far:[.15,.41,.5],q:[0,0,1,0],
  pal:[[.47,.49,.24],[.60,.59,.31],[.70,.66,.38],[.36,.42,.17],[.86,.78,.58],[.55,.36,.2],[.62,.60,.27],[.45,.52,.21],[.72,.66,.36],[.53,.57,.24],[.21,.29,.13],
   [.93,.88,.79],[.99,.96,.89],[.93,.88,.79],[.80,.55,.33],[.62,.38,.22],[.55,.60,.36],[.96,.89,.77],[.88,.81,.73],[1,.95,.84],[.98,.95,.88],[.40,.33,.27],[.45,.37,.30],
   ...SEA0,[.96,.89,.77],[.88,.81,.73],[.55,.60,.36],[1,.95,.84]]},
 {n:'Peri Bacaları',end:['Vadiye indin','Yamaca indin'],mk:'kule',lh:['#d9a37a','#f6e6ce','#8a5a40'],far:'#d3bd92',q:[0,1,.85,.8],
  pal:['#b3a26a','#c9b77c','#dccb92','#8b8a4c','#ecd9b0','#c08a62','#a9a35c','#c2a66c','#d7c088','#93984e','#70743c',
   '#eed6ba','#f8e8d0','#e3b092','#d9a37a','#b97a58','#d8c19c','#ead3b2','#dcbf9c','#f4e3c6','#f8ecd6','#b6957a','#c9ad8c',
   ...SEA0,'#dcc79e','#cdb487','#93a05a','#f0e4c6']},
 {n:'Fiyortlar',end:['Fiyorda indin','Kıyıya indin'],mk:'fener',lh:['#2a3442','#f4f8fb','#c03a2e'],far:'#174561',q:[1,0,0,.5],
  pal:['#e9eff5','#f8fbfd','#ffffff','#c3d0dc','#d3dee8','#5d636b','#eef3f8','#e2eaf2','#f6f9fc','#d9e3ec','#8fa0ae',
   '#5f666f','#79818b','#eef3f7','#f3f7fa','#dfe7ee','#414c4c','#737a82','#5e656d','#8a9199','#b3bbc2','#3d444b','#474e55',
   '#1a4a66','#235b78','#133a52','#4a8fa0','#cfe6ee','#737a82','#5e656d','#8a9199','#b3bbc2']},
 {n:'Tropik Adalar',end:['Lagüne indin','Kumsala indin'],mk:'fener',lh:['#19a7b5','#ffffff','#f08a3c'],far:'#16a0b0',q:[0,0,.7,.4],
  pal:['#4f9a3c','#6ab443','#8ccb52','#2f7a36','#f0dca4','#b06f3c','#3f9038','#5aaa40','#7dc04a','#2f8046','#236a32',
   '#8c7b6c','#a69381','#6f9a4a','#b5733f','#8f5632','#5c8c48','#fbf0d0','#f2e1b6','#fff8e2','#ffffff','#c7b088','#e2cc9c',
   '#17a3b3','#2bbfc4','#0e85a2','#84e6d8','#e2fbf6','#fbf0d0','#f2e1b6','#5c8c48','#fff8e2']}];

/* ---------- Things to buy with stamps (pul). p = price; the first of each kind is free ---------- */
const CANS={
 klasik:{n:'Klasik',p:0,f:(c,m,x)=>{let q=m<2||c==5||c==6||c==16;if(c==17||c==18)q=(x>.5)!=(c==17);if(x<.2&&m>1)q=true;return q?'#e0563a':'#f4ead6'}},
 denizci:{n:'Denizci',p:120,f:(c,m,x)=>x<.2?'#d94b30':(c>>1)%2?'#27496d':'#f7f3ea'},
 limon:{n:'Limon',p:160,f:(c,m,x)=>x<.2?'#7fb043':m<2?'#fff6d8':c%4<2?'#f2c230':'#ffe27a'},
 orman:{n:'Orman',p:200,f:(c,m,x)=>x<.2||m<2?'#f4ead6':c%3==0?'#9cbd52':'#3f7d4a'},
 ari:{n:'Arı',p:240,f:c=>(c>>1)%2?'#2a2a2e':'#f2c230'},
 seker:{n:'Şeker',p:280,f:c=>['#ff9ec4','#ffffff','#9ee6cf'][c%3]},
 karpuz:{n:'Karpuz',p:350,f:(c,m,x,low)=>x<.14?'#f4f8e0':low?(c%2==0&&abs(x-.55)<.09?'#3a2a2a':'#f0647a'):c%2?'#2f7d3a':'#57a845'},
 gunbatimi:{n:'Gün batımı',p:420,f:(c,m)=>['#5b3f8c','#7d4a94','#a6568f','#c9688a','#e07d7a','#f09668','#ffb765','#ffc77a','#ffd690','#ffe2a6','#ffe9b8'][m]},
 gokkusagi:{n:'Gökkuşağı',p:500,f:c=>['#e0563a','#f08a3c','#f2c230','#6fb043','#2f9fb5','#3f6fb5','#7a4fa3'][floor(c/22*7)]},
 gece:{n:'Gece',p:600,f:(c,m,x)=>x<.16?'#ffd36b':h1(c*7.3+floor(x*8)*1.7)>.84?'#ffe27a':m<2?'#34467c':'#1f2f5a'}};
const HELS={
 krem:{n:'Krem',p:0,c:'#f7ecd6',s:'#d94b30',r:'#d8c9ae'},
 kirmizi:{n:'Kırmızı',p:60,c:'#d94b30',s:'#f7ecd6',r:'#b93a24'},
 mavi:{n:'Gök mavisi',p:60,c:'#5aa7d8',s:'#ffffff',r:'#4488b8'},
 ari:{n:'Arı',p:90,c:'#f2c230',s:'#2a2a2e',r:'#d4a51f'},
 pembe:{n:'Pembe',p:90,c:'#f59ac0',s:'#ffffff',r:'#d97aa2'},
 kedi:{n:'Kedi kulaklı',p:220,c:'#f7ecd6',s:'#f59ac0',r:'#d8c9ae',x:'kedi'},
 ponpon:{n:'Ponponlu bere',p:260,c:'#c0473a',s:'#f7ecd6',r:'#f7ecd6',x:'ponpon'},
 pervane:{n:'Pervaneli',p:320,c:'#5aa7d8',s:'#f2c230',r:'#4488b8',x:'pervane'}};
const SCAS={
 sari:{n:'Sarı',p:0,a:'#f0b63c',b:'#e3a42e'},kirmizi:{n:'Kırmızı',p:40,a:'#d94b30',b:'#b93a24'},turkuaz:{n:'Turkuaz',p:40,a:'#2fb5b0',b:'#22968f'},
 yesil:{n:'Çimen',p:60,a:'#6fb043',b:'#57923a'},mor:{n:'Mor',p:60,a:'#8a5fb5',b:'#6f4898'},cizgili:{n:'Çizgili',p:80,a:'#f7f3ea',b:'#d94b30'}};
const JACS={
 mavi:{n:'Mavi',p:0,a:'#3f6b86',b:'#335a78',k:'#4a7893'},kirmizi:{n:'Kırmızı',p:80,a:'#b8483a',b:'#9c3a30',k:'#cf5a48'},yesil:{n:'Yeşil',p:80,a:'#4f7d4a',b:'#40693f',k:'#628f55'},
 mor:{n:'Mor',p:110,a:'#6b4f8f',b:'#573f78',k:'#8063a3'},sari:{n:'Yağmurluk',p:140,a:'#e8b830',b:'#cf9f22',k:'#f2c94a'},pembe:{n:'Pembe',p:140,a:'#d9779a',b:'#bf5f83',k:'#e58fae'}};
const TRAS={
 yok:{n:'Yok',p:0},bulut:{n:'Bulut',p:150,c:['#ffffff']},isilti:{n:'Işıltı',p:220,c:['#ffe27a','#fff6d8']},kalp:{n:'Pembe iz',p:220,c:['#ff9ec4','#f59ac0']},
 gokkusagi:{n:'Gökkuşağı',p:400,c:['#e0563a','#f08a3c','#f2c230','#6fb043','#2f9fb5','#7a4fa3']}};
const ITEMS={c:CANS,h:HELS,s:SCAS,j:JACS,t:TRAS},KNAME={c:'Paraşüt',h:'Kask',s:'Atkı',j:'Mont',t:'İz'},LOOK0={c:'klasik',h:'krem',s:'sari',j:'mavi',t:'yok'},LOOK2={c:'denizci',h:'mavi',s:'kirmizi',j:'kirmizi',t:'yok'};

/* ---------- Quests. lv = targets in order, tx = text, rw = stamps, add = counts across flights, once = no further levels ---------- */
const QD={
 gull:{lv:[3,5,8,12,16,20],tx:n=>`${n} martıyla uç`,rw:n=>8+n*2},
 mail:{lv:[1,3,5,8,12,20,30],tx:n=>n>1?`${n} mektup teslim et`:'Bir mektup teslim et',rw:n=>10+n*3,add:1},
 dist:{lv:[1000,2000,3000,5000,8000,12000],tx:n=>`Denize inmeden ${fmt(n)} git`,rw:n=>10+round(n/100)},
 gap:{lv:[1,2,3,5,7],tx:n=>n>1?`Yere değmeden ${n} vadi geç`:'Bir vadiyi yere değmeden geç',rw:n=>12+n*6},
 therm:{lv:[1,3,6,10],tx:n=>n>1?`${n} sıcak hava sütununda yüksel`:'Bir sıcak hava sütununda yüksel',rw:n=>10+n*3,add:1},
 soft:{lv:[1,3,5,10],tx:n=>n>1?`${n} kez yumuşak in`:'Çimene yumuşak bir iniş yap',rw:n=>10+n*3,add:1},
 light:{lv:[1,2,3,5,8],tx:n=>n>1?`Bir yolculukta ${n} fener geç`:'Bir fener geç',rw:n=>10+n*5},
 alt:{lv:[150,190,230],tx:n=>`${n} m yüksekliğe çık`,rw:n=>round(n/6),once:1},
 hello:{lv:[1,3,6],tx:n=>n>1?`${n} fenerin lambasına yakın geç`:'Bir fenerin lambasına yakın geç',rw:n=>15+n*5,add:1},
 daily:{lv:[1,3,7],tx:n=>n>1?`${n} gün günün rotasını uç`:'Günün rotasını uç',rw:n=>20+n*5,add:1},
 pul:{lv:[40,80,150],tx:n=>`Bir yolculukta ${n} pul kazan`,rw:n=>round(n/2)},
 reg1:{lv:[1],tx:()=>'Peri Bacaları\'na ulaş',rw:()=>40,once:1},
 night:{lv:[1],tx:()=>'Gece uç',rw:()=>30,once:1},
 balon:{lv:[1,3],tx:n=>n>1?`${n} balona selam ver`:'Bir balona yakın geç',rw:n=>15+n*5,add:1,once:1},
 reg2:{lv:[1],tx:()=>'Fiyortlar\'a ulaş',rw:()=>60,once:1},
 reg3:{lv:[1],tx:()=>'Tropik Adalar\'a ulaş',rw:()=>80,once:1}};
const QORDER=['gull','mail','dist','gap','therm','soft','light','alt','hello','daily','pul','reg1','night','balon','reg2','reg3'];

/* ---------- Hints ---------- */
const HN={steer:'Parmağını sağa sola sürükle, dön.',lift:'Rüzgâr falezin önünde yükselir. Kenara yakın süzül, seni kaldırsın.',gull:'Bir martı! Yanına uç, seninle gelsin.',
 gap:'İleride falez alçalıyor, orada rüzgâr yok. Önce yüksel.',low:'Alçalıyorsun. Falezin kenarına dön.',
 th2:'Sarı sütun sıcak hava. İçine gir, parmağını bir yana sürükleyip tut: daire çizerek yükselirsin.',grass:'Çimene indin. Kanadını serip kenardan yeniden kalkacaksın.',
 speed:'Yukarı sürükle: hızlan. Aşağı sürükle: yavaşla ve alçal.',mail:'İleride bir mektup var. Zarfın altındaki halkaya in: aşağı sürükle, yavaşla ve alçal.',
 box:'Kutunun yanına indin. Mektubu bırakıyorsun.',mist:'İleride sis var. Düz uç, arkasında yeni bir bölge başlıyor.',lamp:'Fenerin lambasına yakın geçersen fenerci selam verir.'};

/* ---------- The letters you carry: one story, told a letter at a time ---------- */
const LETTERS=[
 ['Nuri Dede','Elif','Elif\'im, fenerde her şey yolunda. Yalnız Pamuk üç gündür ortada yok. Mamasına dokunulmamış. Meraklanma, bulurum.'],
 ['Elif','Nuri Dede','Dedeciğim, Pamuk balıkçı teknelerini çok severdi. Limana sordun mu? Karne günü geliyorum, birlikte ararız.'],
 ['Balıkçı Kemal','Nuri Dede','Nuri Abi, senin beyaz kedi geçen sabah benim teknedeydi. Bir kova hamsiyi bitirip kayıplara karıştı. Borcun var!'],
 ['Nuri Dede','Çoban Zehra','Zehra Hanım, bizim Pamuk sizin oralara uğradı mı? Kuyruğunun ucu gri, kendisi biraz şımarıktır.'],
 ['Çoban Zehra','Nuri Dede','Nuri Bey, kediniz iki gün koyunlarımla yattı. Sonra postacının çantasına atlayıp gitti. Evet, o uçan postacının!'],
 ['Elif','Uçan Postacı','Sevgili postacı, çantanı bir yokla. İçinde mırlayan bir şey varsa o bizim Pamuk\'tur. Lütfen üşütme onu.'],
 ['Nuri Dede','Elif','Postacı çantasını aradı, Pamuk yok. Ama içinden bir balon bileti çıktı. Bu kedi nereye gidiyor böyle?'],
 ['Balon pilotu Hacer','Nuri Dede','Merhaba fenerci amca. Sepetimde beyaz bir yolcu buldum. Manzarayı benden çok seviyor. Peri Bacaları\'ndayız.'],
 ['Elif','Hacer Abla','Hacer Abla, Pamuk yükseklikten korkmaz ama simit görünce duramaz. Simitlerinizi saklayın!'],
 ['Hacer','Elif','Geç kaldın Elif, üç simit gitti. Bu sabah da çömlekçi Ali Usta\'nın fırınının yanında uyurken görülmüş.'],
 ['Çömlekçi Ali Usta','Nuri Dede','Kediniz dükkânımda. Çarkın üstünde dönmeyi oyun sandı. İki testim kırıldı ama gülmekten kızamadım.'],
 ['Nuri Dede','Ali Usta','Usta, testilerin parasını göndereyim. Pamuk\'u bir sepete koyup postacıya verir misin?'],
 ['Ali Usta','Nuri Dede','Sepeti hazırladım, kapağını örttüm. Sabah baktım, sepet boş. Kapağında çamurdan bir pati izi vardı.'],
 ['Elif','Nuri Dede','Dede, haritaya baktım. Pamuk hep kuzeye gidiyor. Babaannemin anlattığı karlı fiyortlara mı acaba?'],
 ['Kaptan Lars','Nuri Dede','Fenerci dostum, kuzeyden yazıyorum. Tekneme beyaz bir kedi bindi. Morina ağlarımın bekçisi oldu.'],
 ['Nuri Dede','Kaptan Lars','Lars Kaptan, o kedi benim. Bekçilik etmez, balık sayar. Ağlarını bir daha say istersen.'],
 ['Kaptan Lars','Nuri Dede','Saydım. Dört morina eksik. Ama kedin geceleri kuzey ışıklarını seyrediyor, kovmaya kıyamadım.'],
 ['Elif','Kaptan Lars','Lars Amca, Pamuk\'a söyleyin: Dedem her akşam feneri onun için de yakıyor. Belki özler.'],
 ['Kaptan Lars','Elif','Söyledim küçük hanım. Kulaklarını dikti, sonra güneye giden posta gemisine atladı. İnatçı bir yolcu.'],
 ['Nuri Dede','Elif','Posta gemisi Tropik Adalar\'a gidiyormuş. Elif, bu kedi benden çok gezdi. Ben fenerden ötesini görmedim.'],
 ['Elif','Nuri Dede','O zaman Pamuk sana dünyayı anlatmak için geziyor dede. Dönünce hepsini mırlayarak anlatır.'],
 ['Moana Öğretmen','Nuri Dede','Adamıza beyaz bir kedi geldi. Çocuklar ona Bulut adını verdi. Hindistan cevizi suyunu çok seviyor.'],
 ['Nuri Dede','Moana Öğretmen','Onun adı Pamuk ama Bulut da yakışmış. Çocuklara selam olsun. Yaşlı bir fenerciyim, onu çok özledim.'],
 ['Moana Öğretmen','Nuri Dede','Mektubunuzu sınıfta okuduk. Çocuklar Bulut\'u, yani Pamuk\'u, size geri göndermeye karar verdi.'],
 ['Ada çocukları','Pamuk','Sevgili Bulut, seni çok sevdik. Deden bekliyor. Çantana kurutulmuş balık koyduk, yolda yersin.'],
 ['Elif','Uçan Postacı','Postacı, bu sefer çantanın ağzını sıkı kapat! İçindeki yolcu çok kıymetli.'],
 ['Nuri Dede','Elif','Bu sabah fenerin kapısında bir mırıltı duydum. Pamuk dönmüş. Kuyruğunda kum, bıyığında tuz var.'],
 ['Elif','Nuri Dede','Yaşasın! Yarın geliyorum. Pamuk\'a kızma dede, sana bir sürü hikâye getirdi.'],
 ['Nuri Dede','Bütün dostlar','Dostlar, Pamuk evde. Hepinize borçluyum: bir kova hamsi, üç simit, iki testi, dört morina.'],
 ['Pamuk','Uçan Postacı','Mırr. Çantan sıcaktı. Yine gelirim. (Pati izinin yanına Elif yazdı.)']];
const CARDS=[
 ['Ali Usta','Nuri Dede','Yeni testilerim hazır. Bu sefer rafları yükseğe astım.'],
 ['Hacer','Elif','Bu sabah balondan senin fenerini gördüm sandım. Çok uzakta bir ışıktı.'],
 ['Kaptan Lars','Pamuk','Ağlarım dolu ama güvertem boş. Canın morina çekerse yerin hazır.'],
 ['Moana Öğretmen','Elif','Çocuklar sana deniz kabuğu topladı. Postacının çantası biraz ağırlaşacak.'],
 ['Çoban Zehra','Nuri Dede','Kuzular büyüdü. Biri tıpkı Pamuk gibi çitin üstünde uyuyor.'],
 ['Balıkçı Kemal','Nuri Dede','Hamsi borcunu sildim. Yerine fenerde bir çay isterim.'],
 ['Elif','Uçan Postacı','Büyüyünce ben de uçan postacı olacağım. Bana bir martı ayırır mısın?'],
 ['Nuri Dede','Uçan Postacı','Evlat, rüzgârın bol olsun. Fenerin ışığı hep senin için de yanıyor.']];
const letterAt=i=>{const a=i<LETTERS.length?LETTERS[i]:CARDS[(i-LETTERS.length)%CARDS.length];return{f:a[0],t:a[1],x:a[2]}};
