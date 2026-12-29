import { t } from '../../../i18n';
import type { RecordMode } from './types';

/** MP4 her yerde açıldığı için önce denenir; desteklemeyen tarayıcı WebM kaydeder. */
const TYPES: Record<RecordMode, string[]> = {
  screen: ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'],
  audio: ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'],
};

export const pickType = (mode: RecordMode) => TYPES[mode].find((type) => MediaRecorder.isTypeSupported(type));

export const canRecordScreen = () =>
  typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';

export const canRecordAudio = () =>
  typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';

export interface Capture {
  stream: MediaStream;
  /** Ekran paylaşımı tarayıcının kendi düğmesinden de bitirilebilir */
  screenTrack?: MediaStreamTrack;
  release: () => void;
}

export async function openCapture(mode: RecordMode, withMicrophone: boolean): Promise<Capture> {
  const opened: MediaStream[] = [];
  let audioContext: AudioContext | undefined;
  const release = () => {
    opened.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
    audioContext?.close();
  };
  try {
    if (mode === 'audio') {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      opened.push(stream);
      return { stream, release };
    }
    const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
    opened.push(screen);
    const [screenTrack] = screen.getVideoTracks();
    if (!withMicrophone) return { stream: screen, screenTrack, release };

    const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
    opened.push(microphone);
    // Kaydedici tek ses kanalı yazar: bilgisayar sesi ile mikrofon burada birleşir
    audioContext = new AudioContext();
    const mix = audioContext.createMediaStreamDestination();
    for (const stream of opened) {
      if (stream.getAudioTracks().length > 0) audioContext.createMediaStreamSource(stream).connect(mix);
    }
    return { stream: new MediaStream([screenTrack, ...mix.stream.getAudioTracks()]), screenTrack, release };
  } catch (err) {
    release();
    throw err;
  }
}

export function captureError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError') return t('Kayıt izni verilmedi.');
  if (name === 'NotFoundError') return t('Mikrofon bulunamadı.');
  return t('Kayıt başlatılamadı.');
}

export function fileNameFor(mode: RecordMode, type: string, date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  const extension = type.includes('mp4') ? (mode === 'audio' ? 'm4a' : 'mp4') : type.includes('ogg') ? 'ogg' : 'webm';
  return `${mode === 'audio' ? t('ses_kaydi') : t('ekran_kaydi')}_${stamp}.${extension}`;
}

export function formatDuration(seconds: number): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(Math.floor(seconds % 60))}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
