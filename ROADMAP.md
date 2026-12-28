# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Birim çevirici
2. [ ] Şifre üretici
3. [ ] Vücut kitle indeksi
4. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
5. [ ] Kronometre & geri sayım
6. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
7. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

8. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
9. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
10. [ ] Ses kırp & birleştir
11. [ ] Videodan ses (MP3)
12. [ ] Videodan GIF
13. [ ] Excel'den PDF
14. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

15. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
16. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
17. [ ] Video kırp & sıkıştır
18. [ ] Word'den PDF: `docx-preview` denenecek
19. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
20. [ ] PowerPoint'ten PDF
21. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel, sayfaları düzenle (sırala, döndür, sil), imza, sayfa numarası & filigran
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle, kolaj, vesikalık fotoğraf
- **Medya:** ekran & ses kaydı
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
