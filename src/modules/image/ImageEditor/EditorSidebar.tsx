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

interface EditorSidebarProps {
  imageInfo: OriginalImageInfo;
  settings: EditorSettings;
  onUpdateSettings: (patch: Partial<EditorSettings>) => void;
  onReset: () => void;
  onApplyCrop: () => void;
  onClearCrop: () => void;
  hasActiveCrop: boolean;
  onDownload: () => void;
  isProcessing: boolean;
}

export const EditorSidebar: FC<EditorSidebarProps> = ({
  imageInfo,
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
        targetWidth: val,
        targetHeight: Math.max(1, Math.round(val * ratio)),
      });
    } else {
      onUpdateSettings({ targetWidth: val });
    }
  };

  // Handle Height change with aspect ratio lock
  const handleHeightChange = (e: ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(1, parseInt(e.target.value) || 1);
    if (settings.aspectLocked && settings.targetHeight > 0) {
      const ratio = settings.targetWidth / settings.targetHeight;
      onUpdateSettings({
        targetHeight: val,
        targetWidth: Math.max(1, Math.round(val * ratio)),
      });
    } else {
      onUpdateSettings({ targetHeight: val });
    }
  };

  // Quick percentage scaling
  const handleScalePercent = (percent: number) => {
    const baseW = imageInfo.width;
    const baseH = imageInfo.height;
    onUpdateSettings({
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
    <div className="flex flex-col gap-5 p-5 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl">
      {/* ─── Panel Header ─── */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-violet-600/15 border border-violet-500/25 text-violet-400">
            <Sliders size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Düzenleme Araçları</h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Kırp, boyutlandır ve yönlendir
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          title="Tüm düzenlemeleri sıfırla"
          className="flex items-center gap-1 py-1 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 text-[11px] font-medium transition-all"
        >
          <Undo2 size={13} />
          <span>Sıfırla</span>
        </button>
      </div>

      {/* ─── 1. Kırpma (Crop) Oranları ─── */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Crop size={14} className="text-violet-400" />
            Kırpma Oranı
          </label>
          {hasActiveCrop && (
            <button
              type="button"
              onClick={onClearCrop}
              className="text-[11px] text-rose-400 hover:text-rose-300 transition-colors"
            >
              Kırpmayı Temizle
            </button>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-black/20 border border-white/5">
          {(
            [
              { id: 'free', label: 'Serbest' },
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
              className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-all text-center ${
                settings.aspectRatio === item.id
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {hasActiveCrop && (
          <button
            type="button"
            onClick={onApplyCrop}
            className="w-full py-2 px-3 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/30 text-xs font-semibold transition-all active:scale-95 flex items-center justify-center gap-1.5"
          >
            <Crop size={13} />
            <span>Kırpmayı Kes & Uygula</span>
          </button>
        )}
      </div>

      {/* ─── 2. Döndürme & Çevirme (Rotate & Flip) ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <RotateCw size={14} className="text-violet-400" />
            Döndürme & Çevirme
          </span>
          <span className="text-[11px] font-mono text-violet-400 font-semibold">
            {settings.rotation}°
          </span>
        </label>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={handleRotateCcw}
            title="90° Sola Döndür"
            className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl bg-black/20 hover:bg-white/5 border border-white/5 hover:border-white/20 text-zinc-300 hover:text-white transition-all active:scale-95"
          >
            <RotateCcw size={16} />
            <span className="text-[10px]">-90°</span>
          </button>

          <button
            type="button"
            onClick={handleRotateCw}
            title="90° Sağa Döndür"
            className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl bg-black/20 hover:bg-white/5 border border-white/5 hover:border-white/20 text-zinc-300 hover:text-white transition-all active:scale-95"
          >
            <RotateCw size={16} />
            <span className="text-[10px]">+90°</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ flipH: !settings.flipH })}
            title="Yatayda Çevir (Ayna)"
            className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl border transition-all active:scale-95 ${
              settings.flipH
                ? 'bg-violet-600/20 border-violet-500 text-violet-300'
                : 'bg-black/20 hover:bg-white/5 border-white/5 hover:border-white/20 text-zinc-300 hover:text-white'
            }`}
          >
            <FlipHorizontal size={16} />
            <span className="text-[10px]">Yatay</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ flipV: !settings.flipV })}
            title="Dikeyde Çevir"
            className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl border transition-all active:scale-95 ${
              settings.flipV
                ? 'bg-violet-600/20 border-violet-500 text-violet-300'
                : 'bg-black/20 hover:bg-white/5 border-white/5 hover:border-white/20 text-zinc-300 hover:text-white'
            }`}
          >
            <FlipVertical size={16} />
            <span className="text-[10px]">Dikey</span>
          </button>
        </div>
      </div>

      {/* ─── 3. Yeniden Boyutlandırma (Resize) ─── */}
      <div className="flex flex-col gap-2.5 p-3.5 rounded-2xl bg-black/20 border border-white/5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
            <Maximize2 size={14} className="text-violet-400" />
            Piksel Boyutu (Resize)
          </label>

          <button
            type="button"
            onClick={() => onUpdateSettings({ aspectLocked: !settings.aspectLocked })}
            title={settings.aspectLocked ? 'Oran Kilidi Açık' : 'Oran Kilidi Kapalı'}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold transition-all ${
              settings.aspectLocked
                ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30'
                : 'bg-white/5 text-zinc-400 border border-white/10 hover:text-white'
            }`}
          >
            {settings.aspectLocked ? <Link2 size={12} /> : <Unlink2 size={12} />}
            <span>{settings.aspectLocked ? 'Kilitli' : 'Serbest'}</span>
          </button>
        </div>

        {/* Inputs Width x Height */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-[var(--text-secondary)] font-mono">Genişlik (W)</span>
            <div className="relative flex items-center">
              <input
                type="number"
                min="10"
                max="10000"
                value={settings.targetWidth}
                onChange={handleWidthChange}
                className="w-full bg-black/40 border border-white/10 focus:border-violet-500 rounded-xl px-2.5 py-1.5 text-xs font-mono text-white outline-none"
              />
              <span className="absolute right-2 text-[10px] font-mono text-zinc-500 pointer-events-none">
                px
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-[var(--text-secondary)] font-mono">Yükseklik (H)</span>
            <div className="relative flex items-center">
              <input
                type="number"
                min="10"
                max="10000"
                value={settings.targetHeight}
                onChange={handleHeightChange}
                className="w-full bg-black/40 border border-white/10 focus:border-violet-500 rounded-xl px-2.5 py-1.5 text-xs font-mono text-white outline-none"
              />
              <span className="absolute right-2 text-[10px] font-mono text-zinc-500 pointer-events-none">
                px
              </span>
            </div>
          </div>
        </div>

        {/* Quick Percent Presets */}
        <div className="flex items-center gap-1.5 pt-1">
          <span className="text-[10px] text-[var(--text-secondary)] font-medium mr-1">
            Ölçek:
          </span>
          {[25, 50, 75, 100].map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => handleScalePercent(pct)}
              className="flex-1 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 text-[10px] font-mono text-zinc-300 hover:text-white transition-all text-center"
            >
              %{pct}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 4. Dışa Aktarma Formatı & Kalite ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Layers size={14} className="text-violet-400" />
            Çıktı Formatı
          </span>
          <span className="text-[10px] font-mono text-zinc-400">
            {currentOutputW} × {currentOutputH} px
          </span>
        </label>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/20 border border-white/5">
          {(
            [
              { id: 'original', label: 'Orijinal' },
              { id: 'png', label: 'PNG' },
              { id: 'jpeg', label: 'JPG' },
              { id: 'webp', label: 'WEBP' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onUpdateSettings({ outputFormat: item.id as OutputFormat })}
              className={`py-1.5 px-1 rounded-lg text-xs font-medium transition-all text-center ${
                settings.outputFormat === item.id
                  ? 'bg-violet-600 text-white shadow-md font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {(settings.outputFormat === 'jpeg' || settings.outputFormat === 'webp') && (
          <div className="flex flex-col gap-1.5 mt-1 p-2.5 rounded-xl bg-black/20 border border-white/5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[11px] text-[var(--text-secondary)]">Kalite:</span>
              <span className="font-mono text-violet-400 font-bold text-xs">
                %{settings.quality}
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              step="5"
              value={settings.quality}
              onChange={(e) => onUpdateSettings({ quality: Number(e.target.value) })}
              className="w-full accent-violet-500 cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* ─── 5. Download Button ─── */}
      <button
        type="button"
        disabled={isProcessing}
        onClick={onDownload}
        className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl font-semibold text-sm transition-all shadow-lg active:scale-[0.98] bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-600/30 hover:shadow-violet-600/50"
      >
        <Download size={18} />
        <span>Görseli İndir</span>
      </button>

      <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] px-1">
        <span>Orijinal: {formatBytes(imageInfo.size)}</span>
        <span className="text-emerald-400 font-mono">
          {currentOutputW} × {currentOutputH} px
        </span>
      </div>
    </div>
  );
};
