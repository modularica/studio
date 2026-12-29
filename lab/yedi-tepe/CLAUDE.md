# Yedi Tepe

Açık dünya İstanbul. three.js 0.170.0 CDN'den modül olarak gelir (`js/three.js` tek yerden sürümü tutar). Derleme yok: `index.html` + `js/` + `data/` olduğu gibi yayınlanır.

## Dosyalar

- `data/map.js` harita verisi: kıyı, ana yollar, köprüler, yükseklik, arazi kullanımı. Kıyı ve yollar © OpenStreetMap (ODbL); Ayarlar'daki kaynak yazısını kaldırma. Elle düzenlenmez.
- `data/human.js` insan modeli (kemikli, özgün ağ).
- `js/core.js` kayıt (`store`), harita sorguları (`terrain`, `sdf`, `ground`, `roadEdge`), çarpışma kutuları (`addBox`, `addCyl`, `pushOut`), `TY` görünüm bayrağı.
- `js/mat.js` dokular ve malzemeler, `js/sky.js` gün döngüsü, `js/water.js` su, `js/terrain.js` zemin ve yollar, `js/city.js` binalar ve ağaçlar, `js/landmarks.js` anıtlar, köprüler, surlar.
- `js/vehicles.js` araç modelleri, `js/world.js` havalimanı, iskeleler, gemi trafiği, gövde kutuları (`BODY`), `js/traffic.js` otomobil trafiği, `js/human.js` duruşlar ve kalabalık, `js/player.js` oyuncu, sürüş, uçuş ve kamera, `js/ui.js` arayüz ve haritalar, `js/main.js` açılış ve döngü.

## Kurallar

- 1 birim = 1 metre, harita gerçeğin 0,4'ü. +x doğu, +z güney, y yukarı. Yön `yaw`: ileri = (sin yaw, cos yaw).
- Görünüm `TY` (1 tycoon, 0 gerçekçi) sayfa açılırken okunur; değişince sayfa yenilenir. Yeni bir şey eklerken ikisinde de bak.
- Yeni anıt: `landmarks.js`'te `add(id, ad, boylam, enlem, yarıçap, bilgi, çizim)`. Kapsanmayan duvarlara `autoCollide` kendiliğinden çarpışma kutusu koyar. Yolla çakışırsa `FIT`'e ayak izini ekle, yapı kenara kayar.
- Yeni sabit eşya eklerken çarpışmasını da ekle (`addBox`/`addCyl`), hareketli araçta `BODY`'yi doldur.
- Kalite `QL` (`main.js`): düşük, orta, yüksek. Kare hızı düşerse oyun çözünürlüğü, kalabalığı ve gölgeyi kendisi azaltır.

## Deneme

Sayfa içi `window.__dbg`: `p` (oyuncu), `G` (dünya), `step(dt)`, `render()`, `goTo(G.landmarks.find(d => d.id === 'galata'))`, `sky.hour = 21`. Açılıştan önce `window.__stop = 1` döngüyü durdurur.
