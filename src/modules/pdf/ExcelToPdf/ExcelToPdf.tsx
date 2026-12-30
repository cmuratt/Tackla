import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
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
import { FontOption } from '../../../office/FontOption';
import { pageCount, useOfficeEngine } from '../../../office/useOfficeEngine';
import { applyLayout } from './layout';
import type { PdfOptions, Sheet } from './types';
import { buildPdf, createSample, csvToWorkbook, readWorkbook } from './utils';

const ACCEPT = '.xlsx,.xls,.xlsm,.ods,.csv';
const pdfName = (name: string) => `${name.replace(/\.[^.]+$/, '')}.pdf`;

const tool = getToolById('excel-to-pdf')!;

export default function ExcelToPdf() {
  const engine = useOfficeEngine();
  const batch = useBatch(ACCEPT);
  const [file, setFile] = useState<{ source: File; name: string; sheets: Sheet[] } | null>(null);
  const [skipped, setSkipped] = useState<number[]>([]);
  const [options, setOptions] = useRemembered<PdfOptions>('excel-pdf', {
    orientation: 'auto',
    fitWidth: true,
    headerRow: false,
    gridLines: false,
  });
  const [status, setStatus] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [isSimple, setIsSimple] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(resultUrl, file ? pdfName(file.name) : '');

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
      const sheets = await readWorkbook(next);
      if (sheets.length === 0) throw new Error(t('Bu dosyada dolu sayfa yok.'));
      setFile({ source: next, name: next.name, sheets });
      setSkipped(sheets.flatMap((sheet, index) => (sheet.isHidden ? [index] : [])));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  };

  const change = (patch: Partial<PdfOptions>) => {
    setOptions({ ...options, ...patch });
    setResultUrl(null);
    batch.reset('all');
  };

  const chosen = file?.sheets.filter((_, index) => !skipped.includes(index)) ?? [];

  const convert = async (source: File, sheets: Sheet[], onStatus: (text: string) => void): Promise<Blob | null> => {
    let workbook: Blob | null = source;
    if (/\.csv$/i.test(source.name)) workbook = await csvToWorkbook(source);
    else if (!/\.xls[xm]$/i.test(source.name)) workbook = await engine.convert(source, onStatus, { format: 'xlsx' });
    if (!workbook) return null;
    const names = sheets.map((sheet) => sheet.name);
    // Yazı tipleri asıl belgeden aranır, düzeni ayarlanmış kopyada da aynı adlar durur
    return engine.convert(await applyLayout(workbook, names, options), onStatus);
  };

  const task: BatchTask = async (source, onStatus) => {
    const all = await readWorkbook(source);
    const visible = all.filter((sheet) => !sheet.isHidden);
    const sheets = visible.length > 0 ? visible : all;
    if (sheets.length === 0) throw new Error(t('Bu dosyada dolu sayfa yok.'));
    const converted = await convert(source, sheets, onStatus);
    const blob = converted ?? (await buildPdf(sheets, options, (percent) => onStatus(t('%{0}', percent))));
    return {
      blob,
      name: pdfName(source.name),
      note: t('{0} sayfa', await pageCount(blob)),
      isPoor: converted === null,
    };
  };

  const run = async () => {
    if (!file) return;
    setError(null);
    setStatus(t('Hazırlanıyor'));
    try {
      const converted = await convert(file.source, chosen, setStatus);
      setIsSimple(converted === null);
      const blob = converted ?? (await buildPdf(chosen, options, (percent) => setStatus(t('%{0}', percent))));
      setResultUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setStatus(null);
    }
  };

  const isBusy = status !== null || batch.isBusy;
  const hasPoorResult = (resultUrl !== null && isSimple) || batch.items.some((item) => item.output?.isPoor);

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
                : t('Excel dosyasını buraya sürükleyin')
          }
          hint={`${t('XLSX, XLS, ODS ve CSV desteklenir.')} ${t('Birden çok dosyayı birlikte seçebilirsiniz.')}`}
          buttonLabel={batch.isActive ? t('Dosya ekle') : file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={open}
        >
          {!file && !batch.isActive && (
            <button type="button" className="btn-ghost text-sm" onClick={() => open([createSample()])}>
              {t('Örnek tablo ile dene')}
            </button>
          )}
        </FileDrop>

        {(file || batch.isActive) && (
          <fieldset disabled={batch.isBusy} className="surface flex min-w-0 flex-col gap-4 p-5">
            {batch.isActive && (
              <p className="text-sm text-muted">{t('Birden çok dosyada bütün görünür sayfalar çevrilir.')}</p>
            )}
            {file && file.sheets.length > 1 && (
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
                      <span className="ml-auto shrink-0 text-muted">
                        {sheet.rows.length > 0 ? t('{0} satır', sheet.rows.length) : t('Yalnızca grafik veya boş')}
                      </span>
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
                checked={options.fitWidth}
                onChange={(e) => change({ fitWidth: e.target.checked })}
                className="size-4 accent-ink"
              />
              {t('Bütün sütunları sayfa genişliğine sığdır')}
            </label>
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
            {engine.canAskFonts && (
              <FontOption
                checked={engine.hasFonts}
                disabled={isBusy}
                onChange={async (isOn) => {
                  await engine.toggleFonts(isOn);
                  setResultUrl(null);
                  batch.reset('all');
                }}
              />
            )}
            {hasPoorResult && (
              <Notice tone="bad">
                {t(
                  'Asıl dönüştürücü çalışmadı, sade sürümü kullanıldı: tablolar ve oklar kayabilir. Sayfayı yenileyip (F5) yeniden deneyin.'
                )}{' '}
                {t('Neden: {0}', engine.failure)}
              </Notice>
            )}
            {!file ? null : resultUrl ? (
              <a href={resultUrl} download={pdfName(file.name)} className="btn-accent justify-center py-3">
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
          </fieldset>
        )}
        {batch.isActive && (
          <BatchList batch={batch} task={task} runLabel={t("Hepsini PDF'e çevir")} zipName={t('tackla_pdf.zip')} />
        )}
        <p className="text-sm text-muted">
          {t('Renkler, biçimler, grafikler ve resimler korunur. İlk kullanımda yaklaşık 60 MB dönüştürücü iner.')}
        </p>
      </div>
    </ToolLayout>
  );
}
