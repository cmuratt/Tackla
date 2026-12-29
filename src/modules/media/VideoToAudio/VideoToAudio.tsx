import { useEffect, useRef, useState } from 'react';
import { Download, Music } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { t } from '../../../i18n';
import { extractAudio, formatBytes, type AudioFormat, type AudioJob } from './utils';

const tool = getToolById('video-to-audio')!;

export default function VideoToAudio() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<AudioFormat>('mp3');
  const [kbps, setKbps] = useState<'128' | '192' | '320'>('192');
  const [percent, setPercent] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; size: number; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, result?.name ?? '');
  const job = useRef<AudioJob | null>(null);

  useEffect(() => () => job.current?.cancel(), []);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const isBusy = percent !== null;

  const run = async () => {
    if (!file) return;
    setError(null);
    setResult(null);
    setPercent(0);
    const current = extractAudio(file, format, Number(kbps), setPercent);
    job.current = current;
    try {
      const blob = await current.result;
      if (blob) {
        setResult({
          url: URL.createObjectURL(blob),
          size: blob.size,
          name: `${file.name.replace(/\.[^.]+$/, '')}.${format}`,
        });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      job.current = null;
      setPercent(null);
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="video/*,.mp4,.mov,.mkv,.webm"
          compact={file !== null}
          disabled={isBusy}
          title={file ? `${file.name} · ${formatBytes(file.size)}` : t('Videoyu buraya sürükleyin')}
          hint={t('MP4, MOV, MKV ve WebM desteklenir.')}
          buttonLabel={file ? t('Başka video seç') : t('Video seç')}
          onFiles={([next]) => {
            setFile(next);
            setResult(null);
            setError(null);
          }}
        />

        {file && (
          <div className="surface flex flex-col gap-4 p-5">
            <Segmented
              name="video-audio-format"
              legend={t('Dosya türü')}
              value={format}
              onChange={(next) => {
                setFormat(next);
                setResult(null);
              }}
              options={[
                { value: 'mp3', label: 'MP3' },
                { value: 'wav', label: 'WAV' },
              ]}
            />
            {format === 'mp3' && (
              <Segmented
                name="video-audio-quality"
                legend={t('Ses kalitesi')}
                value={kbps}
                onChange={(next) => {
                  setKbps(next);
                  setResult(null);
                }}
                options={[
                  { value: '128', label: '128 kbps' },
                  { value: '192', label: '192 kbps' },
                  { value: '320', label: '320 kbps' },
                ]}
              />
            )}
            {isBusy ? (
              <div className="flex items-center gap-4" role="status">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                  <div className="h-full bg-enamel" style={{ width: `${percent}%` }} />
                </div>
                <span className="text-sm tabular-nums">{t('%{0}', percent)}</span>
                <button type="button" onClick={() => job.current?.cancel()} className="btn-ghost text-sm">
                  {t('İptal')}
                </button>
              </div>
            ) : (
              <button type="button" onClick={run} className="btn-accent justify-center py-3">
                <Music size={18} />
                {t('Sesi çıkar')}
              </button>
            )}
          </div>
        )}

        {result && (
          <div className="surface flex flex-col gap-4 p-5">
            <audio src={result.url} controls className="w-full" />
            <a href={result.url} download={result.name} className="btn-accent justify-center py-3">
              <Download size={18} />
              {t('Sesi indir')} ({formatBytes(result.size)})
            </a>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
