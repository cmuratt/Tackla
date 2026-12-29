import { Presentation } from 'lucide-react';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { OfficeToPdf } from '../../../office/OfficeToPdf';

const tool = getToolById('powerpoint-to-pdf')!;

export default function PowerPointToPdf() {
  return (
    <OfficeToPdf
      tool={tool}
      icon={Presentation}
      accept=".pptx,.ppt,.pptm,.ppsx,.pps,.odp"
      dropTitle={t('PowerPoint dosyasını buraya sürükleyin')}
      hint={t('PPTX, PPT, PPSX ve ODP desteklenir.')}
      fallback={async (file, onProgress) => (await import('./utils')).convertPptx(file, onProgress)}
      fallbackExtension=".pptx"
    />
  );
}
