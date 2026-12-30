import { useEffect, useRef, useState } from 'react';
import { Download, Film } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { VideoTrim, type VideoInfo } from '../../../components/common/VideoTrim';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { t } from '../../../i18n';
import { formatBytes, makeGif, MAX_SECONDS } from './utils';

const tool = getToolById('video-to-gif')!;

export default function VideoToGif() {
  const [video, setVideo] = useState<{ file: File; url: string } | null>(null);
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [range, setRange] = useState({ start: 0, end: 0 });
  const [width, setWidth] = useRemembered<'240' | '360' | '480' | '640'>('gif-width', '360');
  const [fps, setFps] = useRemembered<'8' | '12' | '20'>('gif-fps', '12');
  const [percent, setPercent] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, `${video?.file.name.replace(/\.[^.]+$/, '')}.gif`);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => {
    if (video) URL.revokeObjectURL(video.url);
  }, [video]);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const isBusy = percent !== null;
  const length = range.end - range.start;
  const isTooLong = length > MAX_SECONDS + 0.05;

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
    const controller = new AbortController();
    abort.current = controller;
    // Video zaten küçükse büyütülmez
    const outWidth = Math.min(Number(width), info.width);
    const outHeight = Math.max(1, Math.round((outWidth * info.height) / info.width));
    try {
      const blob = await makeGif(
        video.file,
        { ...range, width: outWidth, height: outHeight, fps: Number(fps) },
        controller.signal,
        setPercent
      );
      if (blob) setResult({ url: URL.createObjectURL(blob), size: blob.size });
    } catch {
      setError(t('Tarayıcı bu videoyu açamıyor.'));
    } finally {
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
        <FileDrop
          accept="video/*,.mp4,.mov,.mkv,.webm"
          compact={video !== null}
          disabled={isBusy}
          title={video ? video.file.name : t('Videoyu buraya sürükleyin')}
          hint={t('En fazla {0} saniyelik bölüm GIF yapılabilir.', MAX_SECONDS)}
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
                setRange({ start: 0, end: Math.min(5, next.duration) });
              }}
              onError={() => setError(t('Tarayıcı bu videoyu açamıyor.'))}
            />
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <Segmented
                  name="gif-width"
                  legend={t('Genişlik (piksel)')}
                  value={width}
                  onChange={setWidth}
                  options={(['240', '360', '480', '640'] as const).map((value) => ({ value, label: value }))}
                />
                <Segmented
                  name="gif-fps"
                  legend={t('Akıcılık')}
                  value={fps}
                  onChange={setFps}
                  options={[
                    { value: '8', label: t('Az') },
                    { value: '12', label: t('Normal') },
                    { value: '20', label: t('Çok') },
                  ]}
                />
                <p className="text-sm text-muted">{t('GIF dosyaları büyüktür. Kısa bölüm ve küçük genişlik boyutu düşürür.')}</p>
                {isTooLong && (
                  <p className="text-sm text-bad">{t('En fazla {0} saniyelik bölüm GIF yapılabilir.', MAX_SECONDS)}</p>
                )}
              </div>
              {isBusy ? (
                <button type="button" onClick={() => abort.current?.abort()} className="btn-ghost justify-center py-3">
                  {t('%{0}', percent)} · {t('İptal')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={run}
                  disabled={!info || info.width === 0 || isTooLong}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  <Film size={18} />
                  {t('GIF yap')}
                </button>
              )}
              {result && (
                <div className="surface flex flex-col gap-3 p-4">
                  <img src={result.url} alt={t('GIF önizlemesi')} className="mx-auto max-w-full rounded-lg" />
                  <a
                    href={result.url}
                    download={`${video.file.name.replace(/\.[^.]+$/, '')}.gif`}
                    className="btn-accent justify-center"
                  >
                    <Download size={18} />
                    {t('GIF indir')} ({formatBytes(result.size)})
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
