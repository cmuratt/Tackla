import { useState, useRef, useEffect, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  UploadCloud,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  FileImage,
  Layers,
  Download,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import type { ConverterSettings, ImageItem, TargetFormat } from './types';
import {
  loadHeicInfo,
  loadImageInfo,
  convertSingleImage,
  createSampleImages,
  currentBlob,
  exportAllToZip,
  recipeOf,
  downloadBlob,
  formatBytes,
} from './utils';
import { ImageCard } from './ImageCard';
import { ConverterSettingsPanel } from './ConverterSettingsPanel';
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { isHeic } from '../../../config/heic';
import { t } from '../../../i18n';

const tool = getToolById('image-converter')!;

export default function ImageConverter(): ReturnType<FC> {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [settings, setSettings] = useRemembered<ConverterSettings>('image-convert', {
    targetFormat: 'webp',
    quality: 80,
    maxDimension: 0,
    targetKB: 0,
  });

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [openingName, setOpeningName] = useState<string | null>(null);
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
                  convertedRecipe: recipeOf(item, settings),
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
          // Eski sonuç kalır, yalnızca bekleme göstergesi kapanır
          if (!isCancelled) {
            setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, isConverting: false } : it)));
          }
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
    // Paneldeki biçim bütün listeye uygulanır; karttan yapılan tekil seçim sonradan yine değiştirilebilir
    if (patch.targetFormat) {
      setItems((prev) => prev.map((it) => ({ ...it, customFormat: undefined, isConverting: true })));
    }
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
              convertedRecipe: recipeOf(item, currentSettings),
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
    const validExtensions = ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.bmp', '.gif', '.svg', '.heic', '.heif'];
    const newItems: ImageItem[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const lower = file.name.toLowerCase();
      const isValid =
        file.type.startsWith('image/') ||
        validExtensions.some((ext) => lower.endsWith(ext));

      if (!isValid) continue;

      try {
        if (isHeic(file)) setOpeningName(file.name);
        const info = await (isHeic(file) ? loadHeicInfo(file) : loadImageInfo(file));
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
        setErrorMessage(t('"{0}" dosyası okunamadı: {1}', file.name, error.message));
      }
    }

    setOpeningName(null);

    if (newItems.length > 0) {
      setItems((prev) => [...prev, ...newItems]);

      // Convert newly added items immediately
      newItems.forEach((item) => convertItem(item, settings));
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(Array.from(e.target.files)); // kopya: girdi sıfırlanınca FileList boşalır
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

  useIncomingFiles({ accept: 'image/*,.heic,.heif', multiple: true, disabled: isProcessing, onFiles: handleFiles });

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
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
    setProgressStatus(t('Örnek görseller hazırlanıyor...'));

    try {
      const samples = await createSampleImages();
      setItems((prev) => [...prev, ...samples]);
      samples.forEach((sample) => convertItem(sample, settings));
      setSuccessMessage(t('3 adet yüksek çözünürlüklü örnek görsel yüklendi.'));
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Örnekler oluşturulamadı: {0}', error.message));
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
      const blobToDownload = await currentBlob(item, settings);

      const format = item.customFormat || settings.targetFormat;
      const ext = format === 'jpeg' ? 'jpg' : format;
      const baseName = item.name.substring(0, item.name.lastIndexOf('.')) || item.name;
      const fileName = `${baseName}_converted.${ext}`;

      downloadBlob(blobToDownload, fileName);
      setSuccessMessage(t('"{0}" başarıyla indirildi ({1}).', fileName, formatBytes(blobToDownload.size)));
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('İndirme başarısız: {0}', error.message));
    }
  };

  // Batch download all images as ZIP
  const handleExportAllZip = async () => {
    if (items.length === 0) return;

    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setProgressPercent(10);
    setProgressStatus(t('Görseller hazırlanıyor...'));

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
      setProgressStatus(t('ZIP arşivi indiriliyor...'));

      const zipName = `tackla_converted_${items.length}_${t('gorsel')}.zip`;
      downloadBlob(zipBlob, zipName);

      setSuccessMessage(
        t('{0} görsel ZIP olarak ({1}) indirildi!', items.length, formatBytes(zipBlob.size))
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('ZIP arşivi oluşturulamadı: {0}', error.message));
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
          accept="image/png,image/jpeg,image/jpg,image/webp,image/avif,image/bmp,image/gif,image/heic,image/heif,.heic,.heif"
          onChange={handleFileInputChange}
          className="hidden"
        />

        {openingName && (
          <p role="status" className="surface p-4 text-sm font-semibold">
            {t('"{0}" açılıyor, iPhone fotoğrafları birkaç saniye sürebilir.', openingName)}
          </p>
        )}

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
                  {t('{0} Dosya', items.length)}
                </span>
              </div>
              <p className="text-xs text-muted">
                {items.length === 0
                  ? t('Formatını dönüştürmek veya sıkıştırmak istediğiniz görselleri ekleyin')
                  : t('Toplam boyut: {0} — Gerçek zamanlı optimize ediliyor', formatBytes(totalOriginalSize))}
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

            {items.length > 0 && (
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

        {/* ─── Main Content Layout ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-5 items-start">
          {/* Left Side: Drag-and-Drop & Image List (2 cols) */}
          <div className="flex flex-col gap-4">
            {items.length === 0 ? (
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
                  {['PNG', 'JPG', 'JPEG', 'WEBP', 'AVIF', 'BMP'].map((fmt) => (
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
              /* Populated State: Compact Dropzone Banner + Image List */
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
          <div className="min-w-0">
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
            className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="surface relative max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col"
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

              {/* Modal Body */}
              <div className="p-4 flex items-center justify-center bg-sunken overflow-auto max-h-[75vh]">
                <img
                  src={previewItem.convertedUrl || previewItem.previewUrl}
                  alt={previewItem.name}
                  className="max-h-[70vh] w-auto object-contain rounded-lg border border-line"
                />
              </div>

              {/* Modal Footer */}
              <div className="p-3.5 bg-sunken border-t border-line flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="text-muted">
                    {t('Orijinal: {0}', formatBytes(previewItem.originalSize))}
                  </span>
                  {previewItem.convertedSize && (
                    <span className="font-semibold text-good">
                      {t('Optimize: {0}', formatBytes(previewItem.convertedSize))}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(previewItem)}
                    className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-enamel raised hover:bg-enamel-hover text-white font-semibold transition-colors"
                  >
                    <Download size={14} />
                    <span>{t('Bu Görseli İndir')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="py-1.5 px-3 rounded-lg bg-sunken hover:bg-line text-ink font-medium transition-colors"
                  >
                    {t('Kapat')}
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
