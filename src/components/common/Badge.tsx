import type { FC, ReactNode } from 'react';
import { CATEGORY_META } from '../../types/tool';
import type { ToolCategory } from '../../types/tool';

interface CategoryBadgeProps {
  category: ToolCategory;
  children?: ReactNode;
}

export const CategoryBadge: FC<CategoryBadgeProps> = ({ category, children }) => (
  <Badge>{children ?? CATEGORY_META[category].label}</Badge>
);

interface BadgeProps {
  children: ReactNode;
  tone?: 'neutral' | 'good' | 'bad' | 'warn';
}

const toneClasses = {
  neutral: 'bg-sunken text-muted',
  good: 'bg-good-soft text-good',
  bad: 'bg-bad-soft text-bad',
  warn: 'bg-warn-soft text-warn',
};

export const Badge: FC<BadgeProps> = ({ children, tone = 'neutral' }) => (
  <span className={`badge ${toneClasses[tone]}`}>{children}</span>
);
