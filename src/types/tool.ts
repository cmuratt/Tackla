/**
 * Tool type definitions for the Swiss Army Knife app.
 * All agents MUST use these types when registering new tools.
 */

import type { MessageKey } from '../i18n';

/** Supported tool categories */
export type ToolCategory = 'text' | 'daily' | 'pdf' | 'image' | 'media';

/** Category metadata for display purposes */
export interface CategoryMeta {
  id: ToolCategory | 'all';
  label: MessageKey;
}

/** A single registered tool */
export interface Tool {
  /** Unique kebab-case identifier, e.g. "word-counter" */
  id: string;
  /** Human-readable display name */
  title: MessageKey;
  /** One-sentence description shown on the dashboard card */
  description: MessageKey;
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
  },
  text: {
    id: 'text',
    label: 'Metin',
  },
  daily: {
    id: 'daily',
    label: 'Günlük',
  },
  pdf: {
    id: 'pdf',
    label: 'PDF',
  },
  image: {
    id: 'image',
    label: 'Görsel',
  },
  media: {
    id: 'media',
    label: 'Medya',
  },
};
