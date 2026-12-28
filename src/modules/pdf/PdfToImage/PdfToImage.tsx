import { useState, useRef, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  UploadCloud,
  FileDown,
  Sparkles,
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
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-violet-600/15 border border-violet-500/25 text-violet-400">
              <Images size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white truncate max-w-[280px] sm:max-w-md">
                  {docInfo ? docInfo.name : 'PDF Belgesi Yükleyin'}
                </h2>
                {docInfo && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                    {docInfo.pageCount} Sayfa
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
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
              className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-md shadow-violet-600/25 transition-all active:scale-95"
            >
              <FileDown size={15} />
              <span>{docInfo ? 'Farklı PDF Yükle' : 'PDF Seç'}</span>
            </button>

            {!docInfo && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleLoadSample}
                className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/10 text-xs font-medium transition-all active:scale-95 disabled:opacity-50"
              >
                <Sparkles size={14} className="text-amber-400" />
                <span>Örnek PDF ile Dene</span>
              </button>
            )}

            {docInfo && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleClear}
                className="flex items-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 text-xs font-medium transition-all active:scale-95 disabled:opacity-50"
              >
                <RotateCcw size={14} />
                <span>Temizle</span>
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
        {!docInfo ? (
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
              PDF dosyanızı buraya sürükleyip bırakın
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mb-5">
              veya bilgisayarınızdan bir PDF dosyası seçmek için tıklayın.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
              {['Tüm Sayfaları Önizle', 'PNG / JPEG Çıktısı', '2x & 300 DPI Destekli', 'Toplu ZIP İndirme'].map(
                (feat) => (
                  <span
                    key={feat}
                    className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-zinc-300 font-medium"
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
                className="py-2.5 px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-violet-600/30 transition-all active:scale-95"
              >
                PDF Dosyası Seç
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
                <span>Örnek PDF ile Başla</span>
              </button>
            </div>
          </div>
        ) : (
          /* Populated State: Grid of Thumbnails + Sticky Settings Sidebar */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left 2 Columns: Thumbnail Grid */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              {/* Selection Bar */}
              <div className="flex items-center justify-between p-3 px-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-2">
                  <CheckSquare size={15} className="text-violet-400" />
                  <span className="font-semibold text-white">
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
            <div className="lg:col-span-1">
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
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full max-h-[92vh] bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 border-b border-white/5 bg-black/30">
                <div className="flex items-center gap-2 truncate pr-4">
                  <FileText size={18} className="text-violet-400 flex-shrink-0" />
                  <span className="text-sm font-semibold text-white truncate">
                    Sayfa {previewPage.pageNumber}
                  </span>
                  {docInfo && (
                    <span className="text-xs text-[var(--text-secondary)] truncate">
                      • {docInfo.name}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setPreviewPage(null)}
                  className="p-1.5 rounded-xl hover:bg-white/10 text-[var(--text-secondary)] hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Preview Body */}
              <div className="p-4 flex items-center justify-center bg-black/50 overflow-auto max-h-[75vh]">
                {previewPage.thumbnailUrl ? (
                  <img
                    src={previewPage.thumbnailUrl}
                    alt={`Sayfa ${previewPage.pageNumber}`}
                    className="max-h-[70vh] w-auto object-contain rounded-xl shadow-lg border border-white/10"
                  />
                ) : (
                  <div className="text-xs text-[var(--text-secondary)]">
                    Önizleme yüklenemedi
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-3.5 bg-black/30 border-t border-white/5 flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)] font-mono">
                  {previewPage.width} × {previewPage.height} pt
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleDownloadSingle(previewPage.pageNumber);
                    }}
                    className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold transition-all active:scale-95"
                  >
                    <FileDown size={14} />
                    <span>Bu Sayfayı İndir ({settings.format.toUpperCase()})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewPage(null)}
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
