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
- Öğretmene gönderilecek paylaşım kodu

**Öğretmen**
- Öğrenci listesi: bugünkü plan, son net, hedef ortalaması, seri
- Öğrenci detayı: grafikler, plan, hedefler, denemeler ve özel notlar

## Veriler nerede?

Sunucu yok. Veriler her kullanıcının kendi telefonunda (tarayıcı `localStorage`) saklanır.
Öğrenci, ilerlemesini **paylaşım kodu** ile öğretmene gönderir; öğretmen kodu panele yapıştırır.
Öğrenci yeni kod gönderdikçe öğretmendeki kayıt güncellenir.

## Telefona yükleme

- Android (Chrome): ⋮ menüsü → Uygulamayı yükle / Ana ekrana ekle
- iPhone (Safari): Paylaş → Ana Ekrana Ekle

## Geliştirme

Saf HTML, CSS ve JavaScript. Derleme gerekmez. Yerelde denemek için:

```
python3 -m http.server 8000
```

Dosyalar: `index.html`, `style.css`, `app.js`, `sw.js` (çevrimdışı çalışma), `manifest.webmanifest`, ikonlar.
