import type { FC } from 'react';
import { Star } from 'lucide-react';
import { toggleFavorite, useShortcuts } from '../../config/shortcuts';
import { t } from '../../i18n';
import type { Tool } from '../../types/tool';

export const FavoriteButton: FC<{ tool: Tool; className?: string }> = ({ tool, className = '' }) => {
  const isFavorite = useShortcuts().favorites.includes(tool.id);
  const label = isFavorite ? t('Favorilerden çıkar') : t('Favorilere ekle');
  return (
    <button
      type="button"
      aria-pressed={isFavorite}
      aria-label={`${label}: ${t(tool.title)}`}
      title={label}
      onClick={() => toggleFavorite(tool.id)}
      className={`grid size-9 shrink-0 place-items-center rounded-lg ${className}`}
    >
      <Star size={18} fill={isFavorite ? 'currentColor' : 'none'} />
    </button>
  );
};
