import { useEffect, useRef, useState } from 'react';
import ReactCrop from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { ChevronLeft, ChevronRight, Download, WandSparkles } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import type { Margins, OpenPdf } from './types';
import { commonMargins, cropPdf, downloadBlob, findMargins, NO_MARGINS, openRenderer, readPdf, type PageRenderer } from './utils';

const tool = getToolById('pdf-crop')!;
const MM = 25.4 / 72;
/** Sayfanın en az bu kadarı kalır */
const MIN_LEFT = 0.05;

const SIDES = ['top', 'bottom', 'left', 'right'] as const;
const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;

export default function PdfCrop() {
  const [pdf, setPdf] = useState<OpenPdf | null>(null);
  const [margins, setMargins] = useState<Margins[]>([]);
  const [scope, setScope] = useState<'all' | 'one'>('all');
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState<{ index: number; url: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const renderer = useRef<PageRenderer | null>(null);

  useEffect(() => () => renderer.current?.close(), []);

  useEffect(() => {
    if (!pdf) return;
    let isStale = false;
    let url = '';
    renderer.current
      ?.render(index, 1400)
      .then((canvas) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88)))
      .then((blob) => {
        if (isStale || !blob) return;
        url = URL.createObjectURL(blob);
        setPreview({ index, url });
      })
      .catch(() => {
        if (!isStale) setError(t('Sayfa çizilemedi.'));
      });
    return () => {
      isStale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [pdf, index]);

  const open = async ([file]: File[]) => {
    setError(null);
    setBusy(t('PDF okunuyor'));
    try {
      const next = await readPdf(file);
      renderer.current?.close();
      renderer.current = openRenderer(next.data);
      setPreview(null);
      setIndex(0);
      setMargins(next.sizes.map(() => NO_MARGINS));
      setPdf(next);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const current = margins[index] ?? NO_MARGINS;
  const size = pdf?.sizes[index] ?? { width: 595, height: 842 };
  const isCropped = margins.some((item) => SIDES.some((side) => item[side] > 0));

  const change = (next: Margins) =>
    setMargins((prev) => prev.map((item, position) => (scope === 'all' || position === index ? next : item)));

  const lengthOf = (side: (typeof SIDES)[number]) => (side === 'left' || side === 'right' ? size.width : size.height) * MM;

  const handleScope = (next: 'all' | 'one') => {
    setScope(next);
    if (next === 'all') setMargins((prev) => prev.map(() => current));
  };

  const trimBlank = async () => {
    const active = renderer.current;
    if (!pdf || !active) return;
    setError(null);
    setBusy(t('Boşluklar aranıyor'));
    try {
      const found: Margins[] = [];
      for (const page of scope === 'all' ? pdf.sizes.keys() : [index]) {
        if (scope === 'all') setBusy(t('Boşluklar aranıyor: {0} / {1}', page + 1, pdf.sizes.length));
        const own = findMargins(await active.render(page, 700));
        if (renderer.current !== active) return;
        if (own) found.push(own);
      }
      if (found.length > 0) change(commonMargins(found));
      else setError(t('Sayfa boş görünüyor, kırpılacak yer bulunamadı.'));
    } catch {
      setError(t('Sayfa çizilemedi.'));
    } finally {
      setBusy(null);
    }
  };

  const handleDownload = async () => {
    if (!pdf) return;
    setError(null);
    setBusy(t('PDF hazırlanıyor'));
    try {
      downloadBlob(await cropPdf(pdf.data, margins), t('{0}_kirpilmis.pdf', pdf.name.replace(/\.pdf$/i, '')));
    } catch (err) {
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const pagerButton = 'grid size-10 place-items-center rounded-lg hover:bg-sunken disabled:opacity-40';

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
          compact={pdf !== null}
          disabled={busy !== null}
          title={pdf ? pdf.name : (busy ?? t('PDF dosyasını buraya sürükleyin'))}
          hint={t('Kenar boşluklarını otomatik bulabilir veya kalacak alanı kendiniz seçebilirsiniz.')}
          buttonLabel={pdf ? t('Başka PDF seç') : t('PDF seç')}
          onFiles={open}
        />

        {pdf && (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="surface flex flex-col gap-3 p-3" inert={busy !== null}>
              <div className="flex min-h-80 items-center justify-center rounded-lg bg-sunken p-3">
                {preview ? (
                  <ReactCrop
                    crop={{
                      unit: '%',
                      x: current.left * 100,
                      y: current.top * 100,
                      width: (1 - current.left - current.right) * 100,
                      height: (1 - current.top - current.bottom) * 100,
                    }}
                    keepSelection
                    minWidth={20}
                    minHeight={20}
                    onChange={(_, area) =>
                      change({
                        left: Math.max(0, area.x / 100),
                        top: Math.max(0, area.y / 100),
                        right: Math.max(0, 1 - (area.x + area.width) / 100),
                        bottom: Math.max(0, 1 - (area.y + area.height) / 100),
                      })
                    }
                  >
                    <img
                      src={preview.url}
                      alt={t('Sayfa {0}', preview.index + 1)}
                      className="max-h-[70vh] w-auto max-w-full border border-line"
                    />
                  </ReactCrop>
                ) : (
                  <span className="text-sm text-muted">{t('Hazırlanıyor')}</span>
                )}
              </div>
              {pdf.sizes.length > 1 && (
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    aria-label={t('Önceki sayfa')}
                    disabled={index === 0}
                    onClick={() => setIndex(index - 1)}
                    className={pagerButton}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <span className="text-sm font-semibold tabular-nums">
                    {index + 1} / {pdf.sizes.length}
                  </span>
                  <button
                    type="button"
                    aria-label={t('Sonraki sayfa')}
                    disabled={index === pdf.sizes.length - 1}
                    onClick={() => setIndex(index + 1)}
                    className={pagerButton}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <fieldset disabled={busy !== null} className="surface flex min-w-0 flex-col gap-4 p-4">
                <button type="button" onClick={trimBlank} className="btn-ghost justify-center">
                  <WandSparkles size={17} />
                  {t('Boşlukları otomatik kırp')}
                </button>
                {pdf.sizes.length > 1 && (
                  <Segmented
                    name="crop-scope"
                    legend={t('Uygulanacak sayfalar')}
                    value={scope}
                    onChange={handleScope}
                    options={[
                      { value: 'all', label: t('Hepsi') },
                      { value: 'one', label: t('Bu sayfa') },
                    ]}
                  />
                )}
                <div className="grid grid-cols-2 gap-3">
                  {SIDES.map((side) => (
                    <label key={side} className="flex flex-col gap-1 text-sm">
                      {side === 'top' ? t('Üst (mm)') : side === 'bottom' ? t('Alt (mm)') : side === 'left' ? t('Sol (mm)') : t('Sağ (mm)')}
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={Math.round(current[side] * lengthOf(side) * 10) / 10}
                        onChange={(e) => {
                          const share = (Number(e.target.value) || 0) / lengthOf(side);
                          const most = 1 - MIN_LEFT - current[OPPOSITE[side]];
                          change({ ...current, [side]: Math.min(most, Math.max(0, share)) });
                        }}
                        className="input-base tabular-nums"
                      />
                    </label>
                  ))}
                </div>
                <p className="text-sm text-muted tabular-nums">
                  {t(
                    'Yeni sayfa: {0} × {1} mm',
                    Math.round((1 - current.left - current.right) * size.width * MM),
                    Math.round((1 - current.top - current.bottom) * size.height * MM)
                  )}
                </p>
                {isCropped && (
                  <button
                    type="button"
                    onClick={() => setMargins((prev) => prev.map(() => NO_MARGINS))}
                    className="self-start text-sm text-muted underline underline-offset-4 hover:text-ink"
                  >
                    {t('Kırpmayı Temizle')}
                  </button>
                )}
              </fieldset>
              <button
                type="button"
                disabled={busy !== null || !isCropped}
                onClick={handleDownload}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <Download size={18} />
                {busy ?? t('PDF indir')}
              </button>
              <p className="text-sm text-muted">
                {t('Kırpılan yer gizlenir ama dosyadan silinmez. Gizli bilgi için PDF Düzenle aracındaki Karala seçeneğini kullanın.')}
              </p>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
