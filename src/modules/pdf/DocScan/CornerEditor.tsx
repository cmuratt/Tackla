import { useRef, useState, type FC, type KeyboardEvent, type PointerEvent } from 'react';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t, type MessageKey } from '../../../i18n';
import type { Corners, Point, ScanPage } from './types';

interface CornerEditorProps {
  page: ScanPage;
  /** Köşe bırakılınca çağrılır */
  onChange: (corners: Corners) => void;
}

const NAMES: MessageKey[] = ['Sol üst köşe', 'Sağ üst köşe', 'Sağ alt köşe', 'Sol alt köşe'];
const LENS = 120;
const LENS_ZOOM = 2.5;

/** Fotoğrafın üzerinde kâğıdın dört köşesi; sürüklerken parmağın altını büyüteç gösterir */
export const CornerEditor: FC<CornerEditorProps> = ({ page, onChange }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(400);
  const [draft, setDraft] = useState<{ index: number; corners: Corners } | null>(null);
  const corners = draft?.corners ?? page.corners;

  const withCorner = (index: number, { x, y }: Point) =>
    corners.map((corner, i) =>
      i === index ? { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) } : corner
    ) as Corners;

  const handleMove = (e: PointerEvent) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!draft || !rect) return;
    const at = { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
    setDraft({ index: draft.index, corners: withCorner(draft.index, at) });
  };

  const finish = () => {
    if (draft) onChange(draft.corners);
    setDraft(null);
  };

  const handleKey = (e: KeyboardEvent, index: number) => {
    const step = e.shiftKey ? 0.02 : 0.004;
    const [dx, dy] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[
      e.key
    ] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    onChange(withCorner(index, { x: corners[index].x + dx, y: corners[index].y + dy }));
  };

  const { width, height } = page.source;
  const points = corners.map((corner) => `${corner.x * 100},${corner.y * 100}`).join(' ');
  const active = draft && corners[draft.index];

  return (
    <ZoomPane width={width} height={height} gutterClassName="p-3">
      <div ref={boxRef} className="relative size-full select-none">
        <img src={page.url} alt={t('Çekilen fotoğraf')} draggable={false} className="block h-full w-full rounded" />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path d={`M0 0H100V100H0Z M${points.replaceAll(' ', 'L')}Z`} fillRule="evenodd" className="fill-ink/45" />
          <polygon
            points={points}
            fill="none"
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
            className="stroke-white"
          />
          <polygon
            points={points}
            fill="none"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className="stroke-enamel"
          />
        </svg>
        {corners.map((corner, index) => (
          <button
            key={index}
            type="button"
            aria-label={t(NAMES[index])}
            onKeyDown={(e) => handleKey(e, index)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setShown(boxRef.current?.clientWidth ?? 400);
              setDraft({ index, corners });
            }}
            onPointerMove={handleMove}
            onPointerUp={finish}
            onPointerCancel={() => setDraft(null)}
            className="absolute grid size-11 -translate-1/2 cursor-move touch-none place-items-center"
            style={{ left: `${corner.x * 100}%`, top: `${corner.y * 100}%` }}
          >
            <span className="block size-5 rounded-full border-2 border-white bg-enamel shadow" />
          </button>
        ))}
        {active && (
          <div
            aria-hidden
            className={`pointer-events-none absolute top-2 overflow-hidden rounded-full border-2 border-white shadow-lg ${
              active.x < 0.5 ? 'right-2' : 'left-2'
            }`}
            style={{
              width: LENS,
              height: LENS,
              backgroundImage: `url(${page.url})`,
              backgroundSize: `${shown * LENS_ZOOM}px auto`,
              backgroundPosition: `${LENS / 2 - active.x * shown * LENS_ZOOM}px ${
                LENS / 2 - (active.y * shown * LENS_ZOOM * height) / width
              }px`,
            }}
          >
            <span className="absolute top-1/2 left-0 h-px w-full bg-enamel" />
            <span className="absolute top-0 left-1/2 h-full w-px bg-enamel" />
          </div>
        )}
      </div>
    </ZoomPane>
  );
};
