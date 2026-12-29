import { t } from '../../../i18n';

export const MAX_SECONDS = 20;

export interface GifOptions {
  start: number;
  end: number;
  width: number;
  height: number;
  fps: number;
}

/** GIF gecikmesi 1/100 saniyeyle tutulur; ara değerler oynatma hızını bozmasın diye yuvarlanır */
export async function makeGif(
  file: File,
  { start, end, width, height, fps }: GifOptions,
  signal: AbortSignal,
  onProgress: (percent: number) => void
): Promise<Blob | null> {
  const [media, { GIFEncoder, quantize, applyPalette }] = await Promise.all([import('mediabunny'), import('gifenc')]);
  const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error(t('Tarayıcı bu videoyu açamıyor.'));
    const sink = new media.CanvasSink(track, { width, height, fit: 'fill', poolSize: 1 });
    const delay = Math.round(100 / fps) * 10;
    const count = Math.max(1, Math.floor(((end - start) * 1000) / delay));
    const times = Array.from({ length: count }, (_, i) => start + (i * delay) / 1000);
    const gif = GIFEncoder();
    let done = 0;
    for await (const frame of sink.canvasesAtTimestamps(times)) {
      if (signal.aborted) return null;
      done++;
      const ctx = frame?.canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
      if (!ctx) continue;
      const { data } = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay, repeat: 0 });
      onProgress(Math.round((done / count) * 100));
      // Arayüz donmasın
      await new Promise((resolve) => setTimeout(resolve));
    }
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
