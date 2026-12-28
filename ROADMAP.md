# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Ekran & ses kaydı
2. [ ] Birim çevirici
3. [ ] Şifre üretici
4. [ ] Vücut kitle indeksi
5. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
6. [ ] Kronometre & geri sayım
7. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
8. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

9. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
10. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
11. [ ] Ses kırp & birleştir
12. [ ] Videodan ses (MP3)
13. [ ] Videodan GIF
14. [ ] Excel'den PDF
15. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

16. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
17. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
18. [ ] Video kırp & sıkıştır
19. [ ] Word'den PDF: `docx-preview` denenecek
20. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
21. [ ] PowerPoint'ten PDF
22. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel, sayfaları düzenle (sırala, döndür, sil), imza, sayfa numarası & filigran
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle, kolaj, vesikalık fotoğraf
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
