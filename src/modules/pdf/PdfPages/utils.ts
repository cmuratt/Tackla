import { announceResult } from '../../../config/result';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { t } from '../../../i18n';
import type { PageItem, SourcePdf } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

const THUMB_WIDTH = 240;

export async function readPdf(file: File, id: number): Promise<{ source: SourcePdf; pageCount: number }> {
  const data = await file.arrayBuffer();
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(data);
  } catch (err) {
    const isEncrypted = (err as Error).message.includes('encrypted');
    throw new Error(
      isEncrypted ? t('"{0}" parola korumalı. Önce PDF Parolası aracıyla parolasını kaldırın.', file.name) : t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name),
      { cause: err }
    );
  }
  return { source: { id, name: file.name, data }, pageCount: doc.getPageCount() };
}

/** Sayfaları sırayla çizer, her küçük resmi hazır oldukça bildirir. */
export async function renderThumbnails(
  source: SourcePdf,
  isCancelled: () => boolean,
  onThumbnail: (index: number, url: string) => void
) {
  // pdf.js tamponu worker'a devreder, bu yüzden kopyası verilir
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(source.data.slice(0)),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
    cMapPacked: true,
  });
  try {
    const doc = await task.promise;
    for (let index = 0; index < doc.numPages && !isCancelled(); index++) {
      const page = await doc.getPage(index + 1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: THUMB_WIDTH / Math.max(base.width, base.height) * 1.4 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const canvasContext = canvas.getContext('2d');
      if (!canvasContext) return;
      canvasContext.fillStyle = '#ffffff';
      canvasContext.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext, viewport }).promise;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (blob && !isCancelled()) onThumbnail(index, URL.createObjectURL(blob));
    }
  } finally {
    await task.destroy();
  }
}

export async function buildPdf(pages: PageItem[], sources: SourcePdf[]): Promise<Blob> {
  const output = await PDFDocument.create();
  const loaded = new Map<number, PDFDocument>();
  for (const source of sources) {
    if (pages.some((page) => page.sourceId === source.id)) loaded.set(source.id, await PDFDocument.load(source.data));
  }
  for (const item of pages) {
    const doc = loaded.get(item.sourceId);
    if (!doc) continue;
    const [page] = await output.copyPages(doc, [item.index]);
    page.setRotation(degrees((page.getRotation().angle + item.rotation) % 360));
    output.addPage(page);
  }
  const bytes = await output.save();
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
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= 6; i++) {
    const page = doc.addPage([420, 594]);
    page.drawRectangle({ x: 0, y: 534, width: 420, height: 60, color: rgb(0.56, 0.08, 0.1) });
    page.drawText(String(i), { x: 175, y: 240, size: 130, font, color: rgb(0.12, 0.14, 0.16) });
  }
  const bytes = await doc.save();
  return new File([new Uint8Array(bytes)], t('ornek.pdf'), { type: 'application/pdf' });
}
