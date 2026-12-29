import { announceResult } from '../../../config/result';
import type { AudioSample } from 'mediabunny';
import { t } from '../../../i18n';
import type { Edit, Recording } from './types';

/** Kırpar ve sesi yükseltip kısar; dosya biçimi kaydın biçimiyle aynı kalır. */
export async function applyEdit(
  { blob }: Recording,
  { start, end, gain }: Edit,
  onProgress: (percent: number) => void
): Promise<Blob> {
  const media = await import('mediabunny');
  const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(blob) });
  try {
    const target = new media.BufferTarget();
    const format = blob.type.includes('mp4')
      ? new media.Mp4OutputFormat({ fastStart: 'in-memory' })
      : blob.type.includes('ogg')
        ? new media.OggOutputFormat()
        : new media.WebMOutputFormat();

    const amplify = (sample: AudioSample) => {
      const data = new Float32Array(sample.numberOfFrames * sample.numberOfChannels);
      sample.copyTo(data, { planeIndex: 0, format: 'f32' });
      for (let i = 0; i < data.length; i++) data[i] = Math.max(-1, Math.min(1, data[i] * gain));
      const { numberOfChannels, sampleRate, timestamp } = sample;
      return new media.AudioSample({ data, format: 'f32', numberOfChannels, sampleRate, timestamp });
    };

    // Kopyalanan paketler kesim noktasından önce başlar; baştan kırpılınca yeniden kodlanır
    const isCutAtStart = start > 0.01;
    const conversion = await media.Conversion.init({
      input,
      output: new media.Output({ format, target }),
      tracks: 'primary',
      trim: { start, end },
      video: { forceTranscode: isCutAtStart, bitrate: 5_000_000 },
      audio: { bitrate: 128_000, forceTranscode: isCutAtStart, ...(gain === 1 ? {} : { process: amplify }) },
      showWarnings: false,
    });
    const inputTracks = await input.getTracks();
    if (!conversion.isValid || conversion.utilizedTracks.length < inputTracks.length) {
      throw new Error(t('Tarayıcı bu kaydı düzenleyemiyor.'));
    }
    conversion.onProgress = (progress) => onProgress(Math.round(progress * 100));
    await conversion.execute();
    if (!target.buffer) throw new Error(t('Tarayıcı bu kaydı düzenleyemiyor.'));
    return new Blob([target.buffer], { type: blob.type });
  } finally {
    input.dispose();
  }
}

export function download(blob: Blob, fileName: string) {
  announceResult(blob, fileName);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
