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
} from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { useRemembered } from '../../../config/remembered';
import { getToolById } from '../../../config/tools';
import type { ViewMode, WordToken } from './types';
import { computeDiff, generatePatchReport, sampleOriginal, sampleModified } from './utils';
import { t } from '../../../i18n';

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
            ? 'bg-bad/25 text-ink font-semibold px-0.5 rounded'
            : 'bg-good/25 text-ink font-semibold px-0.5 rounded';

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
  const [originalText, setOriginalText] = useState<string>('');
  const [modifiedText, setModifiedText] = useState<string>('');
  const [viewMode, setViewMode] = useRemembered<ViewMode>('diff-view', 'split');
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
    setOriginalText(sampleOriginal());
    setModifiedText(sampleModified());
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
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="flex items-center gap-2">
            <button
              onClick={handleLoadSample}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title={t('Örnek karşılaştırma metinlerini yükler')}
            >
              <RotateCcw size={14} />
              <span>{t('Örnek Veri Yükle')}</span>
            </button>

            <button
              onClick={handleSwap}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5"
              title={t('Orijinal ve değiştirilmiş metinleri birbiriyle değiştirir')}
            >
              <ArrowLeftRight size={14} />
              <span>{t('Metinleri Değiştir')}</span>
            </button>
          </div>

          {(originalText.length > 0 || modifiedText.length > 0) && (
            <button
              onClick={handleClearAll}
              className="btn-ghost text-xs sm:text-sm px-3 py-1.5 text-muted ml-auto hover:text-bad"
              title={t('Her iki metin alanını temizler')}
            >
              <Trash2 size={14} />
              <span>{t('Tümünü Temizle')}</span>
            </button>
          )}
        </div>

        {/* ─── Two Input Panels ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Original Text */}
          <div className="surface flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-sunken border-b border-line">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-bad" />
                <span className="text-xs sm:text-sm font-semibold text-ink">
                  {t('Orijinal Metin')}
                </span>
                <span className="text-xs text-faint">
                  {t('({0} satır)', originalText.split('\n').length)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handlePaste('original')}
                  className="btn-ghost text-xs px-2 py-1"
                  title={t('Panodan yapıştır')}
                >
                  <ClipboardPaste size={12} />
                  <span className="hidden sm:inline">{t('Yapıştır')}</span>
                </button>
                {originalText.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOriginalText('')}
                    className="btn-ghost text-xs px-2 py-1 text-muted hover:text-bad"
                    title={t('Temizle')}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
            <textarea
              value={originalText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setOriginalText(e.target.value)}
              placeholder={t('Karşılaştırmak istediğiniz orijinal metni buraya yapıştırın...')}
              spellCheck={false}
              rows={8}
              className="w-full p-3 font-mono text-xs sm:text-sm leading-6 bg-transparent text-ink placeholder-faint outline-none resize-y min-h-[160px] max-h-[400px]"
            />
          </div>

          {/* Right: Modified Text */}
          <div className="surface flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-sunken border-b border-line">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-good" />
                <span className="text-xs sm:text-sm font-semibold text-ink">
                  {t('Değiştirilmiş Metin')}
                </span>
                <span className="text-xs text-faint">
                  {t('({0} satır)', modifiedText.split('\n').length)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handlePaste('modified')}
                  className="btn-ghost text-xs px-2 py-1"
                  title={t('Panodan yapıştır')}
                >
                  <ClipboardPaste size={12} />
                  <span className="hidden sm:inline">{t('Yapıştır')}</span>
                </button>
                {modifiedText.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setModifiedText('')}
                    className="btn-ghost text-xs px-2 py-1 text-muted hover:text-bad"
                    title={t('Temizle')}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
            <textarea
              value={modifiedText}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setModifiedText(e.target.value)}
              placeholder={t('Yeni veya değiştirilmiş metni buraya yapıştırın...')}
              spellCheck={false}
              rows={8}
              className="w-full p-3 font-mono text-xs sm:text-sm leading-6 bg-transparent text-ink placeholder-faint outline-none resize-y min-h-[160px] max-h-[400px]"
            />
          </div>
        </div>

        {/* ─── Diff Header: Stats & View Mode Toggle ─── */}
        <div className="surface flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
          {/* Stats Badges */}
          <div className="flex items-center flex-wrap gap-2">
            <span className="text-xs font-semibold text-faint mr-1">
              {t('Fark Özeti:')}
            </span>
            <span
              className="badge bg-good-soft text-good"
            >
              {t('+{0} Eklenen', stats.added)}
            </span>
            <span
              className="badge bg-bad-soft text-bad"
            >
              {t('-{0} Silinen', stats.removed)}
            </span>
            <span
              className="badge bg-sunken text-muted"
            >
              {t('{0} Değişmeyen', stats.unchanged)}
            </span>
          </div>

          {/* View Mode Switcher & Copy Report */}
          <div className="flex items-center gap-2 self-end sm:self-center">
            {/* View Mode Segmented Control */}
            <div className="flex items-center p-1 rounded-md bg-sunken border border-line">
              <button
                onClick={() => setViewMode('split')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors ${
                  viewMode === 'split'
                    ? 'bg-ink text-paper'
                    : 'text-muted hover:text-ink'
                }`}
                title={t('Yan yana karşılaştırma görünümü')}
              >
                <Columns2 size={14} />
                <span className="hidden sm:inline">{t('Yan Yana')}</span>
              </button>
              <button
                onClick={() => setViewMode('unified')}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded transition-colors ${
                  viewMode === 'unified'
                    ? 'bg-ink text-paper'
                    : 'text-muted hover:text-ink'
                }`}
                title={t('Birleşik tek akış görünümü')}
              >
                <Rows size={14} />
                <span>{t('Birleşik')}</span>
              </button>
            </div>

            {/* Copy Report Button */}
            <button
              onClick={handleCopyReport}
              disabled={isEmpty}
              className="btn-ghost text-xs px-3 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              title={t('Standart diff yama raporunu panoya kopyalar')}
            >
              {copiedReport ? (
                <>
                  <Check size={14} className="text-good" />
                  <span className="text-good font-medium">{t('Rapor Kopyalandı!')}</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span className="hidden sm:inline">{t('Fark Raporunu Kopyala')}</span>
                  <span className="sm:hidden">{t('Kopyala')}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ─── Diff Presentation Area ─── */}
        {isEmpty ? (
          <div className="surface flex flex-col items-center justify-center py-16 gap-3 text-center">
            <div className="text-muted">
              <GitCompare size={24} />
            </div>
            <p className="text-sm font-medium text-ink">
              {t('Karşılaştırılacak metin bulunamadı')}
            </p>
            <p className="text-xs text-faint max-w-sm">
              {t('Yukarıdaki alanlara metin girebilir veya tek tıkla örnek verileri yükleyebilirsiniz.')}
            </p>
            <button onClick={handleLoadSample} className="btn-accent text-xs px-4 py-2 mt-2">
              {t('Örnek Metinleri Yükle')}
            </button>
          </div>
        ) : areIdentical ? (
          <div className="flex items-center gap-3 p-4 rounded-lg bg-good-soft border border-good/40 text-good">
            <CheckCircle2 size={20} className="shrink-0 text-good" />
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-sm">{t('Metinler Birebir Aynı!')}</span>
              <span className="text-xs text-good">
                {t('Orijinal ve değiştirilmiş metin arasında hiçbir fark bulunamadı (0 fark).')}
              </span>
            </div>
          </div>
        ) : viewMode === 'split' ? (
          /* ─── SPLIT VIEW (Yan Yana) ─── */
          <div className="surface overflow-hidden">
            {/* Split Header */}
            <div className="grid grid-cols-2 bg-sunken border-b border-line font-medium text-xs">
              <div className="px-4 py-2 text-bad border-r border-line flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-bad" />
                {t('Orijinal Metin')}
              </div>
              <div className="px-4 py-2 text-good flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-good" />
                {t('Değiştirilmiş Metin')}
              </div>
            </div>

            {/* Split Content Rows */}
            <div className="overflow-x-auto divide-y divide-line font-mono text-xs sm:text-sm">
              {splitRows.map((row, idx) => {
                const leftBg =
                  row.left.type === 'removed'
                    ? 'bg-bad-soft border-l-2 border-bad text-ink'
                    : row.left.type === 'empty'
                    ? 'bg-sunken opacity-40'
                    : 'text-muted';

                const rightBg =
                  row.right.type === 'added'
                    ? 'bg-good-soft border-l-2 border-good text-ink'
                    : row.right.type === 'empty'
                    ? 'bg-sunken opacity-40'
                    : 'text-muted';

                return (
                  <div key={idx} className="grid grid-cols-2 hover:bg-sunken transition-colors">
                    {/* Left side */}
                    <div className={`flex items-start border-r border-line min-h-[26px] ${leftBg}`}>
                      <div className="w-10 sm:w-12 py-1 pr-2 text-right text-xs select-none text-faint shrink-0 border-r border-line">
                        {row.left.lineNumber ?? ''}
                      </div>
                      <div className="w-5 py-1 text-center select-none text-xs font-semibold shrink-0 text-bad">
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
                      <div className="w-10 sm:w-12 py-1 pr-2 text-right text-xs select-none text-faint shrink-0 border-r border-line">
                        {row.right.lineNumber ?? ''}
                      </div>
                      <div className="w-5 py-1 text-center select-none text-xs font-semibold shrink-0 text-good">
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
          <div className="surface overflow-hidden">
            <div className="overflow-x-auto font-mono text-xs sm:text-sm divide-y divide-line">
              {unifiedRows.map((row, idx) => {
                const rowBg =
                  row.type === 'added'
                    ? 'bg-good-soft border-l-2 border-good text-ink'
                    : row.type === 'removed'
                    ? 'bg-bad-soft border-l-2 border-bad text-ink'
                    : 'text-muted';

                const signChar = row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' ';
                const signColor =
                  row.type === 'added'
                    ? 'text-good font-semibold'
                    : row.type === 'removed'
                    ? 'text-bad font-semibold'
                    : 'text-faint';

                return (
                  <div
                    key={idx}
                    className={`flex items-start min-h-[26px] hover:bg-sunken transition-colors ${rowBg}`}
                  >
                    {/* Old line number */}
                    <div className="w-10 sm:w-12 py-1 pr-2 text-right text-xs select-none text-faint shrink-0 border-r border-line">
                      {row.oldLineNumber ?? ''}
                    </div>

                    {/* New line number */}
                    <div className="w-10 sm:w-12 py-1 pr-2 text-right text-xs select-none text-faint shrink-0 border-r border-line">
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
