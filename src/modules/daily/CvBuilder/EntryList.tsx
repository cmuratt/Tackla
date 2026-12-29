import type { FC } from 'react';
import { ArrowUp, Plus, Trash2 } from 'lucide-react';
import { t, type MessageKey } from '../../../i18n';
import type { Entry } from './types';
import { newEntry } from './utils';

interface EntryListProps {
  title: MessageKey;
  labels: { title: MessageKey; place: MessageKey; add: MessageKey; text: MessageKey };
  entries: Entry[];
  onChange: (entries: Entry[]) => void;
}

/** İş, okul ve projelerin ortak formu */
export const EntryList: FC<EntryListProps> = ({ title, labels, entries, onChange }) => {
  const update = (id: number, patch: Partial<Entry>) =>
    onChange(entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));

  const moveUp = (index: number) => {
    const next = [...entries];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  };

  const field = (entry: Entry, key: 'title' | 'place' | 'start' | 'end', label: MessageKey, placeholder = '') => (
    <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
      {t(label)}
      <input
        type="text"
        value={entry[key]}
        maxLength={120}
        placeholder={placeholder}
        onChange={(e) => update(entry.id, { [key]: e.target.value })}
        className="input-base w-full font-normal"
      />
    </label>
  );

  return (
    <section className="surface p-5">
      <h2 className="display mb-3 text-lg">{t(title)}</h2>
      <div className="flex flex-col divide-y divide-line">
        {entries.map((entry, index) => (
          <div key={entry.id} role="group" aria-label={`${t(title)} ${index + 1}`} className="flex flex-col gap-3 py-4 first:pt-0">
            <div className="grid gap-3 sm:grid-cols-2">
              {field(entry, 'title', labels.title)}
              {field(entry, 'place', labels.place)}
              {field(entry, 'start', 'Başlangıç', t('Eyl 2023'))}
              {field(entry, 'end', 'Bitiş', t('Devam ediyor'))}
            </div>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              {t(labels.text)}
              <textarea
                value={entry.text}
                rows={3}
                onChange={(e) => update(entry.id, { text: e.target.value })}
                className="input-base w-full resize-y font-normal"
              />
            </label>
            <div className="flex gap-2">
              {index > 0 && (
                <button type="button" onClick={() => moveUp(index)} className="btn-ghost px-3 text-sm">
                  <ArrowUp size={15} />
                  {t('Yukarı al')}
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange(entries.filter((other) => other !== entry))}
                className="btn-ghost px-3 text-sm"
              >
                <Trash2 size={15} />
                {t('Bu kaydı sil')}
              </button>
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...entries, newEntry()])} className="btn-ghost text-sm">
        <Plus size={16} />
        {t(labels.add)}
      </button>
    </section>
  );
};
