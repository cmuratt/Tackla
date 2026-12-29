import { announceResult } from '../../../config/result';
import { t } from '../../../i18n';
import type { FontId, LoadedImage, TextLayer } from './types';

export const FONTS: Record<FontId, { label: string; family: string }> = {
  sans: { label: 'Archivo', family: '"Archivo Variable", system-ui, sans-serif' },
  impact: { label: 'Impact', family: 'Impact, "Arial Narrow Bold", "Archivo Variable", sans-serif' },
  serif: { label: 'Georgia', family: 'Georgia, "Times New Roman", serif' },
  mono: { label: 'Mono', family: 'ui-monospace, Consolas, monospace' },
};

const LINE_HEIGHT = 1.15;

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

function setFont(ctx: CanvasRenderingContext2D, layer: TextLayer): number {
  const { width, height } = ctx.canvas;
  const px = Math.max(4, (Math.min(width, height) * layer.size) / 100);
  ctx.font = `${layer.bold ? 800 : 500} ${px}px ${FONTS[layer.font].family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  return px;
}

/** Yazının kapladığı alan (döndürülmemiş haliyle). */
function measure(ctx: CanvasRenderingContext2D, layer: TextLayer) {
  const px = setFont(ctx, layer);
  const lines = layer.text.split('\n');
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width), px);
  return { px, lines, width, height: lines.length * px * LINE_HEIGHT };
}

function drawLines(ctx: CanvasRenderingContext2D, layer: TextLayer, lines: string[], px: number) {
  lines.forEach((line, index) => {
    const y = (index - (lines.length - 1) / 2) * px * LINE_HEIGHT;
    if (layer.outline) {
      // Açık yazıya koyu, koyu yazıya açık kontur
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(layer.color.slice(i, i + 2), 16));
      ctx.strokeStyle = r * 0.3 + g * 0.59 + b * 0.11 > 128 ? '#000000' : '#ffffff';
      ctx.lineWidth = px * 0.14;
      ctx.lineJoin = 'round';
      ctx.strokeText(line, 0, y);
    }
    ctx.fillStyle = layer.color;
    ctx.fillText(line, 0, y);
  });
}

export function render(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  layers: TextLayer[],
  selectedId: number | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  ctx.drawImage(image, 0, 0);

  for (const layer of layers) {
    const { px, lines, width, height } = measure(ctx, layer);
    const angle = (layer.rotation * Math.PI) / 180;
    ctx.save();
    ctx.globalAlpha = layer.opacity / 100;
    if (layer.tile) {
      const reach = Math.hypot(canvas.width, canvas.height) / 2;
      const stepX = width + px * 2;
      const stepY = height + px * 2;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(angle);
      for (let row = -Math.ceil(reach / stepY); row * stepY <= reach; row++) {
        for (let col = -Math.ceil(reach / stepX) - 1; col * stepX <= reach; col++) {
          ctx.save();
          ctx.translate((col + (row % 2 ? 0.5 : 0)) * stepX, row * stepY);
          drawLines(ctx, layer, lines, px);
          ctx.restore();
        }
      }
    } else {
      ctx.translate(layer.x * canvas.width, layer.y * canvas.height);
      ctx.rotate(angle);
      drawLines(ctx, layer, lines, px);
      if (layer.id === selectedId) {
        const unit = Math.max(canvas.width, canvas.height) / 600;
        const pad = unit * 6;
        ctx.globalAlpha = 1;
        ctx.setLineDash([unit * 6, unit * 4]);
        ctx.lineWidth = unit * 1.5;
        for (const [color, offset] of [['#ffffff', 0], ['#1c2226', unit * 5]] as const) {
          ctx.strokeStyle = color;
          ctx.lineDashOffset = offset;
          ctx.strokeRect(-width / 2 - pad, -height / 2 - pad, width + pad * 2, height + pad * 2);
        }
      }
    }
    ctx.restore();
  }
}

/** Noktadaki en üst yazı. Koordinatlar canvas pikselidir. */
export function hitTest(canvas: HTMLCanvasElement, layers: TextLayer[], px: number, py: number): TextLayer | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  for (const layer of [...layers].reverse()) {
    if (layer.tile) continue;
    const { width, height, px: size } = measure(ctx, layer);
    const angle = (-layer.rotation * Math.PI) / 180;
    const dx = px - layer.x * canvas.width;
    const dy = py - layer.y * canvas.height;
    const lx = dx * Math.cos(angle) - dy * Math.sin(angle);
    const ly = dx * Math.sin(angle) + dy * Math.cos(angle);
    if (Math.abs(lx) <= width / 2 + size * 0.3 && Math.abs(ly) <= height / 2 + size * 0.3) return layer;
  }
  return null;
}

export async function exportImage(image: LoadedImage, layers: TextLayer[]): Promise<{ blob: Blob; name: string }> {
  const canvas = document.createElement('canvas');
  render(canvas, image.element, layers, null);
  const type = ['image/jpeg', 'image/webp'].includes(image.type) ? image.type : 'image/png';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
  const base = image.name.replace(/\.[^.]+$/, '');
  const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
  return { blob, name: `${base}_${t('yazili')}.${ext}` };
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
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t('Örnek görsel oluşturulamadı.'));
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, '#5b8fb0');
  sky.addColorStop(1, '#f2d9b8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1200, 800);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(860, 300, 70, 0, Math.PI * 2);
  ctx.fill();
  [
    ['#7c93a3', 470, 90],
    ['#4d6675', 560, 70],
    ['#2c4350', 660, 50],
  ].forEach(([color, base, amp], i) => {
    ctx.fillStyle = color as string;
    ctx.beginPath();
    ctx.moveTo(0, 800);
    for (let x = 0; x <= 1200; x += 10) {
      ctx.lineTo(x, (base as number) + Math.sin(x / (110 - i * 20) + i * 2) * (amp as number) * Math.cos(x / 400));
    }
    ctx.lineTo(1200, 800);
    ctx.fill();
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error(t('Örnek görsel oluşturulamadı.'));
  return new File([blob], t('ornek_manzara.jpg'), { type: 'image/jpeg' });
}
