import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { t } from '../../../i18n';
import type { Cell, Line, PageText, Run } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

interface Piece extends Run {
  x: number;
  right: number;
  y: number;
  size: number;
}

/** Çizili tablo kenarı */
interface Rule {
  x: number;
  top: number;
  bottom: number;
}

/** Sayfaya çizilen dikey çizgileri bulur: ince dolgular, çizgiler ve hücre dikdörtgenlerinin kenarları. */
function findRules(list: Awaited<ReturnType<pdfjsLib.PDFPageProxy['getOperatorList']>>, base: number[]): Rule[] {
  const { OPS, Util } = pdfjsLib;
  const rules: Rule[] = [];
  const stack: number[][] = [];
  let matrix = base;
  list.fnArray.forEach((fn, index) => {
    const args = list.argsArray[index] as unknown[];
    if (fn === OPS.save) stack.push(matrix);
    else if (fn === OPS.restore) matrix = stack.pop() ?? matrix;
    else if (fn === OPS.transform) matrix = Util.transform(matrix, args as number[]) as number[];
    else if (fn === OPS.constructPath) {
      const box = args[2] as ArrayLike<number> | null;
      if (!box || box.length < 4) return;
      const corner = (x: number, y: number) => [
        matrix[0] * x + matrix[2] * y + matrix[4],
        matrix[1] * x + matrix[3] * y + matrix[5],
      ];
      const [x1, y1] = corner(box[0], box[1]);
      const [x2, y2] = corner(box[2], box[3]);
      const [left, right] = [Math.min(x1, x2), Math.max(x1, x2)];
      const [top, bottom] = [Math.min(y1, y2), Math.max(y1, y2)];
      if (bottom - top < 6) return;
      if (right - left < 2.5) rules.push({ x: (left + right) / 2, top, bottom });
      else rules.push({ x: left, top, bottom }, { x: right, top, bottom });
    }
  });
  return rules;
}

export const cellText = (cell: Cell) => cell.runs.map((run) => run.text).join('').trim();

function toLines(pieces: Piece[], rules: Rule[]): Line[] {
  const rows: { y: number; size: number; pieces: Piece[] }[] = [];
  for (const piece of [...pieces].sort((a, b) => a.y - b.y)) {
    // Alt/üst simge gibi küçük kaymalar aynı satırda kalır
    const row = rows.findLast((item) => Math.abs(item.y - piece.y) < Math.max(item.size, piece.size) * 0.45);
    if (row) {
      row.pieces.push(piece);
      if (piece.size > row.size) Object.assign(row, { size: piece.size, y: piece.y });
    } else rows.push({ y: piece.y, size: piece.size, pieces: [piece] });
  }
  return rows
    .sort((a, b) => a.y - b.y)
    .map(({ y, size, pieces: list }) => {
      const cells: Cell[] = [];
      for (const { x, right, text, bold, italic } of list.sort((a, b) => a.x - b.x)) {
        const cell = cells.at(-1);
        const gap = cell ? x - cell.right : Infinity;
        const middle = y - size * 0.3;
        const isRuled =
          cell !== undefined &&
          rules.some((rule) => rule.x > cell.right - 1 && rule.x < x + 1 && rule.top < middle && rule.bottom > middle);
        if (!cell || isRuled || gap > size * 0.9) {
          cells.push({ x, right, runs: [{ text, bold, italic }] });
          continue;
        }
        const last = cell.runs[cell.runs.length - 1];
        const joined = (gap > size * 0.12 && !last.text.endsWith(' ') && !text.startsWith(' ') ? ' ' : '') + text;
        if (last.bold === bold && last.italic === italic) last.text += joined;
        else cell.runs.push({ text: joined, bold, italic });
        cell.right = Math.max(cell.right, right);
      }
      return { y, size, cells };
    });
}

export async function readPdf(file: File, onProgress: (percent: number) => void): Promise<PageText[]> {
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
    cMapPacked: true,
    // Yazı tipi adları yalnızca bu seçenekle ana sayfaya aktarılır
    fontExtraProperties: true,
  });
  try {
    const doc = await task.promise;
    const pages: PageText[] = [];
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      // Yazı tipi adları (kalın/eğik) ancak çizim komutları okununca gelir
      const [content, operators] = await Promise.all([page.getTextContent(), page.getOperatorList()]);
      const styles = new Map<string, { bold: boolean; italic: boolean }>();
      const styleOf = (name: string) => {
        let style = styles.get(name);
        if (!style) {
          const font = page.commonObjs.has(name) ? (page.commonObjs.get(name) as { name?: string }).name ?? '' : '';
          style = { bold: /bold|black|heavy|semibd|demi/i.test(font), italic: /italic|oblique/i.test(font) };
          styles.set(name, style);
        }
        return style;
      };
      const pieces: Piece[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const [a, b, , , x, y] = pdfjsLib.Util.transform(viewport.transform, item.transform) as number[];
        // Dikey ve çapraz yazılar (filigran, kenar notu) satır düzenini bozar
        if (Math.abs(b) > Math.abs(a) * 0.2) continue;
        const size = Math.hypot(a, b) || item.height;
        pieces.push({ text: item.str, x, right: x + item.width, y, size, ...styleOf(item.fontName) });
      }
      pages.push({ width: viewport.width, height: viewport.height, lines: toLines(pieces, findRules(operators, viewport.transform)) });
      page.cleanup();
      onProgress(Math.round((number / doc.numPages) * 100));
    }
    if (pages.every((page) => page.lines.length === 0)) {
      throw new Error(t('Bu PDF’te seçilebilir yazı yok, taranmış olabilir. Sayfayı görsele çevirip Fotoğraftan Yazı aracını deneyin.'));
    }
    return pages;
  } catch (err) {
    if (err instanceof Error && err.name === 'PasswordException') {
      throw new Error(t('Bu PDF parola korumalı, açılamıyor.'), { cause: err });
    }
    if (err instanceof Error && err.name === 'InvalidPDFException') {
      throw new Error(t('Bu dosya PDF olarak okunamadı.'), { cause: err });
    }
    throw err;
  } finally {
    await task.destroy();
  }
}

/** Satırların çoğunun boş bıraktığı dikey şeritlerden sütun başlangıçlarını bulur. */
export function findColumns(lines: Line[]): { x: number; right: number }[] {
  const rows = lines.filter((line) => line.cells.length > 1);
  if (rows.length === 0) return [];
  const end = Math.ceil(Math.max(...rows.flatMap((line) => line.cells.map((cell) => cell.right)))) + 1;
  const cover = new Uint32Array(end + 1);
  for (const line of rows) {
    for (const cell of line.cells) {
      for (let x = Math.max(0, Math.floor(cell.x)); x <= Math.min(end, Math.ceil(cell.right)); x++) cover[x] += 1;
    }
  }
  const limit = rows.length * 0.04;
  const columns: { x: number; right: number }[] = [];
  let start = -1;
  for (let x = 0; x <= end; x++) {
    if (cover[x] > limit) {
      if (start < 0) start = x;
    } else if (start >= 0) {
      columns.push({ x: start, right: x });
      start = -1;
    }
  }
  if (start >= 0) columns.push({ x: start, right: end });
  return columns;
}

export function columnOf(cell: Cell, columns: { x: number; right: number }[]): number {
  let best = 0;
  let overlap = -Infinity;
  columns.forEach((column, index) => {
    const shared = Math.min(cell.right, column.right) - Math.max(cell.x, column.x);
    // Birden çok sütuna yayılan hücre en soldakinde kalır
    if (shared > overlap && !(overlap > 0)) {
      best = index;
      overlap = shared;
    }
  });
  return best;
}

/** Satırları tablo satırlarına yerleştirir; hücre içinde alta kayan yazı üst satıra eklenir. */
export function toRows(lines: Line[], columns: { x: number; right: number }[]): string[][] {
  const rows: string[][] = [];
  let previous: Line | undefined;
  for (const line of lines) {
    const row = columns.map(() => '');
    for (const cell of line.cells) {
      const index = columnOf(cell, columns);
      row[index] = row[index] ? `${row[index]} ${cellText(cell)}` : cellText(cell);
    }
    const target = rows.at(-1);
    const gap = previous ? line.y - previous.y : Infinity;
    const isWrapped =
      target && columns.length > 1 && !row[0] && gap > 0 && gap < line.size * 1.45 &&
      line.cells.length <= columns.length / 2 && row.every((text, index) => !text || target[index]);
    if (isWrapped) {
      row.forEach((text, index) => {
        if (text) target[index] += ` ${text}`;
      });
    } else rows.push(row);
    previous = line;
  }
  return rows;
}
