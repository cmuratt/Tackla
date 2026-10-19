import { useState, type FC } from 'react';
import { QrCode, ScanLine } from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { QrTab } from './types';
import { QrGenerator } from './QrGenerator';
import { QrScanner } from './QrScanner';

const tool = getToolById('qr-tool')!;

export default function QrTool(): ReturnType<FC> {
  const [activeTab, setActiveTab] = useState<QrTab>('generate');

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* ─── Top Main Navigation Tabs ─── */}
        <div className="flex items-center justify-center p-1.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] max-w-md mx-auto w-full shadow-lg">
          <button
            onClick={() => setActiveTab('generate')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-all ${
              activeTab === 'generate'
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
            }`}
          >
            <QrCode size={16} />
            <span>QR Kod Oluştur</span>
          </button>

          <button
            onClick={() => setActiveTab('scan')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-xl transition-all ${
              activeTab === 'scan'
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/5'
            }`}
          >
            <ScanLine size={16} />
            <span>QR Kod Tara / Oku</span>
          </button>
        </div>

        {/* ─── Active Tab Content ─── */}
        <div className="animate-fade-in">
          {activeTab === 'generate' ? <QrGenerator /> : <QrScanner />}
        </div>
      </div>
    </ToolLayout>
  );
}
