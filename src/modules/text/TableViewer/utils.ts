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

/**
 * Parse CSV text using PapaParse
 */
export function parseCsv(text: string, fileName?: string): TableDataset {
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: true,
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
      row[col] = (val === undefined || val === null) ? '' : (val as TableCell);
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

/**
 * Parse Excel file (xlsx, xls) using SheetJS
 */
export function parseExcel(buffer: ArrayBuffer, fileName?: string): TableDataset {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error(t('Excel dosyasında çalışma sayfası bulunamadı.'));
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rawData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });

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
      row[col] = (val === undefined || val === null) ? '' : (val as TableCell);
    }
    return row;
  });

  return {
    columns,
    rows,
    fileName: fileName || 'tablo.xlsx',
    sourceType: 'excel',
  };
}

/**
 * Parse JSON string into tabular dataset
 */
export function parseJsonTable(text: string, fileName?: string): TableDataset {
  const parsed = JSON.parse(text);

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
          rowObj[headers[j]] = (val === undefined || val === null) ? '' : (val as TableCell);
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
      row[col] = (val === undefined || val === null) ? '' : (val as TableCell);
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
  const data = rows.map((r) => columns.map((col) => r[col] ?? ''));
  return Papa.unparse({
    fields: columns,
    data,
  });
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
