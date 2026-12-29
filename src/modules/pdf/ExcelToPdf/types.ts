export interface SheetCell {
  text: string;
  isNumber: boolean;
  /** Birleştirilmiş hücrelerde kapladığı sütun ve satır */
  colSpan: number;
  rowSpan: number;
}

export interface Sheet {
  name: string;
  /** Birleşik hücrenin altında kalan yerler null */
  rows: (SheetCell | null)[][];
  /** Excel'deki göreli sütun genişlikleri, punto */
  widths: number[];
}

export interface PdfOptions {
  orientation: 'auto' | 'portrait' | 'landscape';
  headerRow: boolean;
  gridLines: boolean;
}
