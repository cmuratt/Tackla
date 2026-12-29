import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import type { Framing, PhotoSize, SheetId } from './types';

const DPI = 300;
const MARGIN_MM = 4;
const GAP_MM = 2;

export const SIZES: PhotoSize[] = [
  { id: '50x60', width: 50, height: 60 },
  { id: '45x60', width: 45, height: 60 },
  { id: '35x45', width: 35, height: 45 },
  { id: '51x51', width: 51, height: 51 },
];

const SHEETS: Record<SheetId, { width: number; height: number }> = {
  '10x15': { width: 100, height: 150 },
  a4: { width: 210, height: 297 },
};

export const toPx = (mm: number) => Math.round((mm / 25.4) * DPI);

/** Fotoğrafın çerçeve içindeki ölçeği ve dışarıda kalan payı */
export function placement(image: HTMLImageElement, framing: Framing, width: number, height: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * framing.zoom;
  return {
    scale,
    extraX: image.naturalWidth * scale - width,
    extraY: image.naturalHeight * scale - height,
  };
}

export function renderPhoto(canvas: HTMLCanvasElement, image: HTMLImageElement, size: PhotoSize, framing: Framing) {
  const width = toPx(size.width);
  const height = toPx(size.height);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { scale, extraX, extraY } = placement(image, framing, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    image,
    -extraX * framing.panX,
    -extraY * framing.panY,
    image.naturalWidth * scale,
    image.naturalHeight * scale
  );
}

/** Kâğıda en çok fotoğraf sığdıran yönü seçer */
export function sheetLayout(size: PhotoSize, sheet: SheetId) {
  const fit = (width: number, height: number) => ({
    width,
    height,
    cols: Math.floor((width - 2 * MARGIN_MM + GAP_MM) / (size.width + GAP_MM)),
    rows: Math.floor((height - 2 * MARGIN_MM + GAP_MM) / (size.height + GAP_MM)),
  });
  const { width, height } = SHEETS[sheet];
  const portrait = fit(width, height);
  const landscape = fit(height, width);
  return landscape.cols * landscape.rows > portrait.cols * portrait.rows ? landscape : portrait;
}

export function renderSheet(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  size: PhotoSize,
  framing: Framing,
  sheet: SheetId
) {
  const layout = sheetLayout(size, sheet);
  canvas.width = toPx(layout.width);
  canvas.height = toPx(layout.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const photo = document.createElement('canvas');
  renderPhoto(photo, image, size, framing);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const gap = toPx(GAP_MM);
  const left = Math.round((canvas.width - layout.cols * photo.width - (layout.cols - 1) * gap) / 2);
  const top = Math.round((canvas.height - layout.rows * photo.height - (layout.rows - 1) * gap) / 2);
  ctx.strokeStyle = '#b5b5b5';
  ctx.lineWidth = 2;
  for (let row = 0; row < layout.rows; row++) {
    for (let col = 0; col < layout.cols; col++) {
      const x = left + col * (photo.width + gap);
      const y = top + row * (photo.height + gap);
      ctx.drawImage(photo, x, y);
      // Kesim çizgisi fotoğrafın dışında kalır
      ctx.strokeRect(x - 1, y - 1, photo.width + 2, photo.height + 2);
    }
  }
}

/** Tarayıcı JPEG'e 72-96 DPI yazar; baskıda ölçü tutsun diye JFIF başlığı 300 DPI yapılır. */
export async function toPrintJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const isJfif = bytes[2] === 0xff && bytes[3] === 0xe0 && bytes[6] === 0x4a && bytes[7] === 0x46;
  if (isJfif) {
    bytes[13] = 1; // birim: nokta/inç
    bytes[14] = bytes[16] = DPI >> 8;
    bytes[15] = bytes[17] = DPI & 0xff;
  }
  return new Blob([bytes], { type: 'image/jpeg' });
}

export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(t('"{0}" görseli yüklenemedi.', file.name)));
    };
    image.src = url;
  });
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
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t('Örnek görsel oluşturulamadı.'));
  const ellipse = (color: string, x: number, y: number, rx: number, ry: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = '#f1f3f4';
  ctx.fillRect(0, 0, 1200, 1500);
  ellipse('#34566b', 600, 1560, 480, 420);
  ctx.fillStyle = '#d9a985';
  ctx.fillRect(510, 950, 180, 260);
  ellipse('#3a2a22', 600, 640, 290, 350);
  ellipse('#e6b894', 600, 720, 245, 320);
  ellipse('#2b2320', 510, 700, 20, 14);
  ellipse('#2b2320', 690, 700, 20, 14);
  ctx.strokeStyle = '#a5624c';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(530, 880);
  ctx.quadraticCurveTo(600, 905, 670, 880);
  ctx.stroke();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error(t('Örnek görsel oluşturulamadı.'));
  return new File([blob], t('ornek_portre.jpg'), { type: 'image/jpeg' });
}
