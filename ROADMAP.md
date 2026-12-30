# Tackla: Yol Haritası

Tamamen tarayıcıda çalışan, GitHub Pages'te yayınlanan araç seti. Araç ekleme kuralları için `ARCHITECTURE.md`'ye bak.

Ölçüt: günlük hayatta sık işe yarayan araçlar. Fotoğraf, PDF, video ve ses ön planda. Geliştirici araçları (hash, regex, Base64...) ve KDV/yüzde gibi hesaplar eklenmez.

## Yapılacaklar (kolaydan zora)

Listedeki bütün araçlar bitti.

Word, Excel ve PowerPoint'ten PDF, tarayıcıda çalışan LibreOffice ile yapılır (ilk kullanımda ~60 MB iner).

## Bitenler

- **Metin:** kelime sayacı, Markdown düzenleyici, metin karşılaştırma, JSON biçimlendirici, tablo görüntüleyici
- **Günlük:** yaş hesaplayıcı, not ortalaması (ayrı GPA sitesine yönlendirir), QR kod üretici & tarayıcı, birim çevirici, şifre üretici, vücut kitle indeksi, tarih hesaplayıcı, kronometre & geri sayım, çekiliş, çark çevirme, CV hazırlayıcı
- **PDF:** birleştir & böl, görselden PDF, PDF'ten görsel, sayfaları düzenle (sırala, döndür, sil), imza, sayfa numarası & filigran, sıkıştır, Excel'den PDF, Word'den PDF, PDF'ten Word ve Excel, PowerPoint'ten PDF, düzenle ve karala, parola koy ve kaldır, belge tara, taranmış PDF'i aranabilir yap, kenar kırpma
- **Görsel:** dönüştür & sıkıştır, düzenleyici (kırp, boyutlandır, döndür, çevir), yazı & filigran ekleme, bulanıklaştır & gizle, kolaj, vesikalık fotoğraf, HEIC'ten JPG (dönüştürücüde), fotoğraftan yazı okuma (OCR), arka plan silme, fotoğraf büyütme / netleştirme, nesne / kişi silme
- **Medya:** ekran & ses kaydı, ses kırp & birleştir, videodan ses (MP3), videodan GIF, video düzenleyici (kırp, birleştir, döndür, hızlandır, sıkıştır), sesi yazıya çevirme, medya bilgisi
- **Altyapı:** GitHub Pages yayını, açık/koyu tema, Türkçe/İngilizce, favoriler ve son kullanılanlar, dosya araçlarında Ctrl+V, ana sayfaya bırakılan dosyaya araç önerme, sonuçla başka araçta devam etme, toplu dönüşüm, çok fotoğrafa aynı düzenleme, son ayarları hatırlama

## Yer gerekirse

- GitHub Pages sınırı 1 GB, yayınlanan site şu an yaklaşık 450 MB. İleride alan gerekirse ilk çıkarılacak araç **Sesi Yazıya Çevir**: modeli (`public/models/whisper-small`) tek başına yaklaşık 250 MB.

## Bilerek dışarıda bırakılanlar

- Döviz, altın, kredi: güncel veri için dış servis gerekiyor.
- Sosyal medyadan video indirme: sunucu gerekiyor, telif sorunu var.
- Metin ve görsel üreten yapay zekâ: çok büyük model veya sunucu gerekiyor.
