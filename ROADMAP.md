# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Vesikalık fotoğraf: hazır ölçüler ve baskı için çoğaltma
2. [ ] PDF sayfalarını düzenle: sırala, döndür, sil
3. [ ] PDF'e imza, sayfa numarası & filigran ekle
4. [ ] Ekran & ses kaydı
5. [ ] Birim çevirici
6. [ ] Şifre üretici
7. [ ] Vücut kitle indeksi
8. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
9. [ ] Kronometre & geri sayım
10. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
11. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

12. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
13. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
14. [ ] Ses kırp & birleştir
15. [ ] Videodan ses (MP3)
16. [ ] Videodan GIF
17. [ ] Excel'den PDF
18. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

19. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
20. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
21. [ ] Video kırp & sıkıştır
22. [ ] Word'den PDF: `docx-preview` denenecek
23. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
24. [ ] PowerPoint'ten PDF
25. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle, kolaj
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
