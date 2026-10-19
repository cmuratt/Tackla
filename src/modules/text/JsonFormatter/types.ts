export type IndentOption = '2' | '4' | 'tab' | 'minify';

export type OutputViewMode = 'code' | 'tree';

export interface JsonError {
  message: string;
  line: number | null;
  column: number | null;
}

export interface JsonStats {
  rawBytes: number;
  formattedBytes: number;
  minifiedBytes: number;
  keyCount: number;
  maxDepth: number;
}
