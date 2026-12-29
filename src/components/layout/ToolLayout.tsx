import { useEffect, type FC, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { FavoriteButton } from '../common/FavoriteButton';
import { rememberTool } from '../../config/shortcuts';
import { ContinueBar } from './ContinueBar';
import { Implement } from './Implement';
import type { Tool } from '../../types/tool';
import { t } from '../../i18n';

interface ToolLayoutProps {
  tool: Tool;
  children: ReactNode;
}

/**
 * ToolLayout: her araç sayfasının standart sarmalayıcısı.
 *
 * AGENT RULE: Every new tool module MUST be wrapped with this component.
 */
export const ToolLayout: FC<ToolLayoutProps> = ({ tool, children }) => {
  useEffect(() => rememberTool(tool.id), [tool.id]);

  return (
  <div className="page flex-1 pb-16">
    <div className="flex h-14 items-end justify-between overflow-hidden pr-8 sm:pr-14">
      <Link
        to="/"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        <ArrowLeft size={15} />
        {t('Tüm araçlar')}
      </Link>
      <Implement category={tool.category} className="unfold -mb-6 h-20 w-auto shrink-0" />
    </div>
    <div className="handle flex items-center justify-between gap-3 rounded-[1.375rem] px-5 py-3.5 sm:px-7">
      <div className="min-w-0">
        <h1 className="display text-xl sm:text-2xl">{t(tool.title)}</h1>
        <p className="mt-0.5 text-sm text-white/90">{t(tool.description)}</p>
      </div>
      <FavoriteButton tool={tool} className="text-white hover:bg-white/15" />
    </div>
    <main className="mt-6" id="tool-content">
      {children}
    </main>
    <ContinueBar toolId={tool.id} />
  </div>
  );
};
