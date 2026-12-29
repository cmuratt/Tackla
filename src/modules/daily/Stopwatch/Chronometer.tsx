import { useEffect, useRef, useState } from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { isEnglish, t } from '../../../i18n';
import { formatPrecise, largeText } from './utils';

export function Chronometer({ isLarge }: { isLarge: boolean }) {
  const [isRunning, setIsRunning] = useState(false);
  const [ms, setMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const base = useRef({ total: 0, since: 0 });

  const now = () => base.current.total + performance.now() - base.current.since;
  const format = (value: number) => formatPrecise(value, isEnglish() ? '.' : ',');

  useEffect(() => {
    if (!isRunning) return;
    let frame = requestAnimationFrame(function tick() {
      setMs(now());
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [isRunning]);

  const toggle = () => {
    if (isRunning) {
      base.current.total = now();
      setMs(base.current.total);
    } else {
      base.current.since = performance.now();
    }
    setIsRunning(!isRunning);
  };

  const reset = () => {
    base.current = { total: 0, since: 0 };
    setIsRunning(false);
    setMs(0);
    setLaps([]);
  };

  return (
    <>
      <p
        className={`display text-center tabular-nums ${isLarge ? '' : 'text-5xl sm:text-7xl'}`}
        style={isLarge ? largeText(format(ms)) : undefined}
        role="timer"
      >
        {format(ms)}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={toggle} className="btn-accent min-w-32 justify-center">
          {isRunning ? <Pause size={18} /> : <Play size={18} />}
          {isRunning ? t('Durdur') : ms > 0 ? t('Devam et') : t('Başlat')}
        </button>
        {isRunning && (
          <button type="button" onClick={() => setLaps([now(), ...laps])} className="btn-ghost">
            <Flag size={18} />
            {t('Tur')}
          </button>
        )}
        {!isRunning && ms > 0 && (
          <button type="button" onClick={reset} className="btn-ghost">
            <RotateCcw size={18} />
            {t('Sıfırla')}
          </button>
        )}
      </div>
      {laps.length > 0 && (
        <ol className={`${isLarge ? 'max-h-[22vh] max-w-2xl' : 'max-h-80'} w-full divide-y divide-line overflow-y-auto border-t border-line`}>
          {laps.map((lap, index) => (
            <li key={lap} className="grid grid-cols-3 gap-2 py-2.5 tabular-nums">
              <span className="text-muted">{t('{0}. tur', String(laps.length - index))}</span>
              <span className="text-center font-semibold">+{format(lap - (laps[index + 1] ?? 0))}</span>
              <span className="text-right text-muted">{format(lap)}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
