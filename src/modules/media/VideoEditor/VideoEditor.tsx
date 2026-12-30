import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, RotateCw, Scissors, Trash2 } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { VideoTrim } from '../../../components/common/VideoTrim';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { isEnglish, t } from '../../../i18n';
import type { Clip, Rotation } from './types';
import { convertVideo, formatBytes, readInfo, turnedInfo, type MaxHeight, type Quality, type VideoJob } from './utils';

const tool = getToolById('video-editor')!;

type Speed = '0.5' | '1' | '1.25' | '1.5' | '2';

export default function VideoEditor() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const [speed, setSpeed] = useState<Speed>('1');
  const [quality, setQuality] = useRemembered<Quality>('video-quality', 'balanced');
  const [maxHeight, setMaxHeight] = useRemembered<MaxHeight>('video-height', '0');
  const [mute, setMute] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, t('{0}_duzenlenmis.mp4', clips[0]?.file.name.replace(/\.[^.]+$/, '') ?? ''));
  const job = useRef<VideoJob | null>(null);

  useEffect(() => () => job.current?.cancel(), []);
  const nextId = useRef(1);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const held = urls.current;
    return () => held.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );

  const isBusy = percent !== null;
  const active = clips.find((clip) => clip.id === activeId) ?? clips[0];
  const total = clips.reduce((sum, clip) => sum + clip.end - clip.start, 0) / Number(speed);
  const isSupported = typeof VideoEncoder !== 'undefined';

  /** Ayar değişince eski sonuç geçersiz olur */
  const change = (next: (prev: Clip[]) => Clip[]) => {
    setClips(next);
    setResult(null);
  };
  const patch = (id: number, next: Partial<Clip>) =>
    change((prev) => prev.map((clip) => (clip.id === id ? { ...clip, ...next } : clip)));

  const add = async (files: File[]) => {
    setError(null);
    setIsOpening(true);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      try {
        const info = await readInfo(url);
        if (info.width === 0) throw new Error(t('Tarayıcı bu videoyu açamıyor.'));
        const id = nextId.current++;
        change((prev) => [...prev, { id, file, url, info, start: 0, end: info.duration, rotation: 0 }]);
        setActiveId(id);
      } catch (err) {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
        setError(`${file.name}: ${(err as Error).message}`);
      }
    }
    setIsOpening(false);
  };

  const remove = (clip: Clip) => {
    URL.revokeObjectURL(clip.url);
    urls.current.delete(clip.url);
    change((prev) => prev.filter((item) => item.id !== clip.id));
  };

  const move = (index: number, step: -1 | 1) =>
    change((prev) => {
      const next = [...prev];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });

  const run = async () => {
    if (clips.length === 0) return;
    setError(null);
    setResult(null);
    setPercent(0);
    const current = convertVideo(
      clips,
      { quality, maxHeight: Number(maxHeight), mute, speed: Number(speed) },
      setPercent
    );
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

  const iconButton =
    'grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink disabled:opacity-30';

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        {!isSupported && (
          <Notice tone="bad">
            {t('Bu tarayıcı video dönüştürmeyi desteklemiyor. Chrome, Edge veya güncel Safari deneyin.')}
          </Notice>
        )}
        <FileDrop
          accept="video/*,.mp4,.mov,.mkv,.webm"
          multiple
          compact={clips.length > 0}
          disabled={isBusy || isOpening || !isSupported}
          title={
            clips.length > 1
              ? t('{0} video', clips.length)
              : active
                ? `${active.file.name} · ${formatBytes(active.file.size)}`
                : t('Videoyu buraya sürükleyin')
          }
          hint={`${t('MP4, MOV, MKV ve WebM desteklenir.')} ${t('Birleştirmek için birden çok video seçin.')}`}
          buttonLabel={clips.length > 0 ? t('Video ekle') : t('Video seç')}
          onFiles={add}
        />

        {active && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex min-w-0 flex-col gap-4">
              <VideoTrim
                key={active.url}
                src={active.url}
                duration={active.info.duration}
                start={active.start}
                end={active.end}
                rotation={active.rotation}
                rate={Number(speed)}
                disabled={isBusy}
                onRange={(start, end) => patch(active.id, { start, end })}
                onInfo={() => undefined}
                onError={() => setError(t('Tarayıcı bu videoyu açamıyor.'))}
              />
              {clips.length > 1 && (
                <ol
                  className="surface flex flex-col divide-y divide-line px-3"
                  aria-label={t('Birleştirilecek videolar')}
                >
                  {clips.map((clip, index) => (
                    <li key={clip.id} className="flex items-center gap-1 py-2">
                      <button
                        type="button"
                        aria-pressed={clip.id === active.id}
                        onClick={() => setActiveId(clip.id)}
                        className="min-w-0 flex-1 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-sunken aria-pressed:bg-sunken"
                      >
                        <span className="block truncate font-semibold">
                          {index + 1}. {clip.file.name}
                        </span>
                        <span className="text-muted tabular-nums">
                          {t('{0} sn', (clip.end - clip.start).toFixed(1))} · {turnedInfo(clip).width} ×{' '}
                          {turnedInfo(clip).height}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={t('Yukarı taşı')}
                        disabled={isBusy || index === 0}
                        onClick={() => move(index, -1)}
                        className={iconButton}
                      >
                        <ArrowUp size={17} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('Aşağı taşı')}
                        disabled={isBusy || index === clips.length - 1}
                        onClick={() => move(index, 1)}
                        className={iconButton}
                      >
                        <ArrowDown size={17} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('{0} dosyasını listeden çıkar', clip.file.name)}
                        disabled={isBusy}
                        onClick={() => remove(clip)}
                        className={iconButton}
                      >
                        <Trash2 size={17} />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div className="flex flex-col gap-4">
              <fieldset disabled={isBusy} className="surface flex min-w-0 flex-col gap-4 p-4">
                <button
                  type="button"
                  onClick={() => patch(active.id, { rotation: ((active.rotation + 90) % 360) as Rotation })}
                  className="btn-ghost justify-center"
                >
                  <RotateCw size={17} />
                  {clips.length > 1 ? t('Bu videoyu döndür') : t('Döndür')}
                  {active.rotation > 0 && <span className="text-muted tabular-nums">{active.rotation}°</span>}
                </button>
                <Segmented
                  name="video-speed"
                  legend={t('Hız')}
                  value={speed}
                  onChange={(next) => {
                    setSpeed(next);
                    setResult(null);
                  }}
                  options={(['0.5', '1', '1.25', '1.5', '2'] as const).map((value) => ({
                    value,
                    label: `${value.replace('.', isEnglish() ? '.' : ',')}×`,
                  }))}
                />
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
                <p className="text-sm text-muted">
                  {clips.length > 1 && `${t('Farklı boyuttaki videolar ilk videonun çerçevesine sığdırılır.')} `}
                  {t('Uzun videolar birkaç dakika sürebilir, sekmeyi açık tutun.')}
                </p>
              </fieldset>
              {isBusy ? (
                <button type="button" onClick={() => job.current?.cancel()} className="btn-ghost justify-center py-3">
                  {t('%{0}', percent)} · {t('İptal')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={run}
                  disabled={isOpening}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  <Scissors size={18} />
                  {clips.length > 1 ? t('Birleştir ve hazırla') : t('Videoyu hazırla')}
                  <span className="font-normal tabular-nums">({t('{0} sn', total.toFixed(1))})</span>
                </button>
              )}
              {result && (
                <div className="surface flex flex-col gap-3 p-4">
                  <video src={result.url} controls playsInline className="w-full rounded-lg bg-black" />
                  <p className="text-center text-sm text-muted">
                    {formatBytes(clips.reduce((sum, { file }) => sum + file.size, 0))} →{' '}
                    <strong className="text-ink">{formatBytes(result.size)}</strong>
                  </p>
                  <a
                    href={result.url}
                    download={t('{0}_duzenlenmis.mp4', clips[0].file.name.replace(/\.[^.]+$/, ''))}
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
