# Backmarker · Godot

Formula takım yönetimi + yarış oyunu (3 Aralık 2026, ilk sürüm). Küçük bir takımın sahibisin ve 1 numaralı arabayı kendin sürüyorsun; 2 numarayı takım arkadaşın (yapay zekâ) sürüyor. En alt ligden (Junior Cup) başlayıp Grand Prix Series'e, oradan World Championship'e çıkıp şampiyon olmaya çalışıyorsun. Hedef platform Steam (ve Mac); şimdilik Lab'da `uzigames.com/lab/formula/` (listede yok, sadece linkle). Oyunun içi İngilizce. Çalışma adı "Backmarker" (en arkadaki araba); ad değişebilir, klasör ve kayıt anahtarı `formula` kalır.

- Godot 4.7.2, GL Compatibility, **3D** (ilk sürüm 2D'ydi; aynı gün 3D'ye geçti). Ekran 1280×800 tabanı, `canvas_items` + `expand`, yatay. MSAA 3D 4×.
- Fizik düzlemde çalışır (metre, `Car.position` Vector2, burun +x). 3D'de düzlem (x, y) → (x, yükseklik, y); `rotation.y = -heading`.
- Kamera açılı, izometriğe yakın perspektif: 54° eğim, fov 42, hıza göre 92 → 150 m uzaklık (ayarlardan yakın/uzak). Kamera dönmez ama her pistte pit garajları ekranın üstünde kalacak yöne (`Race.yaw`) bakar; mini harita da aynı yöne çevrilir (`Race.map_point`). Gidilen yöne biraz önden bakar, aşağı doğru giderken biraz daha fazla.
- Her şey kodla: `MB` (küçük mesh kurucu), arazi, pist, binalar, ağaçlar, arabalar. Sesler `art_src/make_assets.py`'den üretilir. Yazı tipi Barlow Condensed (+ Barlow), npm'deki @fontsource paketinden.

## Dosyalar

```
scripts/main.gd        akış: başlık (arkada yapay zekâ yarışı), kariyer ekranları, hafta sonu (brifing → sıralama → strateji → yarış → sonuç), kayıt, ses (motor katmanları, rüzgâr, zemin, lastik, seyirci), test bayrakları
scripts/data.gd        ligler, rakip takımlar, isimler, sponsorlar/hedefler, parçalar, lastikler, pit ekibi, para tabloları
scripts/career.gd      kariyer durumu ve kuralları: para, parça seviyeleri, ekip, takım arkadaşı, sponsorlar, puanlar, sezon sonu, terfi; to_dict/from_dict
scripts/track.gd       pist mantığı (çizim yok): centripetal Catmull-Rom, kerb/çakıl/çim, duvarlar, pit şeridi (hızlı şerit + kutu şeridi), yarış çizgisi, tepeler (h, slope, vcurv), hız profili
scripts/track_data.gd  ÜRETİLİR (art_src/make_tracks.py): 7 pistin kontrol noktaları ve yarış çizgisi; elle düzenleme
scripts/track_view.gd  pistin 3D dünyası: arazi, asfalt/kerb/çizgiler, bariyerler, pit binası, tribünler, ağaçlar/evler, start ışıkları, panolar, güneş ve gökyüzü
scripts/mb.gd          mesh kurucu: üçgen/dörtgen/kutu/silindir/küre, düz normaller, köşe renkleri; split() sahneyi 160 m karelere böler
scripts/car_model.gd   3D formula arabası (burun, yan kutular, motor kapağı, halo, kanatlar, tabanlık, süspansiyon, dönen ve dönen-direksiyonlu tekerler, lastik hamuru rengi); fren ve virajda gövde hafif yatar
scripts/car.gd         araba fiziği: tutunma elipsi, downforce, ABS/TC/direksiyon yardımı, lastik aşınması, yokuş, tepe, çekiş (draft) ve kirli hava, ses için sahte vites kutusu (gear, rpm)
scripts/driver_ai.gd   yapay zekâ sürücü: yarış çizgisine pure-pursuit, hız profili, trafik (takip, boşluktan geçme), çekişte gaz (brake_cap), ara sıra hata; pit şeridi sürüşü (oyuncu dahil herkes)
scripts/race.gd        seans (Node3D): sıralama, yarış, pit, zamanlama, sınıflandırma, çarpışma, sıkışan arabayı kurtarma, çekiş hesabı; 3D: kamera, araba modelleri, kayma izleri, toz/duman, rüzgâr çizgileri, pit ekibi, yarış çizgisi şeridi, araba işaretleri
scripts/race_hud.gd    yarış ekranı: sıralama kulesi, tur saati, mini harita (yüksekliğe göre renkli), lastik, hız + vites, SLIPSTREAM, mühendis mesajları, start ışıkları, pit stop oyunu, dokunmatik kontroller
scripts/menus.gd       bütün menüler: "F1 bilir misin?" seçimi, takım ekranında 3D dönen araba, HQ (açılan sekmeler), rehber kitabı, hafta sonu ekranları (strateji: hazır planlar), sezon sonu, ayarlar, mola
scripts/guide.gd       rehber: mühendis Rosa'nın kartları (konu metinleri, resimler: tuşlar/dokunmatik, lastikler, puanlar, parçalar, pit halkası), Guide.card(), Guide.make_panel(), rehber kitabındaki sıra
scripts/ui.gd          renkler, yazı tipleri, kutular, düğmeler, ölçek çubuğu, pist çizimi
art_src/make_tracks.py pist tasarım aracı: aday pistler üretir, denetler, önizler, seçilenleri yarış çizgisiyle dışa aktarır
art_src/make_assets.py sesler: 5 devirde V6 motor döngüsü, rüzgâr, çakıl, çim, kerb, lastik, seyirci, patlama, vites, ışık bip, tabanca, çarpma, menü sesleri
tests/                 race_test.gd, lap_probe.gd, pit_test.gd, keyboard_test.gd, build_time.gd, hills.gd, light_test.gd, guide_flow.gd, shot.gd, web_test.py
export_presets.cfg     "Web" → ../../lab/formula/index.html (hesap.js ve paylaşım etiketleri head_include'da); "WebTest" → /tmp/formula-web (hesapsız)
```

## Rehber (3 Aralık 2026 gecesi)

Umut: "F1'i çok az bilen biri bile adım adım özellikler açılarak oyuna hakim olsun." Uzay Hattı'ndaki gibi: her şey işe yaradığı anda, kendi kısa kartıyla açılır.

- Yeni kariyer önce sorar: **TEACH ME, STEP BY STEP** (önerilen, `Career.guided = true`) ya da **I KNOW FORMULA 1** (her şey açık, eski akış). Hoş geldin kartındaki "I KNOW F1: OPEN EVERYTHING" de rehberi kapatır.
- Rehberli ilk sezon (`Career.UNLOCK`, biten yarış sayısına göre): başta takım arkadaşını (istikrarlı olan) ve iki sponsoru (kolay hedefli ilk teklifler) mühendis seçer, HQ'da sadece OVERVIEW ve STANDINGS var. **1. yarış**: sıralama yok, en arkadan (P16) başlarsın, 3 tur, pit yok. Sonra **CAR** (yükseltmeler) ve **sıralama** açılır; **2. yarış** 4 tur, pit yok. Sonra **SPONSORS** ve **lastikler/pit** (strateji ekranı, BOX, iki lastik kuralı); **3. yarış** normal. Sonra **PIT CREW**, 4. yarıştan sonra **DRIVERS**. 2. sezondan itibaren her şey açık; takım arkadaşı ve sponsorları oyuncu seçer.
- Pit yok yarışı (`Race.stops = false`): lastik yarış sonuna kadar dayanır (`wear_k` 0,6 yerine 2,2 yarış boyu), kimse pite girmez, iki lastik cezası yok, BOX ve lastik göstergesi gizli; herkes Medium.
- Kartlar (`Guide.TOPICS`, her biri kariyer başına bir kez, `Career.seen`): welcome (HQ), drive (her yeni kariyerin ilk yarışında, rehberli olmasa da), race1, points (1. yarış sonucu), car / sponsors / crew / drivers (açıldıkları HQ'da, kapanınca o sekme açılır), quali (brifingde), tyres + rule + strategy (ilk strateji ekranında), tyrebox (lastikli ilk yarışın startında), box (planlanan pit turunda yarışı durdurur), pitgame (ilk pit stop oyunundan önce, herkes için), season (sezon sonu). Yarıştaki kartlar `race.paused` ile yarışı bekletir; kart açıkken Esc çalışmaz (`main.cards_open`).
- Telsiz ipuçları (rehberli ilk sezon, `RaceHud.tips`): öndeki fren bölgesi, çim, slipstream, ilk geçiş, kerbler, tepe; her biri bir kez, aralarında 6 sn.
- Rehber kitabı: başlıkta "GUIDE: F1 IN 2 MINUTES" (bütün konular), HQ'da GUIDE ve molada GUIDE (o ana kadar açılanlar). Sıra `Guide.BOOK`.
- Strateji ekranı herkes için hazır planlarla: Safe (M→H), Fast start (S→H), Long first stint (H→M), Attack (S→M). Her plan için en iyi pit turu ve tahmini süre farkı `main._plans()` ile: lastik başına profil tur süresi × aşınma (`Car.tyre_grip` gibi, ömrü geçince hızla düşer). En hızlısı "ROSA'S PICK". Çubuk yarışın turlarını lastik renginde gösterir. "MY OWN PLAN" eski seçicileri açar. Takım arkadaşının planı (rehberli ilk sezonda Rosa seçer) aynı planlardan; yapay zekâ "N. turdan sonra dur" demek için `plan_lap = N - 1` alır.
- Metinler İngilizce, kısa ve 10 yaşındaki birinin anlayacağı gibi. Yeni bir özellik eklenirse `Guide.TOPICS`'e kartını, `Guide.BOOK`'a yerini ekle.

## Oyun

- **Pistler** (7): Port Azul (Portekiz, sahil), Pinewood Park (Avusturya, orman), Sable Ring (Fas, çöl), Bellamare Streets (İtalya, şehir; duvarlar yakın), Highland Ring (İskoçya), Yamakawa (Japonya, kiraz ağaçları), Bosphorus Park (Türkiye). 2,5–2,75 km, tur ~50–60 sn. Pist değiştirmek: `make_tracks.py`'de `CHOSEN`, sonra `python3 art_src/make_tracks.py export`.
- **Tepeler**: her pistte 5 harmonikli yükseklik (`seed` ve temaya göre: orman en dağlık, şehir ve çöl en düz), pit düzlüğü düz, sonra Gauss (σ 30 m) ile yumuşatılır. 12–41 m yükseklik farkı, en dik %14. Yokuş arabayı yavaşlatır (G × eğim), tepe üstünde araba hafifler (tutunma en çok %28 azalır), çukurda bastırır. Hız profili ikisini de hesaba katar. Ekranda: arazide ve asfaltta boyalı tepe gölgesi, arazide yükseklik tonu, mini harita alçakta mavi, yüksekte sarı. `tests/hills.gd` pist pist yükseklik farkını, en dik eğimi, en keskin tepeyi yazar.
- **Çekiş (slipstream)**: önündeki arabanın 3–45 m arkasında ve hizasındaysan hava direnci %32'ye kadar azalır; 18 m'den yakında kirli hava tutunmayı %5 azaltır. HUD'da SLIPSTREAM, arabanın etrafında rüzgâr çizgileri. Yapay zekâ da düzlükte çekişi kullanır: planladığından hızlıysa ve öndeki virajlara hâlâ fren yetişiyorsa (`brake_cap`) gazdan kalkmaz.
- **Ligler**: Junior Cup (5 yarış, 5 tur), Grand Prix Series (6 yarış, 6 tur), World Championship (7 yarış, 7 tur). İlk 2 takım üst lige çıkar. Ayarlardan yarış uzunluğu kısa (−2 tur) / uzun (+3). Puan 25-18-15-12-10-8-6-4-2-1. 16 araba (8 takım × 2); sen pit kutusu 0'sın.
- **Lastik**: Soft/Medium/Hard; yarışta iki farklı lastik zorunlu (yoksa +20 sn). Aşınma %72'den sonra tutunma hızla düşer. Strateji ekranında iki araba için başlangıç lastiği, pit turu ve ikinci lastik seçilir; senin planın sadece hatırlatma.
- **Pit**: B (ya da BOX) pit isteği; pit girişine yakın otomatik pilot seni şeride sokar (virajın ortasında değil, girişe ~150 m kala yavaşça kenara geçer), limitör otomatik, kutuda durunca **pit stop oyunu**: kamera arabaya yaklaşır, ekip etrafına dizilir, halka gerçek tekerin üstünde kapanırken Space/dokun. Mükemmel +0, iyi +0,25 sn, geç +0,9 sn. Ekip seviyesi temel süreyi (4,2 → 2,35 sn) ve pencereyi büyütür. Pit girişine kendin girmek de pit isteği sayılır.
- **Para**: ödül (iki araba, sıraya göre) + sponsor ödemesi + hedef bonusu − takım arkadaşı maaşı − ekip maaşı − yol masrafı; hepsi lig çarpanıyla (1 / 2,4 / 5,5). Parça yükseltme 1–20 seviye, fiyat `12000 × L^1.5` (5 bin'e yuvarlı). Rakipler her yarıştan sonra biraz gelişir.
- **Sponsor hedefleri**: ilk N'de bitir, ilk N'de kalifiye ol, gridden N sıra kazan, iki araba ilk N'de, takım arkadaşını geç, pit stop X sn'nin altında.
- **Takım arkadaşı**: hız (pace), istikrar (consistency), yaş, gelişme; sezon başında tut ya da 3 tekliften birini seç. Pace → yapay zekâ hız çarpanı `0.885 + 0.11 × pace/100`.
- **Zorluk**: Ayarlar → Rival drivers: easy (rakip hızı ×0,965, varsayılan) / normal / hard (×1,015). Takım arkadaşına uygulanmaz.
- **Yardımlar**: yarış çizgisi (kapalı / fren bölgeleri / tam; asfaltta soluk şerit: fren kırmızı, gaz yeşil, arası beyaz), ABS, TC, direksiyon yardımı; hepsi varsayılan açık.
- **Grafik**: Ayarlar → Graphics: FAST (gölgesiz) / WITH SHADOWS (varsayılan). Sonraki seansta geçerli.
- Kontroller: klavye (WASD/oklar, B pit, 1-2-3 lastik, Space pit oyunu, Esc mola), gamepad (RT/LT, sol çubuk, A, Y, Start, d-pad), dokunmatik (sol altta < >, sağ altta BRAKE GAS, sağ üstte BOX). Gridde gaza basınca motor bağırır. Menülerde gamepad gezinme henüz yok.

## 3D dünya

- Arazi: 10 m'lik yükseklik ızgarası (pistin yanında pistin yüksekliği, uzakta gürültü tepeleri), 16×16 hücrelik parçalar. Renk köşelere boyanır: tema yeşili, tepe gölgesi (güneşe göre, ×2,4 abartılı) ve yükseklik tonu.
- Pist: asfalt, kauçuk izi, kenar çizgileri, start/grid boyaları, pit kutusu çizgileri takım renginde, kabarık kerbler, çakıl, çim pist kenarı (biçilmiş şeritler). Düz duvarlar beton, çakıllı virajlarda mavi-beyaz lastik bariyer.
- Pit binası pit tarafında (kamera hep bu tarafı yukarıda gösterir): açık garajlar (içi, lastik rafları), takım renkli tabelalar ve Label3D takım adları, önlerinde mekanikler, çatıda misafirler, yarış kontrol kulesi.
- Tribünler: pit girişi ve çıkışının arkasında, bir de yüzü kameraya dönen virajların dışında (arkasını gösteren tribün konmaz). Seyirciler küçük insanlar (MultiMesh).
- Şehirde (Bellamare) evler: pencereler, kiremit ya da düz çatı (üstünde klima kutuları); pistle kamera arasında kalan evler tek katlı. Başka temalarda ağaçlar (yuvarlak, çam, palmiye, çalı, kiraz), çoğu pistin 14–150 m yakınında.
- Uzun şeyler (bina, tribün, ağaç, insan) `TALL_SHADER`'ı kullanır: kamera ile senin araban arasında kalan kısımları noktalı (dither, sıralama gerekmez) açılır, araba hiç kaybolmaz.
- Sponsor panoları sadece yüzü kameraya dönükse; geniş çim kenarlarında yere boyanmış büyük sponsor yazıları (yazı ekran yönünde).
- Işık: güneş kameranın arkasından sağdan (gördüğün yüzler aydınlık, gölgeler yukarı düşer), gölge ortogonal, 330 m. **Compatibility çizici gölgeli ışığın ek geçişinde ortam ışığını bir daha katıyor**: gölge açıkken güneş 0,3 + ortam 0,42 (gölge opaklığı 0,85), kapalıyken 0,72 + 0,5 aynı parlaklığı verir. Ton eşleme Linear: renkler koddaki hex değerleri gibi görünür. Ölçmek için `tests/light_test.gd`.
- Efektler: kayma izleri (MultiMesh), lastik dumanı ve çim/çakıl tozu, çekişte rüzgâr çizgileri (`Race.Puffs`), pitte ekip, sen ve takım arkadaşının üstünde ekran işaretleri.

## Ses

- Motor: `eng_4500 … eng_13500` (V6, her silindir biraz farklı, ateşleme başına küçük titreşim, sabit egzoz rezonansları). Oyun devre göre iki komşu döngüyü karıştırır ve sadece biraz büker; "Engine" bus'ındaki alçak geçiren filtre gazla açılır, gaz kesilince kısılır. Devir: `Car.rpm` (vites içindeki yer) → 6.600–12.500 rpm; gridde ve kutuda rölanti.
- Gaz kesince yüksek devirde patlamalar (`pop0-2`), vites atınca tık (`shift`), rüzgâr hızla, çim/çakıl/kerb zeminde, lastik kaymada, seyirci pit düzlüğünde daha yüksek. En yakın iki rakibin motoru uzaklık ve hafif Doppler ile.
- Döngüler frekans alanında dairesel süzüldüğü için dikişsiz; import'ta QOA sıkıştırma.

## Lab

- Kariyer kaydı hesaba eşitlenir: `localStorage['formula.career']` (`data-kayit="formula.career"`; masaüstünde `user://career.json`). Ayarlar cihazda: `formula.settings`.
- Not: yeni takım, sezon başı, sıralama başı, yarış başı (grid), yarış sonu (`Junior Cup · Port Azul · P5 (grid P12) · teammate P9 · $210K`), sezon sonu.
- "Nasıldı?": başlıkta (`menu`), molada (`mola`), yarış sonunda (`yaris-sonu`), sezon sonunda (`sezon-sonu`).

## Çalıştırma, test ve dışa aktarma

- Sesler: `python3 art_src/make_assets.py`, sonra `godot --headless --path . --import`.
- Yarış testi (ekransız, 3D kurulmaz): `godot --headless --path . --script res://tests/race_test.gd -- --track=0 --laps=5` (16 yapay zekâ, pitler, sınıflandırma, sıkışan araba; herkes aynı turda pite girdiği için pit şeridinde kuyruk normal).
- Tur sondası: `... --script res://tests/lap_probe.gd -- --track=0 --lvl=5 --pace=0.95` profil turu ile gerçek tur (fark ~%1; `main.gd`'deki `QCAL` buna göre).
- Pit testi: `... --script res://tests/pit_test.gd`. Klavye testi: `... --script res://tests/keyboard_test.gd -- --track=0` (turlar profile %2 yakın, pist dışı 0 olmalı).
- Tepeler: `... --script res://tests/hills.gd`. Kurulum süresi: `... --script res://tests/build_time.gd` (pist ~12 ms, 3D dünya ~220–320 ms).
- Kariyer simülasyonu: `godot --headless --path . -- --sim=10`.
- Rehberli sezon: `... --script res://tests/guide_flow.gd` main.tscn üzerinden bütün ilk sezonu botla oynar, kartları hemen kapatır; her yarışta neyin açık olduğunu, hangi kartların çıktığını yazar (~6 dk).
- Ekran görüntüsü: `xvfb-run -a -s "-screen 0 1280x800x24" godot --audio-driver Dummy --rendering-driver opengl3 --path . --resolution 1280x800 -- --screen=race --seed=7 --track=0 --warmup=25 --shot=/tmp/x.png --frame=40`. Ekranlar: title, settings, start, team, mate, sponsors, hq, car, crew, drivers, sponsors_tab, standings, briefing, from_back, grid, strategy, quali, race, pit, results, season, cover, guide, card. Rehberli deneme kariyeri `--guided --races=N` (N yarış bitmiş), kart `--card=tyres`; rehbersiz deneme kariyerinde bütün kartlar görülmüş sayılır. `--warmup=N` yarışı N sn ileri sarar, `--bot` arabanı bot sürer (yarış çizgisi çizilmez), `--autodrive` yapay zekâ sürer ama yarış çizgisi görünür, `--low` gölgesiz, `--perf` her 30 karede fps/çizim sayısı, `--touch` dokunmatik düzen. llvmpipe yavaş: pit ekranında `--frame=16` (pit oyunu gerçek zamanla biter).
- `cover.png`: `--screen=cover --seed=3 --warmup=14 --resolution 2400x1260 --frame=30`, 1200×630'a küçültülüp 256 renge indirildi (~275 KB).
- Web: `godot --headless --path . --export-release "Web" ../../lab/formula/index.html`. Şablon `web_nothreads_release`; `index.wasm` Kurye'ninkiyle bayt bayt aynı, değişen `index.pck` (~740 KB).
- Web testi: `--export-release "WebTest" /tmp/formula-web/index.html`, sonra `python3 tests/web_test.py /tmp/formula-web /tmp/formula-shots` (rehberli yeni kariyer → hoş geldin kartı → ilk yarış kartları Enter ile → sürüş → mola). Başsız Chrome'da (SwiftShader) 3D ~3 fps; gerçek ekran kartında sorun değil, burada sadece hata ve görüntü kontrolü.

## Sonra (karar verilmedi)

- Yağmur ve lastik sıcaklığı, hasar, pist sınırı cezaları, güvenlik aracı.
- Menülerde gamepad gezinme, Steam için tam ekran/çözünürlük ayarları, Steam Deck.
- Parça geliştirme süresi (anında değil, yarışlar sürsün), sponsorla pazarlık, mühendis/ekip kadrosu.
- Yarışı izleme/simüle etme seçeneği (FM gibi), hafta sonu antrenmanı.
- Kamerayı virajda hafifçe döndürmek (art of rally gibi) denenebilir; mini harita da dönmeli.
