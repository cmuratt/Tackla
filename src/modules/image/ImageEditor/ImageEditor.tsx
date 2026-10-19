import { useState, useRef, type FC, type ChangeEvent, type DragEvent } from 'react';
import type { Crop, PixelCrop } from 'react-image-crop';
import {
  UploadCloud,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  X,
  FileImage,
  RotateCcw,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { EditorSettings, OriginalImageInfo } from './types';
import {
  loadOriginalImage,
  exportEditedImage,
  createSampleImage,
  downloadBlob,
  formatBytes,
} from './utils';
import { EditorSidebar } from './EditorSidebar';
import { EditorCanvasArea } from './EditorCanvasArea';

// The tool registry entry in tools.ts
const tool = getToolById('image-resizer')!;

export default function ImageEditor(): ReturnType<FC> {
  const [imageInfo, setImageInfo] = useState<OriginalImageInfo | null>(null);

  const [crop, setCrop] = useState<Crop | undefined>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop | undefined>();

  const [settings, setSettings] = useState<EditorSettings>({
    rotation: 0,
    flipH: false,
    flipV: false,
    targetWidth: 0,
    targetHeight: 0,
    aspectLocked: true,
    aspectRatio: 'free',
    outputFormat: 'original',
    quality: 90,
  });

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageElementRef = useRef<HTMLImageElement | null>(null);

  // Update specific settings
  const handleUpdateSettings = (patch: Partial<EditorSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  // Load image file into editor
  const handleLoadFile = async (file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);

    try {
      if (imageInfo?.url) {
        URL.revokeObjectURL(imageInfo.url);
      }

      const info = await loadOriginalImage(file);
      setImageInfo(info);

      // Reset editor parameters to fresh image state
      setCrop(undefined);
      setCompletedCrop(undefined);
      setSettings({
        rotation: 0,
        flipH: false,
        flipV: false,
        targetWidth: info.width,
        targetHeight: info.height,
        aspectLocked: true,
        aspectRatio: 'free',
        outputFormat: 'original',
        quality: 90,
      });

      setSuccessMessage(`"${file.name}" yüklendi (${info.width} × ${info.height} px).`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Görsel yüklenemedi: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleLoadFile(e.target.files[0]);
      e.target.value = '';
    }
  };

  // Drag and drop handlers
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
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        handleLoadFile(file);
      } else {
        setErrorMessage('Lütfen geçerli bir görsel dosyası yükleyin (PNG, JPG, WebP).');
      }
    }
  };

  // Load sample demo image
  const handleLoadSample = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);

    try {
      if (imageInfo?.url) {
        URL.revokeObjectURL(imageInfo.url);
      }

      const sample = await createSampleImage();
      setImageInfo(sample.info);

      setCrop(undefined);
      setCompletedCrop(undefined);
      setSettings({
        rotation: 0,
        flipH: false,
        flipV: false,
        targetWidth: sample.info.width,
        targetHeight: sample.info.height,
        aspectLocked: true,
        aspectRatio: 'free',
        outputFormat: 'original',
        quality: 90,
      });

      setSuccessMessage('Örnek görsel başarıyla yüklendi. Düzenleme yapabilirsiniz.');
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Örnek yüklenemedi: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Crop change callback from ReactCrop
  const handleCropChange = (pixelCrop: PixelCrop) => {
    setCrop(pixelCrop);
    setCompletedCrop(pixelCrop);
  };

  // When image loads in the DOM, sync pixel crop if aspect ratio is set
  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    imageElementRef.current = e.currentTarget;
  };

  // Apply Crop: Permanently crops the active image to the selected bounds
  const handleApplyCrop = async () => {
    if (!imageElementRef.current || !imageInfo || !completedCrop || completedCrop.width === 0) {
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      // Export current crop with 0 rotation/flip into a new image
      const tempSettings: EditorSettings = {
        ...settings,
        rotation: 0,
        flipH: false,
        flipV: false,
        targetWidth: Math.round(completedCrop.width),
        targetHeight: Math.round(completedCrop.height),
        outputFormat: 'png',
      };

      const result = await exportEditedImage(
        imageElementRef.current,
        tempSettings,
        imageInfo.type,
        completedCrop
      );

      const croppedFile = new File([result.blob], `cropped_${imageInfo.name}`, {
        type: 'image/png',
      });

      const newInfo = await loadOriginalImage(croppedFile);
      setImageInfo(newInfo);

      // Reset crop box and sync target sizes
      setCrop(undefined);
      setCompletedCrop(undefined);
      setSettings((prev) => ({
        ...prev,
        targetWidth: newInfo.width,
        targetHeight: newInfo.height,
      }));

      setSuccessMessage(`Kırpma uygulandı (${newInfo.width} × ${newInfo.height} px).`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Kırpma uygulanamadı: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClearCrop = () => {
    setCrop(undefined);
    setCompletedCrop(undefined);
  };

  // Reset to original image parameters
  const handleReset = () => {
    if (!imageInfo) return;
    setCrop(undefined);
    setCompletedCrop(undefined);
    setSettings({
      rotation: 0,
      flipH: false,
      flipV: false,
      targetWidth: imageInfo.width,
      targetHeight: imageInfo.height,
      aspectLocked: true,
      aspectRatio: 'free',
      outputFormat: 'original',
      quality: 90,
    });
    setSuccessMessage('Tüm düzenlemeler orijinal haline sıfırlandı.');
  };

  // Clear / remove current image
  const handleRemoveImage = () => {
    if (imageInfo?.url) {
      URL.revokeObjectURL(imageInfo.url);
    }
    setImageInfo(null);
    setCrop(undefined);
    setCompletedCrop(undefined);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Export & Download
  const handleDownload = async () => {
    if (!imageElementRef.current || !imageInfo) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await exportEditedImage(
        imageElementRef.current,
        settings,
        imageInfo.type,
        completedCrop
      );

      let ext = 'png';
      if (settings.outputFormat === 'jpeg') {
        ext = 'jpg';
      } else if (settings.outputFormat === 'webp') {
        ext = 'webp';
      } else if (settings.outputFormat === 'original') {
        ext = imageInfo.name.split('.').pop() || 'png';
      }

      const baseName = imageInfo.name.substring(0, imageInfo.name.lastIndexOf('.')) || imageInfo.name;
      const downloadName = `${baseName}_edited.${ext}`;

      downloadBlob(res.blob, downloadName);
      setSuccessMessage(
        `"${downloadName}" başarıyla kaydedildi (${formatBytes(res.size)}).`
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Görsel dışa aktarılamadı: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* Hidden File Picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          onChange={handleFileInputChange}
          className="hidden"
        />

        {/* ─── Top Info & Action Bar ─── */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-violet-600/15 border border-violet-500/25 text-violet-400">
              <FileImage size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white truncate max-w-[280px] sm:max-w-md">
                  {imageInfo ? imageInfo.name : 'Görsel Yükleyin'}
                </h2>
                {imageInfo && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30 font-mono">
                    {imageInfo.width} × {imageInfo.height} px
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {imageInfo
                  ? `Boyut: ${formatBytes(imageInfo.size)} — İstediğiniz oranda kırpın, boyutlandırın veya döndürün`
                  : 'Görselinizi yükleyerek dilediğiniz gibi kırpın, boyutlandırın ve döndürün'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-md shadow-violet-600/25 transition-all active:scale-95"
            >
              <FileImage size={15} />
              <span>{imageInfo ? 'Farklı Görsel Seç' : 'Görsel Seç'}</span>
            </button>

            {!imageInfo && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleLoadSample}
                className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/10 text-xs font-medium transition-all active:scale-95 disabled:opacity-50"
              >
                <Sparkles size={14} className="text-amber-400" />
                <span>Örnek Görsel ile Dene</span>
              </button>
            )}

            {imageInfo && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleRemoveImage}
                className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 text-xs font-medium transition-all active:scale-95 disabled:opacity-50"
              >
                <RotateCcw size={14} />
                <span>Kaldır</span>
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

        {/* ─── Main Editor Workspace ─── */}
        {!imageInfo ? (
          /* Empty State: Dropzone */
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
              Düzenlemek istediğiniz görseli buraya sürükleyin
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mb-5">
              veya bilgisayarınızdan bir görsel seçmek için tıklayın (PNG, JPG, WebP).
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
              {[
                'Serbest / 1:1 / 16:9 / 9:16 Kırpma',
                'Piksel & Yüzde Boyutlandırma',
                '90° Döndürme & Çevirme (Flip)',
                'Kayıpsız / Yüksek Kalite İndirme',
              ].map((feat) => (
                <span
                  key={feat}
                  className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-zinc-300 font-medium"
                >
                  {feat}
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
                Görsel Dosyası Seç
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSample();
                }}
                className="flex items-center gap-1.5 py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white text-xs sm:text-sm font-medium transition-all active:scale-95"
              >
                <Sparkles size={14} className="text-amber-400" />
                <span>Örnek Görsel ile Başla</span>
              </button>
            </div>
          </div>
        ) : (
          /* Populated State: Workspace Canvas Area (2 cols) + Controls Sidebar (1 col) */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left 2 Columns: Canvas Workspace */}
            <div className="lg:col-span-2">
              <EditorCanvasArea
                imageInfo={imageInfo}
                imageRef={imageElementRef}
                settings={settings}
                crop={crop}
                onCropChange={handleCropChange}
                onImageLoad={handleImageLoad}
                completedCrop={completedCrop}
              />
            </div>

            {/* Right 1 Column: Tools Sidebar */}
            <div className="lg:col-span-1">
              <EditorSidebar
                imageInfo={imageInfo}
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                onReset={handleReset}
                onApplyCrop={handleApplyCrop}
                onClearCrop={handleClearCrop}
                hasActiveCrop={Boolean(completedCrop && completedCrop.width > 0)}
                onDownload={handleDownload}
                isProcessing={isProcessing}
              />
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
