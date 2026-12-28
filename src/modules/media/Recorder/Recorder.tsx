import { useEffect, useRef, useState } from 'react';
import { Circle, Download, Pause, Play, Square } from 'lucide-react';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import type { Recording, RecordMode } from './types';
import {
  canRecordAudio,
  canRecordScreen,
  captureError,
  fileNameFor,
  formatBytes,
  formatDuration,
  openCapture,
  pickType,
  type Capture,
} from './utils';

const tool = getToolById('recorder')!;

type Status = 'idle' | 'starting' | 'recording' | 'paused';

export default function Recorder() {
  const [mode, setMode] = useState<RecordMode>(() => (canRecordScreen() ? 'screen' : 'audio'));
  const [withMicrophone, setWithMicrophone] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const captureRef = useRef<Capture | null>(null);
  const isMounted = useRef(true);
  /** Duraklatmalar hariç geçen süre, milisaniye */
  const clock = useRef({ elapsed: 0, resumedAt: 0 });

  const elapsed = () => {
    const { elapsed: total, resumedAt } = clock.current;
    return total + (resumedAt ? performance.now() - resumedAt : 0);
  };

  useEffect(() => {
    if (status !== 'recording') return;
    const timer = setInterval(() => setSeconds(elapsed() / 1000), 250);
    return () => clearInterval(timer);
  }, [status]);

  // Sayfadan çıkınca mikrofon ve ekran paylaşımı açık kalmasın
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop();
      captureRef.current?.release();
    };
  }, []);

  useEffect(() => () => {
    if (recording) URL.revokeObjectURL(recording.url);
  }, [recording]);

  const start = async () => {
    setError(null);
    setStatus('starting');
    let capture: Capture | undefined;
    try {
      capture = await openCapture(mode, withMicrophone);
      if (!isMounted.current) {
        capture.release();
        return;
      }
      const { stream, screenTrack, release } = capture;
      const mimeType = pickType(mode);
      const recorder = new MediaRecorder(stream, {
        mimeType,
        ...(mode === 'screen' ? { videoBitsPerSecond: 5_000_000 } : { audioBitsPerSecond: 128_000 }),
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const total = elapsed() / 1000;
        clock.current = { elapsed: 0, resumedAt: 0 };
        release();
        captureRef.current = null;
        recorderRef.current = null;
        if (!isMounted.current) return;
        const type = (recorder.mimeType || mimeType || 'video/webm').split(';')[0];
        const blob = new Blob(chunks, { type });
        setStatus('idle');
        setSeconds(0);
        if (blob.size === 0) {
          setError(t('Kayıt boş çıktı, tekrar deneyin.'));
          return;
        }
        setRecording({
          blob,
          url: URL.createObjectURL(blob),
          mode,
          seconds: total,
          fileName: fileNameFor(mode, type, new Date()),
        });
      };
      screenTrack?.addEventListener('ended', () => {
        if (recorder.state !== 'inactive') recorder.stop();
      });
      captureRef.current = capture;
      recorderRef.current = recorder;
      recorder.start(1000);
      clock.current = { elapsed: 0, resumedAt: performance.now() };
      setRecording(null);
      setSeconds(0);
      setStatus('recording');
    } catch (err) {
      capture?.release();
      if (!isMounted.current) return;
      setError(captureError(err));
      setStatus('idle');
    }
  };

  const togglePause = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === 'recording') {
      recorder.pause();
      clock.current = { elapsed: elapsed(), resumedAt: 0 };
      setStatus('paused');
    } else {
      recorder.resume();
      clock.current.resumedAt = performance.now();
      setStatus('recording');
    }
  };

  const isActive = status === 'recording' || status === 'paused';
  const isSupported = mode === 'screen' ? canRecordScreen() : canRecordAudio();

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}

        <div className="surface flex flex-col items-center gap-6 p-6">
          {isActive ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold" role="status">
                <span className={`size-3 rounded-full ${status === 'recording' ? 'bg-bad' : 'bg-warn'}`} />
                {status === 'recording' ? t('Kaydediliyor') : t('Duraklatıldı')}
              </p>
              <p className="display text-6xl tabular-nums">{formatDuration(seconds)}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={togglePause} className="btn-ghost">
                  {status === 'recording' ? <Pause size={18} /> : <Play size={18} />}
                  {status === 'recording' ? t('Duraklat') : t('Devam et')}
                </button>
                <button type="button" onClick={() => recorderRef.current?.stop()} className="btn-accent">
                  <Square size={18} />
                  {t('Kaydı bitir')}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="w-full max-w-sm">
                <Segmented
                  name="record-mode"
                  legend={t('Ne kaydedilecek?')}
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'screen', label: t('Ekran') },
                    { value: 'audio', label: t('Ses') },
                  ]}
                />
              </div>
              {!isSupported ? (
                <p className="text-center text-muted">
                  {mode === 'screen'
                    ? t('Bu tarayıcı ekran kaydını desteklemiyor. Ekran kaydı bilgisayarda çalışır.')
                    : t('Bu tarayıcı ses kaydını desteklemiyor.')}
                </p>
              ) : (
                <>
                  {mode === 'screen' && (
                    <div className="flex w-full max-w-sm flex-col gap-2">
                      <label className="flex items-center gap-2 text-sm font-semibold">
                        <input
                          type="checkbox"
                          checked={withMicrophone}
                          onChange={(e) => setWithMicrophone(e.target.checked)}
                          className="size-4 accent-ink"
                        />
                        {t('Mikrofonumu da kaydet')}
                      </label>
                      <p className="text-sm text-muted">
                        {t('Bilgisayar sesini de almak için açılan pencerede ses paylaşımını işaretleyin.')}
                      </p>
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={status === 'starting'}
                    onClick={start}
                    className="btn-accent px-6 py-3 disabled:opacity-50"
                  >
                    <Circle size={18} fill="currentColor" />
                    {t('Kaydı başlat')}
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {recording && !isActive && (
          <div className="surface flex flex-col gap-4 p-4">
            {recording.mode === 'screen' ? (
              <video src={recording.url} controls playsInline className="w-full rounded-lg bg-ink" />
            ) : (
              <audio src={recording.url} controls className="w-full" />
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {formatDuration(recording.seconds)} · {formatBytes(recording.blob.size)}
              </p>
              <a href={recording.url} download={recording.fileName} className="btn-accent">
                <Download size={18} />
                {t('Kaydı indir')}
              </a>
            </div>
            <p className="text-sm text-muted">{t('Kayıt saklanmaz. Sayfadan çıkmadan önce indirin.')}</p>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
