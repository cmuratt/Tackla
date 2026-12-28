import { useState } from 'react';
import { Check, Copy, Gift } from 'lucide-react';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { locale, t } from '../../../i18n';
import { parseInteger, parseNames, pick, pickNumbers } from './utils';

const tool = getToolById('raffle')!;

const MAX_WINNERS = 100;

interface Result {
  id: number;
  winners: string[];
  reserves: string[];
  time: string;
}

export default function Raffle() {
  const [mode, setMode] = useState<'names' | 'numbers'>('names');
  const [text, setText] = useState('');
  const [isUnique, setIsUnique] = useState(true);
  const [winnerText, setWinnerText] = useState('1');
  const [reserveText, setReserveText] = useState('0');
  const [minText, setMinText] = useState('1');
  const [maxText, setMaxText] = useState('100');
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);

  const names = parseNames(text, isUnique);
  const winners = parseInteger(winnerText) ?? 0;
  const reserves = parseInteger(reserveText) ?? 0;
  const min = parseInteger(minText);
  const max = parseInteger(maxText);
  const poolSize = mode === 'names' ? names.length : min !== null && max !== null && max >= min ? max - min + 1 : 0;
  const needed = winners + reserves;

  const problem =
    poolSize === 0
      ? mode === 'numbers'
        ? t('En küçük sayı en büyükten büyük olamaz.')
        : null
      : winners < 1 || reserves < 0 || needed > MAX_WINNERS
        ? t('En az 1, toplam en fazla {0} kişi veya sayı seçilebilir.', MAX_WINNERS)
        : needed > poolSize
          ? t('Listede yeterli seçenek yok: {0} var, {1} gerekiyor.', poolSize, needed)
          : null;

  const draw = () => {
    if (poolSize === 0 || problem) return;
    const drawn =
      mode === 'names'
        ? pick(names, needed)
        : pickNumbers(min ?? 0, max ?? 0, needed).map(String);
    setCopied(false);
    setResult((prev) => ({
      id: (prev?.id ?? 0) + 1,
      winners: drawn.slice(0, winners),
      reserves: drawn.slice(winners),
      time: new Date().toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'medium' }),
    }));
  };

  const copy = async () => {
    if (!result) return;
    const lines = [t('Kazananlar'), ...result.winners.map((name, i) => `${i + 1}. ${name}`)];
    if (result.reserves.length > 0) lines.push('', t('Yedekler'), ...result.reserves.map((name, i) => `${i + 1}. ${name}`));
    lines.push('', result.time);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const numberField = (label: string, value: string, onChange: (value: string) => void) => (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">
      {label}
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input-base tabular-nums"
      />
    </label>
  );

  return (
    <ToolLayout tool={tool}>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="surface flex flex-col gap-4 p-5">
          <Segmented
            name="raffle-mode"
            legend={t('Neyden seçilsin?')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'names', label: t('İsim listesi') },
              { value: 'numbers', label: t('Sayı aralığı') },
            ]}
          />
          {mode === 'names' ? (
            <>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                <span className="flex justify-between">
                  {t('Katılımcılar')}
                  <span className="font-normal text-muted">{t('{0} katılımcı', names.length)}</span>
                </span>
                <textarea
                  rows={10}
                  value={text}
                  placeholder={t('Her satıra bir isim yazın veya yapıştırın')}
                  onChange={(e) => setText(e.target.value)}
                  className="input-base resize-y font-normal"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isUnique}
                  onChange={(e) => setIsUnique(e.target.checked)}
                  className="size-4 accent-ink"
                />
                {t('Tekrar eden isimleri bir kez say')}
              </label>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {numberField(t('En küçük'), minText, setMinText)}
              {numberField(t('En büyük'), maxText, setMaxText)}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {numberField(t('Kazanan sayısı'), winnerText, setWinnerText)}
            {numberField(t('Yedek sayısı'), reserveText, setReserveText)}
          </div>
          {problem && <p className="text-sm text-bad">{problem}</p>}
          <button
            type="button"
            onClick={draw}
            disabled={poolSize === 0 || problem !== null}
            className="btn-accent justify-center py-3 disabled:opacity-50"
          >
            <Gift size={18} />
            {t('Çekilişi yap')}
          </button>
        </div>

        {result ? (
          <div key={result.id} className="surface flex flex-col gap-4 p-5" role="status">
            <h2 className="font-semibold">{t('Kazananlar')}</h2>
            <ol className="flex flex-col gap-2">
              {result.winners.map((name, index) => (
                <li key={index} className="flex items-baseline gap-3 rounded-lg bg-good-soft px-4 py-3">
                  <span className="text-sm text-good tabular-nums">{index + 1}</span>
                  <span className="min-w-0 text-xl font-bold break-words">{name}</span>
                </li>
              ))}
            </ol>
            {result.reserves.length > 0 && (
              <>
                <h2 className="font-semibold">{t('Yedekler')}</h2>
                <ol className="flex flex-col divide-y divide-line">
                  {result.reserves.map((name, index) => (
                    <li key={index} className="flex gap-3 py-2">
                      <span className="text-sm text-muted tabular-nums">{index + 1}</span>
                      <span className="min-w-0 break-words">{name}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-sm text-muted">{result.time}</p>
              <button type="button" onClick={copy} className="btn-ghost text-sm">
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? t('Kopyalandı') : t('Kopyala')}
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line-strong p-10 text-center text-muted">
            {t('Kazananlar burada görünecek.')}
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
