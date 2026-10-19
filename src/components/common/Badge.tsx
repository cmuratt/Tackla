import type { FC, ReactNode } from 'react';
import { CATEGORY_META } from '../../types/tool';
import type { ToolCategory } from '../../types/tool';

interface BadgeProps {
  category: ToolCategory;
  children?: ReactNode;
}

export const CategoryBadge: FC<BadgeProps> = ({ category, children }) => {
  const meta = CATEGORY_META[category];

  return (
    <span
      className={`badge ${meta.color} ${meta.textColor} border ${meta.borderColor}`}
    >
      {children ?? meta.label}
    </span>
  );
};

interface SimpleBadgeProps {
  label: string;
  color?: 'violet' | 'emerald' | 'rose' | 'amber' | 'sky' | 'slate';
}

const colorMap: Record<string, string> = {
  violet: 'bg-violet-900/60 text-violet-300 border border-violet-700/50',
  emerald: 'bg-emerald-900/60 text-emerald-300 border border-emerald-700/50',
  rose: 'bg-rose-900/60 text-rose-300 border border-rose-700/50',
  amber: 'bg-amber-900/60 text-amber-300 border border-amber-700/50',
  sky: 'bg-sky-900/60 text-sky-300 border border-sky-700/50',
  slate: 'bg-slate-700 text-slate-200 border border-slate-600',
};

export const Badge: FC<SimpleBadgeProps> = ({ label, color = 'slate' }) => (
  <span className={`badge ${colorMap[color]}`}>{label}</span>
);
