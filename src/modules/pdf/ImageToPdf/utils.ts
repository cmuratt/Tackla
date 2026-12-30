import { announceResult } from '../../../config/result';
import { clip, endPath, PDFDocument, popGraphicsState, pushGraphicsState, rectangle, type PDFImage } from 'pdf-lib';
import type { ImageFileItem, PdfSettings, PageMargin } from './types';
import { t } from '../../../i18n';

// ─── Dimensions & Constants (in PDF points, 72 pt = 1 inch) ──────────────────
export const PAGE_SIZES = {
  a4: { width: 595.28, height: 841.89, label: 'A4 (210 × 297 mm)' },
  letter: { width: 612.0, height: 792.0, label: 'Letter (216 × 279 mm)' },
  fit: { width: 0, height: 0, label: 'Görsel Boyutuna Uydur' },
} as const;

// 1 mm ≈ 2.83465 pt
export const MARGINS_PT: Record<PageMargin, number> = {
  none: 0,
  small: 14.17, // ~5mm
  normal: 28.35, // ~10mm
};

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Loads an image from a File and returns natural width, height and object URL.
 */
export function loadImageInfo(
  file: File
): Promise<{ width: number; height: number; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      resolve({
        width: img.naturalWidth || 800,
        height: img.naturalHeight || 600,
        previewUrl,
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error(t('"{0}" görseli okunamadı.', file.name)));
    };

    img.src = previewUrl;
  });
}

/**
 * Telefon fotoğrafı yan kaydedilir, doğru yön EXIF'e yazılır; PDF bu bilgiyi okumaz.
 * Yönü düz olmayan fotoğraf PDF'e doğrudan konmaz, tuvalde çevrilir.
 */
function isUpright(jpeg: Uint8Array): boolean {
  const view = new DataView(jpeg.buffer, jpeg.byteOffset, jpeg.byteLength);
  for (let at = 2; at + 10 < view.byteLength && view.getUint8(at) === 0xff; at += 2 + view.getUint16(at + 2)) {
    if (view.getUint8(at + 1) !== 0xe1 || view.getUint32(at + 4) !== 0x45786966) continue;
    const tiff = at + 10;
    const isLittle = view.getUint16(tiff) === 0x4949;
    const directory = tiff + view.getUint32(tiff + 4, isLittle);
    if (directory + 2 > view.byteLength) return true;
    const count = view.getUint16(directory, isLittle);
    for (let index = 0; index < count; index++) {
      const entry = directory + 2 + index * 12;
      if (entry + 12 > view.byteLength) return true;
      if (view.getUint16(entry, isLittle) === 0x0112) return view.getUint16(entry + 8, isLittle) <= 1;
    }
  }
  return true;
}

/**
 * Embeds an image into a PDFDocument.
 * Uses native embedJpg/embedPng where possible, and seamlessly falls back
 * to an offscreen HTML Canvas for WebP or non-standard image formats.
 */
async function embedImageInPdf(
  pdfDoc: PDFDocument,
  item: ImageFileItem
): Promise<PDFImage> {
  const fileType = item.file.type.toLowerCase();

  // Try direct embedding for standard JPEGs and PNGs first
  if (fileType === 'image/jpeg' || fileType === 'image/jpg') {
    try {
      const bytes = new Uint8Array(await item.file.arrayBuffer());
      if (isUpright(bytes)) return await pdfDoc.embedJpg(bytes);
    } catch {
      // Fallback to canvas rasterizer
    }
  } else if (fileType === 'image/png') {
    try {
      const buffer = await item.file.arrayBuffer();
      return await pdfDoc.embedPng(new Uint8Array(buffer));
    } catch {
      // Fallback to canvas rasterizer
    }
  }

  // Universal HTML Canvas conversion (essential for WebP, transparent assets, etc.)
  return new Promise<PDFImage>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = async () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || item.width || 800;
        canvas.height = img.naturalHeight || item.height || 600;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error(t('Canvas render context alınamadı.'));

        // White background for transparent images
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);

        const blob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, 'image/jpeg', 0.94)
        );
        if (!blob) throw new Error(t('Görsel dönüştürme başarısız oldu.'));

        const convertedBuffer = await blob.arrayBuffer();
        const embedded = await pdfDoc.embedJpg(new Uint8Array(convertedBuffer));
        resolve(embedded);
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => reject(new Error(t('Görsel işlenemedi: {0}', item.name)));
    img.src = item.previewUrl;
  });
}

/**
 * Converts a list of image items into a compiled PDF Blob according to user settings.
 */
export async function generatePdfFromImages(
  items: ImageFileItem[],
  settings: PdfSettings,
  onProgress?: (percent: number, status: string) => void
): Promise<Blob> {
  if (items.length === 0) {
    throw new Error(t('Dönüştürülecek en az bir görsel gereklidir.'));
  }

  const pdfDoc = await PDFDocument.create();
  const marginPt = MARGINS_PT[settings.margin] ?? 0;
  const total = items.length;

  for (let i = 0; i < total; i++) {
    const item = items[i];
    const stepLabel = t('Sayfa {0}/{1} işleniyor: {2}', i + 1, total, item.name);
    const percent = Math.round(((i + 0.2) / total) * 85);
    onProgress?.(percent, stepLabel);

    // Embed the image
    const embeddedImage = await embedImageInPdf(pdfDoc, item);

    // Determine target page width and height
    let targetPageWidth: number;
    let targetPageHeight: number;
    let fitScale = 1;

    if (settings.pageSize === 'fit') {
      // Sayfa görselin oranını alır ama A4'ten uzun olmaz; pikselle aynı alınsaydı fotoğraf 1,5 metrelik sayfa olurdu
      fitScale = Math.min(1, PAGE_SIZES.a4.height / Math.max(item.width, item.height));
      targetPageWidth = item.width * fitScale + 2 * marginPt;
      targetPageHeight = item.height * fitScale + 2 * marginPt;
    } else {
      const base = PAGE_SIZES[settings.pageSize] ?? PAGE_SIZES.a4;
      const isLandscape =
        settings.orientation === 'landscape' ||
        (settings.orientation === 'auto' && item.width > item.height);

      if (isLandscape) {
        targetPageWidth = base.height;
        targetPageHeight = base.width;
      } else {
        targetPageWidth = base.width;
        targetPageHeight = base.height;
      }
    }

    // Available drawing area inside margins
    const availWidth = Math.max(1, targetPageWidth - 2 * marginPt);
    const availHeight = Math.max(1, targetPageHeight - 2 * marginPt);

    let drawWidth: number;
    let drawHeight: number;
    let drawX: number;
    let drawY: number;

    if (settings.imageFit === 'contain' && settings.pageSize !== 'fit') {
      // Preserve aspect ratio and center within available area
      const scale = Math.min(availWidth / item.width, availHeight / item.height);
      drawWidth = item.width * scale;
      drawHeight = item.height * scale;
      drawX = marginPt + (availWidth - drawWidth) / 2;
      drawY = marginPt + (availHeight - drawHeight) / 2;
    } else if (settings.pageSize === 'fit') {
      drawWidth = item.width * fitScale;
      drawHeight = item.height * fitScale;
      drawX = marginPt;
      drawY = marginPt;
    } else {
      // Alan tamamen dolar, oran bozulmaz; taşan kenarlar aşağıda kesilir
      const scale = Math.max(availWidth / item.width, availHeight / item.height);
      drawWidth = item.width * scale;
      drawHeight = item.height * scale;
      drawX = marginPt + (availWidth - drawWidth) / 2;
      drawY = marginPt + (availHeight - drawHeight) / 2;
    }

    // Create page and draw image
    const page = pdfDoc.addPage([targetPageWidth, targetPageHeight]);
    page.pushOperators(pushGraphicsState(), rectangle(marginPt, marginPt, availWidth, availHeight), clip(), endPath());
    page.drawImage(embeddedImage, {
      x: drawX,
      y: drawY,
      width: drawWidth,
      height: drawHeight,
    });
    page.pushOperators(popGraphicsState());

    onProgress?.(Math.round(((i + 1) / total) * 85), t('Sayfa {0}/{1} tamamlandı.', i + 1, total));
  }

  onProgress?.(92, t('PDF dosyası derleniyor ve kaydediliyor...'));
  const pdfBytes = await pdfDoc.save();
  onProgress?.(100, t('Tamamlandı!'));

  return new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
}

/**
 * Generates sample demo image cards on an HTML canvas for instant testing.
 */
export async function createSampleImages(): Promise<ImageFileItem[]> {
  const samples = [
    {
      title: t('Örnek Görsel 1: Doğa & Manzara'),
      sub: t('Tackla Yüksek Çözünürlüklü Belge'),
      bg1: '#3b82f6',
      bg2: '#8b5cf6',
      w: 1200,
      h: 800,
      name: t('ornek_manzara_1200x800.jpg'),
    },
    {
      title: t('Örnek Görsel 2: Veri & Analiz Şeması'),
      sub: t('Dikey Sayfa Düzeni Testi'),
      bg1: '#10b981',
      bg2: '#06b6d4',
      w: 800,
      h: 1200,
      name: t('ornek_grafik_800x1200.jpg'),
    },
    {
      title: t('Örnek Görsel 3: Mimari Çizim & Plan'),
      sub: t('Kare Format & Kenar Boşluğu Testi'),
      bg1: '#f59e0b',
      bg2: '#ef4444',
      w: 900,
      h: 900,
      name: t('ornek_plan_900x900.jpg'),
    },
  ];

  const results: ImageFileItem[] = [];

  for (const s of samples) {
    const canvas = document.createElement('canvas');
    canvas.width = s.w;
    canvas.height = s.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // Gradient background
    const grad = ctx.createLinearGradient(0, 0, s.w, s.h);
    grad.addColorStop(0, s.bg1);
    grad.addColorStop(1, s.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s.w, s.h);

    // Decorative grid pattern
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 2;
    const step = 60;
    for (let x = 0; x < s.w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, s.h);
      ctx.stroke();
    }
    for (let y = 0; y < s.h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s.w, y);
      ctx.stroke();
    }

    // Decorative center card
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    const cardW = s.w * 0.7;
    const cardH = s.h * 0.4;
    const cardX = (s.w - cardW) / 2;
    const cardY = (s.h - cardH) / 2;
    ctx.roundRect(cardX, cardY, cardW, cardH, 24);
    ctx.fill();

    // Text content
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText(s.title, s.w / 2, s.h / 2 - 25);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = '22px sans-serif';
    ctx.fillText(s.sub, s.w / 2, s.h / 2 + 25);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '16px sans-serif';
    ctx.fillText(`${s.w} × ${s.h} px`, s.w / 2, s.h / 2 + 65);

    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, 'image/jpeg', 0.92)
    );
    if (!blob) continue;

    const file = new File([blob], s.name, { type: 'image/jpeg' });
    const previewUrl = URL.createObjectURL(blob);

    results.push({
      id: `sample-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      file,
      name: s.name,
      size: blob.size,
      width: s.w,
      height: s.h,
      previewUrl,
    });
  }

  return results;
}

/**
 * Triggers a client-side file download for a given Blob.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  announceResult(blob, filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
