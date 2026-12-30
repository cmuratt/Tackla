import { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { Slider } from '../../../components/common/Slider';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import { t, type MessageKey } from '../../../i18n';
import { entropyBits, generatePassword, SET_NAMES, type PasswordOptions, type SetName } from './utils';

const tool = getToolById('password-generator')!;

const SET_LABELS: Record<SetName, MessageKey> = {
  upper: 'Büyük harf (A-Z)',
  lower: 'Küçük harf (a-z)',
  digits: 'Rakam (0-9)',
  symbols: 'Sembol (!@#$)',
};

const INITIAL: PasswordOptions = {
  length: 16,
  upper: true,
  lower: true,
  digits: true,
  symbols: true,
  readable: false,
};

export default function PasswordGenerator() {
  const [options, setOptions] = useRemembered('password', INITIAL);
  const [password, setPassword] = useState(() => generatePassword(options));
  const [copyState, setCopyState] = useState<'idle' | 'done' | 'failed'>('idle');

  const renew = (next: PasswordOptions) => {
    setOptions(next);
    setPassword(generatePassword(next));
    setCopyState('idle');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopyState('done');
    } catch {
      setCopyState('failed');
    }
  };

  const bits = entropyBits(options);
  const strength =
    bits < 50
      ? { label: t('Zayıf'), bar: 'w-1/4 bg-bad' }
      : bits < 75
        ? { label: t('Orta güçte'), bar: 'w-2/4 bg-warn' }
        : bits < 100
          ? { label: t('Güçlü'), bar: 'w-3/4 bg-good' }
          : { label: t('Çok güçlü'), bar: 'w-full bg-good' };
  const activeCount = SET_NAMES.filter((name) => options[name]).length;

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <div className="surface flex flex-col gap-4 p-5">
          <output
            aria-label={t('Üretilen şifre')}
            className="block min-h-16 rounded-lg bg-sunken p-4 text-center font-mono text-xl font-semibold break-all select-all"
          >
            {password}
          </output>
          <div>
            <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
              <div className={`h-full rounded-full ${strength.bar}`} />
            </div>
            <p className="mt-1.5 text-sm text-muted">{strength.label}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={copy} className="btn-accent flex-1 justify-center">
              {copyState === 'done' ? <Check size={18} /> : <Copy size={18} />}
              {copyState === 'done' ? t('Kopyalandı') : t('Kopyala')}
            </button>
            <button type="button" onClick={() => renew(options)} className="btn-ghost flex-1 justify-center">
              <RefreshCw size={18} />
              {t('Yenisini üret')}
            </button>
          </div>
          {copyState === 'failed' && (
            <p className="text-sm text-bad">{t('Kopyalanamadı. Şifreyi seçip elle kopyalayın.')}</p>
          )}
        </div>

        <div className="surface flex flex-col gap-4 p-5">
          <Slider
            label={t('Uzunluk')}
            value={options.length}
            min={8}
            max={64}
            onChange={(length) => renew({ ...options, length })}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {SET_NAMES.map((name) => (
              <label key={name} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={options[name]}
                  // Son kalan tür kapatılamaz
                  disabled={options[name] && activeCount === 1}
                  onChange={(e) => renew({ ...options, [name]: e.target.checked })}
                  className="size-4 accent-ink"
                />
                {t(SET_LABELS[name])}
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 border-t border-line pt-4 text-sm">
            <input
              type="checkbox"
              checked={options.readable}
              onChange={(e) => renew({ ...options, readable: e.target.checked })}
              className="size-4 accent-ink"
            />
            {t('Karışan karakterleri kullanma (0/O, 1/l/I)')}
          </label>
        </div>
        <p className="text-sm text-muted">{t('Şifre cihazınızda üretilir, hiçbir yere kaydedilmez.')}</p>
      </div>
    </ToolLayout>
  );
}
