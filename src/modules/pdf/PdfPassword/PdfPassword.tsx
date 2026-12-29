import { useEffect, useState, type FormEvent } from 'react';
import { Download, Eye, EyeOff, Lock, LockOpen } from 'lucide-react';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useAnnouncedResult } from '../../../config/result';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import type { Protection } from './types';
import { inspect, lock, unlock } from './utils';

const tool = getToolById('pdf-password')!;

export default function PdfPassword() {
  const [file, setFile] = useState<{ name: string; data: Uint8Array; protection: Protection } | null>(null);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [isShown, setIsShown] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isLocking = file?.protection === 'open';
  // Parolalı sonucu başka araç açamaz, o yüzden yalnızca parolası kaldırılan önerilir
  useAnnouncedResult(isLocking ? null : result?.url, result?.name ?? '');

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  const reset = () => {
    setPassword('');
    setRepeat('');
    setResult(null);
    setError(null);
  };

  const open = async ([next]: File[]) => {
    if (!next) return;
    reset();
    setIsBusy(true);
    try {
      setFile({ name: next.name, ...(await inspect(next)) });
    } catch (err) {
      setFile(null);
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const mismatch = isLocking && repeat !== '' && repeat !== password;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || !password || (isLocking && repeat !== password)) return;
    setError(null);
    setResult(null);
    setIsBusy(true);
    try {
      const blob = isLocking ? await lock(file.data, password) : await unlock(file.data, password, file.protection);
      const base = file.name.replace(/\.pdf$/i, '');
      setResult({
        url: URL.createObjectURL(blob),
        name: isLocking ? t('{0}_parolali.pdf', base) : t('{0}_parolasiz.pdf', base),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-xl flex-col gap-5">
        {error && (
          <Notice tone="bad" onClose={() => setError(null)}>
            {error}
          </Notice>
        )}
        <FileDrop
          accept="application/pdf,.pdf"
          compact={file !== null}
          disabled={isBusy}
          title={file ? file.name : t('PDF dosyasını buraya sürükleyin')}
          hint={t('Dosyanız ve parolanız cihazınızdan çıkmaz.')}
          buttonLabel={file ? t('Başka PDF seç') : t('PDF seç')}
          onFiles={open}
        />

        {file && (
          <form onSubmit={handleSubmit} className="surface flex flex-col gap-4 p-5">
            <p className="flex items-center gap-2 font-semibold">
              {isLocking ? <LockOpen size={18} className="text-brand" /> : <Lock size={18} className="text-brand" />}
              {isLocking
                ? t('Bu PDF parolasız. Açmak için parola isteyin.')
                : file.protection === 'locked'
                  ? t('Bu PDF parolalı. Parolayı kaldırın.')
                  : t('Bu PDF parolasız açılıyor ama yazdırma veya kopyalama kısıtlı.')}
            </p>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {isLocking
                ? t('Yeni parola')
                : file.protection === 'locked'
                  ? t('Dosyanın parolası')
                  : t('Kısıtlamayı koyan parola')}
              <span className="relative">
                <input
                  type={isShown ? 'text' : 'password'}
                  value={password}
                  maxLength={120}
                  autoComplete="new-password"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setResult(null);
                  }}
                  className="input-base w-full pr-12 font-normal"
                />
                <button
                  type="button"
                  aria-label={isShown ? t('Parolayı gizle') : t('Parolayı göster')}
                  onClick={() => setIsShown(!isShown)}
                  className="absolute inset-y-0 right-1 grid w-10 place-items-center text-muted hover:text-ink"
                >
                  {isShown ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            {isLocking && (
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                {t('Parolayı tekrar yazın')}
                <input
                  type={isShown ? 'text' : 'password'}
                  value={repeat}
                  maxLength={120}
                  autoComplete="new-password"
                  aria-invalid={mismatch}
                  onChange={(e) => {
                    setRepeat(e.target.value);
                    setResult(null);
                  }}
                  className="input-base font-normal"
                />
                {mismatch && <span className="font-normal text-bad">{t('Parolalar aynı değil.')}</span>}
              </label>
            )}
            <button
              type="submit"
              disabled={isBusy || !password || (isLocking && repeat !== password)}
              className="btn-accent justify-center py-3 disabled:opacity-50"
            >
              {isLocking ? <Lock size={18} /> : <LockOpen size={18} />}
              {isBusy ? t('Hazırlanıyor...') : isLocking ? t('Parola koy') : t('Parolayı kaldır')}
            </button>
          </form>
        )}

        {file && result && (
          <div className="surface flex flex-col items-center gap-4 p-6 text-center" role="status">
            <p className="display text-2xl">{isLocking ? t('PDF parolalandı') : t('Parola kaldırıldı')}</p>
            <a href={result.url} download={result.name} className="btn-accent">
              <Download size={18} />
              {t('PDF indir')}
            </a>
          </div>
        )}
        <p className="text-sm text-muted">
          {t('Parolayı unutursanız dosya bir daha açılamaz, biz de kurtaramayız. Parola kaldırmak için parolayı bilmeniz gerekir.')}
        </p>
      </div>
    </ToolLayout>
  );
}
