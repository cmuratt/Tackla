import { useEffect, useState, type FC } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { suggestTools } from '../../config/fileKinds';
import { openWith } from '../../config/handoff';
import { announceResult, useResult } from '../../config/result';
import { t } from '../../i18n';
import { ToolIcon } from '../common/ToolIcon';

const SHORT_LIST = 3;

/** Araç bir dosya üretince altta belirir: dosya indirilip yeniden seçilmeden başka araca geçer. */
export const ContinueBar: FC<{ toolId: string }> = ({ toolId }) => {
  const result = useResult();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => () => announceResult(null), [toolId]);

  if (!result) return null;
  const options = suggestTools([{ name: result.name, type: result.blob.type }]).filter(
    (tool) => tool.id !== toolId && tool.id !== 'media-info'
  );
  if (options.length === 0) return null;
  const visible = isOpen ? options : options.slice(0, SHORT_LIST);

  return (
    <section
      aria-label={t('Sonuçla devam et')}
      className="surface sticky bottom-3 z-20 mt-6 flex flex-wrap items-center gap-x-4 gap-y-2.5 p-3 pl-4 shadow-lg"
    >
      <p className="min-w-0 flex-1 basis-48 text-sm">
        <span className="block font-semibold">{t('Bu dosyayla devam edin')}</span>
        <span className="block truncate text-muted">{result.name}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {visible.map((tool) => (
          <button
            key={tool.id}
            type="button"
            className="btn-ghost px-3 text-sm"
            onClick={() => {
              const file = new File([result.blob], result.name, { type: result.blob.type });
              announceResult(null);
              openWith(tool, [file], navigate);
            }}
          >
            <ToolIcon name={tool.icon} size={16} className="text-brand" />
            {t(tool.title)}
          </button>
        ))}
        {options.length > SHORT_LIST && !isOpen && (
          <button type="button" className="btn-ghost px-3 text-sm" onClick={() => setIsOpen(true)}>
            {t('Diğerleri')}
            <ArrowRight size={15} />
          </button>
        )}
        <button
          type="button"
          aria-label={t('Kapat')}
          onClick={() => announceResult(null)}
          className="grid size-9 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink"
        >
          <X size={17} />
        </button>
      </div>
    </section>
  );
};
