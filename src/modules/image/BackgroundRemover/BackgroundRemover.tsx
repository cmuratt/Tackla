import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Download, Undo2 } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { Slider } from '../../../components/common/Slider';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t } from '../../../i18n';
import {
  createMatteWorker,
  downloadBlob,
  exportCutout,
  paint,
  removeBackground,
  type BrushMode,
  type Cutout,
} from './utils';

const tool = getToolById('background-remover')!;

/** Tam boyutlu kopyalar bellek harcadığı için geri alma sınırlıdır */
const MAX_UNDO = 5;

const COLORS = ['#ffffff', '#000000', '#d6e6f5', '#8f1419'];

export default function BackgroundRemover() {
  const [name, setName] = useState('');
  const [cutout, setCutout] = useState<Cutout | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [mode, setMode] = useState<BrushMode>('erase');
  const [brush, setBrush] = useState(5);
  const [undoCount, setUndoCount] = useState(0);
  const [downloaded, setDownloaded] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worker = useRef<Worker | null>(null);
  const history = useRef<ImageData[]>([]);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    []
  );

  const show = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !cutout) return;
    canvas.width = cutout.canvas.width;
    canvas.height = cutout.canvas.height;
    canvas.getContext('2d')?.drawImage(cutout.canvas, 0, 0);
  }, [cutout]);

  useEffect(show, [show]);

  const pointAt = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const stroke = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!cutout || !last.current) return;
    const point = pointAt(e);
    const size = (Math.max(cutout.canvas.width, cutout.canvas.height) * brush) / 100;
    paint(cutout, mode, size, last.current, point);
    last.current = point;
    show();
  };

  const startStroke = (e: PointerEvent<HTMLCanvasElement>) => {
    const { canvas } = cutout ?? {};
    const before = canvas?.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height);
    if (!before) return;
    history.current = [...history.current.slice(1 - MAX_UNDO), before];
    setUndoCount(history.current.length);
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current = pointAt(e);
    stroke(e);
  };

  const undo = () => {
    const before = history.current.pop();
    setUndoCount(history.current.length);
    if (before) cutout?.canvas.getContext('2d')?.putImageData(before, 0, 0);
    show();
  };

  const open = async ([file]: File[]) => {
    setError(null);
    setCutout(null);
    setName(file.name);
    setIsBusy(true);
    setDownloaded(null);
    history.current = [];
    setUndoCount(0);
    try {
      worker.current ??= createMatteWorker();
      setCutout(await removeBackground(file, worker.current, setDownloaded));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownload = async () => {
    if (!cutout) return;
    try {
      const blob = await exportCutout(cutout.canvas, color);
      const base = name.replace(/\.[^.]+$/, '');
      downloadBlob(blob, `${t('{0}_arkaplansiz', base)}.${color ? 'jpg' : 'png'}`);
    } catch (err) {
      setError((err as Error).message);
    }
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
          accept="image/*"
          compact={cutout !== null || isBusy}
          disabled={isBusy}
          title={cutout || isBusy ? name : t('Fotoğrafı buraya sürükleyin')}
          hint={t('İnsan, hayvan, ürün ve eşya fotoğraflarında çalışır.')}
          buttonLabel={cutout || isBusy ? t('Farklı Görsel Seç') : t('Fotoğraf seç')}
          onFiles={open}
        />

        {isBusy && (
          <div className="surface p-10 text-center" role="status">
            <p className="font-semibold">{t('Arka plan siliniyor')}</p>
            <p className="mt-1 text-sm text-muted">
              {downloaded !== null && downloaded < 100
                ? t('Model indiriliyor: %{0}', downloaded)
                : t('İlk kullanımda yaklaşık 60 MB model iner, sonrakiler hızlıdır.')}
            </p>
          </div>
        )}

        {cutout && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface p-3">
              <ZoomPane key={name} width={cutout.canvas.width} height={cutout.canvas.height}>
                <canvas
                  ref={canvasRef}
                  role="img"
                  aria-label={t('Arka planı silinmiş fotoğraf')}
                  onPointerDown={startStroke}
                  onPointerMove={stroke}
                  onPointerUp={() => (last.current = null)}
                  onPointerCancel={() => (last.current = null)}
                  className="block size-full cursor-crosshair touch-none rounded-lg"
                  style={
                    color
                      ? { background: color }
                      : { background: 'repeating-conic-gradient(#d5dade 0 25%, #ffffff 0 50%) 0 0 / 24px 24px' }
                  }
                />
              </ZoomPane>
            </div>
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <Segmented
                  name="cutout-brush"
                  legend={t('Elle düzelt')}
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'erase', label: t('Sil') },
                    { value: 'restore', label: t('Geri getir') },
                  ]}
                />
                <Slider label={t('Fırça boyutu')} value={brush} min={1} max={20} onChange={setBrush} />
                <p className="text-sm text-muted">
                  {t('Kalan parçaların üstünü boyayarak silin, yanlış silinen yeri geri getirin.')}
                </p>
                <button
                  type="button"
                  onClick={undo}
                  disabled={undoCount === 0}
                  className="btn-ghost justify-center disabled:opacity-50"
                >
                  <Undo2 size={18} />
                  {t('Geri al')}
                </button>
              </div>
              <div className="surface flex flex-col gap-3 p-4">
                <span className="text-sm font-semibold">{t('Yeni arka plan')}</span>
                <button
                  type="button"
                  aria-pressed={color === null}
                  onClick={() => setColor(null)}
                  className="rounded-md bg-sunken px-3 py-2 text-sm aria-pressed:bg-ink aria-pressed:text-paper"
                >
                  {t('Saydam')}
                </button>
                <div className="flex items-center gap-2">
                  {COLORS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-label={item}
                      aria-pressed={color === item}
                      onClick={() => setColor(item)}
                      className="size-8 rounded-full border border-line-strong aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
                      style={{ background: item }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label={t('Özel renk')}
                    value={color ?? '#ffffff'}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border border-line bg-panel p-0.5"
                  />
                </div>
              </div>
              <button type="button" onClick={handleDownload} className="btn-accent justify-center py-3">
                <Download size={18} />
                {color ? t('JPG indir') : t('PNG indir')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
