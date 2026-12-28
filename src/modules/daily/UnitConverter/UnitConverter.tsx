import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { convert, formatNumber, GROUPS, parseNumber, type UnitGroup } from './utils';

const tool = getToolById('unit-converter')!;

export default function UnitConverter() {
  const [group, setGroup] = useState<UnitGroup>(GROUPS[0]);
  const [text, setText] = useState('1');
  const [[fromId, toId], setPair] = useState(GROUPS[0].initial);

  const from = group.units.find((unit) => unit.id === fromId) ?? group.units[0];
  const to = group.units.find((unit) => unit.id === toId) ?? group.units[0];
  const value = parseNumber(text);

  const changeGroup = (next: UnitGroup) => {
    setGroup(next);
    setPair(next.initial);
  };

  const options = group.units.map((unit) => (
    <option key={unit.id} value={unit.id}>
      {t(unit.label)}
    </option>
  ));

  return (
    <ToolLayout tool={tool}>
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          {GROUPS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === group.id}
              onClick={() => changeGroup(item)}
              className="rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-muted hover:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper"
            >
              {t(item.label)}
            </button>
          ))}
        </div>

        <div className="surface grid items-end gap-4 p-5 sm:grid-cols-[1fr_auto_1fr]">
          <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor="unit-value" className="text-sm font-semibold">
              {t('Değer')}
            </label>
            <input
              id="unit-value"
              type="text"
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={value === null && text.trim() !== ''}
              className="input-base text-2xl font-semibold tabular-nums"
            />
            <select
              aria-label={t('Çevrilecek birim')}
              value={from.id}
              onChange={(e) => setPair([e.target.value, to.id])}
              className="input-base"
            >
              {options}
            </select>
          </div>
          <button
            type="button"
            aria-label={t('Birimleri değiştir')}
            onClick={() => setPair([to.id, from.id])}
            className="btn-ghost justify-self-center p-3"
          >
            <ArrowLeftRight size={18} />
          </button>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-semibold">{t('Sonuç')}</span>
            <output className="block truncate rounded-lg bg-sunken px-3 py-2 text-2xl font-semibold tabular-nums">
              {value === null ? '–' : formatNumber(convert(value, from, to, group.id))}
            </output>
            <select
              aria-label={t('Sonuç birimi')}
              value={to.id}
              onChange={(e) => setPair([from.id, e.target.value])}
              className="input-base"
            >
              {options}
            </select>
          </div>
        </div>

        {value !== null && (
          <dl className="surface divide-y divide-line px-5 py-1">
            {group.units
              .filter((unit) => unit.id !== from.id)
              .map((unit) => (
                <div key={unit.id} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted">{t(unit.label)}</dt>
                  <dd className="font-semibold tabular-nums">{formatNumber(convert(value, from, unit, group.id))}</dd>
                </div>
              ))}
          </dl>
        )}
      </div>
    </ToolLayout>
  );
}
