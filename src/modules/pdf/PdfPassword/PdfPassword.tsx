import { useEffect, useState, type FormEvent } from 'react';
import { Download, Eye, EyeOff, Lock, LockOpen } from 'lucide-react';
import { BatchList } from '../../../components/common/BatchList';
import { FileDrop } from '../../../components/common/FileDrop';
import { Notice } from '../../../components/common/Notice';
import { Segmented } from '../../../components/common/Segmented';
import { useBatch, type BatchTask } from '../../../components/common/useBatch';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useAnnouncedResult } from '../../../config/result';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import type { Protection } from './types';
import { inspect, lock, unlock } from './utils';

const ACCEPT = 'application/pdf,.pdf';

const tool = getToolById('pdf-password')!;

export default function PdfPassword() {
  const batch = useBatch(ACCEPT);
  /** Toplu işte ne yapılacağı; tek dosyada dosyanın kendisi belirler */
  const [action, setAction] = useState<'lock' | 'unlock'>('lock');
  const [file, setFile] = useState<{ name: string; data: Uint8Array; protection: Protection } | null>(null);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [isShown, setIsShown] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [result, setResult] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isLocking = batch.isActive ? action === 'lock' : file?.protection === 'open';
  // Parolalı sonucu başka araç açamaz, o yüzden yalnızca parolası kaldırılan önerilir
  useAnnouncedResult(isLocking ? null : result?.url, result?.name ?? '');

  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result]
  );

  const reset = () => {
    setPassword('');
    setRepeat('');
    setResult(null);
    setError(null);
  };

  const open = async (files: File[]) => {
    const [next] = files;
    if (!next) return;
    if (batch.isActive) {
      batch.add(files);
      return;
    }
    reset();
    setIsBusy(true);
    try {
      if (files.length > 1) {
        setFile(null);
        const first = await inspect(next).catch(() => null);
        setAction(first && first.protection !== 'open' ? 'unlock' : 'lock');
        batch.add(files);
        return;
      }
      setFile({ name: next.name, ...(await inspect(next)) });
    } catch (err) {
      setFile(null);
      setError((err as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const resultName = (name: string) => {
    const base = name.replace(/\.pdf$/i, '');
    return isLocking ? t('{0}_parolali.pdf', base) : t('{0}_parolasiz.pdf', base);
  };

  const task: BatchTask = async (source) => {
    const { data, protection } = await inspect(source);
    if (isLocking && protection !== 'open') throw new Error(t('Bu PDF zaten parolalı.'));
    if (!isLocking && protection === 'open') throw new Error(t('Bu PDF zaten parolasız.'));
    const blob = isLocking ? await lock(data, password) : await unlock(data, password, protection);
    return { blob, name: resultName(source.name), note: isLocking ? t('Parola kondu') : t('Parola kaldırıldı') };
  };

  const isReady = password !== '' && (!isLocking || repeat === password);
  const mismatch = isLocking && repeat !== '' && repeat !== password;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || !isReady) return;
    setError(null);
    setResult(null);
    setIsBusy(true);
    try {
      const blob = isLocking ? await lock(file.data, password) : await unlock(file.data, password, file.protection);
      setResult({
        url: URL.createObjectURL(blob),
        name: resultName(file.name),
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
          accept={ACCEPT}
          multiple
          compact={file !== null || batch.isActive}
          disabled={isBusy || batch.isBusy}
          title={
            batch.isActive
              ? t('{0} dosya', batch.items.length)
              : file
                ? file.name
                : t('PDF dosyasını buraya sürükleyin')
          }
          hint={`${t('Dosyanız ve parolanız cihazınızdan çıkmaz.')} ${t('Birden çok dosyayı birlikte seçebilirsiniz.')}`}
          buttonLabel={batch.isActive ? t('Dosya ekle') : file ? t('Başka PDF seç') : t('PDF seç')}
          onFiles={open}
        />

        {(file || batch.isActive) && (
          <form onSubmit={handleSubmit} className="surface p-5">
            <fieldset disabled={batch.isBusy} className="flex min-w-0 flex-col gap-4">
              {batch.isActive && (
                <>
                  <Segmented
                    name="password-action"
                    legend={t('Yapılacak işlem')}
                    value={action}
                    onChange={(next) => {
                      setAction(next);
                      reset();
                      batch.reset('all');
                    }}
                    options={[
                      { value: 'lock', label: t('Parola koy') },
                      { value: 'unlock', label: t('Parolayı kaldır') },
                    ]}
                  />
                  <p className="text-sm text-muted">
                    {isLocking
                      ? t('Hepsine aynı parola konur.')
                      : t(
                          'Yazdığınız parola her dosyada denenir. Açılmayanlar için başka parola yazıp yeniden deneyebilirsiniz.'
                        )}
                  </p>
                </>
              )}
              {file && (
                <p className="flex items-center gap-2 font-semibold">
                  {isLocking ? (
                    <LockOpen size={18} className="text-brand" />
                  ) : (
                    <Lock size={18} className="text-brand" />
                  )}
                  {isLocking
                    ? t('Bu PDF parolasız. Açmak için parola isteyin.')
                    : file.protection === 'locked'
                      ? t('Bu PDF parolalı. Parolayı kaldırın.')
                      : t('Bu PDF parolasız açılıyor ama yazdırma veya kopyalama kısıtlı.')}
                </p>
              )}
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                {isLocking
                  ? t('Yeni parola')
                  : !file
                    ? t('Dosyaların parolası')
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
                      // Kaldırırken açılmış dosyalar durur, yeni parola yalnızca kalanlarda denenir
                      batch.reset(isLocking ? 'all' : 'failed');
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
              {file && (
                <button
                  type="submit"
                  disabled={isBusy || !isReady}
                  className="btn-accent justify-center py-3 disabled:opacity-50"
                >
                  {isLocking ? <Lock size={18} /> : <LockOpen size={18} />}
                  {isBusy ? t('Hazırlanıyor...') : isLocking ? t('Parola koy') : t('Parolayı kaldır')}
                </button>
              )}
            </fieldset>
          </form>
        )}
        {batch.isActive && (
          <BatchList
            batch={batch}
            task={task}
            isReady={isReady}
            runLabel={isLocking ? t('Hepsine parola koy') : t('Hepsinin parolasını kaldır')}
            zipName={t('tackla_parola.zip')}
          />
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
          {t(
            'Parolayı unutursanız dosya bir daha açılamaz, biz de kurtaramayız. Parola kaldırmak için parolayı bilmeniz gerekir.'
          )}
        </p>
      </div>
    </ToolLayout>
  );
}
