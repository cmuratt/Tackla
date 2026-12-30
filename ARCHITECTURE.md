# Tackla — Architecture Guide

> **Hedef Kitle:** Bu dosya, projeye yeni modül ekleyecek AI ajanları (Gemini Flash, Claude vb.) ve
> insan geliştiriciler için zorunlu referans belgesidir. Kurallara uymayan pull request'ler reddedilir.

---

## Genel Mimari

```
Browser (Client-Only)
│
├── React 19 + TypeScript
├── Vite (build & dev server)
├── Tailwind CSS v4 (styling)
├── React Router DOM v6 (routing)
└── Lucide React (icons)
```

Tüm uygulama **istemci tarafında (client-side)** çalışır. Sunucu, veritabanı, kimlik doğrulama servisi
veya herhangi bir backend API **yoktur ve olmamalıdır.**

---

## Klasör Yapısı

```
src/
├── assets/                   # Statik medya dosyaları
├── components/
│   ├── common/               # Paylaşılan UI atomları: Button, Card, Input, Modal, Badge, Loaders
│   └── layout/               # Header, Footer, ToolLayout
├── config/
│   └── tools.ts              # ★ MERKEZI ARAÇ KAYDI — her yeni araç buraya eklenmeli
├── modules/                  # İzole araç modülleri
│   ├── text/[araç-id]/
│   ├── daily/[araç-id]/
│   ├── pdf/[araç-id]/
│   ├── image/[araç-id]/
│   └── media/[araç-id]/
├── pages/
│   ├── Dashboard.tsx         # Ana sayfa (arama, filtre, dosya bırakma, kısayollar)
│   └── NotFound.tsx          # 404 sayfası
├── types/
│   └── tool.ts               # Tool, ToolCategory, CategoryMeta tipleri
├── App.tsx                   # Router + lazy imports
├── main.tsx                  # React entry point
└── index.css                 # Tailwind + design tokens
```

---

## Kural 1 — İzolasyon (Module Isolation)

> ⚠️ **ZORUNLU:** Yeni bir modül yazılırken tüm kodlar yalnızca aşağıdaki klasöre konmalıdır:

```
src/modules/[kategori]/[araç-id]/
```

**Örnek:**
```
src/modules/text/case-converter/
├── CaseConverter.tsx   # Ana bileşen (default export)
├── utils.ts            # Yardımcı fonksiyonlar (opsiyonel)
└── types.ts            # Modüle özel tipler (opsiyonel)
```

### Kurallar:
- Modül klasörü dışına **hiçbir dosya yazılmamalıdır** (components/, pages/ vb. dahil).
- Modüller birbirini **import etmemelidir** (cross-module dependency yasaktır).
- Global state yönetim kütüphanesi kullanılmamalıdır; state her modülde local tutulmalıdır.

---

## Kural 2 — Araç Kaydı (Tool Registration)

Her yeni araç için `src/config/tools.ts` dosyasındaki `tools` array'ine bir giriş eklenmesi **zorunludur**.

```ts
// src/config/tools.ts
{
  id: 'case-converter',            // kebab-case, benzersiz
  title: 'Büyük/Küçük Harf Dönüştürücü',
  description: 'Metni istediğiniz harf biçimine dönüştürün.',
  category: 'text',                // 'text' | 'daily' | 'pdf' | 'image' | 'media'
  path: '/tools/case-converter',   // id ile tutarlı olmalı
  icon: 'Type',                    // Lucide ikon adı (PascalCase)
  tags: ['harf', 'büyük', 'küçük', 'dönüştür'],
}
```

**Kural:** `id`, `path` ve modül klasör adı birbiriyle tutarlı ve aynı kebab-case değeri olmalıdır.

---

## Kural 3 — Lazy Route Ekleme (App.tsx)

`tools.ts`'e eklediğiniz her araç için `src/App.tsx`'te de lazy import ve `<Route>` eklenmelidir:

```tsx
// 1. Lazy import ekle (dosyanın üstünde, diğer lazy import'ların yanına):
const CaseConverter = lazy(() => import('./modules/text/case-converter/CaseConverter'));

// 2. <Routes> bloğu içine Route ekle:
<Route path="/tools/case-converter" element={<CaseConverter />} />
```

---

## Kural 4 — ToolLayout Kullanımı (UI Tutarlılığı)

Her araç sayfası **mutlaka** `ToolLayout` bileşeniyle sarılmalıdır:

```tsx
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';

const tool = getToolById('case-converter')!;

export default function CaseConverter() {
  return (
    <ToolLayout tool={tool}>
      {/* Araç içeriği buraya */}
    </ToolLayout>
  );
}
```

`ToolLayout` geri bağlantısını, araç adını ve açıklamasını otomatik olarak sağlar.

---

## Kural 5 — Tarayıcı Güvenliği (Privacy-First)

> 🔒 **MUTLAK KURAL: Hiçbir koşulda uzak bir backend API'ye dosya veya kullanıcı verisi gönderilmeyecektir.**

Tüm dosya işlemleri aşağıdaki tarayıcı API'leri içinde kalmalıdır:

| İşlem | İzin Verilen API |
|-------|-----------------|
| Metin analizi | Vanilla JS string ops |
| Dosya okuma | `FileReader API` |
| Görsel işleme | `Canvas API` |
| Video/ses meta | `HTMLMediaElement` |
| Ağır hesaplama | `Web Workers` |
| Native codec | `WebAssembly (WASM)` |
| Dosya kaydetme | `URL.createObjectURL` + `<a download>` |

**Yasak:**
- `fetch()` / `XMLHttpRequest` ile kullanıcı verisini dış sunucuya göndermek
- `FormData` ile dosya upload etmek
- Üçüncü parti analitik/izleme servisleri (Google Analytics, Mixpanel vb.)

---

### Office motoru (`src/office/`, `public/office/`)

Word, Excel ve PowerPoint'ten PDF araçları tarayıcıda çalışan LibreOffice'i (WebAssembly) ortak kullanır; modüller arası import yasağının dışında, `components/common` gibi paylaşılan koddur.

- Motor paylaşımlı bellek ister. GitHub Pages özel başlık gönderemediği için `public/isolate.js` (service worker) bütün siteye COOP/COEP başlıklarını ekler. Bu yüzden başka siteden CORS'suz görsel, betik veya iframe **yüklenmez**; zaten eklenmemelidir.
- Service worker yalnızca Office aracı açılınca kurulur ve sayfayı bir kez yeniler. Ctrl+F5 onu atlar; `isolation.ts` o zaman sayfayı yeniden yeniler. Desteklemeyen tarayıcıda modülün `utils.ts`'indeki sade dönüştürücü çalışır.
- `soffice.js`'teki iş parçacığı havuzu ve başlangıç belleği elle değiştirildi (`public/office/README.md`). Dosyalar güncellenirse aynı değişiklikler tekrar yapılmalı ve `engine.ts`'teki `VERSION` artırılmalıdır.
- PowerPoint dosyası motora verilmeden önce `slides.ts` onu düzeltir: LibreOffice'in kullanmadığı tablo boyu, yazı sığdırma oranı, eğri ok yolu, tablo başlığı ve resmi olmayan formüller dosyaya işlenir. Yeni bir kayma görülürse düzeltmenin yeri burasıdır.

## Kural 6 — Stil (Styling)

- Tüm stiller **Tailwind CSS** utility sınıfları ile yazılmalıdır.
- Özel CSS yalnızca `src/index.css` içindeki `@layer components` / `@layer utilities` bloklarına eklenebilir.
- Inline `style` prop kullanımı yalnızca CSS custom property (`var(--*)`) referansları için kabul edilir.
- Harici CSS kütüphaneleri (Bootstrap, MUI, Styled Components vb.) **yasaktır**.

### Tasarım dili

Site bir **çakı** gibi tasarlandı. Ana sayfadaki çakının parçaları (`Implement.tsx`) kategorilerdir, sapı başlık ve aramadır; araç sayfalarında `ToolLayout` aynı sapı ve kategorinin parçasını gösterir.

- Karakter yalnızca çakıda toplanır. Araçların içi sakin kalır: kutular `surface`, ek süs, gradyan veya blur yok.
- Emaye kırmızısı sayfanın ana işi içindir (`btn-accent` veya `bg-enamel raised text-white`). Seçili sekme/seçenek `bg-ink text-paper`. Silme/temizleme butonları nötrdür, `hover:text-bad` alır.
- Başlıklarda `display` sınıfı (geniş Archivo), sayfa genişliği için `page` sınıfı kullanılır. Yazı tipi pakete dahildir, dışarıdan yüklenmez.
- Hareket yalnızca çakının açılışında ve kategori seçiminde vardır.
- Yeni kategori eklenirse `Implement.tsx`'e bir parça, `Dashboard.tsx`'teki `ANGLES`'a bir açı, `COLUMNS`'a bir yer eklenmelidir.

Renkler `src/index.css` içinde `light-dark()` ile tanımlıdır; varsayılan sistem tercihidir, ayarlar menüsünden seçilen tema `data-theme` ile zorlanır (`src/config/preferences.ts`). Tailwind'in hazır paletleri (`violet-500`, `zinc-300`...) yerine şu adlar kullanılır:

| Sınıf eki | Kullanım |
|---|---|
| `paper`, `panel`, `sunken` | Sayfa zemini, kutu, gömülü alan / hover |
| `enamel`, `brand` | Birincil buton zemini, kırmızı ikon/metin |
| `line`, `line-strong` | Kenarlık, vurgulu kenarlık |
| `ink`, `muted`, `faint` | Ana metin, ikincil metin, yer tutucu |
| `good`, `bad`, `warn` (+ `-soft`) | Başarı, hata/silme, uyarı |


### Dil (Türkçe / İngilizce)

Kullanıcının gördüğü her metin `t()` ile yazılır (`src/i18n`). Anahtar Türkçe metnin kendisidir, İngilizcesi `src/i18n/en.ts`'e eklenir; eksik çeviri derleme hatası verir.

```tsx
<button>{t('PDF Seç')}</button>
<span>{t('{0} sayfa', count)}</span> // en.ts: ['{0} page', '{0} pages']
```

- Değişken metne eklenmez, `{0}`, `{1}` ile geçilir.
- `t()` modül seviyesinde çağrılmaz, yoksa dil değişince eski dilde kalır. Sabit listelerde metin `MessageKey` tipinde tutulup render sırasında `t(item.label)` yazılır.
- `tools.ts`'teki `title` ve `description` da anahtardır.
- Sayı ve tarihlerde `toLocaleString(locale())` kullanılır.

---

## Kural 7 — TypeScript Standartları

- `any` tipi **yasaktır**. Mümkün olan her yerde spesifik tip kullanılmalıdır.
- Her yeni tip `src/types/tool.ts`'e veya modüle özel `types.ts` dosyasına eklenmelidir.
- Props interface'leri `Props` suffix'i ile adlandırılmalıdır: `WordCounterProps`.
- Non-null assertion (`!`) yalnızca `getToolById()` çağrılarında kabul edilir (registry'den garantili gelir).

---

## Yeni Araç Ekleme: Adım Adım Checklist

```
[ ] 1. src/modules/[kategori]/[araç-id]/ klasörünü oluştur
[ ] 2. Ana bileşeni yaz: [AraçAdı].tsx (default export)
[ ] 3. ToolLayout ile sar, getToolById() kullan
[ ] 4. src/config/tools.ts'e Tool kaydı ekle
[ ] 5. src/App.tsx'e lazy import ekle
[ ] 6. src/App.tsx'e <Route> ekle
[ ] 7. npm run dev ile çalışır durumda olduğunu doğrula
[ ] 8. TypeScript hatası olmadığını doğrula (npm run build)
```

---

### Dosya alan ve üreten araçlar

- Dosya `FileDrop` ile alınır; kendi girdisi olan araç `useIncomingFiles` çağırır. Ctrl+V ve başka sayfadan gelen dosya böyle çalışır.
- Üretilen dosya `config/result.ts` ile duyurulur (`downloadBlob` içinde `announceResult` veya bağlantı için `useAnnouncedResult`). `ToolLayout` altta "Bu dosyayla devam edin" çubuğunu gösterir.
- Her dosyaya aynı işi yapan araçlar birden çok dosyayı sırayla işler: `useBatch` (sıra, durdurma, hata) ve `BatchList` (liste, ZIP). Tek dosyada aracın kendi ekranı kalır. Böyle bir araç `config/fileKinds.ts`'teki `MULTIPLE` listesine de yazılır.
- Araç `config/fileKinds.ts`'teki önerilere, ikonu `config/toolIcons.ts`'e eklenir.

## Katkıda Bulunanlar & Değişiklik Günlüğü

| Tarih | Değişiklik | Yazar |
|-------|-----------|-------|
| 2026-10-19 | Sprint 0: Temel iskelet, routing, 5 araç | Antigravity AI |
| 2026-10-19 | Sprint 1.1: Markdown Düzenleyici & Canlı Önizleyici | Antigravity AI |
| 2026-10-19 | Sprint 1.2: Metin Farkı Bulucu (Diff Checker) | Antigravity AI |
| 2026-10-19 | Sprint 1.3: JSON Biçimlendirici & Doğrulayıcı | Antigravity AI |
| 2026-10-19 | Sprint 1.4: Tablosal Veri Görüntüleyici (CSV/Excel/JSON) | Antigravity AI |
| 2026-10-19 | Sprint 2.1: QR Kod Üretici & Tarayıcı (QrTool) | Antigravity AI |
| 2026-10-19 | Sprint 3.1: PDF Birleştirici & Bölücü (PdfMergeSplit) | Antigravity AI |
| 2026-10-19 | Sprint 3.2: Görselden PDF Oluşturucu (ImageToPdf) | Antigravity AI |
| 2026-10-19 | Sprint 3.3: PDF'ten Görsel Ayıklayıcı (PdfToImage) | Antigravity AI |
| 2026-10-19 | Sprint 4.1: Görsel Format Dönüştürücü & Sıkıştırıcı (ImageConverter) | Antigravity AI |
| 2026-10-19 | Sprint 4.2: Görsel Kırpma, Yeniden Boyutlandırma & Döndürme (ImageEditor) | Antigravity AI |
| 2026-12-29 | Açık/koyu tema ve Türkçe/İngilizce dil seçenekleri, ayarlar menüsü | Claude Code |
| 2026-12-29 | Not Ortalaması (GpaCalculator): ayrı GPA Calculator sitesine yönlendirir | Claude Code |
| 2026-12-29 | Fotoğrafa Yazı Ekle (ImageText); ortak FileDrop, Notice, Segmented, Slider bileşenleri | Claude Code |
| 2026-12-29 | Bulanıklaştır ve Gizle (ImageBlur) | Claude Code |
| 2026-12-29 | Kolaj (ImageCollage) | Claude Code |
| 2026-12-29 | Görsel düzenleyici: ışık ve renk ayarları; kırpma ve önizleme düzeltmesi | Claude Code |
| 2026-12-29 | Görsel dönüştürücü: en fazla dosya boyutu | Claude Code |
| 2026-12-29 | Vesikalık fotoğraf (PassportPhoto) | Claude Code |
| 2026-12-29 | PDF sayfalarını düzenle (PdfPages) | Claude Code |
| 2026-12-29 | PDF imza, sayfa numarası ve filigran (PdfStamp) | Claude Code |
| 2026-12-29 | Ekran ve ses kaydı (Recorder) | Claude Code |
| 2026-12-29 | Birim çevirici (UnitConverter) | Claude Code |
| 2026-12-29 | Şifre üretici (PasswordGenerator) | Claude Code |
| 2026-12-29 | Vücut kitle indeksi (BmiCalculator) | Claude Code |
| 2026-12-29 | Tarih hesaplayıcı (DateCalculator) | Claude Code |
| 2026-12-29 | Kronometre ve geri sayım (Stopwatch) | Claude Code |
| 2026-12-29 | Çekiliş (Raffle) | Claude Code |
| 2026-12-29 | Çark çevirme (SpinWheel) | Claude Code |
| 2026-12-29 | Görsel dönüştürücü: HEIC (iPhone) desteği, heic-to | Claude Code |
| 2026-12-29 | PDF sıkıştır (PdfCompress) | Claude Code |
| 2026-12-29 | Ses kırp ve birleştir (AudioEditor), mediabunny | Claude Code |
| 2026-12-29 | Videodan ses (VideoToAudio) | Claude Code |
| 2026-12-29 | Videodan GIF (VideoToGif), gifenc | Claude Code |
| 2026-12-29 | Video kırp ve sıkıştır (VideoEditor) | Claude Code |
| 2026-12-29 | Excel'den PDF (ExcelToPdf), gömülü Arimo yazı tipi | Claude Code |
| 2026-12-29 | Fotoğraftan yazı (ImageOcr), tesseract.js; dil dosyaları public/ocr | Claude Code |
| 2026-12-29 | Arka plan silme (BackgroundRemover), MODNet + onnxruntime-web; modeller public/models | Claude Code |
| 2026-12-29 | Fotoğraf büyütme (ImageUpscaler), Real-ESRGAN; WebGPU, yoksa WASM | Claude Code |
| 2026-12-29 | Word'den PDF (WordToPdf), docx-preview ile dizgi, pdf-lib ile seçilebilir yazı | Claude Code |
| 2026-12-29 | PDF'ten Word ve Excel (PdfToOffice), pdf.js metin konumları + docx / xlsx | Claude Code |
| 2026-12-29 | PowerPoint'ten PDF (PowerPointToPdf), pptx-glimpse ile SVG, slayt başına bir görsel sayfa | Claude Code |
| 2026-12-29 | Nesne silme (ObjectRemover), MI-GAN + onnxruntime-web | Claude Code |
| 2026-12-29 | Medya bilgisi (media-info) tamamlandı, mediabunny | Claude Code |
| 2026-12-29 | Medya bilgisi Dosya Bilgisi oldu: görsel, PDF, Office, kod, arşiv, yazı tipi ve program okuyucuları (exifreader) | Claude Code |
| 2026-12-29 | Kayıt aracı: birden çok kayıt, kırpma, ses düzeyi, silme | Claude Code |
| 2026-12-29 | Kronometre: sayfaya yay ve tam ekran | Claude Code |
| 2026-12-29 | Arka plan silme: ISNet + MODNet, fırçayla düzeltme | Claude Code |
| 2026-12-29 | Fotoğraf büyütme: sürgülü önce/sonra önizlemesi | Claude Code |
| 2026-12-29 | Word, Excel, PowerPoint'ten PDF: LibreOffice WASM (src/office, public/office, public/isolate.js) | Claude Code |
| 2026-12-29 | PDF'ten Word/Excel: resim, renk, çizgili tablo, sütun ve slayt desteği | Claude Code |
| 2026-12-29 | PDF sıkıştırma: maske, paletli görsel, yinelenen ve kullanılmayan veri | Claude Code |
| 2026-12-29 | PowerPoint'ten PDF: tablo boyu, sığdırma oranı, eğri oklar, formüller ve yazı tipi eşleşmeleri | Claude Code |
| 2026-12-29 | Videodan GIF: bütün karelere ortak palet, renk geçişlerinde karıştırma, sabit yerlerin yeniden çizilmemesi (palette.ts) | Claude Code |
| 2026-12-29 | Ana sayfa: sabit iki sütun (Dashboard.tsx > COLUMNS), sayfa geçişinde en üste dönme (ScrollToTop.tsx) | Claude Code |
| 2026-12-29 | Favoriler ve son kullanılanlar (config/shortcuts.ts), Ctrl+V (useIncomingFiles.ts), ikon eşlemesi toolIcons.ts'e taşındı | Claude Code |
| 2026-12-29 | Ana sayfaya dosya bırakma (HomeDrop.tsx), sonuçla devam etme (ContinueBar.tsx, config/result.ts), dosya türü önerileri (config/fileKinds.ts) | Claude Code |
| 2026-12-29 | PDF Düzenle aracı (PdfEdit): karalanan sayfalar resme çevrilip belge baştan kurulur, bilgi dosyada kalmaz | Claude Code |
| 2026-12-29 | PDF Parolası aracı (PdfPassword): AES-256, qpdf WASM | Claude Code |
| 2026-12-29 | Belge Tara aracı (DocScan): kenar bulma, düzleştirme ve gölge temizleme kütüphanesiz | Claude Code |
| 2026-12-29 | Taranmış PDF'i Aranabilir Yap aracı (PdfOcr): tesseract kelimeleri görünmez yazı katmanı olarak eklenir | Claude Code |
| 2026-12-29 | CV Hazırla aracı (CvBuilder): önizleme ve PDF aynı çizim listesini kullanır, taslak localStorage'da | Claude Code |
| 2026-12-29 | Uygulama olarak yükleme: public/manifest.webmanifest ve public/icons/ | Claude Code |
| 2026-12-29 | Üzerinde çalışılan görsel ve sayfalar ZoomPane ile yakınlaşır (Ctrl + kaydırma, iki parmak, düğmeler) | Claude Code |
| 2026-12-29 | manifest.webmanifest'te theme_color bilerek yok: Android, alttaki gezinme çubuğunu ona boyar ve koyu temada açık renk kalır; üst çubuğu index.html'deki theme-color belirler | Claude Code |
| 2026-12-29 | Ana sayfada dosya yalnızca işaretli alana bırakılır, tam ekran örtü kaldırıldı (HomeDrop.tsx) | Claude Code |
| 2026-12-29 | Toplu dönüşüm (useBatch.ts, BatchList.tsx): Word, Excel, PowerPoint'ten PDF, PDF sıkıştır, PDF'ten Word/Excel, PDF parolası, videodan ses | Claude Code |
| 2026-12-30 | PDF'ten Word baştan yazıldı: yan yana sütunlar (`layout.ts`), kaynaktaki dikey konum, harf aralığı (`fonts.ts`), ikon, link, çizgi ve renkli zemin. Excel'de para birimli tutarlar sayı olur | Claude Code |
| 2026-12-30 | Bütün araçlar gerçek dosyalarla denendi: iPhone fotoğrafı (config/heic.ts) görsel araçlarında açılır, metin dosyası kodlaması config/readText.ts ile bulunur | Claude Code |
| 2026-12-30 | PDF açma ve form alanları tek yerde (config/pdf.ts): korumalı dosya reddedilir, `ignoreEncryption` ile açılırsa sayfalar boş çıkar | Claude Code |
| 2026-12-30 | Excel'den PDF: motor yalnızca İngilizce sayı biçimi bilir, Türkçe görünüm hücre biçimine yazılır (ExcelToPdf/layout.ts) | Claude Code |
| 2026-12-30 | Ana sayfa araması (config/search.ts): Türkçe karaktersiz yazım, ekler, puana göre sıralama, Enter ile açma | Claude Code |
| 2026-12-31 | "Yeni" etiketi kaldırıldı, `Tool` tipinde `isNew` yok | Claude Code |
| 2026-12-31 | Çok fotoğrafa aynı düzenleme: ImageText ve ImageEditor (`batch.ts` > `planFor`, düzenlemeyi başka boyuttaki fotoğrafa uyarlar), PhotoPager.tsx | Claude Code |
| 2026-12-31 | Araç ayarları `useRemembered` ile tarayıcıda saklanır (config/remembered.ts); dosya adı, yazılan metin ve parola için kullanılmaz | Claude Code |
| 2026-12-31 | PDF Kırp aracı (PdfCrop): kâğıt ve kırpma kutusu birlikte küçülür, içerik dosyada kalır | Claude Code |
| 2026-12-31 | Video Düzenleyici: tek klip ve 1× hızda mediabunny Conversion (utils.ts), birleştirme ve hızda compose.ts; ses perdesi stretch.ts (WSOLA) ile korunur | Claude Code |
| 2026-12-31 | Sesi Yazıya Çevir aracı (AudioToText): Whisper small, @huggingface/transformers; model public/models/whisper-small, 100 MB sınırı için iki parça. Sayfa çok çekirdek için yalıtılır. 4 bitlik kodlayıcı denendi, Türkçede hata iki katına çıktı | Claude Code |

---

*Bu belge projenin yaşayan belgesidir. Her sprint sonrası güncellenmelidir.*
