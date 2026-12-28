import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, RotateCw, Trash2 } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import type { PageItem, SourcePdf } from './types';
import { buildPdf, createSample, downloadBlob, readPdf, renderThumbnails } from './utils';

const tool = getToolById('pdf-pages')!;

export default function PdfPages() {
  const [sources, setSources] = useState<SourcePdf[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [removed, setRemoved] = useState<{ page: PageItem; at: number }[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextId = useRef(1);
  const urls = useRef(new Set<string>());
  const session = useRef(0);

  useEffect(() => {
    const held = urls.current;
    return () => {
      session.current = -1;
      held.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const add = async (files: File[]) => {
    setError(null);
    setIsBusy(true);
    const current = session.current;
    for (const file of files) {
      try {
        const { source, pageCount } = await readPdf(file, nextId.current++);
        if (session.current !== current) return;
        setSources((prev) => [...prev, source]);
        setPages((prev) => [
          ...prev,
          ...Array.from({ length: pageCount }, (_, index) => ({
            id: `${source.id}-${index}`,
            sourceId: source.id,
            index,
            rotation: 0,
          })),
        ]);
        renderThumbnails(
          source,
          () => session.current !== current,
          (index, thumbnail) => {
            urls.current.add(thumbnail);
            const id = `${source.id}-${index}`;
            setPages((prev) => prev.map((page) => (page.id === id ? { ...page, thumbnail } : page)));
            setRemoved((prev) =>
              prev.map((entry) => (entry.page.id === id ? { ...entry, page: { ...entry.page, thumbnail } } : entry))
            );
          }
        ).catch(() => setError(t('Sayfa önizlemeleri çizilemedi. Sayfaları yine de düzenleyebilirsiniz.')));
      } catch (err) {
        setError((err as Error).message);
      }
    }
    setIsBusy(false);
  };

  const clear = () => {
    session.current++;
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current.clear();
    setSources([]);
    setPages([]);
    setRemoved([]);
    setError(null);
    setIsBusy(false);
  };

  const moveTo = (id: string, target: number) =>
    setPages((prev) => {
      const from = prev.findIndex((page) => page.id === id);
      if (from < 0 || target < 0 || target >= prev.length || from === target) return prev;
      const next = [...prev];
      const [page] = next.splice(from, 1);
      next.splice(target, 0, page);
      return next;
    });

  const rotate = (ids: string[]) =>
    setPages((prev) =>
      prev.map((page) => (ids.includes(page.id) ? { ...page, rotation: (page.rotation + 90) % 360 } : page))
    );

  const remove = (page: PageItem, at: number) => {
    setPages((prev) => prev.filter((item) => item.id !== page.id));
    setRemoved((prev) => [...prev, { page, at }]);
  };

  const undoRemove = () => {
    const last = removed[removed.length - 1];
    if (!last) return;
    setRemoved(removed.slice(0, -1));
    setPages((prev) => [...prev.slice(0, last.at), last.page, ...prev.slice(last.at)]);
  };

  const handleDownload = async () => {
    setError(null);
    setIsBusy(true);
    try {
      const base = sources[0].name.replace(/\.pdf$/i, '');
      downloadBlob(await buildPdf(pages, sources), t('{0}_duzenlenmis.pdf', base));
    } catch (err) {
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setIsBusy(false);
    }
  };

  const hasFiles = sources.length > 0;
  const iconButton = 'rounded p-1.5 hover:bg-sunken hover:text-ink disabled:opacity-30';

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
          multiple
          compact={hasFiles}
          disabled={isBusy}
          title={hasFiles ? sources.map((source) => source.name).join(', ') : t('PDF dosyasını buraya sürükleyin')}
          hint={t('Birden fazla PDF ekleyip sayfalarını karıştırabilirsiniz.')}
          buttonLabel={hasFiles ? t('PDF ekle') : t('PDF seç')}
          onFiles={add}
        >
          {!hasFiles && (
            <button
              type="button"
              disabled={isBusy}
              className="btn-ghost text-sm"
              onClick={async () => add([await createSample()])}
            >
              {t('Örnek PDF ile dene')}
            </button>
          )}
        </FileDrop>

        {hasFiles && (
          <>
            <div className="surface flex flex-wrap items-center gap-2 p-3">
              <span className="mr-auto px-1 text-sm font-semibold">{t('{0} sayfa', pages.length)}</span>
              {removed.length > 0 && (
                <button type="button" onClick={undoRemove} className="btn-ghost text-sm">
                  {t('Silmeyi geri al')}
                </button>
              )}
              <button type="button" onClick={() => rotate(pages.map((page) => page.id))} className="btn-ghost text-sm">
                <RotateCw size={16} />
                {t('Hepsini döndür')}
              </button>
              <button type="button" onClick={clear} className="btn-ghost text-sm">
                {t('Temizle')}
              </button>
              <button
                type="button"
                disabled={isBusy || pages.length === 0}
                onClick={handleDownload}
                className="btn-accent text-sm disabled:opacity-50"
              >
                <Download size={16} />
                {t('PDF indir')}
              </button>
            </div>

            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {pages.map((page, position) => (
                <li
                  key={page.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', page.id);
                    setDraggedId(page.id);
                  }}
                  onDragEnd={() => setDraggedId(null)}
                  onDragOver={(e) => {
                    if (!draggedId) return;
                    e.preventDefault();
                    moveTo(draggedId, position);
                  }}
                  onDrop={(e) => e.preventDefault()}
                  className={`surface cursor-grab p-2 ${draggedId === page.id ? 'opacity-40' : ''}`}
                >
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-sunken p-2">
                    {page.thumbnail ? (
                      <img
                        src={page.thumbnail}
                        alt={t('Sayfa {0}', position + 1)}
                        draggable={false}
                        className="max-h-full max-w-full border border-line"
                        style={{ transform: `rotate(${page.rotation}deg)` }}
                      />
                    ) : (
                      <span className="text-sm text-muted">{t('Hazırlanıyor')}</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-center text-sm font-semibold tabular-nums">{position + 1}</p>
                  <div className="flex justify-between text-muted">
                    <button
                      type="button"
                      aria-label={t('Öne al')}
                      disabled={position === 0}
                      onClick={() => moveTo(page.id, position - 1)}
                      className={iconButton}
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <button type="button" aria-label={t('Döndür')} onClick={() => rotate([page.id])} className={iconButton}>
                      <RotateCw size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={t('Sayfayı sil')}
                      onClick={() => remove(page, position)}
                      className="rounded p-1.5 hover:bg-sunken hover:text-bad"
                    >
                      <Trash2 size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={t('Arkaya al')}
                      disabled={position === pages.length - 1}
                      onClick={() => moveTo(page.id, position + 1)}
                      className={iconButton}
                    >
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </ToolLayout>
  );
}
