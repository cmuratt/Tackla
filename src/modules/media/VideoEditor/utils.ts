import type { Conversion } from 'mediabunny';
import type { VideoInfo } from '../../../components/common/VideoTrim';
import { t } from '../../../i18n';

export type Quality = 'keep' | 'balanced' | 'small';
export type MaxHeight = '0' | '1080' | '720' | '480';

export interface VideoOptions {
  start: number;
  end: number;
  quality: Quality;
  maxHeight: number;
  mute: boolean;
}

export interface VideoJob {
  /** İptal edilirse null */
  result: Promise<Blob | null>;
  cancel: () => void;
}

const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);

/** Kısa kenara göre küçültür: dikey telefon videosunda da 720p, 720 genişlik demektir */
export function outputSize(info: VideoInfo, maxHeight: number) {
  const short = Math.min(info.width, info.height);
  const scale = maxHeight > 0 && short > maxHeight ? maxHeight / short : 1;
  return { width: even(info.width * scale), height: even(info.height * scale), isResized: scale < 1 };
}

export function convertVideo(
  file: File,
  info: VideoInfo,
  options: VideoOptions,
  onProgress: (percent: number) => void
): VideoJob {
  let conversion: Conversion | undefined;
  let isCancelled = false;

  const work = async (): Promise<Blob | null> => {
    const media = await import('mediabunny');
    const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
    try {
      const { width, height, isResized } = outputSize(info, options.maxHeight);
      // Kaynağın ortalamasından yüksek bit hızı dosyayı boşuna büyütür
      const sourceRate = (file.size * 8) / info.duration;
      const pixelRate = width * height * 30;
      const bitrate =
        options.quality === 'keep'
          ? Math.min(sourceRate * 1.1, pixelRate * 0.16)
          : Math.min(sourceRate * 0.8, pixelRate * (options.quality === 'balanced' ? 0.075 : 0.035));
      // Kopyalanan paketler kesim noktasından önce başlar; baştan kırpılınca yeniden kodlanır
      const isCutAtStart = options.start > 0.01;
      const mustEncode = isResized || options.quality !== 'keep' || isCutAtStart;

      const target = new media.BufferTarget();
      const output = new media.Output({ format: new media.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
      conversion = await media.Conversion.init({
        input,
        output,
        tracks: 'primary',
        trim: { start: options.start, end: options.end },
        video: {
          bitrate: Math.max(150_000, Math.round(bitrate)),
          ...(isResized ? { width, height, fit: 'fill' as const } : {}),
          forceTranscode: mustEncode,
        },
        audio: options.mute
          ? { discard: true }
          : options.quality === 'small'
            ? { bitrate: 96_000, forceTranscode: true }
            : { forceTranscode: isCutAtStart },
        showWarnings: false,
      });
      const hasVideo = conversion.utilizedTracks.some((track) => track.type === 'video');
      if (!conversion.isValid || !hasVideo) throw new Error(t('Tarayıcı bu videoyu dönüştüremiyor.'));
      if (isCancelled) return null;
      conversion.onProgress = (progress) => onProgress(Math.round(progress * 100));
      await conversion.execute();
      if (!target.buffer) throw new Error(t('Tarayıcı bu videoyu dönüştüremiyor.'));
      return new Blob([target.buffer], { type: 'video/mp4' });
    } catch (err) {
      if (isCancelled) return null;
      throw err;
    } finally {
      input.dispose();
    }
  };

  return {
    result: work(),
    cancel: () => {
      isCancelled = true;
      conversion?.cancel().catch(() => undefined);
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
