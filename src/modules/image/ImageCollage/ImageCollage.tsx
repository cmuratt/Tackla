import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Download, X } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { Slider } from '../../../components/common/Slider';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import type { CollageSettings, Photo } from './types';
import {
  canvasSize,
  cellRect,
  cellsFor,
  createSamples,
  downloadBlob,
  exportCollage,
  layoutsFor,
  loadPhoto,
  MAX_PHOTOS,
  overflow,
  render,
} from './utils';

const tool = getToolById('image-collage')!;

const RATIOS: CollageSettings['ratio'][] = ['1:1', '4:5', '9:16', '4:3', '16:9'];
const BACKGROUNDS = ['#ffffff', '#000000', '#f3ead9', '#8f1419'];

export default function ImageCollage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [settings, setSettings] = useRemembered<CollageSettings>('collage', {
    layout: 'r1',
    ratio: '1:1',
    gap: 2,
    radius: 0,
    background: '#ffffff',
  }, ['layout']);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nextId = useRef(1);
  const drag = useRef<{ index: number; x: number; y: number } | null>(null);
  const urls = useRef(new Set<string>());

  const layouts = layoutsFor(photos.length);

  useEffect(() => {
    if (canvasRef.current && photos.length > 0) render(canvasRef.current, photos, settings);
  }, [photos, settings]);

  // Sayfadan çıkınca küçük resim adreslerini bırak
  useEffect(() => {
    const held = urls.current;
    return () => held.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const patch = (next: Partial<CollageSettings>) => setSettings((prev) => ({ ...prev, ...next }));

  /** Fotoğraf sayısı değişince o sayıya uygun ilk çok satırlı düzene geçer. */
  const replacePhotos = (next: Photo[]) => {
    if (next.length !== photos.length && next.length > 0) {
      const options = layoutsFor(next.length);
      patch({ layout: options[Math.min(next.length > 2 ? 2 : 0, options.length - 1)] });
    }
    setPhotos(next);
  };

  const add = async (files: File[]) => {
    setError(null);
    const images = files.filter((file) => file.type.startsWith('image/'));
    const room = MAX_PHOTOS - photos.length;
    const results = await Promise.allSettled(images.slice(0, room).map((file) => loadPhoto(file, nextId.current++)));
    const loaded = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
    loaded.forEach((photo) => urls.current.add(photo.url));
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) setError((failed.reason as Error).message);
    else if (images.length > room) setError(t('En fazla {0} fotoğraf eklenebilir.', MAX_PHOTOS));
    if (loaded.length > 0) replacePhotos([...photos, ...loaded]);
  };

  const removeAt = (index: number) => {
    const { url } = photos[index];
    URL.revokeObjectURL(url);
    urls.current.delete(url);
    replacePhotos(photos.filter((_, i) => i !== index));
  };

  const move = (index: number, step: -1 | 1) => {
    const next = [...photos];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setPhotos(next);
  };

  const canvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const { width, height } = canvasSize(settings.ratio);
    return { x: ((e.clientX - rect.left) / rect.width) * width, y: ((e.clientY - rect.top) / rect.height) * height };
  };

  const rectOf = (index: number) => {
    const { width, height } = canvasSize(settings.ratio);
    return cellRect(cellsFor(settings.layout)[index], width, height, settings.gap);
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const point = canvasPoint(e);
    const index = photos.findIndex((_, i) => {
      const { x, y, w, h } = rectOf(i);
      return point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;
    });
    if (index < 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { index, ...point };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const current = drag.current;
    if (!current) return;
    const point = canvasPoint(e);
    const { w, h } = rectOf(current.index);
    const { extraX, extraY } = overflow(photos[current.index], w, h);
    const shift = (pan: number, delta: number, extra: number) =>
      extra > 1 ? Math.min(1, Math.max(0, pan - delta / extra)) : pan;
    setPhotos((prev) =>
      prev.map((photo, i) =>
        i === current.index
          ? {
              ...photo,
              panX: shift(photo.panX, point.x - current.x, extraX),
              panY: shift(photo.panY, point.y - current.y, extraY),
            }
          : photo
      )
    );
    drag.current = { index: current.index, ...point };
  };

  const endDrag = () => {
    drag.current = null;
  };

  const handleDownload = async () => {
    setError(null);
    try {
      downloadBlob(await exportCollage(photos, settings), t('kolaj.jpg'));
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
          multiple
          compact={photos.length > 0}
          disabled={photos.length >= MAX_PHOTOS}
          title={photos.length > 0 ? t('{0} fotoğraf', photos.length) : t('Fotoğrafları buraya sürükleyin')}
          hint={t('En fazla {0} fotoğraf eklenebilir.', MAX_PHOTOS)}
          buttonLabel={photos.length > 0 ? t('Fotoğraf ekle') : t('Fotoğraf seç')}
          onFiles={add}
        >
          {photos.length === 0 && (
            <button type="button" className="btn-ghost text-sm" onClick={async () => add(await createSamples())}>
              {t('Örnek Görsellerle Dene')}
            </button>
          )}
        </FileDrop>

        {photos.length > 0 && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="surface p-3">
                <canvas
                  ref={canvasRef}
                  role="img"
                  aria-label={t('Kolaj önizlemesi')}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="mx-auto block max-h-[65vh] max-w-full cursor-move touch-none rounded-lg border border-line"
                />
                <p className="mt-2 text-center text-sm text-muted">
                  {t('Fotoğrafın görünen kısmını sürükleyerek ayarlayın.')}
                </p>
              </div>
              <ul className="flex gap-3 overflow-x-auto pb-2">
                {photos.map((photo, index) => (
                  <li key={photo.id} className="surface w-28 shrink-0 p-1.5">
                    <img src={photo.url} alt={photo.name} className="h-20 w-full rounded-md object-cover" />
                    <div className="mt-1 flex justify-between text-muted">
                      <button
                        type="button"
                        aria-label={t('Öne al')}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                        className="rounded p-1.5 hover:bg-sunken disabled:opacity-30"
                      >
                        <ArrowLeft size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('Listeden Çıkar')}
                        onClick={() => removeAt(index)}
                        className="rounded p-1.5 hover:bg-sunken hover:text-bad"
                      >
                        <X size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={t('Arkaya al')}
                        disabled={index === photos.length - 1}
                        onClick={() => move(index, 1)}
                        className="rounded p-1.5 hover:bg-sunken disabled:opacity-30"
                      >
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <div>
                  <span className="mb-1.5 block text-sm font-semibold">{t('Düzen')}</span>
                  <div className="flex flex-wrap gap-2">
                    {layouts.map((layout, index) => (
                      <button
                        key={layout}
                        type="button"
                        aria-label={t('Düzen {0}', index + 1)}
                        aria-pressed={settings.layout === layout}
                        onClick={() => patch({ layout })}
                        className="relative size-12 rounded-md border border-line bg-panel text-line-strong aria-pressed:border-ink aria-pressed:text-ink"
                      >
                        {cellsFor(layout).map((cell, i) => (
                          <span
                            key={i}
                            className="absolute rounded-[1px] bg-current"
                            style={{
                              left: `${8 + cell.x * 84 + 2}%`,
                              top: `${8 + cell.y * 84 + 2}%`,
                              width: `${cell.w * 84 - 4}%`,
                              height: `${cell.h * 84 - 4}%`,
                            }}
                          />
                        ))}
                      </button>
                    ))}
                  </div>
                </div>
                <Segmented
                  name="collage-ratio"
                  legend={t('Oran')}
                  value={settings.ratio}
                  onChange={(ratio) => patch({ ratio })}
                  options={RATIOS.map((ratio) => ({ value: ratio, label: ratio }))}
                />
                <Slider label={t('Boşluk')} value={settings.gap} min={0} max={8} step={0.5} onChange={(gap) => patch({ gap })} />
                <Slider label={t('Köşe yuvarlaklığı')} value={settings.radius} min={0} max={50} onChange={(radius) => patch({ radius })} />
                <div>
                  <span className="mb-1.5 block text-sm font-semibold">{t('Zemin')}</span>
                  <div className="flex items-center gap-2">
                    {BACKGROUNDS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={color}
                        aria-pressed={settings.background === color}
                        onClick={() => patch({ background: color })}
                        className="size-7 rounded-full border border-line-strong aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
                        style={{ background: color }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label={t('Özel renk')}
                      value={settings.background}
                      onChange={(e) => patch({ background: e.target.value })}
                      className="h-8 w-11 cursor-pointer rounded border border-line bg-panel p-0.5"
                    />
                  </div>
                </div>
              </div>
              <button type="button" onClick={handleDownload} className="btn-accent justify-center py-3">
                <Download size={18} />
                {t('Kolajı indir')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
