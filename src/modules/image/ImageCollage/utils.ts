import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import type { Cell, CollageSettings, Photo } from './types';

export const MAX_PHOTOS = 12;
const LONG_EDGE = 2400;

/** n fotoğrafı olabildiğince eşit gruplara böler: (5, 2) → [2, 3] */
const split = (count: number, groups: number) =>
  Array.from({ length: groups }, (_, i) => Math.floor((count + i) / groups));

/** Düzen kimliği yön + grup sayıları: "r2-3" iki satır, ilkinde 2, ikincisinde 3 fotoğraf. */
export function layoutsFor(count: number): string[] {
  const ids: string[] = [];
  const maxGroups = Math.min(count, count > 6 ? 4 : 3);
  for (let groups = 1; groups <= maxGroups; groups++) {
    const sizes = split(count, groups);
    if (Math.max(...sizes) > 5) continue;
    const orders = sizes[0] === sizes[sizes.length - 1] ? [sizes] : [sizes, [...sizes].reverse()];
    for (const order of orders) ids.push(`r${order.join('-')}`, `c${order.join('-')}`);
  }
  if (count >= 4) ids.push(`r1-${count - 1}`, `c1-${count - 1}`);
  const seen = new Set<string>();
  return ids.filter((id) => {
    const key = JSON.stringify(cellsFor(id));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function cellsFor(layout: string): Cell[] {
  const isRow = layout[0] === 'r';
  const sizes = layout.slice(1).split('-').map(Number);
  // Tek fotoğraflı grup büyük vitrin olur
  const weights = sizes.map((size) => (size === 1 && Math.max(...sizes) > 2 ? 2 : 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const cells: Cell[] = [];
  let start = 0;
  sizes.forEach((size, group) => {
    const depth = weights[group] / total;
    for (let i = 0; i < size; i++) {
      cells.push(
        isRow ? { x: i / size, y: start, w: 1 / size, h: depth } : { x: start, y: i / size, w: depth, h: 1 / size }
      );
    }
    start += depth;
  });
  return cells;
}

export function canvasSize(ratio: CollageSettings['ratio']) {
  const [a, b] = ratio.split(':').map(Number);
  return a >= b
    ? { width: LONG_EDGE, height: Math.round((LONG_EDGE * b) / a) }
    : { width: Math.round((LONG_EDGE * a) / b), height: LONG_EDGE };
}

/** Boşluk dahil hücrenin piksel karşılığı */
export function cellRect(cell: Cell, width: number, height: number, gapPercent: number) {
  const gap = (Math.min(width, height) * gapPercent) / 100;
  return {
    x: gap / 2 + cell.x * (width - gap) + gap / 2,
    y: gap / 2 + cell.y * (height - gap) + gap / 2,
    w: cell.w * (width - gap) - gap,
    h: cell.h * (height - gap) - gap,
  };
}

/** Fotoğrafın hücreyi kaplarken dışarıda kalan payı */
export function overflow(photo: Photo, w: number, h: number) {
  const { naturalWidth: iw, naturalHeight: ih } = photo.element;
  const scale = Math.max(w / iw, h / ih);
  return { scale, extraX: iw * scale - w, extraY: ih * scale - h };
}

export function render(canvas: HTMLCanvasElement, photos: Photo[], settings: CollageSettings) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvasSize(settings.ratio);
  canvas.width = width;
  canvas.height = height;
  ctx.fillStyle = settings.background;
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  cellsFor(settings.layout).forEach((cell, index) => {
    const photo = photos[index];
    if (!photo) return;
    const { x, y, w, h } = cellRect(cell, width, height, settings.gap);
    const { scale, extraX, extraY } = overflow(photo, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, (Math.min(w, h) * settings.radius) / 100);
    ctx.clip();
    ctx.drawImage(
      photo.element,
      (extraX * photo.panX) / scale,
      (extraY * photo.panY) / scale,
      w / scale,
      h / scale,
      x,
      y,
      w,
      h
    );
    ctx.restore();
  });
}

export function loadPhoto(file: File, id: number): Promise<Photo> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const element = new Image();
    element.onload = () => resolve({ id, name: file.name, element, url, panX: 0.5, panY: 0.5 });
    element.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t('"{0}" görseli yüklenemedi.', file.name)));
    };
    element.src = url;
  });
}

export async function exportCollage(photos: Photo[], settings: CollageSettings): Promise<Blob> {
  const canvas = document.createElement('canvas');
  render(canvas, photos, settings);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.93));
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

export async function createSamples(): Promise<File[]> {
  const palettes = [
    ['#34566b', '#e9c79a', 900, 1200],
    ['#8f1419', '#f0b7a0', 1200, 800],
    ['#2f6b4f', '#d9e3b0', 1000, 1000],
    ['#6b5a34', '#f3e2b8', 1200, 900],
    ['#3d3f5c', '#c4b9d6', 800, 1200],
  ] as const;
  return Promise.all(
    palettes.map(async ([dark, light, width, height], index) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error(t('Örnek görsel oluşturulamadı.'));
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(width * 0.68, height * 0.3, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 10) ctx.lineTo(x, height * 0.62 + Math.sin(x / 140 + index * 2) * height * 0.1);
      ctx.lineTo(width, height);
      ctx.fill();
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!blob) throw new Error(t('Örnek görsel oluşturulamadı.'));
      return new File([blob], `${index + 1}.jpg`, { type: 'image/jpeg' });
    })
  );
}
