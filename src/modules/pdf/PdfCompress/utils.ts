import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef } from 'pdf-lib';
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

/** Renk kanalı sayısı; CMYK ve paletli görsellerde null */
function channelsOf(dict: PDFDict): 1 | 3 | null {
  const space = dict.lookup(name('ColorSpace'));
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
  const channels = channelsOf(dict);
  if (!channels) return null;
  const filterValue = dict.lookup(name('Filter'));
  const filter = filterValue instanceof PDFArray && filterValue.size() === 1 ? filterValue.lookup(0) : filterValue;

  if (filter === name('DCTDecode')) {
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
    image.data[i] = pixels[from];
    image.data[i + 1] = pixels[channels === 3 ? from + 1 : from];
    image.data[i + 2] = pixels[channels === 3 ? from + 2 : from];
    image.data[i + 3] = 255;
  }
  return createImageBitmap(image);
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
  const scale = Math.min(1, longEdge / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (source instanceof ImageBitmap) source.close();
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

export async function compressPdf(
  file: File,
  level: CompressLevel,
  onProgress: (done: number, total: number) => void
): Promise<CompressResult> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
  } catch (err) {
    const isEncrypted = (err as Error).message.includes('encrypted');
    throw new Error(
      isEncrypted ? t('"{0}" parola korumalı, açılamadı.', file.name) : t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name),
      { cause: err }
    );
  }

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
    if (masks.has(ref)) continue;
    try {
      const next = await shrinkImage(stream, level);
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
