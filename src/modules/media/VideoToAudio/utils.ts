import type { Conversion } from 'mediabunny';
import { t } from '../../../i18n';

export type AudioFormat = 'mp3' | 'wav';

export interface AudioJob {
  /** Bitince ses dosyasını döner; iptal edilirse null */
  result: Promise<Blob | null>;
  cancel: () => void;
}

export function extractAudio(
  file: File,
  format: AudioFormat,
  kbps: number,
  onProgress: (percent: number) => void
): AudioJob {
  let conversion: Conversion | undefined;
  let isCancelled = false;

  const work = async (): Promise<Blob | null> => {
    const media = await import('mediabunny');
    const isMp3 = format === 'mp3';
    if (isMp3 && !(await media.canEncodeAudio('mp3'))) {
      const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
      registerMp3Encoder();
    }
    const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
    try {
      const track = await input.getPrimaryAudioTrack().catch((err: unknown) => {
        throw new Error(t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name), { cause: err });
      });
      if (!track) throw new Error(t('Bu videoda ses yok.'));
      const target = new media.BufferTarget();
      const output = new media.Output({
        format: isMp3 ? new media.Mp3OutputFormat() : new media.WavOutputFormat(),
        target,
      });
      conversion = await media.Conversion.init({
        input,
        output,
        tracks: 'primary',
        video: { discard: true },
        audio: {
          codec: isMp3 ? 'mp3' : 'pcm-s16',
          sampleRate: 44100,
          numberOfChannels: 2,
          ...(isMp3 ? { bitrate: kbps * 1000 } : {}),
        },
        showWarnings: false,
      });
      if (!conversion.isValid) throw new Error(t('Tarayıcı bu videonun ses biçimini açamıyor.'));
      if (isCancelled) return null;
      conversion.onProgress = (progress) => onProgress(Math.round(progress * 100));
      await conversion.execute();
      if (!target.buffer) throw new Error(t('Ses dosyası oluşturulamadı.'));
      return new Blob([target.buffer], { type: isMp3 ? 'audio/mpeg' : 'audio/wav' });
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
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
