import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { Construction } from 'lucide-react';

const tool = getToolById('media-info')!;

export default function MediaInfo() {
  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'rgba(14,165,233,0.1)', border: '1px solid rgba(14,165,233,0.25)' }}
        >
          <Construction size={28} style={{ color: '#38bdf8' }} />
        </div>
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Yapım Aşamasında
        </h2>
        <p className="text-sm max-w-sm" style={{ color: 'var(--text-secondary)' }}>
          Medya bilgi görüntüleyici modülü yakında WebAssembly destekli olarak gelecek.
        </p>
      </div>
    </ToolLayout>
  );
}
