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

export interface EditorSettings {
  rotation: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  targetWidth: number;
  targetHeight: number;
  aspectLocked: boolean;
  aspectRatio: AspectRatioOption;
  outputFormat: OutputFormat;
  quality: number; // 10 to 100
}

export interface CropState {
  pixelCrop?: PixelCrop;
}
