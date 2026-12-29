import { useState } from 'react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { readInfo, type InfoGroup } from './utils';

const tool = getToolById('media-info')!;

export default function MediaInfo() {
  const [name, setName] = useState('');
  const [groups, setGroups] = useState<InfoGroup[] | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async ([file]: File[]) => {
    setError(null);
    setGroups(null);
    setIsBusy(true);
    try {
      setGroups(await readInfo(file));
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
          accept="video/*,audio/*,.mkv,.mov"
          compact={groups !== null}
          disabled={isBusy}
          title={groups ? name : isBusy ? t('Dosya okunuyor') : t('Video veya ses dosyasını buraya sürükleyin')}
          hint={t('MP4, MOV, MKV, WebM, MP3, WAV, OGG ve FLAC açılır.')}
          buttonLabel={groups ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={open}
        />
        {groups?.map((group, index) => (
          <section key={index} className="surface p-5">
            <h2 className="mb-3 font-semibold">{group.title}</h2>
            <dl className="divide-y divide-line">
              {group.rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2 text-sm">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </ToolLayout>
  );
}
