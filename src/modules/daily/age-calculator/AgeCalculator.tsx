import { useState, useMemo } from 'react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t, locale } from '../../../i18n';

const tool = getToolById('age-calculator')!;

const DAY = 24 * 60 * 60 * 1000;

/** Yerel saate göre gün; `new Date('2004-02-29')` UTC sayıldığı için bazı ülkelerde bir gün kayar */
function parseDay(text: string): Date | null {
  const [year, month, day] = text.split('-').map(Number);
  if (!year || !month || !day || year < 1000) return null;
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 ? date : null;
}

/** 31'inde doğanın ayı, 30 çeken ayda ayın son gününde dolar; 29 Şubat'ta doğan için de böyledir */
function afterMonths(date: Date, months: number): Date {
  const last = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), last));
}

const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);

function computeAge(birth: Date, today: Date) {
  let total = (today.getFullYear() - birth.getFullYear()) * 12 + today.getMonth() - birth.getMonth();
  if (afterMonths(birth, total) > today) total -= 1;
  const totalDays = daysBetween(birth, today);
  let next = afterMonths(birth, (today.getFullYear() - birth.getFullYear()) * 12);
  if (next < today) next = afterMonths(birth, (today.getFullYear() - birth.getFullYear() + 1) * 12);
  return {
    years: Math.floor(total / 12),
    months: total % 12,
    days: daysBetween(afterMonths(birth, total), today),
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    totalHours: totalDays * 24,
    next,
    daysToNext: daysBetween(today, next),
  };
}

export default function AgeCalculator() {
  const [birthValue, setBirthValue] = useState('');
  const [today] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });

  const birth = useMemo(() => parseDay(birthValue), [birthValue]);
  const isFuture = birth !== null && birth > today;
  const result = birth && !isFuture ? computeAge(birth, today) : null;
  const longDate = (date: Date) => date.toLocaleDateString(locale(), { day: 'numeric', month: 'long', weekday: 'long' });

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6 max-w-lg">
        {/* Input */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor="birth-date-input"
            className="text-sm font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t('Doğum Tarihiniz')}
          </label>
          <input
            id="birth-date-input"
            type="date"
            value={birthValue}
            onChange={(e) => setBirthValue(e.target.value)}
            max={today.toLocaleDateString('sv-SE')}
            className="input-base"
          />
          {isFuture && <p className="text-sm text-muted" role="status">{t('Bu tarih henüz gelmedi. Geçmiş bir tarih seçin.')}</p>}
        </div>

        {/* Result */}
        {result && (
          <div className="surface overflow-hidden">
            <p className="display px-5 py-6 text-2xl sm:text-3xl">
              {[t('{0} yıl', result.years), t('{0} ay', result.months), t('{0} gün', result.days)].join(', ')}
            </p>
            <dl className="grid grid-cols-3 divide-x divide-line border-t border-line bg-sunken">
              {[
                { label: t('gün'), value: result.totalDays },
                { label: t('hafta'), value: result.totalWeeks },
                { label: t('saat'), value: result.totalHours },
              ].map(({ label, value }) => (
                <div key={label} className="flex flex-col-reverse px-4 py-3">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{value.toLocaleString(locale())}</dd>
                </div>
              ))}
            </dl>
            <p className="border-t border-line px-5 py-3">
              {result.daysToNext === 0
                ? t('Bugün doğum gününüz, kutlu olsun!')
                : t('Sonraki doğum gününüze {0} gün var ({1}).', result.daysToNext, longDate(result.next))}
            </p>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
