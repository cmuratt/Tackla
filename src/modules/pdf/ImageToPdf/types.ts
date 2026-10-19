export type PageSize = 'a4' | 'letter' | 'fit';

export type PageOrientation = 'portrait' | 'landscape' | 'auto';

export type PageMargin = 'none' | 'small' | 'normal';

export type ImageFit = 'contain' | 'fill';

export interface ImageFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
}

export interface PdfSettings {
  pageSize: PageSize;
  orientation: PageOrientation;
  margin: PageMargin;
  imageFit: ImageFit;
  fileName: string;
}
