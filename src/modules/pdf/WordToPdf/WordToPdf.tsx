import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { convertDocx } from './utils';

const tool = getToolById('word-to-pdf')!;

export default function WordToPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; pages: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      const { blob, pages } = await convertDocx(next, (percent) => setStatus(t('%{0}', percent)));
      setResult({ url: URL.createObjectURL(blob), pages });
    } catch (err) {
      setFile(null);
      setError(t('PDF oluşturulamadı: {0}', (err as Error).message));
    } finally {
      setStatus(null);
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
          accept=".docx"
          compact={file !== null}
          disabled={status !== null}
          title={file ? file.name : t('Word dosyasını buraya sürükleyin')}
          hint={t('Yalnızca .docx desteklenir.')}
          buttonLabel={file ? t('Başka dosya seç') : t('Dosya seç')}
          onFiles={run}
        />
        {file && (
          <div className="surface flex flex-col items-center gap-4 p-6 text-center" role="status">
            <FileText size={32} className="text-enamel" />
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
          </div>
        )}
        <p className="text-sm text-muted">
          {t('Ödev, dilekçe ve CV gibi belgeler içindir. Yazı tipleri benzerleriyle değişir, sayfa sonları biraz kayabilir. Grafikler ve şekiller aktarılmaz.')}
        </p>
      </div>
    </ToolLayout>
  );
}
