import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { Construction } from 'lucide-react';

const tool = getToolById('pdf-merger')!;

export default function PdfMerger() {
  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.25)' }}
        >
          <Construction size={28} style={{ color: '#fb7185' }} />
        </div>
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Yapım Aşamasında
        </h2>
        <p className="text-sm max-w-sm" style={{ color: 'var(--text-secondary)' }}>
          Bu araç yakında sizinle buluşacak. PDF birleştirme modülü geliştirme sürecindedir.
        </p>
      </div>
    </ToolLayout>
  );
}
