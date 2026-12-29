import { PDFDocument } from 'pdf-lib';
import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import { detectCorners } from './detect';
import { renderPage } from './render';
import type { Corners, PaperSize, ScanFilter, ScanPage } from './types';

const MAX_SOURCE = 3200;
/** A4'te inç başına yaklaşık 220 nokta */
const MAX_OUTPUT = 2600;
const A4 = { width: 595.28, height: 841.89 };

export const FULL: Corners = [
  { x: 0.04, y: 0.04 },
  { x: 0.96, y: 0.04 },
  { x: 0.96, y: 0.96 },
  { x: 0.04, y: 0.96 },
];

let nextId = 1;

export async function readPhoto(file: File, filter: ScanFilter): Promise<ScanPage> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
  const scale = Math.min(1, MAX_SOURCE / Math.max(image.width, image.height));
  const source = document.createElement('canvas');
  source.width = Math.round(image.width * scale);
  source.height = Math.round(image.height * scale);
  const ctx = source.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, source.width, source.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, source.width, source.height);
  image.close();
  const blob = await toJpeg(source, 0.85);
  const corners = detectCorners(source);
  return {
    id: nextId++,
    source,
    url: URL.createObjectURL(blob),
    corners: corners ?? FULL,
    filter,
    turns: 0,
    isDetected: corners !== null,
  };
}

async function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  return blob;
}

export const pageToJpeg = (page: ScanPage) => toJpeg(renderPage(page, MAX_OUTPUT), 0.88);

export async function buildPdf(
  pages: ScanPage[],
  paper: PaperSize,
  onProgress: (done: number) => void
): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (const [index, page] of pages.entries()) {
    onProgress(index + 1);
    await new Promise((resolve) => setTimeout(resolve)); // ilerleme ekrana yazılsın
    const image = await doc.embedJpg(await (await pageToJpeg(page)).arrayBuffer());
    const isWide = image.width > image.height;
    let [width, height] = isWide ? [A4.height, A4.width] : [A4.width, A4.height];
    const scale = Math.min(width / image.width, height / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    if (paper === 'photo') [width, height] = [w, h];
    doc.addPage([width, height]).drawImage(image, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h });
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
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
