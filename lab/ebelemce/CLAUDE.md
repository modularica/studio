# Ebelemce

Karanlık okulda birinci şahıs ebelemece. Tek dosya: `index.html` (three.js 0.160.0 CDN'den). Derleme yok.

- Ayarların çoğu dosyanın başında: `AYAR` (hız, can, süreler, ödüller), `KAT` (5 katın kuralı, hızı, süresi, ödül çarpanı), `KOSTUM`, `FENER`, `GUC`.
- Metinler kodda Türkçe yazılır, İngilizcesi `EN` sözlüğünde durur; `{0}` değişen kısımdır. Yeni bir metin ekleyince `EN`'e de ekle. Çevrilmemiş kalanlar oyun İngilizceyken `oyun.eksik` kümesinde görünür.
- Labirent, tuzak ve eşya yerleri `R()` ile seçilir. Odada `kur()` boyunca `R` odanın tohumundan gelir: orada `Math.random` ya da sıralamaya dayalı karıştırma kullanma, yoksa sayfaların labirentleri ayrışır. Doku çizimlerinde ise yalnız `Math.random` kullan (dokular önbellekte kalır, tohum sırasını bozar).

## İki ebe (23 Aralık 2026)

- `G.ebe` mor ana ebe (bot ya da oyuncu); `G.ebe2` turuncu ortak, her zaman bot. Etkin ebeler `ebeler()`, en yakını `yakinEbe(a)`. `ebe2.yok` doğruysa sahnede değildir: 1. katta `AYAR.ikinciEbe`. saniyede gelir, üst katlarda baştan vardır.
- Biri kovalarken öteki `kes()` ile kaçanın önüne geçer. Biri ebeleyince ikisi de kısa süre bekler, kaçan 2,2 sn hızlanır. Işık, tuzak ve sahte ebe yalnız ana ebenin.
- Kovalamacada müzik çalar; ebe 2 metreden yakına gelip de kaçarsan "Kıl payı" ödülü verilir.
- Botlarla ölçülen kaçış oranı (orta): 1. kat yaklaşık %50, 2–5. kat %25–45.

## Saklambaç (23 Aralık 2026)

- Menüde Kaçış / Saklambaç. Tur saklambaçsa `saklam` doğrudur; ayarları `AYAR.saklambac`. Aynı labirent ve karakterler, renkler 5 kattan rastgele; çıkış, ikinci ebe, ebe tuzağı ve kurtarma yok, kapılar kapalı.
- Işıklar açıkken ebe sayar (`G.ebeBasla`; ebe oyuncuysa ekranı kapalıdır), sonra ışıklar söner. Herkesin tek canı var. Karanlıkta duran ve feneri kapalı oyuncu ancak 3,5 m'den görülür. Dolap 25 sn sonra gıcırdar.
- Bot ebe dolapları tek tek açar (`dolapBak`), son dakikada saklananları koklar. Bot kaçanlar `saklanGit()` ile dolap ya da köşe seçer.
- En sona kalan kazanır; tek başına oynarken 4 bot saklanır. Ebenin ödülü (`bul`, `hepsi`) bilerek küçük: en çok altını en sona kalan almalı.

## Odalar

- Ortak odalar (`hesap/oda.js`, sunucuda `ebe`), parti koduyla. Her sayfa kendi oyuncusunu yürütür ve durumunu saniyede 10 kez yollar (`netV`): konum, yön, bayraklar, can, dolap.
- Ebelenmeye, tuzağa, eşyaya, kurtarmaya ve çıkışa o oyuncunun kendi sayfası karar verir, olay olarak yollar (`netOlay`). Dolaptaki oyuncuyu ebenin sayfası bulur, ebelenmeyi yine oyuncunun sayfası uygular.
- Ebe bilgisayarsa ya da ebenin bağlantısı 6 sn'den uzun koptuysa, ebeyi hâlâ oynayanlardan en küçük numaralının sayfası yürütür (`ebeSurer`).
- İkinci ebeyi de ana ebeyi yürüten sayfa yürütür (`v.e2`). Ayar `iki`; ebe bir oyuncuysa ve tek kaçan varsa ikinci ebe gelmez, çünkü kaçanı kurtaracak kimse yoktur.
- Odada market güçleri kapalıdır (adil olsun diye), kostümler görünür. Çıkışta asansör sahnesi oynar, kat seçimi ise bekleme odasındadır. Tek kişilik odada ebe bilgisayardır.
- Sayfalar uyuşmayacak şekilde değişirse `odaKur`'daki `surum`'u bir artır.

## Deneme

`window.oyun`: `G`, `net`, `step(dt)`, `ciz(dt)`, `hud(dt)`, `yeni(rol)`, `kat = 3`, `isikKapat()`, `dolapDeg()`, `sahteBirak()`, `doors`, `dolaplar`. Odayı yerelde denemek için ana CLAUDE.md'deki "Odalar" bölümüne bak.
