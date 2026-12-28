export interface Photo {
  id: number;
  name: string;
  element: HTMLImageElement;
  /** Küçük resim listesinde gösterilir, silinince serbest bırakılır */
  url: string;
  /** Hücre içindeki kaydırma, 0-1; 0.5 ortalar */
  panX: number;
  panY: number;
}

/** Oransal hücre (0-1) */
export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollageSettings {
  /** Satır veya sütun başına fotoğraf sayıları */
  layout: string;
  ratio: '1:1' | '4:5' | '9:16' | '4:3' | '16:9';
  gap: number;
  radius: number;
  background: string;
}
