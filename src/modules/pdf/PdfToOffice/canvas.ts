import type { Box, Figure } from './types';

const hex = (value: number) => ((value >> 16) & 255).toString(16).padStart(2, '0') + (value & 0xffff).toString(16).padStart(4, '0');

/** Çizilmiş sayfadan renk okur ve bölge keser. PDF'teki renk uzayları ve saydamlık böyle kendiliğinden çözülür. */
export class PageImage {
  private readonly canvas: HTMLCanvasElement;
  private readonly scale: number;
  private readonly pixels: ImageData;

  constructor(canvas: HTMLCanvasElement, scale: number) {
    this.canvas = canvas;
    this.scale = scale;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas');
    this.pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }

  private area(box: Box) {
    const { width, height } = this.canvas;
    const left = Math.max(0, Math.min(width - 1, Math.floor(box.left * this.scale)));
    const top = Math.max(0, Math.min(height - 1, Math.floor(box.top * this.scale)));
    return {
      left,
      top,
      right: Math.max(left + 1, Math.min(width, Math.ceil(box.right * this.scale))),
      bottom: Math.max(top + 1, Math.min(height, Math.ceil(box.bottom * this.scale))),
    };
  }

  /** Bölgenin zemin rengi ve ona en uzak (yazı) rengi */
  colors(box: Box): { back: string; ink: string | undefined } {
    const { left, top, right, bottom } = this.area(box);
    const { data, width } = this.pixels;
    const step = Math.max(1, Math.floor(Math.sqrt(((right - left) * (bottom - top)) / 4000)));
    const counts = new Map<number, number>();
    for (let y = top; y < bottom; y += step) {
      for (let x = left; x < right; x += step) {
        const i = (y * width + x) * 4;
        const value = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
    }
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const back = ranked[0][0];
    let ink: number | undefined;
    let best = 90;
    for (const [value] of ranked) {
      const distance =
        Math.abs((value >> 16) - (back >> 16)) +
        Math.abs(((value >> 8) & 255) - ((back >> 8) & 255)) +
        Math.abs((value & 255) - (back & 255));
      if (distance > best) {
        best = distance;
        ink = value;
      }
    }
    return { back: hex(back), ink: ink === undefined ? undefined : hex(ink) };
  }

  async crop(box: Box): Promise<Figure> {
    const { left, top, right, bottom } = this.area(box);
    const part = document.createElement('canvas');
    part.width = right - left;
    part.height = bottom - top;
    part.getContext('2d')?.drawImage(this.canvas, left, top, part.width, part.height, 0, 0, part.width, part.height);
    const encode = (type: string) => new Promise<Blob | null>((resolve) => part.toBlob(resolve, type, 0.9));
    let blob = await encode('image/png');
    let type: Figure['type'] = 'png';
    if (blob && blob.size > 300_000) {
      blob = (await encode('image/jpeg')) ?? blob;
      type = 'jpg';
    }
    if (!blob) throw new Error('canvas');
    return { kind: 'figure', box, type, data: new Uint8Array(await blob.arrayBuffer()) };
  }
}
