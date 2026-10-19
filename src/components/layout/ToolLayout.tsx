import type { ReactNode, FC } from 'react';

import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import { CategoryBadge } from '../common/Badge';
import { Badge } from '../common/Badge';
import type { Tool } from '../../types/tool';

interface ToolLayoutProps {
  tool: Tool;
  children: ReactNode;
}

/**
 * ToolLayout — Standard wrapper for every tool page.
 *
 * ⚠️  AGENT RULE: Every new tool module MUST be wrapped with this component.
 * It provides consistent header, breadcrumb navigation, and the
 * "Completely in Your Browser" trust badge.
 *
 * Usage:
 * ```tsx
 * import { ToolLayout } from '../../components/layout/ToolLayout';
 *
 * export default function MyTool() {
 *   const tool = getToolById('my-tool')!;
 *   return (
 *     <ToolLayout tool={tool}>
 *       {/* your tool UI *\/}
 *     </ToolLayout>
 *   );
 * }
 * ```
 */
export const ToolLayout: FC<ToolLayoutProps> = ({ tool, children }) => {
  return (
    <div className="flex-1 w-full animate-fade-in">
      {/* Tool Header */}
      <div
        className="w-full py-6"
        style={{
          background:
            'linear-gradient(180deg, rgba(139,92,246,0.08) 0%, transparent 100%)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm mb-4 transition-colors hover:text-violet-400"
            style={{ color: 'var(--text-muted)' }}
          >
            <ArrowLeft size={14} />
            Tüm Araçlar
          </Link>

          {/* Title row */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <CategoryBadge category={tool.category} />
                {tool.isNew && <Badge label="Yeni" color="violet" />}
                {tool.isBeta && <Badge label="Beta" color="amber" />}
              </div>
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {tool.title}
              </h1>
              <p
                className="text-sm sm:text-base max-w-3xl leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {tool.description}
              </p>
            </div>

            {/* Trust badge */}
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl self-start sm:self-center shrink-0"
              style={{
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.2)',
              }}
            >
              <Shield size={14} style={{ color: '#10b981' }} />
              <span className="text-xs font-medium whitespace-nowrap" style={{ color: '#10b981' }}>
                Tamamen Tarayıcınızda Çalışır
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tool Content */}
      <main
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
        id="tool-content"
      >
        {children}
      </main>
    </div>
  );
};
