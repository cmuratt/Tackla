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
} from 'lucide-react';
import type { PdfFileItem } from './types';
import {
  formatBytes,
  getPdfPageCount,
  mergePdfs,
  createSamplePdf,
  downloadBlob,
} from './utils';
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { t } from '../../../i18n';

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
        const pageCount = await getPdfPageCount(buffer, file.name);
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
        setErrorMessage((prev) => (prev ? `${prev} ${error.message}` : error.message));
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

  useIncomingFiles({ accept: '.pdf,application/pdf', multiple: true, disabled: isProcessing, onFiles: handleFiles });

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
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
      const sample1 = await createSamplePdf(t('Tackla Bölüm 1: Özet'), 2);
      const sample2 = await createSamplePdf(t('Tackla Bölüm 2: Teknik Detaylar'), 3);
      const sample3 = await createSamplePdf(t('Tackla Bölüm 3: Sonuç ve Ekler'), 1);

      setFiles([
        {
          id: `sample1-${Date.now()}`,
          file: new File([sample1], t('bolum_1_ozet.pdf'), { type: 'application/pdf' }),
          name: t('bolum_1_ozet.pdf'),
          size: sample1.byteLength,
          pageCount: 2,
          buffer: sample1,
        },
        {
          id: `sample2-${Date.now()}`,
          file: new File([sample2], t('bolum_2_teknik.pdf'), { type: 'application/pdf' }),
          name: t('bolum_2_teknik.pdf'),
          size: sample2.byteLength,
          pageCount: 3,
          buffer: sample2,
        },
        {
          id: `sample3-${Date.now()}`,
          file: new File([sample3], t('bolum_3_sonuc.pdf'), { type: 'application/pdf' }),
          name: t('bolum_3_sonuc.pdf'),
          size: sample3.byteLength,
          pageCount: 1,
          buffer: sample3,
        },
      ]);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Örnek PDF oluşturulamadı: {0}', error.message));
    } finally {
      setIsProcessing(false);
    }
  };

  // Merge and Download
  const handleMerge = async () => {
    if (files.length < 2) {
      setErrorMessage(t('Birleştirmek için en az 2 PDF dosyası eklemelisiniz.'));
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const buffers = files.map((f) => f.buffer);
      const blob = await mergePdfs(buffers);
      downloadBlob(blob, t('birlestirilmis_belge_{0}_dosya.pdf', files.length));
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t("PDF'ler birleştirilirken hata oluştu: {0}", error.message));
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
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              if (e.target.files && e.target.files.length > 0) {
                handleFiles(Array.from(e.target.files)); // kopya: girdi sıfırlanınca FileList boşalır
              }
            }}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-accent text-xs sm:text-sm px-3.5 py-1.5"
            title={t('Bilgisayarınızdan PDF dosyaları seçin')}
          >
            <Plus size={14} />
            <span>{t('PDF Dosyası Ekle')}</span>
          </button>

          <button
            onClick={handleLoadSamples}
            disabled={isProcessing}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5"
            title={t('Denemek için 3 adet örnek PDF belgesi oluşturur ve yükler')}
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline">{t('Örnek Dosyalar Yükle')}</span>
            <span className="sm:hidden">{t('Örnekler')}</span>
          </button>
        </div>

        {files.length > 0 && (
          <button
            onClick={() => setFiles([])}
            className="btn-ghost text-xs sm:text-sm px-3.5 py-1.5 text-muted ml-auto hover:text-bad"
            title={t('Listeyi temizle')}
          >
            <Trash2 size={14} />
            <span>{t('Tümünü Temizle')}</span>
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

      {/* ─── Drag & Drop Dropzone ─── */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center p-8 rounded-lg border border-dashed cursor-pointer transition-colors text-center ${
          isDragging
            ? 'border-ink bg-sunken'
            : 'border-line-strong hover:border-brand bg-panel'
        }`}
      >
        <div className="w-12 h-12 rounded-lg bg-sunken border border-line-strong flex items-center justify-center text-muted mb-2">
          <FileUp size={24} />
        </div>
        <p className="text-sm font-semibold text-ink">
          {t('Birleştirmek istediğiniz PDF dosyalarını buraya sürükleyin')}
        </p>
        <p className="text-xs text-faint mt-1">
          {t('veya cihazınızdan seçmek için tıklayın (birden fazla dosya seçebilirsiniz)')}
        </p>
      </div>

      {/* ─── Uploaded Files List ─── */}
      {files.length > 0 && (
        <div className="flex flex-col gap-4">
          {/* Summary Banner */}
          <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="badge px-3 py-1 rounded-md bg-sunken text-ink border border-line-strong font-semibold text-xs">
                {t('{0} Belge', files.length)}
              </span>
              <span className="badge px-3 py-1 rounded-md bg-good-soft text-good border border-good/40 font-semibold text-xs">
                {t('{0} Sayfa Toplam', totalPages)}
              </span>
              <span className="text-xs text-faint hidden sm:inline">
                {t('Toplam Boyut: {0}', formatBytes(totalSize))}
              </span>
            </div>

            <button
              onClick={handleMerge}
              disabled={isProcessing || files.length < 2}
              className="btn-accent text-xs sm:text-sm px-5 py-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <>
                  <div className="spinner w-3.5 h-3.5" />
                  <span>{t('Birleştiriliyor...')}</span>
                </>
              ) : (
                <>
                  <FileStack size={16} />
                  <span>{t("PDF'leri Birleştir ve İndir")}</span>
                </>
              )}
            </button>
          </div>

          {/* Reorderable Files List */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-muted px-1">
              {t('Birleştirme Sırası (Oklarla sırayı değiştirebilirsiniz):')}
            </span>

            <div className="flex flex-col gap-2">
              {files.map((item, idx) => (
                <div
                  key={item.id}
                  className="surface flex items-center justify-between gap-3 p-3.5 hover:border-line-strong transition-colors group"
                >
                  {/* Left: Index & Name */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-sunken border border-line flex items-center justify-center font-mono text-xs font-semibold text-ink shrink-0">
                      {idx + 1}
                    </span>

                    <div className="w-9 h-9 rounded-md bg-bad-soft border border-bad/40 flex items-center justify-center text-bad shrink-0">
                      <FileText size={18} />
                    </div>

                    <div className="flex flex-col min-w-0">
                      <span className="text-xs sm:text-sm font-medium text-ink truncate">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-2 text-xs text-faint">
                        <span>{t('{0} sayfa', item.pageCount)}</span>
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
                      className="p-1.5 rounded-md hover:bg-sunken text-muted hover:text-ink disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      title={t('Yukarı Taşı')}
                    >
                      <ArrowUp size={15} />
                    </button>

                    <button
                      onClick={() => handleMoveDown(idx)}
                      disabled={idx === files.length - 1}
                      className="p-1.5 rounded-md hover:bg-sunken text-muted hover:text-ink disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      title={t('Aşağı Taşı')}
                    >
                      <ArrowDown size={15} />
                    </button>

                    <div className="h-4 w-px bg-sunken mx-1" />

                    <button
                      onClick={() => handleRemove(item.id)}
                      className="p-1.5 rounded-md hover:bg-bad-soft text-faint hover:text-bad transition-colors"
                      title={t('Listeden Kaldır')}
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
        <div className="surface p-8 flex flex-col items-center justify-center text-center gap-3">
          <p className="text-sm font-medium text-muted">
            {t('Henüz birleştirilecek dosya yüklenmedi.')}
          </p>
          <button
            onClick={handleLoadSamples}
            disabled={isProcessing}
            className="btn-accent text-xs px-4 py-2 mt-1"
          >
            {t('Hızlı Test: 3 Örnek PDF Yükle')}
          </button>
        </div>
      )}
    </div>
  );
};
