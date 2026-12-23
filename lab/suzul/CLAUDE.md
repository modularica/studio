# Süzül

Elle mürekkeplenmiş (anime) görünümlü 3D yamaç paraşütü oyunu (Türkçe). Amaç uçmayı gerçekçi biçimde öğretmek (Umut, 23 Aralık 2026); çizimler aynı kalır. Kanadını kaldır, falezden kalk, kıyı boyunca süzül; posta kutularının yanına inip mektup teslim et. Sakin: can, süre sınırı, düşman yok. İlk üç sürüm 22 Aralık 2026'da Claude artifact'i olarak yapıldı (Umut'un gönderdiği bir yamaç paraşütü videosundan); aynı gün Lab'a taşındı ve asıl sürüm artık bu. Tasarım notları uzigames Project'inde `claude/suzul.md`.

## Dosyalar

- `index.html` derlenmiş sayfa. Elle düzenleme: `src/`'yi değiştirip `python3 lab/suzul/src/build.py` çalıştır.
- `src/build.py` `00-head.html` + bütün `.js` parçaları (ad sırasıyla, tek `<script>` içinde tek blok) + `99-tail.html`. Paylaşım etiketleri ve hesap satırları `00-head.html`'de.
- Parçalar: `10-core` yardımcılar ve kayıt · `12-lab` Lab (not, skor, liste) · `15-data` bölgeler ve paletler, dükkân, görevler, ipuçları, mektuplar · `20-world` dünyanın biçimi (kıyı, falez, vadi, sıcak hava, posta kutuları) · `25-day` günün saati · `30-tex` gürültü ve gökyüzü dokuları · `35-shaders` malzemeler · `40-geo` geometri yardımcıları · `45-coast` arazi parçaları, bölge süsleri, fenerler · `50-pilot` pilot ve paraşüt (`makeRig(look)`) · `55-fx` martılar, rüzgâr çizgileri, balonlar, kar · `60-render` çizici ve mürekkep geçişi · `65-audio` ses ve müzik (sentez) · `70-input` dokunma ve tuşlar · `75-game` uçuş fiziği, yolculuk kuralları, görevler, göstergeler · `77-ground` yerdeki her şey: kalkış, iniş, posta kutusu · `80-draw` duruşlar, kameralar · `85-ui` menü, kartlar, dükkân, sıralama · `88-room` odalar · `90-main` kare, döngü, açılış.
- Tek dış bağımlılık three.js r149 (jsDelivr, sabit sürüm) ve Google Fonts (Grandstander). Dış görsel yok: dünya, pilot, gökyüzü ve sesler koddan.

## Oyun

- Kontrol: ekranda sürükle (sağ/sol dön, yukarı hızlan, aşağı yavaşla ve dik alçal) ya da ok tuşları / WASD.
- Kaldırma: denizden gelen rüzgâr falezin önünde yükselir (kenara yakın uç). Her 1000 m'de falez alçalır (vadi, kaldırma yok; vadiler yolculuğun başladığı yerden itibaren genişler). Vadiden önce sarı sıcak hava sütunu: içinde dönerek yükselinir. İlk sütun 470. metrede (alıştırma).
- Kalkış (`77-ground.js`, gerçekteki sırayla; oyuncuya zıplatma yok, çünkü gerçekte zıplamak ya da erken oturmak hatadır): kanat arkada serili (`ready`) → yukarı sürükle ve tut, kanat kalkar (`lift`, `wa` 0→1) → tepeye gelince bırak ya da fren yap (`ctl`; `wa` .6'dan önce bırakılırsa geri düşer, 1.32'yi geçerse öne devrilir, iki kaçırmadan sonra kanat kendi durur) → yine yukarı, 4–6 adım koş (`run`, 5,4 m/sn'de kanat taşır) → havada. Koşarken fren kalkıştan vazgeçirir. İlk beş kalkışta yönergeler uzun, sonra kısa (`groundTip`, `store.cnt.kalk`).
- Uzun koşu yok: inince birkaç adımda durulur (`land`), kutuya ya da kenara yürüyüş kısa bir kâğıt rengi geçişle atlanır (`cut`, `toBox`, `toLaunch`). Alçak yere inen, gerideki son yüksek falezden kalkar.
- Çimene inmek yolculuğu bitirmez. Kumsala, denize ya da vadi tabanına inince yolculuk biter; "Tepeye çık, devam et" aynı yerden yeni yolculuk başlatır. Mesafe yalnızca havada gidilen yoldur.
- Mektuplar: her vadiden hemen sonra bir posta kutusu (ilki 640. metrede). Zarfın altındaki halkaya inilir; kutunun 75 m yakınına inen pilot kutunun yanında belirir ve mektubu bırakır (+10 pul). Yumuşak iniş (hız < 13,5, alçalma < 2,5 m/sn) halkanın 13,5 m yakınındaysa "Tam isabet" (+5). 30 mektupluk hikâye (fenerci Nuri Dede'nin kaçan kedisi Pamuk), sonra 8 kartpostal dönerek gelir.
- Dört bölge, her biri 4,5 km, sonra başa döner: Beyaz Falezler, Peri Bacaları (deniz yerine kuru vadi, balonlar, taş kule), Fiyortlar (kar, çam, buz, gece kuzey ışıkları), Tropik Adalar. Sınırlar sis şeridiyle geçilir. Her 1500 m'de fener; günün saati 900 m'de bir değişir (öğle, akşamüstü, gün batımı, gece, şafak), her bölge öğlen başlar. Görülen bölgeden başlanabilir.
- Pul: martı +1, geçilen vadi +3, fener +5, fenerin lambasına yakın geçmek +5, balona yakın geçmek +2, yeni bölge +10, mektup +10 (+5), görev ödülleri, günün ilk uçuşu +10. Dükkân: 10 paraşüt, 8 kask, 6 atkı, 6 mont, 5 iz; hepsi yalnızca görünüş (sıralamalar adil kalsın). Gerçek para yok.
- Görevler: aynı anda üç tane; biten yerine sıradaki gelir, seviyesi artar (`QD`, `QORDER`).
- Günün rotası: herkese aynı 6 km'lik kıyı (`dayW(k)`: tohum, ilk bölge, ilk saat). Gün Türkiye saatiyle (UTC+3) sayılır (`dayK`), her oyuncuda aynı. 1, 3, 6 km'de +10, +25, +60 pul. Puan: gidilen metre; 6 km'yi bitirene `6000 + (3600 − saniye)`, yani hızlı bitiren üstte (`dayScore` gösterir).
- İki kişilik: aynı cihazda bölünmüş ekran (dik: alt yarı 1. oyuncu, üst yarı 2.; yatay: sol ve sağ; klavyede WASD ve oklar). Düşen ya da geride kalan, diğerinin yanına getirilir. Skor yazmaz.
- "Nasıl uçulur?" kartı ilk uçuştan önce bir kez açılır (`store.g` 3 olur; kalkış değişince herkese bir kez daha açıldı); `?` düğmesi uçarken oyunu durdurup açar.

## Kayıt, not, skor, sıralama

- Kayıt tek anahtar: `suzul-v1` (`data-kayit`; hesap.js hesaba taşır). Oyun yalnız localStorage'a yazar: yolculuk sonunda, mektupta, fenerde, yeni bölgede, görev bitince, alışverişte ve uçarken en çok 30 sn'de bir. Ses tercihi `suzul.ses` cihazda kalır.
- `12-lab.js`: `labNote` (takip notu), `labScore` (biten yolculuk), `labBoard(game, since, limit)` (`leaderboard` fonksiyonunu `Hesap.istemci` ile çağırır; bugünün listesi için `p_since` günün başı). `window.Hesap` yoksa hepsi sessizce atlanır ve oyun cihazdaki kayıtla oynanır (oda ve "Nasıldı?" düğmeleri gizlenir).
- Skor adları: `suzul` (her biten yolculuk, 50 m'den uzunsa; ayrıntı: mektup, martı, pul, bölge, süre), `suzul-gunluk` (günün rotası; ayrıntı: `k` gün numarası, metre, süre), `suzul-oda` (oda turu; `oda.js` yazar).
- Sıralama (menüde): Bugün (günün rotası), Bu hafta ve Tüm zamanlar (en uzun yolculuk). Günün rotası kartında da bugünün listesi var.
- "Nasıldı?": yolculuk sonu kartında (`oyun-sonu`) ve "Nasıl uçulur?" kartında (`mola`).

## Odalar ("Arkadaşlarla uç")

- Ortak odalar (`hesap/oda.js`, sunucuda `OYUNLAR.suzul`: 8 kişi, en çok 10 dk, `puan`). Kurucu süreyi (3/5/10 dk) ve bölgeyi seçer; odanın tohumu kıyının hangi parçası olacağını ve ilk saati belirler (`startRun('room', …)`).
- Herkes kendi pilotunu uçurur; durumunu saniyede 10 kez yollar (`roomState`: konum, yön, yatış, durum (`GMODE`), giydiği paraşüt, kask, atkı, mont ve kanadın açısı; `surum: 2`). Diğerleri kendi kılıklarıyla çizilir (`ghosts`, `ghostSet`, `roomStep`), üstlerinde adları; ekran dışındakilerin adı kenarda okla durur. 520 m'den uzaktakiler ve 6 sn'dir haber gelmeyenler çizilmez. Çarpışma yok.
- Kimse elenmez: inen pilot 1,8 sn sonra gerisindeki son yüksek falezin tepesine konur (`putBack`); yeniden uçulan yol iki kez sayılmaz. Puan havada gidilen metre; süre bitince en uzağa uçan kazanır.
- Odada rehber açılmaz; `?` odanın menüsünü açar (yalnız kendi pilotun bekler). Odadayken oyunun kendi menüsü gizlidir (`roomIdle`). Odada kazanılan pul, mektup ve görevler sayılır; "kaldığın yer" ve açılan bölge değişmez (`S.free`).

## Deneme

- Sayfa içi `window.__g` (`S`, `P`, `store`, `frame(dt)`, `draw()`, `place(d)`, `begin()`, `startRun(kind)`, `earn(n)`, `ghosts`, `oda` …). Açılıştan önce `window.__hold = 1` yazılırsa döngü durur; test kareleri `__g.frame(1/30)` ile kendisi ilerletir (yazılım çizimli tarayıcıda zamanlayıcılar ancak böyle zamanında çalışır).
- Başsız Chrome (SwiftShader) ile denenir; three.js ve `/hesap/hesap.js` isteği testte yerel bir dosyayla ve sahte bir `Hesap` ile karşılanır. Odalar: `fish/sunucu`'da `npx wrangler dev --var AUTH_YOK:1`, sayfada `localStorage.setItem('oda.sunucu', 'ws://127.0.0.1:8787')` (Chrome yerel ağ denetimi için `--disable-features=LocalNetworkAccessChecks`).
- Kare hızı düşerse çözünürlük kendiliğinden iner (`loop`). Gerçek telefonda kare hızı (özellikle iki kişilik ve odada birkaç pilot) elle denenmeli.
