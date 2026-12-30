export type TableCell = string | number | boolean | null;

export type TableRow = Record<string, TableCell>;

export interface TableDataset {
  columns: string[];
  rows: TableRow[];
  fileName?: string;
  /** Excel dosyasındaki sayfalar ve açık olan */
  sheets?: string[];
  sheet?: string;
  sourceType: 'csv' | 'excel' | 'json' | 'paste' | 'sample';
}

export interface SortConfig {
  column: string;
  direction: 'asc' | 'desc';
}

export type InputMode = 'upload' | 'paste';
