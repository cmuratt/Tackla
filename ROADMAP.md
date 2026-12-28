# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] PDF sayfalarını düzenle: sırala, döndür, sil
2. [ ] PDF'e imza, sayfa numarası & filigran ekle
3. [ ] Ekran & ses kaydı
4. [ ] Birim çevirici
5. [ ] Şifre üretici
6. [ ] Vücut kitle indeksi
7. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
8. [ ] Kronometre & geri sayım
9. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
10. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

11. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
12. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
13. [ ] Ses kırp & birleştir
14. [ ] Videodan ses (MP3)
15. [ ] Videodan GIF
16. [ ] Excel'den PDF
17. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

18. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
19. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
20. [ ] Video kırp & sıkıştır
21. [ ] Word'den PDF: `docx-preview` denenecek
22. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
23. [ ] PowerPoint'ten PDF
24. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle, kolaj, vesikalık fotoğraf
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
