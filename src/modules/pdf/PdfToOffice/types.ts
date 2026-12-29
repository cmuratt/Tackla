export type OfficeFormat = 'word' | 'excel';

export type DecimalMark = 'comma' | 'dot';

export interface Run {
  text: string;
  bold: boolean;
  italic: boolean;
}

/** Bir satırda, büyük boşlukla ayrılmış metin parçası. Koordinatlar punto, y aşağı doğru. */
export interface Cell {
  x: number;
  right: number;
  runs: Run[];
}

export interface Line {
  y: number;
  size: number;
  cells: Cell[];
}

export interface PageText {
  width: number;
  height: number;
  lines: Line[];
}
