import { useLayoutEffect, useRef, useState, type FC, type ReactNode } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { t } from '../../i18n';
import { useZoomGesture } from './useZoomGesture';

interface ZoomPaneProps {
  /** İçeriğin en boy oranı ve %100'deki en büyük boyutu, piksel */
  width: number;
  height: number;
  /** Küçük içerik de alanı doldursun (PDF sayfası gibi) */
  isStretched?: boolean;
  /** İçerik kutusunun ek sınıfları; içerik bu kutuyu tam kaplamalıdır */
  className?: string;
  /** Kenara taşan tutamaklar kesilmesin diye bırakılan boşluk */
  gutterClassName?: string;
  /** Yakınlaştırma düğmelerinin yanına konacaklar */
  controls?: ReactNode;
  onZoom?: (zoom: number) => void;
  children: ReactNode;
}

const MAX_ZOOM = 5;
const BUTTON_STEP = 1.5;
/** Bu kadar ms ara verilirse yeni bir yakınlaştırma hareketi sayılır */
const GESTURE_GAP = 300;

/** Üzerinde çalışılan görseli yakınlaştırır: Ctrl + kaydırma, iki parmak veya düğmeler. */
export const ZoomPane: FC<ZoomPaneProps> = ({
  width,
  height,
  isStretched,
  className = '',
  gutterClassName = '',
  controls,
  onZoom,
  children,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pane, setPane] = useState<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const current = useRef(1);
  /** İçeriğin (oran olarak) hangi noktası ekranda nereye gelmeli */
  const anchor = useRef<{ fx: number; fy: number; x: number; y: number } | null>(null);

  const held = useRef<{ fx: number; fy: number; x: number; y: number; time: number } | null>(null);

  const align = () => {
    const [content, target] = [contentRef.current, anchor.current];
    anchor.current = null;
    if (!pane || !content || !target) return;
    const rect = content.getBoundingClientRect();
    pane.scrollBy({
      left: rect.left + target.fx * rect.width - target.x,
      top: rect.top + target.fy * rect.height - target.y,
      behavior: 'instant',
    });
  };
  useLayoutEffect(() => {
    align();
  });

  const zoomBy = (factor: number, x: number, y: number, dx = 0, dy = 0) => {
    const rect = contentRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Aynı hareket sürerken ilk nokta korunur; içerik alanı doldurana kadar ortalandığı için kayardı
    const last = held.current;
    const isSameGesture =
      last !== null && performance.now() - last.time < GESTURE_GAP && Math.hypot(x - dx - last.x, y - dy - last.y) < 2;
    const { fx, fy } = isSameGesture
      ? last
      : { fx: (x - dx - rect.left) / rect.width, fy: (y - dy - rect.top) / rect.height };
    anchor.current = { fx, fy, x, y };
    held.current = { fx, fy, x, y, time: performance.now() };
    const next = Math.min(MAX_ZOOM, Math.max(1, current.current * factor));
    if (next === current.current) {
      align();
      return;
    }
    current.current = next;
    setZoom(next);
    onZoom?.(next);
  };
  useZoomGesture(pane, ({ factor, x, y, dx, dy }) => zoomBy(factor, x, y, dx, dy));

  const zoomFromCenter = (factor: number) => {
    const rect = pane?.getBoundingClientRect();
    if (rect) zoomBy(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  const ratio = width / height;
  const limits = ['100%', `${70 * ratio}vh`, ...(isStretched ? [] : [`${width}px`])];

  return (
    <div>
      <div ref={setPane} className={`max-h-[80vh] overflow-auto ${gutterClassName}`}>
        <div
          ref={contentRef}
          className={`relative mx-auto ${className}`}
          style={{ aspectRatio: `${width} / ${height}`, width: `calc(min(${limits.join(', ')}) * ${zoom})` }}
        >
          {children}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-sm">
        {controls}
        <div
          role="group"
          aria-label={t('Yakınlaştırma')}
          title={t('Ctrl + kaydırma veya iki parmakla da yakınlaştırabilirsiniz')}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            aria-label={t('Uzaklaştır')}
            disabled={zoom === 1}
            onClick={() => zoomFromCenter(1 / BUTTON_STEP)}
            className="rounded p-2 hover:bg-sunken disabled:opacity-30"
          >
            <ZoomOut size={18} />
          </button>
          <span className="w-12 text-center tabular-nums">%{Math.round(zoom * 100)}</span>
          <button
            type="button"
            aria-label={t('Yakınlaştır')}
            disabled={zoom === MAX_ZOOM}
            onClick={() => zoomFromCenter(BUTTON_STEP)}
            className="rounded p-2 hover:bg-sunken disabled:opacity-30"
          >
            <ZoomIn size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
