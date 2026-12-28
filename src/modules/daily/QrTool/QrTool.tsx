import { useState, type FC } from 'react';
import { QrCode, ScanLine } from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import type { QrTab } from './types';
import { QrGenerator } from './QrGenerator';
import { QrScanner } from './QrScanner';
import { t } from '../../../i18n';

const tool = getToolById('qr-tool')!;

export default function QrTool(): ReturnType<FC> {
  const [activeTab, setActiveTab] = useState<QrTab>('generate');

  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col gap-6">
        {/* ─── Top Main Navigation Tabs ─── */}
        <div className="surface flex items-center justify-center p-1.5 max-w-md w-full">
          <button
            onClick={() => setActiveTab('generate')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              activeTab === 'generate'
                ? 'bg-ink text-paper'
                : 'text-muted hover:text-ink hover:bg-sunken'
            }`}
          >
            <QrCode size={16} />
            <span>{t('QR Kod Oluştur')}</span>
          </button>

          <button
            onClick={() => setActiveTab('scan')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
              activeTab === 'scan'
                ? 'bg-ink text-paper'
                : 'text-muted hover:text-ink hover:bg-sunken'
            }`}
          >
            <ScanLine size={16} />
            <span>{t('QR Kod Tara / Oku')}</span>
          </button>
        </div>

        {/* ─── Active Tab Content ─── */}
        <div className="">
          {activeTab === 'generate' ? <QrGenerator /> : <QrScanner />}
        </div>
      </div>
    </ToolLayout>
  );
}
