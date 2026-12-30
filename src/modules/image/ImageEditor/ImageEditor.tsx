import { isHeic, toReadable, toReadableAll } from '../../../config/heic';
import { useState, useRef, type FC, type ChangeEvent, type DragEvent } from 'react';
import type { Crop, PercentCrop, PixelCrop } from 'react-image-crop';
import {
  UploadCloud,
  AlertCircle,
  CheckCircle2,
  X,
  FileImage,
  RotateCcw,
} from 'lucide-react';
import { BatchList } from '../../../components/common/BatchList';
import { PhotoPager } from '../../../components/common/PhotoPager';
import { useBatch, type BatchTask } from '../../../components/common/useBatch';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import type { EditorSettings, OriginalImageInfo } from './types';
import {
  getNumericAspectRatio,
  loadOriginalImage,
  exportEditedImage,
  createSampleImage,
  downloadBlob,
  formatBytes,
  outputName,
  NO_ADJUSTMENTS,
} from './utils';
import { planFor } from './batch';
import { EditorSidebar } from './EditorSidebar';
import { EditorCanvasArea } from './EditorCanvasArea';
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { t } from '../../../i18n';

// The tool registry entry in tools.ts
const tool = getToolById('image-resizer')!;

const freshSettings = (targetWidth: number, targetHeight: number): EditorSettings => ({
  ...NO_ADJUSTMENTS,
  rotation: 0,
  flipH: false,
  flipV: false,
  targetWidth,
  targetHeight,
  scalePercent: null,
  aspectLocked: true,
  aspectRatio: 'free',
  outputFormat: 'original',
  quality: 90,
});

export default function ImageEditor(): ReturnType<FC> {
  const [imageInfo, setImageInfo] = useState<OriginalImageInfo | null>(null);

  const [crop, setCrop] = useState<Crop | undefined>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop | undefined>();

  const [settings, setSettings] = useState<EditorSettings>(freshSettings(0, 0));

  const [view, setView] = useState<'crop' | 'preview'>('crop');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [output, setOutput] = useRemembered<Pick<EditorSettings, 'outputFormat' | 'quality'>>('image-edit', {
    outputFormat: 'original',
    quality: 90,
  });

  /** Önizlenen dosya; birden çok fotoğrafta ayarlar hepsine ortaktır */
  const [shown, setShown] = useState<File | null>(null);
  const batch = useBatch('image/*');
  const plan = batch.isActive && imageInfo ? planFor(imageInfo, { reference: imageInfo, crop: completedCrop, settings }) : null;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageElementRef = useRef<HTMLImageElement | null>(null);

  // Update specific settings
  const handleUpdateSettings = (patch: Partial<EditorSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    batch.reset('all');
    setOutput((prev) => ({
      outputFormat: patch.outputFormat ?? prev.outputFormat,
      quality: patch.quality ?? prev.quality,
    }));
    // Kırpma sekmesi özgün görseli gösterir; dönüşün sonucu önizlemede görünür
    const shownInPreview = ['rotation', 'flipH', 'flipV', ...Object.keys(NO_ADJUSTMENTS)];
    if (shownInPreview.some((key) => key in patch)) setView('preview');
    if ('aspectRatio' in patch) {
      setView('crop');
      // Oran seçilince o orandaki en büyük alan ortada seçili gelir; yoksa düğme hiçbir şey yapmamış görünür
      const aspect = getNumericAspectRatio(patch.aspectRatio ?? 'free');
      if (aspect && imageInfo) {
        const width = Math.min(100, (aspect / imageInfo.aspectRatio) * 100);
        const height = Math.min(100, (imageInfo.aspectRatio / aspect) * 100);
        handleCropChange({ unit: '%', x: (100 - width) / 2, y: (100 - height) / 2, width, height });
      }
    }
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

      const info = await loadOriginalImage(await toReadable(file));
      setImageInfo(info);
      setView('crop');

      // Reset editor parameters to fresh image state
      setCrop(undefined);
      setCompletedCrop(undefined);
      setSettings({ ...freshSettings(info.width, info.height), ...output });

      setSuccessMessage(t('"{0}" yüklendi ({1} × {2} px).', file.name, info.width, info.height));
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Görsel yüklenemedi: {0}', error.message));
    } finally {
      setIsProcessing(false);
    }
  };

  /** Çoklu düzenlemede başka fotoğrafa geçer; yapılan düzenleme ona uyarlanır */
  const showPhoto = async (file: File, isFirst = false) => {
    try {
      const info = await loadOriginalImage(file);
      if (imageInfo) URL.revokeObjectURL(imageInfo.url);
      if (imageInfo && !isFirst) {
        const next = planFor(info, { reference: imageInfo, crop: completedCrop, settings });
        setSettings(next.settings);
        setCompletedCrop(next.crop);
        setCrop(next.percentCrop);
      } else {
        setSettings({ ...freshSettings(info.width, info.height), ...output });
      }
      setImageInfo(info);
      setShown(file);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage((err as Error).message);
    }
  };

  const handleFiles = async (files: File[]) => {
    const photos = files.filter((file) => file.type.startsWith('image/') || isHeic(file));
    if (photos.length === 0) {
      setErrorMessage(t('Lütfen geçerli bir görsel dosyası yükleyin (PNG, JPG, WebP).'));
      return;
    }
    if (photos.length === 1 && !batch.isActive) {
      handleLoadFile(photos[0]);
      return;
    }
    setIsProcessing(true);
    const readable = await toReadableAll(photos);
    setIsProcessing(false);
    batch.add(readable);
    if (batch.isActive) return;
    setSuccessMessage(null);
    setCrop(undefined);
    setCompletedCrop(undefined);
    await showPhoto(readable[0], true);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(Array.from(e.target.files));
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

  useIncomingFiles({
    accept: 'image/*',
    multiple: true,
    disabled: isProcessing || batch.isBusy,
    onFiles: handleFiles,
  });

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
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
      setSettings({ ...freshSettings(sample.info.width, sample.info.height), ...output });

      setSuccessMessage(t('Örnek görsel başarıyla yüklendi. Düzenleme yapabilirsiniz.'));
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Örnek yüklenemedi: {0}', error.message));
    } finally {
      setIsProcessing(false);
    }
  };

  // Crop change callback from ReactCrop
  const handleCropChange = (percentCrop: PercentCrop) => {
    if (!imageInfo) return;
    setCrop(percentCrop);
    // Ekrandaki görsel küçültülmüş olabilir; dışa aktarma gerçek pikselle çalışır
    const natural: PixelCrop = {
      unit: 'px',
      x: (percentCrop.x / 100) * imageInfo.width,
      y: (percentCrop.y / 100) * imageInfo.height,
      width: (percentCrop.width / 100) * imageInfo.width,
      height: (percentCrop.height / 100) * imageInfo.height,
    };
    const isActive = natural.width >= 1 && natural.height >= 1;
    setCompletedCrop(isActive ? natural : undefined);
    batch.reset('all');
    setSettings((prev) => ({
      ...prev,
      scalePercent: null,
      targetWidth: isActive ? Math.round(natural.width) : imageInfo.width,
      targetHeight: isActive ? Math.round(natural.height) : imageInfo.height,
    }));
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
        ...NO_ADJUSTMENTS, // renk ayarları kırpmaya işlenmez, indirirken uygulanır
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

      setSuccessMessage(t('Kırpma uygulandı ({0} × {1} px).', newInfo.width, newInfo.height));
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Kırpma uygulanamadı: {0}', error.message));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClearCrop = () => {
    batch.reset('all');
    setCrop(undefined);
    setCompletedCrop(undefined);
    if (imageInfo) {
      setSettings((prev) => ({
        ...prev,
        scalePercent: null,
        targetWidth: imageInfo.width,
        targetHeight: imageInfo.height,
      }));
    }
  };

  // Reset to original image parameters
  const handleReset = () => {
    if (!imageInfo) return;
    batch.reset('all');
    setCrop(undefined);
    setCompletedCrop(undefined);
    const fresh = freshSettings(imageInfo.width, imageInfo.height);
    setSettings(fresh);
    setOutput({ outputFormat: fresh.outputFormat, quality: fresh.quality });
    setSuccessMessage(t('Tüm düzenlemeler orijinal haline sıfırlandı.'));
  };

  // Clear / remove current image
  const handleRemoveImage = () => {
    if (imageInfo?.url) {
      URL.revokeObjectURL(imageInfo.url);
    }
    batch.clear();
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

      const downloadName = outputName(imageInfo.name, res.blob);

      downloadBlob(res.blob, downloadName);
      setSuccessMessage(
        t('"{0}" başarıyla kaydedildi ({1}).', downloadName, formatBytes(res.size))
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Görsel dışa aktarılamadı: {0}', error.message));
    } finally {
      setIsProcessing(false);
    }
  };

  const applyToAll: BatchTask = async (file) => {
    if (!imageInfo) return null;
    const info = await loadOriginalImage(file);
    try {
      const image = new Image();
      image.src = info.url;
      await image.decode();
      const own = planFor(info, { reference: imageInfo, crop: completedCrop, settings });
      const result = await exportEditedImage(image, own.settings, info.type, own.crop);
      URL.revokeObjectURL(result.url);
      const isTurned = own.settings.rotation % 180 !== 0;
      const [width, height] = [own.settings.targetWidth, own.settings.targetHeight];
      const size = isTurned ? `${height} × ${width}` : `${width} × ${height}`;
      return {
        blob: result.blob,
        name: outputName(info.name, result.blob),
        note: `${size} px · ${formatBytes(result.size)}`,
      };
    } finally {
      URL.revokeObjectURL(info.url);
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* Hidden File Picker */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/jpg,image/webp,image/avif,image/bmp,image/gif,.heic,.heif"
          onChange={handleFileInputChange}
          className="hidden"
        />

        {/* ─── Top Info & Action Bar ─── */}
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="text-muted">
              <FileImage size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2">
                <h2 className="text-sm sm:text-base font-semibold text-ink truncate max-w-full sm:max-w-md">
                  {imageInfo ? imageInfo.name : t('Görsel Yükleyin')}
                </h2>
                {imageInfo && (
                  <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium bg-sunken text-muted font-mono">
                    {imageInfo.width} × {imageInfo.height} px
                  </span>
                )}
              </div>
              <p className="text-xs text-muted">
                {imageInfo
                  ? t('Boyut: {0} — İstediğiniz oranda kırpın, boyutlandırın veya döndürün', formatBytes(imageInfo.size))
                  : t('Görselinizi yükleyerek dilediğiniz gibi kırpın, boyutlandırın ve döndürün')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={batch.isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 py-2 px-3.5 rounded-lg bg-enamel raised hover:bg-enamel-hover text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <FileImage size={15} />
              <span>{batch.isActive ? t('Dosya ekle') : imageInfo ? t('Farklı Görsel Seç') : t('Görsel Seç')}</span>
            </button>

            {!imageInfo && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleLoadSample}
                className="flex items-center gap-1.5 py-2 px-3.5 rounded-lg bg-sunken hover:bg-line text-ink hover:text-ink border border-line text-xs font-medium transition-colors disabled:opacity-50"
              >
                <span>{t('Örnek Görsel ile Dene')}</span>
              </button>
            )}

            {imageInfo && (
              <button
                type="button"
                disabled={isProcessing || batch.isBusy}
                onClick={handleRemoveImage}
                className="flex items-center gap-1.5 py-2 px-3 rounded-lg bg-sunken hover:bg-line text-muted hover:text-ink border border-line text-xs font-medium transition-colors disabled:opacity-50"
              >
                <RotateCcw size={14} />
                <span>{t('Kaldır')}</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Feedback Alerts ─── */}
        {errorMessage && (
          <div className="flex items-center justify-between p-4 rounded-lg bg-bad-soft border border-bad/40 text-bad text-xs sm:text-sm">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={18} className="text-bad flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="p-1 rounded-md hover:bg-sunken text-bad"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center justify-between p-4 rounded-lg bg-good-soft border border-good/40 text-good text-xs sm:text-sm">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={18} className="text-good flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              onClick={() => setSuccessMessage(null)}
              className="p-1 rounded-md hover:bg-sunken text-good"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {batch.isActive && (
          <PhotoPager
            files={batch.items.map(({ file }) => file)}
            current={shown}
            disabled={batch.isBusy}
            onPick={(file) => showPhoto(file)}
          />
        )}

        {/* ─── Main Editor Workspace ─── */}
        {!imageInfo ? (
          /* Empty State: Dropzone */
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative flex flex-col items-center justify-center p-8 sm:p-14 rounded-lg border border-dashed transition-colors cursor-pointer select-none group text-center ${
              isDragging
                ? 'border-ink bg-sunken'
                : 'border-line-strong hover:border-brand bg-panel hover:bg-panel'
            }`}
          >
            <div className="mb-3 text-muted">
              <UploadCloud size={36} />
            </div>

            <h3 className="text-base sm:text-lg font-semibold text-ink mb-1">
              {t('Düzenlemek istediğiniz görseli buraya sürükleyin')}
            </h3>
            <p className="text-xs sm:text-sm text-muted max-w-md mb-5">
              {t('veya bilgisayarınızdan bir görsel seçmek için tıklayın (PNG, JPG, WebP).')}{' '}
              {t('Birden çok fotoğraf seçerseniz aynı düzenleme hepsine uygulanır.')}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
              {[
                t('Serbest / 1:1 / 16:9 / 9:16 Kırpma'),
                t('Piksel & Yüzde Boyutlandırma'),
                t('90° Döndürme & Çevirme (Flip)'),
                t('Kayıpsız / Yüksek Kalite İndirme'),
              ].map((feat) => (
                <span
                  key={feat}
                  className="px-2.5 py-1 rounded-md bg-sunken border border-line text-xs text-ink font-medium"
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
                className="py-2.5 px-5 rounded-lg bg-enamel raised hover:bg-enamel-hover text-white font-semibold text-xs sm:text-sm transition-colors"
              >
                {t('Görsel Dosyası Seç')}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSample();
                }}
                className="flex items-center gap-1.5 py-2.5 px-4 rounded-lg bg-sunken hover:bg-line border border-line text-ink hover:text-ink text-xs sm:text-sm font-medium transition-colors"
              >
                <span>{t('Örnek Görsel ile Başla')}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Populated State: Workspace Canvas Area (2 cols) + Controls Sidebar (1 col) */
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-5 items-start">
            {/* Left 2 Columns: Canvas Workspace */}
            <div className="min-w-0" inert={batch.isBusy}>
              <EditorCanvasArea
                imageInfo={imageInfo}
                imageRef={imageElementRef}
                settings={plan?.settings ?? settings}
                crop={crop}
                onCropChange={handleCropChange}
                onImageLoad={handleImageLoad}
                completedCrop={plan ? plan.crop : completedCrop}
                view={view}
                onViewChange={setView}
              />
            </div>

            {/* Right 1 Column: Tools Sidebar */}
            <div className="flex min-w-0 flex-col gap-5">
              <div inert={batch.isBusy} className={batch.isBusy ? 'opacity-60' : ''}><EditorSidebar
                imageInfo={imageInfo}
                sourceWidth={Math.round(completedCrop?.width ?? imageInfo.width)}
                sourceHeight={Math.round(completedCrop?.height ?? imageInfo.height)}
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                onReset={handleReset}
                onApplyCrop={batch.isActive ? undefined : handleApplyCrop}
                onClearCrop={handleClearCrop}
                hasActiveCrop={Boolean(completedCrop && completedCrop.width > 0)}
                onDownload={batch.isActive ? undefined : handleDownload}
                isProcessing={isProcessing}
              /></div>
              {batch.isActive && (
                <BatchList
                  batch={batch}
                  task={applyToAll}
                  runLabel={t('Hepsine uygula')}
                  zipName={`${t('duzenlenmis')}.zip`}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
