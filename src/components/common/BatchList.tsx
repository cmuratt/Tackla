import { useState, type FC } from 'react';
import { AlertCircle, CheckCircle2, Clock, Download, FolderDown, LoaderCircle, Play, RotateCcw, X } from 'lucide-react';
import { t } from '../../i18n';
import type { Batch, BatchItem, BatchTask } from './useBatch';

interface BatchListProps {
  batch: Batch;
  task: BatchTask;
  /** Bekleyen dosyaları başlatan düğme */
  runLabel: string;
  zipName: string;
  /** Eksik ayar varken (parola gibi) başlatılamaz */
  isReady?: boolean;
}

const ICONS = {
  waiting: <Clock size={18} className="text-faint" />,
  running: <LoaderCircle size={18} className="animate-spin text-ink" />,
  done: <CheckCircle2 size={18} className="text-good" />,
  failed: <AlertCircle size={18} className="text-bad" />,
  rejected: <AlertCircle size={18} className="text-bad" />,
};

/** a.docx ile a.doc aynı adı üretir; arşivde biri ötekinin üstüne yazmasın */
function uniqueName(name: string, used: Set<string>): string {
  const [, base, extension] = /^(.*?)(\.[^.]*)?$/s.exec(name) ?? ['', name, ''];
  let result = name;
  for (let count = 2; used.has(result.toLowerCase()); count++) result = `${base} (${count})${extension ?? ''}`;
  used.add(result.toLowerCase());
  return result;
}

async function saveZip(items: BatchItem[], zipName: string) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const used = new Set<string>();
  for (const { output } of items) if (output) zip.file(uniqueName(output.name, used), output.blob);
  // İçindekiler zaten sıkıştırılmış dosyalardır
  const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob', compression: 'STORE' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = zipName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Birden çok dosya seçilince araçların gösterdiği liste: durum, tek tek ve toplu indirme */
export const BatchList: FC<BatchListProps> = ({ batch, task, runLabel, zipName, isReady = true }) => {
  const [isZipping, setIsZipping] = useState(false);
  const { items, isBusy, isStopping } = batch;
  const count = (state: BatchItem['state']) => items.filter((item) => item.state === state).length;
  const [done, waiting, failed, rejected] = [count('done'), count('waiting'), count('failed'), count('rejected')];

  return (
    <section aria-label={t('Dosya listesi')} className="surface flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="font-semibold tabular-nums" role="status">
          {t('{0} / {1} dosya hazır', done, items.length)}
          {failed + rejected > 0 && <span className="text-bad"> · {t('{0} hatalı', failed + rejected)}</span>}
        </p>
        {isBusy ? (
          <button
            type="button"
            onClick={batch.stop}
            disabled={isStopping}
            className="btn-ghost text-sm disabled:opacity-50"
          >
            {isStopping ? t('Durduruluyor') : t('Durdur')}
          </button>
        ) : (
          <button type="button" onClick={batch.clear} className="btn-ghost text-sm">
            {t('Listeyi temizle')}
          </button>
        )}
      </div>

      <ul className="flex max-h-[28rem] flex-col divide-y divide-line overflow-y-auto">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-2.5">
            <span className="shrink-0">{ICONS[item.state]}</span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-medium" title={item.file.name}>
                {item.file.name}
              </p>
              <p
                className={`break-words tabular-nums ${
                  item.state === 'failed' || item.state === 'rejected' ? 'text-bad' : 'text-muted'
                }`}
              >
                {item.state === 'waiting' ? t('Bekliyor') : item.note || t('Hazır')}
              </p>
            </div>
            {item.output && (
              <a
                href={item.output.url}
                download={item.output.name}
                aria-label={t('{0} dosyasını indir', item.output.name)}
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink"
              >
                <Download size={18} />
              </a>
            )}
            {item.state !== 'running' && (
              <button
                type="button"
                aria-label={t('{0} dosyasını listeden çıkar', item.file.name)}
                onClick={() => batch.remove(item.id)}
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-ink"
              >
                <X size={18} />
              </button>
            )}
          </li>
        ))}
      </ul>

      {!isBusy && waiting > 0 && (
        <button
          type="button"
          disabled={!isReady}
          onClick={() => batch.run(task)}
          className="btn-accent justify-center py-3 disabled:opacity-50"
        >
          <Play size={18} />
          {runLabel}
        </button>
      )}
      {!isBusy && waiting === 0 && done > 0 && (
        <button
          type="button"
          disabled={isZipping}
          onClick={async () => {
            setIsZipping(true);
            await saveZip(items, zipName).finally(() => setIsZipping(false));
          }}
          className="btn-accent justify-center py-3 disabled:opacity-50"
        >
          <FolderDown size={18} />
          {t('Hepsini indir (ZIP)')}
        </button>
      )}
      {!isBusy && waiting === 0 && failed > 0 && (
        <button
          type="button"
          disabled={!isReady}
          onClick={() => {
            batch.reset('failed');
            batch.run(task);
          }}
          className="btn-ghost justify-center disabled:opacity-50"
        >
          <RotateCcw size={17} />
          {t('Hatalıları yeniden dene')}
        </button>
      )}
    </section>
  );
};
