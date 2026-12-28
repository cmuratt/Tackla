export interface SourcePdf {
  id: number;
  name: string;
  data: ArrayBuffer;
}

export interface PageItem {
  id: string;
  sourceId: number;
  /** Kaynak dosyadaki sıra, 0'dan başlar */
  index: number;
  /** Kullanıcının eklediği dönüş: 0, 90, 180, 270 */
  rotation: number;
  /** İlk açılışta boş; küçük resim hazır olunca dolar */
  thumbnail?: string;
}
