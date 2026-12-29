export interface SheetCell {
  text: string;
  isNumber: boolean;
  /** Birleştirilmiş hücrelerde kapladığı sütun ve satır */
  colSpan: number;
  rowSpan: number;
}

export interface Sheet {
  name: string;
  isHidden: boolean;
  /** Birleşik hücrenin altında kalan yerler null */
  rows: (SheetCell | null)[][];
  /** Excel'deki göreli sütun genişlikleri, punto */
  widths: number[];
}

export interface PdfOptions {
  orientation: 'auto' | 'portrait' | 'landscape';
  /** Bütün sütunları tek sayfa genişliğine sığdırır */
  fitWidth: boolean;
  headerRow: boolean;
  gridLines: boolean;
}
