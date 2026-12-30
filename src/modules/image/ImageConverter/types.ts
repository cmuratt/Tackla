export type TargetFormat = 'webp' | 'jpeg' | 'png';

export type MaxDimension = 0 | 1920 | 1280 | 800;

export interface ConverterSettings {
  targetFormat: TargetFormat;
  quality: number; // 10 to 100
  maxDimension: MaxDimension;
  /** Dosya bu boyutun altına indirilir; 0 kapalı */
  targetKB: number;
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
  /** Sonucun hangi biçim ve ayarla üretildiği (`recipeOf`) */
  convertedRecipe?: string;
  convertedBlob?: Blob;
  convertedSize?: number;
  convertedWidth?: number;
  convertedHeight?: number;
  convertedUrl?: string;
  isConverting?: boolean;
  error?: string;
}
