import { announceResult } from '../../../config/result';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import type { ImageFormat, ImageScale, ExportSettings } from './types';
import { t } from '../../../i18n';

// Configure PDF.js worker using Vite asset URL
if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Loads a PDF Document Proxy from an ArrayBuffer.
 */
export async function loadPdfDocument(
  data: ArrayBuffer
): Promise<pdfjsLib.PDFDocumentProxy> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(data),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
    cMapPacked: true,
  });
  return await loadingTask.promise;
}

/**
 * Renders a PDF page onto an HTML Canvas at a given scale.
 */
export async function renderPageToCanvas(
  page: pdfjsLib.PDFPageProxy,
  scale: number
): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  }

  // Paint solid white background first (vital for transparent PDFs)
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  const renderTask = page.render({
    canvasContext: context,
    canvas: canvas,
    viewport: viewport,
  });

  await renderTask.promise;
  return canvas;
}

/**
 * Renders a page to an image Blob with format, scale and quality options.
 */
export async function renderPageToBlob(
  page: pdfjsLib.PDFPageProxy,
  format: ImageFormat,
  scale: ImageScale,
  quality: number
): Promise<Blob> {
  const canvas = await renderPageToCanvas(page, scale);
  const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
  const qualityFactor = format === 'jpeg' ? Math.max(0.1, Math.min(1, quality / 100)) : undefined;

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(t('Canvas görsel çıktısına dönüştürülemedi.')));
        }
      },
      mimeType,
      qualityFactor
    );
  });
}

/**
 * Renders a lightweight thumbnail preview for a page to conserve memory.
 */
export async function renderPageThumbnail(
  page: pdfjsLib.PDFPageProxy,
  targetWidth = 320
): Promise<{ thumbnailUrl: string; width: number; height: number }> {
  const unscaledViewport = page.getViewport({ scale: 1 });
  const scale = targetWidth / unscaledViewport.width;
  const canvas = await renderPageToCanvas(page, Math.min(1.2, Math.max(0.3, scale)));

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(t('Küçük resim oluşturulamadı.')));
          return;
        }
        const thumbnailUrl = URL.createObjectURL(blob);
        resolve({
          thumbnailUrl,
          width: Math.round(unscaledViewport.width),
          height: Math.round(unscaledViewport.height),
        });
      },
      'image/jpeg',
      0.82
    );
  });
}

/**
 * Exports multiple selected pages to a single ZIP archive.
 */
export async function exportPagesToZip(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumbers: number[],
  baseName: string,
  settings: ExportSettings,
  onProgress?: (current: number, total: number, status: string) => void
): Promise<Blob> {
  if (pageNumbers.length === 0) {
    throw new Error(t('İndirmek için en az bir sayfa seçmelisiniz.'));
  }

  const zip = new JSZip();
  const cleanBaseName = baseName.replace(/\.pdf$/i, '').replace(/[/\\?%*:|"<>]/g, '_');
  const ext = settings.format === 'png' ? 'png' : 'jpg';
  const total = pageNumbers.length;

  for (let i = 0; i < total; i++) {
    const pageNum = pageNumbers[i];
    onProgress?.(i + 1, total, t('Sayfa {0} ({1}/{2}) işleniyor...', pageNum, i + 1, total));

    const page = await doc.getPage(pageNum);
    const blob = await renderPageToBlob(page, settings.format, settings.scale, settings.quality);

    const padLength = total >= 100 ? 3 : 2;
    const paddedIndex = String(pageNum).padStart(padLength, '0');
    const fileName = `${cleanBaseName}_${t('sayfa')}_${paddedIndex}.${ext}`;

    zip.file(fileName, blob);
  }

  onProgress?.(total, total, t('ZIP arşivi sıkıştırılıyor...'));
  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

/**
 * Creates an attractive multi-page sample demo PDF on the fly.
 */
export async function createSamplePdf(): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await doc.embedFont(StandardFonts.Helvetica);

  // Page 1: Modern Cover / Summary Page
  const page1 = doc.addPage([595.28, 841.89]); // A4
  page1.drawRectangle({
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
    color: rgb(0.08, 0.09, 0.14),
  });

  page1.drawRectangle({
    x: 40,
    y: 700,
    width: 515,
    height: 90,
    color: rgb(0.48, 0.28, 0.94),
  });

  page1.drawText('TACKLA - PDF TO IMAGE CONVERTER', {
    x: 60,
    y: 745,
    size: 20,
    font,
    color: rgb(1, 1, 1),
  });

  page1.drawText(t('Sayfa 1 / 3: Dokuman Basligi & Ozet Raporu'), {
    x: 60,
    y: 720,
    size: 13,
    font: regularFont,
    color: rgb(0.9, 0.85, 1),
  });

  page1.drawRectangle({
    x: 40,
    y: 200,
    width: 515,
    height: 460,
    color: rgb(0.12, 0.14, 0.22),
  });

  page1.drawText(t('Bu sayfa, PDF to Image donusturucu modulu icin'), {
    x: 70,
    y: 580,
    size: 15,
    font: regularFont,
    color: rgb(0.9, 0.9, 0.9),
  });
  page1.drawText(t('ornek olarak otomatik olusturulmus test belgesidir.'), {
    x: 70,
    y: 550,
    size: 15,
    font: regularFont,
    color: rgb(0.9, 0.9, 0.9),
  });
  page1.drawText(t('Yuksek cozunurlukte PNG veya JPG formatinda indirebilirsiniz.'), {
    x: 70,
    y: 500,
    size: 13,
    font: regularFont,
    color: rgb(0.65, 0.7, 0.85),
  });

  // Page 2: Analytical & Technical Diagram Layout
  const page2 = doc.addPage([595.28, 841.89]);
  page2.drawRectangle({
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
    color: rgb(0.06, 0.16, 0.12),
  });

  page2.drawRectangle({
    x: 40,
    y: 700,
    width: 515,
    height: 90,
    color: rgb(0.06, 0.72, 0.51),
  });

  page2.drawText(t('TEKNIK SEMA & GRAFIK TESTI'), {
    x: 60,
    y: 745,
    size: 20,
    font,
    color: rgb(1, 1, 1),
  });

  page2.drawText(t('Sayfa 2 / 3: Keskin Cizgiler ve Vektorel Metinler'), {
    x: 60,
    y: 720,
    size: 13,
    font: regularFont,
    color: rgb(0.85, 1, 0.92),
  });

  page2.drawRectangle({
    x: 40,
    y: 200,
    width: 515,
    height: 460,
    color: rgb(0.08, 0.22, 0.17),
  });

  page2.drawText(t('2x veya 300 DPI Olcek Secenegi ile Keskin Ciktilar Alin'), {
    x: 70,
    y: 540,
    size: 14,
    font,
    color: rgb(0.2, 0.9, 0.6),
  });

  // Page 3: Vibrant Graphic Page
  const page3 = doc.addPage([595.28, 841.89]);
  page3.drawRectangle({
    x: 0,
    y: 0,
    width: 595.28,
    height: 841.89,
    color: rgb(0.18, 0.1, 0.05),
  });

  page3.drawRectangle({
    x: 40,
    y: 700,
    width: 515,
    height: 90,
    color: rgb(0.96, 0.62, 0.07),
  });

  page3.drawText(t('SONUC & EKLER RAPORU'), {
    x: 60,
    y: 745,
    size: 20,
    font,
    color: rgb(1, 1, 1),
  });

  page3.drawText(t('Sayfa 3 / 3: Toplu ZIP Arsivi Indirme Testi'), {
    x: 60,
    y: 720,
    size: 13,
    font: regularFont,
    color: rgb(1, 0.95, 0.8),
  });

  page3.drawRectangle({
    x: 40,
    y: 200,
    width: 515,
    height: 460,
    color: rgb(0.25, 0.15, 0.07),
  });

  page3.drawText(t('Tackla Gizlilik Guvencesi: Tum islemler %100 tarayicida yapilir.'), {
    x: 70,
    y: 540,
    size: 13,
    font,
    color: rgb(1, 0.8, 0.4),
  });

  const pdfBytes = await doc.save();
  return pdfBytes.buffer as ArrayBuffer;
}

/**
 * Triggers a browser download for a Blob.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  announceResult(blob, filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
