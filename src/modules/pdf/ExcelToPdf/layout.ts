import type { PdfOptions } from './types';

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

/**
 * Sayfa ayarlarını dosyanın kendisine yazar, gerisine dokunmaz: grafik, renk ve biçimler
 * olduğu gibi kalır. `chosen` PDF'e girecek sayfaların adlarıdır.
 */
export async function applyLayout(file: Blob, chosen: string[], options: PdfOptions): Promise<File> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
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

  // Açılışta seçili sayfa gizli kalamaz
  const first = sheets.findIndex((entry) => chosen.includes(entry.getAttribute('name') ?? ''));
  const view = child(root, 'bookViews')?.firstElementChild;
  view?.setAttribute('activeTab', String(Math.max(0, first)));
  view?.removeAttribute('firstSheet');
  save(workbookPath, workbook);
  return new File([await zip.generateAsync({ type: 'blob' })], 'tablo.xlsx');
}
