import type { FC, ChangeEvent } from 'react';
import {
  Archive,
  Image,
  Sliders,
  Loader2,
  CheckSquare,
  Square,
  ZoomIn,
} from 'lucide-react';
import type { ExportSettings, ImageFormat, ImageScale } from './types';
import { t } from '../../../i18n';

interface PdfToImageSettingsPanelProps {
  settings: ExportSettings;
  onUpdateSettings: (patch: Partial<ExportSettings>) => void;
  selectedCount: number;
  totalCount: number;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  isProcessing: boolean;
  progressPercent: number;
  progressStatus: string;
  onExportZip: () => void;
}

export const PdfToImageSettingsPanel: FC<PdfToImageSettingsPanelProps> = ({
  settings,
  onUpdateSettings,
  selectedCount,
  totalCount,
  onSelectAll,
  onDeselectAll,
  isProcessing,
  progressPercent,
  progressStatus,
  onExportZip,
}) => {
  const isJpeg = settings.format === 'jpeg';

  const handleQualityChange = (e: ChangeEvent<HTMLInputElement>) => {
    onUpdateSettings({ quality: Number(e.target.value) });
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
            <h3 className="text-sm font-semibold text-ink">{t('Dışa Aktarma Ayarları')}</h3>
            <p className="text-xs text-muted">
              {t('Görsel formatı ve kalite seçenekleri')}
            </p>
          </div>
        </div>

        <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium bg-sunken text-muted">
          {t('{0} / {1} Sayfa', selectedCount, totalCount)}
        </span>
      </div>

      {/* ─── Quick Selection Controls ─── */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isProcessing || selectedCount === totalCount}
          onClick={onSelectAll}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-sunken hover:bg-line border border-line text-xs font-medium text-ink hover:text-ink transition-colors disabled:opacity-40"
        >
          <CheckSquare size={14} className="text-muted" />
          <span>{t('Tümünü Seç')}</span>
        </button>

        <button
          type="button"
          disabled={isProcessing || selectedCount === 0}
          onClick={onDeselectAll}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-sunken hover:bg-line border border-line text-xs font-medium text-ink hover:text-ink transition-colors disabled:opacity-40"
        >
          <Square size={14} className="text-muted" />
          <span>{t('Seçimi Kaldır')}</span>
        </button>
      </div>

      {/* ─── 1. Format Selection ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Image size={14} className="text-muted" />
            {t('Görsel Formatı')}
          </span>
          <span className="text-xs text-muted font-normal">
            {settings.format === 'png' ? t('Kayıpsız & Saydam') : t('Sıkıştırılmış')}
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ format: 'png' as ImageFormat })}
            className={`flex flex-col items-start p-2.5 rounded-lg border transition-colors text-left ${
              settings.format === 'png'
                ? 'bg-sunken border-ink text-ink'
                : 'bg-sunken border-line text-muted hover:text-ink hover:border-line-strong'
            }`}
          >
            <span className="text-xs font-semibold">PNG</span>
            <span className="text-xs text-muted mt-0.5">
              {t('Net metinler & grafikler')}
            </span>
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ format: 'jpeg' as ImageFormat })}
            className={`flex flex-col items-start p-2.5 rounded-lg border transition-colors text-left ${
              settings.format === 'jpeg'
                ? 'bg-sunken border-ink text-ink'
                : 'bg-sunken border-line text-muted hover:text-ink hover:border-line-strong'
            }`}
          >
            <span className="text-xs font-semibold">JPEG</span>
            <span className="text-xs text-muted mt-0.5">
              {t('Küçük dosya boyutu')}
            </span>
          </button>
        </div>
      </div>

      {/* ─── 2. JPEG Quality Slider (if JPEG is selected) ─── */}
      {isJpeg && (
        <div className="flex flex-col gap-2 p-3 rounded-lg bg-sunken border border-line">
          <div className="flex items-center justify-between text-xs">
            <span className="text-ink font-medium">{t('JPEG Kalitesi')}</span>
            <span className="font-mono text-ink font-semibold">
              {t('%{0}', settings.quality)}
            </span>
          </div>

          <input
            type="range"
            min="50"
            max="100"
            step="5"
            disabled={isProcessing}
            value={settings.quality}
            onChange={handleQualityChange}
            className="w-full accent-ink cursor-pointer"
          />

          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t('Düşük Boyut (%50)')}</span>
            <span>{t('Maksimum (%100)')}</span>
          </div>
        </div>
      )}

      {/* ─── 3. Resolution / Scale ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <ZoomIn size={14} className="text-muted" />
            {t('Çözünürlük / Ölçek')}
          </span>
          <span className="text-xs text-muted font-normal">
            {settings.scale === 1 && t('Standart ~72 DPI')}
            {settings.scale === 1.5 && t('Net ~108 DPI')}
            {settings.scale === 2 && t('Yüksek ~300 DPI')}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 1, label: t('1x Standart') },
              { id: 1.5, label: t('1.5x Net') },
              { id: 2, label: '2x HD' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing}
              onClick={() => onUpdateSettings({ scale: item.id as ImageScale })}
              className={`py-2 px-1 rounded-md text-xs font-medium transition-colors text-center ${
                settings.scale === item.id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Progress Bar ─── */}
      {isProcessing && (
        <div className="flex flex-col gap-1.5 p-3 rounded-lg bg-sunken border border-line-strong">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-ink flex items-center gap-1.5 truncate max-w-[200px]">
              <Loader2 size={13} className="animate-spin text-muted flex-shrink-0" />
              <span className="truncate">{progressStatus || t('İşleniyor...')}</span>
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

      {/* ─── Export ZIP Button ─── */}
      <button
        type="button"
        disabled={selectedCount === 0 || isProcessing}
        onClick={onExportZip}
        className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-lg font-semibold text-sm transition-colors ${
          selectedCount === 0 || isProcessing
            ? 'opacity-40 cursor-not-allowed bg-sunken text-muted border border-line'
            : 'bg-enamel raised hover:bg-enamel-hover text-white'
        }`}
      >
        {isProcessing ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            <span>{t('Görseller Hazırlanıyor...')}</span>
          </>
        ) : (
          <>
            <Archive size={18} />
            <span>
              {selectedCount > 0
                ? selectedCount === 1
                  ? t('Sayfayı İndir')
                  : t('{0} Sayfayı İndir (ZIP)', selectedCount)
                : t('Sayfa Seçiniz')}
            </span>
          </>
        )}
      </button>

      {totalCount > 0 && selectedCount === 0 && (
        <p className="text-xs text-center text-warn flex items-center justify-center gap-1">
          {t('İndirmek istediğiniz sayfaları işaretleyin')}
        </p>
      )}
    </div>
  );
};
