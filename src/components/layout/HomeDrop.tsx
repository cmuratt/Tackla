import { useEffect, useRef, useState, type FC } from 'react';
import { FileUp, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { suggestTools } from '../../config/fileKinds';
import { openWith } from '../../config/handoff';
import { t } from '../../i18n';
import { ToolIcon } from '../common/ToolIcon';

/** Ana sayfaya bırakılan, yapıştırılan veya seçilen dosyaya uygun araçları gösterir. */
export const HomeDrop: FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [isOver, setIsOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    let depth = 0; // iç öğelere girip çıkmak bırakma alanını söndürmesin
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
    const handleEnter = (event: DragEvent) => {
      if (hasFiles(event) && ++depth === 1) setIsOver(true);
    };
    const handleLeave = (event: DragEvent) => {
      if (hasFiles(event) && --depth <= 0) {
        depth = 0;
        setIsOver(false);
      }
    };
    const handleOver = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const receive = (list: FileList | undefined) => {
      const next = Array.from(list ?? []);
      if (next.length === 0) return false;
      setFiles(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    };
    const handleDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setIsOver(false);
      receive(event.dataTransfer?.files);
    };
    const handlePaste = (event: ClipboardEvent) => {
      if (receive(event.clipboardData?.files)) event.preventDefault();
    };
    window.addEventListener('dragenter', handleEnter);
    window.addEventListener('dragleave', handleLeave);
    window.addEventListener('dragover', handleOver);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('dragenter', handleEnter);
      window.removeEventListener('dragleave', handleLeave);
      window.removeEventListener('dragover', handleOver);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('paste', handlePaste);
    };
  }, []);

  const options = suggestTools(files);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        aria-label={t('Dosya seç')}
        onChange={(event) => {
          setFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      {files.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mb-5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-muted hover:border-ink hover:text-ink"
        >
          <FileUp size={18} className="shrink-0" />
          <span>
            <span className="font-semibold">{t('Dosyanızı seçin')}</span>
            <span className="hidden sm:inline">{t(' veya buraya sürükleyin, uygun araçları gösterelim')}</span>
          </span>
        </button>
      ) : (
        <section aria-label={t('Dosyanıza uygun araçlar')} className="surface mb-5 p-4" role="status">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="display text-lg">{t('Ne yapmak istersiniz?')}</h2>
              <p className="truncate text-sm text-muted">
                {files.length === 1 ? files[0].name : t('{0} dosya', files.length)}
              </p>
            </div>
            <button
              type="button"
              aria-label={t('Kapat')}
              onClick={() => setFiles([])}
              className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink"
            >
              <X size={18} />
            </button>
          </div>
          {options.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {options.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  className="btn-ghost text-sm"
                  onClick={() => openWith(tool, files, navigate)}
                >
                  <ToolIcon name={tool.icon} size={17} className="text-brand" />
                  {t(tool.title)}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">
              {t('Bu dosyaları birlikte açan bir araç yok. Aynı türden dosyaları veya tek bir dosyayı deneyin.')}
            </p>
          )}
        </section>
      )}
      {isOver && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-ink/70 p-6">
          <p className="display rounded-2xl border-2 border-dashed border-white/80 px-10 py-8 text-center text-2xl text-white">
            {t('Dosyayı bırakın')}
          </p>
        </div>
      )}
    </>
  );
};
