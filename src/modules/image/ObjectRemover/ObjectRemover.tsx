import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Download, Eraser, Undo2 } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Slider } from '../../../components/common/Slider';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t } from '../../../i18n';
import { createFillWorker, downloadPhoto, fillPainted, loadPhoto } from './utils';

const tool = getToolById('object-remover')!;

/** Büyük fotoğraflarda bellek dolmasın diye geri alma sınırlıdır */
const MAX_STEPS = 6;

export default function ObjectRemover() {
  const [name, setName] = useState('');
  /** Son öğe ekrandaki haldir */
  const [steps, setSteps] = useState<HTMLCanvasElement[]>([]);
  const [brush, setBrush] = useState(5);
  const [hasPaint, setHasPaint] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const photoRef = useRef<HTMLCanvasElement>(null);
  const paintRef = useRef<HTMLCanvasElement>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const worker = useRef<Worker | null>(null);

  const photo = steps.at(-1);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    []
  );

  useEffect(() => {
    if (!photo) return;
    for (const canvas of [photoRef.current, paintRef.current]) {
      if (!canvas) continue;
      // Boyut atamak aynı zamanda eski boyamayı temizler
      canvas.width = photo.width;
      canvas.height = photo.height;
    }
    photoRef.current?.getContext('2d')?.drawImage(photo, 0, 0);
  }, [photo]);

  const open = async ([file]: File[]) => {
    setError(null);
    try {
      const loaded = await loadPhoto(file);
      setSteps([loaded]);
      setName(file.name);
      setHasPaint(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const paintTo = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const point = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
    const from = lastPoint.current ?? point;
    ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = (Math.max(canvas.width, canvas.height) * brush) / 100;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPoint.current = point;
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (isBusy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPoint.current = null;
    paintTo(e);
    setHasPaint(true);
  };

  const clearPaint = () => {
    const canvas = paintRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setHasPaint(false);
  };

  const run = async () => {
    if (!photo || !paintRef.current) return;
    setError(null);
    setIsBusy(true);
    try {
      worker.current ??= createFillWorker();
      const next = await fillPainted(photo, paintRef.current, worker.current);
      if (next) setSteps((prev) => [...prev, next].slice(-MAX_STEPS));
      setHasPaint(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownload = async () => {
    if (!photo) return;
    try {
      await downloadPhoto(photo, `${t('{0}_temiz', name.replace(/\.[^.]+$/, ''))}.jpg`);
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
          compact={photo !== undefined}
          disabled={isBusy}
          title={photo ? name : t('Fotoğrafı buraya sürükleyin')}
          hint={t('PNG, JPG ve WebP açılır. Fotoğraf cihazınızdan çıkmaz.')}
          buttonLabel={photo ? t('Farklı Görsel Seç') : t('Fotoğraf seç')}
          onFiles={open}
        />

        {photo && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface p-3">
              <ZoomPane key={name} width={photo.width} height={photo.height}>
                <canvas ref={photoRef} className="block size-full rounded-lg" />
                <canvas
                  ref={paintRef}
                  role="img"
                  aria-label={t('Silinecek yeri boyayın')}
                  onPointerDown={handlePointerDown}
                  onPointerMove={(e) => {
                    if (lastPoint.current) paintTo(e);
                  }}
                  onPointerUp={() => {
                    lastPoint.current = null;
                  }}
                  onPointerCancel={() => {
                    lastPoint.current = null;
                  }}
                  className={`absolute inset-0 size-full touch-none rounded-lg text-enamel opacity-60 ${
                    isBusy ? 'animate-pulse cursor-wait' : 'cursor-crosshair'
                  }`}
                />
              </ZoomPane>
              <p className="mt-2 text-center text-sm text-muted">
                {t('Silinecek nesneyi veya kişiyi, gölgesiyle birlikte biraz taşırarak boyayın.')}
              </p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <Slider
                  label={t('Fırça boyutu')}
                  value={brush}
                  min={1}
                  max={15}
                  step={1}
                  display={String(brush)}
                  onChange={setBrush}
                />
                <button
                  type="button"
                  onClick={run}
                  disabled={!hasPaint || isBusy}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  <Eraser size={18} />
                  {isBusy ? t('Siliniyor') : t('Boyanan yeri sil')}
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={clearPaint}
                    disabled={!hasPaint || isBusy}
                    className="btn-ghost justify-center disabled:opacity-50"
                  >
                    {t('Boyayı temizle')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSteps((prev) => prev.slice(0, -1));
                      setHasPaint(false);
                    }}
                    disabled={steps.length < 2 || isBusy}
                    className="btn-ghost justify-center disabled:opacity-50"
                  >
                    <Undo2 size={18} />
                    {t('Geri al')}
                  </button>
                </div>
                <p className="text-sm text-muted">
                  {t(
                    'İlk kullanımda yaklaşık 30 MB model iner. Sade arka planlarda en iyi sonucu verir, iz kalırsa üstünden tekrar geçin.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                disabled={steps.length < 2 || isBusy}
                className="btn-ghost justify-center py-3 disabled:opacity-50"
              >
                <Download size={18} />
                {t('JPG indir')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
