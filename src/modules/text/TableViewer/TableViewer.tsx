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
import { getToolById } from '../../../config/tools';
import type { TableDataset, SortConfig, InputMode } from './types';
import {
  parseCsv,
  parseExcel,
  parseJsonTable,
  exportToCsv,
  exportToJson,
  exportToTsv,
  SAMPLE_DATASET,
} from './utils';

const tool = getToolById('table-viewer')!;

export default function TableViewer(): ReturnType<FC> {
  const [dataset, setDataset] = useState<TableDataset | null>(SAMPLE_DATASET);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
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
        const text = await file.text();
        const data = parseCsv(text, fileName);
        setDataset(data);
        setCurrentPage(1);
        setSortConfig(null);
        setSearchQuery('');
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const data = parseExcel(buffer, fileName);
        setDataset(data);
        setCurrentPage(1);
        setSortConfig(null);
        setSearchQuery('');
      } else if (ext === 'json') {
        const text = await file.text();
        const data = parseJsonTable(text, fileName);
        setDataset(data);
        setCurrentPage(1);
        setSortConfig(null);
        setSearchQuery('');
      } else {
        // Attempt text-based detection (try JSON first, then CSV)
        const text = await file.text();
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
      setErrorMessage(`Dosya işlenirken hata oluştu: ${error.message}`);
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
      setErrorMessage(`Yapıştırılan metin işlenemedi: ${error.message}`);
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
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      rows = rows.filter((row) =>
        dataset.columns.some((col) => {
          const val = row[col];
          if (val === null || val === undefined) return false;
          return String(val).toLowerCase().includes(query);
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
        if (typeof valA === 'number' && typeof valB === 'number') {
          return direction === 'asc' ? valA - valB : valB - valA;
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

  // Download CSV
  const handleDownloadCsv = () => {
    if (!dataset) return;
    const csvStr = exportToCsv(dataset.columns, processedRows);
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tablo_verisi.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download JSON
  const handleDownloadJson = () => {
    if (!dataset) return;
    const jsonStr = exportToJson(processedRows);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tablo_verisi.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          {/* Input Mode Selector */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setInputMode('upload')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                inputMode === 'upload' ? 'bg-violet-600 text-white shadow' : 'btn-ghost'
              }`}
            >
              <Upload size={14} />
              <span>Dosya Yükle</span>
            </button>
            <button
              onClick={() => setInputMode('paste')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                inputMode === 'paste' ? 'bg-violet-600 text-white shadow' : 'btn-ghost'
              }`}
            >
              <FileText size={14} />
              <span>Metin Yapıştır</span>
            </button>
          </div>

          {/* Quick Actions: Sample & Clear */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => {
                setDataset(SAMPLE_DATASET);
                setCurrentPage(1);
                setSearchQuery('');
                setSortConfig(null);
                setErrorMessage(null);
              }}
              className="btn-ghost text-xs px-3 py-1.5"
              title="Örnek çalışan listesi tablosunu yükle"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Örnek Veri Yükle</span>
            </button>

            {dataset && (
              <button
                onClick={() => {
                  setDataset(null);
                  setSearchQuery('');
                  setSortConfig(null);
                  setErrorMessage(null);
                }}
                className="btn-ghost text-xs px-3 py-1.5 text-rose-400 hover:text-rose-300 hover:border-rose-500/40"
                title="Tabloyu temizle"
              >
                <Trash2 size={14} />
                <span>Tabloyu Temizle</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Error Notification ─── */}
        {errorMessage && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm animate-fade-in">
            <AlertCircle size={18} className="shrink-0 text-rose-400" />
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
            className={`relative flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed cursor-pointer transition-all text-center ${
              isDragging
                ? 'border-violet-500 bg-violet-950/20 shadow-lg'
                : 'border-[var(--border-subtle)] hover:border-violet-500/40 bg-[var(--bg-card)]'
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

            <div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-3">
              <FileUp size={24} />
            </div>

            <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">
              Dosyanızı buraya sürükleyin veya seçmek için tıklayın
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-md">
              Desteklenen formatlar: <strong className="text-violet-300">.CSV</strong>,{' '}
              <strong className="text-emerald-300">.XLSX</strong>,{' '}
              <strong className="text-sky-300">.XLS</strong>,{' '}
              <strong className="text-amber-300">.JSON</strong>
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Ham CSV veya JSON Metni Yapıştırın
              </span>
            </div>
            <textarea
              value={pasteText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setPasteText(e.target.value)}
              placeholder="Ad,Soyad,Şehir&#10;Ahmet,Yılmaz,İstanbul&#10;Ayşe,Demir,Ankara&#10;&#10;veya JSON formatında veri..."
              rows={5}
              className="w-full p-3 font-mono text-xs sm:text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)] outline-none resize-y"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPasteText('')}
                className="btn-ghost text-xs px-3 py-1.5"
              >
                Temizle
              </button>
              <button
                onClick={handleProcessPastedText}
                className="btn-accent text-xs px-4 py-1.5"
              >
                Tabloyu Oluştur
              </button>
            </div>
          </div>
        )}

        {/* ─── Table Section ─── */}
        {dataset && dataset.columns.length > 0 && (
          <div className="flex flex-col gap-4 animate-fade-in">
            {/* Table Header: Search, Info Badges & Exports */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
              {/* Search Bar */}
              <div className="relative flex-1 max-w-md">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Hücrelerde ara... (tüm sütunlar)"
                  className="input-base pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-lg"
                />
              </div>

              {/* Badges + Export Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Info Badges */}
                <span className="text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                  {processedRows.length} satır
                  {processedRows.length !== dataset.rows.length && ` (filtrelendi / ${dataset.rows.length})`}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
                  {dataset.columns.length} sütun
                </span>

                <div className="h-4 w-px bg-white/10 hidden sm:block mx-1" />

                {/* Export Buttons */}
                <button
                  onClick={handleDownloadCsv}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                  title="Görüntülenen veriyi CSV olarak indir"
                >
                  <FileSpreadsheet size={13} className="text-emerald-400" />
                  <span>CSV İndir</span>
                </button>

                <button
                  onClick={handleDownloadJson}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                  title="Görüntülenen veriyi JSON olarak indir"
                >
                  <FileJson size={13} className="text-amber-400" />
                  <span>JSON İndir</span>
                </button>

                <button
                  onClick={handleCopy}
                  className="btn-ghost text-xs px-2.5 py-1.5"
                  title="Tabloyu panoya kopyala (Excel ve E-Tablolar ile uyumlu)"
                >
                  {copied ? (
                    <>
                      <Check size={13} className="text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Kopyalandı!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      <span>Kopyala</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* ── Dynamic Table Container ── */}
            <div className="rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)] text-[var(--text-secondary)] select-none">
                      {/* Row Index Column */}
                      <th className="py-3 px-3 w-12 text-center text-xs font-mono text-[var(--text-muted)] border-r border-white/5">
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
                            className="py-3 px-4 font-semibold hover:bg-white/5 cursor-pointer transition-colors border-r border-white/5 last:border-r-0 whitespace-nowrap"
                            title={`${col} sütununa göre sırala`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span>{col}</span>
                              <span className="text-violet-400">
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
                  <tbody className="divide-y divide-white/5 font-mono text-xs sm:text-sm">
                    {paginatedRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={dataset.columns.length + 1}
                          className="py-12 text-center text-[var(--text-muted)]"
                        >
                          Arama kriterlerine uygun satır bulunamadı.
                        </td>
                      </tr>
                    ) : (
                      paginatedRows.map((row, rowIdx) => {
                        const actualRowNumber = (currentPage - 1) * pageSize + rowIdx + 1;

                        return (
                          <tr
                            key={rowIdx}
                            className="hover:bg-white/[0.025] transition-colors"
                          >
                            {/* Row Index */}
                            <td className="py-2.5 px-3 text-center text-[11px] text-[var(--text-muted)] border-r border-white/5 select-none bg-[var(--bg-secondary)]/30">
                              {actualRowNumber}
                            </td>

                            {/* Data Cells */}
                            {dataset.columns.map((col) => {
                              const val = row[col];
                              return (
                                <td
                                  key={col}
                                  className="py-2.5 px-4 text-[var(--text-primary)] border-r border-white/5 last:border-r-0 whitespace-nowrap overflow-hidden text-ellipsis max-w-xs"
                                  title={val !== null && val !== undefined ? String(val) : ''}
                                >
                                  {val !== null && val !== undefined ? String(val) : (
                                    <span className="text-[var(--text-muted)] italic">null</span>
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
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-[var(--bg-secondary)] border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                {/* Page Size Selector */}
                <div className="flex items-center gap-2">
                  <span>Sayfa başına:</span>
                  <select
                    value={pageSize}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="input-base py-1 px-2 text-xs rounded bg-[var(--bg-card)] w-auto"
                  >
                    <option value={10}>10 satır</option>
                    <option value={25}>25 satır</option>
                    <option value={50}>50 satır</option>
                    <option value={100}>100 satır</option>
                  </select>
                </div>

                {/* Page Navigation */}
                <div className="flex items-center gap-2">
                  <span className="font-mono">
                    Sayfa <strong className="text-white">{currentPage}</strong> / {totalPages}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                      className="p-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="İlk Sayfa"
                    >
                      <ChevronsLeft size={16} />
                    </button>
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="p-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Önceki Sayfa"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="p-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Sonraki Sayfa"
                    >
                      <ChevronRight size={16} />
                    </button>
                    <button
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage === totalPages}
                      className="p-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Son Sayfa"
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
