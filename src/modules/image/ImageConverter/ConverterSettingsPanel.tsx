import type { FC, ChangeEvent } from 'react';
import {
  Archive,
  Sliders,
  Sparkles,
  Loader2,
  Maximize2,
  TrendingDown,
  Layers,
} from 'lucide-react';
import type { ConverterSettings, TargetFormat, MaxDimension } from './types';
import { formatBytes } from './utils';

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
    <div className="flex flex-col gap-5 p-5 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl sticky top-24">
      {/* ─── Panel Header ─── */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-violet-600/15 border border-violet-500/25 text-violet-400">
            <Sliders size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Dönüştürme Ayarları</h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Format, kalite ve boyut optimizasyonu
            </p>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-violet-500/10 border border-violet-500/20 text-violet-300">
          {fileCount} Görsel
        </span>
      </div>

      {/* ─── 1. Target Format ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Layers size={14} className="text-violet-400" />
            Hedef Format
          </span>
          <span className="text-[10px] text-emerald-400 font-normal">
            {settings.targetFormat === 'webp' && 'Önerilen: En iyi sıkıştırma'}
            {settings.targetFormat === 'jpeg' && 'Geniş uyumluluk'}
            {settings.targetFormat === 'png' && 'Kayıpsız kalite'}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/20 border border-white/5">
          {(
            [
              { id: 'webp', label: 'WEBP', badge: 'Popüler' },
              { id: 'jpeg', label: 'JPG', badge: '' },
              { id: 'png', label: 'PNG', badge: '' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing}
              onClick={() => onUpdateSettings({ targetFormat: item.id as TargetFormat })}
              className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all relative ${
                settings.targetFormat === item.id
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
              {item.badge && settings.targetFormat !== item.id && (
                <span className="absolute -top-1.5 -right-1 px-1 py-0.2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[8px] font-bold rounded-full">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 2. Quality Slider ─── */}
      <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-black/20 border border-white/5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300 font-semibold flex items-center gap-1.5">
            Sıkıştırma Kalitesi
          </span>
          <span className="font-mono text-violet-400 font-bold">
            %{settings.quality}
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
          className="w-full accent-violet-500 cursor-pointer disabled:opacity-30"
        />

        <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
          <span>Yüksek Sıkıştırma (%10)</span>
          <span>Kayıpsız Benzeri (%100)</span>
        </div>

        {isLossless && (
          <p className="text-[10px] text-amber-400/80 italic mt-0.5">
            PNG formatı kayıpsızdır, kalite ayarı WebP ve JPEG formatlarında etkilidir.
          </p>
        )}
      </div>

      {/* ─── 3. Max Resolution / Resize Limit ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Maximize2 size={14} className="text-violet-400" />
            Maksimum Çözünürlük Sınırı
          </span>
          <span className="text-[10px] text-[var(--text-secondary)] font-normal">
            En/boy oranı korunur
          </span>
        </label>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/20 border border-white/5">
          {(
            [
              { id: 0, label: 'Orijinal Boyut' },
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
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-all text-center ${
                settings.maxDimension === item.id
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Real-time Size & Savings Summary ─── */}
      {fileCount > 0 && totalConvertedSize > 0 && (
        <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)]">Orijinal Toplam:</span>
            <span className="font-mono text-zinc-300">{formatBytes(totalOriginalSize)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)]">Optimize Toplam:</span>
            <span className="font-mono font-bold text-violet-300">
              {formatBytes(totalConvertedSize)}
            </span>
          </div>

          {savingsPercent > 0 && (
            <div className="flex items-center justify-between pt-2 border-t border-white/5 text-emerald-400 font-semibold">
              <span className="flex items-center gap-1 text-[11px]">
                <TrendingDown size={14} />
                Kazanılan Alan:
              </span>
              <span className="font-mono">
                {formatBytes(totalSavedBytes)} (-%{savingsPercent})
              </span>
            </div>
          )}
        </div>
      )}

      {/* ─── Progress Bar ─── */}
      {isProcessing && (
        <div className="flex flex-col gap-1.5 p-3 rounded-2xl bg-violet-950/30 border border-violet-500/30 animate-fade-in">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-violet-200 flex items-center gap-1.5 truncate max-w-[200px]">
              <Loader2 size={13} className="animate-spin text-violet-400 flex-shrink-0" />
              <span className="truncate">{progressStatus || 'İşleniyor...'}</span>
            </span>
            <span className="font-mono text-violet-300">{progressPercent}%</span>
          </div>

          <div className="w-full h-2 rounded-full bg-black/40 overflow-hidden p-0.5 border border-violet-500/20">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-purple-400 transition-all duration-300"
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
        className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl font-semibold text-sm transition-all shadow-lg active:scale-[0.98] ${
          fileCount === 0 || isProcessing
            ? 'opacity-40 cursor-not-allowed bg-zinc-800 text-zinc-400 border border-zinc-700/50'
            : 'bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-600/30 hover:shadow-violet-600/50'
        }`}
      >
        {isProcessing ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            <span>Görseller İşleniyor...</span>
          </>
        ) : (
          <>
            <Archive size={18} />
            <span>Tümünü Dönüştür ve İndir (ZIP)</span>
          </>
        )}
      </button>

      {fileCount === 0 && (
        <p className="text-[11px] text-center text-zinc-500 flex items-center justify-center gap-1">
          <Sparkles size={12} className="text-violet-400" />
          Başlamak için sol taraftan görsel ekleyin
        </p>
      )}
    </div>
  );
};
