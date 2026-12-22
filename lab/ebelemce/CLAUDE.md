# Ebelemce

Karanlık okulda birinci şahıs ebelemece. Tek dosya: `index.html` (three.js 0.160.0 CDN'den). Derleme yok.

- Ayarların çoğu dosyanın başında: `AYAR` (hız, can, süreler, ödüller), `KAT` (5 katın kuralı, hızı, süresi, ödül çarpanı), `KOSTUM`, `FENER`, `GUC`.
- Metinler kodda Türkçe yazılır, İngilizcesi `EN` sözlüğünde durur; `{0}` değişen kısımdır. Yeni bir metin ekleyince `EN`'e de ekle. Çevrilmemiş kalanlar oyun İngilizceyken `oyun.eksik` kümesinde görünür.
- Labirent, tuzak ve eşya yerleri `R()` ile seçilir. Odada `kur()` boyunca `R` odanın tohumundan gelir: orada `Math.random` ya da sıralamaya dayalı karıştırma kullanma, yoksa sayfaların labirentleri ayrışır. Doku çizimlerinde ise yalnız `Math.random` kullan (dokular önbellekte kalır, tohum sırasını bozar).

## Odalar

- Ortak odalar (`hesap/oda.js`, sunucuda `ebe`), parti koduyla. Her sayfa kendi oyuncusunu yürütür ve durumunu saniyede 10 kez yollar (`netV`): konum, yön, bayraklar, can, dolap.
- Ebelenmeye, tuzağa, eşyaya, kurtarmaya ve çıkışa o oyuncunun kendi sayfası karar verir, olay olarak yollar (`netOlay`). Dolaptaki oyuncuyu ebenin sayfası bulur, ebelenmeyi yine oyuncunun sayfası uygular.
- Ebe bilgisayarsa ya da ebenin bağlantısı 6 sn'den uzun koptuysa, ebeyi hâlâ oynayanlardan en küçük numaralının sayfası yürütür (`ebeSurer`).
- Odada market güçleri kapalıdır (adil olsun diye), kostümler görünür. Çıkışta asansör sahnesi oynar, kat seçimi ise bekleme odasındadır. Tek kişilik odada ebe bilgisayardır.
- Sayfalar uyuşmayacak şekilde değişirse `odaKur`'daki `surum`'u bir artır.

## Deneme

`window.oyun`: `G`, `net`, `step(dt)`, `ciz(dt)`, `hud(dt)`, `yeni(rol)`, `kat = 3`, `isikKapat()`, `dolapDeg()`, `sahteBirak()`, `doors`, `dolaplar`. Odayı yerelde denemek için ana CLAUDE.md'deki "Odalar" bölümüne bak.
