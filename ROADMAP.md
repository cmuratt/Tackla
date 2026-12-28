# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

### Kolay


### Orta

1. [ ] Ses kırp & birleştir
2. [ ] Videodan ses (MP3)
3. [ ] Videodan GIF
4. [ ] Excel'den PDF
5. [ ] Fotoğraftan yazı okuma (OCR)

### Zor (önce küçük deneme, sonuç temizse araç olur)

6. [ ] Fotoğraf büyütme / netleştirme: ESRGAN modeli ~1-3 MB, tarayıcıda çalışır
7. [ ] Arka plan silme: model boyutu ve lisansı kontrol edilecek
8. [ ] Video kırp & sıkıştır
9. [ ] Word'den PDF: `docx-preview` denenecek
10. [ ] PDF'ten Excel ve Word: sayfa düzeni birebir korunmaz
11. [ ] PowerPoint'ten PDF
12. [ ] Fotoğraftan nesne / kişi silme: en son

Office dönüşümlerinde hafif yol yetmezse seçenek: tarayıcıda çalışan LibreOffice (WebAssembly), ama paketi çok büyük (npm'deki bir sürüm açılmış ~250 MB).

Medya bilgisi: ana sayfada kayıtlı ama sayfası "Yapım Aşamasında", düşük öncelik.

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı, birim çevirici, şifre üretici, vücut kitle indeksi, tarih hesaplayıcı, kronometre & geri sayım, çekiliş, çark çevirme
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel, sayfaları düzenle (sırala, döndür, sil), imza, sayfa numarası & filigran, sıkıştır
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle, kolaj, vesikalık fotoğraf, HEIC'ten JPG (dönüştürücüde)
- **Medya:** ekran & ses kaydı
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
