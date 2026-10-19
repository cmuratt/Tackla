import { useState, useRef, useEffect, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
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
  Download,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { ConverterSettings, ImageItem, TargetFormat } from './types';
import {
  loadImageInfo,
  convertSingleImage,
  createSampleImages,
  exportAllToZip,
  downloadBlob,
  formatBytes,
} from './utils';
import { ImageCard } from './ImageCard';
import { ConverterSettingsPanel } from './ConverterSettingsPanel';

const tool = getToolById('image-converter')!;

export default function ImageConverter(): ReturnType<FC> {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [settings, setSettings] = useState<ConverterSettings>({
    targetFormat: 'webp',
    quality: 80,
    maxDimension: 0,
  });

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [previewItem, setPreviewItem] = useState<ImageItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Re-convert all items when settings change (debounced)
  useEffect(() => {
    if (itemsRef.current.length === 0) return;

    let isCancelled = false;

    const timer = setTimeout(async () => {
      const currentList = itemsRef.current;
      for (const item of currentList) {
        if (isCancelled) break;
        try {
          const res = await convertSingleImage(item, settings);
          if (isCancelled) break;

          setItems((prev) =>
            prev.map((it) => {
              if (it.id === item.id) {
                if (it.convertedUrl && it.convertedUrl !== res.url) {
                  URL.revokeObjectURL(it.convertedUrl);
                }
                return {
                  ...it,
                  convertedBlob: res.blob,
                  convertedSize: res.blob.size,
                  convertedWidth: res.width,
                  convertedHeight: res.height,
                  convertedUrl: res.url,
                  isConverting: false,
                };
              }
              return it;
            })
          );
        } catch {
          // Keep current state on error
        }
      }
    }, 200);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [settings]);

  const handleUpdateSettings = (patch: Partial<ConverterSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  // Convert an individual item
  const convertItem = async (item: ImageItem, currentSettings: ConverterSettings) => {
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, isConverting: true } : it))
    );

    try {
      const res = await convertSingleImage(item, currentSettings);
      setItems((prev) =>
        prev.map((it) => {
          if (it.id === item.id) {
            if (it.convertedUrl && it.convertedUrl !== res.url) {
              URL.revokeObjectURL(it.convertedUrl);
            }
            return {
              ...it,
              convertedBlob: res.blob,
              convertedSize: res.blob.size,
              convertedWidth: res.width,
              convertedHeight: res.height,
              convertedUrl: res.url,
              isConverting: false,
            };
          }
          return it;
        })
      );
    } catch {
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, isConverting: false } : it))
      );
    }
  };

  // Handle uploaded/dropped files
  const handleFiles = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const validExtensions = ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.bmp', '.gif', '.svg'];
    const newItems: ImageItem[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const lower = file.name.toLowerCase();
      const isValid =
        file.type.startsWith('image/') ||
        validExtensions.some((ext) => lower.endsWith(ext));

      if (!isValid) continue;

      try {
        const info = await loadImageInfo(file);
        const newItem: ImageItem = {
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          file,
          name: file.name,
          originalSize: file.size,
          width: info.width,
          height: info.height,
          previewUrl: info.previewUrl,
          isConverting: true,
        };
        newItems.push(newItem);
      } catch (err) {
        const error = err as Error;
        setErrorMessage(`"${file.name}" dosyası okunamadı: ${error.message}`);
      }
    }

    if (newItems.length > 0) {
      setItems((prev) => [...prev, ...newItems]);

      // Convert newly added items immediately
      newItems.forEach((item) => convertItem(item, settings));
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
      e.target.value = '';
    }
  };

  // Drag and drop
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

  // Remove single image
  const handleRemove = (id: string) => {
    setItems((prev) => {
      const item = prev.find((x) => x.id === id);
      if (item) {
        URL.revokeObjectURL(item.previewUrl);
        if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl);
      }
      return prev.filter((x) => x.id !== id);
    });
  };

  // Clear all images
  const handleClearAll = () => {
    items.forEach((item) => {
      URL.revokeObjectURL(item.previewUrl);
      if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl);
    });
    setItems([]);
    setErrorMessage(null);
    setSuccessMessage(null);
    setPreviewItem(null);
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
      setItems((prev) => [...prev, ...samples]);
      samples.forEach((sample) => convertItem(sample, settings));
      setSuccessMessage('3 adet yüksek çözünürlüklü örnek görsel yüklendi.');
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Örnekler oluşturulamadı: ${error.message}`);
    } finally {
      setIsProcessing(false);
      setProgressPercent(0);
      setProgressStatus('');
    }
  };

  // Override format for a specific item
  const handleChangeFormat = (id: string, format: TargetFormat) => {
    const targetItem = items.find((x) => x.id === id);
    if (!targetItem) return;

    const updatedItem = { ...targetItem, customFormat: format };
    setItems((prev) => prev.map((x) => (x.id === id ? updatedItem : x)));
    convertItem(updatedItem, settings);
  };

  // Download single image
  const handleDownloadSingle = async (item: ImageItem) => {
    setErrorMessage(null);
    try {
      let blobToDownload = item.convertedBlob;
      if (!blobToDownload) {
        const res = await convertSingleImage(item, settings);
        blobToDownload = res.blob;
      }

      const format = item.customFormat || settings.targetFormat;
      const ext = format === 'jpeg' ? 'jpg' : format;
      const baseName = item.name.substring(0, item.name.lastIndexOf('.')) || item.name;
      const fileName = `${baseName}_converted.${ext}`;

      downloadBlob(blobToDownload, fileName);
      setSuccessMessage(`"${fileName}" başarıyla indirildi (${formatBytes(blobToDownload.size)}).`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`İndirme başarısız: ${error.message}`);
    }
  };

  // Batch download all images as ZIP
  const handleExportAllZip = async () => {
    if (items.length === 0) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setProgressPercent(10);
    setProgressStatus('Görseller hazırlanıyor...');

    try {
      const zipBlob = await exportAllToZip(
        items,
        settings,
        (curr, total, status) => {
          const percent = Math.round((curr / total) * 90);
          setProgressPercent(percent);
          setProgressStatus(status);
        }
      );

      setProgressPercent(100);
      setProgressStatus('ZIP arşivi indiriliyor...');

      const zipName = `tackla_converted_${items.length}_gorsel.zip`;
      downloadBlob(zipBlob, zipName);

      setSuccessMessage(
        `${items.length} görsel ZIP olarak (${formatBytes(zipBlob.size)}) indirildi!`
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`ZIP arşivi oluşturulamadı: ${error.message}`);
    } finally {
      setIsProcessing(false);
      setProgressPercent(0);
      setProgressStatus('');
    }
  };

  const totalOriginalSize = useMemo(
    () => items.reduce((acc, it) => acc + it.originalSize, 0),
    [items]
  );

  const totalConvertedSize = useMemo(
    () => items.reduce((acc, it) => acc + (it.convertedSize || it.originalSize), 0),
    [items]
  );

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* Hidden File Picker */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/jpg,image/webp,image/avif,image/bmp,image/gif"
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
                  {items.length} Dosya
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {items.length === 0
                  ? 'Formatını dönüştürmek veya sıkıştırmak istediğiniz görselleri ekleyin'
                  : `Toplam boyut: ${formatBytes(totalOriginalSize)} — Gerçek zamanlı optimize ediliyor`}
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

            {items.length > 0 && (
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

        {/* ─── Feedback Alerts ─── */}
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

        {/* ─── Main Content Layout ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left Side: Drag-and-Drop & Image List (2 cols) */}
          <div className="lg:col-span-2 flex flex-col gap-4">
            {items.length === 0 ? (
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
                  {['PNG', 'JPG', 'JPEG', 'WEBP', 'AVIF', 'BMP'].map((fmt) => (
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
              /* Populated State: Compact Dropzone Banner + Image List */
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

                <div className="flex flex-col gap-2.5">
                  {items.map((item) => (
                    <ImageCard
                      key={item.id}
                      item={item}
                      globalSettings={settings}
                      onRemove={handleRemove}
                      onPreview={(clicked) => setPreviewItem(clicked)}
                      onDownloadSingle={handleDownloadSingle}
                      onChangeFormat={handleChangeFormat}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Side: Converter Settings & ZIP Action (1 col) */}
          <div className="lg:col-span-1">
            <ConverterSettingsPanel
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              fileCount={items.length}
              totalOriginalSize={totalOriginalSize}
              totalConvertedSize={totalConvertedSize}
              isProcessing={isProcessing}
              progressPercent={progressPercent}
              progressStatus={progressStatus}
              onExportAllZip={handleExportAllZip}
            />
          </div>
        </div>

        {/* ─── Lightbox / Enlarge Preview Modal ─── */}
        {previewItem && (
          <div
            onClick={() => setPreviewItem(null)}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full max-h-[92vh] bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-3xl overflow-hidden shadow-2xl flex flex-col"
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

              {/* Modal Body */}
              <div className="p-4 flex items-center justify-center bg-black/50 overflow-auto max-h-[75vh]">
                <img
                  src={previewItem.convertedUrl || previewItem.previewUrl}
                  alt={previewItem.name}
                  className="max-h-[70vh] w-auto object-contain rounded-xl shadow-lg border border-white/10"
                />
              </div>

              {/* Modal Footer */}
              <div className="p-3.5 bg-black/30 border-t border-white/5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="text-[var(--text-secondary)]">
                    Orijinal: {formatBytes(previewItem.originalSize)}
                  </span>
                  {previewItem.convertedSize && (
                    <span className="font-semibold text-emerald-400">
                      Optimize: {formatBytes(previewItem.convertedSize)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(previewItem)}
                    className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold transition-all active:scale-95"
                  >
                    <Download size={14} />
                    <span>Bu Görseli İndir</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="py-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium transition-colors"
                  >
                    Kapat
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
