import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';

const tool = getToolById('media-info')!;

export default function MediaInfo() {
  return (
    <ToolLayout tool={tool}>
      <div className="surface p-6">
        <h2 className="font-semibold">Yapım aşamasında</h2>
        <p className="mt-1 text-muted">Medya bilgi görüntüleyici modülü yakında WebAssembly destekli olarak gelecek.</p>
      </div>
    </ToolLayout>
  );
}
