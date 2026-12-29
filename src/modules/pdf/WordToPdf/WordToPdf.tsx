import { FileText } from 'lucide-react';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { OfficeToPdf } from '../../../office/OfficeToPdf';

const tool = getToolById('word-to-pdf')!;

export default function WordToPdf() {
  return (
    <OfficeToPdf
      tool={tool}
      icon={FileText}
      accept=".docx,.doc,.docm,.dotx,.odt,.rtf"
      dropTitle={t('Word dosyasını buraya sürükleyin')}
      hint={t('DOCX, DOC, ODT ve RTF desteklenir.')}
      fallback={async (file, onProgress) => (await import('./utils')).convertDocx(file, onProgress)}
      fallbackExtension=".docx"
    />
  );
}
