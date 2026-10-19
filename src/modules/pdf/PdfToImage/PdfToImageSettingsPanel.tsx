import type { FC, ChangeEvent } from 'react';
import {
  Archive,
  Image,
  Sliders,
  Sparkles,
  Loader2,
  CheckSquare,
  Square,
  ZoomIn,
} from 'lucide-react';
import type { ExportSettings, ImageFormat, ImageScale } from './types';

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
    <div className="flex flex-col gap-5 p-5 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl sticky top-24">
      {/* ─── Panel Header ─── */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-violet-600/15 border border-violet-500/25 text-violet-400">
            <Sliders size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Dışa Aktarma Ayarları</h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Görsel formatı ve kalite seçenekleri
            </p>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-violet-500/10 border border-violet-500/20 text-violet-300">
          {selectedCount} / {totalCount} Sayfa
        </span>
      </div>

      {/* ─── Quick Selection Controls ─── */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isProcessing || selectedCount === totalCount}
          onClick={onSelectAll}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition-all disabled:opacity-40"
        >
          <CheckSquare size={14} className="text-violet-400" />
          <span>Tümünü Seç</span>
        </button>

        <button
          type="button"
          disabled={isProcessing || selectedCount === 0}
          onClick={onDeselectAll}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition-all disabled:opacity-40"
        >
          <Square size={14} className="text-zinc-500" />
          <span>Seçimi Kaldır</span>
        </button>
      </div>

      {/* ─── 1. Format Selection ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Image size={14} className="text-violet-400" />
            Görsel Formatı
          </span>
          <span className="text-[10px] text-[var(--text-secondary)] font-normal">
            {settings.format === 'png' ? 'Kayıpsız & Saydam' : 'Sıkıştırılmış'}
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ format: 'png' as ImageFormat })}
            className={`flex flex-col items-start p-2.5 rounded-xl border transition-all text-left ${
              settings.format === 'png'
                ? 'bg-violet-600/15 border-violet-500 text-white'
                : 'bg-black/20 border-white/5 text-[var(--text-secondary)] hover:text-white hover:border-white/20'
            }`}
          >
            <span className="text-xs font-semibold">PNG</span>
            <span className="text-[10px] text-[var(--text-secondary)] mt-0.5">
              Net metinler & grafikler
            </span>
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ format: 'jpeg' as ImageFormat })}
            className={`flex flex-col items-start p-2.5 rounded-xl border transition-all text-left ${
              settings.format === 'jpeg'
                ? 'bg-violet-600/15 border-violet-500 text-white'
                : 'bg-black/20 border-white/5 text-[var(--text-secondary)] hover:text-white hover:border-white/20'
            }`}
          >
            <span className="text-xs font-semibold">JPEG</span>
            <span className="text-[10px] text-[var(--text-secondary)] mt-0.5">
              Küçük dosya boyutu
            </span>
          </button>
        </div>
      </div>

      {/* ─── 2. JPEG Quality Slider (if JPEG is selected) ─── */}
      {isJpeg && (
        <div className="flex flex-col gap-2 p-3 rounded-2xl bg-black/20 border border-white/5 animate-fade-in">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-300 font-medium">JPEG Kalitesi</span>
            <span className="font-mono text-violet-400 font-semibold">
              %{settings.quality}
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
            className="w-full accent-violet-500 cursor-pointer"
          />

          <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
            <span>Düşük Boyut (%50)</span>
            <span>Maksimum (%100)</span>
          </div>
        </div>
      )}

      {/* ─── 3. Resolution / Scale ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <ZoomIn size={14} className="text-violet-400" />
            Çözünürlük / Ölçek
          </span>
          <span className="text-[10px] text-[var(--text-secondary)] font-normal">
            {settings.scale === 1 && 'Standart ~72 DPI'}
            {settings.scale === 1.5 && 'Net ~108 DPI'}
            {settings.scale === 2 && 'Yüksek ~300 DPI'}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/20 border border-white/5">
          {(
            [
              { id: 1, label: '1x Standart' },
              { id: 1.5, label: '1.5x Net' },
              { id: 2, label: '2x HD' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isProcessing}
              onClick={() => onUpdateSettings({ scale: item.id as ImageScale })}
              className={`py-2 px-1 rounded-lg text-xs font-medium transition-all text-center ${
                settings.scale === item.id
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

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

      {/* ─── Export ZIP Button ─── */}
      <button
        type="button"
        disabled={selectedCount === 0 || isProcessing}
        onClick={onExportZip}
        className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl font-semibold text-sm transition-all shadow-lg active:scale-[0.98] ${
          selectedCount === 0 || isProcessing
            ? 'opacity-40 cursor-not-allowed bg-zinc-800 text-zinc-400 border border-zinc-700/50'
            : 'bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-600/30 hover:shadow-violet-600/50'
        }`}
      >
        {isProcessing ? (
          <>
            <Loader2 size={18} className="animate-spin" />
            <span>Görseller Hazırlanıyor...</span>
          </>
        ) : (
          <>
            <Archive size={18} />
            <span>
              {selectedCount > 0
                ? `${selectedCount} Sayfayı İndir (ZIP)`
                : 'Sayfa Seçiniz'}
            </span>
          </>
        )}
      </button>

      {totalCount > 0 && selectedCount === 0 && (
        <p className="text-[11px] text-center text-amber-400/80 flex items-center justify-center gap-1">
          <Sparkles size={12} />
          İndirmek istediğiniz sayfaları işaretleyin
        </p>
      )}
    </div>
  );
};
