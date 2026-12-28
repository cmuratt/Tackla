import { ExternalLink, GraduationCap } from 'lucide-react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';

const tool = getToolById('gpa-calculator')!;

/** Hesaplama ayrı bir projede; bu sayfa yalnızca oraya yönlendirir. */
const GPA_APP_URL = 'https://cmuratt.github.io/GPA-Calculator-Web/';

export default function GpaCalculator() {
  return (
    <ToolLayout tool={tool}>
      <div className="surface flex flex-col items-center px-6 py-14 text-center">
        <GraduationCap size={40} strokeWidth={1.5} className="text-brand" />
        <p className="mt-4 max-w-md text-muted">
          {t('Derslerinizi dönem dönem kaydedin, GPA ve CGPA değerinizi görün, not senaryolarını deneyin.')}
        </p>
        <a
          href={GPA_APP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-accent mt-6 px-6 py-3"
        >
          {t('Not hesaplayıcıyı aç')}
          <ExternalLink size={18} />
        </a>
        <p className="mt-3 text-sm text-faint">{t('Yeni sekmede açılır.')}</p>
      </div>
    </ToolLayout>
  );
}
