import type { FC } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  FileImage,
  Eye,
} from 'lucide-react';
import type { ImageFileItem } from './types';
import { formatBytes } from './utils';
import { t } from '../../../i18n';

interface ImageCardProps {
  item: ImageFileItem;
  index: number;
  total: number;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onRemove: (id: string) => void;
  onPreview: (item: ImageFileItem) => void;
}

export const ImageCard: FC<ImageCardProps> = ({
  item,
  index,
  total,
  onMoveUp,
  onMoveDown,
  onRemove,
  onPreview,
}) => {
  const isFirst = index === 0;
  const isLast = index === total - 1;

  // Calculate simple aspect ratio label
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(item.width, item.height);
  const ratioW = Math.round(item.width / divisor);
  const ratioH = Math.round(item.height / divisor);
  const ratioText = ratioW < 50 && ratioH < 50 ? `${ratioW}:${ratioH}` : null;

  return (
    <div className="surface group relative flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:flex-nowrap sm:p-4 hover:border-line-strong transition-colors">
      {/* ─── Page Number Badge ─── */}
      <div className="flex flex-col items-center justify-center min-w-[44px] text-ink font-semibold text-xs select-none">
        <span className="text-xs text-muted font-normal">
          {t('Sayfa')}
        </span>
        <span className="text-base text-ink font-mono leading-none">
          {index + 1}
        </span>
      </div>

      {/* ─── Thumbnail Preview ─── */}
      <div
        onClick={() => onPreview(item)}
        className="relative group/thumb w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 rounded-lg overflow-hidden bg-sunken border border-line cursor-pointer flex items-center justify-center"
        title={t('Büyütmek için tıkla')}
      >
        <img
          src={item.previewUrl}
          alt={item.name}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
          <Eye size={18} className="text-white" />
        </div>
      </div>

      {/* ─── File Details ─── */}
      <div className="flex-1 min-w-[9rem]">
        <div className="flex items-center gap-2">
          <FileImage size={15} className="text-muted flex-shrink-0" />
          <h4
            className="text-sm font-semibold text-ink truncate max-w-[280px] sm:max-w-[360px]"
            title={item.name}
          >
            {item.name}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted">
          <span className="px-2 py-0.5 rounded-md bg-sunken font-mono text-xs text-ink">
            {formatBytes(item.size)}
          </span>
          <span className="text-muted">•</span>
          <span className="font-mono text-xs">
            {item.width} × {item.height} px
          </span>
          {ratioText && (
            <>
              <span className="text-muted">•</span>
              <span className="px-1.5 py-0.5 rounded bg-sunken text-ink text-xs font-mono">
                {ratioText}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ─── Action Controls ─── */}
      <div className="ml-auto flex items-center gap-1 flex-shrink-0">
        <button
          onClick={() => onMoveUp(index)}
          disabled={isFirst}
          title={isFirst ? t('İlk sırada') : t('Yukarı taşı')}
          className={`p-2 rounded-lg transition-colors ${
            isFirst
              ? 'opacity-25 cursor-not-allowed text-muted'
              : 'hover:bg-sunken text-muted hover:text-ink'
          }`}
        >
          <ArrowUp size={16} />
        </button>

        <button
          onClick={() => onMoveDown(index)}
          disabled={isLast}
          title={isLast ? t('Son sırada') : t('Aşağı taşı')}
          className={`p-2 rounded-lg transition-colors ${
            isLast
              ? 'opacity-25 cursor-not-allowed text-muted'
              : 'hover:bg-sunken text-muted hover:text-ink'
          }`}
        >
          <ArrowDown size={16} />
        </button>

        <button
          onClick={() => onRemove(item.id)}
          title={t('Listeden Çıkar')}
          className="p-2 rounded-lg text-muted transition-colors hover:text-bad"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
};
