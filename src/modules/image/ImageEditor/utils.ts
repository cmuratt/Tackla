import { announceResult } from '../../../config/result';
import type { PixelCrop } from 'react-image-crop';
import type { Adjustments, EditorSettings, AspectRatioOption, OriginalImageInfo } from './types';
import { t } from '../../../i18n';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getNumericAspectRatio(option: AspectRatioOption): number | undefined {
  switch (option) {
    case '1:1':
      return 1;
    case '16:9':
      return 16 / 9;
    case '4:3':
      return 4 / 3;
    case '9:16':
      return 9 / 16;
    case 'free':
    default:
      return undefined;
  }
}

/**
 * Loads an image file and extracts its natural dimensions, aspect ratio, and object URL.
 */
export function loadOriginalImage(file: File): Promise<OriginalImageInfo> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const width = img.naturalWidth || 800;
      const height = img.naturalHeight || 600;
      resolve({
        name: file.name,
        size: file.size,
        width,
        height,
        aspectRatio: width / height,
        url,
        type: file.type || 'image/png',
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t('"{0}" görseli yüklenemedi.', file.name)));
    };

    img.src = url;
  });
}

export const NO_ADJUSTMENTS: Adjustments = { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };

/** Safari ctx.filter desteklemediği için pikseller elle işlenir. */
function applyAdjustments(ctx: CanvasRenderingContext2D, settings: Adjustments) {
  const { brightness, contrast, saturation, warmth } = settings;
  if (!brightness && !contrast && !saturation && !warmth) return;

  const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const data = image.data;
  const gain = 1 + brightness / 125;
  const slope = contrast >= 0 ? 1 + contrast / 80 : 1 + contrast / 125;
  const tone = (shift: number) =>
    Float32Array.from({ length: 256 }, (_, v) => (v * gain - 128) * slope + 128 + shift);
  const red = tone(warmth * 0.35);
  const green = tone(warmth * 0.08);
  const blue = tone(-warmth * 0.35);
  const mix = saturation >= 0 ? 1 + saturation / 70 : 1 + saturation / 100;

  for (let i = 0; i < data.length; i += 4) {
    // Önce doygunluk: -100'de siyah beyaz, sıcaklık bunun üzerine renk katabilir
    const luma = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
    const r = luma + (data[i] - luma) * mix;
    const g = luma + (data[i + 1] - luma) * mix;
    const b = luma + (data[i + 2] - luma) * mix;
    data[i] = red[Math.min(255, Math.max(0, Math.round(r)))];
    data[i + 1] = green[Math.min(255, Math.max(0, Math.round(g)))];
    data[i + 2] = blue[Math.min(255, Math.max(0, Math.round(b)))];
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * Renders the final cropped, rotated, flipped, and resized image onto an HTML Canvas.
 */
export function renderProcessedCanvas(
  image: HTMLImageElement,
  settings: EditorSettings,
  crop?: PixelCrop
): HTMLCanvasElement {
  // 1. Determine crop bounding box on the original natural image
  const cropX = crop && crop.width > 0 ? Math.max(0, Math.round(crop.x)) : 0;
  const cropY = crop && crop.height > 0 ? Math.max(0, Math.round(crop.y)) : 0;
  const cropW =
    crop && crop.width > 0
      ? Math.min(image.naturalWidth - cropX, Math.round(crop.width))
      : image.naturalWidth;
  const cropH =
    crop && crop.height > 0
      ? Math.min(image.naturalHeight - cropY, Math.round(crop.height))
      : image.naturalHeight;

  // 2. Crop into an intermediate canvas
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = Math.max(1, cropW);
  cropCanvas.height = Math.max(1, cropH);
  const cropCtx = cropCanvas.getContext('2d');
  if (!cropCtx) throw new Error(t('Canvas render context oluşturulamadı.'));

  cropCtx.imageSmoothingEnabled = true;
  cropCtx.imageSmoothingQuality = 'high';
  cropCtx.drawImage(image, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  // 3. Final Canvas: account for 90° or 270° rotation swapping width/height
  const isRotated90 = settings.rotation === 90 || settings.rotation === 270;
  const finalWidth = Math.max(1, isRotated90 ? settings.targetHeight : settings.targetWidth);
  const finalHeight = Math.max(1, isRotated90 ? settings.targetWidth : settings.targetHeight);

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = finalWidth;
  finalCanvas.height = finalHeight;
  const ctx = finalCanvas.getContext('2d');
  if (!ctx) throw new Error(t('Hedef canvas oluşturulamadı.'));

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // White background if output is JPEG to prevent transparent alpha rendering black
  if (settings.outputFormat === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, finalWidth, finalHeight);
  }

  ctx.save();
  ctx.translate(finalWidth / 2, finalHeight / 2);
  ctx.rotate((settings.rotation * Math.PI) / 180);
  ctx.scale(settings.flipH ? -1 : 1, settings.flipV ? -1 : 1);

  // Draw intermediate crop scaled to target dimensions
  ctx.drawImage(
    cropCanvas,
    -settings.targetWidth / 2,
    -settings.targetHeight / 2,
    settings.targetWidth,
    settings.targetHeight
  );
  ctx.restore();

  applyAdjustments(ctx, settings);
  return finalCanvas;
}

/**
 * Exports the processed canvas to a downloadable Blob.
 */
export async function exportEditedImage(
  image: HTMLImageElement,
  settings: EditorSettings,
  originalType: string,
  crop?: PixelCrop
): Promise<{ blob: Blob; url: string; size: number }> {
  const canvas = renderProcessedCanvas(image, settings, crop);

  let mimeType = 'image/png';
  if (settings.outputFormat === 'jpeg') {
    mimeType = 'image/jpeg';
  } else if (settings.outputFormat === 'webp') {
    mimeType = 'image/webp';
  } else if (settings.outputFormat === 'original') {
    mimeType = originalType || 'image/png';
  }

  const qualityFactor =
    mimeType === 'image/png' ? undefined : Math.max(0.1, Math.min(1, settings.quality / 100));

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(t('Görsel dışa aktarılamadı.')));
          return;
        }
        const url = URL.createObjectURL(blob);
        resolve({
          blob,
          url,
          size: blob.size,
        });
      },
      mimeType,
      qualityFactor
    );
  });
}

/** Tarayıcının yazamadığı tür PNG çıkar; uzantı dosyanın gerçek türünü söyler */
export function outputName(name: string, blob: Blob): string {
  const base = name.replace(/\.[^.]+$/, '');
  return `${base}_edited.${blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1] || 'png'}`;
}

/**
 * Creates an attractive sample demo image on an HTML canvas for instant testing.
 */
export async function createSampleImage(): Promise<{ file: File; info: OriginalImageInfo }> {
  const w = 1600;
  const h = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context could not be created');

  // Rich gradient background
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#312e81');
  grad.addColorStop(0.5, '#4f46e5');
  grad.addColorStop(1, '#9333ea');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Decorative grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Geometric center elements
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.roundRect(150, 150, w - 300, h - 300, 36);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Circle decorative accent
  ctx.beginPath();
  ctx.arc(w / 2, h / 2 - 60, 120, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  // Texts
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(t('Tackla Görsel Düzenleyici'), w / 2, h / 2 - 60);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '26px sans-serif';
  ctx.fillText(t('Kırpma, Boyutlandırma & Döndürme Demo Belgesi'), w / 2, h / 2 + 15);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.font = '20px monospace';
  ctx.fillText(t('Orijinal Çözünürlük: 1600 × 1000 px (16:10)'), w / 2, h / 2 + 75);

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) throw new Error(t('Örnek görsel oluşturulamadı.'));

  const file = new File([blob], t('tackla_ornek_gorsel_1600x1000.png'), { type: 'image/png' });
  const url = URL.createObjectURL(blob);

  return {
    file,
    info: {
      name: file.name,
      size: blob.size,
      width: w,
      height: h,
      aspectRatio: w / h,
      url,
      type: 'image/png',
    },
  };
}

/**
 * Triggers a browser download for a given Blob.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  announceResult(blob, filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
