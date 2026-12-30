import { useEffect, useRef, useState } from 'react';
import { Download, Shrink } from 'lucide-react';
import { BatchList } from '../../../components/common/BatchList';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { useBatch, type BatchTask } from '../../../components/common/useBatch';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { t } from '../../../i18n';
import type { CompressLevel, CompressResult } from './types';
import { compressPdf, formatBytes } from './utils';

const ACCEPT = 'application/pdf,.pdf';
const smallName = (file: File) => t('{0}_kucuk.pdf', file.name.replace(/\.pdf$/i, ''));

const tool = getToolById('pdf-compress')!;

export default function PdfCompress() {
  const batch = useBatch(ACCEPT);
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useRemembered<CompressLevel>('pdf-compress', 'balanced');
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<(CompressResult & { url: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, file ? smallName(file) : '');
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );

  const isBusy = progress !== null || batch.isBusy;

  const task: BatchTask = async (source, onStatus) => {
    const { blob } = await compressPdf(source, level, (done, total) =>
      onStatus(t('Görseller küçültülüyor: {0} / {1}', String(done + 1), String(total)))
    );
    const percent = Math.round((1 - blob.size / source.size) * 100);
    // Küçülmeyen dosyanın aslı verilir ki arşivde eksik kalmasın
    if (percent <= 0) return { blob: source, name: source.name, note: t('Zaten küçük, olduğu gibi bırakıldı') };
    return {
      blob,
      name: smallName(source),
      note: t('{0} → {1} (%{2} küçüldü)', formatBytes(source.size), formatBytes(blob.size), percent),
    };
  };

  const run = async () => {
    if (!file) return;
    setError(null);
    setResult(null);
    setProgress(t('PDF okunuyor'));
    try {
      const output = await compressPdf(file, level, (done, total) => {
        if (isMounted.current) setProgress(t('Görseller küçültülüyor: {0} / {1}', String(done + 1), String(total)));
      });
      if (isMounted.current) setResult({ ...output, url: URL.createObjectURL(output.blob) });
    } catch (err) {
      if (isMounted.current) setError((err as Error).message);
    } finally {
      if (isMounted.current) setProgress(null);
    }
  };

  const saved = file && result ? Math.round((1 - result.blob.size / file.size) * 100) : 0;

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept={ACCEPT}
          multiple
          compact={file !== null || batch.isActive}
          disabled={isBusy}
          title={
            batch.isActive
              ? t('{0} dosya', batch.items.length)
              : file
                ? `${file.name} · ${formatBytes(file.size)}`
                : t('PDF dosyasını buraya sürükleyin')
          }
          hint={`${t('En çok taranmış belgelerde ve bol fotoğraflı dosyalarda işe yarar.')} ${t('Birden çok dosyayı birlikte seçebilirsiniz.')}`}
          buttonLabel={batch.isActive ? t('Dosya ekle') : file ? t('Başka PDF seç') : t('PDF seç')}
          onFiles={(files) => {
            const isBatch = files.length > 1 || batch.isActive;
            if (isBatch) batch.add(files);
            setFile(isBatch ? null : files[0]);
            setResult(null);
            setError(null);
          }}
        />

        {(file || batch.isActive) && (
          <fieldset disabled={batch.isBusy} className="surface flex min-w-0 flex-col gap-4 p-5">
            <Segmented
              name="compress-level"
              legend={t('Sıkıştırma')}
              value={level}
              onChange={(next) => {
                setLevel(next);
                setResult(null);
                batch.reset('all');
              }}
              options={[
                { value: 'light', label: t('Hafif') },
                { value: 'balanced', label: t('Dengeli') },
                { value: 'strong', label: t('Güçlü') },
              ]}
            />
            <p className="text-sm text-muted">
              {level === 'light'
                ? t('Baskıya uygun, fark neredeyse görünmez.')
                : level === 'balanced'
                  ? t('Ekranda okumak ve e-postayla göndermek için.')
                  : t('En küçük dosya. Fotoğraflarda kalite kaybı görünür.')}
            </p>
            {file && (
              <button
                type="button"
                onClick={run}
                disabled={isBusy}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <Shrink size={18} />
                {progress ?? t('PDF sıkıştır')}
              </button>
            )}
          </fieldset>
        )}
        {batch.isActive && (
          <BatchList batch={batch} task={task} runLabel={t('Hepsini sıkıştır')} zipName={t('tackla_kucuk_pdf.zip')} />
        )}

        {file && result && (
          <div className="surface flex flex-col items-center gap-4 p-6 text-center" role="status">
            {saved > 0 ? (
              <>
                <p className="display text-5xl tabular-nums">{t('%{0} küçüldü', String(saved))}</p>
                <p className="text-muted">
                  {formatBytes(file.size)} → <strong className="text-ink">{formatBytes(result.blob.size)}</strong>
                </p>
                <a href={result.url} download={smallName(file)} className="btn-accent">
                  <Download size={18} />
                  {t('PDF indir')}
                </a>
              </>
            ) : (
              <p>{t('Bu PDF zaten küçük, daha fazla sıkıştırılamadı.')}</p>
            )}
          </div>
        )}
        <p className="text-sm text-muted">{t('Yalnızca görseller küçültülür. Yazılar net ve seçilebilir kalır.')}</p>
      </div>
    </ToolLayout>
  );
}
