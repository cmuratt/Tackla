/** Bütün ölçüler punto, görünen sayfanın sol üstünden */
export interface Point {
  x: number;
  y: number;
}

interface Base {
  id: number;
  page: number;
}

export type FontFamily = 'sans' | 'serif';

export interface TextItem extends Base, Point {
  kind: 'text';
  text: string;
  size: number;
  color: string;
  bold: boolean;
  font: FontFamily;
}

export interface ImageItem extends Base, Point {
  kind: 'image';
  width: number;
  height: number;
  /** PNG veya JPEG veri adresi */
  url: string;
}

export type ShapeType = 'rect' | 'ellipse' | 'line' | 'arrow' | 'check' | 'cross';

/** Çizgi ve okta genişlik/yükseklik eksi olabilir: başlangıç (x, y), bitiş (x + width, y + height) */
export interface ShapeItem extends Base, Point {
  kind: 'shape';
  type: ShapeType;
  width: number;
  height: number;
  color: string;
  stroke: number;
  filled: boolean;
}

export interface PenItem extends Base {
  kind: 'pen';
  points: Point[];
  color: string;
  stroke: number;
  highlight: boolean;
}

export interface RedactItem extends Base, Point {
  kind: 'redact';
  width: number;
  height: number;
}

export type Item = TextItem | ImageItem | ShapeItem | PenItem | RedactItem;

export type EditTool = 'select' | 'text' | 'image' | 'pen' | 'highlight' | 'shape' | 'redact';

export interface Style {
  color: string;
  size: number;
  bold: boolean;
  font: FontFamily;
  stroke: number;
  shape: ShapeType;
  filled: boolean;
}

export interface PageSize {
  width: number;
  height: number;
}
