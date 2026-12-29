export type OcrLanguage = 'tur' | 'eng' | 'tur+eng';

export type OcrStage =
  | { kind: 'loading' }
  | { kind: 'reading'; page: number; total: number; percent: number };

export interface OcrResult {
  blob: Blob;
  /** Bütün sayfaların yazısı, sayfa sırasıyla */
  text: string;
  /** Yazı eklenen sayfa sayısı */
  read: number;
  /** Zaten seçilebilir yazısı olduğu için atlanan sayfa sayısı */
  skipped: number;
}
