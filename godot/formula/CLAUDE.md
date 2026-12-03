# Backmarker · Godot

Formula takım yönetimi + yarış oyunu (3 Aralık 2026, ilk sürüm). Küçük bir takımın sahibisin ve 1 numaralı arabayı kendin sürüyorsun; 2 numarayı takım arkadaşın (yapay zekâ) sürüyor. En alt ligden (Junior Cup) başlayıp Grand Prix Series'e, oradan World Championship'e çıkıp şampiyon olmaya çalışıyorsun. Hedef platform Steam (ve Mac); şimdilik Lab'da `uzigames.com/lab/formula/` (listede yok, sadece linkle). Oyunun içi İngilizce. Çalışma adı "Backmarker" (en arkadaki araba); ad değişebilir, klasör ve kayıt anahtarı `formula` kalır.

- Godot 4.7.2, GL Compatibility, **2D** (Corner Cutters gibi dümdüz yukarıdan). Ekran 1280×800 tabanı, `canvas_items` + `expand`, yatay. Dünya birimi metre: kamera zoom'u = piksel/metre (hıza göre 10 → 6, ayarlardan yakın/uzak).
- Her şey kodla çiziliyor: pist ArrayMesh şeritleri (`track.gd`), arabalar çokgen (`Car.paint`), ağaçlar/tribünler/garajlar `_draw`. Sesler `art_src/make_assets.py`'den üretilir. Yazı tipi Barlow Condensed (+ Barlow), npm'deki @fontsource paketinden.
- Compatibility çizicide 2D MSAA yok; kenarlar biraz pikselli, kabul.

## Dosyalar

```
scripts/main.gd        akış: başlık (arkada yapay zekâ yarışı), kariyer ekranları, hafta sonu (brifing → sıralama → strateji → yarış → sonuç), kayıt, ses, test bayrakları
scripts/data.gd        ligler, rakip takımlar, isimler, sponsorlar/hedefler, parçalar, lastikler, pit ekibi, para tabloları
scripts/career.gd      kariyer durumu ve kuralları: para, parça seviyeleri, ekip, takım arkadaşı, sponsorlar, puanlar, sezon sonu, terfi; to_dict/from_dict
scripts/track.gd       pist: kontrol noktalarından centripetal Catmull-Rom, kerb/çakıl/çim, duvarlar, pit şeridi (hızlı şerit + kutu şeridi), yarış çizgisi, hız profili, çizim
scripts/track_data.gd  ÜRETİLİR (art_src/make_tracks.py): 7 pistin kontrol noktaları ve yarış çizgisi; elle düzenleme
scripts/car.gd         araba fiziği: tutunma elipsi (fren/gaz/viraj aynı tutunmayı paylaşır), hızla artan downforce, ABS/TC/direksiyon yardımı, lastik aşınması; Car.paint çizim
scripts/driver_ai.gd   yapay zekâ sürücü: yarış çizgisine pure-pursuit, hız profili, trafik (takip, boşluktan geçme), ara sıra hata; pit şeridi sürüşü (oyuncu dahil herkes)
scripts/race.gd        seans: sıralama (tek araç, 2 uçan tur), yarış (ışıklar, turlar, pit, zamanlama, sınıflandırma), çarpışma, sıkışan arabayı kurtarma, kamera, kayma izleri, yarış çizgisi rehberi
scripts/race_hud.gd    yarış ekranı: sıralama kulesi, tur saati, mini harita, lastik, hız, mühendis mesajları, start ışıkları, pit stop oyunu, dokunmatik kontroller
scripts/menus.gd       bütün menüler: başlık, takım kur, takım arkadaşı, sponsorlar, HQ (Overview, Car, Pit crew, Drivers, Sponsors, Standings), hafta sonu ekranları, sezon sonu, ayarlar, mola
scripts/ui.gd          renkler, yazı tipleri, kutular, düğmeler, ölçek çubuğu, pist çizimi
art_src/make_tracks.py pist tasarım aracı: aday pistler üretir, denetler (en küçük viraj yarıçapı, koridorlar çakışmasın, düzlük, uzunluk), önizler, seçilenleri yarış çizgisiyle dışa aktarır
art_src/make_assets.py sesler (motor döngüsü, lastik ötmesi, ışık bip, tabanca, çarpma, tezahürat...)
tests/                 race_test.gd, lap_probe.gd, pit_test.gd, keyboard_test.gd, build_time.gd, shot.gd, web_test.py
export_presets.cfg     "Web" → ../../lab/formula/index.html (hesap.js ve paylaşım etiketleri head_include'da); "WebTest" → /tmp/formula-web (hesapsız)
```

## Oyun

- **Pistler** (7): Port Azul (Portekiz, sahil), Pinewood Park (Avusturya, orman), Sable Ring (Fas, çöl), Bellamare Streets (İtalya, şehir; duvarlar yakın), Highland Ring (İskoçya), Yamakawa (Japonya, kiraz ağaçları), Bosphorus Park (Türkiye). 2,5–2,75 km, tur ~50–60 sn. Pist değiştirmek: `make_tracks.py`'de `CHOSEN`, sonra `python3 art_src/make_tracks.py export`.
- **Ligler**: Junior Cup (5 yarış, 5 tur), Grand Prix Series (6 yarış, 6 tur), World Championship (7 yarış, 7 tur). İlk 2 takım üst lige çıkar. Ayarlardan yarış uzunluğu kısa (−2 tur) / uzun (+3). Puan 25-18-15-12-10-8-6-4-2-1. 16 araba (8 takım × 2); sen pit kutusu 0'sın.
- **Lastik**: Soft/Medium/Hard; yarışta iki farklı lastik zorunlu (yoksa +20 sn). Aşınma %72'den sonra tutunma hızla düşer. Strateji ekranında iki araba için başlangıç lastiği, pit turu ve ikinci lastik seçilir; senin planın sadece hatırlatma.
- **Pit**: B (ya da BOX) pit isteği; pit girişine yakın otomatik pilot seni şeride sokar, limitör otomatik, kutuda durunca **pit stop oyunu**: dört tekerde halka kapanırken Space/dokun. Mükemmel +0, iyi +0,25 sn, geç +0,9 sn. Ekip seviyesi temel süreyi (4,2 → 2,35 sn) ve pencereyi büyütür. Pit girişine kendin girmek de pit isteği sayılır.
- **Para**: ödül (iki araba, sıraya göre) + sponsor ödemesi + hedef bonusu − takım arkadaşı maaşı − ekip maaşı − yol masrafı; hepsi lig çarpanıyla (1 / 2,4 / 5,5). Parça yükseltme 1–20 seviye, fiyat `12000 × L^1.5` (5 bin'e yuvarlı). Rakipler her yarıştan sonra biraz gelişir.
- **Sponsor hedefleri**: ilk N'de bitir, ilk N'de kalifiye ol, gridden N sıra kazan, iki araba ilk N'de, takım arkadaşını geç, pit stop X sn'nin altında.
- **Takım arkadaşı**: hız (pace), istikrar (consistency), yaş, gelişme; sezon başında tut ya da 3 tekliften birini seç. Pace → yapay zekâ hız çarpanı `0.885 + 0.11 × pace/100`.
- **Zorluk**: Ayarlar → Rival drivers: easy (rakip hızı ×0,965, varsayılan) / normal / hard (×1,015). Takım arkadaşına uygulanmaz.
- **Yardımlar**: yarış çizgisi (kapalı / fren bölgeleri / tam), ABS, TC, direksiyon yardımı; hepsi varsayılan açık.
- Kontroller: klavye (WASD/oklar, B pit, 1-2-3 lastik, Space pit oyunu, Esc mola), gamepad (RT/LT, sol çubuk, A, Y, Start, d-pad), dokunmatik (sol altta < >, sağ altta BRAKE GAS, sağ üstte BOX). Menülerde gamepad gezinme henüz yok.

## Lab

- Kariyer kaydı hesaba eşitlenir: `localStorage['formula.career']` (`data-kayit="formula.career"`; masaüstünde `user://career.json`). Ayarlar cihazda: `formula.settings`.
- Not: yeni takım, sezon başı, sıralama başı, yarış başı (grid), yarış sonu (`Junior Cup · Port Azul · P5 (grid P12) · teammate P9 · $210K`), sezon sonu.
- "Nasıldı?": başlıkta (`menu`), molada (`mola`), yarış sonunda (`yaris-sonu`), sezon sonunda (`sezon-sonu`).

## Çalıştırma, test ve dışa aktarma

- Sesler: `python3 art_src/make_assets.py`, sonra `godot --headless --path . --import`.
- Yarış testi (ekransız): `godot --headless --path . --script res://tests/race_test.gd -- --track=0 --laps=5` (16 yapay zekâ, pitler, sınıflandırma, sıkışan araba).
- Tur sondası: `... --script res://tests/lap_probe.gd -- --track=0 --lvl=5 --pace=0.95` profil turu ile gerçek tur (fark ~%1; `main.gd`'deki `QCAL` buna göre).
- Pit testi: `... --script res://tests/pit_test.gd` (senin pit stop yolun: istek → oyun → yeni lastik).
- Klavye testi: `... --script res://tests/keyboard_test.gd -- --track=0` yapay zekânın kararlarını aç/kapa tuşlara çevirip (tuşa dokunur gibi) oyuncunun giriş yolundan sürer; turlar profile %2 yakın, pist dışı 0 olmalı. Direksiyon tuşu izlemesi bu yüzden üstel (`lerp`, 9/sn): `move_toward` rampası kısa dokunuşları yutuyordu.
- Kariyer simülasyonu: `godot --headless --path . -- --sim=10` (botla 10 yarış, para ve sıralar).
- Ekran görüntüsü: `xvfb-run -a -s "-screen 0 1280x800x24" godot --audio-driver Dummy --rendering-driver opengl3 --path . --resolution 1280x800 -- --screen=hq --shot=/tmp/x.png --frame=40`. Ekranlar: title, team, mate, sponsors, hq, car, crew, drivers, sponsors_tab, standings, briefing, grid, strategy, quali, race, pit, results, season, cover. `--warmup=N` yarışı N sn ileri sarar, `--touch` dokunmatik düzen.
- `cover.png`: `--screen=cover --warmup=14 --resolution 2400x1260`, 1200×630'a küçültüldü.
- Web: `godot --headless --path . --export-release "Web" ../../lab/formula/index.html`. Şablon `web_nothreads_release`; `index.wasm` Kurye'ninkiyle bayt bayt aynı, değişen `index.pck`.
- Web testi: `--export-release "WebTest" /tmp/formula-web/index.html`, sonra `MATE_XY=234,390 SP1_XY=220,250 SP2_XY=220,455 python3 tests/web_test.py /tmp/formula-web /tmp/formula-shots` (yeni kariyer → yarış başı, klavyeyle sürüş, mola; telefon boyu).

## Sonra (karar verilmedi)

- Yağmur ve lastik sıcaklığı, hasar, pist sınırı cezaları, güvenlik aracı.
- Menülerde gamepad gezinme, Steam için tam ekran/çözünürlük ayarları, Steam Deck.
- Parça geliştirme süresi (anında değil, yarışlar sürsün), sponsorla pazarlık, mühendis/ekip kadrosu.
- Yarışı izleme/simüle etme seçeneği (FM gibi), hafta sonu antrenmanı.
