import { useState, useMemo } from 'react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t, locale } from '../../../i18n';

const tool = getToolById('age-calculator')!;

function computeAge(birthDate: Date, now: Date) {
  let years = now.getFullYear() - birthDate.getFullYear();
  let months = now.getMonth() - birthDate.getMonth();
  let days = now.getDate() - birthDate.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.floor(
    (now.getTime() - birthDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  const totalHours = Math.floor(totalDays * 24);
  const totalWeeks = Math.floor(totalDays / 7);

  return { years, months, days, totalDays, totalHours, totalWeeks };
}

export default function AgeCalculator() {
  const [birthValue, setBirthValue] = useState('');

  const result = useMemo(() => {
    if (!birthValue) return null;
    const birth = new Date(birthValue);
    if (isNaN(birth.getTime())) return null;
    const now = new Date();
    if (birth > now) return null;
    return computeAge(birth, now);
  }, [birthValue]);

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
            max={new Date().toISOString().split('T')[0]}
            className="input-base"
          />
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
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
