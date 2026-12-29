import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import { applyMatte, combine, fillHoles, normalize } from './matte';
import type { MatteRequest, MatteResponse, ModelName } from './worker';

/** Nesne modeli sabit boyut, kişi modeli 512 piksellik kısa kenar ister */
const OBJECT_EDGE = 1024;
const PERSON_EDGE = 512;
const MAX_EDGE = 4000;

const MODELS: Record<ModelName, string> = { object: 'isnet-general-q8.onnx', person: 'modnet-fp16.onnx' };

export function createMatteWorker(): Worker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
}

function draw(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return { canvas, ctx };
}

function askWorker(
  worker: Worker,
  request: Omit<MatteRequest, 'modelUrl'>,
  onDownload: (percent: number) => void
): Promise<Float32Array> {
  const modelUrl = new URL(`${import.meta.env.BASE_URL}models/${MODELS[request.model]}`, window.location.origin).href;
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error(t('Arka plan silinemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.')));
    worker.onmessage = ({ data }: MessageEvent<MatteResponse>) => {
      if ('downloaded' in data) onDownload(data.downloaded);
      else if ('alpha' in data) resolve(data.alpha);
      else fail();
    };
    worker.onerror = fail;
    worker.postMessage({ ...request, modelUrl } satisfies MatteRequest, [request.pixels.buffer]);
  });
}

/** Fotoğrafı modelin istediği boyuta getirip kanal sırasına dizer */
function toPixels(image: CanvasImageSource, width: number, height: number, normalizeValue: (value: number) => number) {
  const small = draw(image, width, height).ctx.getImageData(0, 0, width, height);
  const count = width * height;
  const pixels = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) {
      pixels[channel * count + i] = normalizeValue(small.data[i * 4 + channel] / 255);
    }
  }
  return { small, pixels };
}

function resizeMask(mask: Float32Array, width: number, height: number, toWidth: number, toHeight: number) {
  const image = new ImageData(width, height);
  for (let i = 0; i < mask.length; i++) {
    image.data[i * 4] = Math.round(mask[i] * 255);
    image.data[i * 4 + 3] = 255;
  }
  const { canvas, ctx } = draw(new OffscreenCanvas(1, 1), width, height);
  ctx.putImageData(image, 0, 0);
  const { data } = draw(canvas, toWidth, toHeight).ctx.getImageData(0, 0, toWidth, toHeight);
  return new Float32Array(toWidth * toHeight).map((_, i) => data[i * 4] / 255);
}

export interface Cutout {
  original: HTMLCanvasElement;
  canvas: HTMLCanvasElement;
}

/** Öne çıkan kişiyi veya nesneyi saydam zeminde döner. */
export async function removeBackground(
  file: File,
  worker: Worker,
  onDownload: (percent: number) => void
): Promise<Cutout> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
  const fit = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * fit));
  const height = Math.max(1, Math.round(image.height * fit));
  const { canvas: original, ctx: originalCtx } = draw(image, width, height);
  image.close();

  const { small, pixels } = toPixels(original, OBJECT_EDGE, OBJECT_EDGE, (value) => value - 0.5);
  const size = { width: OBJECT_EDGE, height: OBJECT_EDGE };
  const object = normalize(await askWorker(worker, { model: 'object', pixels, ...size }, onDownload));

  // Kişi modeli 32'nin katlarını ister; çok uzun görselde bellek taşmasın diye uzun kenar sınırlanır
  const scale = Math.min(PERSON_EDGE / Math.min(width, height), 1280 / Math.max(width, height));
  const toStep = (value: number) => Math.max(32, Math.round((value * scale) / 32) * 32);
  const [w, h] = [toStep(width), toStep(height)];
  const person = await askWorker(
    worker,
    { model: 'person', pixels: toPixels(original, w, h, (value) => value * 2 - 1).pixels, width: w, height: h },
    () => undefined
  )
    .then((mask) => resizeMask(mask, w, h, OBJECT_EDGE, OBJECT_EDGE))
    .catch(() => null); // Yardımcı modeldir, yüklenemezse asıl sonuç yine gösterilir

  const photo = originalCtx.getImageData(0, 0, width, height);
  applyMatte(photo, small, { alpha: combine(fillHoles(object, person, small), person), ...size });
  const { canvas, ctx } = draw(new OffscreenCanvas(1, 1), width, height);
  ctx.putImageData(photo, 0, 0);
  return { original, canvas };
}

export type BrushMode = 'erase' | 'restore';

/** Fırça darbesi: siler ya da özgün fotoğrafı geri boyar */
export function paint(
  { canvas, original }: Cutout,
  mode: BrushMode,
  size: number,
  from: { x: number; y: number },
  to: { x: number; y: number }
) {
  const ctx = canvas.getContext('2d');
  const pattern = mode === 'restore' ? ctx?.createPattern(original, 'no-repeat') : '#000';
  if (!ctx || !pattern) return;
  ctx.save();
  ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
  ctx.strokeStyle = pattern;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // İçe doğru kalınlaşan yarı saydam katmanlar kenarı yumuşatır
  for (const [scale, opacity] of [[1, 0.35], [0.85, 0.5], [0.7, 1]]) {
    ctx.globalAlpha = opacity;
    ctx.lineWidth = size * scale;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Renk verilmezse saydam PNG, verilirse JPG */
export async function exportCutout(cutout: HTMLCanvasElement, color: string | null): Promise<Blob> {
  let canvas = cutout;
  if (color) {
    canvas = document.createElement('canvas');
    canvas.width = cutout.width;
    canvas.height = cutout.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(cutout, 0, 0);
    }
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, color ? 'image/jpeg' : 'image/png', 0.93)
  );
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  return blob;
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
