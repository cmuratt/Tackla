import { useEffect, useState, type FC } from 'react';
import { Download, type LucideIcon } from 'lucide-react';
import { FileDrop } from '../components/common/FileDrop';
import { Notice } from '../components/common/Notice';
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
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAnnouncedResult(result?.url, `${file?.name.replace(/\.[^.]+$/, '')}.pdf`);

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );

  const run = async ([next]: File[]) => {
    setFile(next);
    setError(null);
    setResult(null);
    setStatus(t('Hazırlanıyor'));
    try {
      const pdf = await engine.convert(next, setStatus);
      if (pdf) {
        setResult({ url: URL.createObjectURL(pdf), pages: await pageCount(pdf), isSimple: false });
        return;
      }
      if (!next.name.toLowerCase().endsWith(fallbackExtension)) {
        throw new Error(t('Bu tarayıcı yalnızca {0} dosyalarını çevirebiliyor. Bilgisayarda Chrome veya Edge deneyin.', fallbackExtension));
      }
      const { blob, pages } = await fallback(next, (percent) => setStatus(t('%{0}', percent)));
      setResult({ url: URL.createObjectURL(blob), pages, isSimple: true });
    } catch (err) {
      setFile(null);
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
          accept={accept}
          compact={file !== null}
          disabled={isBusy}
          title={file ? file.name : dropTitle}
          hint={hint}
          buttonLabel={file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={run}
        />
        {file && (
          <div className="surface flex flex-col items-center gap-4 p-6 text-center" role="status">
            <Icon size={32} className="text-enamel" />
            <p className="font-semibold">{result ? t('PDF hazır: {0} sayfa', result.pages) : status}</p>
            {result && (
              <div className="flex flex-wrap justify-center gap-3">
                <a href={result.url} download={`${file.name.replace(/\.[^.]+$/, '')}.pdf`} className="btn-accent">
                  <Download size={18} />
                  {t('PDF indir')}
                </a>
                <a href={result.url} target="_blank" rel="noreferrer" className="btn-ghost">
                  {t('Önizle')}
                </a>
              </div>
            )}
            {result?.isSimple && (
              <Notice tone="bad">
                {t('Asıl dönüştürücü çalışmadı, sade sürümü kullanıldı: tablolar ve oklar kayabilir. Sayfayı yenileyip (F5) yeniden deneyin.')}{' '}
                {t('Neden: {0}', engine.failure)}
              </Notice>
            )}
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
              }}
            />
          </div>
        )}
        <p className="text-sm text-muted">
          {t('Tablolar, şemalar, grafikler ve düzen korunur, yazılar seçilebilir kalır. İlk kullanımda yaklaşık 60 MB dönüştürücü iner.')}
        </p>
      </div>
    </ToolLayout>
  );
};
