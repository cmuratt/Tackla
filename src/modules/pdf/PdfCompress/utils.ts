import {
  decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFObject, PDFRawStream, PDFRef,
  PDFStream, PDFString,
} from 'pdf-lib';
import { t } from '../../../i18n';
import type { CompressLevel, CompressResult } from './types';

const LEVELS: Record<CompressLevel, { longEdge: number; quality: number }> = {
  light: { longEdge: 2600, quality: 0.8 },
  balanced: { longEdge: 1700, quality: 0.65 },
  strong: { longEdge: 1100, quality: 0.5 },
};

const name = PDFName.of;

const numberOf = (dict: PDFDict, key: string) => {
  const value = dict.lookup(name(key));
  return value instanceof PDFNumber ? value.asNumber() : undefined;
};

interface ColorInfo {
  /** Piksel başına bayt */
  channels: 1 | 3;
  /** Paletli görselde renk tablosu, RGB */
  palette?: Uint8Array;
}

/** CMYK gibi desteklenmeyen renk uzaylarında null */
function colorsOf(dict: PDFDict): ColorInfo | null {
  const space = dict.lookup(name('ColorSpace'));
  const channels = channelsOf(space);
  if (channels) return { channels };
  if (!(space instanceof PDFArray) || space.lookup(0) !== name('Indexed') || channelsOf(space.lookup(1)) !== 3) return null;
  const table = space.lookup(3);
  let palette: Uint8Array | undefined;
  if (table instanceof PDFRawStream) palette = decodePDFRawStream(table).decode();
  else if (table instanceof PDFString || table instanceof PDFHexString) palette = table.asBytes();
  return palette ? { channels: 1, palette } : null;
}

function channelsOf(space: PDFObject | undefined): 1 | 3 | null {
  if (space === name('DeviceRGB')) return 3;
  if (space === name('DeviceGray')) return 1;
  if (!(space instanceof PDFArray)) return null;
  const kind = space.lookup(0);
  if (kind === name('CalRGB')) return 3;
  if (kind === name('CalGray')) return 1;
  if (kind !== name('ICCBased')) return null;
  const profile = space.lookup(1);
  const count = profile instanceof PDFRawStream ? numberOf(profile.dict, 'N') : undefined;
  return count === 1 || count === 3 ? count : null;
}

/** PNG satır süzgeçlerini geri alır (Flate akışlarında Predictor 10-15) */
function undoPngPredictor(data: Uint8Array, rowBytes: number, height: number, pixelBytes: number): Uint8Array | null {
  if (data.length < (rowBytes + 1) * height) return null;
  const output = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const filter = data[y * (rowBytes + 1)];
    const source = y * (rowBytes + 1) + 1;
    const row = y * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const left = x >= pixelBytes ? output[row + x - pixelBytes] : 0;
      const up = y > 0 ? output[row + x - rowBytes] : 0;
      const corner = y > 0 && x >= pixelBytes ? output[row + x - rowBytes - pixelBytes] : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        predicted = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      output[row + x] = data[source + x] + predicted;
    }
  }
  return output;
}

/** Görsel akışını çizilebilir hale getirir; desteklenmeyen türde null döner ve görsel olduğu gibi kalır. */
async function decodeImage(stream: PDFRawStream, width: number, height: number): Promise<CanvasImageSource | null> {
  const { dict } = stream;
  const colors = colorsOf(dict);
  if (!colors) return null;
  const { channels, palette } = colors;
  const filterValue = dict.lookup(name('Filter'));
  const filter = filterValue instanceof PDFArray && filterValue.size() === 1 ? filterValue.lookup(0) : filterValue;

  if (filter === name('DCTDecode')) {
    if (palette) return null;
    const blob = new Blob([new Uint8Array(stream.getContents())], { type: 'image/jpeg' });
    return createImageBitmap(blob, { imageOrientation: 'none' });
  }
  if (filter !== name('FlateDecode') || numberOf(dict, 'BitsPerComponent') !== 8) return null;

  const params = dict.lookup(name('DecodeParms'));
  const options = params instanceof PDFArray ? params.lookup(0) : params;
  const predictor = options instanceof PDFDict ? (numberOf(options, 'Predictor') ?? 1) : 1;
  let pixels: Uint8Array | null = decodePDFRawStream(stream).decode();
  if (predictor >= 10) pixels = undoPngPredictor(pixels, width * channels, height, channels);
  else if (predictor !== 1) return null;
  if (!pixels || pixels.length < width * height * channels) return null;

  const image = new ImageData(width, height);
  for (let i = 0, from = 0; i < image.data.length; i += 4, from += channels) {
    const [table, at] = palette ? [palette, pixels[from] * 3] : [pixels, from];
    const step = palette || channels === 3 ? 1 : 0;
    image.data[i] = table[at];
    image.data[i + 1] = table[at + step];
    image.data[i + 2] = table[at + 2 * step];
    image.data[i + 3] = 255;
  }
  return createImageBitmap(image);
}

function drawScaled(source: CanvasImageSource, width: number, height: number, longEdge: number) {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (source instanceof ImageBitmap) source.close();
  return { canvas, ctx };
}

async function shrinkImage(stream: PDFRawStream, level: CompressLevel): Promise<PDFRawStream | null> {
  const { dict } = stream;
  const width = numberOf(dict, 'Width');
  const height = numberOf(dict, 'Height');
  if (!width || !height || width * height < 10_000) return null;
  // Maske, renk anahtarı veya özel renk eşlemesi olan görsellere dokunulmaz
  if (dict.has(name('ImageMask')) || dict.has(name('Decode')) || dict.lookup(name('Mask')) instanceof PDFArray) return null;

  const source = await decodeImage(stream, width, height);
  if (!source) return null;
  const { longEdge, quality } = LEVELS[level];
  const drawn = drawScaled(source, width, height, longEdge);
  if (!drawn) return null;
  const { canvas } = drawn;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob || blob.size >= stream.getContents().length * 0.95) return null;

  const next = dict.clone();
  next.set(name('Width'), PDFNumber.of(canvas.width));
  next.set(name('Height'), PDFNumber.of(canvas.height));
  next.set(name('Filter'), name('DCTDecode'));
  next.set(name('ColorSpace'), name('DeviceRGB'));
  next.set(name('BitsPerComponent'), PDFNumber.of(8));
  next.delete(name('DecodeParms'));
  return PDFRawStream.of(next, new Uint8Array(await blob.arrayBuffer()));
}

/** Saydamlık maskesi kayıpsız kalır, yalnızca gereksiz büyükse küçültülür: JPEG kenarları kirletir. */
async function shrinkMask(doc: PDFDocument, stream: PDFRawStream, level: CompressLevel): Promise<PDFRawStream | null> {
  const { dict } = stream;
  const width = numberOf(dict, 'Width');
  const height = numberOf(dict, 'Height');
  if (!width || !height || dict.has(name('ImageMask')) || dict.has(name('Decode')) || dict.has(name('Matte'))) return null;
  const { longEdge } = LEVELS[level];
  if (Math.max(width, height) <= longEdge || colorsOf(dict)?.channels !== 1) return null;
  const source = await decodeImage(stream, width, height);
  const drawn = source && drawScaled(source, width, height, longEdge);
  if (!drawn) return null;
  const { canvas, ctx } = drawn;
  const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const gray = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < gray.length; i++) gray[i] = rgba[i * 4];
  const next = doc.context.flateStream(gray);
  if (next.getContents().length >= stream.getContents().length) return null;
  for (const [key, value] of dict.entries()) {
    if (!['Filter', 'DecodeParms', 'Length', 'Width', 'Height'].some((skip) => key === name(skip))) next.dict.set(key, value);
  }
  next.dict.set(name('Width'), PDFNumber.of(canvas.width));
  next.dict.set(name('Height'), PDFNumber.of(canvas.height));
  return next;
}

/** Bir nesnenin gösterdiği diğer nesneler */
function forEachRef(object: PDFObject, visit: (ref: PDFRef) => void) {
  if (object instanceof PDFRef) visit(object);
  else if (object instanceof PDFArray) object.asArray().forEach((item) => forEachRef(item, visit));
  else if (object instanceof PDFDict) object.values().forEach((item) => forEachRef(item, visit));
  else if (object instanceof PDFStream) forEachRef(object.dict, visit);
}

/** Düzenlenen PDF'lerde eski sürümler dosyada kalır; hiçbir yerden gösterilmeyenler atılır. */
function dropUnused(doc: PDFDocument) {
  const { context } = doc;
  const { Root, Info } = context.trailerInfo;
  const seen = new Set<PDFRef>();
  const queue: PDFRef[] = [];
  const visit = (ref: PDFRef) => {
    if (seen.has(ref)) return;
    seen.add(ref);
    queue.push(ref);
  };
  for (const start of [Root, Info]) if (start) forEachRef(start, visit);
  for (let ref = queue.pop(); ref; ref = queue.pop()) {
    const object = context.lookup(ref);
    if (object) forEachRef(object, visit);
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!seen.has(ref)) context.delete(ref);
}

/** Birleştirilmiş PDF'lerde aynı yazı tipi ve logo defalarca gömülüdür; tek kopyaya indirilir. */
async function mergeDuplicates(doc: PDFDocument) {
  const { context } = doc;
  const first = new Map<string, PDFRef>();
  const replaced = new Map<PDFRef, PDFRef>();
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || object.getContents().length < 512) continue;
    const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(object.getContents()));
    const key = `${object.dict.toString()}|${new Uint8Array(digest).join(',')}`;
    const original = first.get(key);
    if (original) replaced.set(ref, original);
    else first.set(key, ref);
  }
  if (replaced.size === 0) return;
  const relink = (object: PDFObject) => {
    if (object instanceof PDFArray) {
      object.asArray().forEach((item, index) => {
        const target = item instanceof PDFRef ? replaced.get(item) : undefined;
        if (target) object.set(index, target);
        else relink(item);
      });
    } else if (object instanceof PDFDict) {
      for (const [key, value] of object.entries()) {
        const target = value instanceof PDFRef ? replaced.get(value) : undefined;
        if (target) object.set(key, target);
        else relink(value);
      }
    } else if (object instanceof PDFStream) relink(object.dict);
  };
  for (const [, object] of context.enumerateIndirectObjects()) relink(object);
  for (const ref of replaced.keys()) context.delete(ref);
}

/** Sıkıştırılmadan bırakılmış akışlar */
function deflatePlain(doc: PDFDocument) {
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || object.dict.has(name('Filter')) || object.getContents().length < 200) continue;
    const next = doc.context.flateStream(object.getContents());
    if (next.getContents().length >= object.getContents().length) continue;
    for (const [key, value] of object.dict.entries()) if (key !== name('Length')) next.dict.set(key, value);
    doc.context.assign(ref, next);
  }
}

export async function compressPdf(
  file: File,
  level: CompressLevel,
  onProgress: (done: number, total: number) => void
): Promise<CompressResult> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    doc.getPageCount(); // Kökü bozuk dosya ancak sayfalara bakınca hata verir
  } catch (err) {
    const isEncrypted = (err as Error).message.includes('encrypted');
    throw new Error(
      isEncrypted ? t('"{0}" parola korumalı. Önce PDF Parolası aracıyla parolasını kaldırın.', file.name) : t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name),
      { cause: err }
    );
  }

  dropUnused(doc);
  await mergeDuplicates(doc);
  deflatePlain(doc);

  const objects = doc.context.enumerateIndirectObjects();
  // Saydamlık maskeleri de görsel kaydıdır; JPEG'e çevrilirse kenarlar bozulur
  const masks = new Set<PDFRef>();
  const images: [PDFRef, PDFRawStream][] = [];
  for (const [ref, object] of objects) {
    if (!(object instanceof PDFRawStream) || object.dict.lookup(name('Subtype')) !== name('Image')) continue;
    images.push([ref, object]);
    for (const key of ['SMask', 'Mask']) {
      const mask = object.dict.get(name(key));
      if (mask instanceof PDFRef) masks.add(mask);
    }
  }

  let shrunk = 0;
  for (let i = 0; i < images.length; i++) {
    onProgress(i, images.length);
    const [ref, stream] = images[i];
    try {
      const next = masks.has(ref) ? await shrinkMask(doc, stream, level) : await shrinkImage(stream, level);
      if (next) {
        doc.context.assign(ref, next);
        shrunk++;
      }
    } catch {
      // Çözülemeyen görsel olduğu gibi kalır
    }
  }
  const bytes = await doc.save({ useObjectStreams: true });
  return { blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), images: shrunk };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
