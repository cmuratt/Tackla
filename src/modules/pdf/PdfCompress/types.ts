export type CompressLevel = 'light' | 'balanced' | 'strong';

export interface CompressResult {
  blob: Blob;
  /** Küçültülen görsel sayısı */
  images: number;
}
