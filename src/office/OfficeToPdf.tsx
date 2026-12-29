import { useEffect, useState, type FC } from 'react';
import { Download, type LucideIcon } from 'lucide-react';
import { BatchList } from '../components/common/BatchList';
import { FileDrop } from '../components/common/FileDrop';
import { Notice } from '../components/common/Notice';
import { useBatch, type BatchTask } from '../components/common/useBatch';
import { ToolLayout } from '../components/layout/ToolLayout';
import { useAnnouncedResult } from '../config/result';
import { t } from '../i18n';
import type { Tool } from '../types/tool';
import { FontOption } from './FontOption';
import { pageCount, useOfficeEngine } from './useOfficeEngine';

interface OfficeToPdfProps {
  tool: Tool;
  icon: LucideIcon;
  accept: string;
  dropTitle: string;
  hint: string;
  /** Motorun çalışmadığı cihazlar için yalnızca yeni biçimi (.docx, .pptx) açan sade dönüştürücü */
  fallback: (file: File, onProgress: (percent: number) => void) => Promise<{ blob: Blob; pages: number }>;
  fallbackExtension: string;
}

interface Result {
  url: string;
  pages: number;
  isSimple: boolean;
}

const pdfName = (file: File) => `${file.name.replace(/\.[^.]+$/, '')}.pdf`;

/** Word'den ve PowerPoint'ten PDF araçlarının ortak sayfası */
export const OfficeToPdf: FC<OfficeToPdfProps> = ({
  tool,
  icon: Icon,
  accept,
  dropTitle,
  hint,
  fallback,
  fallbackExtension,
}) => {
  const engine = useOfficeEngine();
  const batch = useBatch(accept);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, file ? pdfName(file) : '');

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );

  const convert = async (source: File, onStatus: (text: string) => void) => {
    const pdf = await engine.convert(source, onStatus);
    if (pdf) return { blob: pdf, pages: await pageCount(pdf), isSimple: false };
    if (!source.name.toLowerCase().endsWith(fallbackExtension)) {
      throw new Error(
        t(
          'Bu tarayıcı yalnızca {0} dosyalarını çevirebiliyor. Bilgisayarda Chrome veya Edge deneyin.',
          fallbackExtension
        )
      );
    }
    return { ...(await fallback(source, (percent) => onStatus(t('%{0}', percent)))), isSimple: true };
  };

  const task: BatchTask = async (source, onStatus) => {
    const { blob, pages, isSimple } = await convert(source, onStatus);
    return { blob, name: pdfName(source), note: t('{0} sayfa', pages), isPoor: isSimple };
  };

  const run = async ([next]: File[]) => {
    setFile(next);
    setError(null);
    setResult(null);
    setStatus(t('Hazırlanıyor'));
    try {
      const { blob, pages, isSimple } = await convert(next, setStatus);
      setResult({ url: URL.createObjectURL(blob), pages, isSimple });
    } catch (err) {
      setFile(null);
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setStatus(null);
    }
  };

  const open = (files: File[]) => {
    if (files.length === 1 && !batch.isActive) {
      run(files);
      return;
    }
    setFile(null);
    setResult(null);
    setError(null);
    batch.add(files);
    batch.run(task);
  };

  const isBusy = status !== null || batch.isBusy;
  const isSimple = result?.isSimple || batch.items.some((item) => item.output?.isPoor);
  const simpleNotice = isSimple && (
    <Notice tone="bad">
      {t(
        'Asıl dönüştürücü çalışmadı, sade sürümü kullanıldı: tablolar ve oklar kayabilir. Sayfayı yenileyip (F5) yeniden deneyin.'
      )}{' '}
      {t('Neden: {0}', engine.failure)}
    </Notice>
  );

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept={accept}
          multiple
          compact={file !== null || batch.isActive}
          disabled={isBusy}
          title={batch.isActive ? t('{0} dosya', batch.items.length) : file ? file.name : dropTitle}
          hint={`${hint} ${t('Birden çok dosyayı birlikte seçebilirsiniz.')}`}
          buttonLabel={batch.isActive ? t('Dosya ekle') : file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={open}
        />
        {batch.isActive && (
          <>
            {simpleNotice}
            <BatchList batch={batch} task={task} runLabel={t("Hepsini PDF'e çevir")} zipName={t('tackla_pdf.zip')} />
          </>
        )}
        {file && (
          <div className="surface flex flex-col items-center gap-4 p-6 text-center" role="status">
            <Icon size={32} className="text-enamel" />
            <p className="font-semibold">{result ? t('PDF hazır: {0} sayfa', result.pages) : status}</p>
            {result && (
              <div className="flex flex-wrap justify-center gap-3">
                <a href={result.url} download={pdfName(file)} className="btn-accent">
                  <Download size={18} />
                  {t('PDF indir')}
                </a>
                <a href={result.url} target="_blank" rel="noreferrer" className="btn-ghost">
                  {t('Önizle')}
                </a>
              </div>
            )}
            {simpleNotice}
          </div>
        )}
        {engine.canAskFonts && (
          <div className="surface p-4">
            <FontOption
              checked={engine.hasFonts}
              disabled={isBusy}
              onChange={async (isOn) => {
                await engine.toggleFonts(isOn);
                if (file && isOn) run([file]);
                if (batch.isActive) batch.reset('all');
              }}
            />
          </div>
        )}
        <p className="text-sm text-muted">
          {t(
            'Tablolar, şemalar, grafikler ve düzen korunur, yazılar seçilebilir kalır. İlk kullanımda yaklaşık 60 MB dönüştürücü iner.'
          )}
        </p>
      </div>
    </ToolLayout>
  );
};
