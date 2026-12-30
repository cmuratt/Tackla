import { useState } from 'react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { locale, t } from '../../../i18n';
import { bmiOf, CLASSES, classOf, healthyRange, parseWithin, SCALE_MAX, SCALE_MIN } from './utils';

const tool = getToolById('bmi-calculator')!;

export default function BmiCalculator() {
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');

  // Boyunu metre olarak (1,75) yazanlar da olur
  const meters = parseWithin(height, 1, 2.5);
  const heightCm = meters ? meters * 100 : parseWithin(height, 100, 250);
  const weightKg = parseWithin(weight, 20, 400);
  const bmi = heightCm && weightKg ? bmiOf(heightCm, weightKg) : null;
  const range = heightCm ? healthyRange(heightCm) : null;
  const format = (value: number) =>
    value.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const position = (value: number) =>
    ((Math.min(SCALE_MAX, Math.max(SCALE_MIN, value)) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <div className="surface grid gap-4 p-5 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('Boy (cm)')}
            <input
              type="text"
              inputMode="decimal"
              placeholder={t('170 veya 1,70')}
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="input-base text-2xl tabular-nums"
            />
            {height.trim() !== '' && heightCm === null && (
              <span className="font-normal text-muted">{t('100 ile 250 arasında yazın.')}</span>
            )}
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('Kilo (kg)')}
            <input
              type="text"
              inputMode="decimal"
              placeholder="65"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="input-base text-2xl tabular-nums"
            />
            {weight.trim() !== '' && weightKg === null && (
              <span className="font-normal text-muted">{t('20 ile 400 arasında yazın.')}</span>
            )}
          </label>
        </div>

        {bmi !== null && range && (
          <div className="surface flex flex-col gap-5 p-5">
            <div className="text-center" role="status">
              <p className="text-sm text-muted">{t('Vücut kitle indeksiniz')}</p>
              <p className="display text-6xl tabular-nums">{format(bmi)}</p>
              <p className="mt-1 font-semibold">{t(classOf(bmi).label)}</p>
            </div>
            <div className="relative pt-3">
              <span
                className="absolute top-0 h-7 w-1 -translate-x-1/2 rounded-full bg-ink"
                style={{ left: `${position(bmi)}%` }}
              />
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
                {CLASSES.map((item, index) => {
                  const start = index === 0 ? SCALE_MIN : CLASSES[index - 1].below;
                  return (
                    <span
                      key={item.label}
                      className={item.tone}
                      style={{ width: `${position(item.below) - position(start)}%` }}
                    />
                  );
                })}
              </div>
            </div>
            <p className="text-center">
              {t('Boyunuza göre normal aralık: {0} – {1} kg', format(range[0]), format(range[1]))}
            </p>
          </div>
        )}
        <p className="text-sm text-muted">
          {t('Yetişkinler için genel bir göstergedir. Kas oranını hesaba katmaz; çocuklar ve hamileler için uygun değildir.')}
        </p>
      </div>
    </ToolLayout>
  );
}
