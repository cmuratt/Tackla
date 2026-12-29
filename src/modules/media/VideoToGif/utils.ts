import { t } from '../../../i18n';
import { createColorMapper, MAX_COLORS } from './palette';

export const MAX_SECONDS = 20;

/** Ortak palet bu kadar kareden ve pikselden çıkarılır */
const SAMPLE_FRAMES = 24;
const SAMPLE_PIXELS = 600_000;

export interface GifOptions {
  start: number;
  end: number;
  width: number;
  height: number;
  fps: number;
}

/**
 * Her kareye ayrı palet verilirse sabit arka plan bile kareden kareye renk değiştirip titrer.
 * Bu yüzden video iki kez okunur: önce ortak palet çıkarılır, sonra kareler ona çevrilir.
 * GIF gecikmesi 1/100 saniyeyle tutulur; ara değerler oynatma hızını bozmasın diye yuvarlanır.
 */
export async function makeGif(
  file: File,
  { start, end, width, height, fps }: GifOptions,
  signal: AbortSignal,
  onProgress: (percent: number) => void
): Promise<Blob | null> {
  const [media, { GIFEncoder, quantize }] = await Promise.all([import('mediabunny'), import('gifenc')]);
  const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error(t('Tarayıcı bu videoyu açamıyor.'));
    const sink = new media.CanvasSink(track, { poolSize: 1 });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
    ctx.imageSmoothingQuality = 'high'; // Büyük video küçülürken ince çizgiler titremesin

    const delay = Math.round(100 / fps) * 10;
    const count = Math.max(1, Math.floor(((end - start) * 1000) / delay));
    const times = Array.from({ length: count }, (_, i) => start + (i * delay) / 1000);
    const stride = Math.ceil(count / SAMPLE_FRAMES);
    const sampleTimes = times.filter((_, i) => i % stride === 0);
    const total = sampleTimes.length + count;
    let done = 0;

    /** İptal edilirse false döner */
    const eachFrame = async (at: number[], handle: (data: Uint8ClampedArray) => void) => {
      for await (const frame of sink.canvasesAtTimestamps(at)) {
        if (signal.aborted) return false;
        done++;
        if (frame) {
          ctx.drawImage(frame.canvas, 0, 0, width, height);
          handle(ctx.getImageData(0, 0, width, height).data);
        }
        onProgress(Math.round((done / total) * 100));
        // Arayüz donmasın
        await new Promise((resolve) => setTimeout(resolve));
      }
      return true;
    };

    const perFrame = Math.min(width * height, Math.floor(SAMPLE_PIXELS / sampleTimes.length));
    const samples = new Uint32Array(perFrame * sampleTimes.length);
    let filled = 0;
    const collect = (data: Uint8ClampedArray) => {
      const pixels = new Uint32Array(data.buffer);
      const step = pixels.length / perFrame;
      for (let i = 0; i < perFrame; i++) samples[filled++] = pixels[Math.floor(i * step)];
    };
    if (!(await eachFrame(sampleTimes, collect))) return null;
    if (filled === 0) throw new Error(t('Tarayıcı bu videoyu açamıyor.'));
    const palette = quantize(new Uint8ClampedArray(samples.buffer, 0, filled * 4), MAX_COLORS);

    const gif = GIFEncoder();
    const toPalette = createColorMapper(palette, width, height);
    let isFirst = true;
    const write = (data: Uint8ClampedArray) => {
      const { index, transparent } = toPalette(data);
      gif.writeFrame(index, width, height, {
        palette: isFirst ? [...palette, [0, 0, 0]] : undefined,
        delay,
        repeat: 0,
        transparent: !isFirst,
        transparentIndex: transparent,
        dispose: 1, // Önceki kare ekranda kalır, saydam yerlerden görünür
      });
      isFirst = false;
    };
    if (!(await eachFrame(times, write))) return null;
    gif.finish();
    return new Blob([gif.bytes()], { type: 'image/gif' });
  } finally {
    input.dispose();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
