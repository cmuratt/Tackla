import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ScanSearch } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useAnnouncedResult } from '../../../config/result';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { isEnglish, t } from '../../../i18n';
import type { OcrLanguage, OcrResult, OcrStage } from './types';
import { isCancelled, makeSearchable } from './utils';

const tool = getToolById('pdf-ocr')!;

export default function PdfOcr() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useRemembered<OcrLanguage>('ocr-lang', isEnglish() ? 'eng' : 'tur');
  const [stage, setStage] = useState<OcrStage | null>(null);
  const [result, setResult] = useState<(OcrResult & { url: string }) | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  const name = t('{0}_aranabilir.pdf', file?.name.replace(/\.pdf$/i, '') ?? '');
  useAnnouncedResult(result && result.read > 0 ? result.url : null, name);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);
  useEffect(() => () => controller.current?.abort(), []);

  const run = async () => {
    if (!file) return;
    const active = new AbortController();
    controller.current = active;
    setError(null);
    setResult(null);
    setIsCopied(false);
    try {
      const next = await makeSearchable(file, language, setStage, active.signal);
      setResult({ ...next, url: URL.createObjectURL(next.blob) });
    } catch (err) {
      if (!isCancelled(err)) setError((err as Error).message);
    } finally {
      setStage(null);
    }
  };

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setIsCopied(true);
    } catch {
      setError(t('Metin kopyalanamadı. Metni seçip Ctrl+C ile kopyalayın.'));
    }
  };

  const percent =
    stage?.kind === 'reading' ? Math.round(((stage.page - 1 + stage.percent / 100) / stage.total) * 100) : 0;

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
          disabled={stage !== null}
          title={file ? file.name : t('Taranmış PDF dosyasını buraya sürükleyin')}
          hint={t('Belgeniz cihazınızdan çıkmaz.')}
          buttonLabel={file ? t('Başka PDF seç') : t('PDF seç')}
          onFiles={([next]) => {
            setFile(next);
            setResult(null);
            setError(null);
          }}
        />

        {file && (
          <div className="surface flex flex-col gap-4 p-5">
            <Segmented
              name="pdf-ocr-language"
              legend={t('Belgenin dili')}
              value={language}
              onChange={(next) => {
                setLanguage(next);
                setResult(null);
              }}
              options={[
                { value: 'tur', label: t('Türkçe') },
                { value: 'eng', label: t('İngilizce') },
                { value: 'tur+eng', label: t('İkisi de') },
              ]}
            />
            {stage ? (
              <div role="status" className="flex flex-col gap-2 text-sm">
                <span className="flex justify-between gap-3">
                  {stage.kind === 'loading'
                    ? t('Hazırlanıyor...')
                    : t('Okunuyor: sayfa {0} / {1}', stage.page, stage.total)}
                  <span className="tabular-nums">%{percent}</span>
                </span>
                <progress value={percent} max={100} className="w-full accent-brand" />
                <button type="button" onClick={() => controller.current?.abort()} className="btn-ghost self-start text-sm">
                  {t('İptal')}
                </button>
              </div>
            ) : (
              <button type="button" onClick={run} className="btn-accent justify-center py-3">
                <ScanSearch size={18} />
                {t('Aranabilir yap')}
              </button>
            )}
          </div>
        )}

        {result && result.read > 0 && (
          <div className="surface flex flex-col gap-4 p-5" role="status">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="display text-xl">{t('PDF artık aranabilir')}</p>
                <p className="text-sm text-muted">
                  {t('{0} sayfa okundu.', result.read)}
                  {result.skipped > 0 && ` ${t('{0} sayfada zaten yazı vardı.', result.skipped)}`}
                </p>
              </div>
              <a href={result.url} download={name} className="btn-accent">
                <Download size={18} />
                {t('PDF indir')}
              </a>
            </div>
            <textarea
              readOnly
              aria-label={t('Okunan metin')}
              value={result.text}
              rows={10}
              className="input-base w-full resize-y text-sm"
            />
            <button type="button" onClick={copy} className="btn-ghost self-start text-sm">
              {isCopied ? <Check size={16} /> : <Copy size={16} />}
              {isCopied ? t('Kopyalandı') : t('Metni kopyala')}
            </button>
          </div>
        )}
        {result && result.read === 0 && (
          <Notice tone={result.skipped > 0 ? 'good' : 'bad'}>
            {result.skipped > 0
              ? t('Bu PDF\'teki yazılar zaten seçilebiliyor, işlem gerekmiyor.')
              : t('Sayfalarda okunabilen yazı bulunamadı.')}
          </Notice>
        )}
        <p className="text-sm text-muted">
          {t('Sayfaların görünümü değişmez, üzerlerine görünmez bir yazı katmanı eklenir. Bulanık taramalarda ve el yazısında hatalar olabilir.')}
        </p>
      </div>
    </ToolLayout>
  );
}
