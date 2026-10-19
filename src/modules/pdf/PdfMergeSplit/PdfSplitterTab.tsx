import { useState, useRef, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  FileUp,
  Scissors,
  FileArchive,
  Download,
  RotateCcw,
  Trash2,
  AlertCircle,
  FileText,
  Sparkles,
} from 'lucide-react';
import type { SinglePdfFile, SplitMode } from './types';
import {
  formatBytes,
  getPdfPageCount,
  extractPdfPages,
  splitAllPagesToZip,
  parsePageRange,
  createSamplePdf,
  downloadBlob,
} from './utils';

export const PdfSplitterTab: FC = () => {
  const [currentFile, setCurrentFile] = useState<SinglePdfFile | null>(null);
  const [splitMode, setSplitMode] = useState<SplitMode>('range');
  const [rangeInput, setRangeInput] = useState<string>('1-2');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load selected or dropped file
  const handleFile = async (file: File) => {
    setErrorMessage(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMessage('Lütfen geçerli bir PDF dosyası seçin.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const pageCount = await getPdfPageCount(buffer);
      setCurrentFile({
        name: file.name,
        size: file.size,
        pageCount,
        buffer,
      });

      // Default range
      if (pageCount >= 2) {
        setRangeInput(`1-${Math.min(2, pageCount)}`);
      } else {
        setRangeInput('1');
      }
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`PDF okunamadı: ${error.message}`);
    }
  };

  // Drag & drop
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  // Load multi-page sample PDF
  const handleLoadSample = async () => {
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      const sample = await createSamplePdf('Tackla Cok Sayfali Belge', 6);
      setCurrentFile({
        name: 'ornek_belge_6_sayfa.pdf',
        size: sample.byteLength,
        pageCount: 6,
        buffer: sample,
      });
      setRangeInput('1-3, 5');
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Örnek dosya oluşturulamadı: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Parsed selected page numbers
  const selectedPages = useMemo(() => {
    if (!currentFile) return [];
    return parsePageRange(rangeInput, currentFile.pageCount);
  }, [rangeInput, currentFile]);

  // Toggle page number in range input
  const handleTogglePage = (pageNum: number) => {
    if (!currentFile) return;
    const current = new Set(selectedPages);
    if (current.has(pageNum)) {
      current.delete(pageNum);
    } else {
      current.add(pageNum);
    }

    const sorted = Array.from(current).sort((a, b) => a - b);
    if (sorted.length === 0) {
      setRangeInput('');
      return;
    }

    // Convert list of numbers back to clean range format (e.g. "1-3, 5")
    const ranges: string[] = [];
    let start = sorted[0];
    let prev = sorted[0];

    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === prev + 1) {
        prev = sorted[i];
      } else {
        ranges.push(start === prev ? `${start}` : `${start}-${prev}`);
        start = sorted[i];
        prev = sorted[i];
      }
    }
    ranges.push(start === prev ? `${start}` : `${start}-${prev}`);

    setRangeInput(ranges.join(', '));
  };

  // Action: Split by range and download
  const handleExtractRange = async () => {
    if (!currentFile) return;
    if (selectedPages.length === 0) {
      setErrorMessage('Lütfen en az bir sayfa seçin.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const blob = await extractPdfPages(currentFile.buffer, selectedPages);
      const cleanName = currentFile.name.replace(/\.pdf$/i, '');
      downloadBlob(blob, `${cleanName}_secili_sayfalar.pdf`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Sayfalar ayıklanırken hata oluştu: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Action: Split all pages into ZIP and download
  const handleSplitAllToZip = async () => {
    if (!currentFile) return;

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const zipBlob = await splitAllPagesToZip(currentFile.buffer, currentFile.name);
      const cleanName = currentFile.name.replace(/\.pdf$/i, '');
      downloadBlob(zipBlob, `${cleanName}_tum_sayfalar.zip`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`ZIP paketi oluşturulurken hata oluştu: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Top Control Bar ─── */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              if (e.target.files && e.target.files.length > 0) {
                handleFile(e.target.files[0]);
              }
            }}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-accent text-xs sm:text-sm px-3.5 py-1.5"
            title="Bölmek istediğiniz PDF dosyasını seçin"
          >
            <FileUp size={14} />
            <span>{currentFile ? 'Farklı Dosya Seç' : 'PDF Dosyası Yükle'}</span>
          </button>

          <button
            onClick={handleLoadSample}
            disabled={isProcessing}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5"
            title="Test etmek için 6 sayfalık örnek bir PDF yükler"
          >
            <RotateCcw size={14} />
            <span>Örnek PDF Yükle</span>
          </button>
        </div>

        {currentFile && (
          <button
            onClick={() => {
              setCurrentFile(null);
              setErrorMessage(null);
            }}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5 text-rose-400 hover:text-rose-300 hover:border-rose-500/40 ml-auto"
            title="Yüklenen dosyayı kaldır"
          >
            <Trash2 size={14} />
            <span>Temizle</span>
          </button>
        )}
      </div>

      {/* ─── Error Notification ─── */}
      {errorMessage && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs sm:text-sm animate-fade-in">
          <AlertCircle size={18} className="shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ─── Dropzone (when no file loaded) ─── */}
      {!currentFile ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative flex flex-col items-center justify-center p-12 rounded-2xl border-2 border-dashed cursor-pointer transition-all text-center ${
            isDragging
              ? 'border-violet-500 bg-violet-950/20 shadow-xl'
              : 'border-[var(--border-subtle)] hover:border-violet-500/40 bg-[var(--bg-card)]'
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-3">
            <Scissors size={26} />
          </div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Bölmek veya sayfalarını ayıklamak istediğiniz PDF'i buraya bırakın
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            veya cihazınızdan dosya seçmek için tıklayın
          </p>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleLoadSample();
            }}
            className="btn-ghost text-xs px-3 py-1.5 mt-4"
          >
            <Sparkles size={13} className="text-violet-400" />
            <span>Hızlı Test: 6 Sayfalık Örnek PDF Oluştur</span>
          </button>
        </div>
      ) : (
        /* ─── Active File Settings & Split Panel ─── */
        <div className="flex flex-col gap-6 animate-slide-up">
          {/* File Information Card */}
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                <FileText size={22} />
              </div>
              <div className="flex flex-col">
                <span className="font-semibold text-sm text-[var(--text-primary)] truncate max-w-md">
                  {currentFile.name}
                </span>
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span className="text-emerald-400 font-semibold">{currentFile.pageCount} Sayfa</span>
                  <span>•</span>
                  <span>{formatBytes(currentFile.size)}</span>
                </div>
              </div>
            </div>

            {/* Split Mode Selector Tabs */}
            <div className="flex items-center p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              <button
                onClick={() => setSplitMode('range')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  splitMode === 'range'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                <Scissors size={14} />
                <span>Aralık Belirterek Ayıkla</span>
              </button>

              <button
                onClick={() => setSplitMode('all')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  splitMode === 'all'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                <FileArchive size={14} />
                <span>Tek Tek Sayfaları Ayır (ZIP)</span>
              </button>
            </div>
          </div>

          {/* Mode 1: Range Split Content */}
          {splitMode === 'range' && (
            <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-5 shadow-xl">
              <div className="flex flex-col gap-2">
                <label htmlFor="range-input" className="text-xs font-semibold text-[var(--text-secondary)]">
                  Ayıklanacak Sayfa Numaraları veya Aralıkları:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="range-input"
                    type="text"
                    value={rangeInput}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setRangeInput(e.target.value)}
                    placeholder="Örn: 1-3, 5, 7-9"
                    className="input-base text-sm font-mono max-w-md"
                  />
                  <span className="text-xs text-[var(--text-muted)]">
                    (Toplam: {currentFile.pageCount} sayfa)
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Aralıkları tire (-) ile, farklı sayfaları virgül (,) ile ayırabilirsiniz. Aşağıdaki kutucuklara tıklayarak da seçim yapabilirsiniz.
                </p>
              </div>

              {/* Interactive Page Chips Grid */}
              <div className="flex flex-col gap-2 pt-2 border-t border-white/5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">
                    Hızlı Sayfa Seçimi:
                  </span>
                  <span className="text-violet-300 font-semibold font-mono">
                    {selectedPages.length} sayfa seçili
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-1">
                  {Array.from({ length: currentFile.pageCount }, (_, i) => i + 1).map((num) => {
                    const isSelected = selectedPages.includes(num);
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => handleTogglePage(num)}
                        className={`w-9 h-9 rounded-lg font-mono text-xs font-semibold transition-all flex items-center justify-center ${
                          isSelected
                            ? 'bg-violet-600 text-white shadow-sm ring-1 ring-violet-400'
                            : 'bg-white/5 hover:bg-white/10 text-[var(--text-muted)] hover:text-white'
                        }`}
                        title={`Sayfa ${num} ${isSelected ? '(Seçimi kaldır)' : '(Seçime ekle)'}`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Download Action */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/5">
                <button
                  onClick={handleExtractRange}
                  disabled={isProcessing || selectedPages.length === 0}
                  className="btn-accent text-xs sm:text-sm px-6 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
                >
                  {isProcessing ? (
                    <>
                      <div className="spinner w-3.5 h-3.5" />
                      <span>Ayıklanıyor...</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>Seçili Sayfaları İndir ({selectedPages.length} Sayfa)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Mode 2: Split All Pages into ZIP */}
          {splitMode === 'all' && (
            <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col items-center justify-center text-center gap-4 shadow-xl">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <FileArchive size={28} />
              </div>

              <div className="flex flex-col gap-1 max-w-md">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Her Sayfayı Bağımsız PDF Olarak Ayır
                </h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Belgedeki toplam <strong className="text-white">{currentFile.pageCount} sayfanın</strong> her biri ayrı bir PDF dosyası olarak üretilecek ve tek bir ZIP arşivinde indirilecektir.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={handleSplitAllToZip}
                  disabled={isProcessing}
                  className="btn-accent text-xs sm:text-sm px-6 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
                >
                  {isProcessing ? (
                    <>
                      <div className="spinner w-3.5 h-3.5" />
                      <span>ZIP Arşivi Paketleniyor...</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>Tüm Sayfaları ZIP Olarak İndir ({currentFile.pageCount} PDF)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
