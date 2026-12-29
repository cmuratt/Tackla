import { t } from '../../../i18n';
import type { MatteRequest, MatteResponse } from './worker';

/** Modelin eğitildiği kısa kenar */
const MODEL_EDGE = 512;
const MAX_EDGE = 4000;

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

function askWorker(worker: Worker, request: MatteRequest): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error(t('Arka plan silinemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.')));
    worker.onmessage = ({ data }: MessageEvent<MatteResponse>) => ('alpha' in data ? resolve(data.alpha) : fail());
    worker.onerror = fail;
    worker.postMessage(request, [request.pixels.buffer]);
  });
}

/** Kişiyi veya öne çıkan nesneyi saydam zeminde döner. */
export async function removeBackground(file: File, worker: Worker): Promise<HTMLCanvasElement> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
  const fit = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * fit));
  const height = Math.max(1, Math.round(image.height * fit));

  // Model 32'nin katlarını ister; çok uzun görselde bellek taşmasın diye uzun kenar sınırlanır
  const scale = Math.min(MODEL_EDGE / Math.min(width, height), 1280 / Math.max(width, height));
  const toStep = (value: number) => Math.max(32, Math.round((value * scale) / 32) * 32);
  const [w, h] = [toStep(width), toStep(height)];
  const rgba = draw(image, w, h).ctx.getImageData(0, 0, w, h).data;
  const pixels = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    for (let channel = 0; channel < 3; channel++) {
      pixels[channel * w * h + i] = rgba[i * 4 + channel] / 127.5 - 1;
    }
  }
  const modelUrl = new URL(`${import.meta.env.BASE_URL}models/modnet-fp16.onnx`, window.location.origin).href;
  const alpha = await askWorker(worker, { modelUrl, pixels, width: w, height: h });

  const mask = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) mask.data[i * 4 + 3] = Math.round(alpha[i] * 255);
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  small.getContext('2d')?.putImageData(mask, 0, 0);

  const { canvas, ctx } = draw(image, width, height);
  image.close();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(small, 0, 0, width, height);
  return canvas;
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
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
