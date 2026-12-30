import fontkit from '@pdf-lib/fontkit';
import boldUrl from '../../../assets/fonts/Arimo-Bold.ttf?url';
import regularUrl from '../../../assets/fonts/Arimo-Regular.ttf?url';
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import * as XLSX from 'xlsx';
import { isEnglish, t } from '../../../i18n';
import type { PdfOptions, Sheet, SheetCell } from './types';

const A4 = { short: 595.28, long: 841.89 };
const MARGIN = 36;
const PADDING = 4;
const BASE_SIZE = 10;
const MIN_SIZE = 5;
const LINE = 1.25;

/** CSV'de kodlama yazmaz: UTF-8 geçerliyse o, değilse Türkçe Windows kabul edilir */
function readCsv(data: ArrayBuffer): XLSX.WorkBook {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    text = new TextDecoder('windows-1254').decode(data);
  }
  return XLSX.read(text, { type: 'string', raw: true });
}

/** CSV'de sütun genişliği yoktur, en uzun yazıya göre verilir */
export async function csvToWorkbook(file: File): Promise<Blob> {
  const book = readCsv(await file.arrayBuffer());
  for (const sheet of Object.values(book.Sheets)) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
    const count = rows.reduce((max, row) => Math.max(max, row.length), 0);
    sheet['!cols'] = Array.from({ length: count }, (_, i) => ({
      wch: Math.min(50, Math.max(8, ...rows.slice(0, 2000).map((row) => String(row[i] ?? '').length)) + 2),
    }));
  }
  return new Blob([XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer]);
}

export async function readWorkbook(file: File): Promise<Sheet[]> {
  let book: XLSX.WorkBook;
  try {
    const data = await file.arrayBuffer();
    if (/\.csv$/i.test(file.name)) {
      book = readCsv(data);
    } else {
      book = XLSX.read(data, { type: 'array', cellNF: true });
    }
  } catch (err) {
    const isEncrypted = /password|encrypt/i.test((err as Error).message);
    throw new Error(
      isEncrypted ? t('"{0}" parola korumalı. Önce PDF Parolası aracıyla parolasını kaldırın.', file.name) : t('"{0}" açılamadı. Dosya bozuk olabilir.', file.name),
      { cause: err }
    );
  }
  // Hücresi boş sayfa da listelenir, üzerinde yalnızca grafik olabilir
  return book.SheetNames.map((name, index) => ({
    ...toSheet(name, book.Sheets[name] ?? {}),
    isHidden: Boolean(book.Workbook?.Sheets?.[index]?.Hidden),
  }));
}

/** Biçimleyici ay ve gün adlarını İngilizce yazar */
const NAMES = new Map(
  (['long', 'short'] as const).flatMap((width) => [
    ...Array.from({ length: 12 }, (_, i) => [new Date(2024, i, 1), { month: width }] as const),
    ...Array.from({ length: 7 }, (_, i) => [new Date(2024, 0, i + 1), { weekday: width }] as const),
  ]).map(([date, options]) => [date.toLocaleDateString('en-US', options), date.toLocaleDateString('tr-TR', options)])
);

/** Hücrenin Excel'de görünen metni. Türkçede ondalık virgül, binlik nokta kullanılır. */
export function displayText(cell: XLSX.CellObject): string {
  const text = String(cell.w ?? cell.v ?? '').trim();
  if (cell.t !== 'n' || isEnglish()) return text;
  const format = String(cell.z ?? '');
  // Excel'in "kısa tarih" biçimi dosyada hep m/d/yy yazar, ekranda sistem diline uyar
  if (/^m\/d\/yy( h:mm)?$/.test(format)) {
    // Biçimleyici noktalı kalıbı tanımadığı için ayırıcı sonradan değişir
    return String(XLSX.SSF.format(format.replace('m/d/yy', 'dd/mm/yyyy'), cell.v)).replaceAll('/', '.');
  }
  if (format && XLSX.SSF.is_date(format)) {
    return text.replace(/[A-Za-z]{3,}/g, (word) => NAMES.get(word) ?? word);
  }
  return text.replace(/[.,]/g, (mark) => (mark === '.' ? ',' : '.'));
}

function toSheet(name: string, source: XLSX.WorkSheet): Omit<Sheet, 'isHidden'> {
  if (!source['!ref']) return { name, rows: [], widths: [] };
  const cells = Object.keys(source)
    .filter((key) => key[0] !== '!' && source[key].v !== undefined && source[key].v !== '')
    .map((key) => XLSX.utils.decode_cell(key));
  if (cells.length === 0) return { name, rows: [], widths: [] };

  // Yalnızca dolu alan alınır; Excel çoğu dosyada binlerce boş satır bildirir
  const top = Math.min(...cells.map((cell) => cell.r).slice(0, 50_000));
  let bottom = 0;
  let left = Infinity;
  let right = 0;
  for (const { r, c } of cells) {
    bottom = Math.max(bottom, r);
    left = Math.min(left, c);
    right = Math.max(right, c);
  }
  const hidden = (index: number, kind: '!rows' | '!cols') => source[kind]?.[index]?.hidden === true;
  const columns = Array.from({ length: right - left + 1 }, (_, i) => left + i).filter((c) => !hidden(c, '!cols'));
  const lines = Array.from({ length: bottom - top + 1 }, (_, i) => top + i).filter((r) => !hidden(r, '!rows'));

  const rows = lines.map((r) =>
    columns.map((c): SheetCell | null => {
      const cell = source[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
      return {
        text: cell ? displayText(cell) : '',
        isNumber: cell?.t === 'n',
        colSpan: 1,
        rowSpan: 1,
      };
    })
  );
  for (const { s, e } of source['!merges'] ?? []) {
    const cols = columns.flatMap((c, i) => (c >= s.c && c <= e.c ? [i] : []));
    const spans = lines.flatMap((r, i) => (r >= s.r && r <= e.r ? [i] : []));
    const main = rows[spans[0]]?.[cols[0]];
    if (!main) continue;
    main.colSpan = cols.length;
    main.rowSpan = spans.length;
    for (const r of spans) for (const c of cols) if (r !== spans[0] || c !== cols[0]) rows[r][c] = null;
  }
  const widths = columns.map((c) => {
    const info = source['!cols']?.[c];
    return (info?.wpx ?? (info?.wch ? info.wch * 7 + 5 : 64)) * 0.75;
  });
  return { name, rows, widths };
}

/** Yazı tipinde bulunmayan karakterler (emoji gibi) boş kutu yerine atlanır */
function cleaner(font: PDFFont) {
  const known = new Set(font.getCharacterSet());
  return (text: string) =>
    Array.from(text.replace(/\r\n?/g, '\n').replace(/\t/g, ' '))
      .filter((char) => char === '\n' || known.has(char.codePointAt(0) ?? 0))
      .join('');
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      // Sütuna sığmayan tek kelime harflerden bölünür
      for (const char of word) {
        if (line && font.widthOfTextAtSize(line + char, size) > width) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function buildPdf(
  allSheets: Sheet[],
  options: PdfOptions,
  onProgress: (percent: number) => void
): Promise<Blob> {
  const sheets = allSheets.filter((sheet) => sheet.rows.length > 0);
  if (sheets.length === 0) throw new Error(t('Bu dosyada dolu sayfa yok.'));
  const [regularData, boldData] = await Promise.all(
    [regularUrl, boldUrl].map(async (url) => (await fetch(url)).arrayBuffer())
  );
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  // subset seçeneği bu yazı tipinde harf düşürüyor; dosyalar bu yüzden önceden Latin/Kiril/Yunan'a indirildi
  const regular = await doc.embedFont(regularData);
  const bold = await doc.embedFont(boldData);
  const clean = cleaner(regular);
  const ink = rgb(0.11, 0.13, 0.15);
  const grid = rgb(0.72, 0.75, 0.78);
  const totalRows = sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0);
  let doneRows = 0;

  for (const sheet of sheets) {
    // Excel'de komşu hücreye taşan metin burada taşamaz: sütun, metnine göre genişler
    const natural = sheet.widths.map((width, c) => {
      let widest = 0;
      for (const row of sheet.rows.slice(0, 500)) {
        const cell = row[c];
        if (!cell || cell.colSpan > 1 || !cell.text) continue;
        const longest = Math.max(...cell.text.split('\n').map((line) => bold.widthOfTextAtSize(clean(line), BASE_SIZE)));
        widest = Math.max(widest, longest + 2 * PADDING);
      }
      return Math.max(24, Math.min(Math.max(widest, Math.min(width, widest || width)), Math.max(width, 230)));
    });
    const tableWidth = natural.reduce((sum, width) => sum + width, 0);
    const isLandscape =
      options.orientation === 'landscape' || (options.orientation === 'auto' && tableWidth > A4.short - 2 * MARGIN);
    const pageWidth = isLandscape ? A4.long : A4.short;
    const pageHeight = isLandscape ? A4.short : A4.long;
    const scale = Math.min(1, (pageWidth - 2 * MARGIN) / tableWidth);
    const size = Math.max(MIN_SIZE, BASE_SIZE * scale);
    const padding = Math.max(1.5, PADDING * scale);
    const widths = natural.map((width) => width * scale);
    const offsets = widths.map((_, c) => MARGIN + widths.slice(0, c).reduce((sum, width) => sum + width, 0));
    const spanWidth = (c: number, span: number) => widths.slice(c, c + span).reduce((sum, width) => sum + width, 0);

    const layout = sheet.rows.map((row, r) => {
      const font = options.headerRow && r === 0 ? bold : regular;
      const lines = row.map((cell, c) =>
        cell?.text ? wrap(clean(cell.text), font, size, spanWidth(c, cell.colSpan) - 2 * padding) : []
      );
      const tallest = Math.max(1, ...lines.map((cellLines, c) => (row[c]?.rowSpan === 1 ? cellLines.length : 1)));
      return { font, lines, height: Math.min(tallest * size * LINE + 2 * padding, pageHeight - 2 * MARGIN) };
    });

    let page = doc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - MARGIN;
    const drawRow = (r: number) => {
      const { font, lines, height } = layout[r];
      const isHeader = options.headerRow && r === 0;
      sheet.rows[r].forEach((cell, c) => {
        if (!cell) return;
        const width = spanWidth(c, cell.colSpan);
        const spanned = layout.slice(r, r + cell.rowSpan).reduce((sum, row) => sum + row.height, 0);
        const boxHeight = Math.min(spanned, y - MARGIN + 0.01);
        if (options.gridLines || isHeader) {
          page.drawRectangle({
            x: offsets[c],
            y: y - boxHeight,
            width,
            height: boxHeight,
            ...(isHeader ? { color: rgb(0.91, 0.92, 0.93) } : {}),
            ...(options.gridLines ? { borderColor: grid, borderWidth: 0.5 } : {}),
          });
        }
        const visible = Math.floor((boxHeight - 2 * padding + 0.5) / (size * LINE));
        lines[c].slice(0, Math.max(1, visible)).forEach((line, i) => {
          if (!line) return;
          const x = cell.isNumber
            ? offsets[c] + width - padding - font.widthOfTextAtSize(line, size)
            : offsets[c] + padding;
          page.drawText(line, { x, y: y - padding - size * (0.95 + i * LINE), size, font, color: ink });
        });
      });
      y -= height;
    };

    for (let r = 0; r < sheet.rows.length; r++) {
      if (y - layout[r].height < MARGIN - 0.01) {
        page = doc.addPage([pageWidth, pageHeight]);
        y = pageHeight - MARGIN;
        // Başlık satırı her sayfada yinelenir
        if (options.headerRow && r > 0 && layout[0].height < pageHeight / 4) drawRow(0);
      }
      drawRow(r);
      doneRows++;
      if (doneRows % 200 === 0) {
        onProgress(Math.round((doneRows / totalRows) * 100));
        await new Promise((resolve) => setTimeout(resolve));
      }
    }
  }
  const bytes = await doc.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}

export function createSample(): File {
  const rows: (string | number)[][] = [
    [t('Ürün'), t('Açıklama'), t('Adet'), t('Fiyat')],
    [t('Çay bardağı'), t('Altılı, ince belli cam bardak takımı'), 12, 249.9],
    [t('Kahve değirmeni'), t('El yapımı pirinç, ağaç kutulu'), 3, 1150],
    [t('Işıldak'), t('Şarjlı, su geçirmez kamp ışıldağı'), 8, 480.5],
  ];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), t('Liste'));
  const data = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new File([data], t('ornek_tablo.xlsx'));
}
