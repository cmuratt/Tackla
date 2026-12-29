import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import type { LoadedImage, Region } from './types';

export function loadImage(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const element = new Image();
    element.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ name: file.name, type: file.type, element });
    };
    element.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t('"{0}" görseli yüklenemedi.', file.name)));
    };
    element.src = url;
  });
}

function scaled(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

function drawRegion(ctx: CanvasRenderingContext2D, image: HTMLImageElement, region: Region) {
  const { width, height } = ctx.canvas;
  const x = region.x * width;
  const y = region.y * height;
  const w = region.w * width;
  const h = region.h * height;
  if (w < 1 || h < 1) return;

  ctx.save();
  ctx.beginPath();
  if (region.shape === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else ctx.rect(x, y, w, h);
  ctx.clip();

  if (region.mode === 'solid') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(x, y, w, h);
  } else {
    // Blok boyu alana oranlı: güç arttıkça alan daha az kareyle temsil edilir.
    // Safari ctx.filter desteklemediği için bulanıklık da küçültüp büyüterek yapılır.
    const blocks = 26 - region.strength * 2.2;
    const block = Math.max(w, h) / blocks;
    let small = scaled(image, x, y, w, h, Math.max(w / 4, w / block), Math.max(h / 4, h / block));
    small = scaled(small, 0, 0, small.width, small.height, Math.ceil(w / block), Math.ceil(h / block));
    if (region.mode === 'pixelate') {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, x, y, w, h);
    } else {
      let current = small;
      while (current.width < w / 2 && current.height < h / 2) {
        current = scaled(current, 0, 0, current.width, current.height, current.width * 2, current.height * 2);
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(current, x, y, w, h);
    }
  }
  ctx.restore();
}

export function render(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  regions: Region[],
  selectedId: number | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  ctx.drawImage(image, 0, 0);
  for (const region of regions) drawRegion(ctx, image, region);

  const active = regions.find((region) => region.id === selectedId);
  if (!active) return;
  const unit = Math.max(canvas.width, canvas.height) / 600;
  const [x, y, w, h] = [active.x * canvas.width, active.y * canvas.height, active.w * canvas.width, active.h * canvas.height];
  ctx.lineWidth = unit * 1.5;
  ctx.setLineDash([unit * 6, unit * 4]);
  for (const [color, offset] of [['#ffffff', 0], ['#1c2226', unit * 5]] as const) {
    ctx.strokeStyle = color;
    ctx.lineDashOffset = offset;
    ctx.strokeRect(x, y, w, h);
  }
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1c2226';
  ctx.beginPath();
  ctx.arc(x + w, y + h, unit * 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export async function exportImage(image: LoadedImage, regions: Region[]): Promise<{ blob: Blob; name: string }> {
  const canvas = document.createElement('canvas');
  render(canvas, image.element, regions, null);
  const type = ['image/jpeg', 'image/webp'].includes(image.type) ? image.type : 'image/png';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
  return { blob, name: `${image.name.replace(/\.[^.]+$/, '')}_${t('gizli')}.${ext}` };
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

/** Örnek: üzerinde kişisel bilgi bulunan hayali bir kart. */
export async function createSample(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t('Örnek görsel oluşturulamadı.'));
  ctx.fillStyle = '#c9d2d6';
  ctx.fillRect(0, 0, 1200, 760);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(120, 100, 960, 560);
  ctx.fillStyle = '#8f1419';
  ctx.fillRect(120, 100, 960, 90);
  ctx.fillStyle = '#e2b48f';
  ctx.fillRect(180, 250, 240, 300);
  ctx.fillStyle = '#4b3527';
  ctx.beginPath();
  ctx.arc(300, 350, 90, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f3cfae';
  ctx.beginPath();
  ctx.ellipse(300, 385, 72, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2226';
  for (const x of [272, 328]) {
    ctx.beginPath();
    ctx.arc(x, 375, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '600 40px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(t('ÖRNEK KART'), 180, 160);
  ctx.fillStyle = '#1c2226';
  ctx.fillText('Deniz Örnek', 480, 310);
  ctx.fillText('No: 1234 5678 90', 480, 390);
  ctx.fillText('0555 000 00 00', 480, 470);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error(t('Örnek görsel oluşturulamadı.'));
  return new File([blob], t('ornek_kart.png'), { type: 'image/png' });
}
