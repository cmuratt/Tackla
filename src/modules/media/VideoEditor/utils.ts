import type { Conversion, Output } from 'mediabunny';
import type { VideoInfo } from '../../../components/common/VideoTrim';
import { t } from '../../../i18n';
import { composeVideo } from './compose';
import type { Clip } from './types';

export type Quality = 'keep' | 'balanced' | 'small';
export type MaxHeight = '0' | '1080' | '720' | '480';

export interface VideoOptions {
  quality: Quality;
  maxHeight: number;
  mute: boolean;
  speed: number;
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

/** Döndürülmüş klibin görünen boyutu */
export const turnedInfo = ({ info, rotation }: Clip): VideoInfo =>
  rotation % 180 === 0 ? info : { ...info, width: info.height, height: info.width };

/** Süre ve boyutu tarayıcının oynatıcısından okur */
export function readInfo(url: string): Promise<VideoInfo> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.ondurationchange = () => {
      if (Number.isFinite(video.duration)) {
        resolve({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
        video.removeAttribute('src');
      } else {
        // Kaydediciden çıkan WebM'de süre yazmaz; sona atlayınca tarayıcı hesaplar
        video.currentTime = 1e7;
      }
    };
    video.onerror = () => reject(new Error(t('Tarayıcı bu videoyu açamıyor.')));
    video.src = url;
  });
}

export function convertVideo(clips: Clip[], options: VideoOptions, onProgress: (percent: number) => void): VideoJob {
  let conversion: Conversion | undefined;
  let output: Output | undefined;
  let isCancelled = false;

  // Bütün klipler ilk klibin çerçevesine sığdırılır
  const [first] = clips;
  const { width, height, isResized } = outputSize(turnedInfo(first), options.maxHeight);
  // Kaynağın ortalamasından yüksek bit hızı dosyayı boşuna büyütür
  const sourceRate = Math.max(...clips.map(({ file, info }) => (file.size * 8) / info.duration)) * options.speed;
  const pixelRate = width * height * 30;
  const bitrate = Math.max(
    150_000,
    Math.round(
      options.quality === 'keep'
        ? Math.min(sourceRate * 1.1, pixelRate * 0.16)
        : Math.min(sourceRate * 0.8, pixelRate * (options.quality === 'balanced' ? 0.075 : 0.035))
    )
  );

  const compose = async (): Promise<Blob | null> => {
    try {
      return await composeVideo(clips, {
        width,
        height,
        bitrate,
        audioBitrate: options.quality === 'small' ? 96_000 : 160_000,
        speed: options.speed,
        mute: options.mute,
        isCancelled: () => isCancelled,
        onOutput: (next) => (output = next),
        onProgress,
      });
    } catch (err) {
      if (isCancelled) return null;
      throw err;
    }
  };

  /** Tek klip hızı değişmeden: gerekmiyorsa görüntü ve ses yeniden kodlanmaz */
  const convert = async (): Promise<Blob | null> => {
    const { file, start, end, rotation } = first;
    const media = await import('mediabunny');
    const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
    try {
      // Kopyalanan paketler kesim noktasından önce başlar; baştan kırpılınca yeniden kodlanır
      const isCutAtStart = start > 0.01;
      const mustEncode = isResized || options.quality !== 'keep' || isCutAtStart;

      const target = new media.BufferTarget();
      const result = new media.Output({ format: new media.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
      conversion = await media.Conversion.init({
        input,
        output: result,
        tracks: 'primary',
        trim: { start, end },
        video: {
          bitrate,
          rotate: rotation,
          allowTransformationMetadata: !mustEncode,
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
    result: clips.length === 1 && options.speed === 1 ? convert() : compose(),
    cancel: () => {
      isCancelled = true;
      conversion?.cancel().catch(() => undefined);
      output?.cancel().catch(() => undefined);
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
