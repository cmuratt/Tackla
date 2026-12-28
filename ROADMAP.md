# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Fotoğrafa yazı & filigran ekle (caps yazısı dahil)
2. [ ] Fotoğrafta bulanıklaştır / gizle: yüz, plaka, kişisel bilgi (alan elle seçilir)
3. [ ] Kolaj: birden çok fotoğrafı tek karede birleştir
4. [ ] Fotoğraf ayarları: parlaklık, kontrast, doygunluk, siyah beyaz (düzenleyiciye eklenir)
5. [ ] Vesikalık fotoğraf: hazır ölçüler ve baskı için çoğaltma
6. [ ] Hedef boyuta küçült: "200 KB altına indir" (dönüştürücüye eklenir)
7. [ ] PDF sayfalarını düzenle: sırala, döndür, sil
8. [ ] PDF'e imza, sayfa numarası & filigran ekle
9. [ ] Ekran & ses kaydı
10. [ ] Birim çevirici
11. [ ] Şifre üretici
12. [ ] Vücut kitle indeksi
13. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
14. [ ] Kronometre & geri sayım
15. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
16. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

17. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
18. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
19. [ ] Ses kırp & birleştir
20. [ ] Videodan ses (MP3)
21. [ ] Videodan GIF
22. [ ] Excel'den PDF
23. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

24. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
25. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
26. [ ] Video kırp & sıkıştır
27. [ ] Word'den PDF: `docx-preview` denenecek
28. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
29. [ ] PowerPoint'ten PDF
30. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir)
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
