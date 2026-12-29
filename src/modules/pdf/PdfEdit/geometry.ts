import type { Item, PenItem, Point, ShapeItem, TextItem } from './types';

export const LINE_HEIGHT = 1.2;
/** İlk satırın taban çizgisi, yazı boyunun oranı olarak */
export const BASELINE = 0.92;

const n = (value: number) => Number(value.toFixed(2));

/** Ekrandaki SVG ve PDF çıktısı aynı yolu çizer */
export function shapePath({ type, width: w, height: h, stroke }: ShapeItem): string {
  switch (type) {
    case 'rect':
      return `M0 0H${n(w)}V${n(h)}H0Z`;
    case 'ellipse': {
      const [rx, ry] = [w / 2, h / 2];
      const [cx, cy] = [rx * 0.5523, ry * 0.5523];
      return (
        `M0 ${n(ry)}C0 ${n(ry - cy)} ${n(rx - cx)} 0 ${n(rx)} 0C${n(rx + cx)} 0 ${n(w)} ${n(ry - cy)} ${n(w)} ${n(ry)}` +
        `C${n(w)} ${n(ry + cy)} ${n(rx + cx)} ${n(h)} ${n(rx)} ${n(h)}C${n(rx - cx)} ${n(h)} 0 ${n(ry + cy)} 0 ${n(ry)}Z`
      );
    }
    case 'line':
      return `M0 0L${n(w)} ${n(h)}`;
    case 'arrow': {
      const angle = Math.atan2(h, w);
      const size = Math.min(Math.hypot(w, h) * 0.6, 6 + stroke * 3);
      const wing = (turn: number) => `${n(w - size * Math.cos(angle + turn))} ${n(h - size * Math.sin(angle + turn))}`;
      return `M0 0L${n(w)} ${n(h)}M${wing(0.5)}L${n(w)} ${n(h)}L${wing(-0.5)}`;
    }
    case 'check':
      return `M0 ${n(h * 0.55)}L${n(w * 0.36)} ${n(h)}L${n(w)} 0`;
    case 'cross':
      return `M0 0L${n(w)} ${n(h)}M${n(w)} 0L0 ${n(h)}`;
  }
}

/** Elle çizilen noktalar yumuşak bir eğriye çevrilir */
export function penPath({ points }: PenItem): string {
  const [first, ...rest] = points;
  if (rest.length === 0) return `M${n(first.x)} ${n(first.y)}L${n(first.x + 0.1)} ${n(first.y)}`;
  let path = `M${n(first.x)} ${n(first.y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    path += `Q${n(a.x)} ${n(a.y)} ${n((a.x + b.x) / 2)} ${n((a.y + b.y) / 2)}`;
  }
  const last = points[points.length - 1];
  return `${path}L${n(last.x)} ${n(last.y)}`;
}

let measure: CanvasRenderingContext2D | null = null;

export const fontStack = (item: Pick<TextItem, 'font'>) =>
  item.font === 'serif' ? "'Tackla Serif', 'Times New Roman', serif" : "'Tackla Sans', Arial, sans-serif";

export function textSize(item: TextItem): { width: number; height: number } {
  measure ??= document.createElement('canvas').getContext('2d');
  const lines = item.text.split('\n');
  if (!measure) return { width: item.size * 5, height: lines.length * item.size * LINE_HEIGHT };
  // Küçük puntoda yuvarlama hatası birikmesin diye büyük ölçülüp küçültülür
  measure.font = `${item.bold ? 700 : 400} 100px ${fontStack(item)}`;
  const context = measure;
  const width = Math.max(...lines.map((line) => context.measureText(line).width));
  return { width: (width * item.size) / 100, height: lines.length * item.size * LINE_HEIGHT };
}

export function bounds(item: Item): Point & { width: number; height: number } {
  if (item.kind === 'text') return { x: item.x, y: item.y, ...textSize(item) };
  if (item.kind === 'pen') {
    const xs = item.points.map((point) => point.x);
    const ys = item.points.map((point) => point.y);
    const pad = item.stroke / 2;
    const [x, y] = [Math.min(...xs) - pad, Math.min(...ys) - pad];
    return { x, y, width: Math.max(...xs) + pad - x, height: Math.max(...ys) + pad - y };
  }
  return {
    x: Math.min(item.x, item.x + item.width),
    y: Math.min(item.y, item.y + item.height),
    width: Math.abs(item.width),
    height: Math.abs(item.height),
  };
}

export function moveBy<T extends Item>(item: T, dx: number, dy: number): T {
  if (item.kind === 'pen') {
    return { ...item, points: item.points.map((point) => ({ x: point.x + dx, y: point.y + dy })) };
  }
  return { ...item, x: item.x + dx, y: item.y + dy };
}

const isLine = (item: Item) => item.kind === 'shape' && (item.type === 'line' || item.type === 'arrow');

/** Sağ alt tutamak; resimde oran korunur */
export function resizeTo(item: Item, to: Point): Item {
  if (item.kind === 'pen') return item;
  if (item.kind === 'text') {
    const { height } = textSize(item);
    const size = item.size * ((to.y - item.y) / height);
    return { ...item, size: Math.round(Math.min(200, Math.max(6, size))) };
  }
  if (isLine(item)) return { ...item, width: to.x - item.x, height: to.y - item.y };
  const width = Math.max(4, to.x - item.x);
  if (item.kind === 'image') return { ...item, width, height: (width * item.height) / item.width };
  return { ...item, width, height: Math.max(4, to.y - item.y) };
}

/** Tutamağın yeri */
export function handleAt(item: Item): Point | null {
  if (item.kind === 'pen') return null;
  if (item.kind !== 'text' && isLine(item)) return { x: item.x + item.width, y: item.y + item.height };
  const box = bounds(item);
  return { x: box.x + box.width, y: box.y + box.height };
}
