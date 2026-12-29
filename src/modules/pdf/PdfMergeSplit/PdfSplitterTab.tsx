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
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { t } from '../../../i18n';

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
      setErrorMessage(t('Lütfen geçerli bir PDF dosyası seçin.'));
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
      setErrorMessage(t('PDF okunamadı: {0}', error.message));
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

  useIncomingFiles({ accept: '.pdf,application/pdf', disabled: isProcessing, onFiles: ([file]) => handleFile(file) });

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
        name: t('ornek_belge_6_sayfa.pdf'),
        size: sample.byteLength,
        pageCount: 6,
        buffer: sample,
      });
      setRangeInput('1-3, 5');
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Örnek dosya oluşturulamadı: {0}', error.message));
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
      setErrorMessage(t('Lütfen en az bir sayfa seçin.'));
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const blob = await extractPdfPages(currentFile.buffer, selectedPages);
      const cleanName = currentFile.name.replace(/\.pdf$/i, '');
      downloadBlob(blob, `${cleanName}_${t('secili_sayfalar')}.pdf`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Sayfalar ayıklanırken hata oluştu: {0}', error.message));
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
      downloadBlob(zipBlob, `${cleanName}_${t('tum_sayfalar')}.zip`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('ZIP paketi oluşturulurken hata oluştu: {0}', error.message));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Top Control Bar ─── */}
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-3">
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
            title={t('Bölmek istediğiniz PDF dosyasını seçin')}
          >
            <FileUp size={14} />
            <span>{currentFile ? t('Farklı Dosya Seç') : t('PDF Dosyası Yükle')}</span>
          </button>

          <button
            onClick={handleLoadSample}
            disabled={isProcessing}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5"
            title={t('Test etmek için 6 sayfalık örnek bir PDF yükler')}
          >
            <RotateCcw size={14} />
            <span>{t('Örnek PDF Yükle')}</span>
          </button>
        </div>

        {currentFile && (
          <button
            onClick={() => {
              setCurrentFile(null);
              setErrorMessage(null);
            }}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5 text-muted ml-auto hover:text-bad"
            title={t('Yüklenen dosyayı kaldır')}
          >
            <Trash2 size={14} />
            <span>{t('Temizle')}</span>
          </button>
        )}
      </div>

      {/* ─── Error Notification ─── */}
      {errorMessage && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-bad-soft border border-bad/40 text-bad text-xs sm:text-sm">
          <AlertCircle size={18} className="shrink-0 text-bad" />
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
          className={`relative flex flex-col items-center justify-center p-12 rounded-lg border border-dashed cursor-pointer transition-colors text-center ${
            isDragging
              ? 'border-ink bg-sunken'
              : 'border-line-strong hover:border-brand bg-panel'
          }`}
        >
          <div className="w-14 h-14 rounded-lg bg-sunken border border-line-strong flex items-center justify-center text-muted mb-3">
            <Scissors size={26} />
          </div>
          <p className="text-sm font-semibold text-ink">
            {t("Bölmek veya sayfalarını ayıklamak istediğiniz PDF'i buraya bırakın")}
          </p>
          <p className="text-xs text-faint mt-1">
            {t('veya cihazınızdan dosya seçmek için tıklayın')}
          </p>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleLoadSample();
            }}
            className="btn-ghost text-xs px-3 py-1.5 mt-4"
          >
            <span>{t('Hızlı Test: 6 Sayfalık Örnek PDF Oluştur')}</span>
          </button>
        </div>
      ) : (
        /* ─── Active File Settings & Split Panel ─── */
        <div className="flex flex-col gap-6">
          {/* File Information Card */}
          <div className="surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-lg bg-bad-soft border border-bad/40 flex items-center justify-center text-bad shrink-0">
                <FileText size={22} />
              </div>
              <div className="flex flex-col">
                <span className="font-semibold text-sm text-ink truncate max-w-md">
                  {currentFile.name}
                </span>
                <div className="flex items-center gap-2 text-xs text-faint">
                  <span className="text-good font-semibold">{t('{0} Sayfa', currentFile.pageCount)}</span>
                  <span>•</span>
                  <span>{formatBytes(currentFile.size)}</span>
                </div>
              </div>
            </div>

            {/* Split Mode Selector Tabs */}
            <div className="flex items-center p-1 rounded-lg bg-sunken border border-line">
              <button
                onClick={() => setSplitMode('range')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  splitMode === 'range'
                    ? 'bg-ink text-paper'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <Scissors size={14} />
                <span>{t('Aralık Belirterek Ayıkla')}</span>
              </button>

              <button
                onClick={() => setSplitMode('all')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  splitMode === 'all'
                    ? 'bg-ink text-paper'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <FileArchive size={14} />
                <span>{t('Tek Tek Sayfaları Ayır (ZIP)')}</span>
              </button>
            </div>
          </div>

          {/* Mode 1: Range Split Content */}
          {splitMode === 'range' && (
            <div className="surface p-5 flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label htmlFor="range-input" className="text-xs font-semibold text-muted">
                  {t('Ayıklanacak Sayfa Numaraları veya Aralıkları:')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="range-input"
                    type="text"
                    value={rangeInput}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setRangeInput(e.target.value)}
                    placeholder={t('Örn: 1-3, 5, 7-9')}
                    className="input-base text-sm font-mono max-w-md"
                  />
                  <span className="text-xs text-faint">
                    {t('(Toplam: {0} sayfa)', currentFile.pageCount)}
                  </span>
                </div>
                <p className="text-xs text-faint">
                  {t('Aralıkları tire (-) ile, farklı sayfaları virgül (,) ile ayırabilirsiniz. Aşağıdaki kutucuklara tıklayarak da seçim yapabilirsiniz.')}
                </p>
              </div>

              {/* Interactive Page Chips Grid */}
              <div className="flex flex-col gap-2 pt-2 border-t border-line">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted font-medium">
                    {t('Hızlı Sayfa Seçimi:')}
                  </span>
                  <span className="text-ink font-semibold font-mono">
                    {t('{0} sayfa seçili', selectedPages.length)}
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
                        className={`w-9 h-9 rounded-md font-mono text-xs font-semibold transition-colors flex items-center justify-center ${
                          isSelected
                            ? 'bg-ink text-paper ring-1 ring-ink'
                            : 'bg-sunken hover:bg-line text-faint hover:text-ink'
                        }`}
                        title={isSelected ? t('Sayfa {0} (Seçimi kaldır)', num) : t('Sayfa {0} (Seçime ekle)', num)}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Download Action */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
                <button
                  onClick={handleExtractRange}
                  disabled={isProcessing || selectedPages.length === 0}
                  className="btn-accent text-xs sm:text-sm px-6 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <>
                      <div className="spinner w-3.5 h-3.5" />
                      <span>{t('Ayıklanıyor...')}</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>{t('Seçili Sayfaları İndir ({0} Sayfa)', selectedPages.length)}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Mode 2: Split All Pages into ZIP */}
          {splitMode === 'all' && (
            <div className="surface p-6 flex flex-col items-center justify-center text-center gap-4">
              <div className="w-14 h-14 rounded-lg bg-warn-soft border border-warn/40 flex items-center justify-center text-warn">
                <FileArchive size={28} />
              </div>

              <div className="flex flex-col gap-1 max-w-md">
                <h3 className="text-base font-semibold text-ink">
                  {t('Her Sayfayı Bağımsız PDF Olarak Ayır')}
                </h3>
                <p className="text-xs text-faint leading-relaxed">
                  {t(
                    'Belgedeki {0} sayfanın her biri ayrı bir PDF dosyası olarak üretilecek ve tek bir ZIP arşivinde indirilecektir.',
                    currentFile.pageCount
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={handleSplitAllToZip}
                  disabled={isProcessing}
                  className="btn-accent text-xs sm:text-sm px-6 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <>
                      <div className="spinner w-3.5 h-3.5" />
                      <span>{t('ZIP Arşivi Paketleniyor...')}</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>{t('Tüm Sayfaları ZIP Olarak İndir ({0} PDF)', currentFile.pageCount)}</span>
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
