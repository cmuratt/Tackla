/** Görünen sayfaya göre oransal konum (0-1), sol üstten */
export interface Placement {
  x: number;
  y: number;
  /** Sayfa genişliğine oranı */
  width: number;
}

/** PNG veri adresi olarak tutulan mühür görseli */
export interface Stamp {
  url: string;
  /** Genişlik / yükseklik */
  ratio: number;
}

export type NumberPosition = 'left' | 'center' | 'right';

export interface NumberSettings {
  enabled: boolean;
  position: NumberPosition;
  start: number;
  size: number;
  /** "3 / 12" biçimi */
  withTotal: boolean;
}

export interface WatermarkSettings {
  text: string;
  opacity: number;
  diagonal: boolean;
}

export interface PageSize {
  width: number;
  height: number;
}
