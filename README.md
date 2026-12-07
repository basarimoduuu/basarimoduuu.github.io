# Başarı Modu: ON

Öğrenciler ve öğretmenler için hedef takibi, günlük çalışma planı, deneme net takibi ve ilerleme grafikleri.

Adres: https://basarimoduuu.github.io

## Özellikler

**Öğrenci**
- Günlük çalışma planı (görev, ders, süre, "dünden kalanları taşı")
- Hedefler ve ilerleme yüzdesi
- Deneme sonuçları ve otomatik net hesabı (TYT/AYT/diğer: doğru − yanlış ÷ 4, LGS: doğru − yanlış ÷ 3), net grafiği, hedef net çizgisi
- Haftalık çalışma grafiği, seri (streak) ve rozetler
- Günlük motivasyon sözü
- Google ile giriş, davet koduyla öğretmene bağlanma, ödevler
- Devamım: öğretmenin aldığı yoklamaya göre son 30 günlük devam durumu


**Öğretmen**
- Davet kodu, ödev verme, anlık takip
- Yoklama: tarih seçip her öğrenciyi geldi / geç kaldı / gelmedi işaretleme, devam yüzdesi
- Öğrenci listesi: bugünkü plan, son net, hedef ortalaması, seri
- Öğrenci detayı: grafikler, plan, hedefler, denemeler ve özel notlar

## Veriler nerede?

Firebase (Authentication + Firestore). Güvenlik kuralları `firestore.rules` dosyasındadır ve Firebase konsolunda yayınlanmalıdır.

## Telefona yükleme

- Android (Chrome): ⋮ menüsü → Uygulamayı yükle / Ana ekrana ekle
- iPhone (Safari): Paylaş → Ana Ekrana Ekle

## Geliştirme

Saf HTML, CSS ve JavaScript. Derleme gerekmez. Yerelde denemek için:

```
python3 -m http.server 8000
```

Dosyalar: `index.html`, `style.css`, `app.js`, `cloud.js`, `sw.js` (çevrimdışı çalışma), `manifest.webmanifest`, ikonlar.
