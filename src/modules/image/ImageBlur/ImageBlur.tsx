import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { Slider } from '../../../components/common/Slider';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t } from '../../../i18n';
import type { HideMode, HideShape, LoadedImage, Region } from './types';
import { createSample, downloadBlob, exportImage, loadImage, render } from './utils';

const tool = getToolById('image-blur')!;

type Drag =
  | { kind: 'draw'; startX: number; startY: number; id: number }
  | { kind: 'move'; id: number; dx: number; dy: number }
  | { kind: 'resize'; id: number };

const clamp = (value: number, max = 1) => Math.min(max, Math.max(0, value));
const MIN_SIZE = 0.015;

export default function ImageBlur() {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [style, setStyle] = useRemembered<{ mode: HideMode; shape: HideShape; strength: number }>('blur', {
    mode: 'blur',
    shape: 'rect',
    strength: 7,
  });
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nextId = useRef(1);
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    if (image && canvasRef.current) render(canvasRef.current, image.element, regions, selectedId);
  }, [image, regions, selectedId]);

  const update = (id: number, patch: Partial<Region>) =>
    setRegions((prev) => prev.map((region) => (region.id === id ? { ...region, ...patch } : region)));

  /** Ayarlar hem seçili alana hem bundan sonra çizileceklere uygulanır. */
  const changeStyle = (patch: Partial<typeof style>) => {
    setStyle((prev) => ({ ...prev, ...patch }));
    if (selectedId !== null) update(selectedId, patch);
  };

  const select = (region: Region) => {
    setSelectedId(region.id);
    setStyle({ mode: region.mode, shape: region.shape, strength: region.strength });
  };

  const remove = (id: number) => {
    setRegions((prev) => prev.filter((region) => region.id !== id));
    setSelectedId(null);
  };

  const open = async (file: File) => {
    setError(null);
    try {
      setImage(await loadImage(file));
      setRegions([]);
      setSelectedId(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const pointOf = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: clamp((e.clientX - rect.left) / rect.width),
      y: clamp((e.clientY - rect.top) / rect.height),
      // Köşe tutamacı parmakla da yakalanabilsin
      reachX: 16 / rect.width,
      reachY: 16 / rect.height,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const point = pointOf(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    const active = regions.find((region) => region.id === selectedId);
    if (
      active &&
      Math.abs(point.x - active.x - active.w) < point.reachX &&
      Math.abs(point.y - active.y - active.h) < point.reachY
    ) {
      drag.current = { kind: 'resize', id: active.id };
      return;
    }
    const hit = [...regions]
      .reverse()
      .find((r) => point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h);
    if (hit) {
      select(hit);
      drag.current = { kind: 'move', id: hit.id, dx: hit.x - point.x, dy: hit.y - point.y };
      return;
    }
    const id = nextId.current++;
    setRegions((prev) => [...prev, { id, x: point.x, y: point.y, w: 0, h: 0, ...style }]);
    setSelectedId(id);
    drag.current = { kind: 'draw', id, startX: point.x, startY: point.y };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const current = drag.current;
    if (!current) return;
    const point = pointOf(e);
    if (current.kind === 'draw') {
      update(current.id, {
        x: Math.min(point.x, current.startX),
        y: Math.min(point.y, current.startY),
        w: Math.abs(point.x - current.startX),
        h: Math.abs(point.y - current.startY),
      });
      return;
    }
    const region = regions.find((r) => r.id === current.id);
    if (!region) return;
    if (current.kind === 'move') {
      update(region.id, {
        x: clamp(point.x + current.dx, 1 - region.w),
        y: clamp(point.y + current.dy, 1 - region.h),
      });
    } else {
      update(region.id, {
        w: Math.max(MIN_SIZE, point.x - region.x),
        h: Math.max(MIN_SIZE, point.y - region.y),
      });
    }
  };

  const handlePointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (current?.kind !== 'draw') return;
    // Sürüklemeden yapılan dokunuş alan oluşturmaz
    const region = regions.find((r) => r.id === current.id);
    if (!region || region.w < MIN_SIZE || region.h < MIN_SIZE) remove(current.id);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (selectedId !== null && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      remove(selectedId);
    }
  };

  const handleDownload = async () => {
    if (!image) return;
    setError(null);
    try {
      const { blob, name } = await exportImage(image, regions);
      downloadBlob(blob, name);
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
          compact={image !== null}
          title={image ? image.name : t('Fotoğrafı buraya sürükleyin')}
          hint={t('PNG, JPG ve WebP açılır. Fotoğraf cihazınızdan çıkmaz.')}
          buttonLabel={image ? t('Farklı Görsel Seç') : t('Görsel Seç')}
          onFiles={([file]) => open(file)}
        >
          {!image && (
            <button type="button" className="btn-ghost text-sm" onClick={async () => open(await createSample())}>
              {t('Örnek Görsel ile Dene')}
            </button>
          )}
        </FileDrop>

        {image && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface p-3">
              <ZoomPane key={image.element.src} width={image.element.naturalWidth} height={image.element.naturalHeight}>
                <canvas
                  ref={canvasRef}
                  tabIndex={0}
                  aria-label={t('Gizlenecek alanı sürükleyerek çizin')}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onKeyDown={handleKeyDown}
                  className="block size-full cursor-crosshair touch-none rounded-lg"
                />
              </ZoomPane>
              <p className="mt-2 text-center text-sm text-muted">
                {t('Gizlemek istediğiniz yerin üstüne sürükleyerek alan çizin.')}
              </p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <Segmented<HideMode>
                  name="blur-mode"
                  legend={t('Yöntem')}
                  value={style.mode}
                  onChange={(mode) => changeStyle({ mode })}
                  options={[
                    { value: 'blur', label: t('Bulanık') },
                    { value: 'pixelate', label: t('Mozaik') },
                    { value: 'solid', label: t('Siyah') },
                  ]}
                />
                <Segmented<HideShape>
                  name="blur-shape"
                  legend={t('Şekil')}
                  value={style.shape}
                  onChange={(shape) => changeStyle({ shape })}
                  options={[
                    { value: 'rect', label: t('Dikdörtgen') },
                    { value: 'ellipse', label: t('Oval') },
                  ]}
                />
                <Slider
                  label={t('Güç')}
                  value={style.strength}
                  min={1}
                  max={10}
                  disabled={style.mode === 'solid'}
                  onChange={(strength) => changeStyle({ strength })}
                />
                <p className="text-sm text-muted">
                  {t(
                    'Kimlik veya kart numarası gibi bilgiler için en güvenlisi Siyah: bulanık yazılar bazen okunabilir.'
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={selectedId === null}
                    onClick={() => selectedId !== null && remove(selectedId)}
                    className="btn-ghost text-sm hover:text-bad disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                    {t('Alanı sil')}
                  </button>
                  <button
                    type="button"
                    disabled={regions.length === 0}
                    onClick={() => {
                      setRegions([]);
                      setSelectedId(null);
                    }}
                    className="btn-ghost text-sm hover:text-bad disabled:opacity-50"
                  >
                    {t('Tümünü Temizle')}
                  </button>
                </div>
              </div>
              <button
                type="button"
                disabled={regions.length === 0}
                onClick={handleDownload}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <Download size={18} />
                {t('Görseli İndir')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
