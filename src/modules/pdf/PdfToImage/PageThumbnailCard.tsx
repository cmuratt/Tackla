import { useState, type FC } from 'react';
import {
  Download,
  Eye,
  Check,
  Loader2,
  FileText,
} from 'lucide-react';
import type { PdfPageInfo, ExportSettings } from './types';
import { t } from '../../../i18n';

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
      className={`group relative flex flex-col rounded-lg border transition-colors cursor-pointer overflow-hidden bg-panel ${
        page.isSelected
          ? 'border-ink ring-2 ring-ink'
          : 'border-line-strong hover:border-brand'
      }`}
    >
      {/* ─── Top Floating Badges ─── */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
        {/* Custom Checkbox */}
        <div
          className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${
            page.isSelected
              ? 'bg-ink text-paper border border-ink'
              : 'bg-panel border border-line-strong text-transparent'
          }`}
        >
          <Check size={14} className={page.isSelected ? 'opacity-100' : 'opacity-0'} />
        </div>

        {/* Page Number Pill */}
        <span className="px-2 py-0.5 rounded-md bg-panel border border-line text-xs font-medium">
          {t('Sayfa {0}', page.pageNumber)}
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
          title={t('Büyük Boyutta İncele')}
          className="p-1.5 rounded-md bg-panel border border-line text-ink hover:bg-sunken transition-colors"
        >
          <Eye size={14} />
        </button>

        <button
          type="button"
          disabled={isProcessing || isDownloadingThis}
          onClick={handleDownloadClick}
          title={t('Bu Sayfayı İndir ({0})', settings.format.toUpperCase())}
          className="hidden sm:block p-1.5 rounded-md bg-panel border border-line text-ink hover:bg-sunken transition-colors disabled:opacity-50"
        >
          {isDownloadingThis ? (
            <Loader2 size={14} className="animate-spin text-good" />
          ) : (
            <Download size={14} />
          )}
        </button>
      </div>

      {/* ─── Thumbnail Image Container ─── */}
      <div className="relative aspect-[3/4] w-full bg-sunken flex items-center justify-center overflow-hidden p-2">
        {page.isLoadingThumbnail ? (
          <div className="flex flex-col items-center justify-center gap-2 text-muted">
            <Loader2 size={24} className="animate-spin text-muted" />
            <span className="text-xs">{t('Sayfa yükleniyor...')}</span>
          </div>
        ) : page.thumbnailUrl ? (
          <img
            src={page.thumbnailUrl}
            alt={t('Sayfa {0}', page.pageNumber)}
            className="w-full h-full object-contain rounded-md"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 text-muted">
            <FileText size={28} className="text-muted" />
            <span className="text-xs">{t('Önizleme yok')}</span>
          </div>
        )}
      </div>

      {/* ─── Card Footer ─── */}
      <div className="flex items-center justify-between p-2.5 px-3 border-t border-line bg-sunken text-xs">
        <span className="text-xs font-mono text-muted">
          {page.width} × {page.height} pt
        </span>

        <button
          type="button"
          disabled={isProcessing || isDownloadingThis}
          onClick={handleDownloadClick}
          className="flex items-center gap-1 text-xs font-medium text-muted hover:text-ink transition-colors disabled:opacity-50"
        >
          {isDownloadingThis ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <Download size={12} />
          )}
          <span>{t('İndir')}</span>
        </button>
      </div>
    </div>
  );
};
