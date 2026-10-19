import { useState, useMemo, type FC, type ChangeEvent } from 'react';
import {
  GitCompare,
  ArrowLeftRight,
  RotateCcw,
  Trash2,
  ClipboardPaste,
  Columns2,
  Rows,
  Copy,
  Check,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { ViewMode, WordToken } from './types';
import { computeDiff, generatePatchReport, SAMPLE_ORIGINAL, SAMPLE_MODIFIED } from './utils';

const tool = getToolById('diff-checker')!;

function RenderWordTokens({
  tokens,
  fallback,
  type,
}: {
  tokens?: WordToken[];
  fallback: string;
  type: 'added' | 'removed' | 'unchanged' | 'empty';
}) {
  if (!tokens || tokens.length === 0) {
    return <span>{fallback}</span>;
  }

  return (
    <>
      {tokens.map((token, idx) => {
        if (!token.highlight) {
          return <span key={idx}>{token.text}</span>;
        }

        const highlightClass =
          type === 'removed'
            ? 'bg-rose-500/40 text-rose-100 font-semibold px-0.5 rounded shadow-sm'
            : 'bg-emerald-500/40 text-emerald-100 font-semibold px-0.5 rounded shadow-sm';

        return (
          <span key={idx} className={highlightClass}>
            {token.text}
          </span>
        );
      })}
    </>
  );
}

export default function DiffChecker(): ReturnType<FC> {
  const [originalText, setOriginalText] = useState<string>(SAMPLE_ORIGINAL);
  const [modifiedText, setModifiedText] = useState<string>(SAMPLE_MODIFIED);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  // Compute diffs
  const { unifiedRows, splitRows, stats } = useMemo(() => {
    return computeDiff(originalText, modifiedText);
  }, [originalText, modifiedText]);

  const areIdentical = useMemo(() => {
    return (
      originalText.length > 0 &&
      modifiedText.length > 0 &&
      originalText === modifiedText
    );
  }, [originalText, modifiedText]);

  const isEmpty = useMemo(() => {
    return originalText.trim() === '' && modifiedText.trim() === '';
  }, [originalText, modifiedText]);

  // Handle clipboard paste
  const handlePaste = async (target: 'original' | 'modified') => {
    try {
      const text = await navigator.clipboard.readText();
      if (target === 'original') setOriginalText(text);
      else setModifiedText(text);
    } catch {
      // Browser permission denied or not supported
    }
  };

  // Swap original and modified texts
  const handleSwap = () => {
    setOriginalText(modifiedText);
    setModifiedText(originalText);
  };

  // Clear both
  const handleClearAll = () => {
    setOriginalText('');
    setModifiedText('');
  };

  // Load sample comparison
  const handleLoadSample = () => {
    setOriginalText(SAMPLE_ORIGINAL);
    setModifiedText(SAMPLE_MODIFIED);
  };

  // Copy patch report
  const handleCopyReport = async () => {
    const report = generatePatchReport(originalText, modifiedText, stats);
    try {
      await navigator.clipboard.writeText(report);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* ─── Control Bar ─── */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <button
              onClick={handleLoadSample}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title="Örnek karşılaştırma metinlerini yükler"
            >
              <RotateCcw size={14} />
              <span>Örnek Veri Yükle</span>
            </button>

            <button
              onClick={handleSwap}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title="Orijinal ve değiştirilmiş metinleri birbiriyle değiştirir"
            >
              <ArrowLeftRight size={14} />
              <span>Metinleri Değiştir</span>
            </button>
          </div>

          {(originalText.length > 0 || modifiedText.length > 0) && (
            <button
              onClick={handleClearAll}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5 text-rose-400 hover:text-rose-300 hover:border-rose-500/40 ml-auto"
              title="Her iki metin alanını temizler"
            >
              <Trash2 size={14} />
              <span>Tümünü Temizle</span>
            </button>
          )}
        </div>

        {/* ─── Two Input Panels ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Original Text */}
          <div className="flex flex-col rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-lg">
            <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                  Orijinal Metin
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({originalText.split('\n').length} satır)
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handlePaste('original')}
                  className="btn-ghost text-xs px-2 py-1"
                  title="Panodan yapıştır"
                >
                  <ClipboardPaste size={12} />
                  <span className="hidden sm:inline">Yapıştır</span>
                </button>
                {originalText.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOriginalText('')}
                    className="btn-ghost text-xs px-2 py-1 text-rose-400 hover:text-rose-300"
                    title="Temizle"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
            <textarea
              value={originalText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setOriginalText(e.target.value)}
              placeholder="Karşılaştırmak istediğiniz orijinal metni buraya yapıştırın..."
              spellCheck={false}
              rows={8}
              className="w-full p-3 font-mono text-xs sm:text-sm leading-6 bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none resize-y min-h-[160px] max-h-[400px]"
            />
          </div>

          {/* Right: Modified Text */}
          <div className="flex flex-col rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-lg">
            <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                  Değiştirilmiş Metin
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  ({modifiedText.split('\n').length} satır)
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handlePaste('modified')}
                  className="btn-ghost text-xs px-2 py-1"
                  title="Panodan yapıştır"
                >
                  <ClipboardPaste size={12} />
                  <span className="hidden sm:inline">Yapıştır</span>
                </button>
                {modifiedText.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setModifiedText('')}
                    className="btn-ghost text-xs px-2 py-1 text-rose-400 hover:text-rose-300"
                    title="Temizle"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
            <textarea
              value={modifiedText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setModifiedText(e.target.value)}
              placeholder="Yeni veya değiştirilmiş metni buraya yapıştırın..."
              spellCheck={false}
              rows={8}
              className="w-full p-3 font-mono text-xs sm:text-sm leading-6 bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none resize-y min-h-[160px] max-h-[400px]"
            />
          </div>
        </div>

        {/* ─── Diff Header: Stats & View Mode Toggle ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          {/* Stats Badges */}
          <div className="flex items-center flex-wrap gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mr-1">
              Fark Özeti:
            </span>
            <span
              className="badge px-2.5 py-1 text-xs font-bold rounded-lg flex items-center gap-1"
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                color: '#6ee7b7',
                border: '1px solid rgba(16, 185, 129, 0.3)',
              }}
            >
              +{stats.added} Eklenen
            </span>
            <span
              className="badge px-2.5 py-1 text-xs font-bold rounded-lg flex items-center gap-1"
              style={{
                background: 'rgba(244, 63, 94, 0.12)',
                color: '#fca5a5',
                border: '1px solid rgba(244, 63, 94, 0.3)',
              }}
            >
              -{stats.removed} Silinen
            </span>
            <span
              className="badge px-2.5 py-1 text-xs font-medium rounded-lg"
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {stats.unchanged} Değişmeyen
            </span>
          </div>

          {/* View Mode Switcher & Copy Report */}
          <div className="flex items-center gap-2 self-end sm:self-center">
            {/* View Mode Segmented Control */}
            <div className="flex items-center p-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              <button
                onClick={() => setViewMode('split')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-all ${
                  viewMode === 'split'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-[var(--text-secondary)] hover:text-white'
                }`}
                title="Yan yana karşılaştırma görünümü"
              >
                <Columns2 size={14} />
                <span className="hidden sm:inline">Yan Yana</span>
              </button>
              <button
                onClick={() => setViewMode('unified')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-all ${
                  viewMode === 'unified'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-[var(--text-secondary)] hover:text-white'
                }`}
                title="Birleşik tek akış görünümü"
              >
                <Rows size={14} />
                <span>Birleşik</span>
              </button>
            </div>

            {/* Copy Report Button */}
            <button
              onClick={handleCopyReport}
              disabled={isEmpty}
              className="btn-ghost text-xs px-3 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              title="Standart diff yama raporunu panoya kopyalar"
            >
              {copiedReport ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span className="text-emerald-400 font-medium">Rapor Kopyalandı!</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span className="hidden sm:inline">Fark Raporunu Kopyala</span>
                  <span className="sm:hidden">Kopyala</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ─── Diff Presentation Area ─── */}
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)]">
            <div className="w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
              <GitCompare size={24} />
            </div>
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Karşılaştırılacak metin bulunamadı
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-sm">
              Yukarıdaki alanlara metin girebilir veya tek tıkla örnek verileri yükleyebilirsiniz.
            </p>
            <button onClick={handleLoadSample} className="btn-accent text-xs px-4 py-2 mt-2">
              <Sparkles size={14} />
              Örnek Metinleri Yükle
            </button>
          </div>
        ) : areIdentical ? (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            <CheckCircle2 size={20} className="shrink-0 text-emerald-400" />
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-sm">Metinler Birebir Aynı!</span>
              <span className="text-xs text-emerald-200/80">
                Orijinal ve değiştirilmiş metin arasında hiçbir fark bulunamadı (0 fark).
              </span>
            </div>
          </div>
        ) : viewMode === 'split' ? (
          /* ─── SPLIT VIEW (Yan Yana) ─── */
          <div className="rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl">
            {/* Split Header */}
            <div className="grid grid-cols-2 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)] font-medium text-xs">
              <div className="px-4 py-2 text-rose-300 border-r border-[var(--border-subtle)] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Orijinal Metin
              </div>
              <div className="px-4 py-2 text-emerald-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Değiştirilmiş Metin
              </div>
            </div>

            {/* Split Content Rows */}
            <div className="overflow-x-auto divide-y divide-white/[0.04] font-mono text-xs sm:text-sm">
              {splitRows.map((row, idx) => {
                const leftBg =
                  row.left.type === 'removed'
                    ? 'bg-rose-950/25 border-l-2 border-rose-500 text-rose-100'
                    : row.left.type === 'empty'
                    ? 'bg-black/25 opacity-40'
                    : 'text-[var(--text-secondary)]';

                const rightBg =
                  row.right.type === 'added'
                    ? 'bg-emerald-950/25 border-l-2 border-emerald-500 text-emerald-100'
                    : row.right.type === 'empty'
                    ? 'bg-black/25 opacity-40'
                    : 'text-[var(--text-secondary)]';

                return (
                  <div key={idx} className="grid grid-cols-2 hover:bg-white/[0.02] transition-colors">
                    {/* Left side */}
                    <div className={`flex items-start border-r border-[var(--border-subtle)] min-h-[26px] ${leftBg}`}>
                      <div className="w-10 sm:w-12 py-1 pr-2 text-right text-[11px] select-none text-[var(--text-muted)] shrink-0 border-r border-white/5">
                        {row.left.lineNumber ?? ''}
                      </div>
                      <div className="w-5 py-1 text-center select-none text-[11px] font-bold shrink-0 text-rose-400">
                        {row.left.type === 'removed' ? '-' : ''}
                      </div>
                      <div className="flex-1 py-1 px-2 whitespace-pre-wrap break-all leading-relaxed">
                        <RenderWordTokens
                          tokens={row.left.wordTokens}
                          fallback={row.left.content}
                          type={row.left.type}
                        />
                      </div>
                    </div>

                    {/* Right side */}
                    <div className={`flex items-start min-h-[26px] ${rightBg}`}>
                      <div className="w-10 sm:w-12 py-1 pr-2 text-right text-[11px] select-none text-[var(--text-muted)] shrink-0 border-r border-white/5">
                        {row.right.lineNumber ?? ''}
                      </div>
                      <div className="w-5 py-1 text-center select-none text-[11px] font-bold shrink-0 text-emerald-400">
                        {row.right.type === 'added' ? '+' : ''}
                      </div>
                      <div className="flex-1 py-1 px-2 whitespace-pre-wrap break-all leading-relaxed">
                        <RenderWordTokens
                          tokens={row.right.wordTokens}
                          fallback={row.right.content}
                          type={row.right.type}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ─── UNIFIED VIEW (Birleşik) ─── */
          <div className="rounded-xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-xl">
            <div className="overflow-x-auto font-mono text-xs sm:text-sm divide-y divide-white/[0.04]">
              {unifiedRows.map((row, idx) => {
                const rowBg =
                  row.type === 'added'
                    ? 'bg-emerald-950/25 border-l-2 border-emerald-500 text-emerald-100'
                    : row.type === 'removed'
                    ? 'bg-rose-950/25 border-l-2 border-rose-500 text-rose-100'
                    : 'text-[var(--text-secondary)]';

                const signChar = row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' ';
                const signColor =
                  row.type === 'added'
                    ? 'text-emerald-400 font-bold'
                    : row.type === 'removed'
                    ? 'text-rose-400 font-bold'
                    : 'text-[var(--text-muted)]';

                return (
                  <div
                    key={idx}
                    className={`flex items-start min-h-[26px] hover:bg-white/[0.02] transition-colors ${rowBg}`}
                  >
                    {/* Old line number */}
                    <div className="w-10 sm:w-12 py-1 pr-2 text-right text-[11px] select-none text-[var(--text-muted)] shrink-0 border-r border-white/5">
                      {row.oldLineNumber ?? ''}
                    </div>

                    {/* New line number */}
                    <div className="w-10 sm:w-12 py-1 pr-2 text-right text-[11px] select-none text-[var(--text-muted)] shrink-0 border-r border-white/5">
                      {row.newLineNumber ?? ''}
                    </div>

                    {/* Sign (+, -, ' ') */}
                    <div className={`w-6 py-1 text-center select-none text-xs shrink-0 ${signColor}`}>
                      {signChar}
                    </div>

                    {/* Content line */}
                    <div className="flex-1 py-1 px-2 whitespace-pre-wrap break-all leading-relaxed">
                      <RenderWordTokens
                        tokens={row.wordTokens}
                        fallback={row.content}
                        type={row.type}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
