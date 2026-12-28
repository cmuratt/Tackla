# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay

1. [ ] Fotoğrafta bulanıklaştır / gizle: yüz, plaka, kişisel bilgi (alan elle seçilir)
2. [ ] Kolaj: birden çok fotoğrafı tek karede birleştir
3. [ ] Fotoğraf ayarları: parlaklık, kontrast, doygunluk, siyah beyaz (düzenleyiciye eklenir)
4. [ ] Vesikalık fotoğraf: hazır ölçüler ve baskı için çoğaltma
5. [ ] Hedef boyuta küçült: "200 KB altına indir" (dönüştürücüye eklenir)
6. [ ] PDF sayfalarını düzenle: sırala, döndür, sil
7. [ ] PDF'e imza, sayfa numarası & filigran ekle
8. [ ] Ekran & ses kaydı
9. [ ] Birim çevirici
10. [ ] Şifre üretici
11. [ ] Vücut kitle indeksi
12. [ ] Tarih hesaplayıcı: iki tarih arası, kaç gün kaldı
13. [ ] Kronometre & geri sayım
14. [ ] Çekiliş: listeden rastgele isim, rastgele sayı
15. [ ] Çark çevirme: seçenekleri yaz, çarkı döndür

### Orta

16. [ ] HEIC'ten JPG: iPhone fotoğrafları (dönüştürücüye eklenir)
17. [ ] PDF sıkıştır (taranmış ve görsel ağırlıklı dosyalar)
18. [ ] Ses kırp & birleştir
19. [ ] Videodan ses (MP3)
20. [ ] Videodan GIF
21. [ ] Excel'den PDF
22. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

23. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
24. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
25. [ ] Video kırp & sıkıştır
26. [ ] Word'den PDF: `docx-preview` denenecek
27. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
28. [ ] PowerPoint'ten PDF
29. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
