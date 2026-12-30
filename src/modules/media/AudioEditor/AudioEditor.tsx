import { useEffect, useRef, useState } from 'react';
import { Download, Scissors } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { t } from '../../../i18n';
import { ClipCard } from './ClipCard';
import type { AudioFormat, Clip } from './types';
import { decodeFile, exportMix, formatBytes, formatTime } from './utils';

const tool = getToolById('audio-editor')!;

export default function AudioEditor() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [format, setFormat] = useRemembered<AudioFormat>('audio-format', 'mp3');
  const [fade, setFade] = useState(false);
  const [busy, setBusy] = useState<'open' | 'export' | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; size: number; format: AudioFormat } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, `${t('duzenlenmis_ses')}.${result?.format}`);

  const nextId = useRef(1);
  const player = useRef<AudioContext | null>(null);

  const stop = () => {
    player.current?.close();
    player.current = null;
    setPlayingId(null);
  };

  useEffect(
    () => () => {
      player.current?.close();
      player.current = null;
    },
    []
  );

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  /** Parçalar değişince eski sonuç geçersiz olur */
  const change = (next: (prev: Clip[]) => Clip[]) => {
    stop();
    setClips(next);
    setResult(null);
  };

  const add = async (files: File[]) => {
    setError(null);
    setBusy('open');
    for (const file of files) {
      try {
        const buffer = await decodeFile(file);
        const clip: Clip = { id: nextId.current++, name: file.name, buffer, start: 0, end: buffer.duration };
        change((prev) => [...prev, clip]);
      } catch (err) {
        setError((err as Error).message);
      }
    }
    setBusy(null);
  };

  const play = (clip: Clip) => {
    const wasPlaying = playingId === clip.id;
    stop();
    if (wasPlaying) return;
    const context = new AudioContext();
    const source = context.createBufferSource();
    source.buffer = clip.buffer;
    source.connect(context.destination);
    source.onended = () => {
      if (player.current === context) stop();
    };
    source.start(0, clip.start, clip.end - clip.start);
    player.current = context;
    setPlayingId(clip.id);
  };

  const move = (index: number, step: -1 | 1) =>
    change((prev) => {
      const next = [...prev];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });

  const handleExport = async () => {
    stop();
    setError(null);
    setBusy('export');
    try {
      const blob = await exportMix(clips, { format, fade });
      setResult({ url: URL.createObjectURL(blob), size: blob.size, format });
    } catch {
      setError(t('Ses dosyası oluşturulamadı.'));
    } finally {
      setBusy(null);
    }
  };

  const total = clips.reduce((sum, clip) => sum + clip.end - clip.start, 0);

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus"
          multiple
          compact={clips.length > 0}
          disabled={busy !== null}
          title={
            busy === 'open'
              ? t('Ses dosyası açılıyor')
              : clips.length > 0
                ? t('{0} parça', clips.length)
                : t('Ses dosyalarını buraya sürükleyin')
          }
          hint={t('Tek dosyayı kırpabilir, birkaç dosyayı arka arkaya ekleyebilirsiniz.')}
          buttonLabel={clips.length > 0 ? t('Ses ekle') : t('Ses seç')}
          onFiles={add}
        />

        {clips.length > 0 && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <ol className="flex min-w-0 flex-col gap-3">
              {clips.map((clip, index) => (
                <ClipCard
                  key={clip.id}
                  clip={clip}
                  isFirst={index === 0}
                  isLast={index === clips.length - 1}
                  isPlaying={playingId === clip.id}
                  disabled={busy !== null}
                  onRange={(start, end) =>
                    change((prev) => prev.map((item) => (item.id === clip.id ? { ...item, start, end } : item)))
                  }
                  onPlay={() => play(clip)}
                  onMove={(step) => move(index, step)}
                  onRemove={() => change((prev) => prev.filter((item) => item.id !== clip.id))}
                />
              ))}
            </ol>

            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <p className="flex justify-between text-sm">
                  <span className="text-muted">{t('Toplam süre')}</span>
                  <strong className="tabular-nums">{formatTime(total)}</strong>
                </p>
                <Segmented
                  name="audio-format"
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
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={fade}
                    onChange={(e) => {
                      setFade(e.target.checked);
                      setResult(null);
                    }}
                    className="size-4 accent-ink"
                  />
                  {t('Başını ve sonunu yumuşat')}
                </label>
              </div>
              {result ? (
                <div className="surface flex flex-col gap-3 p-4">
                  <audio src={result.url} controls className="w-full" />
                  <a href={result.url} download={`${t('duzenlenmis_ses')}.${result.format}`} className="btn-accent justify-center py-3">
                    <Download size={18} />
                    {t('Sesi indir')} ({formatBytes(result.size)})
                  </a>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={busy !== null}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  <Scissors size={18} />
                  {busy === 'export' ? t('Hazırlanıyor') : clips.length > 1 ? t('Kırp ve birleştir') : t('Kırp')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
