/**
 * Tool type definitions for the Swiss Army Knife app.
 * All agents MUST use these types when registering new tools.
 */

/** Supported tool categories */
export type ToolCategory = 'text' | 'daily' | 'pdf' | 'image' | 'media';

/** Category metadata for display purposes */
export interface CategoryMeta {
  id: ToolCategory | 'all';
  label: string;
  color: string;        // Tailwind bg class
  textColor: string;    // Tailwind text class
  borderColor: string;  // Tailwind border class
}

/** A single registered tool */
export interface Tool {
  /** Unique kebab-case identifier, e.g. "word-counter" */
  id: string;
  /** Human-readable display name */
  title: string;
  /** One-sentence description shown on the dashboard card */
  description: string;
  /** Which category this tool belongs to */
  category: ToolCategory;
  /** Router path, e.g. "/tools/word-counter" */
  path: string;
  /** Lucide icon name (PascalCase), e.g. "FileText" */
  icon: string;
  /** Optional tags for search indexing beyond title/description */
  tags?: string[];
  /** Whether this tool is new (shows a "New" badge) */
  isNew?: boolean;
  /** Whether this tool is in beta */
  isBeta?: boolean;
}

/** Props passed to every tool page */
export interface ToolPageProps {
  tool: Tool;
}

/** Category display configuration map */
export const CATEGORY_META: Record<ToolCategory | 'all', CategoryMeta> = {
  all: {
    id: 'all',
    label: 'Tümü',
    color: 'bg-slate-700',
    textColor: 'text-slate-200',
    borderColor: 'border-slate-600',
  },
  text: {
    id: 'text',
    label: 'Metin',
    color: 'bg-violet-900/60',
    textColor: 'text-violet-300',
    borderColor: 'border-violet-700/50',
  },
  daily: {
    id: 'daily',
    label: 'Günlük',
    color: 'bg-emerald-900/60',
    textColor: 'text-emerald-300',
    borderColor: 'border-emerald-700/50',
  },
  pdf: {
    id: 'pdf',
    label: 'PDF',
    color: 'bg-rose-900/60',
    textColor: 'text-rose-300',
    borderColor: 'border-rose-700/50',
  },
  image: {
    id: 'image',
    label: 'Görsel',
    color: 'bg-amber-900/60',
    textColor: 'text-amber-300',
    borderColor: 'border-amber-700/50',
  },
  media: {
    id: 'media',
    label: 'Medya',
    color: 'bg-sky-900/60',
    textColor: 'text-sky-300',
    borderColor: 'border-sky-700/50',
  },
};
