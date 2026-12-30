import { toReadable } from '../../../config/heic';
import { useState, useRef, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  UploadCloud,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  FileImage,
  Layers,
  ArrowUpDown,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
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
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { t } from '../../../i18n';

const tool = getToolById('image-to-pdf')!;

export default function ImageToPdf(): ReturnType<FC> {
  const [images, setImages] = useState<ImageFileItem[]>([]);
  const [settings, setSettings] = useRemembered<PdfSettings>('image-pdf', {
    pageSize: 'a4',
    orientation: 'portrait',
    margin: 'none',
    imageFit: 'contain',
    fileName: 'tackla-converted',
  }, ['fileName']);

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
      const file = await toReadable(fileList[i]);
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
        setErrorMessage(t('"{0}" dosyası yüklenemedi: {1}', file.name, error.message));
      }
    }

    if (newItems.length > 0) {
      setImages((prev) => [...prev, ...newItems]);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(Array.from(e.target.files)); // kopya: girdi sıfırlanınca FileList boşalır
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

  useIncomingFiles({ accept: 'image/*', multiple: true, disabled: isProcessing, onFiles: handleFiles });

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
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
    setProgressStatus(t('Örnek görseller hazırlanıyor...'));

    try {
      const samples = await createSampleImages();
      setImages((prev) => [...prev, ...samples]);
      setSuccessMessage(t('3 adet örnek test görseli başarıyla yüklendi.'));
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Örnekler oluşturulamadı: {0}', error.message));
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
    setProgressStatus(t('Dönüştürme işlemi başlatılıyor...'));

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
        t('PDF başarıyla oluşturuldu ({0}) ve indirildi!', formatBytes(blob.size))
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('PDF oluşturulurken hata meydana geldi: {0}', error.message));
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
          accept="image/png,image/jpeg,image/jpg,image/webp,image/avif,image/bmp,image/gif,.heic,.heif"
          onChange={handleFileInputChange}
          className="hidden"
        />

        {/* ─── Top Action & Summary Bar ─── */}
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <div className="text-muted">
              <Layers size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-ink">
                  {t('Görsel Listesi')}
                </h2>
                <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium bg-sunken text-muted">
                  {t('{0} Sayfa', images.length)}
                </span>
              </div>
              <p className="text-xs text-muted">
                {images.length === 0
                  ? t('PDF sayfalarına dönüştürmek istediğiniz görselleri ekleyin')
                  : t('Toplam boyut: {0} — Sıralamayı oklarla değiştirebilirsiniz', formatBytes(totalSize))}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 py-2 px-3.5 rounded-lg bg-enamel raised hover:bg-enamel-hover text-white text-xs font-semibold transition-colors"
            >
              <Plus size={15} />
              <span>{t('Yeni Görseller Ekle')}</span>
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleLoadSamples}
              className="flex items-center gap-1.5 py-2 px-3 rounded-lg bg-sunken hover:bg-line text-ink hover:text-ink border border-line text-xs font-medium transition-colors disabled:opacity-50"
            >
              <span>{t('Örnek Yükle')}</span>
            </button>

            {images.length > 0 && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleClearAll}
                className="flex items-center gap-1.5 py-2 px-3 rounded-lg text-muted border text-xs font-medium transition-colors disabled:opacity-50 hover:text-bad border-line"
              >
                <Trash2 size={14} />
                <span>{t('Tümünü Temizle')}</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Feedback Messages ─── */}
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

        {/* ─── Main Two-Column Layout ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-5 items-start">
          {/* Left Side: Drag-and-Drop & Image List (2 cols) */}
          <div className="flex flex-col gap-4">
            {images.length === 0 ? (
              /* Empty State: Large Dropzone */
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
                  {t('Görsellerinizi buraya sürükleyip bırakın')}
                </h3>
                <p className="text-xs sm:text-sm text-muted max-w-md mb-5">
                  {t('veya bilgisayarınızdan çoklu görsel seçmek için tıklayın.')}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
                  {['PNG', 'JPG', 'JPEG', 'WEBP'].map((fmt) => (
                    <span
                      key={fmt}
                      className="px-2.5 py-1 rounded-md bg-sunken border border-line font-mono text-xs text-ink font-semibold"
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
                    className="py-2.5 px-5 rounded-lg bg-enamel raised hover:bg-enamel-hover text-white font-semibold text-xs sm:text-sm transition-colors"
                  >
                    {t('Görselleri Seç')}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLoadSamples();
                    }}
                    className="flex items-center gap-1.5 py-2.5 px-4 rounded-lg bg-sunken hover:bg-line border border-line text-ink hover:text-ink text-xs sm:text-sm font-medium transition-colors"
                  >
                    <span>{t('Örnek Görsellerle Dene')}</span>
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
                  className={`flex items-center justify-center gap-2.5 p-3 rounded-lg border border-dashed transition-colors cursor-pointer text-xs font-medium select-none ${
                    isDragging
                      ? 'border-ink bg-sunken text-ink'
                      : 'border-line-strong hover:border-brand bg-panel text-muted hover:text-ink'
                  }`}
                >
                  <UploadCloud size={16} className="text-muted" />
                  <span>{t('Daha fazla görsel eklemek için buraya sürükleyin veya tıklayın')}</span>
                </div>

                {/* List Header with Reorder Hint */}
                <div className="flex items-center justify-between text-xs text-muted px-1">
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown size={13} className="text-muted" />
                    <span>{t('PDF içindeki sayfa sırası yukarıdan aşağıyadır')}</span>
                  </div>
                  <span>{t('{0} / {1} Sayfa', images.length, images.length)}</span>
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
          <div className="min-w-0">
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
            className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="surface relative max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 border-b border-line bg-sunken">
                <div className="flex items-center gap-2 truncate pr-4">
                  <FileImage size={18} className="text-muted flex-shrink-0" />
                  <span className="text-sm font-semibold text-ink truncate">
                    {previewItem.name}
                  </span>
                  <span className="text-xs text-muted font-mono">
                    ({previewItem.width} × {previewItem.height} px)
                  </span>
                </div>
                <button
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg hover:bg-sunken text-muted hover:text-ink transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Image View */}
              <div className="p-4 flex items-center justify-center bg-sunken overflow-auto max-h-[75vh]">
                <img
                  src={previewItem.previewUrl}
                  alt={previewItem.name}
                  className="max-h-[70vh] w-auto object-contain rounded-lg border border-line"
                />
              </div>

              {/* Modal Footer */}
              <div className="p-3 bg-sunken border-t border-line flex items-center justify-between text-xs text-muted">
                <span>{t('Boyut: {0}', formatBytes(previewItem.size))}</span>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="py-1 px-3 rounded-md bg-sunken hover:bg-line text-ink font-medium transition-colors"
                >
                  {t('Kapat')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
