import { useState, useRef, useMemo, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  FileUp,
  FileStack,
  ArrowUp,
  ArrowDown,
  Trash2,
  RotateCcw,
  Plus,
  AlertCircle,
  FileText,
  Sparkles,
} from 'lucide-react';
import type { PdfFileItem } from './types';
import {
  formatBytes,
  getPdfPageCount,
  mergePdfs,
  createSamplePdf,
  downloadBlob,
} from './utils';

export const PdfMergerTab: FC = () => {
  const [files, setFiles] = useState<PdfFileItem[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Process selected or dropped PDF files
  const handleFiles = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    const newItems: PdfFileItem[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        continue;
      }

      try {
        const buffer = await file.arrayBuffer();
        const pageCount = await getPdfPageCount(buffer);
        newItems.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          name: file.name,
          size: file.size,
          pageCount,
          buffer,
        });
      } catch (err) {
        const error = err as Error;
        setErrorMessage(`"${file.name}" dosyası okunamadı: ${error.message}`);
      }
    }

    if (newItems.length > 0) {
      setFiles((prev) => [...prev, ...newItems]);
    }
  };

  // Drag and drop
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
      handleFiles(e.dataTransfer.files);
    }
  };

  // Move file up
  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setFiles((prev) => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  // Move file down
  const handleMoveDown = (index: number) => {
    if (index >= files.length - 1) return;
    setFiles((prev) => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  // Remove single file
  const handleRemove = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  // Load sample PDFs
  const handleLoadSamples = async () => {
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      const sample1 = await createSamplePdf('Tackla Bölüm 1: Giriş', 2);
      const sample2 = await createSamplePdf('Tackla Bölüm 2: Teknik Detaylar', 3);
      const sample3 = await createSamplePdf('Tackla Bölüm 3: Sonuç ve Ekler', 1);

      setFiles([
        {
          id: `sample1-${Date.now()}`,
          file: new File([sample1], 'bolum_1_giris.pdf', { type: 'application/pdf' }),
          name: 'bolum_1_giris.pdf',
          size: sample1.byteLength,
          pageCount: 2,
          buffer: sample1,
        },
        {
          id: `sample2-${Date.now()}`,
          file: new File([sample2], 'bolum_2_teknik.pdf', { type: 'application/pdf' }),
          name: 'bolum_2_teknik.pdf',
          size: sample2.byteLength,
          pageCount: 3,
          buffer: sample2,
        },
        {
          id: `sample3-${Date.now()}`,
          file: new File([sample3], 'bolum_3_sonuc.pdf', { type: 'application/pdf' }),
          name: 'bolum_3_sonuc.pdf',
          size: sample3.byteLength,
          pageCount: 1,
          buffer: sample3,
        },
      ]);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Örnek PDF oluşturulamadı: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Merge and Download
  const handleMerge = async () => {
    if (files.length < 2) {
      setErrorMessage('Birleştirmek için en az 2 PDF dosyası eklemelisiniz.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const buffers = files.map((f) => f.buffer);
      const blob = await mergePdfs(buffers);
      downloadBlob(blob, `birlestirilmis_belge_${files.length}_dosya.pdf`);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`PDF'ler birleştirilirken hata oluştu: ${error.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const totalPages = useMemo(
    () => files.reduce((acc, f) => acc + f.pageCount, 0),
    [files]
  );
  const totalSize = useMemo(
    () => files.reduce((acc, f) => acc + f.size, 0),
    [files]
  );

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Top Actions Bar ─── */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              if (e.target.files && e.target.files.length > 0) {
                handleFiles(e.target.files);
              }
            }}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-accent text-xs sm:text-sm px-3.5 py-1.5"
            title="Bilgisayarınızdan PDF dosyaları seçin"
          >
            <Plus size={14} />
            <span>PDF Dosyası Ekle</span>
          </button>

          <button
            onClick={handleLoadSamples}
            disabled={isProcessing}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5"
            title="Denemek için 3 adet örnek PDF belgesi oluşturur ve yükler"
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline">Örnek Dosyalar Yükle</span>
            <span className="sm:hidden">Örnekler</span>
          </button>
        </div>

        {files.length > 0 && (
          <button
            onClick={() => setFiles([])}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5 text-rose-400 hover:text-rose-300 hover:border-rose-500/40 ml-auto"
            title="Listeyi temizle"
          >
            <Trash2 size={14} />
            <span>Tümünü Temizle</span>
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

      {/* ─── Drag & Drop Dropzone ─── */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed cursor-pointer transition-all text-center ${
          isDragging
            ? 'border-violet-500 bg-violet-950/20 shadow-xl'
            : 'border-[var(--border-subtle)] hover:border-violet-500/40 bg-[var(--bg-card)]'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-2">
          <FileUp size={24} />
        </div>
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Birleştirmek istediğiniz PDF dosyalarını buraya sürükleyin
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          veya cihazınızdan seçmek için tıklayın (birden fazla dosya seçebilirsiniz)
        </p>
      </div>

      {/* ─── Uploaded Files List ─── */}
      {files.length > 0 && (
        <div className="flex flex-col gap-4 animate-slide-up">
          {/* Summary Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              <span className="badge px-3 py-1 rounded-lg bg-violet-500/10 text-violet-300 border border-violet-500/20 font-bold text-xs">
                {files.length} Belge
              </span>
              <span className="badge px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-bold text-xs">
                {totalPages} Sayfa Toplam
              </span>
              <span className="text-xs text-[var(--text-muted)] hidden sm:inline">
                Toplam Boyut: {formatBytes(totalSize)}
              </span>
            </div>

            <button
              onClick={handleMerge}
              disabled={isProcessing || files.length < 2}
              className="btn-accent text-xs sm:text-sm px-5 py-2 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg"
            >
              {isProcessing ? (
                <>
                  <div className="spinner w-3.5 h-3.5" />
                  <span>Birleştiriliyor...</span>
                </>
              ) : (
                <>
                  <FileStack size={16} />
                  <span>PDF'leri Birleştir ve İndir</span>
                </>
              )}
            </button>
          </div>

          {/* Reorderable Files List */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider px-1">
              Birleştirme Sırası (Oklarla sırayı değiştirebilirsiniz):
            </span>

            <div className="flex flex-col gap-2">
              {files.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-violet-500/30 transition-all shadow-md group"
                >
                  {/* Left: Index & Name */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center font-mono text-xs font-bold text-violet-300 shrink-0">
                      {idx + 1}
                    </span>

                    <div className="w-9 h-9 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                      <FileText size={18} />
                    </div>

                    <div className="flex flex-col min-w-0">
                      <span className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span>{item.pageCount} sayfa</span>
                        <span>•</span>
                        <span>{formatBytes(item.size)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Reorder & Remove Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleMoveUp(idx)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      title="Yukarı Taşı"
                    >
                      <ArrowUp size={15} />
                    </button>

                    <button
                      onClick={() => handleMoveDown(idx)}
                      disabled={idx === files.length - 1}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      title="Aşağı Taşı"
                    >
                      <ArrowDown size={15} />
                    </button>

                    <div className="h-4 w-px bg-white/10 mx-1" />

                    <button
                      onClick={() => handleRemove(item.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 text-[var(--text-muted)] hover:text-rose-400 transition-colors"
                      title="Listeden Kaldır"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {files.length === 0 && (
        <div className="p-8 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col items-center justify-center text-center gap-3">
          <Sparkles size={24} className="text-violet-400" />
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            Henüz birleştirilecek dosya yüklenmedi.
          </p>
          <button
            onClick={handleLoadSamples}
            disabled={isProcessing}
            className="btn-accent text-xs px-4 py-2 mt-1"
          >
            Hızlı Test: 3 Örnek PDF Yükle
          </button>
        </div>
      )}
    </div>
  );
};
