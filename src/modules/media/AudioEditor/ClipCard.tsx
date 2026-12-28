import { useEffect, useMemo, useRef, type FC, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Pause, Play, Trash2 } from 'lucide-react';
import { t } from '../../../i18n';
import type { Clip } from './types';
import { formatTime, MIN_CLIP, peaksOf } from './utils';

interface ClipCardProps {
  clip: Clip;
  isFirst: boolean;
  isLast: boolean;
  isPlaying: boolean;
  disabled: boolean;
  onRange: (start: number, end: number) => void;
  onPlay: () => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}

const COLUMNS = 200;

export const ClipCard: FC<ClipCardProps> = ({
  clip,
  isFirst,
  isLast,
  isPlaying,
  disabled,
  onRange,
  onPlay,
  onMove,
  onRemove,
}) => {
  const { buffer, start, end } = clip;
  const { duration } = buffer;
  const peaks = useMemo(() => peaksOf(buffer, COLUMNS), [buffer]);
  const active = useRef<'start' | 'end' | null>(null);
  const waveRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (disabled) active.current = null;
  }, [disabled]);

  const setStart = (value: number) => onRange(Math.min(end - MIN_CLIP, Math.max(0, value)), end);
  const setEnd = (value: number) => onRange(start, Math.max(start + MIN_CLIP, Math.min(duration, value)));

  const timeAt = (e: PointerEvent) => {
    const rect = waveRef.current?.getBoundingClientRect();
    return rect ? ((e.clientX - rect.left) / rect.width) * duration : 0;
  };

  const drag = (e: PointerEvent) => {
    if (active.current === 'start') setStart(timeAt(e));
    if (active.current === 'end') setEnd(timeAt(e));
  };

  const percent = (value: number) => `${(value / duration) * 100}%`;
  const iconButton = 'rounded p-2 text-muted hover:bg-sunken hover:text-ink disabled:opacity-30';

  const timeField = (label: string, value: number, onValue: (value: number) => void) => (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <input
        type="number"
        min={0}
        max={Math.floor(duration * 10) / 10}
        step={0.1}
        disabled={disabled}
        value={Math.round(value * 10) / 10}
        onChange={(e) => {
          if (e.target.value !== '') onValue(Number(e.target.value));
        }}
        className="input-base w-24 tabular-nums"
      />
    </label>
  );

  return (
    <li className="surface flex flex-col gap-3 p-4">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onPlay}
          disabled={disabled}
          aria-label={isPlaying ? t('Durdur') : t('Dinle')}
          className="btn-ghost p-2"
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <span className="min-w-0 flex-1 truncate px-2 font-semibold">{clip.name}</span>
        <button type="button" aria-label={t('Öne al')} disabled={isFirst || disabled} onClick={() => onMove(-1)} className={iconButton}>
          <ArrowUp size={16} />
        </button>
        <button type="button" aria-label={t('Arkaya al')} disabled={isLast || disabled} onClick={() => onMove(1)} className={iconButton}>
          <ArrowDown size={16} />
        </button>
        <button type="button" aria-label={t('Listeden Çıkar')} disabled={disabled} onClick={onRemove} className={iconButton}>
          <Trash2 size={16} />
        </button>
      </div>

      <div className="px-2">
        <div
          ref={waveRef}
          onPointerDown={(e) => {
            if (disabled) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const time = timeAt(e);
            active.current = Math.abs(time - start) <= Math.abs(time - end) ? 'start' : 'end';
            drag(e);
          }}
          onPointerMove={drag}
          onPointerUp={() => (active.current = null)}
          onPointerCancel={() => (active.current = null)}
          className="relative h-20 cursor-ew-resize touch-none rounded-md bg-sunken"
        >
          <svg viewBox={`0 0 ${COLUMNS} 100`} preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
            {peaks.map((peak, index) => {
              const time = ((index + 0.5) / COLUMNS) * duration;
              const height = Math.max(2, peak * 88);
              return (
                <rect
                  key={index}
                  x={index + 0.15}
                  y={50 - height / 2}
                  width={0.7}
                  height={height}
                  fill={time >= start && time <= end ? 'var(--enamel)' : 'var(--border-active)'}
                />
              );
            })}
          </svg>
          {[start, end].map((value, index) => (
            <span
              key={index}
              className="pointer-events-none absolute top-0 h-full w-1.5 -translate-x-1/2 rounded-full bg-ink"
              style={{ left: percent(value) }}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {timeField(t('Başlangıç'), start, setStart)}
        {timeField(t('Bitiş'), end, setEnd)}
        <span className="ml-auto text-sm text-muted tabular-nums">
          {formatTime(end - start)} / {formatTime(duration)}
        </span>
      </div>
    </li>
  );
};
