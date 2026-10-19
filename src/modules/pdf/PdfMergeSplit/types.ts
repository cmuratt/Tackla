export type PdfTab = 'merge' | 'split';

export interface PdfFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  pageCount: number;
  buffer: ArrayBuffer;
}

export type SplitMode = 'range' | 'all';

export interface SinglePdfFile {
  name: string;
  size: number;
  pageCount: number;
  buffer: ArrayBuffer;
}
