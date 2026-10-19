import type { FC } from 'react';
import {
  Download,
  Trash2,
  Eye,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import type { ImageItem, TargetFormat, ConverterSettings } from './types';
import { formatBytes } from './utils';

interface ImageCardProps {
  item: ImageItem;
  globalSettings: ConverterSettings;
  onRemove: (id: string) => void;
  onPreview: (item: ImageItem) => void;
  onDownloadSingle: (item: ImageItem) => void;
  onChangeFormat: (id: string, format: TargetFormat) => void;
}

export const ImageCard: FC<ImageCardProps> = ({
  item,
  globalSettings,
  onRemove,
  onPreview,
  onDownloadSingle,
  onChangeFormat,
}) => {
  const currentFormat = item.customFormat || globalSettings.targetFormat;
  const originalExt = item.name.split('.').pop()?.toUpperCase() || 'IMG';

  // Calculate savings percentage
  let savingsPercent: number | null = null;
  if (item.convertedSize && item.originalSize) {
    savingsPercent = Math.round(
      ((item.originalSize - item.convertedSize) / item.originalSize) * 100
    );
  }

  return (
    <div className="group relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-violet-500/40 transition-all shadow-md hover:shadow-lg">
      {/* ─── Left: Thumbnail & Original Info ─── */}
      <div className="flex items-center gap-3.5 min-w-0 w-full sm:w-auto">
        {/* Thumbnail Preview */}
        <div
          onClick={() => onPreview(item)}
          className="relative group/thumb w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 rounded-xl overflow-hidden bg-black/40 border border-white/10 cursor-pointer shadow-inner flex items-center justify-center"
          title="Büyük boyutta incele"
        >
          <img
            src={item.convertedUrl || item.previewUrl}
            alt={item.name}
            className="w-full h-full object-cover transition-transform duration-200 group-hover/thumb:scale-110"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
            <Eye size={18} className="text-white drop-shadow" />
          </div>
        </div>

        {/* File Name & Original Metadata */}
        <div className="flex-1 min-w-0 pr-2">
          <div className="flex items-center gap-2">
            <ImageIcon size={14} className="text-violet-400 flex-shrink-0" />
            <h4
              className="text-xs sm:text-sm font-semibold text-white truncate max-w-[200px] sm:max-w-[260px] md:max-w-[320px]"
              title={item.name}
            >
              {item.name}
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[var(--text-secondary)]">
            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] text-zinc-300">
              {originalExt}
            </span>
            <span className="font-mono text-[11px] text-zinc-300">
              {formatBytes(item.originalSize)}
            </span>
            <span className="text-[var(--text-secondary)]/50">•</span>
            <span className="font-mono text-[11px] text-zinc-400">
              {item.width} × {item.height}
            </span>
          </div>
        </div>
      </div>

      {/* ─── Center: Conversion & Optimization Status ─── */}
      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start border-t sm:border-t-0 pt-3 sm:pt-0 border-white/5">
        <div className="hidden md:flex items-center text-zinc-600">
          <ArrowRight size={16} />
        </div>

        {/* Converted Stats & Format Override */}
        <div className="flex items-center gap-2.5">
          {/* Format selector pill */}
          <select
            value={currentFormat}
            onChange={(e) => onChangeFormat(item.id, e.target.value as TargetFormat)}
            className="bg-black/30 border border-white/10 hover:border-violet-500/50 rounded-lg px-2 py-1 text-xs font-semibold text-violet-300 outline-none cursor-pointer uppercase transition-colors"
          >
            <option value="webp">WEBP</option>
            <option value="jpeg">JPG</option>
            <option value="png">PNG</option>
          </select>

          {item.isConverting ? (
            <div className="flex items-center gap-1.5 text-xs text-violet-400">
              <Loader2 size={13} className="animate-spin" />
              <span>Dönüştürülüyor...</span>
            </div>
          ) : item.convertedSize ? (
            <div className="flex items-center gap-2">
              <div className="flex flex-col text-right sm:text-left">
                <span className="text-xs font-bold font-mono text-white">
                  {formatBytes(item.convertedSize)}
                </span>
                {item.convertedWidth && item.convertedHeight && (
                  <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                    {item.convertedWidth} × {item.convertedHeight}
                  </span>
                )}
              </div>

              {/* Savings Badge */}
              {savingsPercent !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                    savingsPercent > 0
                      ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                      : savingsPercent === 0
                      ? 'bg-zinc-800 text-zinc-400'
                      : 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
                  }`}
                >
                  {savingsPercent > 0 ? `-${savingsPercent}%` : `${savingsPercent}%`}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-[var(--text-secondary)] italic">
              Hazır
            </span>
          )}
        </div>

        {/* ─── Right: Actions ─── */}
        <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
          <button
            type="button"
            onClick={() => onDownloadSingle(item)}
            disabled={item.isConverting}
            title="Dönüştürülmüş Görseli İndir"
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-violet-600/15 hover:bg-violet-600 text-violet-300 hover:text-white border border-violet-500/25 hover:border-violet-500 text-xs font-medium transition-all active:scale-95 disabled:opacity-40"
          >
            {item.isConverting ? (
              <Loader2 size={13} className="animate-spin" />
            ) : item.convertedSize ? (
              <CheckCircle2 size={13} className="text-emerald-400" />
            ) : (
              <Download size={13} />
            )}
            <span>İndir</span>
          </button>

          <button
            type="button"
            onClick={() => onRemove(item.id)}
            title="Listeden Çıkar"
            className="p-1.5 rounded-xl text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/15 transition-all active:scale-95"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
