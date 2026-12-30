import { announceResult } from '../../../config/result';
import { attachForms, openPdfDocument } from '../../../config/pdf';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import JSZip from 'jszip';
import { t } from '../../../i18n';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function getPdfPageCount(buffer: ArrayBuffer, name: string): Promise<number> {
  return (await openPdfDocument(buffer, name)).getPageCount();
}

export async function mergePdfs(buffers: ArrayBuffer[]): Promise<Blob> {
  const mergedPdf = await PDFDocument.create();

  const copied = [];
  for (const buffer of buffers) {
    const doc = await PDFDocument.load(buffer);
    const pages = await mergedPdf.copyPages(doc, doc.getPageIndices());
    for (const page of pages) {
      mergedPdf.addPage(page);
    }
    copied.push({ source: doc, pages });
  }
  attachForms(mergedPdf, copied);

  const bytes = await mergedPdf.save();
  return new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
}

export async function extractPdfPages(
  buffer: ArrayBuffer,
  pageNumbers: number[]
): Promise<Blob> {
  const srcDoc = await PDFDocument.load(buffer);
  const newDoc = await PDFDocument.create();
  const total = srcDoc.getPageCount();

  const indices = pageNumbers
    .map((num) => num - 1)
    .filter((idx) => idx >= 0 && idx < total);

  if (indices.length === 0) {
    throw new Error(t('Geçerli bir sayfa aralığı seçilmedi.'));
  }

  const pages = await newDoc.copyPages(srcDoc, indices);
  for (const page of pages) {
    newDoc.addPage(page);
  }
  attachForms(newDoc, [{ source: srcDoc, pages }]);

  const bytes = await newDoc.save();
  return new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
}

export async function splitAllPagesToZip(
  buffer: ArrayBuffer,
  baseName: string
): Promise<Blob> {
  const srcDoc = await PDFDocument.load(buffer);
  const total = srcDoc.getPageCount();
  const zip = new JSZip();

  const cleanBase = baseName.replace(/\.pdf$/i, '');
  const padLength = String(total).length;

  for (let i = 0; i < total; i++) {
    const singleDoc = await PDFDocument.create();
    const [page] = await singleDoc.copyPages(srcDoc, [i]);
    singleDoc.addPage(page);
    attachForms(singleDoc, [{ source: srcDoc, pages: [page] }]);
    const pdfBytes = await singleDoc.save();
    const pageNumStr = String(i + 1).padStart(padLength, '0');
    zip.file(`${cleanBase}_${t('sayfa')}_${pageNumStr}.pdf`, pdfBytes);
  }

  return await zip.generateAsync({ type: 'blob' });
}

export function parsePageRange(rangeStr: string, maxPages: number): number[] {
  const pageSet = new Set<number>();
  const parts = rangeStr
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        const min = Math.max(1, Math.min(start, end));
        const max = Math.min(maxPages, Math.max(start, end));
        for (let i = min; i <= max; i++) {
          pageSet.add(i);
        }
      }
    } else {
      const page = parseInt(part, 10);
      if (!isNaN(page) && page >= 1 && page <= maxPages) {
        pageSet.add(page);
      }
    }
  }

  return Array.from(pageSet).sort((a, b) => a - b);
}

export async function createSamplePdf(title: string, pages: number): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([595, 842]); // A4
    page.drawText(title, {
      x: 50,
      y: 780,
      size: 20,
      font,
      color: rgb(0.55, 0.36, 0.96),
    });
    page.drawText(`Page ${i} of ${pages}`, {
      x: 50,
      y: 740,
      size: 13,
      font: regularFont,
      color: rgb(0.2, 0.2, 0.2),
    });
    page.drawText('Created client-side with Tackla PDF Toolkit.', {
      x: 50,
      y: 710,
      size: 11,
      font: regularFont,
      color: rgb(0.4, 0.4, 0.4),
    });
  }

  const bytes = await doc.save();
  return bytes.buffer as ArrayBuffer;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  announceResult(blob, fileName);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
