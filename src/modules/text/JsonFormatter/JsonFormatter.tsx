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
  sampleJson,
} from './utils';
import { JsonTreeView } from './JsonTreeView';
import { useIncomingFiles } from '../../../components/common/useIncomingFiles';
import { t } from '../../../i18n';

const tool = getToolById('json-formatter')!;

export default function JsonFormatter(): ReturnType<FC> {
  const [inputText, setInputText] = useState<string>(sampleJson);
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
    setInputText(sampleJson());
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

  useIncomingFiles({ accept: '.json,application/json', onFiles: ([file]) => handleFileUpload(file) });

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
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-3">
          {/* Indent / Format Switcher */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-faint mr-1">
              {t('Girinti:')}
            </span>
            <button
              onClick={() => setIndentOption('2')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                indentOption === '2'
                  ? 'bg-ink text-paper'
                  : 'btn-ghost'
              }`}
              title={t('2 Boşluk Girinti')}
            >
              {t('2 Boşluk')}
            </button>
            <button
              onClick={() => setIndentOption('4')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                indentOption === '4'
                  ? 'bg-ink text-paper'
                  : 'btn-ghost'
              }`}
              title={t('4 Boşluk Girinti')}
            >
              {t('4 Boşluk')}
            </button>
            <button
              onClick={() => setIndentOption('tab')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                indentOption === 'tab'
                  ? 'bg-ink text-paper'
                  : 'btn-ghost'
              }`}
              title={t('Tab (Sekme) Girinti')}
            >
              {t('Tab')}
            </button>
            <button
              onClick={() => setIndentOption('minify')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                indentOption === 'minify'
                  ? 'bg-ink text-paper'
                  : 'btn-ghost'
              }`}
              title={t('Tek satıra sıkıştır (Minify)')}
            >
              <Minimize2 size={13} />
              <span>{t('Sıkıştır (Minify)')}</span>
            </button>
          </div>

          {/* Quick Helper Actions */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={handleLoadSample}
              className="btn-ghost text-xs px-3 py-1.5"
              title={t('Örnek JSON verisi yükler')}
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">{t('Örnek Yükle')}</span>
            </button>

            {inputText.length > 0 && (
              <button
                onClick={handleClear}
                className="btn-ghost text-xs px-3 py-1.5 text-muted hover:text-bad"
                title={t('İçeriği temizle')}
              >
                <Trash2 size={14} />
                <span>{t('Temizle')}</span>
              </button>
            )}
          </div>
        </div>

        {/* ─── Validation Status Bar ─── */}
        {inputText.trim().length > 0 && (
          <div
            className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 transition-colors ${
              parseResult.valid
                ? 'bg-good-soft border-good/40 text-good'
                : 'bg-bad-soft border-bad/40 text-bad'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5">
              {parseResult.valid ? (
                <CheckCircle size={18} className="shrink-0 text-good mt-0.5 sm:mt-0" />
              ) : (
                <AlertCircle size={18} className="shrink-0 text-bad mt-0.5 sm:mt-0" />
              )}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-xs sm:text-sm">
                <span className="font-semibold">
                  {parseResult.valid ? t('Geçerli JSON') : t('Sözdizimi Hatası (Geçersiz JSON)')}
                </span>
                {!parseResult.valid && parseResult.error && (
                  <span className="text-xs text-bad font-mono">
                    {parseResult.error.line !== null && t('Satır {0}, ', parseResult.error.line)}
                    {parseResult.error.column !== null && t('Sütun {0}: ', parseResult.error.column)}
                    {parseResult.error.message}
                  </span>
                )}
              </div>
            </div>

            {parseResult.valid && (
              <span className="text-xs px-2 py-0.5 rounded bg-good-soft text-good border border-good/40 shrink-0 font-medium hidden sm:inline">
                {t('Doğrulandı')}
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
            className={`relative flex flex-col rounded-lg overflow-hidden bg-panel border transition-colors ${
              isDragging ? 'border-ink ring-2 ring-ink' : 'border-line'
            }`}
          >
            {/* Input Header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-sunken border-b border-line">
              <div className="flex items-center gap-2">
                <FileJson size={16} className="text-muted" />
                <span className="text-xs sm:text-sm font-semibold text-ink">
                  {t('JSON Girişi')}
                </span>
                <span className="text-xs text-faint">
                  {t('({0} satır)', inputText.split('\n').length)}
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
                  title={t('Bilgisayarınızdan .json dosyası yükleyin')}
                >
                  <Upload size={13} />
                  <span className="hidden sm:inline">{t('Dosya Yükle')}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePaste}
                  className="btn-ghost text-xs px-2.5 py-1"
                  title={t('Panodan yapıştır')}
                >
                  <ClipboardPaste size={13} />
                  <span className="hidden sm:inline">{t('Yapıştır')}</span>
                </button>
              </div>
            </div>

            {/* Drag & Drop Visual Indicator Overlay */}
            {isDragging && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sunken border border-dashed border-ink rounded-lg pointer-events-none gap-2 text-ink">
                <Upload size={32} className="" />
                <p className="text-sm font-medium">{t('.json dosyasını buraya bırakın')}</p>
              </div>
            )}

            {/* Textarea */}
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setInputText(e.target.value)}
              placeholder={t('JSON verinizi buraya yapıştırın veya sol üstteki butonla dosya yükleyin...')}
              spellCheck={false}
              className="flex-1 w-full p-4 font-mono text-xs sm:text-sm leading-6 bg-transparent text-ink placeholder-faint outline-none resize-none overflow-y-auto min-h-[440px]"
            />

            {/* Input Footer Helper */}
            <div className="px-4 py-2 bg-sunken border-t border-line text-xs text-faint flex items-center justify-between">
              <span>{t('Dosyayı sürükleyip bırakabilirsiniz')}</span>
              <span>{t('{0} karakter', inputText.length)}</span>
            </div>
          </div>

          {/* ── Right Panel: Output Area ── */}
          <div className="surface flex flex-col overflow-hidden">
            {/* Output Header */}
            <div className="flex items-center justify-between px-4 py-2 bg-sunken border-b border-line">
              {/* View Switcher: Code / Tree */}
              <div className="flex items-center p-0.5 rounded-md bg-panel border border-line">
                <button
                  onClick={() => setViewMode('code')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    viewMode === 'code'
                      ? 'bg-ink text-paper'
                      : 'text-muted hover:text-ink'
                  }`}
                  title={t('Renklendirilmiş kod görünümü')}
                >
                  <Code2 size={13} />
                  <span>{t('Kod')}</span>
                </button>
                <button
                  onClick={() => setViewMode('tree')}
                  disabled={!parseResult.valid}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    viewMode === 'tree'
                      ? 'bg-ink text-paper'
                      : 'text-muted hover:text-ink'
                  }`}
                  title={t('Katlanabilir hiyerarşik ağaç görünümü')}
                >
                  <ListTree size={13} />
                  <span>{t('Ağaç')}</span>
                </button>
              </div>

              {/* Actions: Copy & Download */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  disabled={!parseResult.valid}
                  className="btn-ghost text-xs px-2.5 py-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  title={t("Biçimlendirilmiş JSON'ı panoya kopyala")}
                >
                  {isCopied ? (
                    <>
                      <Check size={13} className="text-good" />
                      <span className="text-good font-medium">{t('Kopyalandı!')}</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      <span className="hidden sm:inline">{t('Kopyala')}</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownload}
                  disabled={!parseResult.valid}
                  className="btn-ghost text-xs px-2.5 py-1 disabled:opacity-40 disabled:cursor-not-allowed"
                  title={t('.json dosyası olarak indir')}
                >
                  <Download size={13} />
                  <span className="hidden sm:inline">{t('İndir (.json)')}</span>
                </button>
              </div>
            </div>

            {/* Output Display Body */}
            <div className="flex-1 p-4 overflow-y-auto min-h-[440px]">
              {inputText.trim() === '' ? (
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-3 text-faint">
                  <div className="text-muted">
                    <Braces size={24} />
                  </div>
                  <p className="text-sm">{t('Henüz bir JSON girilmedi.')}</p>
                  <button onClick={handleLoadSample} className="btn-accent text-xs px-3 py-1.5">
                    {t('Örnek JSON Yükle')}
                  </button>
                </div>
              ) : !parseResult.valid ? (
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-3 text-bad p-6">
                  <AlertCircle size={32} className="text-bad" />
                  <p className="font-semibold text-sm">{t('JSON Formatı Geçersiz')}</p>
                  <p className="text-xs text-faint max-w-md">
                    {parseResult.error?.message}
                  </p>
                  {parseResult.error?.line && (
                    <span className="text-xs px-2.5 py-1 rounded bg-bad-soft border border-bad/40 text-bad font-mono">
                      {t('Hata Satırı: {0}, Sütun: {1}', parseResult.error.line ?? '?', parseResult.error.column ?? '?')}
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
          <div className="surface p-3 flex flex-col gap-1">
            <span className="text-xs text-faint font-medium">{t('Ham Boyut')}</span>
            <span className="text-base sm:text-lg font-semibold text-ink">
              {formatBytes(stats.rawBytes)}
            </span>
          </div>

          <div className="surface p-3 flex flex-col gap-1">
            <span className="text-xs text-faint font-medium">{t('Formatlanmış')}</span>
            <span className="text-base sm:text-lg font-semibold text-ink">
              {formatBytes(stats.formattedBytes)}
            </span>
          </div>

          <div className="surface p-3 flex flex-col gap-1">
            <span className="text-xs text-faint font-medium">{t('Sıkıştırılmış')}</span>
            <span className="text-base sm:text-lg font-semibold text-good">
              {formatBytes(stats.minifiedBytes)}
            </span>
          </div>

          <div className="surface p-3 flex flex-col gap-1">
            <span className="text-xs text-faint font-medium">{t('Toplam Anahtar')}</span>
            <span className="text-base sm:text-lg font-semibold text-ink">
              {stats.keyCount}
            </span>
          </div>

          <div className="surface p-3 flex flex-col gap-1 col-span-2 sm:col-span-1">
            <span className="text-xs text-faint font-medium">{t('Derinlik Seviyesi')}</span>
            <span className="text-base sm:text-lg font-semibold text-warn">
              {stats.maxDepth}
            </span>
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}
