import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  EyeOff,
  Highlighter,
  Image as ImageIcon,
  Minus,
  MousePointer2,
  Pencil,
  Shapes,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { Slider } from '../../../components/common/Slider';
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t, type MessageKey } from '../../../i18n';
import { moveBy } from './geometry';
import { PageCanvas } from './PageCanvas';
import type { EditTool, Item, PageSize, ShapeType, Style } from './types';
import { buildPdf, createSample, downloadBlob, loadPreviewFonts, openPdf, readImage, type PdfView } from './utils';

const tool = getToolById('pdf-edit')!;

const TOOLS: { id: EditTool; icon: LucideIcon; label: MessageKey }[] = [
  { id: 'select', icon: MousePointer2, label: 'Seç' },
  { id: 'text', icon: Type, label: 'Yazı' },
  { id: 'image', icon: ImageIcon, label: 'Resim' },
  { id: 'highlight', icon: Highlighter, label: 'Fosforlu' },
  { id: 'pen', icon: Pencil, label: 'Kalem' },
  { id: 'shape', icon: Shapes, label: 'Şekil' },
  { id: 'redact', icon: EyeOff, label: 'Karala' },
];

const SHAPES: { id: ShapeType; icon: LucideIcon; label: MessageKey }[] = [
  { id: 'rect', icon: Square, label: 'Dikdörtgen' },
  { id: 'ellipse', icon: Circle, label: 'Elips' },
  { id: 'line', icon: Minus, label: 'Çizgi' },
  { id: 'arrow', icon: ArrowUpRight, label: 'Ok' },
  { id: 'check', icon: Check, label: 'Onay işareti' },
  { id: 'cross', icon: X, label: 'Çarpı' },
];

/** Belgeye basılan renkler; arayüz teması değildir */
const INK_COLORS = ['#111111', '#c01818', '#1546b0', '#1a7a3a', '#e07b00', '#ffffff'];
const MARKER_COLORS = ['#ffe600', '#7df06a', '#66d9ff', '#ff9ad5', '#ffb347'];
const ZOOMS = [1, 1.5, 2, 3];
const MAX_HISTORY = 100;

const HINTS: Record<EditTool, MessageKey> = {
  select: 'Öğeyi sürükleyerek taşıyın, köşesinden boyutlandırın. Yazıyı değiştirmek için çift tıklayın.',
  text: 'Yazmak istediğiniz yere tıklayın.',
  image: 'Resim seçin veya Ctrl+V ile yapıştırın.',
  highlight: 'Satırın üzerinde sürükleyin.',
  pen: 'Sayfanın üzerine çizin.',
  shape: 'Sayfanın üzerinde sürükleyin. Onay ve çarpı için tek tıklama yeter.',
  redact: 'Gizlenecek yerin üzerinde sürükleyin.',
};

export default function PdfEdit() {
  const [file, setFile] = useState<{ name: string; data: ArrayBuffer; view: PdfView } | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState<PageSize>({ width: 595, height: 842 });
  const [zoom, setZoom] = useState(1);
  const [items, setItems] = useState<Item[]>([]);
  const [history, setHistory] = useState<Item[][]>([]);
  const [active, setActive] = useState<EditTool>('text');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [style, setStyle] = useState<Style>({
    color: INK_COLORS[0],
    size: 14,
    bold: false,
    font: 'sans',
    stroke: 2,
    shape: 'rect',
    filled: false,
  });
  const [markerColor, setMarkerColor] = useState(MARKER_COLORS[0]);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const pageCount = file?.view.numPages ?? 0;
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const hasRedaction = items.some((item) => item.kind === 'redact');

  useEffect(() => () => {
    file?.view.loadingTask.destroy();
  }, [file]);

  const change = (next: Item[]) => {
    setHistory((prev) => [...prev, items].slice(-MAX_HISTORY));
    setItems(next);
  };

  const replace = (item: Item) => {
    const next = items.map((other) => (other.id === item.id ? item : other));
    // Yazarken her harf ayrı bir geri alma adımı olmasın
    if (item.id === editingId) setItems(next);
    else change(next);
  };

  const add = (item: Item) => {
    change([...items, item]);
    if (item.kind !== 'pen' && item.kind !== 'redact') setSelectedId(item.id);
  };

  const edit = (id: number | null) => {
    if (id === null) {
      const left = items.find((item) => item.id === editingId);
      if (left?.kind === 'text' && !left.text.trim()) setItems(items.filter((item) => item !== left));
      setActive('select');
    } else {
      setSelectedId(id);
    }
    setEditingId(id);
  };

  const removeSelected = () => {
    if (!selected) return;
    change(items.filter((item) => item !== selected));
    setSelectedId(null);
    setEditingId(null);
  };

  const undo = () => {
    const last = history.at(-1);
    if (!last) return;
    setItems(last);
    setHistory(history.slice(0, -1));
    setSelectedId(null);
    setEditingId(null);
  };

  const pickTool = (next: EditTool) => {
    if (editingId !== null) edit(null);
    setActive(next);
    if (next !== 'select') setSelectedId(null);
    if (next === 'image') imageInputRef.current?.click();
  };

  /** Seçili öğe varsa onu, yoksa sıradaki çizimi değiştirir */
  const restyle = (patch: Partial<Style>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
    if (!selected || selected.kind === 'image' || selected.kind === 'redact') return;
    if (selected.kind === 'text') {
      const { color, size, bold, font } = { ...selected, ...patch };
      replace({ ...selected, color, size, bold, font });
    } else if (selected.kind === 'shape') {
      const { color, stroke, filled } = { ...selected, ...patch };
      replace({ ...selected, color, stroke, filled });
    } else {
      const stroke = patch.stroke === undefined ? selected.stroke : patch.stroke * (selected.highlight ? 6 : 1);
      replace({ ...selected, color: patch.color ?? selected.color, stroke });
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (!file || isBusy || (e.target as Element).closest?.('input, textarea, select')) return;
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      undo();
    } else if (selected && (e.key === 'Delete' || e.key === 'Backspace')) {
      removeSelected();
    } else if (selected && steps[e.key]) {
      const [dx, dy] = steps[e.key];
      replace(moveBy(selected, dx * (e.shiftKey ? 10 : 1), dy * (e.shiftKey ? 10 : 1)));
    } else if (e.key === 'Escape') {
      setSelectedId(null);
      return;
    } else {
      return;
    }
    e.preventDefault();
  };
  const latestKey = useRef(onKey);
  useEffect(() => {
    latestKey.current = onKey;
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => latestKey.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const open = async ([next]: File[]) => {
    if (!next) return;
    setError(null);
    setIsBusy(true);
    try {
      const [{ data, view }] = await Promise.all([openPdf(next), loadPreviewFonts()]);
      setFile({ name: next.name, data, view });
      setPageIndex(0);
      setZoom(1);
      setItems([]);
      setHistory([]);
      setSelectedId(null);
      setEditingId(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const addImage = async (image: File) => {
    setError(null);
    try {
      const { url, width, height } = await readImage(image);
      const scale = Math.min(1, (pageSize.width * 0.4) / width, (pageSize.height * 0.4) / height);
      const [w, h] = [width * scale, height * scale];
      add({
        id: Date.now(),
        page: pageIndex,
        kind: 'image',
        x: (pageSize.width - w) / 2,
        y: (pageSize.height - h) / 2,
        width: w,
        height: h,
        url,
      });
      setActive('select');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useIncomingFiles({ accept: 'image/*', disabled: !file || isBusy, onFiles: ([image]) => addImage(image) });

  const goTo = (index: number) => {
    if (editingId !== null) edit(null);
    setSelectedId(null);
    setPageIndex(Math.min(pageCount - 1, Math.max(0, index)));
  };

  const handleDownload = async () => {
    if (!file) return;
    setError(null);
    setIsBusy(true);
    try {
      const drawn = items.filter((item) => item.kind !== 'text' || item.text.trim());
      const blob = await buildPdf(file.data, file.view, drawn);
      downloadBlob(blob, t('{0}_duzenlenmis.pdf', file.name.replace(/\.pdf$/i, '')));
    } catch (err) {
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setIsBusy(false);
    }
  };

  const target = selected?.kind === 'pen' ? (selected.highlight ? 'highlight' : 'pen') : (selected?.kind ?? active);
  const isMarker = target === 'highlight';
  const colors = isMarker ? MARKER_COLORS : INK_COLORS;
  const currentColor =
    selected && 'color' in selected ? selected.color : isMarker ? markerColor : style.color;
  const currentStroke =
    selected?.kind === 'pen' && selected.highlight
      ? selected.stroke / 6
      : selected && 'stroke' in selected
        ? selected.stroke
        : style.stroke;
  const textStyle = selected?.kind === 'text' ? selected : style;
  const canFill =
    target === 'shape' &&
    ['rect', 'ellipse'].includes(selected?.kind === 'shape' ? selected.type : style.shape);

  const setCustomColor = (color: string) => {
    if (isMarker) setMarkerColor(color);
    if (isMarker && selected) replace({ ...selected, color } as Item);
    if (!isMarker) restyle({ color });
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="application/pdf,.pdf"
          compact={file !== null}
          disabled={isBusy}
          title={file ? file.name : t('PDF dosyasını buraya sürükleyin')}
          hint={t('Belgeniz cihazınızdan çıkmaz.')}
          buttonLabel={file ? t('Başka PDF seç') : t('PDF seç')}
          onFiles={open}
        >
          {!file && (
            <button
              type="button"
              disabled={isBusy}
              className="btn-ghost text-sm"
              onClick={async () => open([await createSample()])}
            >
              {t('Örnek PDF ile dene')}
            </button>
          )}
        </FileDrop>

        {file && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface min-w-0 p-3">
              <div role="toolbar" aria-label={t('Düzenleme araçları')} className="mb-3 flex flex-wrap items-center gap-1">
                {TOOLS.map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active === id}
                    onClick={() => pickTool(id)}
                    className={`flex min-w-14 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium ${
                      active === id ? 'bg-ink text-paper' : 'text-muted hover:bg-sunken hover:text-ink'
                    }`}
                  >
                    <Icon size={18} />
                    {t(label)}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={history.length === 0}
                  onClick={undo}
                  className="ml-auto flex min-w-14 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-muted hover:bg-sunken hover:text-ink disabled:opacity-30"
                >
                  <Undo2 size={18} />
                  {t('Geri al')}
                </button>
              </div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                aria-label={t('Resim seç')}
                onChange={(e) => {
                  const image = e.target.files?.[0];
                  if (image) addImage(image);
                  e.target.value = '';
                }}
              />
              <PageCanvas
                view={file.view}
                pageIndex={pageIndex}
                zoom={zoom}
                items={items}
                tool={active}
                style={active === 'highlight' ? { ...style, color: markerColor } : style}
                selectedId={selectedId}
                editingId={editingId}
                onSelect={setSelectedId}
                onEdit={edit}
                onAdd={add}
                onReplace={replace}
                onPageSize={setPageSize}
                onError={setError}
              />
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={t('Önceki sayfa')}
                    disabled={pageIndex === 0}
                    onClick={() => goTo(pageIndex - 1)}
                    className="rounded p-2 hover:bg-sunken disabled:opacity-30"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <span className="tabular-nums">
                    {pageIndex + 1} / {pageCount}
                  </span>
                  <button
                    type="button"
                    aria-label={t('Sonraki sayfa')}
                    disabled={pageIndex === pageCount - 1}
                    onClick={() => goTo(pageIndex + 1)}
                    className="rounded p-2 hover:bg-sunken disabled:opacity-30"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={t('Uzaklaştır')}
                    disabled={zoom === ZOOMS[0]}
                    onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) - 1])}
                    className="rounded p-2 hover:bg-sunken disabled:opacity-30"
                  >
                    <ZoomOut size={18} />
                  </button>
                  <span className="w-12 text-center tabular-nums">%{zoom * 100}</span>
                  <button
                    type="button"
                    aria-label={t('Yakınlaştır')}
                    disabled={zoom === ZOOMS.at(-1)}
                    onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) + 1])}
                    className="rounded p-2 hover:bg-sunken disabled:opacity-30"
                  >
                    <ZoomIn size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <p className="text-sm text-muted">{t(HINTS[active])}</p>

                {active === 'image' && !selected && (
                  <button type="button" onClick={() => imageInputRef.current?.click()} className="btn-ghost justify-center text-sm">
                    <ImageIcon size={16} />
                    {t('Resim seç')}
                  </button>
                )}

                {active === 'shape' && !selected && (
                  <div role="group" aria-label={t('Şekil')} className="grid grid-cols-6 gap-1">
                    {SHAPES.map(({ id, icon: Icon, label }) => (
                      <button
                        key={id}
                        type="button"
                        aria-label={t(label)}
                        title={t(label)}
                        aria-pressed={style.shape === id}
                        onClick={() => setStyle({ ...style, shape: id })}
                        className={`grid h-10 place-items-center rounded-lg ${
                          style.shape === id ? 'bg-ink text-paper' : 'bg-sunken text-muted hover:text-ink'
                        }`}
                      >
                        <Icon size={18} />
                      </button>
                    ))}
                  </div>
                )}

                {['text', 'pen', 'highlight', 'shape'].includes(target) && (
                  <div role="group" aria-label={t('Renk')} className="flex flex-wrap items-center gap-2">
                    {colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={color}
                        aria-pressed={currentColor === color}
                        onClick={() => setCustomColor(color)}
                        className={`size-8 rounded-full border border-line-strong ${
                          currentColor === color ? 'outline-2 outline-offset-2 outline-ink' : ''
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label={t('Başka renk')}
                      title={t('Başka renk')}
                      value={currentColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded border border-line-strong bg-transparent"
                    />
                  </div>
                )}

                {target === 'text' && (
                  <>
                    <Slider
                      label={t('Yazı boyutu')}
                      value={textStyle.size}
                      min={6}
                      max={96}
                      onChange={(size) => restyle({ size })}
                    />
                    <Segmented
                      name="edit-font"
                      legend={t('Yazı tipi')}
                      value={textStyle.font}
                      onChange={(font) => restyle({ font })}
                      options={[
                        { value: 'sans', label: t('Düz') },
                        { value: 'serif', label: t('Tırnaklı') },
                      ]}
                    />
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={textStyle.bold}
                        onChange={(e) => restyle({ bold: e.target.checked })}
                        className="size-4 accent-ink"
                      />
                      {t('Kalın')}
                    </label>
                  </>
                )}

                {(target === 'pen' || target === 'highlight' || target === 'shape') && (
                  <Slider
                    label={t('Kalınlık')}
                    value={currentStroke}
                    min={1}
                    max={12}
                    onChange={(stroke) => restyle({ stroke })}
                  />
                )}

                {canFill && (
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={selected?.kind === 'shape' ? selected.filled : style.filled}
                      onChange={(e) => restyle({ filled: e.target.checked })}
                      className="size-4 accent-ink"
                    />
                    {t('İçini doldur')}
                  </label>
                )}

                {(active === 'redact' || hasRedaction) && (
                  <p className="rounded-lg bg-sunken p-3 text-sm">
                    {t(
                      'Karalanan bilgi dosyadan gerçekten silinir, kopyalanarak geri getirilemez. Bunun için karaladığınız sayfalar resme çevrilir ve o sayfalardaki yazılar seçilemez olur.'
                    )}
                  </p>
                )}

                {selected && (
                  <button type="button" onClick={removeSelected} className="btn-ghost justify-center text-sm">
                    <Trash2 size={16} />
                    {t('Seçileni sil')}
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={isBusy || items.length === 0}
                onClick={handleDownload}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <Download size={18} />
                {isBusy ? t('Hazırlanıyor...') : t('PDF indir')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
