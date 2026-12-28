import { useState, type FC } from 'react';
import { FileStack, Scissors } from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { PdfTab } from './types';
import { PdfMergerTab } from './PdfMergerTab';
import { PdfSplitterTab } from './PdfSplitterTab';
import { t } from '../../../i18n';

const tool = getToolById('pdf-merger')!;

export default function PdfMergeSplit(): ReturnType<FC> {
  const [activeTab, setActiveTab] = useState<PdfTab>('merge');

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* ─── Top Main Navigation Tabs ─── */}
        <div className="surface flex items-center justify-center p-1.5 max-w-md w-full">
          <button
            onClick={() => setActiveTab('merge')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              activeTab === 'merge'
                ? 'bg-ink text-paper'
                : 'text-muted hover:text-ink hover:bg-sunken'
            }`}
          >
            <FileStack size={16} />
            <span>{t('PDF Birleştir')}</span>
          </button>

          <button
            onClick={() => setActiveTab('split')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              activeTab === 'split'
                ? 'bg-ink text-paper'
                : 'text-muted hover:text-ink hover:bg-sunken'
            }`}
          >
            <Scissors size={16} />
            <span>{t('PDF Böl / Ayıkla')}</span>
          </button>
        </div>

        {/* ─── Active Tab Content ─── */}
        <div className="">
          {activeTab === 'merge' ? <PdfMergerTab /> : <PdfSplitterTab />}
        </div>
      </div>
    </ToolLayout>
  );
}
