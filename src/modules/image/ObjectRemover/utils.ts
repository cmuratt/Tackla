import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import type { FillRequest, FillResponse } from './worker';

const MAX_EDGE = 4000;

export function createFillWorker(): Worker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
}

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  return { canvas, ctx };
}

export async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
  const fit = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const { canvas, ctx } = createCanvas(
    Math.max(1, Math.round(image.width * fit)),
    Math.max(1, Math.round(image.height * fit))
  );
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

function askWorker(worker: Worker, request: FillRequest): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error(t('Silme işlemi yapılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.')));
    worker.onmessage = ({ data }: MessageEvent<FillResponse>) => ('pixels' in data ? resolve(data.pixels) : fail());
    worker.onerror = fail;
    worker.postMessage(request, [request.pixels.buffer, request.mask.buffer]);
  });
}

/** Kare pencerede toplam; pencere kaydırıldığı için yarıçap süreyi etkilemez */
function boxSum(source: Float32Array, width: number, height: number, radius: number): Float32Array {
  const pass = (input: Float32Array, length: number, lines: number, step: number, lineStep: number) => {
    const output = new Float32Array(input.length);
    for (let line = 0; line < lines; line++) {
      const base = line * lineStep;
      let sum = 0;
      for (let i = 0; i < Math.min(radius, length); i++) sum += input[base + i * step];
      for (let i = 0; i < length; i++) {
        if (i + radius < length) sum += input[base + (i + radius) * step];
        if (i - radius - 1 >= 0) sum -= input[base + (i - radius - 1) * step];
        output[base + i * step] = sum;
      }
    }
    return output;
  };
  return pass(pass(source, width, height, 1, width), height, width, width, 1);
}

/** Boyanan yeri çevresine göre doldurur; hiçbir yer boyanmamışsa null döner. */
export async function fillPainted(
  photo: HTMLCanvasElement,
  painted: HTMLCanvasElement,
  worker: Worker
): Promise<HTMLCanvasElement | null> {
  const { width, height } = photo;
  const paint = painted.getContext('2d')?.getImageData(0, 0, width, height).data;
  if (!paint) return null;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (paint[(y * width + x) * 4 + 3] < 40) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;

  // Modele yalnızca boyanan yer ve çevresi gider; büyük fotoğrafta bellek ve süre kazandırır
  const margin = Math.max(256, Math.round(Math.max(right - left, bottom - top) * 0.75));
  const x0 = Math.max(0, left - margin);
  const y0 = Math.max(0, top - margin);
  const w = Math.min(width, right + margin) - x0;
  const h = Math.min(height, bottom + margin) - y0;

  const { canvas, ctx } = createCanvas(width, height);
  ctx.drawImage(photo, 0, 0);
  const area = ctx.getImageData(x0, y0, w, h);
  const count = w * h;
  const inside = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = x0 + (i % w);
    const y = y0 + Math.floor(i / w);
    inside[i] = paint[(y * width + x) * 4 + 3] < 40 ? 0 : 1;
  }
  // Fırça nesnenin kenarını tam örtmez; pay bırakılmazsa ince bir hayalet çizgi kalır
  const grow = Math.max(4, Math.round(Math.max(w, h) / 90));
  const grown = boxSum(inside, w, h, grow).map((sum) => (sum > 0.5 ? 1 : 0));
  const softness = Math.max(1, Math.floor(grow / 2));
  const windowSize = (softness * 2 + 1) ** 2;
  const blend = boxSum(grown, w, h, softness).map((sum, i) => (inside[i] ? 1 : Math.min(1, sum / windowSize)));

  const pixels = new Uint8Array(count * 3);
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) pixels[channel * count + i] = area.data[i * 4 + channel];
    mask[i] = grown[i] ? 0 : 255;
  }
  const modelUrl = new URL(`${import.meta.env.BASE_URL}models/migan-pipeline-v2.onnx`, window.location.origin).href;
  const output = await askWorker(worker, { modelUrl, pixels, mask, width: w, height: h });
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) {
      area.data[i * 4 + channel] += (output[channel * count + i] - area.data[i * 4 + channel]) * blend[i];
    }
  }
  ctx.putImageData(area, x0, y0);
  return canvas;
}

export async function downloadPhoto(photo: HTMLCanvasElement, name: string) {
  const blob = await new Promise<Blob | null>((resolve) => photo.toBlob(resolve, 'image/jpeg', 0.94));
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  announceResult(blob, name);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
