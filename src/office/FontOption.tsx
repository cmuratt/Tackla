import type { FC } from 'react';
import { t } from '../i18n';

interface FontOptionProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (isOn: boolean) => void;
}

export const FontOption: FC<FontOptionProps> = ({ checked, disabled, onChange }) => (
  <label className="flex items-start gap-2 text-left text-sm">
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 size-4 shrink-0 accent-ink"
    />
    <span>
      {t('Bilgisayarımdaki yazı tiplerini kullan')}
      <span className="block text-muted">
        {t('Sonuç aslına en yakın olur. Tarayıcı izin ister, yazı tipleri cihazınızdan çıkmaz.')}
      </span>
    </span>
  </label>
);
