export type FontId = 'sans' | 'impact' | 'serif' | 'mono';

export interface TextLayer {
  id: number;
  text: string;
  /** Merkezin görsele oranı (0-1) */
  x: number;
  y: number;
  /** Yazı yüksekliği, görselin kısa kenarının yüzdesi */
  size: number;
  color: string;
  font: FontId;
  bold: boolean;
  outline: boolean;
  opacity: number;
  rotation: number;
  /** Bütün görseli kaplayan tekrarlı filigran */
  tile: boolean;
}

export interface LoadedImage {
  name: string;
  type: string;
  element: HTMLImageElement;
}
