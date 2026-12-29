import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { t } from '../../../i18n';
import { formatClock, largeText, scheduleAlarm } from './utils';

const PRESETS = [1, 5, 10, 25, 45];
type Status = 'idle' | 'running' | 'paused' | 'done';

export function Countdown({ isLarge }: { isLarge: boolean }) {
  const [fields, setFields] = useState({ hours: '0', minutes: '5', seconds: '0' });
  const [status, setStatus] = useState<Status>('idle');
  const [left, setLeft] = useState(0);
  const endsAt = useRef(0);
  const alarm = useRef<AudioContext | null>(null);

  const read = (text: string, max: number) => Math.min(max, Math.max(0, Math.floor(Number(text)) || 0));
  const total = (read(fields.hours, 99) * 3600 + read(fields.minutes, 59) * 60 + read(fields.seconds, 59)) * 1000;

  const silence = () => {
    alarm.current?.close();
    alarm.current = null;
  };

  useEffect(() => silence, []);

  useEffect(() => {
    if (status !== 'running') return;
    const originalTitle = document.title;
    const tick = () => {
      const rest = Math.max(0, endsAt.current - Date.now());
      setLeft(rest);
      document.title = formatClock(Math.ceil(rest / 1000));
      if (rest === 0) setStatus('done');
    };
    tick();
    const timer = setInterval(tick, 200);
    return () => {
      clearInterval(timer);
      document.title = originalTitle;
    };
  }, [status]);

  const start = (duration: number) => {
    if (duration <= 0) return;
    silence();
    endsAt.current = Date.now() + duration;
    alarm.current = scheduleAlarm(duration);
    setLeft(duration);
    setStatus('running');
  };

  const pause = () => {
    silence();
    setLeft(Math.max(0, endsAt.current - Date.now()));
    setStatus('paused');
  };

  const reset = () => {
    silence();
    setStatus('idle');
  };

  if (status === 'idle') {
    const inputs = [
      ['hours', t('Saat'), 99],
      ['minutes', t('Dakika'), 59],
      ['seconds', t('Saniye'), 59],
    ] as const;
    return (
      <form
        className="flex w-full flex-col items-center gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          start(total);
        }}
      >
        <div className="grid w-full max-w-sm grid-cols-3 gap-3">
          {inputs.map(([key, label, max]) => (
            <label key={key} className="flex flex-col gap-1.5 text-center text-sm font-semibold">
              {label}
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={max}
                value={fields[key]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
                className="input-base text-center text-3xl tabular-nums"
              />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {PRESETS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => setFields({ hours: '0', minutes: String(minutes), seconds: '0' })}
              className="btn-ghost px-3 py-1.5 text-sm"
            >
              {t('{0} dk', String(minutes))}
            </button>
          ))}
        </div>
        <button type="submit" disabled={total === 0} className="btn-accent min-w-32 justify-center disabled:opacity-50">
          <Play size={18} />
          {t('Başlat')}
        </button>
      </form>
    );
  }

  const clock = formatClock(Math.ceil(left / 1000));

  return (
    <>
      <p
        className={`display text-center tabular-nums ${isLarge ? '' : 'text-6xl sm:text-8xl'}`}
        style={isLarge ? largeText(clock) : undefined}
        role="timer"
      >
        {clock}
      </p>
      <p className="h-6 font-semibold" role="status">
        {status === 'done' ? t('Süre doldu!') : status === 'paused' ? t('Duraklatıldı') : ''}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {status === 'running' && (
          <button type="button" onClick={pause} className="btn-accent min-w-32 justify-center">
            <Pause size={18} />
            {t('Duraklat')}
          </button>
        )}
        {status === 'paused' && (
          <button type="button" onClick={() => start(left)} className="btn-accent min-w-32 justify-center">
            <Play size={18} />
            {t('Devam et')}
          </button>
        )}
        <button type="button" onClick={reset} className="btn-ghost">
          <RotateCcw size={18} />
          {t('Yeni süre')}
        </button>
      </div>
    </>
  );
}
