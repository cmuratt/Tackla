import * as pdfjsLib from 'pdfjs-dist';
import type { Box, Rule } from './types';

export interface Shape {
  box: Box;
  isImage: boolean;
  /** Eğri veya çapraz çizgi içeriyor: tablo parçası olamaz */
  isFreeform: boolean;
  isFilled: boolean;
  /** RRGGBB */
  color?: string;
  /** Beyaz dolgu: ancak renkli zeminin üstünde görünür */
  isWhite?: boolean;
}

/** Tablo kenarı; dikeyde `at` x, yatayda y */
interface Edge {
  at: number;
  from: number;
  to: number;
  isLine?: boolean;
}

export interface GridArea {
  box: Box;
  xs: number[];
  ys: number[];
  /** Çizilmiş kenarlar; yalnızca renkli zeminden oluşan tabloda yoktur */
  borders: { isVertical: boolean; isHorizontal: boolean; color: string };
  cells: { row: number; column: number; rowSpan: number; colSpan: number; box: Box }[];
}

type Operators = Awaited<ReturnType<pdfjsLib.PDFPageProxy['getOperatorList']>>;

const THIN = 2.5;

export const contains = (box: Box, x: number, y: number, slack = 0) =>
  x >= box.left - slack && x <= box.right + slack && y >= box.top - slack && y <= box.bottom + slack;

const join = (a: Box, b: Box): Box => ({
  left: Math.min(a.left, b.left),
  top: Math.min(a.top, b.top),
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
});

export const area = (box: Box) => Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);

/** Yolun yalnızca yatay ve dikey parçalardan oluşup oluşmadığı (pdf.js DrawOPS sırası) */
function isAxisAligned(path: ArrayLike<number>): boolean {
  let x = 0;
  let y = 0;
  for (let i = 0; i < path.length; ) {
    const op = path[i++];
    if (op === 0) {
      x = path[i++];
      y = path[i++];
    } else if (op === 1) {
      const [nextX, nextY] = [path[i++], path[i++]];
      if (Math.abs(nextX - x) > 0.5 && Math.abs(nextY - y) > 0.5) return false;
      x = nextX;
      y = nextY;
    } else if (op === 2 || op === 3) return false;
  }
  return true;
}

/** Sayfaya çizilen her şekil ve resmin yeri; yazılar hariç */
export function readShapes(list: Operators, base: number[], page: Box): Shape[] {
  const { OPS, Util } = pdfjsLib;
  const images = new Set<number>([
    OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat, OPS.shadingFill,
  ]);
  const fills = new Set<number>([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
  const shapes: Shape[] = [];
  const stack: { matrix: number[]; color: string; stroke: string }[] = [];
  let matrix = base;
  let color = '#000000';
  let stroke = '#000000';

  const add = (corners: number[], shape: Omit<Shape, 'box'>) => {
    const [x1, y1, x2, y2] = corners;
    const points = [[x1, y1], [x2, y1], [x1, y2], [x2, y2]].map(([x, y]) => [
      matrix[0] * x + matrix[2] * y + matrix[4],
      matrix[1] * x + matrix[3] * y + matrix[5],
    ]);
    const xs = points.map((point) => point[0]);
    const ys = points.map((point) => point[1]);
    const box = {
      left: Math.max(page.left, Math.min(...xs)),
      right: Math.min(page.right, Math.max(...xs)),
      top: Math.max(page.top, Math.min(...ys)),
      bottom: Math.min(page.bottom, Math.max(...ys)),
    };
    if (box.right >= box.left && box.bottom >= box.top) shapes.push({ box, ...shape });
  };

  list.fnArray.forEach((fn, index) => {
    const args = list.argsArray[index] as unknown[];
    if (fn === OPS.save) stack.push({ matrix, color, stroke });
    else if (fn === OPS.restore) ({ matrix, color, stroke } = stack.pop() ?? { matrix, color, stroke });
    else if (fn === OPS.transform) matrix = Util.transform(matrix, args as number[]) as number[];
    else if (fn === OPS.paintFormXObjectBegin) {
      stack.push({ matrix, color, stroke });
      if (args[0]) matrix = Util.transform(matrix, args[0] as number[]) as number[];
    } else if (fn === OPS.paintFormXObjectEnd) ({ matrix, color, stroke } = stack.pop() ?? { matrix, color, stroke });
    else if (fn === OPS.setFillRGBColor) color = String(args[0]);
    else if (fn === OPS.setStrokeRGBColor) stroke = String(args[0]);
    else if (images.has(fn)) {
      if (fn !== OPS.shadingFill) add([0, 0, 1, 1], { isImage: true, isFreeform: false, isFilled: true });
    } else if (fn === OPS.constructPath) {
      const [paint, data, bounds] = args as [number, [ArrayLike<number> | null], ArrayLike<number> | null];
      if (paint === OPS.endPath || !bounds || bounds.length < 4) return;
      const isFilled = fills.has(paint);
      const path = data?.[0];
      const isPlain = path && typeof path.length === 'number' ? isAxisAligned(path) : true;
      add([bounds[0], bounds[1], bounds[2], bounds[3]], { isImage: false, isFreeform: !isPlain, isFilled, color: (isFilled ? color : stroke).replace('#', ''),
        isWhite: isFilled && paint !== OPS.fillStroke && /^#fff(fff)?$/i.test(color),
      });
    }
  });
  return shapes;
}

/** Sayfadaki yazılarda kullanılan renkler */
export function textColors(list: Operators): string[] {
  const { OPS } = pdfjsLib;
  const colors = new Set<string>();
  const stack: string[] = [];
  let color = '000000';
  list.fnArray.forEach((fn, index) => {
    if (fn === OPS.save || fn === OPS.paintFormXObjectBegin) stack.push(color);
    else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) color = stack.pop() ?? color;
    else if (fn === OPS.setFillRGBColor) color = String((list.argsArray[index] as unknown[])[0]).replace('#', '');
    else if (fn === OPS.showText && /^[\da-f]{6}$/i.test(color)) colors.add(color.toLowerCase());
  });
  return [...colors];
}

/** Tarayıcıdan yazdırılan sayfalarda madde işareti harf değil, küçük bir şekildir. `textAt` sağındaki yazıyı bulur. */
export function findBullets<T extends { x: number; y: number; size: number }>(
  shapes: Shape[],
  texts: T[]
): { shape: Shape; text: T; mark: string }[] {
  return shapes.flatMap((shape) => {
    const { box, isImage, isFreeform, isFilled } = shape;
    const [width, height] = [box.right - box.left, box.bottom - box.top];
    if (isImage || width < 2 || width > 8 || Math.abs(width - height) > 0.8) return [];
    const middle = (box.top + box.bottom) / 2;
    const text = texts.find(({ x, y, size }) => x > box.right && x - box.right < size * 1.8 && middle < y && middle > y - size * 0.7);
    return text ? [{ shape, text, mark: !isFreeform ? '▪' : isFilled ? '•' : '○' }] : [];
  });
}

/** Yatay çizgiler ve ince çubuklar */
export function findRules(shapes: Shape[], page: Box): Rule[] {
  const rules: Rule[] = [];
  for (const { box, isImage, isFreeform, color } of shapes) {
    const [width, height] = [box.right - box.left, box.bottom - box.top];
    if (isImage || isFreeform || height > 9 || width < 12 || width < height * 4 || width > (page.right - page.left) * 0.98) continue;
    // Aynı çizgi birkaç parça veya üst üste çizilmiş olabilir
    const same = rules.find((rule) => Math.abs(rule.box.top - box.top) < 1 && box.left <= rule.box.right + 1.5 && box.right >= rule.box.left - 1.5);
    if (same) same.box = join(same.box, box);
    else rules.push({ box, color: color ?? '000000' });
  }
  return rules;
}

/** Arkasına renk konmuş yazı kutuları; resim sayılırlarsa içlerindeki yazı düzenlenemez. */
export function findPanels(shapes: Shape[], grids: GridArea[], page: Box, countText: (box: Box) => number): { panels: Rule[]; rest: Shape[] } {
  // Sayfa kenarına dayalı uzun şerit, bu sayfada üstünde yazı kalmasa da zemindir
  const isStrip = (box: Box) =>
    box.bottom - box.top > (page.bottom - page.top) * 0.6 && (box.left < 2 || box.right > page.right - 2) && area(box) < area(page) * 0.7;
  const isPanel = ({ box, isImage, isFreeform, isFilled, color }: Shape) =>
    !isImage && !isFreeform && isFilled && color !== undefined && box.bottom - box.top > 9 && (countText(box) > 0 || isStrip(box)) &&
    !grids.some((grid) => contains(grid.box, (box.left + box.right) / 2, (box.top + box.bottom) / 2, 2));
  const candidates = shapes.filter(isPanel);
  // Çok sayıda küçük dolu kutu şemadır, kenar sütunu gibi büyük kutu ise her zaman zemindir
  const panels = candidates.filter(({ box }) => candidates.length < 3 || countText(box) > 5 || isStrip(box));
  return { panels: panels.map(({ box, color }) => ({ box, color: color ?? 'ffffff' })), rest: shapes.filter((shape) => !panels.includes(shape)) };
}

/** Birbirine yakın değerleri tek değere indirir */
function cluster(values: number[], tolerance: number): number[] {
  const groups: number[][] = [];
  for (const value of [...values].sort((a, b) => a - b)) {
    const last = groups.at(-1);
    if (last && value - last[last.length - 1] <= tolerance) last.push(value);
    else groups.push([value]);
  }
  return groups.map((group) => group.reduce((sum, value) => sum + value, 0) / group.length);
}

/** Dokunan veya çok yakın kutuları kümeler */
function groupBoxes<T extends { box: Box }>(items: T[], reach: number): { box: Box; items: T[] }[] {
  let groups = items.map((item) => ({ box: item.box, items: [item] }));
  for (let changed = true; changed; ) {
    changed = false;
    const next: typeof groups = [];
    for (const group of groups) {
      const near = next.find(
        (other) =>
          group.box.left <= other.box.right + reach && group.box.right >= other.box.left - reach &&
          group.box.top <= other.box.bottom + reach && group.box.bottom >= other.box.top - reach
      );
      if (near) {
        near.box = join(near.box, group.box);
        near.items.push(...group.items);
        changed = true;
      } else next.push(group);
    }
    groups = next;
  }
  return groups;
}

const covers = (edges: Edge[], at: number, from: number, to: number) => {
  const middle = (from + to) / 2;
  return edges.some((edge) => Math.abs(edge.at - at) < 3 && edge.from <= middle && edge.to >= middle);
};

/** Çizgilerden ve dolgulu hücrelerden tabloları bulur. `hasText` hücrede yazı olup olmadığını söyler. */
/**
 * Word hücre zeminini kenar boşluklarıyla parça parça boyar, bu da ince sahte sütunlar doğurur.
 * İçinde yazı olmayan dar sütunun daha az çizgiyle desteklenen kenarı silinir.
 */
function dropSlivers(bounds: number[], edges: Edge[], isEmpty: (from: number, to: number) => boolean): number[] {
  const result = [...bounds];
  const support = (at: number) =>
    edges.reduce((sum, edge) => sum + (Math.abs(edge.at - at) < 3 ? (edge.to - edge.from) * (edge.isLine ? 10 : 1) : 0), 0);
  for (let i = 0; i < result.length - 1 && result.length > 2; ) {
    if (result[i + 1] - result[i] > 12 || !isEmpty(result[i], result[i + 1])) {
      i++;
      continue;
    }
    const dropsNext = i === 0 || (i + 1 < result.length - 1 && support(result[i + 1]) < support(result[i]));
    result.splice(dropsNext ? i + 1 : i, 1);
    if (!dropsNext) i--;
    if (i < 0) i = 0;
  }
  return result;
}

/** Tablo çizgilerinde en çok kullanılan renk */
function lineColor(items: Shape[]): string {
  const counts = new Map<string, number>();
  for (const { box, isFilled, color, isWhite } of items) {
    const isThin = Math.min(box.right - box.left, box.bottom - box.top) < THIN;
    if (color && !isWhite && (isThin || !isFilled)) counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  const [color] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ['a6a6a6'];
  return /^[\da-f]{6}$/i.test(color) ? color : 'a6a6a6';
}

export function findGrids(shapes: Shape[], hasText: (box: Box) => boolean): GridArea[] {
  const plain = shapes.filter((shape) => !shape.isImage && !shape.isFreeform);
  const grids: GridArea[] = [];
  for (const { box, items } of groupBoxes(plain, 2)) {
    // Çubuk grafik: içinde yazı olmayan birçok dolgulu kutu
    const blank = items.filter(
      ({ box: item, isFilled }) => isFilled && item.right - item.left > THIN && item.bottom - item.top > THIN && !hasText(item)
    );
    const vertical: Edge[] = [];
    const horizontal: Edge[] = [];
    for (const { box: item } of items) {
      const width = item.right - item.left;
      const height = item.bottom - item.top;
      if (width < THIN && height < THIN) continue;
      if (width < THIN) vertical.push({ at: (item.left + item.right) / 2, from: item.top, to: item.bottom, isLine: true });
      else if (height < THIN) horizontal.push({ at: (item.top + item.bottom) / 2, from: item.left, to: item.right, isLine: true });
      else {
        vertical.push({ at: item.left, from: item.top, to: item.bottom }, { at: item.right, from: item.top, to: item.bottom });
        horizontal.push({ at: item.top, from: item.left, to: item.right }, { at: item.bottom, from: item.left, to: item.right });
      }
    }
    const xs = dropSlivers(cluster(vertical.map((edge) => edge.at), 3), vertical, (left, right) =>
      !hasText({ left, right, top: box.top, bottom: box.bottom })
    );
    const ys = cluster(horizontal.map((edge) => edge.at), 3).filter((y, i, all) => i === 0 || y - all[i - 1] > 5);
    const [columns, rows] = [xs.length - 1, ys.length - 1];
    if (columns < 1 || rows < 1 || columns * rows < 2 || columns > 60) continue;

    const taken = new Set<number>();
    const cells: GridArea['cells'] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        if (taken.has(row * columns + column)) continue;
        let colSpan = 1;
        while (
          column + colSpan < columns && !taken.has(row * columns + column + colSpan) &&
          !covers(vertical, xs[column + colSpan], ys[row], ys[row + 1])
        ) colSpan++;
        let rowSpan = 1;
        const isOpenBelow = (at: number) =>
          Array.from({ length: colSpan }, (_, i) => column + i).every((c) => !covers(horizontal, ys[at], xs[c], xs[c + 1]));
        while (row + rowSpan < rows && isOpenBelow(row + rowSpan)) rowSpan++;
        for (let r = 0; r < rowSpan; r++) for (let c = 0; c < colSpan; c++) taken.add((row + r) * columns + column + c);
        cells.push({
          row, column, rowSpan, colSpan,
          box: { left: xs[column], right: xs[column + colSpan], top: ys[row], bottom: ys[row + rowSpan] },
        });
      }
    }
    const filled = cells.filter((cell) => hasText(cell.box)).length;
    if (cells.length < 2 || (blank.length >= 3 && filled < cells.length * 0.4) || filled < cells.length * 0.15) continue;
    // Çerçevesi çizilen (doldurulmayan) kutu iki yönde de çizgi sayılır
    const isFramed = items.some((item) => !item.isFilled && item.box.bottom - item.box.top > THIN && item.box.right - item.box.left > THIN);
    const borders = { isVertical: isFramed || vertical.some((edge) => edge.isLine), isHorizontal: isFramed || horizontal.some((edge) => edge.isLine), color: lineColor(items) };
    grids.push({ box, xs, ys, cells, borders });
  }
  return grids;
}

/** Tablo olmayan çizimler: resimler, grafikler, şemalar */
export function findFigures(shapes: Shape[], grids: GridArea[], page: Box): Box[] {
  const whole = area(page);
  const loose = shapes.filter(({ box, isImage }) => {
    // Sayfa zemini ve filigran yazıyı yutmasın
    if (area(box) > whole * 0.7) return false;
    const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
    return isImage || !grids.some((grid) => contains(grid.box, x, y, 2));
  });
  return groupBoxes(loose, 6)
    .filter(({ box, items }) => {
      const [width, height] = [box.right - box.left, box.bottom - box.top];
      if (width < 14 || height < 14 || area(box) > whole * 0.75) return false;
      const isPicture = items.some((item) => item.isImage || item.isFreeform);
      // Tek çerçeve veya altı çizili yazı şekil değildir, içindeki yazı düzenlenebilir kalmalı
      return isPicture || items.filter((item) => item.isFilled).length >= 3;
    })
    .map(({ box }) => box);
}
