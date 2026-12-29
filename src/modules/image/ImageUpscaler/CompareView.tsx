import { useRef, useState, type FC, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t } from '../../../i18n';

interface CompareViewProps {
  beforeUrl: string;
  afterUrl: string;
  /** Büyütülmüş görselin boyutu */
  width: number;
  height: number;
}

/** Aynı görselin iki hali üst üste: çubuğun solu özgün, sağı büyütülmüş. */
export const CompareView: FC<CompareViewProps> = ({ beforeUrl, afterUrl, width, height }) => {
  const [split, setSplit] = useState(50);
  const frame = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const move = (e: PointerEvent) => {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect || !isDragging.current) return;
    setSplit(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
  };

  const handleKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
    if (!step) return;
    e.preventDefault();
    setSplit((value) => Math.max(0, Math.min(100, value + step)));
  };

  return (
    <ZoomPane width={width} height={height}>
      <div
        ref={frame}
        onPointerDown={(e) => {
          isDragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onPointerUp={() => (isDragging.current = false)}
        onPointerCancel={() => (isDragging.current = false)}
        className="relative size-full cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-lg"
      >
        <img src={afterUrl} alt={t('Büyütülmüş fotoğraf')} draggable={false} className="absolute inset-0 size-full" />
        <img
          src={beforeUrl}
          alt={t('Özgün fotoğraf')}
          draggable={false}
          className="absolute inset-0 size-full"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        />
        <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/65 px-2 py-1 text-xs font-semibold text-white">
          {t('Özgün')}
        </span>
        <span className="pointer-events-none absolute right-2 top-2 rounded-md bg-black/65 px-2 py-1 text-xs font-semibold text-white">
          {t('Büyütülmüş')}
        </span>
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white"
          style={{ left: `${split}%` }}
        >
          <span
            role="slider"
            tabIndex={0}
            aria-label={t('Önce ve sonra karşılaştırması')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(split)}
            onKeyDown={handleKey}
            className="pointer-events-auto absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-black shadow"
          >
            <ChevronsLeftRight size={20} />
          </span>
        </div>
      </div>
    </ZoomPane>
  );
};
