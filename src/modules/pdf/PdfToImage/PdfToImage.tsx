import { useState, useRef, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  UploadCloud,
  FileDown,
  AlertCircle,
  CheckCircle2,
  X,
  FileText,
  RotateCcw,
  Images,
  CheckSquare,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { ExportSettings, PdfPageInfo, LoadedPdfInfo } from './types';
import {
  loadPdfDocument,
  renderPageThumbnail,
  renderPageToBlob,
  exportPagesToZip,
  createSamplePdf,
  downloadBlob,
  formatBytes,
} from './utils';
import { PageThumbnailCard } from './PageThumbnailCard';
import { PdfToImageSettingsPanel } from './PdfToImageSettingsPanel';

const tool = getToolById('pdf-to-image')!;

export default function PdfToImage(): ReturnType<FC> {
  const [doc, setDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [docInfo, setDocInfo] = useState<LoadedPdfInfo | null>(null);
  const [pages, setPages] = useState<PdfPageInfo[]>([]);

  const [settings, setSettings] = useState<ExportSettings>({
    format: 'png',
    scale: 1.5,
    quality: 90,
  });

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [previewPage, setPreviewPage] = useState<PdfPageInfo | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUpdateSettings = (patch: Partial<ExportSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  // Process a loaded PDF buffer
  const processPdfBuffer = async (buffer: ArrayBuffer, fileName: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);
    setProgressPercent(10);
    setProgressStatus('PDF belgesi taranıyor...');

    try {
      // Clean up any existing page thumbnails
      pages.forEach((p) => {
        if (p.thumbnailUrl) URL.revokeObjectURL(p.thumbnailUrl);
      });

      const size = buffer.byteLength; // pdf.js buffer'ı devralır, sonrasında 0 olur
      const loadedDoc = await loadPdfDocument(buffer);
      const totalPages = loadedDoc.numPages;

      setDoc(loadedDoc);
      setDocInfo({
        name: fileName,
        size,
        pageCount: totalPages,
        buffer,
      });

      // Prepare initial skeleton page cards
      const initialPages: PdfPageInfo[] = [];
      for (let i = 1; i <= totalPages; i++) {
        initialPages.push({
          pageNumber: i,
          width: 0,
          height: 0,
          thumbnailUrl: '',
          isSelected: true, // Default to all selected
          isLoadingThumbnail: true,
        });
      }
      setPages(initialPages);

      // Progressively render thumbnails in background
      for (let i = 1; i <= totalPages; i++) {
        try {
          const page = await loadedDoc.getPage(i);
          const thumb = await renderPageThumbnail(page, 320);

          setPages((prev) =>
            prev.map((p) =>
              p.pageNumber === i
                ? {
                    ...p,
                    width: thumb.width,
                    height: thumb.height,
                    thumbnailUrl: thumb.thumbnailUrl,
                    isLoadingThumbnail: false,
                  }
                : p
            )
          );
        } catch {
          setPages((prev) =>
            prev.map((p) =>
              p.pageNumber === i ? { ...p, isLoadingThumbnail: false } : p
            )
          );
        }
      }

      setSuccessMessage(
        `"${fileName}" (${totalPages} sayfa) başarıyla yüklendi. Görselleri dışa aktarabilirsiniz.`
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`PDF dosyası açılamadı: ${error.message}`);
      setDoc(null);
      setDocInfo(null);
      setPages([]);
    } finally {
      setIsProcessing(false);
      setProgressPercent(0);
      setProgressStatus('');
    }
  };

  const handleFileInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const buffer = await file.arrayBuffer();
      processPdfBuffer(buffer, file.name);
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

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (
        file.name.toLowerCase().endsWith('.pdf') ||
        file.type === 'application/pdf'
      ) {
        const buffer = await file.arrayBuffer();
        processPdfBuffer(buffer, file.name);
      } else {
        setErrorMessage('Lütfen geçerli bir .pdf dosyası yükleyin.');
      }
    }
  };

  // Load Sample Demo PDF
  const handleLoadSample = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsProcessing(true);
    setProgressPercent(15);
    setProgressStatus('Örnek PDF belgesi hazırlanıyor...');

    try {
      const sampleBuffer = await createSamplePdf();
      await processPdfBuffer(sampleBuffer, 'tackla_ornek_rapor_3sayfa.pdf');
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Örnek PDF oluşturulamadı: ${error.message}`);
      setIsProcessing(false);
    }
  };

  // Toggle selection for a single page
  const handleToggleSelect = (pageNumber: number) => {
    setPages((prev) =>
      prev.map((p) =>
        p.pageNumber === pageNumber ? { ...p, isSelected: !p.isSelected } : p
      )
    );
  };

  // Select all pages
  const handleSelectAll = () => {
    setPages((prev) => prev.map((p) => ({ ...p, isSelected: true })));
  };

  // Deselect all pages
  const handleDeselectAll = () => {
    setPages((prev) => prev.map((p) => ({ ...p, isSelected: false })));
  };

  // Reset / Clear loaded PDF
  const handleClear = () => {
    pages.forEach((p) => {
      if (p.thumbnailUrl) URL.revokeObjectURL(p.thumbnailUrl);
    });
    setDoc(null);
    setDocInfo(null);
    setPages([]);
    setErrorMessage(null);
    setSuccessMessage(null);
    setPreviewPage(null);
  };

  // Download a single page immediately
  const handleDownloadSingle = async (pageNumber: number) => {
    if (!doc || !docInfo) return;

    setErrorMessage(null);
    try {
      const page = await doc.getPage(pageNumber);
      const blob = await renderPageToBlob(
        page,
        settings.format,
        settings.scale,
        settings.quality
      );

      const ext = settings.format === 'png' ? 'png' : 'jpg';
      const cleanName = docInfo.name
        .replace(/\.pdf$/i, '')
        .replace(/[/\\?%*:|"<>]/g, '_');
      const filename = `${cleanName}_sayfa_${pageNumber}.${ext}`;

      downloadBlob(blob, filename);
      setSuccessMessage(
        `Sayfa ${pageNumber} (${formatBytes(blob.size)}) başarıyla indirildi.`
      );
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Sayfa ${pageNumber} dönüştürülemedi: ${error.message}`);
    }
  };

  // Export selected pages as ZIP
  const handleExportZip = async () => {
    if (!doc || !docInfo) return;

    const selectedNumbers = pages
      .filter((p) => p.isSelected)
      .map((p) => p.pageNumber);

    if (selectedNumbers.length === 0) {
      setErrorMessage('Lütfen indirmek için en az 1 sayfa seçin.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setProgressPercent(5);
    setProgressStatus('Dışa aktarma başlatılıyor...');

    try {
      const zipBlob = await exportPagesToZip(
        doc,
        selectedNumbers,
        docInfo.name,
        settings,
        (current, total, status) => {
          const percent = Math.round((current / total) * 90);
          setProgressPercent(percent);
          setProgressStatus(status);
        }
      );

      setProgressPercent(100);
      setProgressStatus('İndirme hazırlanıyor...');

      const cleanName = docInfo.name
        .replace(/\.pdf$/i, '')
        .replace(/[/\\?%*:|"<>]/g, '_');
      const zipFilename = `${cleanName}_${selectedNumbers.length}_sayfa.zip`;

      downloadBlob(zipBlob, zipFilename);
      setSuccessMessage(
        `${selectedNumbers.length} sayfa ZIP olarak (${formatBytes(zipBlob.size)}) indirildi!`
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

  const selectedCount = useMemo(
    () => pages.filter((p) => p.isSelected).length,
    [pages]
  );

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* Hidden File Picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileInputChange}
          className="hidden"
        />

        {/* ─── Top Action & Document Header ─── */}
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="text-muted">
              <Images size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2">
                <h2 className="text-sm sm:text-base font-semibold text-ink truncate max-w-full sm:max-w-md">
                  {docInfo ? docInfo.name : 'PDF Belgesi Yükleyin'}
                </h2>
                {docInfo && (
                  <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium bg-sunken text-muted">
                    {docInfo.pageCount} Sayfa
                  </span>
                )}
              </div>
              <p className="text-xs text-muted">
                {docInfo
                  ? `Dosya boyutu: ${formatBytes(docInfo.size)} — İstediğiniz sayfaları işaretleyip dışa aktarabilirsiniz`
                  : 'PDF sayfalarını yüksek çözünürlüklü PNG veya JPEG görsellerine dönüştürün'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 py-2 px-3.5 rounded-lg bg-enamel raised hover:bg-enamel-hover text-white text-xs font-semibold transition-colors"
            >
              <FileDown size={15} />
              <span>{docInfo ? 'Farklı PDF Yükle' : 'PDF Seç'}</span>
            </button>

            {!docInfo && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleLoadSample}
                className="flex items-center gap-1.5 py-2 px-3.5 rounded-lg bg-sunken hover:bg-line text-ink hover:text-ink border border-line text-xs font-medium transition-colors disabled:opacity-50"
              >
                <span>Örnek PDF ile Dene</span>
              </button>
            )}

            {docInfo && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleClear}
                className="flex items-center gap-1.5 py-2 px-3 rounded-lg bg-sunken hover:bg-line text-muted hover:text-ink border border-line text-xs font-medium transition-colors disabled:opacity-50"
              >
                <RotateCcw size={14} />
                <span>Temizle</span>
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
        {!docInfo ? (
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
              PDF dosyanızı buraya sürükleyip bırakın
            </h3>
            <p className="text-xs sm:text-sm text-muted max-w-md mb-5">
              veya bilgisayarınızdan bir PDF dosyası seçmek için tıklayın.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
              {['Tüm Sayfaları Önizle', 'PNG / JPEG Çıktısı', '2x & 300 DPI Destekli', 'Toplu ZIP İndirme'].map(
                (feat) => (
                  <span
                    key={feat}
                    className="px-2.5 py-1 rounded-md bg-sunken border border-line text-xs text-ink font-medium"
                  >
                    {feat}
                  </span>
                )
              )}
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
                PDF Dosyası Seç
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSample();
                }}
                className="flex items-center gap-1.5 py-2.5 px-4 rounded-lg bg-sunken hover:bg-line border border-line text-ink hover:text-ink text-xs sm:text-sm font-medium transition-colors"
              >
                <span>Örnek PDF ile Başla</span>
              </button>
            </div>
          </div>
        ) : (
          /* Populated State: Grid of Thumbnails + Sticky Settings Sidebar */
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-5 items-start">
            {/* Left 2 Columns: Thumbnail Grid */}
            <div className="flex flex-col gap-4">
              {/* Selection Bar */}
              <div className="surface flex items-center justify-between p-3 px-4 text-xs text-muted">
                <div className="flex items-center gap-2">
                  <CheckSquare size={15} className="text-muted" />
                  <span className="font-semibold text-ink">
                    {selectedCount} / {pages.length} Sayfa Seçili
                  </span>
                </div>
                <span>Sayfayı seçmek veya kaldırmak için kartına tıklayın</span>
              </div>

              {/* Thumbnails Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
                {pages.map((p) => (
                  <PageThumbnailCard
                    key={p.pageNumber}
                    page={p}
                    settings={settings}
                    onToggleSelect={handleToggleSelect}
                    onDownloadSingle={handleDownloadSingle}
                    onPreview={(clicked) => setPreviewPage(clicked)}
                    isProcessing={isProcessing}
                  />
                ))}
              </div>
            </div>

            {/* Right 1 Column: Export Settings & ZIP Button */}
            <div className="min-w-0">
              <PdfToImageSettingsPanel
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                selectedCount={selectedCount}
                totalCount={pages.length}
                onSelectAll={handleSelectAll}
                onDeselectAll={handleDeselectAll}
                isProcessing={isProcessing}
                progressPercent={progressPercent}
                progressStatus={progressStatus}
                onExportZip={handleExportZip}
              />
            </div>
          </div>
        )}

        {/* ─── Lightbox / Enlarged Page Preview Modal ─── */}
        {previewPage && (
          <div
            onClick={() => setPreviewPage(null)}
            className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="surface relative max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 border-b border-line bg-sunken">
                <div className="flex items-center gap-2 truncate pr-4">
                  <FileText size={18} className="text-muted flex-shrink-0" />
                  <span className="text-sm font-semibold text-ink truncate">
                    Sayfa {previewPage.pageNumber}
                  </span>
                  {docInfo && (
                    <span className="text-xs text-muted truncate">
                      • {docInfo.name}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setPreviewPage(null)}
                  className="p-1.5 rounded-lg hover:bg-sunken text-muted hover:text-ink transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Preview Body */}
              <div className="p-4 flex items-center justify-center bg-sunken overflow-auto max-h-[75vh]">
                {previewPage.thumbnailUrl ? (
                  <img
                    src={previewPage.thumbnailUrl}
                    alt={`Sayfa ${previewPage.pageNumber}`}
                    className="max-h-[70vh] w-auto object-contain rounded-lg border border-line"
                  />
                ) : (
                  <div className="text-xs text-muted">
                    Önizleme yüklenemedi
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-3.5 bg-sunken border-t border-line flex items-center justify-between text-xs">
                <span className="text-muted font-mono">
                  {previewPage.width} × {previewPage.height} pt
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleDownloadSingle(previewPage.pageNumber);
                    }}
                    className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-enamel raised hover:bg-enamel-hover text-white font-semibold transition-colors"
                  >
                    <FileDown size={14} />
                    <span>Bu Sayfayı İndir ({settings.format.toUpperCase()})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewPage(null)}
                    className="py-1.5 px-3 rounded-lg bg-sunken hover:bg-line text-ink font-medium transition-colors"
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
