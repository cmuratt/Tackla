import { useState, type FC } from 'react';
import { FileStack, Scissors } from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { PdfTab } from './types';
import { PdfMergerTab } from './PdfMergerTab';
import { PdfSplitterTab } from './PdfSplitterTab';

const tool = getToolById('pdf-merger')!;

export default function PdfMergeSplit(): ReturnType<FC> {
  const [activeTab, setActiveTab] = useState<PdfTab>('merge');

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* ─── Top Main Navigation Tabs ─── */}
        <div className="flex items-center justify-center p-1.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] max-w-md mx-auto w-full shadow-lg">
          <button
            onClick={() => setActiveTab('merge')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-all ${
              activeTab === 'merge'
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
            }`}
          >
            <FileStack size={16} />
            <span>PDF Birleştir</span>
          </button>

          <button
            onClick={() => setActiveTab('split')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-all ${
              activeTab === 'split'
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
            }`}
          >
            <Scissors size={16} />
            <span>PDF Böl / Ayıkla</span>
          </button>
        </div>

        {/* ─── Active Tab Content ─── */}
        <div className="animate-fade-in">
          {activeTab === 'merge' ? <PdfMergerTab /> : <PdfSplitterTab />}
        </div>
      </div>
    </ToolLayout>
  );
}
