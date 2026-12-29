import { bakeAutofit } from './autofit';
import { keepEquations } from './equations';

const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const SLIDE = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const EMU_PER_POINT = 12700;
/** Dosyada yazmıyorsa: hücre kenar boşlukları (EMU) ve yazı boyu (punto) */
const DEFAULT_MARGIN = { top: 45720, bottom: 45720, left: 91440, right: 91440 };
const DEFAULT_SIZE = 18;
const LINE_HEIGHT = 1.2;

const all = (parent: Element, name: string) => [...parent.getElementsByTagNameNS(DRAWING, name)];
const child = (parent: Element, name: string) => [...parent.children].find((item) => item.localName === name);

function cellHeight(cell: Element, width: number, canWrap: boolean): number {
  const properties = child(cell, 'tcPr');
  const margin = (attribute: string, fallback: number) => Number(properties?.getAttribute(attribute) ?? fallback);
  const inner = Math.max(1, width - margin('marL', DEFAULT_MARGIN.left) - margin('marR', DEFAULT_MARGIN.right)) / EMU_PER_POINT;
  let height = 0;
  for (const paragraph of all(cell, 'p')) {
    const sizes = [...all(paragraph, 'rPr'), ...all(paragraph, 'endParaRPr')].map((item) => Number(item.getAttribute('sz') ?? DEFAULT_SIZE * 100) / 100);
    const runs = all(paragraph, 'rPr').length;
    // Satırın boyunu yazılar belirler, paragraf sonu yalnızca boş paragrafta sayılır
    const size = Math.max(...(runs > 0 ? sizes.slice(0, runs) : sizes), 0) || DEFAULT_SIZE;
    const length = all(paragraph, 't').reduce((sum, item) => sum + (item.textContent?.length ?? 0), 0);
    const wrapped = canWrap ? Math.max(1, Math.ceil((length * size * 0.5) / inner)) : 1;
    const lines = wrapped + all(paragraph, 'br').length;
    height += lines * size * LINE_HEIGHT * EMU_PER_POINT;
  }
  return height + margin('marT', DEFAULT_MARGIN.top) + margin('marB', DEFAULT_MARGIN.bottom);
}

function fixTable(frame: Element) {
  const table = all(frame, 'tbl')[0];
  const transform = [...frame.children].find((item) => item.namespaceURI === SLIDE && item.localName === 'xfrm');
  const total = Number((transform && child(transform, 'ext'))?.getAttribute('cy') ?? 0);
  if (!table || !total) return;
  const rows = [...table.children].filter((item) => item.localName === 'tr');
  const heights = rows.map((row) => Number(row.getAttribute('h') ?? 0));
  if (heights.reduce((sum, height) => sum + height, 0) >= total * 0.99) return;

  const columns = all(table, 'gridCol').map((item) => Number(item.getAttribute('w') ?? 0));
  const measure = (canWrap: boolean) => rows.map((row, index) => {
    const cells = [...row.children].filter((item) => item.localName === 'tc');
    return cells.reduce((highest, cell, column) => {
      if (cell.hasAttribute('hMerge') || cell.hasAttribute('vMerge') || Number(cell.getAttribute('rowSpan') ?? 1) > 1) return highest;
      const span = Number(cell.getAttribute('gridSpan') ?? 1);
      const width = columns.slice(column, column + span).reduce((sum, value) => sum + value, 0);
      return Math.max(highest, cellHeight(cell, width, canWrap));
    }, heights[index]);
  });
  // Yazı genişliği burada bilinmez: satır kaydırma, ancak onsuz toplam tutmuyorsa hesaba katılır
  const single = measure(false);
  const isEnough = single.reduce((sum, height) => sum + height, 0) >= total * 0.98;
  const needed = isEnough ? single : measure(true);
  // Tahmin payı, yüksekliği dosyada yazandan büyük olan satırlara dağıtılır
  const isGrown = needed.map((height, index) => height > heights[index]);
  const grown = needed.reduce((sum, height, index) => sum + (isGrown[index] ? height : 0), 0);
  const fixed = needed.reduce((sum, height, index) => sum + (isGrown[index] ? 0 : height), 0);
  const scale = grown > 0 ? (total - fixed) / grown : 0;
  if (scale <= 0) return;
  rows.forEach((row, index) => {
    row.setAttribute('h', String(Math.round(isGrown[index] ? Math.max(heights[index], needed[index] * scale) : needed[index])));
  });
}

/** "Stil yok" tabloları; diğer hazır stillerin hepsinde başlık satırı kalındır */
const PLAIN_STYLES = ['{2D5ABB26-0587-4C30-8999-92F81FD0307C}', '{5940675A-B579-460E-94D1-54222C63F5DA}'];

/** Hazır tablo stilinin tanımı dosyada yoksa LibreOffice renkleri bilir ama başlığı kalın yazmaz. */
function boldHeader(table: Element, tableStyles: string) {
  const properties = child(table, 'tblPr');
  const style = properties && child(properties, 'tableStyleId')?.textContent;
  if (!style || properties.getAttribute('firstRow') !== '1') return;
  if (PLAIN_STYLES.includes(style) || tableStyles.includes(`styleId="${style}"`)) return;
  const header = child(table, 'tr');
  for (const run of header ? all(header, 'r') : []) {
    let mark = child(run, 'rPr');
    if (!mark) {
      mark = run.ownerDocument.createElementNS(DRAWING, 'a:rPr');
      run.insertBefore(mark, run.firstChild);
    }
    if (!mark.hasAttribute('b')) mark.setAttribute('b', '1');
  }
}

/**
 * LibreOffice bağlantı oklarının yolunu kendisi çizer; eğri ve köşeli oklar düzleşebilir.
 * Sıradan şekle çevrilince dosyada yazan biçim aynen kullanılır. Düz oklar zaten doğrudur.
 */
function freezeConnector(connector: Element) {
  const geometry = connector.getElementsByTagNameNS(DRAWING, 'prstGeom')[0]?.getAttribute('prst') ?? '';
  if (!/^(curved|bent)Connector/.test(geometry)) return;
  const xml = connector.ownerDocument;
  const shape = xml.createElementNS(SLIDE, 'p:sp');
  const names = xml.createElementNS(SLIDE, 'p:nvSpPr');
  const own = child(connector, 'nvCxnSpPr');
  const [identity, extra] = [own && child(own, 'cNvPr'), own && child(own, 'nvPr')];
  if (!identity) return;
  names.append(identity, xml.createElementNS(SLIDE, 'p:cNvSpPr'), extra ?? xml.createElementNS(SLIDE, 'p:nvPr'));
  shape.append(names, ...[...connector.children].filter((item) => item !== own));
  connector.replaceWith(shape);
}

/**
 * PowerPoint'in dosyaya yazdığı ama LibreOffice'in kullanmadığı bilgileri belgeye işler:
 * sığdırma oranı (`autofit.ts`), formüller (`equations.ts`), tablo boyu, tablo başlığı ve bağlantı oklarının yolu.
 *
 * Tablo: yazıya göre büyüyen satırın yüksekliği dosyada küçük (hatta 0), tablonun gerçek boyu
 * ise çerçevededir. LibreOffice çerçeveye bakmaz: tablo kısalır, üstündeki oklar kaymış görünür.
 */
export async function fixSlides(file: File): Promise<File> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const pages = new Map<string, Promise<Document>>();
  const open = (path: string) => {
    const page =
      pages.get(path) ??
      (zip.file(path)?.async('string') ?? Promise.reject(new Error(path))).then((text) =>
        new DOMParser().parseFromString(text, 'application/xml')
      );
    pages.set(path, page);
    return page;
  };
  /** Slaytın düzeni, düzenin asıl slaytı */
  const parentOf = async (path: string, folder: string) => {
    const relations = await zip.file(path.replace(/([^/]+)$/, '_rels/$1.rels'))?.async('string');
    const name = relations && new RegExp(`${folder}/([^"/]+\\.xml)"`).exec(relations)?.[1];
    return name ? `ppt/${folder}/${name}` : undefined;
  };

  const tableStyles = (await zip.file('ppt/tableStyles.xml')?.async('string')) ?? '';
  for (const part of zip.file(/^ppt\/slides\/slide\d+\.xml$/)) {
    const text = await part.async('string');
    const hasFit = text.includes('<a:normAutofit');
    if (!hasFit && !/<a:tbl>|<p:cxnSp>|<a14:m\b/.test(text)) continue;
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    if (text.includes('<a14:m')) {
      const relations = (await zip.file(part.name.replace(/([^/]+)$/, '_rels/$1.rels'))?.async('string')) ?? '';
      const targets = [...new DOMParser().parseFromString(relations, 'application/xml').getElementsByTagName('Relationship')];
      keepEquations(xml, (id) => {
        const target = targets.find((item) => item.getAttribute('Id') === id)?.getAttribute('Target') ?? '';
        return zip.file(target.replace(/^\.\.\//, 'ppt/').replace(/^\//, '')) !== null;
      });
    }
    if (hasFit) {
      const layout = await parentOf(part.name, 'slideLayouts');
      const master = layout && (await parentOf(layout, 'slideMasters'));
      bakeAutofit(xml, await Promise.all([layout, master].filter((path) => path !== undefined).map(open)));
    }
    [...xml.getElementsByTagNameNS(SLIDE, 'graphicFrame')].forEach(fixTable);
    [...xml.getElementsByTagNameNS(DRAWING, 'tbl')].forEach((table) => boldHeader(table, tableStyles));
    [...xml.getElementsByTagNameNS(SLIDE, 'cxnSp')].forEach(freezeConnector);
    zip.file(part.name, new XMLSerializer().serializeToString(xml));
  }
  // Slaytta oran yazmıyorsa küçültme gerekmemiştir; düzenden gelen "sığdır" da kapatılır
  for (const part of zip.file(/^ppt\/(slideLayouts|slideMasters)\/[^/]+\.xml$/)) {
    const text = await part.async('string');
    if (text.includes('<a:normAutofit')) {
      zip.file(part.name, text.replace(/<a:normAutofit[^>]*\/>/g, '<a:noAutofit/>'));
    }
  }
  return new File([await zip.generateAsync({ type: 'blob' })], file.name);
}
