import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { TableDataset, TableRow, TableCell } from './types';
import { t, isEnglish } from '../../../i18n';

const SAMPLE_TR: TableDataset = {
  columns: ['ID', 'Ad Soyad', 'Departman', 'Şehir', 'Maaş', 'Durum', 'Başlangıç'],
  rows: [
    { ID: 101, 'Ad Soyad': 'Zeynep Kaya', Departman: 'Yazılım', Şehir: 'İstanbul', Maaş: 85000, Durum: 'Aktif', Başlangıç: '2021-03-15' },
    { ID: 102, 'Ad Soyad': 'Ahmet Yılmaz', Departman: 'Tasarım', Şehir: 'Ankara', Maaş: 68000, Durum: 'Aktif', Başlangıç: '2022-01-10' },
    { ID: 103, 'Ad Soyad': 'Elif Demir', Departman: 'Pazarlama', Şehir: 'İzmir', Maaş: 62000, Durum: 'İzinde', Başlangıç: '2020-07-01' },
    { ID: 104, 'Ad Soyad': 'Mehmet Çelik', Departman: 'Yazılım', Şehir: 'Bursa', Maaş: 92000, Durum: 'Aktif', Başlangıç: '2019-11-20' },
    { ID: 105, 'Ad Soyad': 'Selin Öztürk', Departman: 'Ürün Yönetimi', Şehir: 'İstanbul', Maaş: 88000, Durum: 'Aktif', Başlangıç: '2021-09-05' },
    { ID: 106, 'Ad Soyad': 'Burak Şahin', Departman: 'Satış', Şehir: 'Antalya', Maaş: 58000, Durum: 'Ayrıldı', Başlangıç: '2023-02-14' },
    { ID: 107, 'Ad Soyad': 'Deniz Aydın', Departman: 'İnsan Kaynakları', Şehir: 'Ankara', Maaş: 64000, Durum: 'Aktif', Başlangıç: '2022-06-18' },
    { ID: 108, 'Ad Soyad': 'Can Aksoy', Departman: 'Yazılım', Şehir: 'Eskişehir', Maaş: 78000, Durum: 'Aktif', Başlangıç: '2023-04-01' },
    { ID: 109, 'Ad Soyad': 'Büşra Yıldız', Departman: 'Finans', Şehir: 'İstanbul', Maaş: 74000, Durum: 'Aktif', Başlangıç: '2021-12-01' },
    { ID: 110, 'Ad Soyad': 'Emre Arslan', Departman: 'Yazılım', Şehir: 'İzmir', Maaş: 82000, Durum: 'Aktif', Başlangıç: '2022-08-15' },
    { ID: 111, 'Ad Soyad': 'Gamze Doğan', Departman: 'Tasarım', Şehir: 'İstanbul', Maaş: 71000, Durum: 'İzinde', Başlangıç: '2021-05-12' },
    { ID: 112, 'Ad Soyad': 'Oğuzhan Koç', Departman: 'Destek', Şehir: 'Bursa', Maaş: 54000, Durum: 'Aktif', Başlangıç: '2023-10-01' },
    { ID: 113, 'Ad Soyad': 'Pelin Vural', Departman: 'Yazılım', Şehir: 'İstanbul', Maaş: 89000, Durum: 'Aktif', Başlangıç: '2020-09-01' },
    { ID: 114, 'Ad Soyad': 'Kerem Güneş', Departman: 'Pazarlama', Şehir: 'Ankara', Maaş: 63000, Durum: 'Aktif', Başlangıç: '2022-11-15' },
    { ID: 115, 'Ad Soyad': 'Hazal Eren', Departman: 'Yazılım', Şehir: 'Kocaeli', Maaş: 81000, Durum: 'Aktif', Başlangıç: '2023-01-20' },
  ],
  fileName: 'calisan_listesi_2026.csv',
  sourceType: 'sample',
};

const SAMPLE_EN: TableDataset = {
  columns: ['ID', 'Name', 'Department', 'City', 'Salary', 'Status', 'Started'],
  rows: [
    { ID: 101, Name: 'Zeynep Kaya', Department: 'Engineering', City: 'Istanbul', Salary: 85000, Status: 'Active', Started: '2021-03-15' },
    { ID: 102, Name: 'Ahmet Yılmaz', Department: 'Design', City: 'Ankara', Salary: 68000, Status: 'Active', Started: '2022-01-10' },
    { ID: 103, Name: 'Elif Demir', Department: 'Marketing', City: 'Izmir', Salary: 62000, Status: 'On leave', Started: '2020-07-01' },
    { ID: 104, Name: 'Mehmet Çelik', Department: 'Engineering', City: 'Bursa', Salary: 92000, Status: 'Active', Started: '2019-11-20' },
    { ID: 105, Name: 'Selin Öztürk', Department: 'Product', City: 'Istanbul', Salary: 88000, Status: 'Active', Started: '2021-09-05' },
    { ID: 106, Name: 'Burak Şahin', Department: 'Sales', City: 'Antalya', Salary: 58000, Status: 'Left', Started: '2023-02-14' },
    { ID: 107, Name: 'Deniz Aydın', Department: 'People', City: 'Ankara', Salary: 64000, Status: 'Active', Started: '2022-06-18' },
    { ID: 108, Name: 'Can Aksoy', Department: 'Engineering', City: 'Eskisehir', Salary: 78000, Status: 'Active', Started: '2023-04-01' },
    { ID: 109, Name: 'Büşra Yıldız', Department: 'Finance', City: 'Istanbul', Salary: 74000, Status: 'Active', Started: '2021-12-01' },
    { ID: 110, Name: 'Emre Arslan', Department: 'Engineering', City: 'Izmir', Salary: 82000, Status: 'Active', Started: '2022-08-15' },
    { ID: 111, Name: 'Gamze Doğan', Department: 'Design', City: 'Istanbul', Salary: 71000, Status: 'On leave', Started: '2021-05-12' },
    { ID: 112, Name: 'Oğuzhan Koç', Department: 'Support', City: 'Bursa', Salary: 54000, Status: 'Active', Started: '2023-10-01' },
    { ID: 113, Name: 'Pelin Vural', Department: 'Engineering', City: 'Istanbul', Salary: 89000, Status: 'Active', Started: '2020-09-01' },
    { ID: 114, Name: 'Kerem Güneş', Department: 'Marketing', City: 'Ankara', Salary: 63000, Status: 'Active', Started: '2022-11-15' },
    { ID: 115, Name: 'Hazal Eren', Department: 'Engineering', City: 'Kocaeli', Salary: 81000, Status: 'Active', Started: '2023-01-20' },
  ],
  fileName: 'employee_list_2026.csv',
  sourceType: 'sample',
};

export const sampleDataset = () => (isEnglish() ? SAMPLE_EN : SAMPLE_TR);

const toCell = (value: unknown): TableCell => {
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return value as TableCell;
};

/**
 * Yalnızca yazılışı değişmeden sayıya dönebilen değerler sayı olur. Telefon (0532…),
 * T.C. kimlik ve "850.50" gibi değerler dosyada nasılsa öyle kalır.
 */
const toNumber = (text: string): string | number => {
  if (!/^-?\d{1,15}(\.\d+)?$/.test(text)) return text;
  const value = Number(text);
  return String(value) === text ? value : text;
};

/**
 * Parse CSV text using PapaParse
 */
export function parseCsv(text: string, fileName?: string): TableDataset {
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
    transformHeader: (header) => header.trim(),
  });

  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(result.errors[0]?.message || t('CSV dosyası okunamadı.'));
  }

  const columns = result.meta.fields && result.meta.fields.length > 0
    ? result.meta.fields
    : result.data.length > 0
    ? Object.keys(result.data[0])
    : [];

  const rows: TableRow[] = result.data.map((item) => {
    const row: TableRow = {};
    for (const col of columns) {
      const val = item[col];
      row[col] = typeof val === 'string' ? toNumber(val.trim()) : toCell(val);
    }
    return row;
  });

  return {
    columns,
    rows,
    fileName: fileName || 'veri.csv',
    sourceType: 'csv',
  };
}

/** Excel tarihi 46027 gibi bir sayı olarak saklar; tarih ve yüzdeler ekranda göründüğü gibi alınır. */
function showAsWritten(worksheet: XLSX.WorkSheet): void {
  for (const [address, cell] of Object.entries(worksheet) as [string, XLSX.CellObject][]) {
    if (address.startsWith('!') || cell.t !== 'n' || typeof cell.v !== 'number' || !cell.z) continue;
    const format = String(cell.z);
    if (XLSX.SSF.is_date(format)) {
      const { y, m, d, H, M } = XLSX.SSF.parse_date_code(cell.v) as { y: number; m: number; d: number; H: number; M: number };
      const two = (value: number) => String(value).padStart(2, '0');
      const day = isEnglish() ? `${y}-${two(m)}-${two(d)}` : `${two(d)}.${two(m)}.${y}`;
      const time = `${two(H)}:${two(M)}`;
      cell.v = cell.v < 1 ? time : H || M ? `${day} ${time}` : day;
      cell.t = 's';
    } else if (format.includes('%') && cell.w) {
      cell.v = cell.w.trim();
      cell.t = 's';
    }
  }
}

/** Tablonun üstündeki tek hücrelik başlıkları atlar, sütun adlarının olduğu satırı bulur. */
function headerRow(worksheet: XLSX.WorkSheet): number {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, blankrows: true }).slice(0, 20);
  const counts = rows.map((row) => row.filter((value) => value !== undefined && value !== '').length);
  const most = Math.max(0, ...counts);
  const start = worksheet['!ref'] ? XLSX.utils.decode_range(worksheet['!ref']).s.r : 0;
  return start + Math.max(0, counts.findIndex((count) => count >= Math.max(1, most * 0.6)));
}

/**
 * Parse Excel file (xlsx, xls) using SheetJS
 */
export function parseExcel(buffer: ArrayBuffer, fileName?: string, sheet?: string): TableDataset {
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true });
  const filled = workbook.SheetNames.filter((name) => workbook.Sheets[name]['!ref']);
  const firstSheetName = sheet ?? filled[0] ?? workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error(t('Excel dosyasında çalışma sayfası bulunamadı.'));
  }

  const worksheet = workbook.Sheets[firstSheetName];
  showAsWritten(worksheet);
  const rawData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '', range: headerRow(worksheet) });

  if (rawData.length === 0) {
    throw new Error(t('Seçilen Excel sayfası boş.'));
  }

  const columnSet = new Set<string>();
  for (const item of rawData) {
    for (const key of Object.keys(item)) {
      columnSet.add(key);
    }
  }

  const columns = Array.from(columnSet);
  const rows: TableRow[] = rawData.map((item) => {
    const row: TableRow = {};
    for (const col of columns) {
      const val = item[col];
      row[col] = toCell(val);
    }
    return row;
  });

  return {
    columns,
    rows,
    sheets: filled,
    sheet: firstSheetName,
    fileName: fileName || 'tablo.xlsx',
    sourceType: 'excel',
  };
}

/**
 * Parse JSON string into tabular dataset
 */
export function parseJsonTable(text: string, fileName?: string): TableDataset {
  // 15 haneden uzun numaralar sayıya çevrilirse son haneleri değişir, metin kalır
  const parsed = JSON.parse(text.replace(/("(?:[^"\\]|\\.)*")|-?\d{16,}(?![\d.eE])/g, (match, quoted) => (quoted ? match : `"${match}"`)));

  let rawList: Record<string, unknown>[] = [];

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      throw new Error(t('JSON dizisi boş.'));
    }
    // If array of objects
    if (typeof parsed[0] === 'object' && parsed[0] !== null && !Array.isArray(parsed[0])) {
      rawList = parsed as Record<string, unknown>[];
    } else if (Array.isArray(parsed[0])) {
      // Array of arrays (first row header, remaining rows data)
      const headers = (parsed[0] as unknown[]).map(String);
      const rows: TableRow[] = [];
      for (let i = 1; i < parsed.length; i++) {
        const rowArr = parsed[i] as unknown[];
        const rowObj: TableRow = {};
        for (let j = 0; j < headers.length; j++) {
          const val = rowArr[j];
          rowObj[headers[j]] = toCell(val);
        }
        rows.push(rowObj);
      }
      return {
        columns: headers,
        rows,
        fileName: fileName || 'veri.json',
        sourceType: 'json',
      };
    } else {
      // Array of primitives
      rawList = parsed.map((v, i) => ({ Index: i + 1, Value: v as TableCell }));
    }
  } else if (typeof parsed === 'object' && parsed !== null) {
    // Check if there is an array property inside (like { data: [...], items: [...] })
    const arrayKey = Object.keys(parsed).find((k) => Array.isArray((parsed as Record<string, unknown>)[k]));
    if (arrayKey && Array.isArray((parsed as Record<string, unknown>)[arrayKey])) {
      const arr = (parsed as Record<string, unknown>)[arrayKey] as unknown[];
      if (arr.length > 0 && typeof arr[0] === 'object' && arr[0] !== null) {
        rawList = arr as Record<string, unknown>[];
      }
    } else {
      // Single object: convert to 1-row table
      rawList = [parsed as Record<string, unknown>];
    }
  } else {
    throw new Error(t('JSON verisi bir dizi veya nesne olmalıdır.'));
  }

  const columnSet = new Set<string>();
  for (const item of rawList) {
    for (const key of Object.keys(item)) {
      columnSet.add(key);
    }
  }

  const columns = Array.from(columnSet);
  const rows: TableRow[] = rawList.map((item) => {
    const row: TableRow = {};
    for (const col of columns) {
      const val = item[col];
      row[col] = toCell(val);
    }
    return row;
  });

  return {
    columns,
    rows,
    fileName: fileName || 'veri.json',
    sourceType: 'json',
  };
}

/**
 * Export table data to CSV format
 */
export function exportToCsv(columns: string[], rows: TableRow[]): string {
  // Türkçe Excel sütunları noktalı virgülle, ondalığı virgülle ayırır; başa konan işaret Türkçe harfleri korur
  const isTurkish = !isEnglish();
  const data = rows.map((r) =>
    columns.map((col) => (isTurkish && typeof r[col] === 'number' ? String(r[col]).replace('.', ',') : r[col] ?? ''))
  );
  return `\ufeff${Papa.unparse({ fields: columns, data }, { delimiter: isTurkish ? ';' : ',' })}`;
}

export function exportToExcel(columns: string[], rows: TableRow[]): Blob {
  const sheet = XLSX.utils.aoa_to_sheet([columns, ...rows.map((row) => columns.map((col) => row[col] ?? ''))]);
  sheet['!cols'] = columns.map((col) => ({
    wch: Math.min(50, Math.max(col.length, ...rows.slice(0, 200).map((row) => String(row[col] ?? '').length)) + 2),
  }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, t('Tablo'));
  return new Blob([XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/** Aramada İ/i, I/ı ve büyük-küçük harf farkı gözetilmez */
export const foldText = (value: unknown) => String(value).replace(/[İIı]/g, 'i').toLowerCase();

/** "9.805,50 TL" gibi yazılmış tutarlar da sayı gibi sıralansın */
export function sortValue(value: TableCell): number | undefined {
  if (typeof value === 'number') return value;
  const text = String(value).replace(/\s*(TL|₺|\$|€|%)\s*/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$|^-?\d+,\d+$/.test(text)) return Number(text.replaceAll('.', '').replace(',', '.'));
  if (/^-?\d{1,15}(\.\d+)?$/.test(text)) return Number(text);
  const date = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(text);
  return date ? Number(date[3]) * 10000 + Number(date[2]) * 100 + Number(date[1]) : undefined;
}

/**
 * Export table data to JSON format
 */
export function exportToJson(rows: TableRow[]): string {
  return JSON.stringify(rows, null, 2);
}

/**
 * Export table data to TSV for clipboard copy
 */
export function exportToTsv(columns: string[], rows: TableRow[]): string {
  const headerLine = columns.join('\t');
  const rowLines = rows.map((r) =>
    columns
      .map((col) => {
        const val = r[col];
        if (val === null || val === undefined) return '';
        return String(val).replace(/\t/g, ' ').replace(/\n/g, ' ');
      })
      .join('\t')
  );
  return [headerLine, ...rowLines].join('\n');
}
