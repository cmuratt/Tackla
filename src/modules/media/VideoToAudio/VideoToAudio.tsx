import { useEffect, useRef, useState } from 'react';
import { Download, Music } from 'lucide-react';
import { BatchList } from '../../../components/common/BatchList';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { useBatch, type BatchTask } from '../../../components/common/useBatch';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { t } from '../../../i18n';
import { extractAudio, formatBytes, type AudioFormat, type AudioJob } from './utils';

const ACCEPT = 'video/*,.mp4,.mov,.mkv,.webm';

const tool = getToolById('video-to-audio')!;

export default function VideoToAudio() {
  const batch = useBatch(ACCEPT);
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useRemembered<AudioFormat>('video-audio-format', 'mp3');
  const [kbps, setKbps] = useRemembered<'128' | '192' | '320'>('video-audio-kbps', '192');
  const [percent, setPercent] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; size: number; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, result?.name ?? '');
  const job = useRef<AudioJob | null>(null);

  useEffect(() => () => job.current?.cancel(), []);

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );

  const isBusy = percent !== null;

  const resultName = (source: File) => `${source.name.replace(/\.[^.]+$/, '')}.${format}`;

  const task: BatchTask = async (source, onStatus, signal) => {
    const current = extractAudio(source, format, Number(kbps), (value) => onStatus(t('%{0}', value)));
    signal.addEventListener('abort', current.cancel);
    const blob = await current.result;
    return blob && { blob, name: resultName(source), note: formatBytes(blob.size) };
  };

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
          name: resultName(file),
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
          accept={ACCEPT}
          multiple
          compact={file !== null || batch.isActive}
          disabled={isBusy || batch.isBusy}
          title={
            batch.isActive
              ? t('{0} dosya', batch.items.length)
              : file
                ? `${file.name} · ${formatBytes(file.size)}`
                : t('Videoyu buraya sürükleyin')
          }
          hint={`${t('MP4, MOV, MKV ve WebM desteklenir.')} ${t('Birden çok dosyayı birlikte seçebilirsiniz.')}`}
          buttonLabel={batch.isActive ? t('Dosya ekle') : file ? t('Başka video seç') : t('Video seç')}
          onFiles={(files) => {
            const isBatch = files.length > 1 || batch.isActive;
            if (isBatch) batch.add(files);
            setFile(isBatch ? null : files[0]);
            setResult(null);
            setError(null);
          }}
        />

        {(file || batch.isActive) && (
          <fieldset disabled={batch.isBusy} className="surface flex min-w-0 flex-col gap-4 p-5">
            <Segmented
              name="video-audio-format"
              legend={t('Dosya türü')}
              value={format}
              onChange={(next) => {
                setFormat(next);
                setResult(null);
                batch.reset('all');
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
                  batch.reset('all');
                }}
                options={[
                  { value: '128', label: '128 kbps' },
                  { value: '192', label: '192 kbps' },
                  { value: '320', label: '320 kbps' },
                ]}
              />
            )}
            {!file ? null : isBusy ? (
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
          </fieldset>
        )}
        {batch.isActive && (
          <BatchList batch={batch} task={task} runLabel={t('Hepsinin sesini çıkar')} zipName={t('tackla_ses.zip')} />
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
