import { toReadable } from '../../../config/heic';
import { announceResult } from '../../../config/result';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { degrees, PDFDocument, rgb, StandardFonts, type PDFPage } from 'pdf-lib';
import { t } from '../../../i18n';
import type { NumberSettings, PageSize, Placement, Stamp, WatermarkSettings } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

export type PdfView = pdfjsLib.PDFDocumentProxy;

/** Numaranın kâğıt kenarına uzaklığı, punto */
export const NUMBER_MARGIN = 28;

export async function openPdf(file: File): Promise<{ data: ArrayBuffer; view: PdfView }> {
  const data = await file.arrayBuffer();
  try {
    await PDFDocument.load(data);
  } catch (err) {
    const isEncrypted = (err as Error).message.includes('encrypted');
    throw new Error(
      isEncrypted ? t('"{0}" parola korumalı. Önce PDF Parolası aracıyla parolasını kaldırın.', file.name) : t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name),
      { cause: err }
    );
  }
  const view = await pdfjsLib.getDocument({
    data: new Uint8Array(data.slice(0)),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
    cMapPacked: true,
  }).promise;
  return { data, view };
}

/** Sayfayı ayrı bir tuvale çizer; punto cinsinden görünen boyutu döner. */
export async function drawPage(view: PdfView, index: number): Promise<{ canvas: HTMLCanvasElement; size: PageSize }> {
  const page = await view.getPage(index + 1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: 1200 / Math.max(base.width, base.height) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const canvasContext = canvas.getContext('2d');
  if (!canvasContext) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  canvasContext.fillStyle = '#ffffff';
  canvasContext.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext, viewport }).promise;
  return { canvas, size: { width: base.width, height: base.height } };
}

export const numberLabel = (index: number, total: number, settings: NumberSettings) =>
  settings.withTotal
    ? `${index + settings.start} / ${total + settings.start - 1}`
    : String(index + settings.start);

/**
 * Yazı PNG'ye çizilir: PDF'in hazır yazı tipleri ş, ğ, ı harflerini desteklemiyor.
 */
export function watermarkStamp({ text, opacity, diagonal }: WatermarkSettings): Stamp | null {
  const label = text.trim();
  if (!label) return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const fontSize = 160;
  const font = `700 ${fontSize}px Arial, Helvetica, sans-serif`;
  ctx.font = font;
  const textWidth = ctx.measureText(label).width;
  const angle = diagonal ? -Math.PI / 4 : 0;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const fullWidth = textWidth * cos + fontSize * 1.2 * sin;
  const fullHeight = textWidth * sin + fontSize * 1.2 * cos;
  const scale = Math.min(1, 1800 / Math.max(fullWidth, fullHeight));
  canvas.width = Math.ceil(fullWidth * scale);
  canvas.height = Math.ceil(fullHeight * scale);
  ctx.scale(scale, scale);
  ctx.translate(fullWidth / 2, fullHeight / 2);
  ctx.rotate(angle);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = opacity / 100;
  ctx.fillStyle = '#555555';
  ctx.fillText(label, 0, 0);
  return { url: canvas.toDataURL('image/png'), ratio: canvas.width / canvas.height };
}

/** Filigran sayfanın ortasına, kenarlara taşmadan yerleşir. */
export function watermarkPlacement(stamp: Stamp, page: PageSize): Placement {
  const width = Math.min(0.8, (0.8 * page.height * stamp.ratio) / page.width);
  const height = (width * page.width) / stamp.ratio / page.height;
  return { x: (1 - width) / 2, y: (1 - height) / 2, width };
}

/** Çizimin boş kenarlarını atar; `clearPaper` açık renkli kâğıdı saydam yapar. */
export function toSignature(source: HTMLCanvasElement, clearPaper: boolean): Stamp | null {
  const ctx = source.getContext('2d');
  if (!ctx) return null;
  const { width, height } = source;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (clearPaper) {
        const light = (data[i] + data[i + 1] + data[i + 2]) / 3;
        data[i + 3] = Math.round(data[i + 3] * Math.min(1, Math.max(0, (190 - light) / 70)));
      }
      if (data[i + 3] > 24) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < 0) return null;
  const output = document.createElement('canvas');
  output.width = right - left + 1;
  output.height = bottom - top + 1;
  output.getContext('2d')?.putImageData(image, -left, -top);
  return { url: output.toDataURL('image/png'), ratio: output.width / output.height };
}

export async function signatureFromFile(file: File): Promise<Stamp> {
  const url = URL.createObjectURL(await toReadable(file));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const stamp = toSignature(canvas, true);
    if (stamp) return stamp;
  } catch {
    // aşağıdaki ortak hata döner
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error(t('Fotoğrafta imza bulunamadı. Beyaz kâğıda koyu kalemle atılmış bir imza deneyin.'));
}

/** Görünen sayfadaki nokta (sol alttan, punto) → döndürülmüş sayfanın kendi koordinatı */
function pageSpace(page: PDFPage) {
  const box = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const isSideways = angle === 90 || angle === 270;
  const toPage = (x: number, y: number) => {
    if (angle === 90) return { x: box.x + box.width - y, y: box.y + x };
    if (angle === 180) return { x: box.x + box.width - x, y: box.y + box.height - y };
    if (angle === 270) return { x: box.x + y, y: box.y + box.height - x };
    return { x: box.x + x, y: box.y + y };
  };
  return {
    width: isSideways ? box.height : box.width,
    height: isSideways ? box.width : box.height,
    rotate: degrees(angle),
    toPage,
  };
}

export async function buildPdf(
  data: ArrayBuffer,
  signature: Stamp | null,
  placements: Record<number, Placement>,
  numbers: NumberSettings,
  watermark: Stamp | null
): Promise<Blob> {
  const doc = await PDFDocument.load(data);
  const pages = doc.getPages();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const signatureImage = signature && (await doc.embedPng(signature.url));
  const watermarkImage = watermark && (await doc.embedPng(watermark.url));

  pages.forEach((page, index) => {
    const space = pageSpace(page);
    const drawStamp = (image: NonNullable<typeof signatureImage>, ratio: number, at: Placement) => {
      const width = at.width * space.width;
      const height = width / ratio;
      const corner = space.toPage(at.x * space.width, space.height - at.y * space.height - height);
      page.drawImage(image, { ...corner, width, height, rotate: space.rotate });
    };
    if (watermark && watermarkImage) drawStamp(watermarkImage, watermark.ratio, watermarkPlacement(watermark, space));
    if (signature && signatureImage && placements[index]) drawStamp(signatureImage, signature.ratio, placements[index]);
    if (numbers.enabled) {
      const label = numberLabel(index, pages.length, numbers);
      const textWidth = font.widthOfTextAtSize(label, numbers.size);
      const x = {
        left: NUMBER_MARGIN,
        center: (space.width - textWidth) / 2,
        right: space.width - NUMBER_MARGIN - textWidth,
      }[numbers.position];
      page.drawText(label, {
        ...space.toPage(x, NUMBER_MARGIN),
        size: numbers.size,
        font,
        color: rgb(0.15, 0.15, 0.15),
        rotate: space.rotate,
      });
    }
  });
  const bytes = await doc.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export function downloadBlob(blob: Blob, name: string) {
  announceResult(blob, name);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function createSample(): Promise<File> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 3; i++) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 60, y: 740, width: 260, height: 22, color: rgb(0.2, 0.22, 0.25) });
    for (let line = 0; line < 16; line++) {
      page.drawRectangle({
        x: 60,
        y: 690 - line * 28,
        width: line % 5 === 4 ? 240 : 475,
        height: 8,
        color: rgb(0.8, 0.82, 0.84),
      });
    }
    page.drawLine({ start: { x: 360, y: 130 }, end: { x: 535, y: 130 }, color: rgb(0.4, 0.4, 0.4) });
  }
  const bytes = await doc.save();
  return new File([new Uint8Array(bytes)], t('ornek.pdf'), { type: 'application/pdf' });
}
