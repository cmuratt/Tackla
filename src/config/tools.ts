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
    title: 'Kelime & Karakter Sayacı',
    description:
      'Metninizin kelime, karakter, cümle ve paragraf sayısını anında hesaplayın. Okuma süresi tahmini dahil.',
    category: 'text',
    path: '/tools/word-counter',
    icon: 'FileText',
    tags: ['kelime', 'karakter', 'sayaç', 'metin', 'analiz'],
    isNew: false,
  },
  {
    id: 'markdown-editor',
    title: 'Markdown Düzenleyici & Önizleyici',
    description:
      'Markdown metinlerinizi zengin araç çubuğu ve canlı HTML önizleme ile düzenleyin, tek tıkla kopyalayın veya indirin.',
    category: 'text',
    path: '/tools/markdown-editor',
    icon: 'Code2',
    tags: ['markdown', 'editor', 'önizleme', 'html', 'metin', 'dönüştürücü'],
    isNew: false,
  },
  {
    id: 'diff-checker',
    title: 'Metin Farkı Bulucu (Diff Checker)',
    description:
      'İki metin veya kod arasındaki farkları yan yana veya birleşik görünümde, satır ve kelime bazında anında karşılaştırın.',
    category: 'text',
    path: '/tools/diff-checker',
    icon: 'GitCompare',
    tags: ['diff', 'fark', 'karşılaştır', 'compare', 'metin', 'kod'],
    isNew: false,
  },
  {
    id: 'json-formatter',
    title: 'JSON Biçimlendirici & Doğrulayıcı',
    description:
      'JSON verilerinizi anında güzelleştirin, sıkıştırın, sözdizimi hatalarını doğrulayın ve interaktif ağaç görünümünde inceleyin.',
    category: 'text',
    path: '/tools/json-formatter',
    icon: 'Braces',
    tags: ['json', 'format', 'beautify', 'minify', 'validator', 'doğrula', 'ağaç'],
    isNew: false,
  },
  {
    id: 'table-viewer',
    title: 'Tablosal Veri Görüntüleyici (CSV / Excel / JSON)',
    description:
      'CSV, Excel ve JSON dosyalarınızı yükleyin; anlık arama, sütun sıralama, sayfalama ve dışa aktarma ile inceleyin.',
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
    description:
      'Doğum tarihinizi girerek yaşınızı yıl, ay, gün ve saat bazında öğrenin.',
    category: 'daily',
    path: '/tools/age-calculator',
    icon: 'CalendarDays',
    tags: ['yaş', 'tarih', 'hesap', 'doğum'],
  },
  {
    id: 'qr-tool',
    title: 'QR Kod Üretici & Tarayıcı',
    description:
      'Metin, URL, Wi-Fi ve iletişim bilgileri için anında QR kod üretin veya kamera ve görsel ile QR kod tarayın.',
    category: 'daily',
    path: '/tools/qr-tool',
    icon: 'QrCode',
    tags: ['qr', 'karekod', 'üretici', 'tara', 'scanner', 'generator', 'wifi'],
    isNew: true,
  },

  // ──────────────────────────────────────────────
  // PDF TOOLS (placeholder — module coming soon)
  // ──────────────────────────────────────────────
  {
    id: 'pdf-merger',
    title: 'PDF Birleştirici & Bölücü',
    description:
      'Birden fazla PDF dosyasını tek belgede birleştirin veya sayfaları aralık belirterek ayıklayıp tek tek bölün.',
    category: 'pdf',
    path: '/tools/pdf-merger',
    icon: 'FileStack',
    tags: ['pdf', 'birleştir', 'merge', 'böl', 'split', 'sayfa', 'belge', 'zip'],
    isNew: false,
  },
  {
    id: 'image-to-pdf',
    title: 'Görselden PDF Oluşturucu',
    description:
      'Görsellerinizi (PNG, JPG, WebP) sayfa boyutu, yönlendirme ve kenar boşluklarını özelleştirerek anında PDF belgesine dönüştürün.',
    category: 'pdf',
    path: '/tools/image-to-pdf',
    icon: 'FileImage',
    tags: ['görsel', 'resim', 'pdf', 'image to pdf', 'dönüştür', 'jpg', 'png', 'webp', 'a4'],
    isNew: false,
  },
  {
    id: 'pdf-to-image',
    title: "PDF'ten Görsel Ayıklayıcı",
    description:
      'PDF belgelerinizin tüm sayfalarını veya seçtiğiniz sayfaları yüksek kalitede PNG veya JPEG formatında görsele dönüştürün ve ZIP olarak indirin.',
    category: 'pdf',
    path: '/tools/pdf-to-image',
    icon: 'Images',
    tags: ['pdf', 'görsel', 'resim', 'png', 'jpg', 'jpeg', 'ayıkla', 'dönüştür', 'extract', 'zip'],
    isNew: true,
  },

  // ──────────────────────────────────────────────
  // IMAGE TOOLS
  // ──────────────────────────────────────────────
  {
    id: 'image-converter',
    title: 'Görsel Format Dönüştürücü & Sıkıştırıcı',
    description:
      'Görsellerinizi (PNG, JPG, WebP, AVIF, BMP) tarayıcı içinde anında dönüştürün, boyutunu sıkıştırarak optimize edin ve tek tıkla veya ZIP olarak indirin.',
    category: 'image',
    path: '/tools/image-converter',
    icon: 'RefreshCw',
    tags: ['görsel', 'resim', 'dönüştürücü', 'sıkıştır', 'compress', 'webp', 'png', 'jpg', 'jpeg', 'avif', 'convert'],
    isNew: true,
  },
  {
    id: 'image-resizer',
    title: 'Görsel Kırpıcı & Düzenleyici',
    description:
      'Görsellerinizi dilediğiniz oranda kırpın (1:1, 16:9, 9:16), piksel veya yüzde bazında yeniden boyutlandırın, 90° döndürün ve çevirin.',
    category: 'image',
    path: '/tools/image-resizer',
    icon: 'Crop',
    tags: ['görsel', 'resim', 'kırp', 'crop', 'boyutlandır', 'resize', 'döndür', 'rotate', 'flip'],
    isNew: true,
  },

  // ──────────────────────────────────────────────
  // MEDIA TOOLS (placeholder — module coming soon)
  // ──────────────────────────────────────────────
  {
    id: 'media-info',
    title: 'Medya Bilgi Görüntüleyici',
    description:
      'Video veya ses dosyanızın codec, çözünürlük, bit hızı gibi teknik bilgilerini görüntüleyin.',
    category: 'media',
    path: '/tools/media-info',
    icon: 'Info',
    tags: ['video', 'ses', 'audio', 'codec', 'bilgi', 'metadata'],
  },
];

/** Helper: find a tool by its id */
export const getToolById = (id: string): Tool | undefined =>
  tools.find((t) => t.id === id);

/** Helper: get tools filtered by category */
export const getToolsByCategory = (category: Tool['category']): Tool[] =>
  tools.filter((t) => t.category === category);
