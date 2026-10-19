import { useState, useRef, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  UploadCloud,
  Plus,
  Trash2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  X,
  FileImage,
  Layers,
  ArrowUpDown,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { ImageFileItem, PdfSettings } from './types';
import {
  loadImageInfo,
  generatePdfFromImages,
  createSampleImages,
  downloadBlob,
  formatBytes,
} from './utils';
import { ImageCard } from './ImageCard';
import { PdfSettingsPanel } from './PdfSettingsPanel';

const tool = getToolById('image-to-pdf')!;

export default function ImageToPdf(): ReturnType<FC> {
  const [images, setImages] = useState<ImageFileItem[]>([]);
  const [settings, setSettings] = useState<PdfSettings>({
    pageSize: 'a4',
    orientation: 'portrait',
    margin: 'none',
    imageFit: 'contain',
    fileName: 'tackla-converted',
  });

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [previewItem, setPreviewItem] = useState<ImageFileItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Update specific settings
  const handleUpdateSettings = (patch: Partial<PdfSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  // Process incoming image files (from picker or drop)
  const handleFiles = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const validExtensions = ['.png', '.jpg', '.jpeg', '.webp'];
    const newItems: ImageFileItem[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const lower = file.name.toLowerCase();
      const isValid =
        file.type.startsWith('image/') ||
        validExtensions.some((ext) => lower.endsWith(ext));

      if (!isValid) {
        continue;
      }

      try {
        const info = await loadImageInfo(file);
        newItems.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          file,
          name: file.name,
          size: file.size,
          width: info.width,
          height: info.height,
          previewUrl: info.previewUrl,
        });
      } catch (err) {
        const error = err as Error;
        setErrorMessage(`"${file.name}" dosyası yüklenemedi: ${error.message}`);
      }
    }

    if (newItems.length > 0) {
      setImages((prev) => [...prev, ...newItems]);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
      e.target.value = ''; // Reset input to allow re-selecting the same file
    }
  };

  // Drag and Drop
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  // Move up
  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  // Move down
  const handleMoveDown = (index: number) => {
    if (index >= images.length - 1) return;
    setImages((prev) => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  // Remove single image
  const handleRemove = (id: string) => {
    setImages((prev) => {
      const item = prev.find((x) => x.id === id);
      if (item) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return prev.filter((x) => x.id !== id);
    });
  };

  // Clear all images
  const handleClearAll = () => {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Load sample demo images
  const handleLoadSamples = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);
    setProgressPercent(20);
    setProgressStatus('Örnek görseller hazırlanıyor...');

    try {
      const samples = await createSampleImages();
      setImages((prev) => [...prev, ...samples]);
      setSuccessMessage('3 adet örnek test görseli başarıyla yüklendi.');
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Örnekler oluşturulamadı: ${error.message}`);
    } finally {
      setIsProcessing(false);
      setProgressPercent(0);
      setProgressStatus('');
    }
  };

  // Generate and Download PDF
  const handleGenerate = async () => {
    if (images.length === 0) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setProgressPercent(5);
    setProgressStatus('Dönüştürme işlemi başlatılıyor...');

    try {
      const blob = await generatePdfFromImages(
        images,
        settings,
        (percent, status) => {
          setProgressPercent(percent);
          setProgressStatus(status);
        }
      );

      const downloadName = settings.fileName.trim() || 'tackla-converted';
      downloadBlob(blob, downloadName);

      setSuccessMessage(
        `PDF başarıyla oluşturuldu (${formatBytes(blob.size)}) ve indirildi!`
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`PDF oluşturulurken hata meydana geldi: ${error.message}`);
    } finally {
      setIsProcessing(false);
      setProgressPercent(0);
      setProgressStatus('');
    }
  };

  const totalSize = useMemo(
    () => images.reduce((acc, img) => acc + img.size, 0),
    [images]
  );

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/jpg,image/webp"
          onChange={handleFileInputChange}
          className="hidden"
        />

        {/* ─── Top Action & Summary Bar ─── */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-violet-600/15 border border-violet-500/25 text-violet-400">
              <Layers size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white">
                  Görsel Listesi
                </h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                  {images.length} Sayfa
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {images.length === 0
                  ? 'PDF sayfalarına dönüştürmek istediğiniz görselleri ekleyin'
                  : `Toplam boyut: ${formatBytes(totalSize)} — Sıralamayı oklarla değiştirebilirsiniz`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-md shadow-violet-600/25 transition-all active:scale-95"
            >
              <Plus size={15} />
              <span>Yeni Görseller Ekle</span>
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleLoadSamples}
              className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/10 text-xs font-medium transition-all active:scale-95 disabled:opacity-50"
            >
              <Sparkles size={14} className="text-amber-400" />
              <span>Örnek Yükle</span>
            </button>

            {images.length > 0 && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleClearAll}
                className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-medium transition-all active:scale-95 disabled:opacity-50"
              >
                <Trash2 size={14} />
                <span>Tümünü Temizle</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Feedback Messages ─── */}
        {errorMessage && (
          <div className="flex items-center justify-between p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs sm:text-sm animate-fade-in shadow-lg">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={18} className="text-rose-400 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-rose-400"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center justify-between p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm animate-fade-in shadow-lg">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={18} className="text-emerald-400 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              onClick={() => setSuccessMessage(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-emerald-400"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* ─── Main Two-Column Layout ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left Side: Drag-and-Drop & Image List (2 cols) */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {images.length === 0 ? (
              /* Empty State: Large Dropzone */
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative flex flex-col items-center justify-center p-8 sm:p-14 rounded-3xl border-2 border-dashed transition-all cursor-pointer select-none group text-center ${
                  isDragging
                    ? 'border-violet-500 bg-violet-600/10 scale-[1.01]'
                    : 'border-[var(--border-subtle)] hover:border-violet-500/50 bg-[var(--bg-card)]/50 hover:bg-[var(--bg-card)]'
                }`}
              >
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-violet-600/10 border border-violet-500/20 text-violet-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-inner">
                  <UploadCloud size={36} />
                </div>

                <h3 className="text-base sm:text-lg font-bold text-white mb-1">
                  Görsellerinizi buraya sürükleyip bırakın
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mb-5">
                  veya bilgisayarınızdan çoklu görsel seçmek için tıklayın.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                  {['PNG', 'JPG', 'JPEG', 'WEBP'].map((fmt) => (
                    <span
                      key={fmt}
                      className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-mono text-[11px] text-zinc-300 font-semibold"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                    className="py-2.5 px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-violet-600/30 transition-all active:scale-95"
                  >
                    Görselleri Seç
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLoadSamples();
                    }}
                    className="flex items-center gap-1.5 py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white text-xs sm:text-sm font-medium transition-all active:scale-95"
                  >
                    <Sparkles size={14} className="text-amber-400" />
                    <span>Örnek Görsellerle Dene</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Populated State: Compact Dropzone Banner + Reorderable Cards */
              <>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex items-center justify-center gap-2.5 p-3 rounded-2xl border-2 border-dashed transition-all cursor-pointer text-xs font-medium select-none ${
                    isDragging
                      ? 'border-violet-500 bg-violet-600/10 text-violet-300'
                      : 'border-[var(--border-subtle)] hover:border-violet-500/50 bg-[var(--bg-card)]/40 text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <UploadCloud size={16} className="text-violet-400" />
                  <span>Daha fazla görsel eklemek için buraya sürükleyin veya tıklayın</span>
                </div>

                {/* List Header with Reorder Hint */}
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] px-1">
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown size={13} className="text-violet-400" />
                    <span>PDF içindeki sayfa sırası yukarıdan aşağıyadır</span>
                  </div>
                  <span>{images.length} / {images.length} Sayfa</span>
                </div>

                {/* List of Image Cards */}
                <div className="flex flex-col gap-2.5">
                  {images.map((item, index) => (
                    <ImageCard
                      key={item.id}
                      item={item}
                      index={index}
                      total={images.length}
                      onMoveUp={handleMoveUp}
                      onMoveDown={handleMoveDown}
                      onRemove={handleRemove}
                      onPreview={(clicked) => setPreviewItem(clicked)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Side: PDF Settings & Action Panel (1 col) */}
          <div className="lg:col-span-1">
            <PdfSettingsPanel
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              isProcessing={isProcessing}
              progressPercent={progressPercent}
              progressStatus={progressStatus}
              fileCount={images.length}
              totalSize={totalSize}
              onGenerate={handleGenerate}
            />
          </div>
        </div>

        {/* ─── Lightbox / Preview Modal ─── */}
        {previewItem && (
          <div
            onClick={() => setPreviewItem(null)}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full max-h-[90vh] bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 border-b border-white/5 bg-black/30">
                <div className="flex items-center gap-2 truncate pr-4">
                  <FileImage size={18} className="text-violet-400 flex-shrink-0" />
                  <span className="text-sm font-semibold text-white truncate">
                    {previewItem.name}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)] font-mono">
                    ({previewItem.width} × {previewItem.height} px)
                  </span>
                </div>
                <button
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-[var(--text-secondary)] hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Image View */}
              <div className="p-4 flex items-center justify-center bg-black/50 overflow-auto max-h-[75vh]">
                <img
                  src={previewItem.previewUrl}
                  alt={previewItem.name}
                  className="max-h-[70vh] w-auto object-contain rounded-xl shadow-lg border border-white/10"
                />
              </div>

              {/* Modal Footer */}
              <div className="p-3 bg-black/30 border-t border-white/5 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>Boyut: {formatBytes(previewItem.size)}</span>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="py-1 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium transition-colors"
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
