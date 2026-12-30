import type { PixelCrop } from 'react-image-crop';

export type AspectRatioOption = 'free' | '1:1' | '16:9' | '4:3' | '9:16';

export type OutputFormat = 'original' | 'png' | 'jpeg' | 'webp';

export interface OriginalImageInfo {
  name: string;
  size: number;
  width: number;
  height: number;
  aspectRatio: number;
  url: string;
  type: string;
}

/** -100 ile 100 arası; 0 değişiklik yok */
export interface Adjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
}

export interface EditorSettings extends Adjustments {
  rotation: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  targetWidth: number;
  targetHeight: number;
  /** Ölçü yüzde düğmesiyle seçildiyse o yüzde; elle yazılınca null */
  scalePercent: number | null;
  aspectLocked: boolean;
  aspectRatio: AspectRatioOption;
  outputFormat: OutputFormat;
  quality: number; // 10 to 100
}

export interface CropState {
  pixelCrop?: PixelCrop;
}
