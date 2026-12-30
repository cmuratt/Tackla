import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Download, Plus } from 'lucide-react';
import { BatchList } from '../../../components/common/BatchList';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { PhotoPager } from '../../../components/common/PhotoPager';
import { useBatch } from '../../../components/common/useBatch';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { matchesAccept } from '../../../components/common/useIncomingFiles';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t } from '../../../i18n';
import { LayerPanel } from './LayerPanel';
import type { LoadedImage, TextLayer } from './types';
import { createSample, downloadBlob, exportImage, hitTest, loadImage, render } from './utils';

const tool = getToolById('image-text')!;
const ACCEPT = 'image/*';

const BASE: Omit<TextLayer, 'id' | 'text'> = {
  x: 0.5,
  y: 0.5,
  size: 9,
  color: '#ffffff',
  font: 'sans',
  bold: true,
  outline: false,
  opacity: 100,
  rotation: 0,
  tile: false,
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export default function ImageText() {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [layers, setLayers] = useState<TextLayer[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  /** Önizlenen dosya; birden çok fotoğrafta yazılar hepsine ortaktır */
  const [shown, setShown] = useState<File | null>(null);
  const batch = useBatch(ACCEPT);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nextId = useRef(1);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);

  const selected = layers.find((layer) => layer.id === selectedId) ?? null;

  useEffect(() => {
    if (!image) return;
    const draw = () => {
      if (canvasRef.current) render(canvasRef.current, image.element, layers, selectedId);
    };
    draw();
    // Yazı tipi ilk çizimde hazır olmayabilir
    let active = true;
    document.fonts.load('800 20px "Archivo Variable"').then(
      () => active && draw(),
      () => {}
    );
    return () => {
      active = false;
    };
  }, [image, layers, selectedId]);

  const changeLayers = (change: (prev: TextLayer[]) => TextLayer[]) => {
    setLayers(change);
    batch.reset('all');
  };

  const addLayer = (patch: Partial<TextLayer> & { text: string }) => {
    const id = nextId.current++;
    changeLayers((prev) => [...prev, { ...BASE, ...patch, id }]);
    setSelectedId(id);
  };

  const update = (id: number, patch: Partial<TextLayer>) =>
    changeLayers((prev) => prev.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)));

  const remove = (id: number) => {
    changeLayers((prev) => prev.filter((layer) => layer.id !== id));
    setSelectedId(null);
  };

  const open = async (file: File) => {
    setError(null);
    try {
      const loaded = await loadImage(file);
      setImage(loaded);
      setShown(file);
      if (layers.length === 0) addLayer({ text: t('Yazınız') });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openAll = (files: File[]) => {
    if (files.length === 1 && !batch.isActive) {
      open(files[0]);
      return;
    }
    batch.add(files);
    const photo = files.find((file) => matchesAccept(file, ACCEPT));
    if (photo && !batch.isActive) open(photo);
  };

  const addCaps = () => {
    const caps = { font: 'impact', bold: false, outline: true, size: 12, color: '#ffffff' } as const;
    // Açılışta gelen ve dokunulmamış "Yazınız" fotoğrafta kalmasın
    changeLayers((prev) => prev.filter((layer) => layer.text !== t('Yazınız')));
    addLayer({ ...caps, text: t('ÜST YAZI'), y: 0.1 });
    addLayer({ ...caps, text: t('ALT YAZI'), y: 0.9 });
  };

  const toCanvas = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const point = toCanvas(e);
    const canvas = e.currentTarget;
    const hit = hitTest(canvas, layers, point.x * canvas.width, point.y * canvas.height);
    setSelectedId(hit?.id ?? null);
    if (!hit) return;
    canvas.setPointerCapture(e.pointerId);
    drag.current = { id: hit.id, dx: hit.x - point.x, dy: hit.y - point.y };
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const point = toCanvas(e);
    const { id, dx, dy } = drag.current;
    update(id, { x: clamp(point.x + dx), y: clamp(point.y + dy) });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!selected) return;
    const step = e.shiftKey ? 0.05 : 0.01;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      update(selected.id, { x: clamp(selected.x + move[0]), y: clamp(selected.y + move[1]) });
    } else if (e.key === 'Delete') {
      remove(selected.id);
    }
  };

  const handleDownload = async () => {
    if (!image) return;
    setIsBusy(true);
    setError(null);
    try {
      const { blob, name } = await exportImage(image, layers);
      downloadBlob(blob, name);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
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
          accept={ACCEPT}
          multiple
          compact={image !== null || batch.isActive}
          disabled={batch.isBusy}
          title={
            batch.isActive ? t('{0} dosya', batch.items.length) : image ? image.name : t('Fotoğrafı buraya sürükleyin')
          }
          hint={`${t('PNG, JPG ve WebP açılır. Fotoğraf cihazınızdan çıkmaz.')} ${t('Birden çok fotoğraf seçerseniz aynı yazı hepsine eklenir.')}`}
          buttonLabel={batch.isActive ? t('Dosya ekle') : image ? t('Farklı Görsel Seç') : t('Görsel Seç')}
          onFiles={openAll}
        >
          {!image && !batch.isActive && (
            <button type="button" className="btn-ghost text-sm" onClick={async () => open(await createSample())}>
              {t('Örnek Görsel ile Dene')}
            </button>
          )}
        </FileDrop>

        {batch.isActive && (
          <PhotoPager
            files={batch.items.filter(({ state }) => state !== 'rejected').map(({ file }) => file)}
            current={shown}
            disabled={batch.isBusy}
            onPick={open}
          />
        )}

        {image && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface p-3" inert={batch.isBusy}>
              <ZoomPane key={image.element.src} width={image.element.naturalWidth} height={image.element.naturalHeight}>
                <canvas
                  ref={canvasRef}
                  tabIndex={0}
                  aria-label={t('Önizleme. Seçili yazıyı ok tuşlarıyla taşıyabilirsiniz.')}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={() => (drag.current = null)}
                  onPointerCancel={() => (drag.current = null)}
                  onKeyDown={handleKeyDown}
                  className={`block size-full rounded-lg ${selected && !selected.tile ? 'touch-none' : ''} cursor-move`}
                />
              </ZoomPane>
              <p className="mt-2 text-center text-sm text-muted">{t('Yazıyı sürükleyerek yerleştirin.')}</p>
            </div>

            <div className="flex min-w-0 flex-col gap-4">
              <div
                className={`surface flex flex-col gap-4 p-4 ${batch.isBusy ? 'opacity-60' : ''}`}
                inert={batch.isBusy}
              >
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost text-sm" onClick={() => addLayer({ text: t('Yazınız') })}>
                    <Plus size={16} />
                    {t('Yazı ekle')}
                  </button>
                  <button type="button" className="btn-ghost text-sm" onClick={addCaps}>
                    {t('Caps')}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost text-sm"
                    onClick={() => addLayer({ text: t('Filigran'), tile: true, opacity: 30, rotation: -30, size: 6 })}
                  >
                    {t('Filigran')}
                  </button>
                </div>

                {layers.length > 1 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {layers.map((layer) => (
                      <li key={layer.id} className="max-w-full">
                        <button
                          type="button"
                          aria-pressed={layer.id === selectedId}
                          onClick={() => setSelectedId(layer.id)}
                          className="max-w-full truncate rounded-md bg-sunken px-2.5 py-1 text-sm text-muted aria-pressed:bg-ink aria-pressed:text-paper"
                        >
                          {layer.text.trim() || t('(boş)')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {selected ? (
                  <LayerPanel
                    key={selected.id}
                    layer={selected}
                    onChange={(patch) => update(selected.id, patch)}
                    onRemove={() => remove(selected.id)}
                  />
                ) : (
                  <p className="text-sm text-muted">{t('Düzenlemek için bir yazı seçin veya yenisini ekleyin.')}</p>
                )}
              </div>

              {!batch.isActive && (
                <button
                  type="button"
                  disabled={isBusy || layers.length === 0}
                  onClick={handleDownload}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  <Download size={18} />
                  {t('Görseli İndir')}
                </button>
              )}
              {batch.isActive && (
                <BatchList
                  batch={batch}
                  task={async (file) => exportImage(await loadImage(file), layers)}
                  runLabel={t('Hepsine uygula')}
                  isReady={layers.length > 0}
                  zipName={`${t('yazili')}.zip`}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
