import type JSZipFiles from 'jszip';
import * as XLSX from 'xlsx';
import { isEnglish } from '../../../i18n';
import type { PdfOptions } from './types';
import { displayText } from './utils';

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** Dikey A4'e okunur boyda sığan genişlik, piksel */
const PORTRAIT_WIDTH = 760;
const DEFAULT_COLUMN = 9.14;

/** worksheet içindeki sıra şemada sabittir, yanlış yere konan öğe dosyayı bozar */
const AFTER_SHEET_PR = ['dimension', 'sheetViews', 'sheetFormatPr', 'cols', 'sheetData'];
const AFTER_PRINT_OPTIONS = ['pageMargins', 'pageSetup', 'headerFooter', 'rowBreaks', 'colBreaks', 'customProperties',
  'cellWatches', 'ignoredErrors', 'smartTags', 'drawing', 'legacyDrawing', 'legacyDrawingHF', 'drawingHF', 'picture',
  'oleObjects', 'controls', 'webPublishItems', 'tableParts', 'extLst'];
const AFTER_DEFINED_NAMES = ['calcPr', 'oleSize', 'customWorkbookViews', 'pivotCaches', 'smartTagPr', 'smartTagTypes',
  'webPublishing', 'fileRecoveryPr', 'webPublishObjects', 'extLst'];

function child(parent: Element, name: string): Element | undefined {
  return [...parent.children].find((item) => item.localName === name);
}

function ensure(parent: Element, name: string, followers: string[]): Element {
  const existing = child(parent, name);
  if (existing) return existing;
  const created = parent.ownerDocument.createElementNS(MAIN, name);
  parent.insertBefore(created, [...parent.children].find((item) => followers.includes(item.localName)) ?? null);
  return created;
}

const columnNumber = (letters: string) => [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0);

function contentWidth(sheet: Element): number {
  let last = 0;
  for (const cell of sheet.getElementsByTagNameNS(MAIN, 'c')) {
    if (cell.firstElementChild) last = Math.max(last, columnNumber(/^[A-Z]+/.exec(cell.getAttribute('r') ?? '')?.[0] ?? ''));
  }
  const widths = new Array<number>(last).fill(DEFAULT_COLUMN);
  for (const col of child(sheet, 'cols')?.children ?? []) {
    const width = col.getAttribute('hidden') === '1' ? 0 : Number(col.getAttribute('width') ?? DEFAULT_COLUMN);
    for (let i = Number(col.getAttribute('min')); i <= Math.min(last, Number(col.getAttribute('max'))); i++) widths[i - 1] = width;
  }
  return widths.reduce((sum, width) => sum + width * 7, 0);
}

/** Çok büyük tabloda her sayıya ayrı biçim yazmak motoru yavaşlatır; kalanı İngilizce biçimle çıkar */
const MAX_FORMATS = 20_000;

/**
 * Motor yalnızca İngilizce sayı ve ay adı bilir. 12,000.00 yerine Excel'de görünen 12.000,00
 * çıksın diye görünen metin hücrenin biçimine yazılır; değer sayı kaldığı için hizalama ve
 * grafikler değişmez.
 */
function turkishNumbers(styles: Document) {
  const root = styles.documentElement;
  const formats = ensure(root, 'numFmts', ['fonts', 'fills', 'borders', 'cellStyleXfs', 'cellXfs', 'cellStyles', 'dxfs', 'tableStyles', 'colors', 'extLst']);
  const cellFormats = child(root, 'cellXfs');
  const originals = [...(cellFormats?.children ?? [])];
  let formatId = Math.max(200, ...[...formats.children].map((item) => Number(item.getAttribute('numFmtId')) + 1));
  let styleCount = originals.length;
  const known = new Map<string, string>();

  const apply = (sheet: Element, source: XLSX.WorkSheet) => {
    for (const cell of sheet.getElementsByTagNameNS(MAIN, 'c')) {
      if ((cell.getAttribute('t') ?? 'n') !== 'n') continue;
      const value = source[cell.getAttribute('r') ?? ''] as XLSX.CellObject | undefined;
      if (value?.t !== 'n' || typeof value.v !== 'number') continue;
      const text = displayText(value);
      if (!text || text === String(value.w ?? value.v).trim() || /["\\]/.test(text)) continue;
      // "[Red]-#,##0" gibi eksi sayıyı renklendiren bölümün rengi korunur
      const sections = String(value.z ?? '').split(';');
      const color = /\[(?:Black|Blue|Cyan|Green|Magenta|Red|White|Yellow|Color ?\d+)\]/i.exec((value.v < 0 && sections[1]) || sections[0])?.[0] ?? '';
      const style = cell.getAttribute('s') ?? '0';
      const code = `${color}"${text}"`;
      const key = `${style}|${code}`;
      let id = known.get(key);
      if (!id) {
        const original = originals[Number(style)];
        if (!original || known.size >= MAX_FORMATS) continue;
        // İki bölümlü biçim: eksi sayıya motorun kendi eksisi eklenmesin
        const format = styles.createElementNS(MAIN, 'numFmt');
        format.setAttribute('numFmtId', String(formatId));
        format.setAttribute('formatCode', `${code};${code};${code}`);
        formats.append(format);
        const copy = original.cloneNode(true) as Element;
        copy.setAttribute('numFmtId', String(formatId++));
        copy.setAttribute('applyNumberFormat', '1');
        cellFormats?.append(copy);
        id = String(styleCount++);
        known.set(key, id);
      }
      cell.setAttribute('s', id);
    }
  };
  const finish = () => {
    formats.setAttribute('count', String(formats.children.length));
    cellFormats?.setAttribute('count', String(styleCount));
  };
  return { apply, finish };
}

const AFTER_FORMAT = ['spPr', 'txPr', 'dLblPos', 'showLegendKey', 'majorTickMark', 'minorTickMark', 'tickLblPos', 'crossAx'];

/** Grafik ekseni ve etiketleri hücrenin tek değere özel biçimini alırsa hepsinde aynı sayı yazar; asıl biçim elle verilir */
function unlinkFormats(chart: Document, book: XLSX.WorkBook) {
  const formatOf = (tags: string[]) => {
    for (const tag of tags) {
      for (const data of chart.getElementsByTagNameNS('*', tag)) {
        const reference = data.getElementsByTagNameNS('*', 'f')[0]?.textContent ?? '';
        const [, name, cell] = /^'?(.+?)'?!\$?([A-Z]+\$?\d+)/.exec(reference) ?? [];
        const source = book.Sheets[name?.replaceAll("''", "'") ?? '']?.[cell?.replace('$', '') ?? ''] as XLSX.CellObject | undefined;
        if (source?.t === 'n') return String(source.z ?? 'General');
      }
    }
    return undefined;
  };
  const values = formatOf(['val', 'yVal']);
  const categories = formatOf(['cat', 'xVal']);
  for (const [tag, format] of [['valAx', values], ['dLbls', values], ['catAx', categories], ['dateAx', categories]] as const) {
    if (!format) continue;
    for (const parent of chart.getElementsByTagNameNS('*', tag)) {
      let item = child(parent, 'numFmt');
      if (item?.getAttribute('sourceLinked') === '0' || (tag === 'dLbls' && child(parent, 'delete'))) continue;
      if (!item) {
        item = chart.createElementNS(parent.namespaceURI, 'c:numFmt');
        parent.insertBefore(item, [...parent.children].find((next) => AFTER_FORMAT.includes(next.localName)) ?? null);
      }
      item.setAttribute('formatCode', format);
      item.setAttribute('sourceLinked', '0');
    }
  }
}

/** Excel'in kaydetmediği dosyada formüllerin sonucu yoktur; bir kısmı Türkçe bir kısmı İngilizce yazılmasın */
async function hasAllResults(zip: JSZipFiles): Promise<boolean> {
  for (const part of zip.file(/^xl\/worksheets\/[^/]+\.xml$/)) {
    if (/<\/f>\s*(?:<v\s*\/>|<v>\s*<\/v>|<\/c>)/.test(await part.async('string'))) return false;
  }
  return true;
}

/**
 * Sayfa ayarlarını dosyanın kendisine yazar, gerisine dokunmaz: grafik, renk ve biçimler
 * olduğu gibi kalır. `chosen` PDF'e girecek sayfaların adlarıdır.
 */
export async function applyLayout(file: Blob, chosen: string[], options: PdfOptions): Promise<File> {
  const { default: JSZip } = await import('jszip');
  const data = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(data);
  const parse = async (path: string) => {
    const part = zip.file(path);
    if (!part) throw new Error(path);
    return new DOMParser().parseFromString(await part.async('string'), 'application/xml');
  };
  const save = (path: string, xml: Document) => zip.file(path, new XMLSerializer().serializeToString(xml));

  const workbookPath = 'xl/workbook.xml';
  const workbook = await parse(workbookPath);
  const relations = await parse('xl/_rels/workbook.xml.rels');
  const targets = new Map([...relations.documentElement.children].map((item) => [item.getAttribute('Id'), item.getAttribute('Target') ?? '']));
  const root = workbook.documentElement;
  const sheets = [...(child(root, 'sheets')?.children ?? [])];

  const stylesPath = 'xl/styles.xml';
  const book = !isEnglish() && zip.file(stylesPath) ? XLSX.read(data, { type: 'array', cellNF: true }) : undefined;
  const styles = book && (await hasAllResults(zip)) ? await parse(stylesPath) : undefined;
  const numbers = styles && turkishNumbers(styles);

  for (const [index, entry] of sheets.entries()) {
    const name = entry.getAttribute('name') ?? '';
    if (!chosen.includes(name)) {
      entry.setAttribute('state', 'hidden');
      continue;
    }
    entry.removeAttribute('state');
    const target = targets.get(entry.getAttributeNS(REL, 'id')) ?? '';
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    if (!path.includes('worksheets/')) continue; // Grafik sayfası
    const xml = await parse(path);
    const sheet = xml.documentElement;

    const setup = ensure(sheet, 'pageSetup', AFTER_PRINT_OPTIONS.slice(2));
    if (options.orientation !== 'auto') setup.setAttribute('orientation', options.orientation);
    else if (contentWidth(sheet) > PORTRAIT_WIDTH) setup.setAttribute('orientation', 'landscape');
    if (options.fitWidth) {
      const properties = ensure(sheet, 'sheetPr', AFTER_SHEET_PR);
      ensure(properties, 'pageSetUpPr', []).setAttribute('fitToPage', '1');
      setup.setAttribute('fitToWidth', '1');
      setup.setAttribute('fitToHeight', '0');
      setup.removeAttribute('scale');
    }
    // Dosyada yazılı kâğıt boyu korunur, yoksa Letter yerine A4
    if (!setup.hasAttribute('paperSize')) setup.setAttribute('paperSize', '9');
    if (options.gridLines) {
      const print = ensure(sheet, 'printOptions', AFTER_PRINT_OPTIONS);
      print.setAttribute('gridLines', '1');
      print.setAttribute('gridLinesSet', '1');
    }
    if (book?.Sheets[name]) numbers?.apply(sheet, book.Sheets[name]);
    save(path, xml);

    if (options.headerRow) {
      const names = ensure(root, 'definedNames', AFTER_DEFINED_NAMES);
      const isSet = [...names.children].some(
        (item) => item.getAttribute('name') === '_xlnm.Print_Titles' && item.getAttribute('localSheetId') === String(index)
      );
      if (!isSet) {
        const title = workbook.createElementNS(MAIN, 'definedName');
        title.setAttribute('name', '_xlnm.Print_Titles');
        title.setAttribute('localSheetId', String(index));
        title.textContent = `'${name.replaceAll("'", "''")}'!$1:$1`;
        names.append(title);
      }
    }
  }

  if (styles && book) {
    numbers?.finish();
    save(stylesPath, styles);
    for (const path of Object.keys(zip.files).filter((item) => /^xl\/charts\/chart[^/]*\.xml$/.test(item))) {
      const chart = await parse(path);
      unlinkFormats(chart, book);
      save(path, chart);
    }
  }

  // Açılışta seçili sayfa gizli kalamaz
  const first = sheets.findIndex((entry) => chosen.includes(entry.getAttribute('name') ?? ''));
  const view = child(root, 'bookViews')?.firstElementChild;
  view?.setAttribute('activeTab', String(Math.max(0, first)));
  view?.removeAttribute('firstSheet');
  save(workbookPath, workbook);
  return new File([await zip.generateAsync({ type: 'blob' })], 'tablo.xlsx');
}
