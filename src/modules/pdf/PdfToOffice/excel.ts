import * as XLSX from 'xlsx';
import { t } from '../../../i18n';
import { cellText, findColumns, toRows } from './extract';
import type { DecimalMark, Grid, Line, PageText } from './types';

const PATTERNS: Record<DecimalMark, RegExp> = {
  comma: /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/,
  dot: /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/,
};

const CURRENCY = /^(₺|\$|€|£)?\s*(-?[\d.,]+)\s*(₺|\$|€|£|TL|TRY|USD|EUR)?$/;

/** "1.400,00 TL" toplanabilsin: değer sayı olur, para birimi hücre biçiminde kalır */
function toMoney(text: string, mark: DecimalMark): XLSX.CellObject | undefined {
  const match = CURRENCY.exec(text);
  if (!match || Boolean(match[1]) === Boolean(match[3])) return undefined;
  const value = toValue(match[2], mark);
  if (typeof value !== 'number') return undefined;
  const digits = /[.,]\d{1,2}$/.test(match[2]) ? '#,##0.00' : '#,##0';
  return { t: 'n', v: value, z: match[1] ? `"${match[1]}"${digits}` : `${digits} "${match[3]}"` };
}

function toValue(text: string, mark: DecimalMark): string | number {
  const digits = text.replace(/\D/g, '');
  // Telefon, T.C. kimlik ve sıfırla başlayan numaralar metin kalır
  if (!PATTERNS[mark].test(text) || digits.length > 10 || /^-?0\d/.test(text)) return text;
  return Number(mark === 'comma' ? text.replaceAll('.', '').replace(',', '.') : text.replaceAll(',', ''));
}

/** Belgedeki sayıların ondalık ayırıcısını tahmin eder; emin değilse undefined */
export function guessMark(pages: PageText[]): DecimalMark | undefined {
  const lines = pages.flatMap((page) => [
    ...page.lines,
    ...page.objects.flatMap((item) => (item.kind === 'grid' ? item.cells.flatMap((cell) => cell.lines) : [])),
  ]);
  const words = lines.flatMap((line) => line.cells.flatMap((cell) => cellText(cell).split(/\s+/)));
  const comma = words.filter((word) => /^-?[\d.]*\d,\d{1,2}$/.test(word)).length;
  const dot = words.filter((word) => /^-?[\d,]*\d\.\d{1,2}$/.test(word)).length;
  if (comma === dot) return undefined;
  return comma > dot ? 'comma' : 'dot';
}

interface Part {
  rows: string[][];
  merges: XLSX.Range[];
}

function fromLines(lines: Line[], shared?: { x: number; right: number }[]): Part {
  const columns = shared?.length ? shared : findColumns(lines);
  return { rows: toRows(lines, columns.length ? columns : [{ x: 0, right: 1 }]), merges: [] };
}

function fromGrid(grid: Grid): Part {
  const rows = grid.ys.slice(1).map(() => grid.xs.slice(1).map(() => ''));
  const merges: XLSX.Range[] = [];
  for (const { row, column, rowSpan, colSpan, lines } of grid.cells) {
    rows[row][column] = lines.map((line) => line.cells.map(cellText).join(' ')).join('\n');
    if (rowSpan > 1 || colSpan > 1) {
      merges.push({ s: { r: row, c: column }, e: { r: row + rowSpan - 1, c: column + colSpan - 1 } });
    }
  }
  return { rows, merges };
}

/** Çizgili tablolar hücre hücre, aradaki yazılar kendi sütunlarına göre aktarılır. */
function toParts(pages: PageText[]): Part[] {
  const grids = pages.flatMap((page) => page.objects.filter((item) => item.kind === 'grid'));
  if (grids.length === 0) {
    // Sütunlar bütün sayfalardan birlikte bulunur, yoksa sayfadan sayfaya kayar
    const columns = findColumns(pages.flatMap((page) => page.lines));
    return pages.map((page) => fromLines(page.lines, columns));
  }
  return pages.flatMap((page) => {
    const parts: Part[] = [];
    let rest = page.lines;
    for (const object of page.objects) {
      if (object.kind !== 'grid') continue;
      const above = rest.filter((line) => line.y < object.box.top + 2);
      rest = rest.filter((line) => line.y >= object.box.top + 2);
      if (above.length) parts.push(fromLines(above));
      parts.push(fromGrid(object));
    }
    if (rest.length) parts.push(fromLines(rest));
    return parts;
  });
}

export function buildExcel(pages: PageText[], mark: DecimalMark, isSplit: boolean): Blob {
  const book = XLSX.utils.book_new();
  const groups = isSplit ? pages.map((page) => [page]) : [pages];
  groups.forEach((group, index) => {
    const rows: string[][] = [];
    const merges: XLSX.Range[] = [];
    for (const part of toParts(group)) {
      const start = rows.length;
      rows.push(...part.rows);
      merges.push(...part.merges.map(({ s, e }) => ({ s: { r: s.r + start, c: s.c }, e: { r: e.r + start, c: e.c } })));
    }
    const sheet = XLSX.utils.aoa_to_sheet(rows.map((row) => row.map((text) => (text ? toMoney(text, mark) ?? toValue(text, mark) : null))));
    const count = rows.reduce((max, row) => Math.max(max, row.length), 1);
    sheet['!merges'] = merges;
    sheet['!cols'] = Array.from({ length: count }, (_, column) => ({
      // Tek başına duran başlık satırı ilk sütunu genişletmesin
      wch: Math.min(60, rows.reduce((max, row) => (row.filter(Boolean).length > 1 ? Math.max(max, row[column]?.length ?? 0) : max), 8) + 2),
    }));
    XLSX.utils.book_append_sheet(book, sheet, isSplit ? t('Sayfa {0}', index + 1) : t('Tablo'));
  });
  const data = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
