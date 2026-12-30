/** Sayfanın göründüğü yöne göre her kenardan kesilecek oran (0-1) */
export interface Margins {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface OpenPdf {
  name: string;
  data: ArrayBuffer;
  /** Sayfaların görünen boyutu, PDF noktası (1/72 inç) */
  sizes: { width: number; height: number }[];
}
