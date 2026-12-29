import { useEffect, useState } from 'react';
import { Download, FileOutput } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { useAnnouncedResult } from '../../../config/result';
import { isEnglish, t } from '../../../i18n';
import { readPdf } from './extract';
import type { DecimalMark, OfficeFormat, PageText } from './types';

const tool = getToolById('pdf-to-office')!;

export default function PdfToOffice() {
  const [file, setFile] = useState<{ name: string; pages: PageText[] } | null>(null);
  const [format, setFormat] = useState<OfficeFormat>('word');
  const [mark, setMark] = useState<DecimalMark>(() => (isEnglish() ? 'dot' : 'comma'));
  const [isSplit, setIsSplit] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(resultUrl, `${file?.name.replace(/\.[^.]+$/, '')}.${format === 'word' ? 'docx' : 'xlsx'}`);

  useEffect(
    () => () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    },
    [resultUrl]
  );

  const open = async ([next]: File[]) => {
    setError(null);
    setResultUrl(null);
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

  const run = async () => {
    if (!file) return;
    setError(null);
    setStatus(t('Hazırlanıyor'));
    try {
      const blob =
        format === 'word'
          ? await (await import('./word')).buildWord(file.pages)
          : (await import('./excel')).buildExcel(file.pages, mark, isSplit);
      setResultUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(t('Dosya oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setStatus(null);
    }
  };

  const isBusy = status !== null;

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="application/pdf,.pdf"
          compact={file !== null}
          disabled={isBusy}
          title={file ? file.name : (status ?? t('PDF dosyasını buraya sürükleyin'))}
          hint={t('Yazısı seçilebilen PDF\'lerde çalışır, taranmış sayfalarda çalışmaz.')}
          buttonLabel={file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={open}
        />
        {file && (
          <div className="surface flex flex-col gap-4 p-5">
            <Segmented
              name="office-format"
              legend={t('Çevrilecek biçim')}
              value={format}
              onChange={(value) => {
                setFormat(value);
                setResultUrl(null);
              }}
              options={[
                { value: 'word', label: 'Word' },
                { value: 'excel', label: 'Excel' },
              ]}
            />
            {format === 'excel' && (
              <>
                <Segmented
                  name="office-decimal"
                  legend={t('PDF\'teki sayı yazımı')}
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
                {file.pages.length > 1 && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={isSplit}
                      onChange={(e) => {
                        setIsSplit(e.target.checked);
                        setResultUrl(null);
                      }}
                      className="size-4 accent-ink"
                    />
                    {t('Her PDF sayfasını ayrı Excel sayfasına koy')}
                  </label>
                )}
              </>
            )}
            {resultUrl ? (
              <a
                href={resultUrl}
                download={`${file.name.replace(/\.[^.]+$/, '')}.${format === 'word' ? 'docx' : 'xlsx'}`}
                className="btn-accent justify-center py-3"
              >
                <Download size={18} />
                {format === 'word' ? t('Word dosyasını indir') : t('Excel dosyasını indir')}
              </a>
            ) : (
              <button type="button" onClick={run} disabled={isBusy} className="btn-accent justify-center py-3 disabled:opacity-50">
                <FileOutput size={18} />
                {status ?? (format === 'word' ? t("Word'e çevir") : t("Excel'e çevir"))}
              </button>
            )}
          </div>
        )}
        <p className="text-sm text-muted">
          {t('Yazılar ve tablolar düzenlenebilir olur, grafikler ve resimler Word’e görsel olarak eklenir. Karmaşık sayfalarda düzen biraz kayabilir.')}
        </p>
      </div>
    </ToolLayout>
  );
}
