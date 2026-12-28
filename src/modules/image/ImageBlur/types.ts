export type HideMode = 'blur' | 'pixelate' | 'solid';
export type HideShape = 'rect' | 'ellipse';

/** Koordinatlar görsele oranlıdır (0-1). */
export interface Region {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  shape: HideShape;
  mode: HideMode;
  strength: number;
}

export interface LoadedImage {
  name: string;
  type: string;
  element: HTMLImageElement;
}
