import { useState, useMemo, useRef, type FC, type ChangeEvent, type DragEvent } from 'react';
import {
  Braces,
  Copy,
  Check,
  Download,
  Upload,
  ClipboardPaste,
  RotateCcw,
  Trash2,
  Code2,
  ListTree,
  CheckCircle,
  AlertCircle,
  Minimize2,
  FileJson,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { IndentOption, OutputViewMode } from './types';
import {
  parseJson,
  formatJson,
  computeJsonStats,
  formatBytes,
  syntaxHighlightJson,
  SAMPLE_JSON,
} from './utils';
import { JsonTreeView } from './JsonTreeView';

const tool = getToolById('json-formatter')!;

export default function JsonFormatter(): ReturnType<FC> {
  const [inputText, setInputText] = useState<string>(SAMPLE_JSON);
  const [indentOption, setIndentOption] = useState<IndentOption>('2');
  const [viewMode, setViewMode] = useState<OutputViewMode>('code');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Parse JSON and validate
  const parseResult = useMemo(() => {
    return parseJson(inputText);
  }, [inputText]);

  // Formatted JSON string
  const formattedOutput = useMemo(() => {
    if (!parseResult.valid || parseResult.data === null) {
      return '';
    }
    return formatJson(parseResult.data, indentOption);
  }, [parseResult, indentOption]);

  // Syntax highlighted HTML
  const highlightedHtml = useMemo(() => {
    if (!formattedOutput) return '';
    return syntaxHighlightJson(formattedOutput);
  }, [formattedOutput]);

  // JSON Statistics
  const stats = useMemo(() => {
    return computeJsonStats(inputText, parseResult.data);
  }, [inputText, parseResult.data]);

  // Handle Clipboard Paste
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setInputText(text);
    } catch {
      // Browser permission denied or fallback
    }
  };

  // Handle Load Sample
  const handleLoadSample = () => {
    setInputText(SAMPLE_JSON);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Handle Clear
  const handleClear = () => {
    setInputText('');
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Handle File Upload
  const handleFileUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result;
      if (typeof content === 'string') {
        setInputText(content);
      }
    };
    reader.readAsText(file);
  };

  // Handle Drag & Drop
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
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  // Handle Copy Output
  const handleCopy = async () => {
    if (!formattedOutput) return;
    try {
      await navigator.clipboard.writeText(formattedOutput);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  // Handle Download File
  const handleDownload = () => {
    if (!formattedOutput) return;
    const blob = new Blob([formattedOutput], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = indentOption === 'minify' ? 'data.min.json' : 'data.formatted.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-5">
        {/* ─── Top Main Actions & Formatting Controls ─── */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          {/* Indent / Format Switcher */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mr-1">
              Girinti:
            </span>
            <button
              onClick={() => setIndentOption('2')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                indentOption === '2'
                  ? 'bg-violet-600 text-white shadow'
                  : 'btn-ghost'
              }`}
              title="2 Boşluk Girinti"
            >
              2 Boşluk
            </button>
            <button
              onClick={() => setIndentOption('4')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                indentOption === '4'
                  ? 'bg-violet-600 text-white shadow'
                  : 'btn-ghost'
              }`}
              title="4 Boşluk Girinti"
            >
              4 Boşluk
            </button>
            <button
              onClick={() => setIndentOption('tab')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                indentOption === 'tab'
                  ? 'bg-violet-600 text-white shadow'
                  : 'btn-ghost'
              }`}
              title="Tab (Sekme) Girinti"
            >
              Tab
            </button>
            <button
              onClick={() => setIndentOption('minify')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                indentOption === 'minify'
                  ? 'bg-violet-600 text-white shadow'
                  : 'btn-ghost'
              }`}
              title="Tek satıra sıkıştır (Minify)"
            >
              <Minimize2 size={13} />
              <span>Sıkıştır (Minify)</span>
            </button>
          </div>

          {/* Quick Helper Actions */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={handleLoadSample}
              className="btn-ghost text-xs px-3 py-1.5"
              title="Örnek JSON verisi yükler"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">Örnek Yükle</span>
            </button>

            {inputText.length > 0 && (
              <button
                onClick={handleClear}
                className="btn-ghost text-xs px-3 py-1.5 text-rose-400 hover:text-rose-300 hover:border-rose-500/40"
                title="İçeriği temizle"
              >
                <Trash2 size={14} />
                <span>Temizle</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Validation Status Bar ─── */}
        {inputText.trim().length > 0 && (
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all ${
              parseResult.valid
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5">
              {parseResult.valid ? (
                <CheckCircle size={18} className="shrink-0 text-emerald-400 mt-0.5 sm:mt-0" />
              ) : (
                <AlertCircle size={18} className="shrink-0 text-rose-400 mt-0.5 sm:mt-0" />
              )}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-xs sm:text-sm">
                <span className="font-semibold">
                  {parseResult.valid ? 'Geçerli JSON' : 'Sözdizimi Hatası (Geçersiz JSON)'}
                </span>
                {!parseResult.valid && parseResult.error && (
                  <span className="text-xs text-rose-200/90 font-mono">
                    {parseResult.error.line !== null && `Satır ${parseResult.error.line}, `}
                    {parseResult.error.column !== null && `Sütun ${parseResult.error.column}: `}
                    {parseResult.error.message}
                  </span>
                )}
              </div>
            </div>

            {parseResult.valid && (
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0 font-medium hidden sm:inline">
                Doğrulandı
              </span>
            )}
          </div>
        )}

        {/* ─── Split Screen: Input & Output ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch min-h-[540px]">
          {/* ── Left Panel: Input Area ── */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative flex flex-col rounded-xl overflow-hidden bg-[var(--bg-card)] border transition-all shadow-xl ${
              isDragging ? 'border-violet-500 ring-2 ring-violet-500/40' : 'border-[var(--border-subtle)]'
            }`}
          >
            {/* Input Header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <FileJson size={16} className="text-violet-400" />
                <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                  JSON Girişi
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({inputText.split('\n').length} satır)
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {/* File Upload Button */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      handleFileUpload(files[0]);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-ghost text-xs px-2.5 py-1"
                  title="Bilgisayarınızdan .json dosyası yükleyin"
                >
                  <Upload size={13} />
                  <span className="hidden sm:inline">Dosya Yükle</span>
                </button>

                <button
                  type="button"
                  onClick={handlePaste}
                  className="btn-ghost text-xs px-2.5 py-1"
                  title="Panodan yapıştır"
                >
                  <ClipboardPaste size={13} />
                  <span className="hidden sm:inline">Yapıştır</span>
                </button>
              </div>
            </div>

            {/* Drag & Drop Visual Indicator Overlay */}
            {isDragging && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-violet-950/80 backdrop-blur-sm border-2 border-dashed border-violet-400 rounded-xl pointer-events-none gap-2 text-violet-200">
                <Upload size={32} className="animate-bounce" />
                <p className="text-sm font-medium">.json dosyasını buraya bırakın</p>
              </div>
            )}

            {/* Textarea */}
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setInputText(e.target.value)}
              placeholder="JSON verinizi buraya yapıştırın veya sol üstteki butonla dosya yükleyin..."
              spellCheck={false}
              className="flex-1 w-full p-4 font-mono text-xs sm:text-sm leading-6 bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none resize-none overflow-y-auto min-h-[440px]"
            />

            {/* Input Footer Helper */}
            <div className="px-4 py-2 bg-[var(--bg-secondary)] border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center justify-between">
              <span>Dosyayı sürükleyip bırakabilirsiniz</span>
              <span>{inputText.length} karakter</span>
            </div>
          </div>

          {/* ── Right Panel: Output Area ── */}
          <div className="flex flex-col rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl">
            {/* Output Header */}
            <div className="flex items-center justify-between px-4 py-2 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)]">
              {/* View Switcher: Code / Tree */}
              <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                <button
                  onClick={() => setViewMode('code')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-all ${
                    viewMode === 'code'
                      ? 'bg-violet-600 text-white shadow'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                  title="Renklendirilmiş kod görünümü"
                >
                  <Code2 size={13} />
                  <span>Kod</span>
                </button>
                <button
                  onClick={() => setViewMode('tree')}
                  disabled={!parseResult.valid}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                    viewMode === 'tree'
                      ? 'bg-violet-600 text-white shadow'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                  title="Katlanabilir hiyerarşik ağaç görünümü"
                >
                  <ListTree size={13} />
                  <span>Ağaç</span>
                </button>
              </div>

              {/* Actions: Copy & Download */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  disabled={!parseResult.valid}
                  className="btn-ghost text-xs px-2.5 py-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Biçimlendirilmiş JSON'ı panoya kopyala"
                >
                  {isCopied ? (
                    <>
                      <Check size={13} className="text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Kopyalandı!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      <span className="hidden sm:inline">Kopyala</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownload}
                  disabled={!parseResult.valid}
                  className="btn-ghost text-xs px-2.5 py-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  title=".json dosyası olarak indir"
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">İndir (.json)</span>
                </button>
              </div>
            </div>

            {/* Output Display Body */}
            <div className="flex-1 p-4 overflow-y-auto min-h-[440px]">
              {inputText.trim() === '' ? (
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-3 text-[var(--text-muted)]">
                  <div className="w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                    <Braces size={24} />
                  </div>
                  <p className="text-sm">Henüz bir JSON girilmedi.</p>
                  <button onClick={handleLoadSample} className="btn-accent text-xs px-3 py-1.5">
                    Örnek JSON Yükle
                  </button>
                </div>
              ) : !parseResult.valid ? (
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-3 text-rose-300 p-6">
                  <AlertCircle size={32} className="text-rose-400" />
                  <p className="font-semibold text-sm">JSON Formatı Geçersiz</p>
                  <p className="text-xs text-[var(--text-muted)] max-w-md">
                    {parseResult.error?.message}
                  </p>
                  {parseResult.error?.line && (
                    <span className="text-xs px-2.5 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300 font-mono">
                      Hata Satırı: {parseResult.error.line}, Sütun: {parseResult.error.column}
                    </span>
                  )}
                </div>
              ) : viewMode === 'tree' ? (
                <JsonTreeView data={parseResult.data} />
              ) : (
                <pre
                  className="font-mono text-xs sm:text-sm leading-6 whitespace-pre-wrap break-all select-text"
                  dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                />
              )}
            </div>
          </div>
        </div>

        {/* ─── Bottom Statistics Bar ─── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="rounded-xl p-3 bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)] font-medium">Ham Boyut</span>
            <span className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              {formatBytes(stats.rawBytes)}
            </span>
          </div>

          <div className="rounded-xl p-3 bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)] font-medium">Formatlanmış</span>
            <span className="text-base sm:text-lg font-bold text-violet-300">
              {formatBytes(stats.formattedBytes)}
            </span>
          </div>

          <div className="rounded-xl p-3 bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)] font-medium">Sıkıştırılmış</span>
            <span className="text-base sm:text-lg font-bold text-emerald-300">
              {formatBytes(stats.minifiedBytes)}
            </span>
          </div>

          <div className="rounded-xl p-3 bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-1">
            <span className="text-xs text-[var(--text-muted)] font-medium">Toplam Anahtar</span>
            <span className="text-base sm:text-lg font-bold text-sky-300">
              {stats.keyCount}
            </span>
          </div>

          <div className="rounded-xl p-3 bg-[var(--bg-card)] border border-[var(--border-subtle)] flex flex-col gap-1 col-span-2 sm:col-span-1">
            <span className="text-xs text-[var(--text-muted)] font-medium">Derinlik Seviyesi</span>
            <span className="text-base sm:text-lg font-bold text-amber-300">
              {stats.maxDepth}
            </span>
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}
