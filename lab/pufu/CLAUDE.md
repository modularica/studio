# Pufu

Peluş ayı Pufu'ya bakma oyunu. Derleme yok: `index.html` + `.js` dosyaları olduğu gibi yayınlanır, sırayla yüklenen düz betiklerdir (modül değil). Kütüphane yok, her şey canvas'a çizilir. Yazı tipi (DynaPuff, OFL) `index.html`'e gömülü ve yalnız Türkçe ile İngilizce harfleri içerir; başka bir işaret gerekirse yeniden küçültüp göm.

## Dosyalar

- `util.js` matematik, yay (`Spring`), keçe dokusu (`FUZZ`, `fuzz`), keçe parça ve dikiş (`felt`, `stitch`), şekiller.
- `audio.js` `Snd`: çalgılar (`I`), parçalar (`SONGS`), efektler (`FX`), Pufu'nun sesi (`TALK`). Ses dosyası yok.
- `pufu.js` Pufu'nun çizimi ve hareketleri.
- `rooms.js` ekran düzeni (`layout`, `L`), odaların arka planı (`PAINT`) ve Pufu'nun önündeki masa, küvet, yorgan (`PAINT_FRONT`).
- `things.js` yemekler (`THING`, etkileri `FOODS`), banyo aletleri, parçacıklar (`Bits`).
- `clouds.js` bulut zıplama oyunu (`Clouds`).
- `main.js` ihtiyaçlar, kayıt, odalarda yapılanlar (`Scene`), konuşma, dokunma, döngü.

## Kurallar

- Ölçü birimi: Pufu 300 birim boyunda, ayak altı 0. `L.u` bir birimin kaç piksel olduğudur; eşyaları da bu birimle çiz ki her ekranda Pufu'ya göre doğru boyda kalsın.
- Pufu evdeki gerçek peluştan ölçülerek çizildi: küçük ve yukarıda duran yüz, asık ağız, işlemeli kollar. `PHOTO_SPOTS` gerçek lekelerin yeri. Bu özelliklerini değiştirme. Suratı baştan asıktır, iyi bakılınca güler (`restMood`).
- Pufu hiç ölmez ve hastalanmaz; uzakta geçen zaman ihtiyaçları `LOW`'un altına indirmez.
- Oyunun anlatımı Pufu'nun ağzından, kısa cümlelerle konuşma balonunda yapılır. Ayrı bir yardım ekranı yok.
- Her odanın kendi rengi ve müziği var. Ana ezgi sol-mi ("pu-fu") düşüşü; `home` ve `sleep` aynı ezgiyi başka çalgıyla çalar.
- Arka planlar bir kez çizilip saklanır (`background`, `front`); boyut değişince `size()` hepsini yeniler. Kare hızı düşerse çözünürlük en çok iki kez azalır.
- `save()` her yazışta hesaba gider: küçük değişiklikte `later()`, önemli anda `soon()` çağır.

## Yeni bir şey eklerken

- Yemek: `THING`'e çizimini (±32 birimlik kutu), `FOODS`'a etkisini ekle. Mutfaktaki sıra altı yemeğe göre; yedinci için `Scene.kitchen.place()`'i değiştir.
- Oda: `PAINT`, `ROOM`, `Scene`, `MUSIC` ve `DOCK`'a birer kayıt. Sahne işlevleri: `enter`, `leave`, `step(dt)`, `down`, `move`, `up(tap)`; çizim sırası `under`, `back`, Pufu, ön parça, `over`, `top`, `veil`.

## Deneme

Sayfa içi `window.PUFU`: `S` (kayıt; örneğin `PUFU.S.energy = 5`), `go('bath')`, `pufu`, `Scene`, `Clouds`.
