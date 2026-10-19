import { useState, useMemo } from 'react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';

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
      <div className="flex flex-col gap-6 max-w-lg mx-auto">
        {/* Input */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor="birth-date-input"
            className="text-sm font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            Doğum Tarihiniz
          </label>
          <input
            id="birth-date-input"
            type="date"
            value={birthValue}
            onChange={(e) => setBirthValue(e.target.value)}
            max={new Date().toISOString().split('T')[0]}
            className="input-base"
            style={{ colorScheme: 'dark' }}
          />
        </div>

        {/* Result */}
        {result && (
          <div className="animate-slide-up flex flex-col gap-4">
            {/* Primary */}
            <div
              className="rounded-2xl p-6 text-center"
              style={{
                background: 'rgba(139, 92, 246, 0.1)',
                border: '1px solid rgba(139,92,246,0.3)',
              }}
            >
              <div className="flex items-end justify-center gap-3">
                {[
                  { value: result.years, label: 'Yıl' },
                  { value: result.months, label: 'Ay' },
                  { value: result.days, label: 'Gün' },
                ].map(({ value, label }) => (
                  <div key={label} className="flex flex-col items-center">
                    <span className="text-4xl font-black gradient-text">
                      {value}
                    </span>
                    <span
                      className="text-xs font-medium mt-1"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Secondary stats */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Toplam Gün', value: result.totalDays.toLocaleString('tr-TR') },
                { label: 'Toplam Hafta', value: result.totalWeeks.toLocaleString('tr-TR') },
                { label: 'Toplam Saat', value: result.totalHours.toLocaleString('tr-TR') },
              ].map(({ label, value }) => (
                <div
                  key={label}
                  className="rounded-xl p-3 text-center"
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div
                    className="text-xl font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {value}
                  </div>
                  <div
                    className="text-xs mt-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
