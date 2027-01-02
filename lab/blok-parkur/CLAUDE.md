# Blok Parkur

Minecraft tarzı 3D blok parkuru. Tek dosya: `index.html` (three.js 0.149.0 CDN'den, UMD). Derleme yok. Karakter ve bloklar özgün; hazır oyunların karakterlerini ya da dokularını kullanma.

Dosyadaki bölümler sırayla: arayüz (HTML + CSS), `LEVELS`, `TH` (görünümler) ve `WORLDS`, `PHYSICS`, `DRAWING`, `SOUND`, `GAME`.

## Seviyeler

- Her seviye `LEVELS`'ta bir satırlık bloklardan oluşan bir metin haritası: `boşluk yana yukarı boy en tür bayraklar`. Türlerin ve bayrakların listesi `LEVELS`'ın hemen üstündeki açıklamada.
- 10'ar seviyelik 10 dünya var (6–10. dünyalar 2 Ocak 2027'de eklendi). Sırayı değiştirme, araya seviye ekleme: oyuncuların kaydı seviye numarasına bağlı. Yeni seviye sona, onar onar eklenir; `WORLDS`'e dünyanın adını yaz. Son seviyeyi bitirmiş oyuncuya yeni seviye kendiliğinden açılır.
- Dünyaların yeni engelleri: 6 Su Altı `swim` (havada ikinci zıplayış, yerçekimi 15), 7 Şeker Diyarı `q` fırlatıcı ve `E`/`F` (her zıplayışta yer değiştiren bloklar), 8 Korsan Koyu `x` halat ve `q`/`Q` gülle, 9 Perili Köşk `H` (yaklaşınca görünen blok), 10 Ejderha Dağı `a`/`A` ateş. 67, 77, 84, 89, 95 ve 99. seviyelerde `chase`: arkadan bir dev kovalar (`big`: ball, ghost, dragon).
- Her seviyede 3 elmas (`g`) ve bir bitiş (`e`) olmalı; `c` kayıt noktası 5–9 blokta bir gelir.
- Zamanlı bir şeyden (hareketli blok, yanıp sönen, diken) hemen önce kırılan blok (`k`) koyma: oyuncu bekleyip bakabilmeli. Zamanlı bir bloğa fırlatan `q`'dan önceki blok için de aynısı geçerli. Halattan hemen sonra da zamanlı blok gelmesin.
- `E`/`F`'ye sağlam bloktan (`n`) geçilmeli: renkler uymuyorsa oyuncu yerinde bir kez zıplayıp düzeltir. `E`'den sonra `E` koyma, geçilemez.
- Fırlatıcı oyuncuyu bir sonraki yol bloğunun tam ortasına indirir; dönen çubuklu platforma (`d`) fırlatma, çubuğun göbeği ortada.
- `par`: süre yıldızı için saniye. Botun düşmeden geçiş süresinin yaklaşık 1,6 katı + 10.

## Zorluk ayarı

Seviyeleri değiştirdikten sonra botu çalıştır:

```sh
node lab/blok-parkur/tools/check-levels.js --quick      # hepsi geçilebiliyor mu (birkaç saniye)
node lab/blok-parkur/tools/check-levels.js 12 20-24     # bu seviyeler ne kadar zor
node lab/blok-parkur/tools/check-levels.js 12 --jumps   # tek tek atlayışlar: yüzde kaçı tutuyor
```

`falls` sakar botun bayrağa varana kadar ortalama kaç kez düştüğü, köşeli parantez kayıt noktaları arasındaki parçalar. Ölçüm oynaktır (%20–30), seviyeleri birbiriyle karşılaştırmak için kullan. Dünyaların ortalaması yaklaşık 6, 13, 22, 20, 30, 20, 20, 30, 34, 43; her dünya bir öncekinin sonundan kolay başlar, 10. seviyesi en zorudur. Tek bir atlayış %40'ın altındaysa haksızdır, yumuşat. Gerçek oyuncuların takıldığı yer `lab/takip/` notlarında görünür.

## Fizik

- 1 birim = 1 blok, oyuncu 0,6 × 1,75. Adım 1/120 sn, `step(W, S, I)` tek başına çalışır (ekran gerekmez).
- Normal yerçekiminde (26) düz zıplayış en çok ~4,8 blok boşluk geçer, 1,4 blok yükselir. Ay'da (13) ~9 blok ve 2,8 blok.
- Su altında (15): tek zıplayış ~7 blok boşluk ve 2,5 blok yükseklik, kulaçla ~13 blok ve 3,8 blok.
- Boşlukta tuşa biraz geç basmak affedilir (0,1 sn).
- Yeni engeller eski seviyeleri etkilemez: `S.shot`, `S.zip`, `S.sw`, `W.swim`, `W.chase` yalnız onları kullanan seviyelerde işler. Fiziğe dokunursan ilk 50 seviyenin aynı kaldığını kontrol et.

## Telefonda

`QUALITY`: kare hızı düşerse çözünürlük ve gölge kendiliğinden azalır; işe yaramazsa geri alınır.

## Deneme

Sayfa içi `window.parkur`: `play(22)` (23. seviye), `tp(5)` (yoldaki 5. blok), `dbg()` (`S` oyuncunun durumu, `W` dünya), `photo({at,to,fov,hero,face})` arayüzü gizleyip kamerayı ve karakteri yerleştirir (kapak görseli ve video için), `photo()` geri alır.
