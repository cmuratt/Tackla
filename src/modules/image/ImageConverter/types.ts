export type TargetFormat = 'webp' | 'jpeg' | 'png';

export type MaxDimension = 0 | 1920 | 1280 | 800;

export interface ConverterSettings {
  targetFormat: TargetFormat;
  quality: number; // 10 to 100
  maxDimension: MaxDimension;
}

export interface ImageItem {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  width: number;
  height: number;
  previewUrl: string;
  // Per-item optional override
  customFormat?: TargetFormat;
  // Converted result
  convertedBlob?: Blob;
  convertedSize?: number;
  convertedWidth?: number;
  convertedHeight?: number;
  convertedUrl?: string;
  isConverting?: boolean;
  error?: string;
}
