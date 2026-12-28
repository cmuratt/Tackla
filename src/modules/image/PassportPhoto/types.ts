export interface PhotoSize {
  id: string;
  /** Milimetre */
  width: number;
  height: number;
}

export type SheetId = '10x15' | 'a4';

/** zoom 1: fotoğraf çerçeveyi tam kaplar; pan 0-1, 0.5 ortalar */
export interface Framing {
  zoom: number;
  panX: number;
  panY: number;
}
