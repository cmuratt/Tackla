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
    <div className="group relative flex items-center gap-4 p-3.5 sm:p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-violet-500/40 transition-all shadow-md hover:shadow-lg">
      {/* ─── Page Number Badge ─── */}
      <div className="flex flex-col items-center justify-center min-w-[48px] h-12 rounded-xl bg-violet-600/10 border border-violet-500/20 text-violet-400 font-bold text-xs select-none">
        <span className="text-[10px] text-[var(--text-secondary)] font-normal uppercase tracking-wider">
          Sayfa
        </span>
        <span className="text-base text-violet-300 font-mono leading-none">
          {index + 1}
        </span>
      </div>

      {/* ─── Thumbnail Preview ─── */}
      <div
        onClick={() => onPreview(item)}
        className="relative group/thumb w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 rounded-xl overflow-hidden bg-black/40 border border-white/10 cursor-pointer shadow-inner flex items-center justify-center"
        title="Büyütmek için tıkla"
      >
        <img
          src={item.previewUrl}
          alt={item.name}
          className="w-full h-full object-cover transition-transform duration-200 group-hover/thumb:scale-110"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
          <Eye size={18} className="text-white drop-shadow" />
        </div>
      </div>

      {/* ─── File Details ─── */}
      <div className="flex-1 min-w-0 pr-2">
        <div className="flex items-center gap-2">
          <FileImage size={15} className="text-violet-400 flex-shrink-0" />
          <h4
            className="text-sm font-semibold text-white truncate max-w-[280px] sm:max-w-[360px]"
            title={item.name}
          >
            {item.name}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[var(--text-secondary)]">
          <span className="px-2 py-0.5 rounded-md bg-white/5 font-mono text-[11px] text-zinc-300">
            {formatBytes(item.size)}
          </span>
          <span className="text-[var(--text-secondary)]/50">•</span>
          <span className="font-mono text-[11px] text-emerald-400/90">
            {item.width} × {item.height} px
          </span>
          {ratioText && (
            <>
              <span className="text-[var(--text-secondary)]/50">•</span>
              <span className="px-1.5 py-0.5 rounded bg-violet-950/60 border border-violet-500/20 text-violet-300 text-[10px] font-mono">
                {ratioText}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ─── Action Controls ─── */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        <button
          onClick={() => onMoveUp(index)}
          disabled={isFirst}
          title={isFirst ? 'İlk sırada' : 'Yukarı taşı'}
          className={`p-2 rounded-xl transition-all ${
            isFirst
              ? 'opacity-25 cursor-not-allowed text-[var(--text-secondary)]'
              : 'hover:bg-violet-600/20 text-[var(--text-secondary)] hover:text-violet-300 active:scale-95'
          }`}
        >
          <ArrowUp size={16} />
        </button>

        <button
          onClick={() => onMoveDown(index)}
          disabled={isLast}
          title={isLast ? 'Son sırada' : 'Aşağı taşı'}
          className={`p-2 rounded-xl transition-all ${
            isLast
              ? 'opacity-25 cursor-not-allowed text-[var(--text-secondary)]'
              : 'hover:bg-violet-600/20 text-[var(--text-secondary)] hover:text-violet-300 active:scale-95'
          }`}
        >
          <ArrowDown size={16} />
        </button>

        <button
          onClick={() => onRemove(item.id)}
          title="Listeden Çıkar"
          className="p-2 rounded-xl text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/15 transition-all active:scale-95"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
};
