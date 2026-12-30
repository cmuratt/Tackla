import { useEffect, useState } from 'react';
import { Download, FileOutput } from 'lucide-react';
import { BatchList } from '../../../components/common/BatchList';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { useBatch, type BatchTask } from '../../../components/common/useBatch';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { isEnglish, t } from '../../../i18n';
import { readPdf } from './extract';
import type { DecimalMark, OfficeFormat, PageText } from './types';

const ACCEPT = 'application/pdf,.pdf';

const tool = getToolById('pdf-to-office')!;

export default function PdfToOffice() {
  const batch = useBatch(ACCEPT);
  const [file, setFile] = useState<{ name: string; pages: PageText[] } | null>(null);
  const [format, setFormat] = useRemembered<OfficeFormat>('pdf-office', 'word');
  const [mark, setMark] = useState<DecimalMark>(() => (isEnglish() ? 'dot' : 'comma'));
  const [isSplit, setIsSplit] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultName = (name: string) => `${name.replace(/\.[^.]+$/, '')}.${format === 'word' ? 'docx' : 'xlsx'}`;
  useAnnouncedResult(resultUrl, file ? resultName(file.name) : '');

  useEffect(
    () => () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    },
    [resultUrl]
  );

  const open = async (files: File[]) => {
    setError(null);
    setResultUrl(null);
    if (files.length > 1 || batch.isActive) {
      setFile(null);
      batch.add(files);
      return;
    }
    const [next] = files;
    setStatus(t('Dosya okunuyor'));
    try {
      const pages = await readPdf(next, (percent) => setStatus(t('%{0}', percent)));
      const guess = (await import('./excel')).guessMark(pages);
      if (guess) setMark(guess);
      setFile({ name: next.name, pages });
    } catch (err) {
      setFile(null);
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  };

  const build = async (pages: PageText[], decimal: DecimalMark) =>
    format === 'word'
      ? (await import('./word')).buildWord(pages)
      : (await import('./excel')).buildExcel(pages, decimal, isSplit);

  const task: BatchTask = async (source, onStatus) => {
    const pages = await readPdf(source, (percent) => onStatus(t('%{0}', percent)));
    const guess = format === 'excel' ? (await import('./excel')).guessMark(pages) : undefined;
    return {
      blob: await build(pages, guess ?? mark),
      name: resultName(source.name),
      note: t('{0} sayfa', pages.length),
    };
  };

  const run = async () => {
    if (!file) return;
    setError(null);
    setStatus(t('Hazırlanıyor'));
    try {
      setResultUrl(URL.createObjectURL(await build(file.pages, mark)));
    } catch (err) {
      setError(t('Dosya oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setStatus(null);
    }
  };

  const isBusy = status !== null || batch.isBusy;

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
                ? file.name
                : (status ?? t('PDF dosyasını buraya sürükleyin'))
          }
          hint={`${t("Yazısı seçilebilen PDF'lerde çalışır, taranmış sayfalarda çalışmaz.")} ${t('Birden çok dosyayı birlikte seçebilirsiniz.')}`}
          buttonLabel={batch.isActive ? t('Dosya ekle') : file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={open}
        />
        {(file || batch.isActive) && (
          <fieldset disabled={batch.isBusy} className="surface flex min-w-0 flex-col gap-4 p-5">
            <Segmented
              name="office-format"
              legend={t('Çevrilecek biçim')}
              value={format}
              onChange={(value) => {
                setFormat(value);
                setResultUrl(null);
                batch.reset('all');
              }}
              options={[
                { value: 'word', label: 'Word' },
                { value: 'excel', label: 'Excel' },
              ]}
            />
            {format === 'excel' && (
              <>
                {file ? (
                  <Segmented
                    name="office-decimal"
                    legend={t("PDF'teki sayı yazımı")}
                    value={mark}
                    onChange={(value) => {
                      setMark(value);
                      setResultUrl(null);
                    }}
                    options={[
                      { value: 'comma', label: '1.234,56' },
                      { value: 'dot', label: '1,234.56' },
                    ]}
                  />
                ) : (
                  <p className="text-sm text-muted">{t('Sayı yazımı her dosyada kendiliğinden bulunur.')}</p>
                )}
                {(!file || file.pages.length > 1) && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={isSplit}
                      onChange={(e) => {
                        setIsSplit(e.target.checked);
                        setResultUrl(null);
                        batch.reset('all');
                      }}
                      className="size-4 accent-ink"
                    />
                    {t('Her PDF sayfasını ayrı Excel sayfasına koy')}
                  </label>
                )}
              </>
            )}
            {!file ? null : resultUrl ? (
              <a href={resultUrl} download={resultName(file.name)} className="btn-accent justify-center py-3">
                <Download size={18} />
                {format === 'word' ? t('Word dosyasını indir') : t('Excel dosyasını indir')}
              </a>
            ) : (
              <button
                type="button"
                onClick={run}
                disabled={isBusy}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <FileOutput size={18} />
                {status ?? (format === 'word' ? t("Word'e çevir") : t("Excel'e çevir"))}
              </button>
            )}
          </fieldset>
        )}
        {batch.isActive && (
          <BatchList
            batch={batch}
            task={task}
            runLabel={format === 'word' ? t("Hepsini Word'e çevir") : t("Hepsini Excel'e çevir")}
            zipName={format === 'word' ? t('tackla_word.zip') : t('tackla_excel.zip')}
          />
        )}
        <p className="text-sm text-muted">
          {t(
            'Yazılar ve tablolar düzenlenebilir olur, grafikler ve resimler Word’e görsel olarak eklenir. Karmaşık sayfalarda düzen biraz kayabilir.'
          )}
        </p>
      </div>
    </ToolLayout>
  );
}
