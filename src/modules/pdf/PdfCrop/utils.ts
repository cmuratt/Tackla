import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, PDFName, type PDFPage } from 'pdf-lib';
import { openPdfDocument } from '../../../config/pdf';
import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import type { Margins, OpenPdf } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

export const NO_MARGINS: Margins = { left: 0, top: 0, right: 0, bottom: 0 };

/** Sayfanın görünen alanı: kırpma kutusunun kâğıdın dışına taşan kısmı görünmez */
function visibleBox(page: PDFPage) {
  const crop = page.getCropBox();
  const media = page.getMediaBox();
  const left = Math.max(crop.x, media.x);
  const bottom = Math.max(crop.y, media.y);
  const right = Math.min(crop.x + crop.width, media.x + media.width);
  const top = Math.min(crop.y + crop.height, media.y + media.height);
  return right > left && top > bottom ? { left, bottom, right, top } : {
    left: media.x,
    bottom: media.y,
    right: media.x + media.width,
    top: media.y + media.height,
  };
}

const turnOf = (page: PDFPage) => ((page.getRotation().angle % 360) + 360) % 360;

export async function readPdf(file: File): Promise<OpenPdf> {
  const data = await file.arrayBuffer();
  const doc = await openPdfDocument(data, file.name);
  const sizes = doc.getPages().map((page) => {
    const box = visibleBox(page);
    const [width, height] = [box.right - box.left, box.top - box.bottom];
    return turnOf(page) % 180 === 0 ? { width, height } : { width: height, height: width };
  });
  return { name: file.name, data, sizes };
}

export interface PageRenderer {
  render: (index: number, longSide: number) => Promise<HTMLCanvasElement>;
  close: () => void;
}

export function openRenderer(data: ArrayBuffer): PageRenderer {
  // pdf.js tamponu worker'a devreder, bu yüzden kopyası verilir
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(data.slice(0)),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
    cMapPacked: true,
  });
  return {
    close: () => void task.destroy(),
    render: async (index, longSide) => {
      const page = await (await task.promise).getPage(index + 1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: longSide / Math.max(base.width, base.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const canvasContext = canvas.getContext('2d');
      if (!canvasContext) throw new Error(t('Sayfa çizilemedi.'));
      canvasContext.fillStyle = '#ffffff';
      canvasContext.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext, viewport }).promise;
      page.cleanup();
      return canvas;
    },
  };
}

/** Yazı ve resimlerin çevresindeki boşluk; sayfa boşsa null */
export function findMargins(canvas: HTMLCanvasElement): Margins | null {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, width, height).data;
  if (!pixels) return null;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (Math.min(pixels[at], pixels[at + 1], pixels[at + 2]) > 235) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) return null;
  // Harfler kenara yapışmasın
  const pad = Math.max(width, height) * 0.015;
  return {
    left: Math.max(0, left - pad) / width,
    top: Math.max(0, top - pad) / height,
    right: Math.max(0, width - 1 - right - pad) / width,
    bottom: Math.max(0, height - 1 - bottom - pad) / height,
  };
}

/** Bütün sayfalarda ortak kesilebilen boşluk */
export const commonMargins = (list: Margins[]): Margins =>
  list.reduce((common, item) => ({
    left: Math.min(common.left, item.left),
    top: Math.min(common.top, item.top),
    right: Math.min(common.right, item.right),
    bottom: Math.min(common.bottom, item.bottom),
  }));

export async function cropPdf(data: ArrayBuffer, margins: Margins[]): Promise<Blob> {
  const doc = await PDFDocument.load(data);
  doc.getPages().forEach((page, index) => {
    const { left, top, right, bottom } = margins[index];
    if (left + top + right + bottom === 0) return;
    // Döndürülmüş sayfada görünen sol kenar, dosyadaki başka bir kenardır
    const turns = turnOf(page) / 90;
    const seen = [left, top, right, bottom];
    const [l, t2, r, b] = [0, 1, 2, 3].map((side) => seen[(side + turns) % 4]);
    const box = visibleBox(page);
    const [width, height] = [box.right - box.left, box.top - box.bottom];
    const next = [box.left + l * width, box.bottom + b * height, width * (1 - l - r), height * (1 - t2 - b)] as const;
    page.setMediaBox(...next);
    page.setCropBox(...next);
    // Eski kutular yeni kâğıdın dışında kalırsa bazı yazıcılar sayfayı yanlış yerleştirir
    for (const name of ['BleedBox', 'TrimBox', 'ArtBox']) page.node.delete(PDFName.of(name));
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
