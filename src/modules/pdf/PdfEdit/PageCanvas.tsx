import { useEffect, useRef, useState, type FC, type PointerEvent, type ReactNode } from 'react';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t } from '../../../i18n';
import { BASELINE, bounds, fontStack, handleAt, LINE_HEIGHT, moveBy, penPath, resizeTo, shapePath } from './geometry';
import type { EditTool, Item, PageSize, Point, Style, TextItem } from './types';
import { drawPage, type PdfView } from './utils';

interface PageCanvasProps {
  view: PdfView;
  pageIndex: number;
  /** Sayfa geçiş düğmeleri */
  controls: ReactNode;
  items: Item[];
  tool: EditTool;
  style: Style;
  selectedId: number | null;
  editingId: number | null;
  onSelect: (id: number | null) => void;
  onEdit: (id: number | null) => void;
  /** Yeni öğe; çizim bittikten sonra bir kez çağrılır */
  onAdd: (item: Item) => void;
  /** Sürükleme bitince bir kez çağrılır */
  onReplace: (item: Item) => void;
  onPageSize: (size: PageSize) => void;
  onError: (message: string) => void;
}

type Drag = { kind: 'move' | 'resize'; from: Point; original: Item } | { kind: 'draw'; from: Point } | null;

/** Bundan kısa sürükleme tıklama sayılır, punto */
const CLICK_SLOP = 4;
const SHARP_DPI = 330;

const ItemView: FC<{ item: Item }> = ({ item }) => {
  switch (item.kind) {
    case 'text': {
      const box = bounds(item);
      return (
        <g transform={`translate(${item.x} ${item.y})`}>
          <rect width={Math.max(box.width, item.size)} height={box.height} fill="transparent" />
          {item.text.split('\n').map((line, index) => (
            <text
              key={index}
              y={item.size * (BASELINE + index * LINE_HEIGHT)}
              fontSize={item.size}
              fontWeight={item.bold ? 700 : 400}
              fontFamily={fontStack(item)}
              fill={item.color}
              style={{ whiteSpace: 'pre', userSelect: 'none' }}
            >
              {line}
            </text>
          ))}
        </g>
      );
    }
    case 'image':
      return (
        <image
          href={item.url}
          x={item.x}
          y={item.y}
          width={item.width}
          height={item.height}
          preserveAspectRatio="none"
        />
      );
    case 'shape': {
      const isFilled = item.filled && (item.type === 'rect' || item.type === 'ellipse');
      const path = shapePath(item);
      return (
        <g transform={`translate(${item.x} ${item.y})`} strokeLinecap="round">
          {/* İnce çizgi parmakla da tutulabilsin */}
          <path d={path} fill="none" stroke="transparent" strokeWidth={item.stroke + 12} />
          <path
            d={path}
            fill={isFilled ? item.color : 'none'}
            stroke={isFilled ? 'none' : item.color}
            strokeWidth={item.stroke}
          />
        </g>
      );
    }
    case 'pen':
      return (
        <path
          d={penPath(item)}
          fill="none"
          stroke={item.color}
          strokeWidth={item.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={item.highlight ? { opacity: 0.45, mixBlendMode: 'multiply' } : undefined}
        />
      );
    case 'redact':
      return <rect x={item.x} y={item.y} width={item.width} height={item.height} fill="#000000" />;
  }
};

export const PageCanvas: FC<PageCanvasProps> = ({
  view,
  pageIndex,
  controls,
  items,
  tool,
  style,
  selectedId,
  editingId,
  onSelect,
  onEdit,
  onAdd,
  onReplace,
  onPageSize,
  onError,
}) => {
  const [size, setSize] = useState<PageSize>({ width: 595, height: 842 });
  const [draft, setDraft] = useState<Item | null>(null);
  /** Yakından bakınca sayfa daha yüksek çözünürlükte çizilir */
  const [isSharp, setIsSharp] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag>(null);

  useEffect(() => {
    let isCancelled = false;
    drawPage(view, pageIndex, isSharp ? SHARP_DPI : undefined)
      .then(({ canvas, size: next }) => {
        const target = canvasRef.current;
        if (isCancelled || !target) return;
        target.width = canvas.width;
        target.height = canvas.height;
        target.getContext('2d')?.drawImage(canvas, 0, 0);
        setSize(next);
        onPageSize(next);
      })
      .catch(() => {
        if (!isCancelled) onError(t('Sayfa önizlemesi çizilemedi.'));
      });
    return () => {
      isCancelled = true;
    };
  }, [view, pageIndex, isSharp, onPageSize, onError]);

  const pointAt = (e: PointerEvent): Point => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.min(size.width, Math.max(0, ((e.clientX - rect.left) / rect.width) * size.width)),
      y: Math.min(size.height, Math.max(0, ((e.clientY - rect.top) / rect.height) * size.height)),
    };
  };

  const startDrawing = (at: Point): Item | null => {
    const base = { id: Date.now(), page: pageIndex };
    if (tool === 'pen' || tool === 'highlight') {
      const highlight = tool === 'highlight';
      return {
        ...base,
        kind: 'pen',
        points: [at],
        color: style.color,
        stroke: highlight ? style.stroke * 6 : style.stroke,
        highlight,
      };
    }
    if (tool === 'shape') {
      const { shape: type, color, stroke, filled } = style;
      return { ...base, kind: 'shape', type, ...at, width: 0, height: 0, color, stroke, filled };
    }
    return tool === 'redact' ? { ...base, kind: 'redact', ...at, width: 0, height: 0 } : null;
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const at = pointAt(e);
    if (editingId !== null) {
      onEdit(null); // dışarı tıklamak yazmayı bitirir
      return;
    }
    if (tool === 'text') {
      e.preventDefault(); // odak yeni yazı kutusunda kalsın
      const item: TextItem = {
        id: Date.now(),
        page: pageIndex,
        kind: 'text',
        x: at.x,
        y: Math.max(0, at.y - style.size * 0.6),
        text: '',
        size: style.size,
        color: style.color,
        bold: style.bold,
        font: style.font,
      };
      onAdd(item);
      onEdit(item.id);
      return;
    }
    if (tool === 'select') {
      const target = e.target as Element;
      const isHandle = target.hasAttribute('data-handle');
      const id = isHandle ? selectedId : Number(target.closest('[data-id]')?.getAttribute('data-id') ?? NaN);
      const original = items.find((item) => item.id === id);
      onSelect(original?.id ?? null);
      if (!original) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { kind: isHandle ? 'resize' : 'move', from: at, original };
      return;
    }
    const item = startDrawing(at);
    if (!item) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind: 'draw', from: at };
    setDraft(item);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const active = drag.current;
    if (!active) return;
    const at = pointAt(e);
    if (active.kind === 'move') {
      setDraft(moveBy(active.original, at.x - active.from.x, at.y - active.from.y));
    } else if (active.kind === 'resize') {
      setDraft(resizeTo(active.original, at));
    } else {
      setDraft((prev) => {
        if (!prev) return prev;
        if (prev.kind === 'pen') {
          // Fosforlu kalem satır boyunca düz gider
          if (prev.highlight) return { ...prev, points: [prev.points[0], { x: at.x, y: prev.points[0].y }] };
          return { ...prev, points: [...prev.points, at] };
        }
        if (prev.kind === 'shape' && (prev.type === 'line' || prev.type === 'arrow')) {
          return { ...prev, width: at.x - active.from.x, height: at.y - active.from.y };
        }
        if (prev.kind !== 'shape' && prev.kind !== 'redact') return prev;
        return {
          ...prev,
          x: Math.min(active.from.x, at.x),
          y: Math.min(active.from.y, at.y),
          width: Math.abs(at.x - active.from.x),
          height: Math.abs(at.y - active.from.y),
        };
      });
    }
  };

  const handlePointerUp = () => {
    const active = drag.current;
    drag.current = null;
    setDraft(null);
    if (!active || !draft) return;
    if (active.kind !== 'draw') {
      onReplace(draft);
      return;
    }
    if (draft.kind === 'pen') {
      if (!draft.highlight || Math.abs((draft.points[1]?.x ?? draft.points[0].x) - draft.points[0].x) > CLICK_SLOP)
        onAdd(draft);
      return;
    }
    if (draft.kind !== 'shape' && draft.kind !== 'redact') return;
    if (Math.hypot(draft.width, draft.height) > CLICK_SLOP) {
      onAdd(draft);
    } else if (draft.kind === 'shape' && (draft.type === 'check' || draft.type === 'cross')) {
      // Form kutusuna tek tıkla işaret konur
      onAdd({ ...draft, x: active.from.x - 5, y: active.from.y - 5, width: 10, height: 10 });
    }
  };

  const shown = items.filter((item) => item.page === pageIndex).map((item) => (draft?.id === item.id ? draft : item));
  if (draft && !shown.some((item) => item.id === draft.id)) shown.push(draft);
  const selected = shown.find((item) => item.id === selectedId);
  const editing = shown.find((item): item is TextItem => item.kind === 'text' && item.id === editingId);
  const box = selected && selected.id !== editingId ? bounds(selected) : null;
  const handle = selected && box ? handleAt(selected) : null;
  const unit = size.width / 595;

  return (
    <ZoomPane
      width={size.width}
      height={size.height}
      isStretched
      className="@container border border-line bg-white"
      controls={controls}
      onZoom={(zoom) => setIsSharp(zoom > 1.8)}
    >
      <canvas ref={canvasRef} role="img" aria-label={t('Sayfa {0}', pageIndex + 1)} className="block h-full w-full" />
      <svg
        ref={svgRef}
        viewBox={`0 0 ${size.width} ${size.height}`}
        className={`absolute inset-0 h-full w-full ${
          tool === 'select' ? '' : tool === 'text' ? 'cursor-text' : 'cursor-crosshair touch-none'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          drag.current = null;
          setDraft(null);
        }}
        onDoubleClick={(e) => {
          const id = Number((e.target as Element).closest('[data-id]')?.getAttribute('data-id') ?? NaN);
          if (tool === 'select' && items.some((item) => item.id === id && item.kind === 'text')) onEdit(id);
        }}
      >
        {shown.map((item) => (
          <g
            key={item.id}
            data-id={item.id}
            className={tool === 'select' ? 'cursor-move touch-none' : undefined}
            visibility={item.id === editingId ? 'hidden' : undefined}
          >
            <ItemView item={item} />
          </g>
        ))}
        {box && (
          <rect
            x={box.x - 3 * unit}
            y={box.y - 3 * unit}
            width={box.width + 6 * unit}
            height={box.height + 6 * unit}
            fill="none"
            strokeWidth={1.2 * unit}
            strokeDasharray={`${4 * unit}`}
            className="pointer-events-none stroke-enamel"
          />
        )}
        {handle && tool === 'select' && (
          <circle
            data-handle
            cx={handle.x + 3 * unit}
            cy={handle.y + 3 * unit}
            r={6 * unit}
            strokeWidth={2 * unit}
            className="cursor-nwse-resize touch-none fill-enamel stroke-white"
          />
        )}
      </svg>
      {editing && (
        <textarea
          autoFocus
          aria-label={t('Yazı')}
          value={editing.text}
          wrap="off"
          rows={editing.text.split('\n').length}
          onChange={(e) => onReplace({ ...editing, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onEdit(null);
          }}
          className="absolute resize-none overflow-hidden border-0 bg-transparent p-0 outline-1 outline-offset-4 outline-enamel outline-dashed"
          style={{
            left: `${(editing.x / size.width) * 100}%`,
            top: `${(editing.y / size.height) * 100}%`,
            width: `${(Math.max(bounds(editing).width + editing.size, editing.size * 6) / size.width) * 100}%`,
            fontSize: `${(editing.size / size.width) * 100}cqw`,
            lineHeight: LINE_HEIGHT,
            fontFamily: fontStack(editing),
            fontWeight: editing.bold ? 700 : 400,
            color: editing.color,
          }}
        />
      )}
    </ZoomPane>
  );
};
