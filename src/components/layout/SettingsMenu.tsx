import { useEffect, useRef, useState, type FC } from 'react';
import { Settings } from 'lucide-react';
import { setPreferences, usePreferences, type Lang, type Theme } from '../../config/preferences';
import { t } from '../../i18n';

interface ChoiceProps<T extends string> {
  name: string;
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

function Choice<T extends string>({ name, legend, value, options, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="flex rounded-lg bg-sunken p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex-1 cursor-pointer rounded-md px-3 py-1.5 text-center text-sm font-medium text-muted hover:text-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const SettingsMenu: FC = () => {
  const { theme, lang } = usePreferences();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('Ayarlar')}
        title={t('Ayarlar')}
        aria-expanded={isOpen}
        aria-controls="settings-panel"
        onClick={() => setIsOpen((open) => !open)}
        className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-panel hover:text-ink aria-expanded:bg-panel aria-expanded:text-ink"
      >
        <Settings size={20} />
      </button>
      {isOpen && (
        <div
          id="settings-panel"
          className="surface absolute top-full right-0 z-40 mt-2 flex w-72 flex-col gap-4 p-4"
        >
          <Choice<Theme>
            name="theme"
            legend={t('Tema')}
            value={theme}
            onChange={(value) => setPreferences({ theme: value })}
            options={[
              { value: 'system', label: t('Sistem') },
              { value: 'light', label: t('Açık') },
              { value: 'dark', label: t('Koyu') },
            ]}
          />
          <Choice<Lang>
            name="lang"
            legend={t('Dil')}
            value={lang}
            onChange={(value) => setPreferences({ lang: value })}
            options={[
              { value: 'tr', label: 'Türkçe' },
              { value: 'en', label: 'English' },
            ]}
          />
        </div>
      )}
    </div>
  );
};
