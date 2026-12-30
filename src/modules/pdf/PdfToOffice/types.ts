export type OfficeFormat = 'word' | 'excel';

export type DecimalMark = 'comma' | 'dot';

export interface Style {
  bold: boolean;
  italic: boolean;
  /** RRGGBB; siyahsa boş */
  color?: string;
  font?: string;
  isRaised?: boolean;
  isUnderlined?: boolean;
  link?: string;
}

export interface Run extends Style {
  text: string;
  /** İkon: yazı yerine küçük resim */
  image?: Figure;
  /** Satırın geri kalanından farklıysa, punto */
  height?: number;
}

/** Sayfadaki yeriyle birlikte yazı parçası; `y` satır çizgisidir */
export interface Piece extends Run {
  x: number;
  right: number;
  y: number;
  size: number;
}

/** Yatay çizgi veya ince renkli çubuk */
export interface Rule {
  box: Box;
  color: string;
}

/** Punto, y aşağı doğru */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Bir satırda, büyük boşlukla ayrılmış metin parçası. */
export interface Cell {
  x: number;
  right: number;
  runs: Run[];
  /** Madde işareti varsa ardındaki yazının başlangıcı */
  textX?: number;
}

export interface Line {
  y: number;
  size: number;
  cells: Cell[];
}

export interface GridCell {
  row: number;
  column: number;
  rowSpan: number;
  colSpan: number;
  /** RRGGBB; beyazsa boş */
  fill?: string;
  box: Box;
  lines: Line[];
}

/** Çizgileriyle çizilmiş tablo */
export interface Grid {
  kind: 'grid';
  box: Box;
  /** Sütun ve satır sınırları */
  xs: number[];
  ys: number[];
  borders: { isVertical: boolean; isHorizontal: boolean; color: string };
  cells: GridCell[];
}

/** Resim, grafik veya şema: sayfadan görüntü olarak kesilir */
export interface Figure {
  kind: 'figure';
  box: Box;
  data: Uint8Array;
  type: 'png' | 'jpg';
}

export interface PageText {
  width: number;
  height: number;
  /** Tablo ve şekillerin dışında kalan yazılar */
  lines: Line[];
  objects: (Grid | Figure)[];
  /** `lines` ile aynı yazılar, satırlara dizilmemiş */
  pieces: Piece[];
  rules: Rule[];
  /** Yazının arkasındaki renkli kutular */
  panels: Rule[];
  /** Slayt gibi zemini çizimli sayfalarda yazısız görüntü; yazılar üstüne kendi yerlerinde konur */
  backdrop?: { image: Figure; lines: Line[] };
}
