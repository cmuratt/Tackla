# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
2. [ ] Kronometre & geri sayım
3. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
4. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

5. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
6. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
7. [ ] Ses kırp & birleştir
8. [ ] Videodan ses (MP3)
9. [ ] Videodan GIF
10. [ ] Excel'den PDF
11. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

12. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
13. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
14. [ ] Video kırp & sıkıştır
15. [ ] Word'den PDF: `docx-preview` denenecek
16. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
17. [ ] PowerPoint'ten PDF
18. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı, birim çevirici, şifre üretici, vücut kitle indeksi
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel, sayfaları düzenle (sırala, döndür, sil), imza, sayfa numarası & filigran
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle, kolaj, vesikalık fotoğraf
- **Medya:** ekran & ses kaydı
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
