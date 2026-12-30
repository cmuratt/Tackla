import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { Slider } from '../../../components/common/Slider';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { ZoomPane } from '../../../components/common/ZoomPane';
import { t } from '../../../i18n';
import { SignaturePad } from './SignaturePad';
import type { NumberSettings, PageSize, Placement, Stamp, WatermarkSettings } from './types';
import {
  buildPdf,
  createSample,
  downloadBlob,
  drawPage,
  NUMBER_MARGIN,
  numberLabel,
  openPdf,
  watermarkPlacement,
  watermarkStamp,
  type PdfView,
} from './utils';

const tool = getToolById('pdf-stamp')!;

type Tab = 'sign' | 'number' | 'watermark';

const DEFAULT_PLACEMENT: Placement = { x: 0.62, y: 0.76, width: 0.26 };

export default function PdfStamp() {
  const [file, setFile] = useState<{ name: string; data: ArrayBuffer; view: PdfView } | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState<PageSize>({ width: 595, height: 842 });
  const [tab, setTab] = useState<Tab>('sign');
  const [signature, setSignature] = useState<Stamp | null>(null);
  const [placements, setPlacements] = useState<Record<number, Placement>>({});
  const [numbers, setNumbers] = useRemembered<NumberSettings>('pdf-numbers', {
    enabled: false,
    position: 'center',
    start: 1,
    size: 11,
    withTotal: false,
  }, ['enabled', 'start']);
  const [watermark, setWatermark] = useState<WatermarkSettings>({ text: '', opacity: 20, diagonal: true });
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const pageCount = file?.view.numPages ?? 0;
  const placement = placements[pageIndex];
  const mark = useMemo(() => watermarkStamp(watermark), [watermark]);
  const markAt = mark && watermarkPlacement(mark, pageSize);

  useEffect(() => {
    if (!file) return;
    let isCancelled = false;
    drawPage(file.view, pageIndex)
      .then(({ canvas, size }) => {
        const target = canvasRef.current;
        if (isCancelled || !target) return;
        target.width = canvas.width;
        target.height = canvas.height;
        target.getContext('2d')?.drawImage(canvas, 0, 0);
        setPageSize(size);
      })
      .catch(() => {
        if (!isCancelled) setError(t('Sayfa önizlemesi çizilemedi.'));
      });
    return () => {
      isCancelled = true;
    };
  }, [file, pageIndex]);

  useEffect(
    () => () => {
      file?.view.loadingTask.destroy();
    },
    [file]
  );

  const open = async ([next]: File[]) => {
    if (!next) return;
    setError(null);
    setIsBusy(true);
    try {
      const { data, view } = await openPdf(next);
      setFile({ name: next.name, data, view });
      setPageIndex(0);
      setPlacements({});
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  /** İmzanın sayfadan taşmasını önler */
  const clamp = (next: Placement): Placement => {
    const height = signature ? (next.width * pageSize.width) / signature.ratio / pageSize.height : 0;
    return {
      width: next.width,
      x: Math.min(Math.max(0, 1 - next.width), Math.max(0, next.x)),
      y: Math.min(Math.max(0, 1 - height), Math.max(0, next.y)),
    };
  };

  const place = (next: Placement) => setPlacements((prev) => ({ ...prev, [pageIndex]: clamp(next) }));

  const addSignature = (stamp: Stamp) => {
    setError(null);
    setSignature(stamp);
    // Dar uzun imzalar sayfayı kaplamasın
    const width = Math.min(DEFAULT_PLACEMENT.width, (0.12 * pageSize.height * stamp.ratio) / pageSize.width);
    setPlacements({ [pageIndex]: { ...DEFAULT_PLACEMENT, width } });
  };

  const placeOnAll = () => {
    const at = placement ?? DEFAULT_PLACEMENT;
    setPlacements(Object.fromEntries(Array.from({ length: pageCount }, (_, index) => [index, at])));
  };

  const removeHere = () =>
    setPlacements((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => Number(key) !== pageIndex)));

  const handlePointerMove = (e: PointerEvent<HTMLImageElement>) => {
    const from = drag.current;
    const rect = pageRef.current?.getBoundingClientRect();
    if (!from || !rect || !placement) return;
    place({
      ...placement,
      x: placement.x + (e.clientX - from.x) / rect.width,
      y: placement.y + (e.clientY - from.y) / rect.height,
    });
    drag.current = { x: e.clientX, y: e.clientY };
  };

  const hasSignature = signature !== null && Object.keys(placements).length > 0;
  const hasChanges = hasSignature || numbers.enabled || mark !== null;

  const handleDownload = async () => {
    if (!file) return;
    setError(null);
    setIsBusy(true);
    try {
      const blob = await buildPdf(file.data, hasSignature ? signature : null, placements, numbers, mark);
      const base = file.name.replace(/\.pdf$/i, '');
      downloadBlob(blob, hasSignature ? t('{0}_imzali.pdf', base) : t('{0}_duzenlenmis.pdf', base));
    } catch (err) {
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setIsBusy(false);
    }
  };

  const goTo = (index: number) => setPageIndex(Math.min(pageCount - 1, Math.max(0, index)));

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
          hint={t('İmzanız ve belgeniz cihazınızdan çıkmaz.')}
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
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="surface p-3">
              <ZoomPane
                key={file.view.fingerprints[0]}
                width={pageSize.width}
                height={pageSize.height}
                isStretched
                className="@container border border-line"
                controls={
                  <div className="flex items-center gap-3">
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
                }
              >
                <div ref={pageRef} className="relative size-full overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    role="img"
                    aria-label={t('Sayfa {0}', pageIndex + 1)}
                    className="block h-full w-full"
                  />
                  {mark && markAt && (
                    <img
                      src={mark.url}
                      alt=""
                      className="pointer-events-none absolute"
                      style={{ left: `${markAt.x * 100}%`, top: `${markAt.y * 100}%`, width: `${markAt.width * 100}%` }}
                    />
                  )}
                  {numbers.enabled && (
                    <span
                      className="pointer-events-none absolute leading-none"
                      style={{
                        color: '#262626',
                        fontFamily: 'Helvetica, Arial, sans-serif',
                        fontSize: `${(numbers.size / pageSize.width) * 100}cqw`,
                        bottom: `${(NUMBER_MARGIN / pageSize.height) * 100}%`,
                        left: `${(NUMBER_MARGIN / pageSize.width) * 100}%`,
                        right: `${(NUMBER_MARGIN / pageSize.width) * 100}%`,
                        textAlign: numbers.position,
                      }}
                    >
                      {numberLabel(pageIndex, pageCount, numbers)}
                    </span>
                  )}
                  {signature && placement && (
                    <img
                      src={signature.url}
                      alt={t('İmza')}
                      draggable={false}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        drag.current = { x: e.clientX, y: e.clientY };
                      }}
                      onPointerMove={handlePointerMove}
                      onPointerUp={() => (drag.current = null)}
                      onPointerCancel={() => (drag.current = null)}
                      className="absolute max-w-none cursor-move touch-none outline-1 outline-offset-4 outline-enamel outline-dashed"
                      style={{
                        left: `${placement.x * 100}%`,
                        top: `${placement.y * 100}%`,
                        width: `${placement.width * 100}%`,
                      }}
                    />
                  )}
                </div>
              </ZoomPane>
            </div>

            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <Segmented
                  name="stamp-tab"
                  legend={t('Ne eklenecek?')}
                  value={tab}
                  onChange={setTab}
                  options={[
                    { value: 'sign', label: t('İmza') },
                    { value: 'number', label: t('Numara') },
                    { value: 'watermark', label: t('Filigran') },
                  ]}
                />

                {tab === 'sign' &&
                  (signature ? (
                    <>
                      <p className="text-sm text-muted">{t('İmzayı sayfanın üzerinde sürükleyerek yerleştirin.')}</p>
                      {placement && (
                        <Slider
                          label={t('İmza boyutu')}
                          value={Math.round(placement.width * 100)}
                          min={5}
                          max={80}
                          onChange={(value) => place({ ...placement, width: value / 100 })}
                        />
                      )}
                      <div className="flex flex-wrap gap-2">
                        {placement ? (
                          <button type="button" onClick={removeHere} className="btn-ghost text-sm">
                            {t('Bu sayfadan kaldır')}
                          </button>
                        ) : (
                          <button type="button" onClick={() => place(DEFAULT_PLACEMENT)} className="btn-ghost text-sm">
                            {t('Bu sayfaya koy')}
                          </button>
                        )}
                        {pageCount > 1 && (
                          <button type="button" onClick={placeOnAll} className="btn-ghost text-sm">
                            {t('Tüm sayfalara koy')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSignature(null);
                            setPlacements({});
                          }}
                          className="btn-ghost text-sm"
                        >
                          {t('Yeni imza')}
                        </button>
                      </div>
                    </>
                  ) : (
                    <SignaturePad onSignature={addSignature} onError={setError} />
                  ))}

                {tab === 'number' && (
                  <>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={numbers.enabled}
                        onChange={(e) => setNumbers({ ...numbers, enabled: e.target.checked })}
                        className="size-4 accent-ink"
                      />
                      {t('Sayfa numarası ekle')}
                    </label>
                    <Segmented
                      name="stamp-number-position"
                      legend={t('Konum')}
                      value={numbers.position}
                      onChange={(position) => setNumbers({ ...numbers, position })}
                      options={[
                        { value: 'left', label: t('Sol') },
                        { value: 'center', label: t('Orta') },
                        { value: 'right', label: t('Sağ') },
                      ]}
                    />
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={numbers.withTotal}
                        onChange={(e) => setNumbers({ ...numbers, withTotal: e.target.checked })}
                        className="size-4 accent-ink"
                      />
                      {t('Toplam sayfayı da yaz (1 / 12)')}
                    </label>
                    <label className="flex items-center justify-between gap-3 text-sm font-semibold">
                      {t('Başlangıç numarası')}
                      <input
                        type="number"
                        min={0}
                        value={numbers.start}
                        onChange={(e) =>
                          setNumbers({ ...numbers, start: Math.max(0, Math.round(Number(e.target.value))) })
                        }
                        className="input-base w-24"
                      />
                    </label>
                    <Slider
                      label={t('Yazı boyutu')}
                      value={numbers.size}
                      min={7}
                      max={24}
                      onChange={(size) => setNumbers({ ...numbers, size })}
                    />
                  </>
                )}

                {tab === 'watermark' && (
                  <>
                    <label className="flex flex-col gap-1.5 text-sm font-semibold">
                      {t('Filigran yazısı')}
                      <input
                        type="text"
                        maxLength={60}
                        value={watermark.text}
                        placeholder={t('TASLAK')}
                        onChange={(e) => setWatermark({ ...watermark, text: e.target.value })}
                        className="input-base font-normal"
                      />
                    </label>
                    <Slider
                      label={t('Görünürlük')}
                      value={watermark.opacity}
                      min={5}
                      max={80}
                      step={5}
                      onChange={(opacity) => setWatermark({ ...watermark, opacity })}
                    />
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={watermark.diagonal}
                        onChange={(e) => setWatermark({ ...watermark, diagonal: e.target.checked })}
                        className="size-4 accent-ink"
                      />
                      {t('Çapraz yaz')}
                    </label>
                  </>
                )}
              </div>
              <button
                type="button"
                disabled={isBusy || !hasChanges}
                onClick={handleDownload}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <Download size={18} />
                {t('PDF indir')}
              </button>
              <p className="text-sm text-muted">{t('Bu görsel bir imzadır, resmî e-imza yerine geçmez.')}</p>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
