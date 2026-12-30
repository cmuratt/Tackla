import { MARKER, toLines } from './extract';
import type { Box, Figure, Grid, Line, Piece, Rule } from './types';

/** Yerleşimin en küçük birimi: yazı parçası, çizgi, tablo veya resim */
export interface Atom {
  box: Box;
  piece?: Piece;
  rule?: Rule;
  object?: Grid | Figure;
}

export type Align = 'left' | 'right' | 'center';

export interface Column {
  left: number;
  right: number;
  align?: Align;
}

export type Part =
  | { kind: 'lines'; lines: Line[] }
  | { kind: 'rule'; rule: Rule }
  | { kind: 'object'; object: Grid | Figure }
  | { kind: 'columns'; columns: Column[]; rows: { top: number; cells: Atom[][] }[]; bottom: number; isNewspaper: boolean };

interface Band {
  top: number;
  bottom: number;
  atoms: Atom[];
}

interface Span {
  from: number;
  to: number;
}

/** Word satırın yaklaşık bu kadarını yazı çizgisinin üstüne koyar */
export const ASCENT = 0.98;

export const atomTop = ({ box, piece }: Atom) => (piece ? piece.y - piece.size * ASCENT : box.top);

export const pieceAtom = (piece: Piece): Atom => ({
  piece,
  box: { left: piece.x, right: piece.right, top: piece.y - piece.size * 0.75, bottom: piece.y + piece.size * 0.2 },
});

/** Araya yatay beyaz şerit girmeyen her şey aynı banttadır */
function toBands(atoms: Atom[]): Band[] {
  const bands: Band[] = [];
  for (const atom of [...atoms].sort((a, b) => a.box.top - b.box.top)) {
    const last = bands.at(-1);
    if (last && atom.box.top < last.bottom - 0.3) {
      last.atoms.push(atom);
      last.bottom = Math.max(last.bottom, atom.box.bottom);
    } else bands.push({ top: atom.box.top, bottom: atom.box.bottom, atoms: [atom] });
  }
  return bands;
}

function gapsOf(band: Band): Span[] {
  const gaps: Span[] = [];
  let edge = -Infinity;
  for (const { box } of [...band.atoms].sort((a, b) => a.box.left - b.box.left)) {
    if (box.left > edge) gaps.push({ from: edge, to: box.left });
    edge = Math.max(edge, box.right);
  }
  return [...gaps, { from: edge, to: Infinity }];
}

const crossGaps = (a: Span[], b: Span[], least: number): Span[] =>
  a.flatMap((one) =>
    b
      .map((other) => ({ from: Math.max(one.from, other.from), to: Math.min(one.to, other.to) }))
      .filter((span) => span.to - span.from >= least)
  );

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const sizeOf = (atoms: Atom[]) => median(atoms.flatMap(({ piece }) => (piece ? [piece.size] : []))) || 10;
const isMarker = ({ piece }: Atom) => piece !== undefined && !piece.image && MARKER.test(piece.text.trim());
const baselines = (atoms: Atom[]) => toLines(atoms.flatMap(({ piece }) => piece ?? [])).length;

/** Boşluğun gerçekten sütun arası mı yoksa rastlantı mı olduğu */
function isGutter({ from, to }: Span, bands: Band[], right: number): boolean {
  const pairs = bands
    .map((band) => ({
      before: band.atoms.filter((atom) => atom.box.right <= from + 0.5),
      after: band.atoms.filter((atom) => atom.box.left >= to - 0.5),
    }))
    .filter(({ before, after }) => before.length && after.length);
  if (pairs.length === 0) return false;
  const before = bands.flatMap((band) => band.atoms.filter((atom) => atom.box.right <= from + 0.5));
  if (before.every(isMarker)) return false;
  const all = bands.flatMap((band) => band.atoms);
  const size = sizeOf(all);
  const isMono = all.some(({ piece }) => /courier|mono|consol/i.test(piece?.font ?? ''));
  const width = to - from;
  const isStacked = (atoms: Atom[]) => atoms.some((atom) => atom.object) || baselines(atoms) > 1;
  if (width >= size * 1.5) {
    if (pairs.length === 1) return isStacked(pairs[0].before) || isStacked(pairs[0].after);
    // "Unvan ........ tarih" satırları sağa sekmeyle daha kolay düzenlenir
    const isDated =
      pairs.length <= 3 && pairs.length === bands.length &&
      pairs.every((pair) => !isStacked(pair.before) && !isStacked(pair.after) && Math.abs(Math.max(...pair.after.map((atom) => atom.box.right)) - right) < 3);
    return !isDated;
  }
  if (isMono || pairs.length < 3) return false;
  const starts = pairs.map(({ after }) => Math.min(...after.map((atom) => atom.box.left)));
  const usual = median(starts);
  return starts.filter((x) => Math.abs(x - usual) < 1.5).length >= starts.length * 0.7;
}

/** `start` bandından başlayan en uzun sütunlu bölüm */
function findColumnRun(bands: Band[], start: number, right: number, size: number): { end: number; gutters: Span[] } | undefined {
  const least = Math.max(4, size * 0.5);
  // İlk bantta iki yanı da dolu olan boşluklar
  let spans = gapsOf(bands[start]).filter((span) => span.from > -Infinity && span.to < Infinity && span.to - span.from >= least);
  if (spans.length === 0) return undefined;
  const steps: Span[][] = [spans];
  for (let end = start + 1; end < bands.length; end++) {
    const next = crossGaps(spans, gapsOf(bands[end]), least);
    if (next.length === 0) break;
    const rows = bands.slice(start, end);
    // Çok sütunlu tablo, altındaki farklı düzenli satırlarla (toplam satırı) karışmasın
    const isData = rows.length >= 3 && spans.length >= 2 && rows.every((band) => gapsOf(band).length - 2 >= spans.length);
    if (isData && next.length < spans.length) break;
    spans = next;
    steps.push(spans);
  }
  for (let count = steps.length; count > 0; count--) {
    const range = bands.slice(start, start + count);
    const last = range[range.length - 1];
    const gutters = steps[count - 1].filter((span) => isGutter(span, range, right));
    const isTwoSided = gutters.some(
      ({ from, to }) => last.atoms.some((atom) => atom.box.right <= from + 0.5) && last.atoms.some((atom) => atom.box.left >= to - 0.5)
    );
    // Sondaki tek taraflı satır, yakınsa hücrede kayan yazıdır
    const isWrap = count > 1 && last.top - range[count - 2].bottom < size * 0.5;
    if (gutters.length && (isTwoSided || isWrap)) return { end: start + count, gutters };
  }
  return undefined;
}

/** Sütundaki satırların ortak hizası; tek satıra bakınca anlaşılmaz */
function alignOf(atoms: Atom[], left: number, right: number): Align | undefined {
  const lines = toLines(atoms.flatMap(({ piece }) => piece ?? [])).map((line) => ({
    before: line.cells[0].x - left,
    after: right - line.cells[line.cells.length - 1].right,
  }));
  if (lines.length < 2) return undefined;
  const share = (test: (line: { before: number; after: number }) => boolean) => lines.filter(test).length / lines.length;
  const onLeft = share((line) => line.before < 2);
  const onRight = share((line) => line.after < 3);
  if (onLeft >= 0.6) return onRight === 1 ? undefined : 'left';
  if (onRight >= 0.7) return 'right';
  return share((line) => Math.abs(line.before - line.after) < 3) >= 0.8 ? 'center' : undefined;
}

function toColumns(bands: Band[], gutters: Span[], isPage: boolean): Part {
  const atoms = bands.flatMap((band) => band.atoms);
  const edges = gutters.map(({ from, to }) => (from + to) / 2);
  const indexOf = ({ box }: Atom) => edges.filter((edge) => (box.left + box.right) / 2 > edge).length;
  const columns: Column[] = Array.from({ length: gutters.length + 1 }, (_, index) => {
    const own = atoms.filter((atom) => indexOf(atom) === index);
    const left = Math.min(...own.map((atom) => atom.box.left));
    const right = Math.max(...own.map((atom) => atom.box.right));
    return { left, right, align: alignOf(own, left, right) };
  });

  const linesIn = (index: number) => toLines(atoms.filter((atom) => indexOf(atom) === index).flatMap(({ piece }) => piece ?? []));
  const widths = columns.map((column) => column.right - column.left);
  const isNewspaper =
    isPage && Math.min(...widths) > Math.max(...widths) * 0.85 &&
    columns.every((column, index) => {
      const lines = linesIn(index);
      const full = lines.filter((line) => line.cells.length === 1 && line.cells[0].right - line.cells[0].x > (column.right - column.left) * 0.7);
      return lines.length >= 4 && full.length >= lines.length * 0.5;
    });

  // Etiket ile karşısındaki yazı aynı hizadaysa satır satır bölünür; bağımsız akan kenar sütununda bölünmez
  const others = columns.slice(1).flatMap((_, index) => linesIn(index + 1));
  const labels = linesIn(0);
  const matched = labels.filter((line) => others.some((other) => Math.abs(other.y - line.y) < 2)).length;
  const isTabular = !isNewspaper && matched >= labels.length * 0.6;
  const isData = columns.length > 2 && bands.filter((band) => new Set(band.atoms.map(indexOf)).size >= columns.length - 1).length >= bands.length * 0.6;
  const size = sizeOf(atoms);
  const spaces = bands.slice(1).map((band, index) => band.top - bands[index].bottom);
  const tight = Math.min(...spaces);

  const rows: { top: number; cells: Atom[][] }[] = [];
  bands.forEach((band, index) => {
    const used = new Set(band.atoms.map(indexOf));
    const isNew = index === 0 || (isTabular && used.size > 1 && used.has(0) && (isData || spaces[index - 1] > tight + size * 0.15));
    // Yalnızca sağdaki başlık da büyük boşluktan sonra yeni satır açar
    const isApart = index > 0 && isTabular && spaces[index - 1] > size * 0.9;
    if (isNew || isApart) rows.push({ top: Math.min(...band.atoms.map(atomTop)), cells: columns.map(() => []) });
    const row = rows[rows.length - 1];
    for (const atom of band.atoms) row.cells[indexOf(atom)].push(atom);
  });
  return { kind: 'columns', columns, rows, bottom: bands[bands.length - 1].bottom, isNewspaper };
}

/** Bölgeyi yukarıdan aşağıya paragraflara, çizgilere, nesnelere ve yan yana sütunlara ayırır. */
export function layOut(atoms: Atom[], right: number, isPage = false): Part[] {
  const bands = toBands(atoms);
  const size = sizeOf(atoms);
  const parts: Part[] = [];
  let loose: Atom[] = [];
  const flush = () => {
    const pieces = loose.flatMap(({ piece }) => piece ?? []);
    const items: { y: number; part?: Part; line?: Line }[] = [
      ...toLines(pieces).map((line) => ({ y: line.y - line.size * 0.4, line })),
      ...loose.flatMap(({ box, rule, object }): { y: number; part: Part }[] =>
        rule ? [{ y: box.top, part: { kind: 'rule', rule } }] : object ? [{ y: (box.top + box.bottom) / 2, part: { kind: 'object', object } }] : []
      ),
    ];
    for (const { part, line } of items.sort((a, b) => a.y - b.y)) {
      const last = parts.at(-1);
      if (part) parts.push(part);
      else if (line) {
        if (last?.kind === 'lines') last.lines.push(line);
        else parts.push({ kind: 'lines', lines: [line] });
      }
    }
    loose = [];
  };
  for (let index = 0; index < bands.length; ) {
    const run = findColumnRun(bands, index, right, size);
    if (run) {
      flush();
      parts.push(toColumns(bands.slice(index, run.end), run.gutters, isPage));
      index = run.end;
    } else loose.push(...bands[index++].atoms);
  }
  flush();
  return parts;
}
