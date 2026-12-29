import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ScanText } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { isEnglish, t } from '../../../i18n';
import { createSample, downloadText, readText, type OcrLanguage, type OcrStage } from './utils';

const tool = getToolById('image-ocr')!;

export default function ImageOcr() {
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [language, setLanguage] = useState<OcrLanguage>(() => (isEnglish() ? 'eng' : 'tur'));
  const [stage, setStage] = useState<OcrStage | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => () => {
    if (image) URL.revokeObjectURL(image.url);
  }, [image]);

  const open = ([file]: File[]) => {
    setImage({ file, url: URL.createObjectURL(file) });
    setText(null);
    setError(null);
  };

  // Ekran görüntüsü Ctrl+V ile doğrudan yapıştırılabilir
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((item) => item.type.startsWith('image/'));
      if (!file || stage) return;
      e.preventDefault();
      open([file]);
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [stage]);

  const run = async () => {
    if (!image) return;
    setError(null);
    setText(null);
    setCopied(false);
    setStage({ kind: 'loading' });
    try {
      const found = await readText(image.file, language, (next) => {
        if (isMounted.current) setStage(next);
      });
      if (!isMounted.current) return;
      if (found) setText(found);
      else setError(t('Görselde okunabilir yazı bulunamadı.'));
    } catch (err) {
      if (isMounted.current) setError(err instanceof Error ? err.message : t('Yazı okuma başlatılamadı.'));
    } finally {
      if (isMounted.current) setStage(null);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text ?? '');
      setCopied(true);
    } catch {
      setError(t('Kopyalanamadı. Metni seçip elle kopyalayın.'));
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="image/*"
          compact={image !== null}
          disabled={stage !== null}
          title={image ? image.file.name : t('Yazılı fotoğrafı buraya sürükleyin')}
          hint={t('Ekran görüntüsünü Ctrl+V ile de yapıştırabilirsiniz.')}
          buttonLabel={image ? t('Farklı Görsel Seç') : t('Fotoğraf seç')}
          onFiles={open}
        >
          {!image && (
            <button type="button" className="btn-ghost text-sm" onClick={async () => open([await createSample()])}>
              {t('Örnek Görsel ile Dene')}
            </button>
          )}
        </FileDrop>

        {image && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="surface p-3">
              <img src={image.url} alt={image.file.name} className="mx-auto max-h-[65vh] max-w-full rounded-lg" />
            </div>
            <div className="flex flex-col gap-4">
              <div className="surface flex flex-col gap-4 p-4">
                <Segmented
                  name="ocr-language"
                  legend={t('Yazının dili')}
                  value={language}
                  onChange={setLanguage}
                  options={[
                    { value: 'tur', label: t('Türkçe') },
                    { value: 'eng', label: t('İngilizce') },
                    { value: 'tur+eng', label: t('İkisi de') },
                  ]}
                />
                <button
                  type="button"
                  onClick={run}
                  disabled={stage !== null}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  <ScanText size={18} />
                  {stage === null
                    ? t('Yazıyı oku')
                    : stage.kind === 'loading'
                      ? t('Okuyucu yükleniyor')
                      : t('Okunuyor: %{0}', String(stage.percent))}
                </button>
                <p className="text-sm text-muted">
                  {t('İlk kullanımda birkaç MB okuyucu dosyası iner. Fotoğrafınız cihazınızdan çıkmaz.')}
                </p>
              </div>
              {text !== null && (
                <div className="surface flex flex-col gap-3 p-4">
                  <textarea
                    aria-label={t('Okunan metin')}
                    rows={12}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setCopied(false);
                    }}
                    className="input-base resize-y"
                  />
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={copy} className="btn-accent flex-1 justify-center">
                      {copied ? <Check size={18} /> : <Copy size={18} />}
                      {copied ? t('Kopyalandı') : t('Kopyala')}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadText(text, `${image.file.name.replace(/\.[^.]+$/, '')}.txt`)}
                      className="btn-ghost flex-1 justify-center"
                    >
                      <Download size={18} />
                      {t('TXT indir')}
                    </button>
                  </div>
                  <p className="text-sm text-muted">{t('Düz basılı yazıda iyi okur, el yazısında yanılır. Metni kontrol edin.')}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
