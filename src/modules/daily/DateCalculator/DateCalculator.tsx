import { useState } from 'react';
import { Segmented } from '../../../components/common/Segmented';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { locale, t } from '../../../i18n';
import { addToDate, difference, parseDate, todayText, type DateUnit } from './utils';

const tool = getToolById('date-calculator')!;

export default function DateCalculator() {
  const [mode, setMode] = useState<'between' | 'add'>('between');
  const [start, setStart] = useState(todayText);
  const [end, setEnd] = useState('');
  const [amount, setAmount] = useState('30');
  const [unit, setUnit] = useState<DateUnit>('day');
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');

  const startDate = parseDate(start);
  const endDate = parseDate(end);
  const count = /^\d{1,5}$/.test(amount.trim()) ? Number(amount) : null;
  const diff = startDate && endDate ? difference(startDate, endDate) : null;
  const target = startDate && count !== null ? addToDate(startDate, direction === 'forward' ? count : -count, unit) : null;

  const longDate = (date: Date) =>
    date.toLocaleDateString(locale(), { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });

  const total = diff ? Math.abs(diff.days) : 0;
  const parts = diff
    ? [
        diff.years > 0 && t('{0} yıl', diff.years),
        diff.months > 0 && t('{0} ay', diff.months),
        diff.restDays > 0 && t('{0} gün', diff.restDays),
      ].filter(Boolean)
    : [];

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <div className="surface flex flex-col gap-4 p-5">
          <Segmented
            name="date-mode"
            legend={t('Hesap')}
            value={mode}
            onChange={setMode}
            options={[
              { value: 'between', label: t('İki tarih arası') },
              { value: 'add', label: t('Tarihe ekle / çıkar') },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {t('Başlangıç')}
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="input-base" />
            </label>
            {mode === 'between' ? (
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                {t('Bitiş')}
                <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="input-base" />
              </label>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="date-amount" className="text-sm font-semibold">
                  {t('Süre')}
                </label>
                <div className="flex gap-2">
                  <input
                    id="date-amount"
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="input-base w-24 min-w-0"
                  />
                  <select
                    aria-label={t('Süre birimi')}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as DateUnit)}
                    className="input-base min-w-0 flex-1"
                  >
                    <option value="day">{t('gün')}</option>
                    <option value="week">{t('hafta')}</option>
                    <option value="month">{t('ay')}</option>
                    <option value="year">{t('yıl')}</option>
                  </select>
                </div>
              </div>
            )}
          </div>
          {mode === 'add' && (
            <Segmented
              name="date-direction"
              legend={t('Yön')}
              value={direction}
              onChange={setDirection}
              options={[
                { value: 'forward', label: t('Sonrası') },
                { value: 'back', label: t('Öncesi') },
              ]}
            />
          )}
        </div>

        {mode === 'between' &&
          (diff ? (
            <div className="surface flex flex-col gap-4 p-5">
              <div className="text-center" role="status">
                <p className="display text-5xl tabular-nums">{t('{0} gün', total.toLocaleString(locale()))}</p>
                {parts.length > 1 || total > 31 ? <p className="mt-2 font-semibold">{parts.join(' ')}</p> : null}
                {diff.days < 0 && <p className="mt-1 text-sm text-muted">{t('Bitiş tarihi başlangıçtan önce.')}</p>}
              </div>
              <dl className="divide-y divide-line border-t border-line">
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted">{t('Hafta olarak')}</dt>
                  <dd className="font-semibold">
                    {[
                      t('{0} hafta', Math.floor(total / 7)),
                      total % 7 > 0 && t('{0} gün', total % 7),
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted">{t('Hafta içi gün (resmî tatiller dahil)')}</dt>
                  <dd className="font-semibold tabular-nums">{diff.weekdays.toLocaleString(locale())}</dd>
                </div>
              </dl>
              <p className="text-sm text-muted">{t('Başlangıç günü sayılır, bitiş günü sayılmaz.')}</p>
            </div>
          ) : (
            <p className="text-center text-muted">{t('Sınav, tatil veya doğum günü gibi bir bitiş tarihi seçin.')}</p>
          ))}

        {mode === 'add' && target && (
          <div className="surface p-6 text-center" role="status">
            <p className="display text-3xl">{longDate(target)}</p>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
