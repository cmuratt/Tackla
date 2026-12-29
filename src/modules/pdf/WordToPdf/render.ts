import JSZip from 'jszip';
import { t } from '../../../i18n';
import { FAMILIES, matchFamily, type FontData } from './fonts';

/** Üst ve alt bilgideki sayfa numarası alanlarının yer tutucuları; değer PDF yazılırken bellidir */
export const PAGE_MARK = '\uE000';
export const TOTAL_MARK = '\uE001';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function markFor(instruction: string): string | null {
  const name = instruction.trim().split(/\s+/)[0]?.toUpperCase();
  return name === 'PAGE' ? PAGE_MARK : name === 'NUMPAGES' ? TOTAL_MARK : null;
}

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML');
  return doc;
}

/** docx-preview varsayılan stili, stili yazılmamış paragrafların yazılarına uygulamıyor; açıkça eklenir. */
function writeDefaultStyle(doc: Document, styleId: string) {
  for (const paragraph of Array.from(doc.getElementsByTagNameNS(W, 'p'))) {
    let props = Array.from(paragraph.children).find((child) => child.namespaceURI === W && child.localName === 'pPr');
    if (!props) {
      props = doc.createElementNS(W, 'w:pPr');
      paragraph.prepend(props);
    }
    if (Array.from(props.children).some((child) => child.localName === 'pStyle')) continue;
    const style = doc.createElementNS(W, 'w:pStyle');
    style.setAttributeNS(W, 'w:val', styleId);
    props.prepend(style);
  }
}

function markPageFields(doc: Document) {
  const fill = (texts: Element[], mark: string) =>
    texts.forEach((text, index) => {
      text.textContent = index === 0 ? mark : '';
    });

  for (const field of Array.from(doc.getElementsByTagNameNS(W, 'fldSimple'))) {
    const mark = markFor(field.getAttributeNS(W, 'instr') ?? '');
    if (mark) fill(Array.from(field.getElementsByTagNameNS(W, 't')), mark);
  }

  let instruction = '';
  let texts: Element[] | null = null;
  for (const node of Array.from(doc.getElementsByTagNameNS(W, '*'))) {
    if (node.localName === 'instrText') instruction += node.textContent;
    else if (node.localName === 't') texts?.push(node);
    else if (node.localName === 'fldChar') {
      const type = node.getAttributeNS(W, 'fldCharType');
      if (type === 'begin') instruction = '';
      else if (type === 'separate') texts = [];
      else if (type === 'end') {
        const mark = markFor(instruction);
        if (mark && texts) fill(texts, mark);
        texts = null;
        instruction = '';
      }
    }
  }
}

async function openDocx(file: File): Promise<Blob> {
  const signature = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (signature[0] === 0xd0 && signature[1] === 0xcf) {
    throw new Error(t('Eski .doc veya parolalı dosyalar açılamıyor. Word’de parolasız .docx olarak kaydedip tekrar deneyin.'));
  }
  try {
    const zip = await JSZip.loadAsync(file);
    if (!zip.file('word/document.xml')) throw new Error('document.xml');
    const styles = await zip.file('word/styles.xml')?.async('string');
    const defaultStyle = Array.from(styles ? parseXml(styles).getElementsByTagNameNS(W, 'style') : []).find(
      (style) => style.getAttributeNS(W, 'type') === 'paragraph' && /^(1|true|on)$/.test(style.getAttributeNS(W, 'default') ?? '')
    );
    const styleId = defaultStyle?.getAttributeNS(W, 'styleId');
    for (const part of zip.file(/^word\/(document|footnotes|endnotes|header\d*|footer\d*)\.xml$/)) {
      const doc = parseXml(await part.async('string'));
      if (styleId) writeDefaultStyle(doc, styleId);
      if (/header|footer/.test(part.name)) markPageFields(doc);
      zip.file(part.name, new XMLSerializer().serializeToString(doc));
    }
    return await zip.generateAsync({ type: 'blob' });
  } catch (err) {
    throw new Error(t('Bu dosya bir Word belgesi (.docx) olarak okunamadı.'), { cause: err });
  }
}

function formatCounter(value: number, style: string): string {
  if (style.endsWith('alpha')) {
    let text = '';
    for (let n = value; n > 0; n = Math.floor((n - 1) / 26)) text = String.fromCharCode(97 + ((n - 1) % 26)) + text;
    return style.startsWith('upper') ? text.toUpperCase() : text;
  }
  if (style.endsWith('roman')) {
    const steps: [number, string][] = [
      [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
      [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
    ];
    let rest = value;
    let text = '';
    for (const [size, letter] of steps) {
      for (; rest >= size; rest -= size) text += letter;
    }
    return style.startsWith('upper') ? text.toUpperCase() : text;
  }
  return style === 'none' ? '' : String(value);
}

/** Wingdings/Symbol madde işaretlerinin Unicode karşılıkları */
const SYMBOLS: Record<string, string> = {
  '\uF0B7': '•', '\uF0A7': '▪', '\uF0D8': '→', '\uF0FC': '•', '\uF076': '◊', '\uF06F': '○', '\uF02D': '-',
};

/** Liste numaraları CSS sayacıyla çizilir ve DOM'dan okunamaz; gerçek yazıya çevrilir. */
function writeListMarkers(root: HTMLElement, view: Window) {
  const counters = new Map<string, number>();
  const pairs = (value: string) =>
    [...value.matchAll(/([\w-]+)\s+(-?\d+)/g)].map(([, name, number]) => [name, Number(number)] as const);
  const markers: { target: HTMLElement; text: string; style: CSSStyleDeclaration }[] = [];

  for (const element of [root.ownerDocument.documentElement, root, ...root.querySelectorAll<HTMLElement>('section, p')]) {
    const style = view.getComputedStyle(element);
    for (const [name, value] of pairs(style.counterReset)) if (!counters.has(name)) counters.set(name, value);
    for (const [name, value] of pairs(style.counterSet)) counters.set(name, value);
    if (element.localName !== 'p') continue;
    const before = view.getComputedStyle(element, '::before');
    if (!before.content || before.content === 'none' || before.content === 'normal') continue;
    for (const [name, step] of pairs(before.counterIncrement)) counters.set(name, (counters.get(name) ?? 0) + step);
    const text = [...before.content.matchAll(/counter\(([\w-]+)(?:,\s*([\w-]+))?\)|"((?:[^"\\]|\\.)*)"/g)]
      .map(([, name, format, literal]) =>
        name ? formatCounter(counters.get(name) ?? 0, format ?? 'decimal') : literal.replace(/\\9 ?/g, '\t').replace(/\\(.)/g, '$1')
      )
      .join('')
      .replace(/[\uF000-\uF0FF]/g, (char) => SYMBOLS[char] ?? '•');
    markers.push({ target: element, text, style: before });
  }

  const hide = root.ownerDocument.createElement('style');
  const spans = markers.map(({ text, style }) => {
    const span = root.ownerDocument.createElement('span');
    span.textContent = text;
    for (const name of ['color', 'font-size', 'font-weight', 'font-style', 'font-family', 'display', 'min-width', 'white-space']) {
      span.style.setProperty(name, style.getPropertyValue(name));
    }
    return span;
  });
  markers.forEach(({ target }, index) => target.prepend(spans[index]));
  hide.textContent = 'p::before { content: none !important; } p { list-style: none !important; }';
  root.ownerDocument.head.append(hide);
}

export interface RenderedDocument {
  body: HTMLElement;
  view: Window;
  dispose: () => void;
}

/** Belgeyi sitenin stillerinden etkilenmeyen gizli bir çerçevede dizer. */
export async function renderDocx(file: File, fonts: FontData): Promise<RenderedDocument> {
  const [docx, { renderAsync }] = await Promise.all([openDocx(file), import('docx-preview')]);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-20000px;top:0;width:2400px;height:1200px;border:0';
  document.body.append(frame);
  const dispose = () => frame.remove();
  try {
    const doc = frame.contentDocument;
    const view = frame.contentWindow;
    if (!doc || !view) throw new Error('iframe');
    doc.open();
    // Belgede dış bağlantılı görsel olsa bile ağa istek çıkmaz
    doc.write(
      `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data: blob:"></head><body></body></html>`
    );
    doc.close();
    const FrameFont = (view as Window & typeof globalThis).FontFace;
    await Promise.all(
      FAMILIES.flatMap((family) =>
        fonts[family].map(async (data, index) => {
          const face = new FrameFont(`tackla-${family}`, data, {
            weight: index % 2 ? '700' : '400',
            style: index > 1 ? 'italic' : 'normal',
          });
          doc.fonts.add(await face.load());
        })
      )
    );
    doc.body.style.margin = '0';
    const root = doc.createElement('div');
    doc.body.append(root);
    await renderAsync(docx, root, doc.head, { inWrapper: false, useBase64URL: true, experimental: true });

    writeListMarkers(root, view);
    const elements = Array.from(root.querySelectorAll<HTMLElement>('section, section *'));
    const families = elements.map((element) => matchFamily(view.getComputedStyle(element).fontFamily));
    elements.forEach((element, index) => element.style?.setProperty('font-family', `tackla-${families[index]}`, 'important'));
    const base = doc.createElement('style');
    base.textContent = '* { font-kerning: none; font-variant-ligatures: none; } .one-line, .one-line * { white-space: pre !important; }';
    doc.head.append(base);
    await Promise.all(Array.from(root.querySelectorAll('img'), (image) => image.decode().catch(() => undefined)));
    // Kütüphane sekme duraklarını çizimden yarım saniye sonra hesaplıyor
    await new Promise((resolve) => setTimeout(resolve, 700));
    // Kenar boşluğuna taşan sekme durağı Word'de satırı bölmez
    for (const tab of root.querySelectorAll<HTMLElement>('span[style*="word-spacing"]')) {
      const paragraph = tab.closest('p');
      if (!paragraph || paragraph.classList.contains('one-line')) continue;
      paragraph.classList.add('one-line');
      if (paragraph.scrollWidth > paragraph.clientWidth + 40) paragraph.classList.remove('one-line');
    }
    return { body: root, view, dispose };
  } catch (err) {
    dispose();
    throw err;
  }
}
