import { useState } from 'react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { readInfo, type FileInfo } from './utils';

const tool = getToolById('media-info')!;

export default function MediaInfo() {
  const [name, setName] = useState('');
  const [info, setInfo] = useState<FileInfo | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async ([file]: File[]) => {
    setError(null);
    setInfo(null);
    setIsBusy(true);
    try {
      setInfo(await readInfo(file));
      setName(file.name);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="*"
          compact={info !== null}
          disabled={isBusy}
          title={info ? name : isBusy ? t('Dosya okunuyor') : t('Herhangi bir dosyayı buraya sürükleyin')}
          hint={t('Fotoğraf, video, ses, PDF, Word, Excel, PowerPoint, kod, arşiv, yazı tipi ve daha fazlası.')}
          buttonLabel={info ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={open}
        />
        {info?.note && <p className="surface p-4 text-sm text-muted">{info.note}</p>}
        {info?.groups.map((group, index) => (
          <section key={index} className="surface p-5">
            <h2 className="mb-3 font-semibold">{group.title}</h2>
            <dl className="divide-y divide-line">
              {group.rows.map(([label, value], row) => (
                <div key={row} className="flex justify-between gap-4 py-2 text-sm">
                  <dt className="shrink-0 text-muted">{label}</dt>
                  <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </ToolLayout>
  );
}
