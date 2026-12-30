import { useEffect, useRef, useState } from 'react';
import { Download, Scissors } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { VideoTrim, type VideoInfo } from '../../../components/common/VideoTrim';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { t } from '../../../i18n';
import { convertVideo, formatBytes, type MaxHeight, type Quality, type VideoJob } from './utils';

const tool = getToolById('video-editor')!;

export default function VideoEditor() {
  const [video, setVideo] = useState<{ file: File; url: string } | null>(null);
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [range, setRange] = useState({ start: 0, end: 0 });
  const [quality, setQuality] = useRemembered<Quality>('video-quality', 'balanced');
  const [maxHeight, setMaxHeight] = useRemembered<MaxHeight>('video-height', '0');
  const [mute, setMute] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, t('{0}_duzenlenmis.mp4', video?.file.name.replace(/\.[^.]+$/, '') ?? ''));
  const job = useRef<VideoJob | null>(null);

  useEffect(() => () => job.current?.cancel(), []);
  useEffect(() => () => {
    if (video) URL.revokeObjectURL(video.url);
  }, [video]);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const isBusy = percent !== null;
  const isSupported = typeof VideoEncoder !== 'undefined';

  const open = ([file]: File[]) => {
    setVideo({ file, url: URL.createObjectURL(file) });
    setInfo(null);
    setResult(null);
    setError(null);
  };

  const run = async () => {
    if (!video || !info) return;
    setError(null);
    setResult(null);
    setPercent(0);
    const current = convertVideo(video.file, info, { ...range, quality, maxHeight: Number(maxHeight), mute }, setPercent);
    job.current = current;
    try {
      const blob = await current.result;
      if (blob) setResult({ url: URL.createObjectURL(blob), size: blob.size });
    } catch {
      setError(t('Tarayıcı bu videoyu dönüştüremiyor.'));
    } finally {
      job.current = null;
      setPercent(null);
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        {!isSupported && (
          <Notice tone="bad">{t('Bu tarayıcı video dönüştürmeyi desteklemiyor. Chrome, Edge veya güncel Safari deneyin.')}</Notice>
        )}
        <FileDrop
          accept="video/*,.mp4,.mov,.mkv,.webm"
          compact={video !== null}
          disabled={isBusy || !isSupported}
          title={video ? `${video.file.name} · ${formatBytes(video.file.size)}` : t('Videoyu buraya sürükleyin')}
          hint={t('MP4, MOV, MKV ve WebM desteklenir.')}
          buttonLabel={video ? t('Başka video seç') : t('Video seç')}
          onFiles={open}
        />

        {video && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <VideoTrim
              key={video.url}
              src={video.url}
              duration={info?.duration ?? 0}
              start={range.start}
              end={range.end}
              disabled={isBusy}
              onRange={(start, end) => {
                setRange({ start, end });
                setResult(null);
              }}
              onInfo={(next) => {
                setInfo(next);
                setRange({ start: 0, end: next.duration });
              }}
              onError={() => setError(t('Tarayıcı bu videoyu açamıyor.'))}
            />
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <Segmented
                  name="video-quality"
                  legend={t('Sıkıştırma')}
                  value={quality}
                  onChange={setQuality}
                  options={[
                    { value: 'keep', label: t('Yok') },
                    { value: 'balanced', label: t('Dengeli') },
                    { value: 'small', label: t('Güçlü') },
                  ]}
                />
                <Segmented
                  name="video-height"
                  legend={t('Çözünürlük')}
                  value={maxHeight}
                  onChange={setMaxHeight}
                  options={[
                    { value: '0', label: t('Aynı') },
                    { value: '1080', label: '1080p' },
                    { value: '720', label: '720p' },
                    { value: '480', label: '480p' },
                  ]}
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={mute}
                    onChange={(e) => setMute(e.target.checked)}
                    className="size-4 accent-ink"
                  />
                  {t('Sesi kaldır')}
                </label>
                <p className="text-sm text-muted">{t('Uzun videolar birkaç dakika sürebilir, sekmeyi açık tutun.')}</p>
              </div>
              {isBusy ? (
                <button type="button" onClick={() => job.current?.cancel()} className="btn-ghost justify-center py-3">
                  {t('%{0}', percent)} · {t('İptal')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={run}
                  disabled={!info || info.width === 0}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  <Scissors size={18} />
                  {t('Videoyu hazırla')}
                </button>
              )}
              {result && (
                <div className="surface flex flex-col gap-3 p-4">
                  <video src={result.url} controls playsInline className="w-full rounded-lg bg-black" />
                  <p className="text-center text-sm text-muted">
                    {formatBytes(video.file.size)} → <strong className="text-ink">{formatBytes(result.size)}</strong>
                  </p>
                  <a
                    href={result.url}
                    download={t('{0}_duzenlenmis.mp4', video.file.name.replace(/\.[^.]+$/, ''))}
                    className="btn-accent justify-center"
                  >
                    <Download size={18} />
                    {t('Videoyu indir')}
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
