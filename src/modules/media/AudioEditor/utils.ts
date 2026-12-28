import { t } from '../../../i18n';
import type { Clip, MixOptions } from './types';

const SAMPLE_RATE = 44100;
const FADE_SECONDS = 1;
export const MIN_CLIP = 0.1;

export async function decodeFile(file: File): Promise<AudioBuffer> {
  // OfflineAudioContext izin istemeden çözer ve ortak örnekleme hızına çevirir
  const context = new OfflineAudioContext(2, 1, SAMPLE_RATE);
  try {
    return await context.decodeAudioData(await file.arrayBuffer());
  } catch (err) {
    throw new Error(t('"{0}" açılamadı. Tarayıcı bu ses biçimini desteklemiyor olabilir.', file.name), { cause: err });
  }
}

/** Dalga çizimi için sütun başına en yüksek genlik (0-1) */
export function peaksOf(buffer: AudioBuffer, columns: number): number[] {
  const data = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(data.length / columns));
  const step = Math.max(1, Math.floor(size / 200));
  const peaks = Array.from({ length: columns }, (_, column) => {
    let peak = 0;
    for (let i = column * size; i < Math.min(data.length, (column + 1) * size); i += step) {
      peak = Math.max(peak, Math.abs(data[i]));
    }
    return peak;
  });
  const loudest = Math.max(0.01, ...peaks);
  return peaks.map((peak) => peak / loudest);
}

async function mix(clips: Clip[], fade: boolean): Promise<AudioBuffer> {
  const total = clips.reduce((sum, clip) => sum + clip.end - clip.start, 0);
  const context = new OfflineAudioContext(2, Math.ceil(total * SAMPLE_RATE), SAMPLE_RATE);
  let at = 0;
  for (const clip of clips) {
    const duration = clip.end - clip.start;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = clip.buffer;
    source.connect(gain).connect(context.destination);
    if (fade) {
      const length = Math.min(FADE_SECONDS, duration / 2);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(1, at + length);
      gain.gain.setValueAtTime(1, at + duration - length);
      gain.gain.linearRampToValueAtTime(0, at + duration);
    }
    source.start(at, clip.start, duration);
    at += duration;
  }
  return context.startRendering();
}

export async function exportMix(clips: Clip[], { format, fade }: MixOptions): Promise<Blob> {
  const media = await import('mediabunny');
  const isMp3 = format === 'mp3';
  if (isMp3 && !(await media.canEncodeAudio('mp3'))) {
    const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
    registerMp3Encoder();
  }
  const target = new media.BufferTarget();
  const output = new media.Output({
    format: isMp3 ? new media.Mp3OutputFormat() : new media.WavOutputFormat(),
    target,
  });
  const source = new media.AudioBufferSource(isMp3 ? { codec: 'mp3', bitrate: 192_000 } : { codec: 'pcm-s16' });
  output.addAudioTrack(source);
  await output.start();
  await source.add(await mix(clips, fade));
  await output.finalize();
  if (!target.buffer) throw new Error(t('Ses dosyası oluşturulamadı.'));
  return new Blob([target.buffer], { type: isMp3 ? 'audio/mpeg' : 'audio/wav' });
}

export function formatTime(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor((tenths % 600) / 10)).padStart(2, '0')}.${tenths % 10}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
