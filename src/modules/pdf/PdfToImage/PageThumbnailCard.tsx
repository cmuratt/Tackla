import { useState, type FC } from 'react';
import {
  Download,
  Eye,
  Check,
  Loader2,
  FileText,
} from 'lucide-react';
import type { PdfPageInfo, ExportSettings } from './types';

interface PageThumbnailCardProps {
  page: PdfPageInfo;
  settings: ExportSettings;
  onToggleSelect: (pageNumber: number) => void;
  onDownloadSingle: (pageNumber: number) => Promise<void>;
  onPreview: (page: PdfPageInfo) => void;
  isProcessing: boolean;
}

export const PageThumbnailCard: FC<PageThumbnailCardProps> = ({
  page,
  settings,
  onToggleSelect,
  onDownloadSingle,
  onPreview,
  isProcessing,
}) => {
  const [isDownloadingThis, setIsDownloadingThis] = useState(false);

  const handleDownloadClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isProcessing || isDownloadingThis) return;
    setIsDownloadingThis(true);
    try {
      await onDownloadSingle(page.pageNumber);
    } finally {
      setIsDownloadingThis(false);
    }
  };

  return (
    <div
      onClick={() => onToggleSelect(page.pageNumber)}
      className={`group relative flex flex-col rounded-2xl border transition-all cursor-pointer overflow-hidden bg-[var(--bg-card)] shadow-md hover:shadow-xl ${
        page.isSelected
          ? 'border-violet-500 ring-2 ring-violet-500/30'
          : 'border-[var(--border-subtle)] hover:border-violet-500/40'
      }`}
    >
      {/* ─── Top Floating Badges ─── */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
        {/* Custom Checkbox */}
        <div
          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all shadow-md ${
            page.isSelected
              ? 'bg-violet-600 text-white border border-violet-400'
              : 'bg-black/60 border border-white/20 text-transparent hover:border-white/40'
          }`}
        >
          <Check size={14} className={page.isSelected ? 'opacity-100' : 'opacity-0'} />
        </div>

        {/* Page Number Pill */}
        <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-md border border-white/10 text-[11px] font-mono font-semibold text-white shadow-md">
          Sayfa {page.pageNumber}
        </span>
      </div>

      {/* ─── Quick Actions on Hover (Top Right) ─── */}
      <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPreview(page);
          }}
          title="Büyük Boyutta İncele"
          className="p-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/20 text-white hover:bg-violet-600 hover:border-violet-500 transition-all shadow-md"
        >
          <Eye size={14} />
        </button>

        <button
          type="button"
          disabled={isProcessing || isDownloadingThis}
          onClick={handleDownloadClick}
          title={`Bu Sayfayı İndir (${settings.format.toUpperCase()})`}
          className="p-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/20 text-white hover:bg-emerald-600 hover:border-emerald-500 transition-all shadow-md disabled:opacity-50"
        >
          {isDownloadingThis ? (
            <Loader2 size={14} className="animate-spin text-emerald-400" />
          ) : (
            <Download size={14} />
          )}
        </button>
      </div>

      {/* ─── Thumbnail Image Container ─── */}
      <div className="relative aspect-[3/4] w-full bg-black/40 flex items-center justify-center overflow-hidden p-2">
        {page.isLoadingThumbnail ? (
          <div className="flex flex-col items-center justify-center gap-2 text-[var(--text-secondary)]">
            <Loader2 size={24} className="animate-spin text-violet-400" />
            <span className="text-[11px]">Sayfa yükleniyor...</span>
          </div>
        ) : page.thumbnailUrl ? (
          <img
            src={page.thumbnailUrl}
            alt={`Sayfa ${page.pageNumber}`}
            className="w-full h-full object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.02]"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 text-[var(--text-secondary)]">
            <FileText size={28} className="text-zinc-600" />
            <span className="text-[11px]">Önizleme yok</span>
          </div>
        )}
      </div>

      {/* ─── Card Footer ─── */}
      <div className="flex items-center justify-between p-2.5 px-3 border-t border-white/5 bg-black/20 text-xs">
        <span className="text-[11px] font-mono text-[var(--text-secondary)]">
          {page.width} × {page.height} pt
        </span>

        <button
          type="button"
          disabled={isProcessing || isDownloadingThis}
          onClick={handleDownloadClick}
          className="flex items-center gap-1 text-[11px] font-medium text-violet-400 hover:text-violet-300 transition-colors disabled:opacity-50"
        >
          {isDownloadingThis ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <Download size={12} />
          )}
          <span>İndir</span>
        </button>
      </div>
    </div>
  );
};
