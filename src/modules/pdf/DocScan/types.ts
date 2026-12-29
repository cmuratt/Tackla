export interface Point {
  x: number;
  y: number;
}

/** Sol üst, sağ üst, sağ alt, sol alt; görselin oranı olarak (0-1) */
export type Corners = [Point, Point, Point, Point];

export type ScanFilter = 'clean' | 'bw' | 'gray' | 'original';

export interface ScanPage {
  id: number;
  /** Boyutu sınırlanmış özgün fotoğraf */
  source: HTMLCanvasElement;
  url: string;
  corners: Corners;
  filter: ScanFilter;
  /** Çeyrek tur sayısı */
  turns: number;
  isDetected: boolean;
}

export type PaperSize = 'a4' | 'photo';
