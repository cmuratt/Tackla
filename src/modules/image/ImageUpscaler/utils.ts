import { t } from '../../../i18n';
import type { TileRequest, TileResponse } from './worker';

export type Factor = '2' | '4';

const MODEL_SCALE = 4;
const TILE = 192;
/** Parçalar birbirine bindirilir, yoksa birleşim yerleri çizgi olarak görünür */
const PAD = 12;
/** 4 kat sonuç ~24 megapiksel olur; üstü telefon tarayıcılarında açılmaz */
export const MAX_PIXELS = 1_500_000;

export function createUpscaleWorker(): Worker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
}

/** Önizlemede büyütülen parçanın kenarı; en çok dört model adımı sürer */
const PREVIEW_EDGE = 320;

export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Tıklanan noktanın (0-1) çevresindeki önizleme parçası, görselin içinde kalır */
export function previewCrop(image: ImageBitmap, centerX: number, centerY: number): Crop {
  const width = Math.min(PREVIEW_EDGE, image.width);
  const height = Math.min(Math.round(PREVIEW_EDGE * 0.75), image.height);
  const place = (center: number, total: number, size: number) =>
    Math.round(Math.max(0, Math.min(total - size, center * total - size / 2)));
  return { x: place(centerX, image.width, width), y: place(centerY, image.height, height), width, height };
}

/** Özgün parçanın kendisi; büyütülmüş haliyle yan yana gösterilir */
export async function cropImage(image: ImageBitmap, crop: Crop): Promise<{ bitmap: ImageBitmap; blob: Blob }> {
  const bitmap = await createImageBitmap(image, crop.x, crop.y, crop.width, crop.height);
  const ctx = context(crop.width, crop.height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, crop.width, crop.height);
  ctx.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => ctx.canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  return { bitmap, blob };
}

export async function loadImage(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
}

function askWorker(worker: Worker, request: TileRequest): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error(t('Fotoğraf büyütülemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.')));
    worker.onmessage = ({ data }: MessageEvent<TileResponse>) => ('pixels' in data ? resolve(data.pixels) : fail());
    worker.onerror = fail;
    worker.postMessage(request, [request.pixels.buffer]);
  });
}

function context(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  return ctx;
}

/** Sonuç her zaman JPG'dir; saydam alanlar beyaz olur. */
export async function upscale(
  image: ImageBitmap,
  factor: Factor,
  worker: Worker,
  onProgress: (percent: number) => void
): Promise<Blob> {
  const { width, height } = image;
  const scale = Number(factor);
  const source = context(width, height);
  source.fillStyle = '#ffffff';
  source.fillRect(0, 0, width, height);
  source.drawImage(image, 0, 0);

  const target = context(width * scale, height * scale);
  target.imageSmoothingQuality = 'high';
  const modelUrl = new URL(`${import.meta.env.BASE_URL}models/realesr-general-x4v3.onnx`, window.location.origin).href;
  const total = Math.ceil(width / TILE) * Math.ceil(height / TILE);
  let done = 0;

  for (let y = 0; y < height; y += TILE) {
    for (let x = 0; x < width; x += TILE) {
      const left = Math.max(0, x - PAD);
      const top = Math.max(0, y - PAD);
      const w = Math.min(width, x + TILE + PAD) - left;
      const h = Math.min(height, y + TILE + PAD) - top;
      const rgba = source.getImageData(left, top, w, h).data;
      const pixels = new Float32Array(w * h * 3);
      for (let i = 0; i < w * h; i++) {
        for (let channel = 0; channel < 3; channel++) pixels[channel * w * h + i] = rgba[i * 4 + channel] / 255;
      }
      const output = await askWorker(worker, { modelUrl, pixels, width: w, height: h });

      const [bigW, bigH] = [w * MODEL_SCALE, h * MODEL_SCALE];
      const big = new ImageData(bigW, bigH);
      for (let i = 0; i < bigW * bigH; i++) {
        for (let channel = 0; channel < 3; channel++) {
          big.data[i * 4 + channel] = output[channel * bigW * bigH + i] * 255;
        }
        big.data[i * 4 + 3] = 255;
      }
      const tile = context(bigW, bigH);
      tile.putImageData(big, 0, 0);
      const innerW = Math.min(TILE, width - x);
      const innerH = Math.min(TILE, height - y);
      target.drawImage(
        tile.canvas,
        (x - left) * MODEL_SCALE,
        (y - top) * MODEL_SCALE,
        innerW * MODEL_SCALE,
        innerH * MODEL_SCALE,
        x * scale,
        y * scale,
        innerW * scale,
        innerH * scale
      );
      done += 1;
      onProgress(Math.round((done / total) * 100));
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => target.canvas.toBlob(resolve, 'image/jpeg', 0.93));
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  return blob;
}
