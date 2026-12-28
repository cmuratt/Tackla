import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';

const tool = getToolById('pdf-merger')!;

export default function PdfMerger() {
  return (
    <ToolLayout tool={tool}>
      <div className="surface p-6">
        <h2 className="font-semibold">Yapım aşamasında</h2>
        <p className="mt-1 text-muted">Bu araç yakında sizinle buluşacak. PDF birleştirme modülü geliştirme sürecindedir.</p>
      </div>
    </ToolLayout>
  );
}
