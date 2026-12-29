import fontkit from '@pdf-lib/fontkit';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  beginText,
  endText,
  PDFDocument,
  PDFName,
  PDFString,
  popGraphicsState,
  pushGraphicsState,
  setFontAndSize,
  setTextMatrix,
  setTextRenderingMode,
  showText,
  TextRenderingMode,
  type PDFFont,
  type PDFOperator,
  type PDFPage,
} from 'pdf-lib';
import type { Line, Page as OcrPage } from 'tesseract.js';
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import fontUrl from '../../../assets/fonts/Arimo-Regular.ttf?url';
import { t } from '../../../i18n';
import type { OcrLanguage, OcrResult, OcrStage } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

/** Okuma çözünürlüğü, inç başına nokta */
const DPI = 220;
const MAX_EDGE = 3600;
/** Bundan az harfi olan sayfa taranmış sayılır (sayfa numarası, damga gibi) */
const MIN_LETTERS = 25;
const MIN_CONFIDENCE = 25;

class Cancelled extends Error {}
export const isCancelled = (err: unknown) => err instanceof Cancelled;

async function openDocument(file: File) {
  const data = await file.arrayBuffer();
  try {
    const doc = await PDFDocument.load(data);
    const view = await pdfjsLib.getDocument({
      data: new Uint8Array(data.slice(0)),
      cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
      cMapPacked: true,
    }).promise;
    return { doc, view };
  } catch (err) {
    const isEncrypted = (err as Error).message.includes('encrypted');
    throw new Error(
      isEncrypted
        ? t('"{0}" parola korumalı. Önce PDF Parolası aracıyla parolasını kaldırın.', file.name)
        : t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name),
      { cause: err }
    );
  }
}

async function drawPage(page: pdfjsLib.PDFPageProxy) {
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(DPI / 72, MAX_EDGE / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const canvasContext = canvas.getContext('2d');
  if (!canvasContext) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  canvasContext.fillStyle = '#ffffff';
  canvasContext.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext, viewport }).promise;
  return { canvas, scale };
}

/** Görünen sayfadaki nokta (sol üstten, punto) → döndürülmüş sayfanın kendi koordinatı */
function pageSpace(page: PDFPage) {
  const box = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const height = angle === 90 || angle === 270 ? box.width : box.height;
  const toPage = (x: number, top: number): [number, number] => {
    const y = height - top;
    if (angle === 90) return [box.x + box.width - y, box.y + x];
    if (angle === 180) return [box.x + box.width - x, box.y + box.height - y];
    if (angle === 270) return [box.x + y, box.y + box.height - x];
    return [box.x + x, box.y + y];
  };
  return { angle: (angle * Math.PI) / 180, toPage };
}

const linesOf = (result: OcrPage): Pick<Line, 'words' | 'baseline'>[] =>
  (result.blocks ?? [])
    .flatMap((block) => block.paragraphs)
    .flatMap((paragraph) => paragraph.lines)
    .map(({ words, baseline }) => ({
      baseline,
      words: words.filter((word) => word.confidence >= MIN_CONFIDENCE && word.text.trim()),
    }))
    .filter((line) => line.words.length > 0);

/** Okunan kelimeleri görünmez yazı olarak kendi yerlerine koyar; genişlik resimdeki kelimeye uydurulur */
function addTextLayer(page: PDFPage, font: PDFFont, lines: ReturnType<typeof linesOf>, scale: number) {
  const { angle, toPage } = pageSpace(page);
  const fontName = page.node.newFontDictionary('TacklaOcr', font.ref);
  const operators: PDFOperator[] = [
    pushGraphicsState(),
    beginText(),
    setTextRenderingMode(TextRenderingMode.Invisible),
  ];
  for (const { words, baseline } of lines) {
    // Eğri taramada satır da eğiktir; açı taban çizgisinden gelir
    const tilt = Math.atan2(baseline.y1 - baseline.y0, baseline.x1 - baseline.x0 || 1);
    const slope = Math.abs(tilt) < 0.35 ? tilt : 0;
    words.forEach((word, index) => {
      const next = words[index + 1];
      const { x0, x1, y0, y1 } = word.bbox;
      const onLine = baseline.y0 + Math.tan(slope) * (x0 - baseline.x0);
      const bottom = onLine > y0 && onLine < y1 ? onLine : y1;
      const size = Math.max(3, ((y1 - y0) / scale) * 0.95);
      // Boşluk da yazılır ki kopyalanan kelimeler birleşmesin
      const text = next ? `${word.text} ` : word.text;
      const width = ((next && next.bbox.x0 > x0 ? next.bbox.x0 : x1) - x0) / scale;
      const natural = font.widthOfTextAtSize(text, size);
      if (natural <= 0 || width <= 0) return;
      const stretch = width / natural;
      const turn = angle - slope;
      const [x, y] = toPage(x0 / scale, bottom / scale);
      operators.push(
        setFontAndSize(fontName, size),
        setTextMatrix(
          Math.cos(turn) * stretch,
          Math.sin(turn) * stretch,
          -Math.sin(turn),
          Math.cos(turn),
          x,
          y
        ),
        showText(font.encodeText(text))
      );
    });
  }
  operators.push(endText(), popGraphicsState());
  const contents = page.doc.context.contentStream(operators);
  page.node.normalize(); // eski içerik sarılır, bıraktığı dönüşüm yeni yazıyı kaydırmaz
  page.node.addContentStream(page.doc.context.register(contents));
}

export async function makeSearchable(
  file: File,
  language: OcrLanguage,
  onStage: (stage: OcrStage) => void,
  signal: AbortSignal
): Promise<OcrResult> {
  onStage({ kind: 'loading' });
  const { doc, view } = await openDocument(file);
  const total = view.numPages;
  let reading = 0;
  let fail: (reason: Error) => void = () => undefined;
  const failure = new Promise<never>((_, reject) => {
    fail = reject;
  });
  failure.catch(() => undefined); // hata, yarışan işlemin üzerinden yakalanır
  const cancel = () => fail(new Cancelled());
  signal.addEventListener('abort', cancel);

  let starting: Promise<Tesseract.Worker> | undefined;
  const start = async () => {
    const { createWorker, OEM } = await import('tesseract.js');
    const absolute = (path: string) => new URL(path, window.location.origin).href;
    // Bütün dosyalar siteden gelir; verilmezse kütüphane bunları CDN'den çeker
    return createWorker(language.split('+'), OEM.LSTM_ONLY, {
      workerPath: absolute(workerUrl),
      corePath: absolute(coreUrl),
      langPath: absolute(`${import.meta.env.BASE_URL}ocr`),
      workerBlobURL: false,
      errorHandler: () => fail(new Error(t('Yazı okuma başlatılamadı. İnternet bağlantınızı kontrol edin.'))),
      logger: ({ status, progress }) => {
        if (status === 'recognizing text') {
          onStage({ kind: 'reading', page: reading, total, percent: Math.round(progress * 100) });
        }
      },
    });
  };

  try {
    doc.registerFontkit(fontkit);
    let font: PDFFont | undefined;
    const texts: string[] = [];
    let read = 0;
    let skipped = 0;
    for (let index = 0; index < total; index++) {
      if (signal.aborted) throw new Cancelled();
      reading = index + 1;
      onStage({ kind: 'reading', page: reading, total, percent: 0 });
      const page = await view.getPage(index + 1);
      const { items } = await page.getTextContent();
      const existing = items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : '')).join('');
      if (existing.replace(/\s/g, '').length >= MIN_LETTERS) {
        texts.push(existing.trim());
        skipped++;
        continue;
      }
      starting ??= start();
      const worker = await Promise.race([starting, failure]);
      const { canvas, scale } = await drawPage(page);
      const { data } = await Promise.race([
        worker.recognize(canvas, { rotateAuto: false }, { text: true, blocks: true }),
        failure,
      ]);
      canvas.width = 0; // büyük tuval beklemeden bırakılsın
      page.cleanup();
      const lines = linesOf(data);
      texts.push(lines.map((line) => line.words.map((word) => word.text).join(' ')).join('\n'));
      if (lines.length === 0) continue;
      font ??= await doc.embedFont(await (await fetch(fontUrl)).arrayBuffer());
      addTextLayer(doc.getPage(index), font, lines, scale);
      read++;
    }
    if (read > 0 && !doc.catalog.has(PDFName.of('Lang'))) {
      doc.catalog.set(PDFName.of('Lang'), PDFString.of(language.startsWith('tur') ? 'tr' : 'en'));
    }
    const bytes = await doc.save();
    return {
      blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
      text: texts.join('\n\n').trim(),
      read,
      skipped,
    };
  } finally {
    signal.removeEventListener('abort', cancel);
    starting?.then((worker) => worker.terminate()).catch(() => undefined);
    view.loadingTask.destroy();
  }
}
