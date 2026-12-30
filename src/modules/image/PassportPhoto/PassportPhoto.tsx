import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Download, Printer } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { Slider } from '../../../components/common/Slider';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useZoomGesture } from '../../../components/common/useZoomGesture';
import { t, type MessageKey } from '../../../i18n';
import type { Framing, SheetId } from './types';
import {
  createSample,
  downloadBlob,
  loadImage,
  placement,
  renderPhoto,
  renderSheet,
  sheetLayout,
  SIZES,
  toPrintJpeg,
  toPx,
} from './utils';

const tool = getToolById('passport-photo')!;

const SIZE_LABELS: Record<string, MessageKey> = {
  '50x60': 'Biyometrik',
  '45x60': 'Vesikalık',
  '35x45': 'Schengen vizesi',
  '51x51': 'ABD vizesi',
};

const MAX_ZOOM = 4;
const CENTERED: Framing = { zoom: 1, panX: 0.5, panY: 0.5 };

export default function PassportPhoto() {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [sizeId, setSizeId] = useRemembered('passport-size', SIZES[0].id);
  const [framing, setFraming] = useState<Framing>(CENTERED);
  const [sheet, setSheet] = useRemembered<SheetId>('passport-sheet', '10x15');
  const [error, setError] = useState<string | null>(null);

  const photoRef = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const size = SIZES.find((item) => item.id === sizeId) ?? SIZES[0];
  const layout = sheetLayout(size, sheet);

  useEffect(() => {
    if (!image) return;
    if (photoRef.current) renderPhoto(photoRef.current, image, size, framing);
    if (sheetRef.current) renderSheet(sheetRef.current, image, size, framing, sheet);
  }, [image, size, framing, sheet]);

  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.src);
    },
    [image]
  );

  const open = async (files: File[]) => {
    const [file] = files;
    if (!file) return;
    setError(null);
    try {
      setImage(await loadImage(file));
      setFileName(file.name);
      setFraming(CENTERED);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const changeZoom = (pick: (zoom: number) => number) =>
    setFraming((prev) => ({ ...prev, zoom: Math.min(MAX_ZOOM, Math.max(1, pick(prev.zoom))) }));

  useZoomGesture(frame, ({ factor }) => changeZoom((zoom) => zoom * factor));

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const last = drag.current;
    if (!last || !image) return;
    const width = toPx(size.width);
    const perPixel = width / e.currentTarget.getBoundingClientRect().width;
    const dx = (e.clientX - last.x) * perPixel;
    const dy = (e.clientY - last.y) * perPixel;
    drag.current = { x: e.clientX, y: e.clientY };
    setFraming((prev) => {
      const { extraX, extraY } = placement(image, prev, width, toPx(size.height));
      const shift = (pan: number, delta: number, extra: number) =>
        extra > 1 ? Math.min(1, Math.max(0, pan - delta / extra)) : pan;
      return { ...prev, panX: shift(prev.panX, dx, extraX), panY: shift(prev.panY, dy, extraY) };
    });
  };

  const endDrag = () => {
    drag.current = null;
  };

  const save = async (canvas: HTMLCanvasElement | null, name: string) => {
    if (!canvas) return;
    setError(null);
    try {
      downloadBlob(await toPrintJpeg(canvas), name);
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
          title={image ? fileName : t('Fotoğrafı buraya sürükleyin')}
          hint={t('Düz ve açık renk zeminde, karşıdan çekilmiş bir fotoğraf seçin.')}
          buttonLabel={image ? t('Farklı Görsel Seç') : t('Fotoğraf seç')}
          onFiles={open}
        >
          {!image && (
            <button type="button" className="btn-ghost text-sm" onClick={async () => open([await createSample()])}>
              {t('Örnek Görsel ile Dene')}
            </button>
          )}
        </FileDrop>

        {image && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="surface p-4">
                <h2 className="mb-3 text-sm font-semibold">{t('Fotoğraf')}</h2>
                <div
                  ref={setFrame}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="relative mx-auto max-w-72 cursor-move touch-none"
                >
                  <canvas
                    ref={photoRef}
                    role="img"
                    aria-label={t('Vesikalık önizlemesi')}
                    className="block w-full border border-line"
                  />
                  {/* Yalnızca ekranda görünen yüz kılavuzu */}
                  <div className="pointer-events-none absolute top-[12%] left-1/2 h-[68%] w-[58%] -translate-x-1/2 rounded-[50%] border-2 border-dashed border-enamel" />
                </div>
                <p className="mt-3 text-center text-sm text-muted">
                  {t('Sürükleyip yakınlaştırarak yüzü kesikli çizgiye oturtun.')}
                </p>
              </div>
              <div className="surface p-4">
                <h2 className="mb-3 text-sm font-semibold">
                  {t('Baskı sayfası: {0} fotoğraf', layout.cols * layout.rows)}
                </h2>
                <canvas
                  ref={sheetRef}
                  role="img"
                  aria-label={t('Baskı sayfası önizlemesi')}
                  className="mx-auto block max-h-96 max-w-full border border-line"
                />
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <fieldset>
                  <legend className="mb-1.5 text-sm font-semibold">{t('Ölçü')}</legend>
                  <div className="flex flex-col gap-1.5">
                    {SIZES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={item.id === sizeId}
                        onClick={() => setSizeId(item.id)}
                        className="flex justify-between gap-2 rounded-md bg-sunken px-3 py-2 text-left text-sm aria-pressed:bg-ink aria-pressed:text-paper"
                      >
                        <span>{t(SIZE_LABELS[item.id])}</span>
                        <span className="tabular-nums">
                          {item.width} × {item.height} mm
                        </span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <Slider
                  label={t('Yakınlaştır')}
                  value={framing.zoom}
                  min={1}
                  max={MAX_ZOOM}
                  step={0.05}
                  display={`${framing.zoom.toFixed(2)}×`}
                  onChange={(zoom) => changeZoom(() => zoom)}
                />
                <Segmented
                  name="passport-sheet"
                  legend={t('Kâğıt')}
                  value={sheet}
                  onChange={setSheet}
                  options={[
                    { value: '10x15', label: '10 × 15 cm' },
                    { value: 'a4', label: 'A4' },
                  ]}
                />
                <p className="text-sm text-muted">
                  {t(
                    'Yazdırırken ölçeği %100 (gerçek boyut) seçin. Resmî başvurudan önce kurumun fotoğraf şartlarını kontrol edin.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => save(sheetRef.current, t('vesikalik_baski_{0}.jpg', sheet))}
                className="btn-accent justify-center py-3"
              >
                <Printer size={18} />
                {t('Baskı sayfasını indir')}
              </button>
              <button
                type="button"
                onClick={() => save(photoRef.current, t('vesikalik_{0}.jpg', sizeId))}
                className="btn-ghost justify-center py-3"
              >
                <Download size={18} />
                {t('Tek fotoğrafı indir')}
              </button>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
