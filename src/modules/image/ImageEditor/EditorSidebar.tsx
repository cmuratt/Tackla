import type { FC, ChangeEvent } from 'react';
import {
  Crop,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Link2,
  Unlink2,
  Download,
  Undo2,
  Sliders,
  Maximize2,
  Layers,
} from 'lucide-react';
import type { EditorSettings, AspectRatioOption, OutputFormat, OriginalImageInfo } from './types';
import { formatBytes } from './utils';
import { Slider } from '../../../components/common/Slider';
import { t } from '../../../i18n';
import { NO_ADJUSTMENTS } from './utils';

interface EditorSidebarProps {
  imageInfo: OriginalImageInfo;
  /** Kırpma varsa kırpılan alanın, yoksa görselin gerçek boyutu */
  sourceWidth: number;
  sourceHeight: number;
  settings: EditorSettings;
  onUpdateSettings: (patch: Partial<EditorSettings>) => void;
  onReset: () => void;
  /** Çoklu düzenlemede yok: kırpma her fotoğrafa indirirken uygulanır */
  onApplyCrop?: () => void;
  onClearCrop: () => void;
  hasActiveCrop: boolean;
  onDownload?: () => void;
  isProcessing: boolean;
}

export const EditorSidebar: FC<EditorSidebarProps> = ({
  imageInfo,
  sourceWidth,
  sourceHeight,
  settings,
  onUpdateSettings,
  onReset,
  onApplyCrop,
  onClearCrop,
  hasActiveCrop,
  onDownload,
  isProcessing,
}) => {
  // Handle Width change with aspect ratio lock
  const handleWidthChange = (e: ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(1, parseInt(e.target.value) || 1);
    if (settings.aspectLocked && settings.targetWidth > 0) {
      const ratio = settings.targetHeight / settings.targetWidth;
      onUpdateSettings({
        scalePercent: null,
        targetWidth: val,
        targetHeight: Math.max(1, Math.round(val * ratio)),
      });
    } else {
      onUpdateSettings({ scalePercent: null, targetWidth: val });
    }
  };

  // Handle Height change with aspect ratio lock
  const handleHeightChange = (e: ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(1, parseInt(e.target.value) || 1);
    if (settings.aspectLocked && settings.targetHeight > 0) {
      const ratio = settings.targetWidth / settings.targetHeight;
      onUpdateSettings({
        scalePercent: null,
        targetHeight: val,
        targetWidth: Math.max(1, Math.round(val * ratio)),
      });
    } else {
      onUpdateSettings({ scalePercent: null, targetHeight: val });
    }
  };

  // Quick percentage scaling
  const handleScalePercent = (percent: number) => {
    const baseW = sourceWidth;
    const baseH = sourceHeight;
    onUpdateSettings({
      scalePercent: percent,
      targetWidth: Math.round((baseW * percent) / 100),
      targetHeight: Math.round((baseH * percent) / 100),
    });
  };

  // Rotate handlers
  const handleRotateCw = () => {
    onUpdateSettings({ rotation: (settings.rotation + 90) % 360 });
  };

  const handleRotateCcw = () => {
    onUpdateSettings({ rotation: (settings.rotation - 90 + 360) % 360 });
  };

  const isRotated90 = settings.rotation === 90 || settings.rotation === 270;
  const currentOutputW = isRotated90 ? settings.targetHeight : settings.targetWidth;
  const currentOutputH = isRotated90 ? settings.targetWidth : settings.targetHeight;

  return (
    <div className="surface flex flex-col gap-5 p-5">
      {/* ─── Panel Header ─── */}
      <div className="flex items-center justify-between border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <div className="text-muted">
            <Sliders size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">{t('Düzenleme Araçları')}</h3>
            <p className="text-xs text-muted">
              {t('Kırp, boyutlandır ve yönlendir')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          title={t('Tüm düzenlemeleri sıfırla')}
          className="flex items-center gap-1 py-1 px-2.5 rounded-md bg-sunken hover:bg-line text-muted hover:text-ink border border-line text-xs font-medium transition-colors"
        >
          <Undo2 size={13} />
          <span>{t('Sıfırla')}</span>
        </button>
      </div>

      {/* ─── 1. Kırpma (Crop) Oranları ─── */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
            <Crop size={14} className="text-muted" />
            {t('Kırpma Oranı')}
          </label>
          {hasActiveCrop && (
            <button
              type="button"
              onClick={onClearCrop}
              className="text-xs text-bad hover:text-bad transition-colors"
            >
              {t('Kırpmayı Temizle')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 'free', label: t('Serbest') },
              { id: '1:1', label: '1:1' },
              { id: '16:9', label: '16:9' },
              { id: '4:3', label: '4:3' },
              { id: '9:16', label: '9:16' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onUpdateSettings({ aspectRatio: item.id as AspectRatioOption })}
              className={`py-1.5 px-1 rounded-md text-xs font-semibold transition-colors text-center ${
                settings.aspectRatio === item.id
                  ? 'bg-ink text-paper'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {hasActiveCrop && onApplyCrop && (
          <button
            type="button"
            onClick={onApplyCrop}
            className="w-full py-2 px-3 rounded-lg bg-sunken hover:bg-sunken text-ink border border-line-strong text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
          >
            <Crop size={13} />
            <span>{t('Kırpmayı Kes & Uygula')}</span>
          </button>
        )}
      </div>

      {/* ─── 2. Döndürme & Çevirme (Rotate & Flip) ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <RotateCw size={14} className="text-muted" />
            {t('Döndürme & Çevirme')}
          </span>
          <span className="text-xs font-mono text-ink font-semibold">
            {settings.rotation}°
          </span>
        </label>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={handleRotateCcw}
            title={t('90° Sola Döndür')}
            className="flex flex-col items-center justify-center gap-1 py-2 rounded-lg bg-sunken hover:bg-line border border-line hover:border-line-strong text-ink hover:text-ink transition-colors"
          >
            <RotateCcw size={16} />
            <span className="text-xs">-90°</span>
          </button>

          <button
            type="button"
            onClick={handleRotateCw}
            title={t('90° Sağa Döndür')}
            className="flex flex-col items-center justify-center gap-1 py-2 rounded-lg bg-sunken hover:bg-line border border-line hover:border-line-strong text-ink hover:text-ink transition-colors"
          >
            <RotateCw size={16} />
            <span className="text-xs">+90°</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ flipH: !settings.flipH })}
            title={t('Yatayda Çevir (Ayna)')}
            className={`flex flex-col items-center justify-center gap-1 py-2 rounded-lg border transition-colors ${
              settings.flipH
                ? 'bg-sunken border-ink text-ink'
                : 'bg-sunken hover:bg-line border-line hover:border-line-strong text-ink hover:text-ink'
            }`}
          >
            <FlipHorizontal size={16} />
            <span className="text-xs">{t('Yatay')}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ flipV: !settings.flipV })}
            title={t('Dikeyde Çevir')}
            className={`flex flex-col items-center justify-center gap-1 py-2 rounded-lg border transition-colors ${
              settings.flipV
                ? 'bg-sunken border-ink text-ink'
                : 'bg-sunken hover:bg-line border-line hover:border-line-strong text-ink hover:text-ink'
            }`}
          >
            <FlipVertical size={16} />
            <span className="text-xs">{t('Dikey')}</span>
          </button>
        </div>
      </div>

      {/* ─── Renk ve ışık ─── */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">{t('Işık ve renk')}</span>
          <button
            type="button"
            onClick={() => onUpdateSettings(NO_ADJUSTMENTS)}
            className="text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            {t('Sıfırla')}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              [t('Siyah beyaz'), { ...NO_ADJUSTMENTS, saturation: -100, contrast: 15 }],
              [t('Sepya'), { ...NO_ADJUSTMENTS, saturation: -80, warmth: 60 }],
              [t('Canlı'), { ...NO_ADJUSTMENTS, saturation: 35, contrast: 12 }],
            ] as const
          ).map(([label, preset]) => (
            <button key={label} type="button" onClick={() => onUpdateSettings(preset)} className="btn-ghost px-3 py-1.5 text-sm">
              {label}
            </button>
          ))}
        </div>
        {(
          [
            ['brightness', t('Parlaklık')],
            ['contrast', t('Kontrast')],
            ['saturation', t('Doygunluk')],
            ['warmth', t('Sıcaklık')],
          ] as const
        ).map(([key, label]) => (
          <Slider
            key={key}
            label={label}
            value={settings[key]}
            min={-100}
            max={100}
            onChange={(value) => onUpdateSettings({ [key]: value })}
          />
        ))}
      </div>

      {/* ─── 3. Yeniden Boyutlandırma (Resize) ─── */}
      <div className="flex flex-col gap-2.5 p-3.5 rounded-lg bg-sunken border border-line">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
            <Maximize2 size={14} className="text-muted" />
            {t('Piksel Boyutu (Resize)')}
          </label>

          <button
            type="button"
            onClick={() => onUpdateSettings({ aspectLocked: !settings.aspectLocked })}
            title={settings.aspectLocked ? t('Oran Kilidi Açık') : t('Oran Kilidi Kapalı')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold transition-colors ${
              settings.aspectLocked
                ? 'bg-sunken text-ink border border-line-strong'
                : 'bg-sunken text-muted border border-line hover:text-ink'
            }`}
          >
            {settings.aspectLocked ? <Link2 size={12} /> : <Unlink2 size={12} />}
            <span>{settings.aspectLocked ? t('Kilitli') : t('Serbest')}</span>
          </button>
        </div>

        {/* Inputs Width x Height */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted font-mono">{t('Genişlik (W)')}</span>
            <div className="relative flex items-center">
              <input
                type="number"
                min="10"
                max="10000"
                value={settings.targetWidth}
                onChange={handleWidthChange}
                className="w-full bg-sunken border border-line focus:border-ink rounded-lg px-2.5 py-1.5 text-xs font-mono text-ink outline-none"
              />
              <span className="absolute right-2 text-xs font-mono text-muted pointer-events-none">
                px
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted font-mono">{t('Yükseklik (H)')}</span>
            <div className="relative flex items-center">
              <input
                type="number"
                min="10"
                max="10000"
                value={settings.targetHeight}
                onChange={handleHeightChange}
                className="w-full bg-sunken border border-line focus:border-ink rounded-lg px-2.5 py-1.5 text-xs font-mono text-ink outline-none"
              />
              <span className="absolute right-2 text-xs font-mono text-muted pointer-events-none">
                px
              </span>
            </div>
          </div>
        </div>

        {/* Quick Percent Presets */}
        <div className="flex items-center gap-1.5 pt-1">
          <span className="text-xs text-muted font-medium mr-1">
            {t('Ölçek:')}
          </span>
          {[25, 50, 75, 100].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => handleScalePercent(pct)}
              className="flex-1 py-1 rounded-md bg-sunken hover:bg-line border border-line text-xs font-mono text-ink hover:text-ink transition-colors text-center"
            >
              {t('%{0}', pct)}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 4. Dışa Aktarma Formatı & Kalite ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-ink flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Layers size={14} className="text-muted" />
            {t('Çıktı Formatı')}
          </span>
          <span className="text-xs font-mono text-muted">
            {currentOutputW} × {currentOutputH} px
          </span>
        </label>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-sunken border border-line">
          {(
            [
              { id: 'original', label: t('Orijinal') },
              { id: 'png', label: 'PNG' },
              { id: 'jpeg', label: 'JPG' },
              { id: 'webp', label: 'WEBP' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onUpdateSettings({ outputFormat: item.id as OutputFormat })}
              className={`py-1.5 px-1 rounded-md text-xs font-medium transition-colors text-center ${
                settings.outputFormat === item.id
                  ? 'bg-ink text-paper font-semibold'
                  : 'text-muted hover:text-ink hover:bg-sunken'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {(settings.outputFormat === 'jpeg' || settings.outputFormat === 'webp') && (
          <div className="flex flex-col gap-1.5 mt-1 p-2.5 rounded-lg bg-sunken border border-line">
            <div className="flex items-center justify-between text-xs">
              <span className="text-xs text-muted">{t('Kalite:')}</span>
              <span className="font-mono text-ink font-semibold text-xs">
                {t('%{0}', settings.quality)}
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              step="5"
              value={settings.quality}
              onChange={(e) => onUpdateSettings({ quality: Number(e.target.value) })}
              className="w-full accent-ink cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* ─── 5. Download Button ─── */}
      {onDownload && (
        <button
          type="button"
          disabled={isProcessing}
          onClick={onDownload}
          className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-lg font-semibold text-sm transition-colors bg-enamel raised hover:bg-enamel-hover text-white"
        >
          <Download size={18} />
          <span>{t('Görseli İndir')}</span>
        </button>
      )}

      <div className="flex items-center justify-between text-xs text-muted px-1">
        <span>{t('Orijinal: {0}', formatBytes(imageInfo.size))}</span>
        <span className="text-good font-mono">
          {currentOutputW} × {currentOutputH} px
        </span>
      </div>
    </div>
  );
};
