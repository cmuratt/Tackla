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
  Sparkles,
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
    <div className="flex flex-col gap-5 p-5 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl sticky top-24">
      {/* ─── Panel Header ─── */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-violet-600/15 border border-violet-500/25 text-violet-400">
            <Sliders size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">PDF Sayfa Ayarları</h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Çıktı formatı ve yerleşim tercihleri
            </p>
          </div>
        </div>

        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-violet-500/10 border border-violet-500/20 text-violet-300">
          {fileCount} Görsel
        </span>
      </div>

      {/* ─── 1. Page Size ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <FileText size={14} className="text-violet-400" />
            Sayfa Boyutu
          </span>
          <span className="text-[10px] text-[var(--text-secondary)] font-normal">
            {settings.pageSize === 'a4' && '210 × 297 mm'}
            {settings.pageSize === 'letter' && '216 × 279 mm'}
            {settings.pageSize === 'fit' && 'Orijinal Boyut'}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/20 border border-white/5">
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
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-all ${
                settings.pageSize === item.id
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 2. Page Orientation ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Compass size={14} className="text-violet-400" />
            Sayfa Yönü
          </span>
          {isFitPage && (
            <span className="text-[10px] text-amber-400/80 font-normal">
              Görsele göre kilitli
            </span>
          )}
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/20 border border-white/5">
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
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-all ${
                isFitPage
                  ? 'opacity-40 cursor-not-allowed text-[var(--text-secondary)]'
                  : settings.orientation === item.id
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 3. Margins ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Minimize2 size={14} className="text-violet-400" />
            Kenar Boşluğu (Margin)
          </span>
          <span className="text-[10px] text-[var(--text-secondary)] font-normal">
            {settings.margin === 'none' && '0 mm'}
            {settings.margin === 'small' && '5 mm'}
            {settings.margin === 'normal' && '10 mm'}
          </span>
        </label>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/20 border border-white/5">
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
              className={`py-2 px-2 rounded-lg text-xs font-medium transition-all ${
                settings.margin === item.id
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── 4. Image Fit / Alignment ─── */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Maximize2 size={14} className="text-violet-400" />
            Görsel Yerleşimi
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ imageFit: 'contain' as ImageFit })}
            className={`flex flex-col items-start p-2.5 rounded-xl border transition-all text-left ${
              settings.imageFit === 'contain'
                ? 'bg-violet-600/15 border-violet-500 text-white'
                : 'bg-black/20 border-white/5 text-[var(--text-secondary)] hover:text-white hover:border-white/20'
            }`}
          >
            <span className="text-xs font-semibold">Sayfaya Sığdır</span>
            <span className="text-[10px] text-[var(--text-secondary)] mt-0.5">
              En/boy oranını korur
            </span>
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => onUpdateSettings({ imageFit: 'fill' as ImageFit })}
            className={`flex flex-col items-start p-2.5 rounded-xl border transition-all text-left ${
              settings.imageFit === 'fill'
                ? 'bg-violet-600/15 border-violet-500 text-white'
                : 'bg-black/20 border-white/5 text-[var(--text-secondary)] hover:text-white hover:border-white/20'
            }`}
          >
            <span className="text-xs font-semibold">Sayfayı Doldur</span>
            <span className="text-[10px] text-[var(--text-secondary)] mt-0.5">
              Alanı tamamen kaplar
            </span>
          </button>
        </div>
      </div>

      {/* ─── 5. Output Filename ─── */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
          <FileCheck size={14} className="text-violet-400" />
          Çıktı Dosya Adı
        </label>

        <div className="relative flex items-center">
          <input
            type="text"
            disabled={isProcessing}
            value={settings.fileName.replace(/\.pdf$/i, '')}
            onChange={handleFileNameChange}
            placeholder="tackla-converted"
            className="w-full bg-black/30 border border-[var(--border-subtle)] focus:border-violet-500 rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder-zinc-500 outline-none transition-colors pr-14"
          />
          <span className="absolute right-3 text-xs font-mono text-zinc-400 pointer-events-none select-none">
            .pdf
          </span>
        </div>
      </div>

      {/* ─── Stats Summary ─── */}
      <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <div>
          <span className="block text-[10px] text-[var(--text-secondary)]/70 uppercase">
            Toplam Veri
          </span>
          <span className="font-semibold text-zinc-200">{formatBytes(totalSize)}</span>
        </div>
        <div className="text-right">
          <span className="block text-[10px] text-[var(--text-secondary)]/70 uppercase">
            Oluşacak Sayfa
          </span>
          <span className="font-semibold text-violet-300">{fileCount} Sayfa</span>
        </div>
      </div>

      {/* ─── Progress Bar ─── */}
      {isProcessing && (
        <div className="flex flex-col gap-1.5 p-3 rounded-2xl bg-violet-950/30 border border-violet-500/30 animate-fade-in">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-violet-200 flex items-center gap-1.5">
              <Loader2 size={13} className="animate-spin text-violet-400" />
              {progressStatus || 'PDF oluşturuluyor...'}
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

      {/* ─── Action Button ─── */}
      <button
        type="button"
        disabled={fileCount === 0 || isProcessing}
        onClick={onGenerate}
        className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl font-semibold text-sm transition-all shadow-lg active:scale-[0.98] ${
          fileCount === 0 || isProcessing
            ? 'opacity-40 cursor-not-allowed bg-zinc-800 text-zinc-400 border border-zinc-700/50'
            : 'bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-600/30 hover:shadow-violet-600/50'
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
        <p className="text-[11px] text-center text-zinc-500 flex items-center justify-center gap-1">
          <Sparkles size={12} className="text-violet-400" />
          Başlamak için sol taraftan görsel ekleyin
        </p>
      )}
    </div>
  );
};
