import { t } from '../../../i18n';
import type { Line } from './types';

const RATE = 16_000;
/** Model bir seferde en çok 30 saniye dinler */
const LONGEST = 29;
/** Cümle ortasından bölünmesin diye bu aralıktaki en sessiz an aranır */
const SEARCH_FROM = 20;
const QUIET_STEP = 0.2;

export interface SpeechWindow {
  /** Dosyadaki yeri, saniye */
  start: number;
  end: number;
  /** 16 kHz tek kanal; konuşma olamayacak kadar sessizse null */
  audio: Float32Array | null;
}

const loudness = (data: Float32Array, from: number, to: number) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += data[i] * data[i];
  return Math.sqrt(sum / Math.max(1, to - from));
};

function quietestPoint(data: Float32Array, rate: number): number {
  const step = Math.round(QUIET_STEP * rate);
  let best = data.length;
  let lowest = Infinity;
  for (let at = Math.round(SEARCH_FROM * rate); at + step <= data.length; at += Math.round(step / 2)) {
    const level = loudness(data, at, at + step);
    // Eşit sessizlikte sondaki seçilir, parçalar gereksiz kısalmaz
    if (level <= lowest) [best, lowest] = [at + Math.round(step / 2), level];
  }
  return best;
}

async function resample(data: Float32Array, rate: number): Promise<Float32Array> {
  if (rate === RATE) return data;
  const context = new OfflineAudioContext(1, Math.max(1, Math.ceil((data.length * RATE) / rate)), RATE);
  const buffer = context.createBuffer(1, data.length, rate);
  buffer.getChannelData(0).set(data);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return (await context.startRendering()).getChannelData(0);
}

async function finishWindow(data: Float32Array, rate: number, start: number): Promise<SpeechWindow> {
  const step = Math.round(QUIET_STEP * rate);
  let isAudible = false;
  for (let at = 0; at < data.length && !isAudible; at += step) {
    isAudible = loudness(data, at, Math.min(data.length, at + step)) > 0.002;
  }
  return { start, end: start + data.length / rate, audio: isAudible ? await resample(data, rate) : null };
}

/** Verilen saniyeden sonra hâlâ konuşma olabilecek kadar ses varsa orası */
export function audibleRest(audio: Float32Array, from: number): Float32Array | null {
  const rest = audio.subarray(Math.round(from * RATE));
  if (rest.length < 1.5 * RATE) return null;
  const step = QUIET_STEP * RATE;
  let loud = 0;
  for (let at = 0; at + step <= rest.length; at += step) if (loudness(rest, at, at + step) > 0.01) loud += QUIET_STEP;
  return loud >= 1 ? rest : null;
}

/** Ses veya videonun sesini, tamamını belleğe almadan sırayla okur. */
export async function openSpeech(file: File) {
  const media = await import('mediabunny');
  const input = new media.Input({ formats: media.ALL_FORMATS, source: new media.BlobSource(file) });
  try {
    const track = await input.getPrimaryAudioTrack().catch(() => null);
    if (!track) throw new Error(t('Bu dosyada ses bulunamadı.'));
    if (!(await track.canDecode())) throw new Error(t('Tarayıcı bu sesi açamıyor.'));
    const duration = await input.computeDuration();

    async function* windows(): AsyncGenerator<SpeechWindow> {
      if (!track) return;
      let rate = 0;
      let start = 0;
      let held = new Float32Array(0);
      let filled = 0;
      for await (const sample of new media.AudioSampleSink(track).samples()) {
        const { sampleRate, numberOfFrames: count, numberOfChannels: channels, timestamp } = sample;
        if (rate === 0) {
          rate = sampleRate;
          start = Math.max(0, timestamp);
          held = new Float32Array(Math.ceil((LONGEST + 2) * rate));
        }
        const mono = new Float32Array(count);
        const plane = new Float32Array(count);
        for (let planeIndex = 0; planeIndex < channels; planeIndex++) {
          sample.copyTo(plane, { planeIndex, format: 'f32-planar' });
          for (let i = 0; i < count; i++) mono[i] += plane[i] / channels;
        }
        sample.close();
        for (let at = 0; at < count; ) {
          const room = Math.min(count - at, Math.round(LONGEST * rate) - filled);
          held.set(mono.subarray(at, at + room), filled);
          filled += room;
          at += room;
          if (filled < Math.round(LONGEST * rate)) continue;
          const cut = quietestPoint(held.subarray(0, filled), rate);
          yield await finishWindow(held.slice(0, cut), rate, start);
          held.copyWithin(0, cut, filled);
          filled -= cut;
          start += cut / rate;
        }
      }
      if (filled > rate * 0.1) yield await finishWindow(held.slice(0, filled), rate, start);
    }

    return { duration, windows, close: () => input.dispose() };
  } catch (err) {
    input.dispose();
    throw err;
  }
}

/** Model sessizlikte takılıp aynı cümleyi yineleyebilir; ikiden fazlası atılır */
export function appendLines(lines: Line[], added: Line[]): Line[] {
  const result = [...lines];
  for (const line of added) {
    const isStuck = result.length > 1 && result.slice(-2).every(({ text }) => text === line.text);
    if (!isStuck) result.push(line);
  }
  return result;
}

/** Konuşmacı uzun durduğunda yeni paragraf */
export function toText(lines: Line[]): string {
  return lines.reduce((text, line, index) => {
    if (index === 0) return line.text;
    return `${text}${line.start - lines[index - 1].end > 1.5 ? '\n\n' : ' '}${line.text}`;
  }, '');
}

export function formatTime(seconds: number): string {
  const total = Math.floor(seconds);
  const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return `${h > 0 ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`;
}

export const toTimedText = (lines: Line[]) => lines.map(({ start, text }) => `[${formatTime(start)}] ${text}`).join('\n');

export function toSrt(lines: Line[]): string {
  const stamp = (seconds: number) => {
    const ms = Math.round(seconds * 1000);
    const part = (value: number, size = 2) => String(value).padStart(size, '0');
    return `${part(Math.floor(ms / 3_600_000))}:${part(Math.floor(ms / 60_000) % 60)}:${part(Math.floor(ms / 1000) % 60)},${part(ms % 1000, 3)}`;
  };
  return lines.map(({ start, end, text }, index) => `${index + 1}\n${stamp(start)} --> ${stamp(end)}\n${text}\n`).join('\n');
}

export function downloadText(text: string, name: string) {
  // Not Defteri eski sürümlerde Türkçe harfleri ancak bu işaretle tanır
  const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
