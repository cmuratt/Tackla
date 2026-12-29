import * as XLSX from 'xlsx';
import { t } from '../../../i18n';
import { findColumns, toRows } from './extract';
import type { DecimalMark, PageText } from './types';

const PATTERNS: Record<DecimalMark, RegExp> = {
  comma: /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/,
  dot: /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/,
};

function toValue(text: string, mark: DecimalMark): string | number {
  const digits = text.replace(/\D/g, '');
  // Telefon, T.C. kimlik ve sıfırla başlayan numaralar metin kalır
  if (!PATTERNS[mark].test(text) || digits.length > 10 || /^-?0\d/.test(text)) return text;
  return Number(mark === 'comma' ? text.replaceAll('.', '').replace(',', '.') : text.replaceAll(',', ''));
}

export function buildExcel(pages: PageText[], mark: DecimalMark, isSplit: boolean): Blob {
  const book = XLSX.utils.book_new();
  const groups = isSplit ? pages.map((page) => [page]) : [pages];
  groups.forEach((group, index) => {
    // Sütunlar bütün sayfalardan birlikte bulunur, yoksa sayfadan sayfaya kayar
    const columns = findColumns(group.flatMap((page) => page.lines));
    const safe = columns.length ? columns : [{ x: 0, right: 1 }];
    const rows = group.flatMap((page) => toRows(page.lines, safe));
    const sheet = XLSX.utils.aoa_to_sheet(rows.map((row) => row.map((text) => (text ? toValue(text, mark) : null))));
    sheet['!cols'] = safe.map((_, column) => ({
      wch: Math.min(60, Math.max(8, ...rows.map((row) => (row.filter(Boolean).length > 1 ? row[column].length : 0))) + 2),
    }));
    XLSX.utils.book_append_sheet(book, sheet, isSplit ? t('Sayfa {0}', index + 1) : t('Tablo'));
  });
  const data = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
