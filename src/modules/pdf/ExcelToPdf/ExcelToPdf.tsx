import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import type { PdfOptions, Sheet } from './types';
import { buildPdf, createSample, readWorkbook } from './utils';

const tool = getToolById('excel-to-pdf')!;

export default function ExcelToPdf() {
  const [file, setFile] = useState<{ name: string; sheets: Sheet[] } | null>(null);
  const [skipped, setSkipped] = useState<number[]>([]);
  const [options, setOptions] = useState<PdfOptions>({ orientation: 'auto', headerRow: true, gridLines: true });
  const [status, setStatus] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
  }, [resultUrl]);

  const open = async ([next]: File[]) => {
    setError(null);
    setResultUrl(null);
    setStatus(t('Dosya okunuyor'));
    try {
      const sheets = await readWorkbook(next);
      if (sheets.length === 0) throw new Error(t('Bu dosyada dolu sayfa yok.'));
      setFile({ name: next.name, sheets });
      setSkipped([]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  };

  const change = (patch: Partial<PdfOptions>) => {
    setOptions({ ...options, ...patch });
    setResultUrl(null);
  };

  const chosen = file?.sheets.filter((_, index) => !skipped.includes(index)) ?? [];

  const run = async () => {
    setError(null);
    setStatus(t('Hazırlanıyor'));
    try {
      const blob = await buildPdf(chosen, options, (percent) => setStatus(t('%{0}', percent)));
      setResultUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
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
          accept=".xlsx,.xls,.xlsm,.ods,.csv"
          compact={file !== null}
          disabled={isBusy}
          title={file ? file.name : t('Excel dosyasını buraya sürükleyin')}
          hint={t('XLSX, XLS, ODS ve CSV desteklenir.')}
          buttonLabel={file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={open}
        >
          {!file && (
            <button type="button" className="btn-ghost text-sm" onClick={() => open([createSample()])}>
              {t('Örnek tablo ile dene')}
            </button>
          )}
        </FileDrop>

        {file && (
          <div className="surface flex flex-col gap-4 p-5">
            {file.sheets.length > 1 && (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">{t('Sayfalar')}</legend>
                <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                  {file.sheets.map((sheet, index) => (
                    <label key={index} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={!skipped.includes(index)}
                        onChange={(e) => {
                          setSkipped(e.target.checked ? skipped.filter((item) => item !== index) : [...skipped, index]);
                          setResultUrl(null);
                        }}
                        className="size-4 accent-ink"
                      />
                      <span className="min-w-0 truncate">{sheet.name}</span>
                      <span className="ml-auto shrink-0 text-muted">{t('{0} satır', sheet.rows.length)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <Segmented
              name="excel-orientation"
              legend={t('Sayfa yönü')}
              value={options.orientation}
              onChange={(orientation) => change({ orientation })}
              options={[
                { value: 'auto', label: t('Otomatik') },
                { value: 'portrait', label: t('Dikey sayfa') },
                { value: 'landscape', label: t('Yatay sayfa') },
              ]}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={options.headerRow}
                onChange={(e) => change({ headerRow: e.target.checked })}
                className="size-4 accent-ink"
              />
              {t('İlk satır başlık, her sayfada tekrarla')}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={options.gridLines}
                onChange={(e) => change({ gridLines: e.target.checked })}
                className="size-4 accent-ink"
              />
              {t('Hücre çizgilerini göster')}
            </label>
            {resultUrl ? (
              <a
                href={resultUrl}
                download={`${file.name.replace(/\.[^.]+$/, '')}.pdf`}
                className="btn-accent justify-center py-3"
              >
                <Download size={18} />
                {t('PDF indir')}
              </a>
            ) : (
              <button
                type="button"
                onClick={run}
                disabled={isBusy || chosen.length === 0}
                className="btn-accent justify-center py-3 disabled:opacity-50"
              >
                <FileSpreadsheet size={18} />
                {status ?? t("PDF'e çevir")}
              </button>
            )}
          </div>
        )}
        <p className="text-sm text-muted">
          {t('Tablo ve yazılar aktarılır. Hücre renkleri, grafikler ve resimler aktarılmaz.')}
        </p>
      </div>
    </ToolLayout>
  );
}
