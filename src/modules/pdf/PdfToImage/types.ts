export type ImageFormat = 'png' | 'jpeg';

export type ImageScale = 1 | 1.5 | 2;

export interface ExportSettings {
  format: ImageFormat;
  scale: ImageScale;
  quality: number; // 50 to 100, used for JPEG
}

export interface PdfPageInfo {
  pageNumber: number;
  width: number;
  height: number;
  thumbnailUrl: string;
  isSelected: boolean;
  isLoadingThumbnail: boolean;
}

export interface LoadedPdfInfo {
  name: string;
  size: number;
  pageCount: number;
  buffer: ArrayBuffer;
}
