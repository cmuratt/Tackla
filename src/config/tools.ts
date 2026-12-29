/**
 * CENTRAL TOOL REGISTRY
 * =====================
 * This is the single source of truth for all tools in the application.
 *
 * ⚠️  AGENT RULE: When adding a new tool, you MUST:
 *   1. Create your module under src/modules/[category]/[tool-id]/
 *   2. Add an entry to the `tools` array below
 *   3. Keep the `path` consistent: "/tools/[tool-id]"
 *   4. Add a lazy import in src/App.tsx for the new route
 *
 * Never modify existing entries without a migration plan.
 */

import type { Tool } from '../types/tool';

export const tools: Tool[] = [
  // ──────────────────────────────────────────────
  // TEXT TOOLS
  // ──────────────────────────────────────────────
  {
    id: 'word-counter',
    title: 'Kelime Sayacı',
    description: 'Kelime, karakter, cümle sayısı ve okuma süresi.',
    category: 'text',
    path: '/tools/word-counter',
    icon: 'FileText',
    tags: ['kelime', 'karakter', 'paragraf', 'sayaç', 'metin', 'analiz'],
    isNew: false,
  },
  {
    id: 'markdown-editor',
    title: 'Markdown Düzenleyici',
    description: 'Yazarken önizleyin, .md veya .html olarak indirin.',
    category: 'text',
    path: '/tools/markdown-editor',
    icon: 'Code2',
    tags: ['markdown', 'editor', 'önizleme', 'html', 'metin', 'dönüştürücü'],
    isNew: false,
  },
  {
    id: 'diff-checker',
    title: 'Metin Karşılaştırma',
    description: 'İki metnin veya kodun farklarını satır satır görün.',
    category: 'text',
    path: '/tools/diff-checker',
    icon: 'GitCompare',
    tags: ['diff', 'fark', 'karşılaştır', 'compare', 'metin', 'kod'],
    isNew: false,
  },
  {
    id: 'json-formatter',
    title: 'JSON Biçimlendirici',
    description: 'JSON düzenleyin, sıkıştırın, hatasını bulun.',
    category: 'text',
    path: '/tools/json-formatter',
    icon: 'Braces',
    tags: ['json', 'format', 'beautify', 'minify', 'validator', 'doğrula', 'ağaç'],
    isNew: false,
  },
  {
    id: 'table-viewer',
    title: 'Tablo Görüntüleyici',
    description: 'CSV, Excel ve JSON açın, arayın, sıralayın.',
    category: 'text',
    path: '/tools/table-viewer',
    icon: 'Table',
    tags: ['tablo', 'csv', 'excel', 'xlsx', 'json', 'viewer', 'filtrele', 'sırala'],
    isNew: false,
  },

  // ──────────────────────────────────────────────
  // DAILY TOOLS
  // ──────────────────────────────────────────────
  {
    id: 'age-calculator',
    title: 'Yaş Hesaplayıcı',
    description: 'Doğum tarihinden yıl, ay ve gün olarak yaş.',
    category: 'daily',
    path: '/tools/age-calculator',
    icon: 'CalendarDays',
    tags: ['yaş', 'tarih', 'hesap', 'doğum'],
  },
  {
    id: 'gpa-calculator',
    title: 'Not Ortalaması',
    description: 'Üniversite için dönem ve genel not ortalaması.',
    category: 'daily',
    path: '/tools/gpa-calculator',
    icon: 'GraduationCap',
    tags: ['gpa', 'cgpa', 'agno', 'gano', 'not', 'ortalama', 'ders', 'kredi', 'üniversite'],
    isNew: true,
  },
  {
    id: 'qr-tool',
    title: 'QR Kod',
    description: 'Bağlantı, Wi-Fi veya metinden QR üretin ya da okutun.',
    category: 'daily',
    path: '/tools/qr-tool',
    icon: 'QrCode',
    tags: ['qr', 'karekod', 'üretici', 'tara', 'scanner', 'generator', 'wifi'],
    isNew: true,
  },
  {
    id: 'unit-converter',
    title: 'Birim Çevirici',
    description: 'Uzunluk, ağırlık, sıcaklık, hacim ve daha fazlası.',
    category: 'daily',
    path: '/tools/unit-converter',
    icon: 'Ruler',
    tags: ['birim', 'çevirici', 'cm', 'inç', 'kg', 'libre', 'derece', 'fahrenheit', 'dönüm', 'unit'],
    isNew: true,
  },
  {
    id: 'password-generator',
    title: 'Şifre Üretici',
    description: 'Güçlü ve rastgele şifreler oluşturun.',
    category: 'daily',
    path: '/tools/password-generator',
    icon: 'KeyRound',
    tags: ['şifre', 'parola', 'password', 'rastgele', 'güvenlik'],
    isNew: true,
  },
  {
    id: 'bmi-calculator',
    title: 'Vücut Kitle İndeksi',
    description: 'Boy ve kilonuza göre indeksinizi hesaplayın.',
    category: 'daily',
    path: '/tools/bmi-calculator',
    icon: 'Scale',
    tags: ['vki', 'bmi', 'kilo', 'boy', 'ideal kilo', 'sağlık'],
    isNew: true,
  },
  {
    id: 'date-calculator',
    title: 'Tarih Hesaplayıcı',
    description: 'İki tarih arasını bulun, kaç gün kaldığını görün.',
    category: 'daily',
    path: '/tools/date-calculator',
    icon: 'CalendarDays',
    tags: ['tarih', 'gün', 'kaç gün kaldı', 'sayaç', 'date', 'fark'],
    isNew: true,
  },
  {
    id: 'stopwatch',
    title: 'Kronometre ve Geri Sayım',
    description: 'Süre tutun veya süre dolunca sesle uyarılın.',
    category: 'daily',
    path: '/tools/stopwatch',
    icon: 'Timer',
    tags: ['kronometre', 'geri sayım', 'zamanlayıcı', 'timer', 'stopwatch', 'pomodoro', 'süre'],
    isNew: true,
  },
  {
    id: 'raffle',
    title: 'Çekiliş',
    description: 'Listeden rastgele isim veya aralıktan sayı seçin.',
    category: 'daily',
    path: '/tools/raffle',
    icon: 'Gift',
    tags: ['çekiliş', 'kura', 'rastgele', 'kazanan', 'instagram', 'raffle', 'random'],
    isNew: true,
  },
  {
    id: 'spin-wheel',
    title: 'Çark Çevir',
    description: 'Seçenekleri yazın, kararı çark versin.',
    category: 'daily',
    path: '/tools/spin-wheel',
    icon: 'LoaderPinwheel',
    tags: ['çark', 'çarkıfelek', 'karar', 'rastgele', 'wheel', 'spin', 'ne yesem'],
    isNew: true,
  },

  // ──────────────────────────────────────────────
  // PDF TOOLS (placeholder — module coming soon)
  // ──────────────────────────────────────────────
  {
    id: 'pdf-merger',
    title: 'PDF Birleştir ve Böl',
    description: 'Dosyaları tek PDF yapın veya sayfaları ayırın.',
    category: 'pdf',
    path: '/tools/pdf-merger',
    icon: 'FileStack',
    tags: ['pdf', 'birleştir', 'merge', 'böl', 'split', 'sayfa', 'belge', 'zip'],
    isNew: false,
  },
  {
    id: 'image-to-pdf',
    title: 'Görselden PDF',
    description: 'Fotoğrafları sıralayıp tek PDF dosyası yapın.',
    category: 'pdf',
    path: '/tools/image-to-pdf',
    icon: 'FileImage',
    tags: ['görsel', 'resim', 'pdf', 'image to pdf', 'dönüştür', 'jpg', 'png', 'webp', 'a4'],
    isNew: false,
  },
  {
    id: 'pdf-to-image',
    title: "PDF'ten Görsel",
    description: 'Sayfaları PNG veya JPEG olarak kaydedin.',
    category: 'pdf',
    path: '/tools/pdf-to-image',
    icon: 'Images',
    tags: ['pdf', 'görsel', 'resim', 'png', 'jpg', 'jpeg', 'ayıkla', 'dönüştür', 'extract', 'zip'],
    isNew: true,
  },
  {
    id: 'pdf-pages',
    title: 'PDF Sayfalarını Düzenle',
    description: 'Sayfaları sıralayın, döndürün, silin.',
    category: 'pdf',
    path: '/tools/pdf-pages',
    icon: 'Files',
    tags: ['pdf', 'sayfa', 'sırala', 'döndür', 'sil', 'rotate', 'organize'],
    isNew: true,
  },
  {
    id: 'pdf-stamp',
    title: 'PDF İmzala ve Numaralandır',
    description: 'İmza, sayfa numarası veya filigran ekleyin.',
    category: 'pdf',
    path: '/tools/pdf-stamp',
    icon: 'PenLine',
    tags: ['pdf', 'imza', 'imzala', 'sign', 'sayfa numarası', 'filigran', 'watermark'],
    isNew: true,
  },
  {
    id: 'pdf-compress',
    title: 'PDF Sıkıştır',
    description: 'PDF dosyasının boyutunu küçültün.',
    category: 'pdf',
    path: '/tools/pdf-compress',
    icon: 'Shrink',
    tags: ['pdf', 'sıkıştır', 'küçült', 'boyut', 'compress', 'mb'],
    isNew: true,
  },
  {
    id: 'excel-to-pdf',
    title: "Excel'den PDF",
    description: "Excel ve CSV tablolarını PDF'e çevirin.",
    category: 'pdf',
    path: '/tools/excel-to-pdf',
    icon: 'FileSpreadsheet',
    tags: ['excel', 'xlsx', 'csv', 'pdf', 'tablo', 'dönüştür'],
    isNew: true,
  },

  // ──────────────────────────────────────────────
  // IMAGE TOOLS
  // ──────────────────────────────────────────────
  {
    id: 'image-converter',
    title: 'Görsel Dönüştür ve Sıkıştır',
    description: 'HEIC, PNG, JPG ve WebP çevirin, boyutu küçültün.',
    category: 'image',
    path: '/tools/image-converter',
    icon: 'RefreshCw',
    tags: ['kb', 'boyut düşürme', 'heic', 'iphone', 'görsel', 'resim', 'dönüştürücü', 'sıkıştır', 'compress', 'webp', 'png', 'jpg', 'jpeg', 'avif', 'convert'],
    isNew: true,
  },
  {
    id: 'image-resizer',
    title: 'Görsel Düzenleyici',
    description: 'Kırpın, boyutlandırın, döndürün, renkleri ayarlayın.',
    category: 'image',
    path: '/tools/image-resizer',
    icon: 'Crop',
    tags: ['parlaklık', 'siyah beyaz', 'filtre', 'görsel', 'resim', 'kırp', 'crop', 'boyutlandır', 'resize', 'döndür', 'rotate', 'flip'],
    isNew: true,
  },
  {
    id: 'image-text',
    title: 'Fotoğrafa Yazı Ekle',
    description: 'Yazı, caps veya filigran ekleyip indirin.',
    category: 'image',
    path: '/tools/image-text',
    icon: 'Type',
    tags: ['yazı', 'filigran', 'watermark', 'caps', 'meme', 'metin', 'text', 'fotoğraf'],
    isNew: true,
  },
  {
    id: 'image-blur',
    title: 'Bulanıklaştır ve Gizle',
    description: 'Yüz, plaka ve kişisel bilgileri fotoğrafta kapatın.',
    category: 'image',
    path: '/tools/image-blur',
    icon: 'EyeOff',
    tags: ['bulanık', 'blur', 'sansür', 'mozaik', 'piksel', 'gizle', 'yüz', 'plaka', 'fotoğraf'],
    isNew: true,
  },
  {
    id: 'image-collage',
    title: 'Kolaj',
    description: 'Birden çok fotoğrafı tek karede birleştirin.',
    category: 'image',
    path: '/tools/image-collage',
    icon: 'LayoutGrid',
    tags: ['kolaj', 'collage', 'birleştir', 'fotoğraf', 'ızgara', 'instagram', 'story'],
    isNew: true,
  },
  {
    id: 'passport-photo',
    title: 'Vesikalık Fotoğraf',
    description: 'Fotoğrafı vesikalık ölçüye getirin, baskı sayfası hazırlayın.',
    category: 'image',
    path: '/tools/passport-photo',
    icon: 'IdCard',
    tags: ['vesikalık', 'biyometrik', 'pasaport', 'vize', 'passport', 'kimlik', 'baskı'],
    isNew: true,
  },
  {
    id: 'image-ocr',
    title: 'Fotoğraftan Yazı',
    description: 'Fotoğraftaki yazıyı kopyalanabilir metne çevirin.',
    category: 'image',
    path: '/tools/image-ocr',
    icon: 'ScanText',
    tags: ['ocr', 'yazı', 'metin', 'tarama', 'text', 'okuma', 'ekran görüntüsü'],
    isNew: true,
  },
  {
    id: 'background-remover',
    title: 'Arka Plan Sil',
    description: 'Fotoğrafın arka planını kaldırın veya rengini değiştirin.',
    category: 'image',
    path: '/tools/background-remover',
    icon: 'Eraser',
    tags: ['arka plan', 'arkaplan', 'sil', 'dekupe', 'saydam', 'png', 'background', 'remove'],
    isNew: true,
  },
  {
    id: 'image-upscaler',
    title: 'Fotoğraf Büyütme',
    description: 'Küçük fotoğrafları netleştirerek 2 veya 4 kat büyütün.',
    category: 'image',
    path: '/tools/image-upscaler',
    icon: 'Maximize2',
    tags: ['büyüt', 'netleştir', 'upscale', 'kalite', 'çözünürlük', 'enhance', 'hd'],
    isNew: true,
  },

  // ──────────────────────────────────────────────
  // MEDIA TOOLS (placeholder — module coming soon)
  // ──────────────────────────────────────────────
  {
    id: 'media-info',
    title: 'Medya Bilgisi',
    description: 'Video ve ses dosyalarının teknik bilgileri. Yakında.',
    category: 'media',
    path: '/tools/media-info',
    icon: 'Info',
    tags: ['video', 'ses', 'audio', 'codec', 'bilgi', 'metadata'],
  },
  {
    id: 'recorder',
    title: 'Ekran ve Ses Kaydı',
    description: 'Ekranınızı veya sesinizi kaydedip indirin.',
    category: 'media',
    path: '/tools/recorder',
    icon: 'Video',
    tags: ['ekran kaydı', 'ses kaydı', 'mikrofon', 'screen', 'recorder', 'video'],
    isNew: true,
  },
  {
    id: 'audio-editor',
    title: 'Ses Kırp ve Birleştir',
    description: 'Ses dosyalarını kesin, arka arkaya ekleyin.',
    category: 'media',
    path: '/tools/audio-editor',
    icon: 'Scissors',
    tags: ['ses', 'kırp', 'kes', 'birleştir', 'mp3', 'zil sesi', 'audio', 'müzik'],
    isNew: true,
  },
  {
    id: 'video-to-audio',
    title: 'Videodan Ses',
    description: 'Videonun sesini MP3 veya WAV olarak alın.',
    category: 'media',
    path: '/tools/video-to-audio',
    icon: 'Music',
    tags: ['mp3', 'video', 'ses', 'mp4', 'dönüştür', 'müzik', 'audio'],
    isNew: true,
  },
  {
    id: 'video-to-gif',
    title: 'Videodan GIF',
    description: 'Videonun bir bölümünü GIF yapın.',
    category: 'media',
    path: '/tools/video-to-gif',
    icon: 'Film',
    tags: ['gif', 'video', 'mp4', 'animasyon'],
    isNew: true,
  },
  {
    id: 'video-editor',
    title: 'Video Kırp ve Sıkıştır',
    description: 'Videoyu kısaltın, dosya boyutunu küçültün.',
    category: 'media',
    path: '/tools/video-editor',
    icon: 'Clapperboard',
    tags: ['video', 'kırp', 'kes', 'sıkıştır', 'küçült', 'whatsapp', 'mp4', '720p'],
    isNew: true,
  },
];

/** Helper: find a tool by its id */
export const getToolById = (id: string): Tool | undefined =>
  tools.find((t) => t.id === id);

/** Helper: get tools filtered by category */
export const getToolsByCategory = (category: Tool['category']): Tool[] =>
  tools.filter((t) => t.category === category);
