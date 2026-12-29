import { useEffect, useRef, type FC, type PointerEvent } from 'react';
import { t } from '../../i18n';

export interface VideoInfo {
  duration: number;
  width: number;
  height: number;
}

interface VideoTrimProps {
  src: string;
  duration: number;
  start: number;
  end: number;
  disabled?: boolean;
  /** Yalnızca ses oynatıcısı gösterir */
  audioOnly?: boolean;
  /** Verilirse önizleme sesli olur ve bu kazançla çalınır (1 = özgün) */
  gain?: number;
  /** Oynatma seçili aralıkta kalır */
  playSelection?: boolean;
  onRange: (start: number, end: number) => void;
  /** Süre ve boyut öğrenilince bir kez çağrılır */
  onInfo: (info: VideoInfo) => void;
  onError: () => void;
}

const MIN_LENGTH = 0.2;

interface TimeFieldProps {
  label: string;
  value: number;
  max: number;
  disabled: boolean;
  onValue: (value: number) => void;
}

const TimeField: FC<TimeFieldProps> = ({ label, value, max, disabled, onValue }) => (
  <label className="flex items-center gap-2 text-sm">
    {label}
    <input
      type="number"
      min={0}
      max={Math.floor(max * 10) / 10}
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

/** Video veya ses önizlemesi ve altında başlangıç/bitiş seçici. */
export const VideoTrim: FC<VideoTrimProps> = ({ src, duration, start, end, disabled = false, audioOnly = false, gain, playSelection = false, onRange, onInfo, onError }) => {
  const videoRef = useRef<HTMLMediaElement | null>(null);
  const amplifier = useRef<{ context: AudioContext; node: GainNode } | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const active = useRef<'start' | 'end' | null>(null);

  useEffect(() => {
    if (amplifier.current && gain !== undefined) amplifier.current.node.gain.value = gain;
  }, [gain]);
  useEffect(() => () => {
    amplifier.current?.context.close();
    amplifier.current = null;
  }, []);

  /** Oynatıcının kendi sesi en çok 1 olabildiği için yükseltme ses grafiğinde yapılır */
  const amplify = (element: HTMLMediaElement) => {
    if (gain === undefined) return;
    if (!amplifier.current) {
      if (gain === 1) return;
      const context = new AudioContext();
      const node = context.createGain();
      context.createMediaElementSource(element).connect(node).connect(context.destination);
      amplifier.current = { context, node };
    }
    amplifier.current.node.gain.value = gain;
    amplifier.current.context.resume();
  };

  const seek = (time: number) => {
    if (videoRef.current) videoRef.current.currentTime = time;
  };

  const setStart = (value: number) => {
    const next = Math.max(0, Math.min(end - MIN_LENGTH, value));
    onRange(next, end);
    seek(next);
  };

  const setEnd = (value: number) => {
    const next = Math.min(duration, Math.max(start + MIN_LENGTH, value));
    onRange(start, next);
    seek(next);
  };

  const timeAt = (e: PointerEvent) => {
    const rect = barRef.current?.getBoundingClientRect();
    return rect ? ((e.clientX - rect.left) / rect.width) * duration : 0;
  };

  const drag = (e: PointerEvent) => {
    if (active.current === 'start') setStart(timeAt(e));
    if (active.current === 'end') setEnd(timeAt(e));
  };

  const Player = audioOnly ? 'audio' : 'video';

  return (
    <div className="surface flex flex-col gap-4 p-3">
      <Player
        ref={(element: HTMLMediaElement | null) => {
          videoRef.current = element;
        }}
        src={src}
        controls
        muted={gain === undefined}
        playsInline
        onPlay={(e) => {
          const { currentTime } = e.currentTarget;
          if (playSelection && (currentTime < start - 0.05 || currentTime >= end - 0.05)) seek(start);
          amplify(e.currentTarget);
        }}
        onTimeUpdate={(e) => {
          if (playSelection && !e.currentTarget.paused && e.currentTarget.currentTime >= end) e.currentTarget.pause();
        }}
        onDurationChange={(e) => {
          const video = e.currentTarget;
          if (Number.isFinite(video.duration)) {
            if (video.currentTime > 0 && duration === 0) video.currentTime = 0;
            const { videoWidth: width = 0, videoHeight: height = 0 } = video as Partial<HTMLVideoElement>;
            onInfo({ duration: video.duration, width, height });
          } else {
            // Kaydediciden çıkan WebM'de süre yazmaz; sona atlayınca tarayıcı hesaplar
            video.currentTime = 1e7;
          }
        }}
        onError={onError}
        className={audioOnly ? 'w-full' : 'max-h-[60vh] w-full rounded-lg bg-black'}
      />
      {duration > 0 && (
        <>
          <div className="px-2">
            <div
              ref={barRef}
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
              className="relative h-10 cursor-ew-resize touch-none rounded-md bg-sunken"
            >
              <span
                className="absolute inset-y-0 bg-enamel/30"
                style={{ left: `${(start / duration) * 100}%`, right: `${(1 - end / duration) * 100}%` }}
              />
              {[start, end].map((value, index) => (
                <span
                  key={index}
                  className="absolute top-0 h-full w-2 -translate-x-1/2 rounded-full bg-ink"
                  style={{ left: `${(value / duration) * 100}%` }}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-2">
            <TimeField label={t('Başlangıç')} value={start} max={duration} disabled={disabled} onValue={setStart} />
            <TimeField label={t('Bitiş')} value={end} max={duration} disabled={disabled} onValue={setEnd} />
            <span className="ml-auto text-sm text-muted tabular-nums">
              {t('{0} sn seçili', (end - start).toFixed(1))}
            </span>
          </div>
        </>
      )}
    </div>
  );
};
