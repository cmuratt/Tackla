export type ViewMode = 'split' | 'unified';

export interface WordToken {
  text: string;
  highlight: boolean;
}

export interface UnifiedDiffRow {
  type: 'unchanged' | 'added' | 'removed';
  oldLineNumber: number | null;
  newLineNumber: number | null;
  content: string;
  wordTokens?: WordToken[];
}

export interface SplitDiffSide {
  lineNumber: number | null;
  type: 'unchanged' | 'added' | 'removed' | 'empty';
  content: string;
  wordTokens?: WordToken[];
}

export interface SplitDiffRow {
  left: SplitDiffSide;
  right: SplitDiffSide;
}

export interface DiffStats {
  added: number;
  removed: number;
  unchanged: number;
  total: number;
}
