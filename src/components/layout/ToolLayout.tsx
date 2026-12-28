import type { FC, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Implement } from './Implement';
import type { Tool } from '../../types/tool';

interface ToolLayoutProps {
  tool: Tool;
  children: ReactNode;
}

/**
 * ToolLayout: her araç sayfasının standart sarmalayıcısı.
 *
 * AGENT RULE: Every new tool module MUST be wrapped with this component.
 */
export const ToolLayout: FC<ToolLayoutProps> = ({ tool, children }) => (
  <div className="page flex-1 pb-16">
    <div className="flex h-28 items-end justify-between overflow-hidden pr-8 sm:pr-14">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        <ArrowLeft size={15} />
        Tüm araçlar
      </Link>
      <Implement category={tool.category} className="unfold -mb-12 h-39 w-auto shrink-0" />
    </div>
    <div className="handle rounded-[1.75rem] px-6 py-6 sm:px-9 sm:py-7">
      <h1 className="display text-2xl sm:text-3xl">{tool.title}</h1>
      <p className="mt-1.5 max-w-xl text-white/90">{tool.description}</p>
    </div>
    <main className="mt-6" id="tool-content">
      {children}
    </main>
  </div>
);
