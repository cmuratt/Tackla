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
import { t } from '../../../i18n';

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
    <div className="surface group relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 hover:border-line-strong transition-colors">
      {/* ─── Left: Thumbnail & Original Info ─── */}
      <div className="flex items-center gap-3.5 min-w-0 w-full sm:w-auto">
        {/* Thumbnail Preview */}
        <div
          onClick={() => onPreview(item)}
          className="relative group/thumb w-16 h-16  flex-shrink-0 rounded-lg overflow-hidden bg-sunken border border-line cursor-pointer flex items-center justify-center"
          title={t('Büyük boyutta incele')}
        >
          <img
            src={item.convertedUrl || item.previewUrl}
            alt={item.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
            <Eye size={18} className="text-white" />
          </div>
        </div>

        {/* File Name & Original Metadata */}
        <div className="flex-1 min-w-0 pr-2">
          <div className="flex items-center gap-2">
            <ImageIcon size={14} className="text-muted flex-shrink-0" />
            <h4
              className="text-xs sm:text-sm font-semibold text-ink truncate max-w-[200px] sm:max-w-[260px] md:max-w-[320px]"
              title={item.name}
            >
              {item.name}
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted">
            <span className="px-1.5 py-0.5 rounded bg-sunken border border-line font-mono whitespace-nowrap text-xs text-ink">
              {originalExt}
            </span>
            <span className="font-mono whitespace-nowrap text-xs text-ink">
              {formatBytes(item.originalSize)}
            </span>
            <span className="text-muted">•</span>
            <span className="font-mono whitespace-nowrap text-xs text-muted">
              {item.width} × {item.height}
            </span>
          </div>
        </div>
      </div>

      {/* ─── Center: Conversion & Optimization Status ─── */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 w-full sm:w-auto sm:flex-nowrap justify-between sm:justify-start border-t sm:border-t-0 pt-3 sm:pt-0 border-line">
        <div className="hidden md:flex items-center text-muted">
          <ArrowRight size={16} />
        </div>

        {/* Converted Stats & Format Override */}
        <div className="flex items-center gap-2.5">
          {/* Format selector pill */}
          <select
            value={currentFormat}
            onChange={(e) => onChangeFormat(item.id, e.target.value as TargetFormat)}
            className="bg-sunken border border-line hover:border-line-strong rounded-md px-2 py-1 text-xs font-semibold text-ink outline-none cursor-pointer transition-colors"
          >
            <option value="webp">WEBP</option>
            <option value="jpeg">JPG</option>
            <option value="png">PNG</option>
          </select>

          {item.isConverting ? (
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <Loader2 size={13} className="animate-spin" />
              <span>{t('Dönüştürülüyor...')}</span>
            </div>
          ) : item.convertedSize ? (
            <div className="flex items-center gap-2">
              <div className="flex flex-col text-right sm:text-left">
                <span className="text-xs font-semibold font-mono whitespace-nowrap text-ink">
                  {formatBytes(item.convertedSize)}
                </span>
                {item.convertedWidth && item.convertedHeight && (
                  <span className="text-xs font-mono whitespace-nowrap text-muted">
                    {item.convertedWidth} × {item.convertedHeight}
                  </span>
                )}
              </div>

              {/* Savings Badge */}
              {savingsPercent !== null && savingsPercent !== 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold font-mono whitespace-nowrap ${
                    savingsPercent > 0
                      ? 'bg-good-soft border border-good/40 text-good'
                      : savingsPercent === 0
                      ? 'bg-sunken text-muted'
                      : 'bg-warn-soft border border-warn/40 text-warn'
                  }`}
                >
                  {savingsPercent > 0 ? `-${savingsPercent}%` : `+${-savingsPercent}%`}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-muted italic">
              {t('Hazır')}
            </span>
          )}
        </div>

        {/* ─── Right: Actions ─── */}
        <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
          <button
            type="button"
            onClick={() => onDownloadSingle(item)}
            disabled={item.isConverting}
            title={t('Dönüştürülmüş Görseli İndir')}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-sunken hover:bg-ink text-ink hover:text-paper border border-line-strong hover:border-line-strong text-xs font-medium transition-colors disabled:opacity-40"
          >
            {item.isConverting ? (
              <Loader2 size={13} className="animate-spin" />
            ) : item.convertedSize ? (
              <CheckCircle2 size={13} className="text-good" />
            ) : (
              <Download size={13} />
            )}
            <span>{t('İndir')}</span>
          </button>

          <button
            type="button"
            onClick={() => onRemove(item.id)}
            title={t('Listeden Çıkar')}
            className="p-1.5 rounded-lg text-muted transition-colors hover:text-bad"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
