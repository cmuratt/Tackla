import type { FC, ChangeEvent } from 'react';
import {
  Archive,
  Sliders,
  Loader2,
  Maximize2,
  TrendingDown,
  Layers,
} from 'lucide-react';
import type { ConverterSettings, TargetFormat, MaxDimension } from './types';
import { formatBytes } from './utils';
import { t } from '../../../i18n';

interface ConverterSettingsPanelProps {
  settings: ConverterSettings;
  onUpdateSettings: (patch: Partial<ConverterSettings>) => void;
  fileCount: number;
  totalOriginalSize: number;
  totalConvertedSize: number;
  isProcessing: boolean;
  progressPercent: number;
  progressStatus: string;
  onExportAllZip: () => void;
}

export const ConverterSettingsPanel: FC<ConverterSettingsPanelProps> = ({
  settings,
  onUpdateSettings,
  fileCount,
  totalOriginalSize,
  totalConvertedSize,
  isProcessing,
  progressPercent,
  progressStatus,
  onExportAllZip,
}) => {
  const isLossless = settings.targetFormat === 'png';

  const handleQualityChange = (e: ChangeEvent<HTMLInputElement>) => {
    onUpdateSettings({ quality: Number(e.target.value) });
  };

  const totalSavedBytes = totalOriginalSize - totalConvertedSize;
  const savingsPercent =
    totalOriginalSize > 0 && totalConvertedSize > 0
      ? Math.round((totalSavedBytes / totalOriginalSize) * 100)
      : 0;

  return (
    <div className="surface flex flex-col gap-5 p-5 sticky top-24">
      {/* ─── Panel Header ─── */}
      <div className="flex items-center justify-between border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <div className="text-muted">
            <Sliders size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">{t('Dönüştürme Ayarları')}</h3>
            <p className="text-xs text-muted">
              {t('Format, kalite ve boyut optimizasyonu')}
            </p>
          </div>
        </div>

        <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium bg-sunken text-muted">
          {t('{0} Görsel', fileCount)}
        </span>
      </div>

      {/* ─── 1. Target Format ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Layers size={14} className="text-muted" />
            {t('Hedef Format')}
          </span>
          <span className="text-xs text-good font-normal">
            {settings.targetFormat === 'webp' && t('Önerilen: En iyi sıkıştırma')}
            {settings.targetFormat === 'jpeg' && t('Geniş uyumluluk')}
            {settings.targetFormat === 'png' && t('Kayıpsız kalite')}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 'webp', label: 'WEBP', badge: t('Popüler') },
              { id: 'jpeg', label: 'JPG', badge: '' },
              { id: 'png', label: 'PNG', badge: '' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing}
              onClick={() => onUpdateSettings({ targetFormat: item.id as TargetFormat })}
              className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors relative ${
                settings.targetFormat === item.id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
              {item.badge && settings.targetFormat !== item.id && (
                <span className="absolute -top-1.5 -right-1 px-1 py-0.2 bg-good-soft text-good border border-good/40 text-[8px] font-semibold rounded-full">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 2. Quality Slider ─── */}
      <div className="flex flex-col gap-2 p-3.5 rounded-lg bg-sunken border border-line">
        <div className="flex items-center justify-between text-xs">
          <span className="text-ink font-semibold flex items-center gap-1.5">
            {t('Sıkıştırma Kalitesi')}
          </span>
          <span className="font-mono text-ink font-semibold">
            {t('%{0}', settings.quality)}
          </span>
        </div>

        <input
          type="range"
          min="10"
          max="100"
          step="5"
          disabled={isProcessing || isLossless}
          value={settings.quality}
          onChange={handleQualityChange}
          className="w-full accent-ink cursor-pointer disabled:opacity-30"
        />

        <div className="flex items-center justify-between text-xs text-muted">
          <span>{t('Yüksek Sıkıştırma (%10)')}</span>
          <span>{t('Kayıpsız Benzeri (%100)')}</span>
        </div>

        {isLossless && (
          <p className="text-xs text-warn italic mt-0.5">
            {t('PNG formatı kayıpsızdır, kalite ayarı WebP ve JPEG formatlarında etkilidir.')}
          </p>
        )}
      </div>

      {/* ─── Hedef dosya boyutu ─── */}
      <div>
        <label htmlFor="target-kb" className="text-sm font-semibold">
          {t('En fazla dosya boyutu')}
        </label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {[0, 100, 200, 500, 1000].map((kb) => (
            <button
              key={kb}
              type="button"
              aria-pressed={settings.targetKB === kb}
              onClick={() => onUpdateSettings({ targetKB: kb })}
              className="rounded-md bg-sunken px-2.5 py-1.5 text-sm text-muted hover:text-ink aria-pressed:bg-ink aria-pressed:text-paper"
            >
              {kb === 0 ? t('Sınırsız') : kb === 1000 ? '1 MB' : `${kb} KB`}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2 text-sm">
          <input
            id="target-kb"
            type="number"
            min={0}
            step={10}
            inputMode="numeric"
            value={settings.targetKB || ''}
            placeholder={t('Özel')}
            onChange={(e) => onUpdateSettings({ targetKB: Math.max(0, Number(e.target.value) || 0) })}
            className="input-base w-28"
          />
          KB
        </div>
        {settings.targetKB > 0 && (
          <p className="mt-2 text-sm text-muted">{t('Kalite düşürülür, yetmezse görsel de küçültülür.')}</p>
        )}
      </div>

      {/* ─── 3. Max Resolution / Resize Limit ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Maximize2 size={14} className="text-muted" />
            {t('Maksimum Çözünürlük Sınırı')}
          </span>
          <span className="text-xs text-muted font-normal">
            {t('En/boy oranı korunur')}
          </span>
        </label>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 0, label: t('Orijinal Boyut') },
              { id: 1920, label: '1920 px (FHD)' },
              { id: 1280, label: '1280 px (HD)' },
              { id: 800, label: '800 px (Web)' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing}
              onClick={() => onUpdateSettings({ maxDimension: item.id as MaxDimension })}
              className={`py-2 px-2 rounded-md text-xs font-medium transition-colors text-center ${
                settings.maxDimension === item.id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Real-time Size & Savings Summary ─── */}
      {fileCount > 0 && totalConvertedSize > 0 && (
        <div className="p-3.5 rounded-lg bg-sunken border border-line flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted">{t('Orijinal Toplam:')}</span>
            <span className="font-mono text-ink">{formatBytes(totalOriginalSize)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">{t('Optimize Toplam:')}</span>
            <span className="font-mono font-semibold text-ink">
              {formatBytes(totalConvertedSize)}
            </span>
          </div>

          {savingsPercent > 0 && (
            <div className="flex items-center justify-between pt-2 border-t border-line text-good font-semibold">
              <span className="flex items-center gap-1 text-xs">
                <TrendingDown size={14} />
                {t('Kazanılan Alan:')}
              </span>
              <span className="font-mono">
                {formatBytes(totalSavedBytes)} (-{t('%{0}', savingsPercent)})
              </span>
            </div>
          )}
        </div>
      )}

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

      {/* ─── Batch ZIP Download Button ─── */}
      <button
        type="button"
        disabled={fileCount === 0 || isProcessing}
        onClick={onExportAllZip}
        className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-lg font-semibold text-sm transition-colors ${
          fileCount === 0 || isProcessing
            ? 'opacity-40 cursor-not-allowed bg-sunken text-muted border border-line'
            : 'bg-enamel raised hover:bg-enamel-hover text-white'
        }`}
      >
        {isProcessing ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            <span>{t('Görseller İşleniyor...')}</span>
          </>
        ) : (
          <>
            <Archive size={18} />
            <span>{t('Tümünü Dönüştür ve İndir (ZIP)')}</span>
          </>
        )}
      </button>

      {fileCount === 0 && (
        <p className="text-xs text-center text-muted flex items-center justify-center gap-1">
          {t('Başlamak için sol taraftan görsel ekleyin')}
        </p>
      )}
    </div>
  );
};
