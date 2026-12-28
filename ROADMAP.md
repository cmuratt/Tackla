# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Fotoğraf ayarları: parlaklık, kontrast, doygunluk, siyah beyaz (düzenleyiciye eklenir)
2. [ ] Vesikalık fotoğraf: hazır ölçüler ve baskı için çoğaltma
3. [ ] Hedef boyuta küçült: "200 KB altına indir" (dönüştürücüye eklenir)
4. [ ] PDF sayfalarını düzenle: sırala, döndür, sil
5. [ ] PDF'e imza, sayfa numarası & filigran ekle
6. [ ] Ekran & ses kaydı
7. [ ] Birim çevirici
8. [ ] Şifre üretici
9. [ ] Vücut kitle indeksi
10. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
11. [ ] Kronometre & geri sayım
12. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
13. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

14. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
15. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
16. [ ] Ses kırp & birleştir
17. [ ] Videodan ses (MP3)
18. [ ] Videodan GIF
19. [ ] Excel'den PDF
20. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

21. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
22. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
23. [ ] Video kırp & sıkıştır
24. [ ] Word'den PDF: `docx-preview` denenecek
25. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
26. [ ] PowerPoint'ten PDF
27. [ ] Fotoğraftan nesne / kişi silme: en son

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
