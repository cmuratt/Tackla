import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { Construction } from 'lucide-react';

const tool = getToolById('image-resizer')!;

export default function ImageResizer() {
  return (
    <ToolLayout tool={tool}>
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)' }}
        >
          <Construction size={28} style={{ color: '#fbbf24' }} />
        </div>
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Yapım Aşamasında
        </h2>
        <p className="text-sm max-w-sm" style={{ color: 'var(--text-secondary)' }}>
          Görsel yeniden boyutlandırma modülü yakında Canvas API ile hayata geçirilecek.
        </p>
      </div>
    </ToolLayout>
  );
}
