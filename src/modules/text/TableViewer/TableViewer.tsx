import { useState, useMemo, useRef, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Upload,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  FileSpreadsheet,
  FileJson,
  FileText,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  AlertCircle,
  FileUp,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import type { TableDataset, SortConfig, InputMode } from './types';
import {
  parseCsv,
  parseExcel,
  parseJsonTable,
  exportToCsv,
  exportToExcel,
  exportToJson,
  exportToTsv,
  foldText,
  sampleDataset,
  sortValue,
} from './utils';
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { readText } from '../../../config/readText';
import { t } from '../../../i18n';

const tool = getToolById('table-viewer')!;

export default function TableViewer(): ReturnType<FC> {
  const [dataset, setDataset] = useState<TableDataset | null>(null);
  // Başka sayfaya geçilebilsin diye Excel dosyası elde tutulur
  const [workbook, setWorkbook] = useState<ArrayBuffer | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useRemembered<number>('table-rows', 10);
  const [copied, setCopied] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [inputMode, setInputMode] = useState<InputMode>('upload');
  const [pasteText, setPasteText] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // File Loader helper
  const handleFile = async (file: File) => {
    setErrorMessage(null);
    const fileName = file.name;
    const ext = fileName.split('.').pop()?.toLowerCase();

    try {
      if (ext === 'csv') {
        const text = await readText(file);
        const data = parseCsv(text, fileName);
        setDataset(data);
        setCurrentPage(1);
        setSortConfig(null);
        setSearchQuery('');
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const data = parseExcel(buffer, fileName);
        setWorkbook(buffer);
        setDataset(data);
        setCurrentPage(1);
        setSortConfig(null);
        setSearchQuery('');
      } else if (ext === 'json') {
        const text = await readText(file);
        const data = parseJsonTable(text, fileName);
        setDataset(data);
        setCurrentPage(1);
        setSortConfig(null);
        setSearchQuery('');
      } else {
        // Attempt text-based detection (try JSON first, then CSV)
        const text = await readText(file);
        try {
          const data = parseJsonTable(text, fileName);
          setDataset(data);
        } catch {
          const data = parseCsv(text, fileName);
          setDataset(data);
        }
        setCurrentPage(1);
        setSortConfig(null);
        setSearchQuery('');
      }
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Dosya işlenirken hata oluştu: {0}', error.message));
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  useIncomingFiles({ accept: '.csv,.xlsx,.xls,.json', onFiles: ([file]) => handleFile(file) });

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  // Process pasted text
  const handleProcessPastedText = () => {
    setErrorMessage(null);
    const trimmed = pasteText.trim();
    if (!trimmed) return;

    try {
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const data = parseJsonTable(trimmed, 'yapistirilan_veri.json');
        setDataset(data);
      } else {
        const data = parseCsv(trimmed, 'yapistirilan_veri.csv');
        setDataset(data);
      }
      setCurrentPage(1);
      setSortConfig(null);
      setSearchQuery('');
      setInputMode('upload');
    } catch (err) {
      const error = err as Error;
      setErrorMessage(t('Yapıştırılan metin işlenemedi: {0}', error.message));
    }
  };

  // Column sorting handler
  const handleSort = (column: string) => {
    setSortConfig((prev) => {
      if (!prev || prev.column !== column) {
        return { column, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { column, direction: 'desc' };
      }
      return null;
    });
    setCurrentPage(1);
  };

  // Filtered and Sorted Rows
  const processedRows = useMemo(() => {
    if (!dataset) return [];

    let rows = [...dataset.rows];

    // Live search across all cells
    const query = foldText(searchQuery.trim());
    if (query) {
      rows = rows.filter((row) =>
        dataset.columns.some((col) => {
          const val = row[col];
          if (val === null || val === undefined) return false;
          return foldText(val).includes(query);
        })
      );
    }

    // Sort by column
    if (sortConfig) {
      const { column, direction } = sortConfig;
      rows.sort((a, b) => {
        const valA = a[column];
        const valB = b[column];

        if (valA === valB) return 0;
        if (valA === null || valA === undefined || valA === '') return 1;
        if (valB === null || valB === undefined || valB === '') return -1;

        // Numeric comparison
        const [numA, numB] = [sortValue(valA), sortValue(valB)];
        if (numA !== undefined && numB !== undefined) {
          return direction === 'asc' ? numA - numB : numB - numA;
        }

        // String comparison
        const strA = String(valA).toLowerCase();
        const strB = String(valB).toLowerCase();
        return direction === 'asc'
          ? strA.localeCompare(strB, 'tr')
          : strB.localeCompare(strA, 'tr');
      });
    }

    return rows;
  }, [dataset, searchQuery, sortConfig]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(processedRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return processedRows.slice(startIdx, startIdx + pageSize);
  }, [processedRows, currentPage, pageSize]);

  const openSheet = (name: string) => {
    if (!workbook) return;
    try {
      setDataset(parseExcel(workbook, dataset?.fileName, name));
      setErrorMessage(null);
      setCurrentPage(1);
      setSortConfig(null);
      setSearchQuery('');
    } catch (err) {
      setErrorMessage((err as Error).message);
    }
  };

  // İndirilen dosya kaynağın adını taşır
  const baseName = (dataset?.fileName ?? t('Tablo')).replace(/\.[^.]+$/, '');

  const save = (blob: Blob, extension: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${baseName}.${extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadExcel = () => {
    if (dataset) save(exportToExcel(dataset.columns, processedRows), 'xlsx');
  };
  const handleDownloadCsv = () => {
    if (dataset) save(new Blob([exportToCsv(dataset.columns, processedRows)], { type: 'text/csv;charset=utf-8' }), 'csv');
  };
  const handleDownloadJson = () => {
    if (dataset) save(new Blob([exportToJson(processedRows)], { type: 'application/json;charset=utf-8' }), 'json');
  };

  // Copy to Clipboard (TSV)
  const handleCopy = async () => {
    if (!dataset) return;
    const tsvStr = exportToTsv(dataset.columns, processedRows);
    try {
      await navigator.clipboard.writeText(tsvStr);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* ─── Top Control & Input Header ─── */}
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-3">
          {/* Input Mode Selector */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setInputMode('upload')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                inputMode === 'upload' ? 'bg-ink text-paper' : 'btn-ghost'
              }`}
            >
              <Upload size={14} />
              <span>{t('Dosya Yükle')}</span>
            </button>
            <button
              onClick={() => setInputMode('paste')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                inputMode === 'paste' ? 'bg-ink text-paper' : 'btn-ghost'
              }`}
            >
              <FileText size={14} />
              <span>{t('Metin Yapıştır')}</span>
            </button>
          </div>

          {/* Quick Actions: Sample & Clear */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => {
                setDataset(sampleDataset());
                setCurrentPage(1);
                setSearchQuery('');
                setSortConfig(null);
                setErrorMessage(null);
              }}
              className="btn-ghost text-xs px-3 py-1.5"
              title={t('Örnek çalışan listesi tablosunu yükle')}
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">{t('Örnek Veri Yükle')}</span>
            </button>

            {dataset && (
              <button
                onClick={() => {
                  setDataset(null);
                  setSearchQuery('');
                  setSortConfig(null);
                  setErrorMessage(null);
                }}
                className="btn-ghost text-xs px-3 py-1.5 text-muted hover:text-bad"
                title={t('Tabloyu temizle')}
              >
                <Trash2 size={14} />
                <span>{t('Tabloyu Temizle')}</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Error Notification ─── */}
        {errorMessage && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-bad-soft border border-bad/40 text-bad text-sm">
            <AlertCircle size={18} className="shrink-0 text-bad" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* ─── Drag & Drop / File Input Box ─── */}
        {inputMode === 'upload' ? (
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
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv, .xlsx, .xls, .json, text/csv, application/json, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const files = e.target.files;
                if (files && files.length > 0) {
                  handleFile(files[0]);
                }
              }}
            />

            <div className="w-12 h-12 rounded-lg bg-sunken border border-line-strong flex items-center justify-center text-muted mb-3">
              <FileUp size={24} />
            </div>

            <p className="text-sm font-semibold text-ink mb-1">
              {t('Dosyanızı buraya sürükleyin veya seçmek için tıklayın')}
            </p>
            <p className="text-xs text-faint max-w-md">
              {t('Desteklenen formatlar:')} <strong className="text-ink">.CSV</strong>,{' '}
              <strong className="text-good">.XLSX</strong>,{' '}
              <strong className="text-ink">.XLS</strong>,{' '}
              <strong className="text-warn">.JSON</strong>
            </p>
          </div>
        ) : (
          <div className="surface flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted">
                {t('Ham CSV veya JSON Metni Yapıştırın')}
              </span>
            </div>
            <textarea
              value={pasteText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setPasteText(e.target.value)}
              placeholder={t('Ad,Soyad,Şehir\nAhmet,Yılmaz,İstanbul\nAyşe,Demir,Ankara\n\nveya JSON formatında veri...')}
              rows={5}
              className="w-full p-3 font-mono text-xs sm:text-sm bg-sunken border border-line rounded-md text-ink outline-none resize-y"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPasteText('')}
                className="btn-ghost text-xs px-3 py-1.5"
              >
                {t('Temizle')}
              </button>
              <button
                onClick={handleProcessPastedText}
                className="btn-accent text-xs px-4 py-1.5"
              >
                {t('Tabloyu Oluştur')}
              </button>
            </div>
          </div>
        )}

        {/* ─── Table Section ─── */}
        {dataset && dataset.columns.length > 0 && (
          <div className="flex flex-col gap-4">
            {/* Table Header: Search, Info Badges & Exports */}
            <div className="surface flex flex-col md:flex-row md:items-center justify-between gap-4 p-4">
              {/* Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder={t('Hücrelerde ara... (tüm sütunlar)')}
                  className="input-base pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-md"
                />
              </div>

              {/* Badges + Export Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Info Badges */}
                <span className="text-xs px-2.5 py-1 rounded-md bg-sunken border border-line text-muted font-medium">
                  {t('{0} satır', processedRows.length)}
                  {processedRows.length !== dataset.rows.length && t(' (filtrelendi / {0})', dataset.rows.length)}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-md bg-sunken border border-line text-muted font-medium">
                  {t('{0} sütun', dataset.columns.length)}
                </span>

                <div className="h-4 w-px bg-sunken hidden sm:block mx-1" />

                {/* Export Buttons */}
                <button onClick={handleDownloadExcel} className="btn-ghost text-xs px-2.5 py-1.5" title={t('Görüntülenen veriyi Excel olarak indir')}>
                  <FileSpreadsheet size={13} className="text-good" />
                  <span>{t('Excel İndir')}</span>
                </button>
                <button
                  onClick={handleDownloadCsv}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                  title={t('Görüntülenen veriyi CSV olarak indir')}
                >
                  <FileSpreadsheet size={13} className="text-good" />
                  <span>{t('CSV İndir')}</span>
                </button>

                <button
                  onClick={handleDownloadJson}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                  title={t('Görüntülenen veriyi JSON olarak indir')}
                >
                  <FileJson size={13} className="text-warn" />
                  <span>{t('JSON İndir')}</span>
                </button>

                <button
                  onClick={handleCopy}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                  title={t('Tabloyu panoya kopyala (Excel ve E-Tablolar ile uyumlu)')}
                >
                  {copied ? (
                    <>
                      <Check size={13} className="text-good" />
                      <span className="text-good font-medium">{t('Kopyalandı!')}</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      <span>{t('Kopyala')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {dataset.sheets && dataset.sheets.length > 1 && (
              <label className="flex items-center gap-2 text-sm text-muted">
                {t('Excel sayfası')}
                <select value={dataset.sheet} onChange={(e) => openSheet(e.target.value)} className="input-base w-auto max-w-60 rounded-md py-1.5 text-sm">
                  {dataset.sheets.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </label>
            )}

            {/* ── Dynamic Table Container ── */}
            <div className="surface overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-sunken border-b border-line text-muted select-none">
                      {/* Row Index Column */}
                      <th className="py-3 px-3 w-12 text-center text-xs font-mono text-faint border-r border-line">
                        #
                      </th>
                      {/* Dynamic Columns */}
                      {dataset.columns.map((col) => {
                        const isSorted = sortConfig?.column === col;
                        const direction = sortConfig?.direction;

                        return (
                          <th
                            key={col}
                            onClick={() => handleSort(col)}
                            className="py-3 px-4 font-semibold hover:bg-sunken cursor-pointer transition-colors border-r border-line last:border-r-0 whitespace-nowrap"
                            title={t('{0} sütununa göre sırala', col)}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span>{col}</span>
                              <span className="text-muted">
                                {isSorted ? (
                                  direction === 'asc' ? (
                                    <ArrowUp size={13} />
                                  ) : (
                                    <ArrowDown size={13} />
                                  )
                                ) : (
                                  <ArrowUpDown size={12} className="opacity-30" />
                                )}
                              </span>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line font-mono text-xs sm:text-sm">
                    {paginatedRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={dataset.columns.length + 1}
                          className="py-12 text-center text-faint"
                        >
                          {t('Arama kriterlerine uygun satır bulunamadı.')}
                        </td>
                      </tr>
                    ) : (
                      paginatedRows.map((row, rowIdx) => {
                        const actualRowNumber = (currentPage - 1) * pageSize + rowIdx + 1;

                        return (
                          <tr
                            key={rowIdx}
                            className="hover:bg-sunken transition-colors"
                          >
                            {/* Row Index */}
                            <td className="py-2.5 px-3 text-center text-xs text-faint border-r border-line select-none bg-sunken">
                              {actualRowNumber}
                            </td>

                            {/* Data Cells */}
                            {dataset.columns.map((col) => {
                              const val = row[col];
                              return (
                                <td
                                  key={col}
                                  className="py-2.5 px-4 text-ink border-r border-line last:border-r-0 whitespace-nowrap overflow-hidden text-ellipsis max-w-xs"
                                  title={val !== null && val !== undefined ? String(val) : ''}
                                >
                                  {val !== null && val !== undefined ? String(val) : (
                                    <span className="text-faint italic">null</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* ── Pagination Controls ── */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-sunken border-t border-line text-xs text-muted">
                {/* Page Size Selector */}
                <div className="flex items-center gap-2">
                  <span>{t('Sayfa başına:')}</span>
                  <select
                    value={pageSize}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="input-base py-1 px-2 text-xs rounded bg-panel w-auto"
                  >
                    <option value={10}>{t('10 satır')}</option>
                    <option value={25}>{t('25 satır')}</option>
                    <option value={50}>{t('50 satır')}</option>
                    <option value={100}>{t('100 satır')}</option>
                  </select>
                </div>

                {/* Page Navigation */}
                <div className="flex items-center gap-2">
                  <span className="font-mono">
                    {t('Sayfa')} <strong className="text-ink">{currentPage}</strong> / {totalPages}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                      className="p-1 rounded hover:bg-sunken disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title={t('İlk Sayfa')}
                    >
                      <ChevronsLeft size={16} />
                    </button>
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-1 rounded hover:bg-sunken disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title={t('Önceki Sayfa')}
                    >
                      <ChevronLeft size={16} />
                    </button>

                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-1 rounded hover:bg-sunken disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title={t('Sonraki Sayfa')}
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage === totalPages}
                      className="p-1 rounded hover:bg-sunken disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title={t('Son Sayfa')}
                    >
                      <ChevronsRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
