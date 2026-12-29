import { useEffect, useRef, useState, type FC } from 'react';
import { FileUp, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { suggestTools } from '../../config/fileKinds';
import { openWith } from '../../config/handoff';
import { t } from '../../i18n';
import { ToolIcon } from '../common/ToolIcon';

const hasFiles = (event: { dataTransfer: DataTransfer | null }) => event.dataTransfer?.types.includes('Files') ?? false;

/** Ana sayfadaki alana bırakılan, yapıştırılan veya seçilen dosyaya uygun araçları gösterir. */
export const HomeDrop: FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [isOver, setIsOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const receive = (list: FileList | undefined) => {
    const next = Array.from(list ?? []);
    if (next.length > 0) setFiles(next);
    return next.length > 0;
  };

  useEffect(() => {
    // Alanın dışına bırakılan dosyayı tarayıcı açıp siteden çıkmasın
    const refuse = (event: DragEvent) => {
      if (event.defaultPrevented || !hasFiles(event)) return;
      event.preventDefault();
      setIsOver(false);
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    };
    const handlePaste = (event: ClipboardEvent) => {
      if (!receive(event.clipboardData?.files)) return;
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('dragover', refuse);
    window.addEventListener('drop', refuse);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('dragover', refuse);
      window.removeEventListener('drop', refuse);
      window.removeEventListener('paste', handlePaste);
    };
  }, []);

  const options = suggestTools(files);

  return (
    <div
      className="mb-5"
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setIsOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setIsOver(false);
        receive(event.dataTransfer.files);
      }}
    >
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
          className={`flex w-full items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 py-3 text-sm sm:py-6 ${
            isOver ? 'border-brand bg-panel text-ink' : 'border-line-strong text-muted hover:border-ink hover:text-ink'
          }`}
        >
          <FileUp size={18} className="pointer-events-none shrink-0" />
          {isOver ? (
            <span className="pointer-events-none font-semibold">{t('Dosyayı bırakın')}</span>
          ) : (
            <span className="pointer-events-none">
              <span className="font-semibold">{t('Dosyanızı seçin')}</span>
              <span className="hidden sm:inline">{t(' veya buraya sürükleyin, uygun araçları gösterelim')}</span>
            </span>
          )}
        </button>
      ) : (
        <section
          aria-label={t('Dosyanıza uygun araçlar')}
          className={`surface p-4 ${isOver ? 'outline-2 outline-dashed outline-brand' : ''}`}
          role="status"
        >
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
    </div>
  );
};
