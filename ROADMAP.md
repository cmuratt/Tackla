# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Vesikalık fotoğraf: hazır ölçüler ve baskı için çoğaltma
2. [ ] Hedef boyuta küçült: "200 KB altına indir" (dönüştürücüye eklenir)
3. [ ] PDF sayfalarını düzenle: sırala, döndür, sil
4. [ ] PDF'e imza, sayfa numarası & filigran ekle
5. [ ] Ekran & ses kaydı
6. [ ] Birim çevirici
7. [ ] Şifre üretici
8. [ ] Vücut kitle indeksi
9. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
10. [ ] Kronometre & geri sayım
11. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
12. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

13. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
14. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
15. [ ] Ses kırp & birleştir
16. [ ] Videodan ses (MP3)
17. [ ] Videodan GIF
18. [ ] Excel'den PDF
19. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

20. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
21. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
22. [ ] Video kırp & sıkıştır
23. [ ] Word'den PDF: `docx-preview` denenecek
24. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
25. [ ] PowerPoint'ten PDF
26. [ ] Fotoğraftan nesne / kişi silme: en son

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
