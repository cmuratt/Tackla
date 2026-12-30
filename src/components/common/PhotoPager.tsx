import type { FC } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t } from '../../i18n';

interface PhotoPagerProps {
  files: File[];
  current: File | null;
  disabled?: boolean;
  onPick: (file: File) => void;
}

/** Çoklu düzenlemede önizlenen fotoğrafı değiştirir; ayarlar hepsine ortaktır */
export const PhotoPager: FC<PhotoPagerProps> = ({ files, current, disabled = false, onPick }) => {
  const index = current ? files.indexOf(current) : -1;
  const go = (step: number) => onPick(files[(Math.max(index, 0) + step + files.length) % files.length]);
  const button = 'grid size-10 shrink-0 place-items-center rounded-lg hover:bg-sunken disabled:opacity-40';

  if (files.length === 0) return null;
  return (
    <div className="surface flex items-center justify-between gap-2 p-2">
      <button
        type="button"
        aria-label={t('Önceki fotoğraf')}
        disabled={disabled || files.length < 2}
        onClick={() => go(-1)}
        className={button}
      >
        <ChevronLeft size={20} />
      </button>
      <p className="min-w-0 text-center text-sm" aria-live="polite">
        <span className="font-semibold tabular-nums">{t('Önizleme: {0} / {1}', Math.max(index, 0) + 1, files.length)}</span>
        <span className="block truncate text-muted">{current?.name}</span>
      </p>
      <button
        type="button"
        aria-label={t('Sonraki fotoğraf')}
        disabled={disabled || files.length < 2}
        onClick={() => go(1)}
        className={button}
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
};
