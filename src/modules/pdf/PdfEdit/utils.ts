import { openPdfDocument } from '../../../config/pdf';
import { toReadable } from '../../../config/heic';
import fontkit from '@pdf-lib/fontkit';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { BlendMode, degrees, LineCapStyle, PDFDict, PDFDocument, PDFName, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import sansBold from '../../../assets/fonts/Arimo-Bold.ttf?url';
import sans from '../../../assets/fonts/Arimo-Regular.ttf?url';
import serifBold from '../../../assets/fonts/Tinos-Bold.ttf?url';
import serif from '../../../assets/fonts/Tinos-Regular.ttf?url';
import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import { BASELINE, LINE_HEIGHT, penPath, shapePath } from './geometry';
import type { ImageItem, Item, PageSize, RedactItem, TextItem } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

export type PdfView = pdfjsLib.PDFDocumentProxy;

/** Karalanan sayfa bu çözünürlükte resme çevrilir (inç başına nokta) */
const REDACT_DPI = 200;
const MAX_EDGE = 5000;

const FONT_FILES = { 'sans-400': sans, 'sans-700': sansBold, 'serif-400': serif, 'serif-700': serifBold } as const;
type FontKey = keyof typeof FONT_FILES;

const fontKey = (item: Pick<TextItem, 'font' | 'bold'>): FontKey => `${item.font}-${item.bold ? 700 : 400}`;

let previewFonts: Promise<unknown> | undefined;

/** Ekrandaki yazı, PDF'e gömülecek yazı tipiyle çizilir; yerleşim birebir aynı çıkar */
export function loadPreviewFonts(): Promise<unknown> {
  previewFonts ??= Promise.all(
    (Object.keys(FONT_FILES) as FontKey[]).map(async (key) => {
      const [family, weight] = key.split('-');
      const face = new FontFace(family === 'sans' ? 'Tackla Sans' : 'Tackla Serif', `url(${FONT_FILES[key]})`, { weight });
      document.fonts.add(await face.load());
    })
  ).catch(() => {
    previewFonts = undefined; // benzer sistem yazı tipiyle devam edilir
  });
  return previewFonts;
}

const openView = (bytes: Uint8Array): Promise<PdfView> =>
  pdfjsLib.getDocument({
    data: bytes.slice(), // pdf.js veriyi devralır
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
    cMapPacked: true,
  }).promise;

export async function openPdf(file: File): Promise<{ data: ArrayBuffer; view: PdfView }> {
  const data = await file.arrayBuffer();
  await openPdfDocument(data, file.name);
  return { data, view: await openView(new Uint8Array(data)) };
}

export async function drawPage(
  view: PdfView,
  index: number,
  dpi?: number
): Promise<{ canvas: HTMLCanvasElement; size: PageSize }> {
  const page = await view.getPage(index + 1);
  const base = page.getViewport({ scale: 1 });
  const longest = Math.max(base.width, base.height);
  const viewport = page.getViewport({ scale: dpi ? Math.min(dpi / 72, MAX_EDGE / longest) : 1600 / longest });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const canvasContext = canvas.getContext('2d');
  if (!canvasContext) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  canvasContext.fillStyle = '#ffffff';
  canvasContext.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext, viewport }).promise;
  return { canvas, size: { width: base.width, height: base.height } };
}

export async function readImage(file: File): Promise<{ url: string; width: number; height: number }> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(await toReadable(file));
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
  const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  // Fotoğraf JPEG olarak küçük kalır, saydam logo PNG ister
  const url = file.type === 'image/jpeg' ? canvas.toDataURL('image/jpeg', 0.9) : canvas.toDataURL('image/png');
  return { url, width: canvas.width, height: canvas.height };
}

const toColor = (hex: string) => {
  const value = parseInt(hex.slice(1), 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
};

/** Görünen sayfadaki nokta (sol üstten) → döndürülmüş sayfanın kendi koordinatı */
function pageSpace(page: PDFPage) {
  const box = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const height = angle === 90 || angle === 270 ? box.width : box.height;
  const toPage = (x: number, top: number) => {
    const y = height - top;
    if (angle === 90) return { x: box.x + box.width - y, y: box.y + x };
    if (angle === 180) return { x: box.x + box.width - x, y: box.y + box.height - y };
    if (angle === 270) return { x: box.x + y, y: box.y + box.height - x };
    return { x: box.x + x, y: box.y + y };
  };
  return { rotate: degrees(angle), toPage };
}

class Painter {
  private fonts = new Map<FontKey, Promise<PDFFont>>();
  private doc: PDFDocument;

  constructor(doc: PDFDocument) {
    this.doc = doc;
    doc.registerFontkit(fontkit);
  }

  private font(key: FontKey) {
    const known = this.fonts.get(key);
    if (known) return known;
    const loading = fetch(FONT_FILES[key])
      .then((response) => {
        if (!response.ok) throw new Error(t('Yazı tipleri yüklenemedi. İnternet bağlantınızı kontrol edin.'));
        return response.arrayBuffer();
      })
      .then((bytes) => this.doc.embedFont(bytes));
    this.fonts.set(key, loading);
    return loading;
  }

  async draw(page: PDFPage, item: Item) {
    const { rotate, toPage } = pageSpace(page);
    if (item.kind === 'text') {
      const font = await this.font(fontKey(item));
      item.text.split('\n').forEach((line, index) => {
        if (!line) return;
        page.drawText(line, {
          ...toPage(item.x, item.y + item.size * (BASELINE + index * LINE_HEIGHT)),
          size: item.size,
          font,
          color: toColor(item.color),
          rotate,
        });
      });
    } else if (item.kind === 'image') {
      page.drawImage(await this.image(item), {
        ...toPage(item.x, item.y + item.height),
        width: item.width,
        height: item.height,
        rotate,
      });
    } else if (item.kind === 'shape') {
      const color = toColor(item.color);
      const isFilled = item.filled && (item.type === 'rect' || item.type === 'ellipse');
      page.drawSvgPath(shapePath(item), {
        ...toPage(item.x, item.y),
        rotate,
        ...(isFilled ? { color } : { borderColor: color, borderWidth: item.stroke, borderLineCap: LineCapStyle.Round }),
      });
    } else if (item.kind === 'pen') {
      page.drawSvgPath(penPath(item), {
        ...toPage(0, 0),
        rotate,
        borderColor: toColor(item.color),
        borderWidth: item.stroke,
        borderLineCap: LineCapStyle.Round,
        ...(item.highlight && { borderOpacity: 0.45, blendMode: BlendMode.Multiply }),
      });
    }
  }

  private image({ url }: ImageItem) {
    return url.startsWith('data:image/jpeg') ? this.doc.embedJpg(url) : this.doc.embedPng(url);
  }
}

/**
 * Karalama yalnızca üstünü örtmez: sayfa resme çevrilir, altındaki yazı ve görsel dosyaya hiç
 * yazılmaz. Belge de baştan kurulur; eski dosyaya eklense silinen nesneler içinde kalırdı.
 */
async function withoutRedacted(source: PDFDocument, view: PdfView, redactions: Map<number, RedactItem[]>) {
  try {
    source.getForm().flatten(); // alan değerleri başka sayfalardan da erişilebilir kalmasın
  } catch {
    // formu olmayan veya bozuk formlu belge
  }
  const output = await PDFDocument.create();
  const pages = source.getPages();
  // Başka sayfadaki bir bağlantı karalanan sayfayı gösterebilir; kopyalanırken içeriği de gelmesin
  for (const index of redactions.keys()) {
    const { node } = pages[index];
    // Form alanının değeri, aynı gruptaki başka sayfanın alanı üzerinden de kopyalanabilir
    const annotations = node.Annots();
    for (let order = 0; order < (annotations?.size() ?? 0); order++) {
      const annotation = annotations?.lookup(order);
      if (annotation instanceof PDFDict) for (const [key] of annotation.entries()) annotation.delete(key);
    }
    for (const [key] of node.entries()) {
      if (!['Type', 'Parent', 'MediaBox'].includes(key.decodeText())) node.delete(key);
    }
    node.set(PDFName.of('Resources'), source.context.obj({}));
  }
  const kept = pages.map((_, index) => index).filter((index) => !redactions.has(index));
  const copies = await output.copyPages(source, kept);
  for (let index = 0; index < pages.length; index++) {
    const areas = redactions.get(index);
    if (!areas) {
      output.addPage(copies[kept.indexOf(index)]);
      continue;
    }
    const { canvas, size } = await drawPage(view, index, REDACT_DPI);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
    const scale = canvas.width / size.width;
    ctx.fillStyle = '#000000';
    for (const area of areas) {
      ctx.fillRect(
        Math.floor(area.x * scale),
        Math.floor(area.y * scale),
        Math.ceil(area.width * scale) + 1,
        Math.ceil(area.height * scale) + 1
      );
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
    const image = await output.embedJpg(await blob.arrayBuffer());
    output.addPage([size.width, size.height]).drawImage(image, { x: 0, y: 0, ...size });
  }
  return output;
}

export async function buildPdf(data: ArrayBuffer, view: PdfView, items: Item[]): Promise<Blob> {
  const redactions = new Map<number, RedactItem[]>();
  for (const item of items) {
    if (item.kind === 'redact') redactions.set(item.page, [...(redactions.get(item.page) ?? []), item]);
  }
  const paint = async (target: PDFDocument, list: Item[]) => {
    const painter = new Painter(target);
    const pages = target.getPages();
    for (const item of list) await painter.draw(pages[item.page], item);
  };
  let doc = await PDFDocument.load(data);
  if (redactions.size === 0) {
    await paint(doc, items);
  } else {
    // Karalamadan önce eklenen öğe de kutunun altında kalmış olabilir: önce sayfaya işlenir, sonra silinir
    const isUnder = (item: Item, index: number) =>
      items.some((other, at) => at > index && other.kind === 'redact' && other.page === item.page);
    const under = items.filter((item, index) => item.kind !== 'redact' && isUnder(item, index));
    let flatView = view;
    if (under.length > 0) {
      await paint(doc, under);
      const bytes = new Uint8Array(await doc.save());
      doc = await PDFDocument.load(bytes);
      flatView = await openView(bytes);
    }
    try {
      doc = await withoutRedacted(doc, flatView, redactions);
    } finally {
      if (flatView !== view) flatView.loadingTask.destroy();
    }
    await paint(doc, items.filter((item) => !under.includes(item)));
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

export async function createSample(): Promise<File> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all(
    [sans, sansBold].map(async (url) => doc.embedFont(await (await fetch(url)).arrayBuffer()))
  );
  const ink = rgb(0.15, 0.17, 0.2);
  const page = doc.addPage([595, 842]);
  page.drawText(t('Başvuru formu'), { x: 60, y: 760, size: 24, font: bold, color: ink });
  [t('Ad soyad'), t('Telefon'), t('E-posta'), t('Adres')].forEach((label, index) => {
    const y = 700 - index * 44;
    page.drawText(`${label}:`, { x: 60, y, size: 12, font: regular, color: ink });
    page.drawLine({ start: { x: 150, y: y - 3 }, end: { x: 535, y: y - 3 }, color: rgb(0.6, 0.63, 0.66) });
  });
  [t('Öğrenci'), t('Çalışan')].forEach((label, index) => {
    page.drawRectangle({ x: 60 + index * 130, y: 500, width: 13, height: 13, borderColor: ink, borderWidth: 1 });
    page.drawText(label, { x: 80 + index * 130, y: 502, size: 12, font: regular, color: ink });
  });
  page.drawText(t('Kimlik numarası: 12345678901'), { x: 60, y: 440, size: 12, font: regular, color: ink });
  return new File([new Uint8Array(await doc.save())], t('ornek_form.pdf'), { type: 'application/pdf' });
}
