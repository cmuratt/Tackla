import type { FC, ChangeEvent } from 'react';
import {
  FileText,
  Compass,
  Maximize2,
  Minimize2,
  Download,
  Loader2,
  FileCheck,
  Sliders,
} from 'lucide-react';
import type { PdfSettings, PageSize, PageOrientation, PageMargin, ImageFit } from './types';
import { formatBytes } from './utils';

interface PdfSettingsPanelProps {
  settings: PdfSettings;
  onUpdateSettings: (patch: Partial<PdfSettings>) => void;
  isProcessing: boolean;
  progressPercent: number;
  progressStatus: string;
  fileCount: number;
  totalSize: number;
  onGenerate: () => void;
}

export const PdfSettingsPanel: FC<PdfSettingsPanelProps> = ({
  settings,
  onUpdateSettings,
  isProcessing,
  progressPercent,
  progressStatus,
  fileCount,
  totalSize,
  onGenerate,
}) => {
  const isFitPage = settings.pageSize === 'fit';

  const handleFileNameChange = (e: ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.trim();
    if (!val) {
      val = 'tackla-converted';
    }
    // Remove invalid characters for filenames
    val = val.replace(/[/\\?%*:|"<>]/g, '');
    onUpdateSettings({ fileName: val });
  };

  return (
    <div className="surface flex flex-col gap-5 p-5 sticky top-24">
      {/* ─── Panel Header ─── */}
      <div className="flex items-center justify-between border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <div className="text-muted">
            <Sliders size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">PDF Sayfa Ayarları</h3>
            <p className="text-xs text-muted">
              Çıktı formatı ve yerleşim tercihleri
            </p>
          </div>
        </div>

        <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium bg-sunken text-muted">
          {fileCount} Görsel
        </span>
      </div>

      {/* ─── 1. Page Size ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <FileText size={14} className="text-muted" />
            Sayfa Boyutu
          </span>
          <span className="text-xs text-muted font-normal">
            {settings.pageSize === 'a4' && '210 × 297 mm'}
            {settings.pageSize === 'letter' && '216 × 279 mm'}
            {settings.pageSize === 'fit' && 'Orijinal Boyut'}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 'a4', label: 'A4' },
              { id: 'letter', label: 'Letter' },
              { id: 'fit', label: 'Uydur' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing}
              onClick={() => onUpdateSettings({ pageSize: item.id as PageSize })}
              className={`py-2 px-2 rounded-md text-xs font-medium transition-colors ${
                settings.pageSize === item.id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 2. Page Orientation ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Compass size={14} className="text-muted" />
            Sayfa Yönü
          </span>
          {isFitPage && (
            <span className="text-xs text-warn font-normal">
              Görsele göre kilitli
            </span>
          )}
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 'portrait', label: 'Dikey' },
              { id: 'landscape', label: 'Yatay' },
              { id: 'auto', label: 'Otomatik' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing || isFitPage}
              onClick={() => onUpdateSettings({ orientation: item.id as PageOrientation })}
              className={`py-2 px-2 rounded-md text-xs font-medium transition-colors ${
                isFitPage
                  ? 'opacity-40 cursor-not-allowed text-muted'
                  : settings.orientation === item.id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 3. Margins ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Minimize2 size={14} className="text-muted" />
            Kenar Boşluğu (Margin)
          </span>
          <span className="text-xs text-muted font-normal">
            {settings.margin === 'none' && '0 mm'}
            {settings.margin === 'small' && '5 mm'}
            {settings.margin === 'normal' && '10 mm'}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 'none', label: '0 mm' },
              { id: 'small', label: '5 mm' },
              { id: 'normal', label: '10 mm' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing}
              onClick={() => onUpdateSettings({ margin: item.id as PageMargin })}
              className={`py-2 px-2 rounded-md text-xs font-medium transition-colors ${
                settings.margin === item.id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 4. Image Fit / Alignment ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Maximize2 size={14} className="text-muted" />
            Görsel Yerleşimi
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ imageFit: 'contain' as ImageFit })}
            className={`flex flex-col items-start p-2.5 rounded-lg border transition-colors text-left ${
              settings.imageFit === 'contain'
                ? 'bg-sunken border-ink text-ink'
                : 'bg-sunken border-line text-muted hover:text-ink hover:border-line-strong'
            }`}
          >
            <span className="text-xs font-semibold">Sayfaya Sığdır</span>
            <span className="text-xs text-muted mt-0.5">
              En/boy oranını korur
            </span>
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ imageFit: 'fill' as ImageFit })}
            className={`flex flex-col items-start p-2.5 rounded-lg border transition-colors text-left ${
              settings.imageFit === 'fill'
                ? 'bg-sunken border-ink text-ink'
                : 'bg-sunken border-line text-muted hover:text-ink hover:border-line-strong'
            }`}
          >
            <span className="text-xs font-semibold">Sayfayı Doldur</span>
            <span className="text-xs text-muted mt-0.5">
              Alanı tamamen kaplar
            </span>
          </button>
        </div>
      </div>

      {/* ─── 5. Output Filename ─── */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
          <FileCheck size={14} className="text-muted" />
          Çıktı Dosya Adı
        </label>

        <div className="relative flex items-center">
          <input
            type="text"
            disabled={isProcessing}
            value={settings.fileName.replace(/\.pdf$/i, '')}
            onChange={handleFileNameChange}
            placeholder="tackla-converted"
            className="w-full bg-sunken border border-line focus:border-ink rounded-lg px-3.5 py-2 text-xs font-mono text-ink placeholder-faint outline-none transition-colors pr-14"
          />
          <span className="absolute right-3 text-xs font-mono text-muted pointer-events-none select-none">
            .pdf
          </span>
        </div>
      </div>

      {/* ─── Stats Summary ─── */}
      <div className="p-3 rounded-lg bg-sunken border border-line flex items-center justify-between text-xs text-muted">
        <div>
          <span className="block text-xs text-muted">
            Toplam Veri
          </span>
          <span className="font-semibold text-ink">{formatBytes(totalSize)}</span>
        </div>
        <div className="text-right">
          <span className="block text-xs text-muted">
            Oluşacak Sayfa
          </span>
          <span className="font-semibold text-ink">{fileCount} Sayfa</span>
        </div>
      </div>

      {/* ─── Progress Bar ─── */}
      {isProcessing && (
        <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-sunken border border-line-strong">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-ink flex items-center gap-1.5">
              <Loader2 size={13} className="animate-spin text-muted" />
              {progressStatus || 'PDF oluşturuluyor...'}
            </span>
            <span className="font-mono text-ink">{progressPercent}%</span>
          </div>

          <div className="w-full h-2 rounded-full bg-sunken overflow-hidden p-0.5 border border-line-strong">
            <div
              className="h-full rounded-full bg-enamel transition-colors"
              style={{ width: `${Math.max(5, progressPercent)}%` }}
            />
          </div>
        </div>
      )}

      {/* ─── Action Button ─── */}
      <button
        type="button"
        disabled={fileCount === 0 || isProcessing}
        onClick={onGenerate}
        className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-lg font-semibold text-sm transition-colors ${
          fileCount === 0 || isProcessing
            ? 'opacity-40 cursor-not-allowed bg-sunken text-muted border border-line'
            : 'bg-enamel raised hover:bg-enamel-hover text-white'
        }`}
      >
        {isProcessing ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            <span>PDF Oluşturuluyor...</span>
          </>
        ) : (
          <>
            <Download size={18} />
            <span>PDF Oluştur ve İndir</span>
          </>
        )}
      </button>

      {fileCount === 0 && (
        <p className="text-xs text-center text-muted flex items-center justify-center gap-1">
          Başlamak için sol taraftan görsel ekleyin
        </p>
      )}
    </div>
  );
};
