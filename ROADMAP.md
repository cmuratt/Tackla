# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Kolaj: birden çok fotoğrafı tek karede birleştir
2. [ ] Fotoğraf ayarları: parlaklık, kontrast, doygunluk, siyah beyaz (düzenleyiciye eklenir)
3. [ ] Vesikalık fotoğraf: hazır ölçüler ve baskı için çoğaltma
4. [ ] Hedef boyuta küçült: "200 KB altına indir" (dönüştürücüye eklenir)
5. [ ] PDF sayfalarını düzenle: sırala, döndür, sil
6. [ ] PDF'e imza, sayfa numarası & filigran ekle
7. [ ] Ekran & ses kaydı
8. [ ] Birim çevirici
9. [ ] Şifre üretici
10. [ ] Vücut kitle indeksi
11. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
12. [ ] Kronometre & geri sayım
13. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
14. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

15. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
16. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
17. [ ] Ses kırp & birleştir
18. [ ] Videodan ses (MP3)
19. [ ] Videodan GIF
20. [ ] Excel'den PDF
21. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

22. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
23. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
24. [ ] Video kırp & sıkıştır
25. [ ] Word'den PDF: `docx-preview` denenecek
26. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
27. [ ] PowerPoint'ten PDF
28. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
