import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Download, Image as ImageIcon, RotateCw, Trash2 } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { CornerEditor } from './CornerEditor';
import { renderPage } from './render';
import type { PaperSize, ScanPage } from './types';
import { buildPdf, downloadBlob, FULL, pageToJpeg, readPhoto } from './utils';

const tool = getToolById('document-scanner')!;

const PREVIEW_EDGE = 1100;
const THUMB_EDGE = 200;

/** Taranmış sayfayı tuvale çizer; sayfa değişince yeniden */
function Scanned({ page, maxEdge, className }: { page: ScanPage; maxEdge: number; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // Köşe değiştirirken arayüz takılmasın diye çizim bir sonraki tura bırakılır
    const timer = setTimeout(() => {
      const target = ref.current;
      if (!target) return;
      const canvas = renderPage(page, maxEdge);
      target.width = canvas.width;
      target.height = canvas.height;
      target.getContext('2d')?.drawImage(canvas, 0, 0);
    });
    return () => clearTimeout(timer);
  }, [page, maxEdge]);
  return <canvas ref={ref} role="img" aria-label={t('Taranmış sayfa')} className={className} />;
}

export default function DocScan() {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [paper, setPaper] = useRemembered<PaperSize>('scan-paper', 'a4');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const index = Math.max(0, pages.findIndex((page) => page.id === selectedId));
  const page = pages.at(index);
  const isBusy = status !== null;

  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const add = async (files: File[]) => {
    setError(null);
    try {
      for (const [at, file] of files.entries()) {
        setStatus(t('Kâğıt aranıyor... {0} / {1}', at + 1, files.length));
        const next = await readPhoto(file, page?.filter ?? 'clean');
        urls.current.push(next.url);
        setPages((prev) => [...prev, next]);
        setSelectedId(next.id);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  };

  const update = (patch: Partial<ScanPage>) =>
    setPages((prev) => prev.map((item) => (item.id === page?.id ? { ...item, ...patch } : item)));

  const move = (by: number) => {
    const next = [...pages];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setPages(next);
  };

  const remove = () => {
    if (!page) return;
    URL.revokeObjectURL(page.url);
    const next = pages.filter((item) => item !== page);
    setPages(next);
    setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
  };

  const save = async (kind: 'pdf' | 'jpg') => {
    if (!page) return;
    setError(null);
    try {
      if (kind === 'pdf') {
        const blob = await buildPdf(pages, paper, (done) =>
          setStatus(t('Sayfa hazırlanıyor... {0} / {1}', done, pages.length))
        );
        downloadBlob(blob, `${t('tarama')}.pdf`);
      } else {
        setStatus(t('Hazırlanıyor...'));
        downloadBlob(await pageToJpeg(page), `${t('tarama')}_${index + 1}.jpg`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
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
          compact={pages.length > 0}
          disabled={isBusy}
          title={status ?? (page ? t('{0} sayfa', pages.length) : t('Belge fotoğraflarını buraya sürükleyin'))}
          hint={t('Kâğıdı koyu bir zemine koyup dört köşesi görünecek şekilde çekin. Fotoğraflar cihazınızdan çıkmaz.')}
          buttonLabel={page ? t('Fotoğraf ekle') : t('Fotoğraf seç')}
          onFiles={add}
        >
          <button
            type="button"
            disabled={isBusy}
            onClick={() => cameraRef.current?.click()}
            className="btn-ghost text-sm pointer-fine:hidden"
          >
            <Camera size={17} />
            {t('Kamerayla çek')}
          </button>
        </FileDrop>
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          aria-label={t('Kamerayla çek')}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (files.length > 0) add(files);
          }}
        />

        {page && (
          <>
            {!page.isDetected && (
              <Notice tone="bad">{t('Kâğıdın kenarları bulunamadı. Köşeleri kendiniz sürükleyin.')}</Notice>
            )}
            <div className="grid items-start gap-5 md:grid-cols-2">
              <section className="surface min-w-0 p-4">
                <h2 className="mb-1 font-semibold">{t('Fotoğraf')}</h2>
                <p className="mb-3 text-sm text-muted">{t('Köşeleri sürükleyerek kâğıda oturtun.')}</p>
                <CornerEditor
                  key={page.id}
                  page={page}
                  onChange={(corners) => update({ corners, isDetected: true })}
                />
                <button
                  type="button"
                  onClick={() => update({ corners: FULL.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) })) as typeof FULL, isDetected: true })}
                  className="btn-ghost mt-3 text-sm"
                >
                  {t('Fotoğrafın tamamını al')}
                </button>
              </section>
              <section className="surface min-w-0 p-4">
                <h2 className="mb-1 font-semibold">{t('Tarama')}</h2>
                <p className="mb-3 text-sm text-muted">{t('PDF\'te böyle görünecek.')}</p>
                <Scanned
                  page={page}
                  maxEdge={PREVIEW_EDGE}
                  className="mx-auto block max-h-[65vh] max-w-full border border-line"
                />
              </section>
            </div>

            <div className="surface flex flex-col gap-4 p-4">
              <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
                <div className="min-w-0 flex-1 basis-80">
                  <Segmented
                    name="scan-filter"
                    legend={t('Görünüm')}
                    value={page.filter}
                    onChange={(filter) => update({ filter })}
                    options={[
                      { value: 'clean', label: t('Temiz') },
                      { value: 'gray', label: t('Gri') },
                      { value: 'bw', label: t('Siyah beyaz') },
                      { value: 'original', label: t('Fotoğraf gibi') },
                    ]}
                  />
                </div>
                <div className="min-w-0 basis-60">
                  <Segmented
                    name="scan-paper"
                    legend={t('PDF sayfası')}
                    value={paper}
                    onChange={setPaper}
                    options={[
                      { value: 'a4', label: 'A4' },
                      { value: 'photo', label: t('Belge boyutunda') },
                    ]}
                  />
                </div>
                <button type="button" onClick={() => update({ turns: (page.turns + 1) % 4 })} className="btn-ghost text-sm">
                  <RotateCw size={16} />
                  {t('Döndür')}
                </button>
              </div>

              <ul className="flex gap-3 overflow-x-auto p-1">
                {pages.map((item, at) => (
                  <li key={item.id} className="shrink-0">
                    <button
                      type="button"
                      aria-label={t('Sayfa {0}', at + 1)}
                      aria-pressed={item === page}
                      onClick={() => setSelectedId(item.id)}
                      className={`flex h-32 w-24 flex-col items-center justify-end gap-1 rounded-lg bg-sunken p-1.5 text-xs font-medium ${
                        item === page ? 'outline-2 outline-ink' : 'text-muted'
                      }`}
                    >
                      <Scanned page={item} maxEdge={THUMB_EDGE} className="my-auto max-h-24 max-w-full" />
                      {at + 1}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={index === 0} onClick={() => move(-1)} className="btn-ghost text-sm">
                  <ArrowLeft size={16} />
                  {t('Öne al')}
                </button>
                <button
                  type="button"
                  disabled={index === pages.length - 1}
                  onClick={() => move(1)}
                  className="btn-ghost text-sm"
                >
                  {t('Arkaya al')}
                  <ArrowRight size={16} />
                </button>
                <button type="button" onClick={remove} className="btn-ghost text-sm">
                  <Trash2 size={16} />
                  {t('Sayfayı sil')}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => save('pdf')}
                className="btn-accent flex-1 justify-center py-3 disabled:opacity-50"
              >
                <Download size={18} />
                {status ?? t('PDF indir')}
              </button>
              <button type="button" disabled={isBusy} onClick={() => save('jpg')} className="btn-ghost">
                <ImageIcon size={17} />
                {t('Bu sayfayı JPG indir')}
              </button>
            </div>
          </>
        )}
      </div>
    </ToolLayout>
  );
}
