import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { t } from '../../../i18n';
import { FAMILIES, loadFonts, type Family } from './fonts';
import { PAGE_MARK, renderDocx, TOTAL_MARK } from './render';

const POINT = 72 / 96;

interface Color {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Item = Box &
  (
    /** anchor: yatay çizginin ait olduğu satırın içi; çizgi sayfa sınırında doğru tarafta kalır */
    | { kind: 'fill'; color: Color; dotted?: boolean; anchor?: number }
    | { kind: 'image'; source: HTMLImageElement }
    | { kind: 'text'; text: string; baseline: number; size: number; family: Family; face: number; color: Color }
  );

function parseColor(value: string): Color {
  const [r = 0, g = 0, b = 0, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number);
  return { r: r / 255, g: g / 255, b: b / 255, a };
}

const toBox = (rect: DOMRect, origin: DOMRect): Box => ({
  x: rect.left - origin.left,
  y: rect.top - origin.top,
  w: rect.width,
  h: rect.height,
});

/** Bir metin düğümünü satır taşmalarını izleyerek kelime kutularına ayırır. */
function* words(node: Text): Generator<{ text: string; rect: DOMRect }> {
  const range = node.ownerDocument.createRange();
  for (const match of node.data.matchAll(/\S+/g)) {
    const start = match.index;
    range.setStart(node, start);
    range.setEnd(node, start + match[0].length);
    const rects = range.getClientRects();
    if (rects.length === 1) {
      yield { text: match[0], rect: rects[0] };
      continue;
    }
    // Satır ortasında bölünen uzun kelime
    let offset = start;
    for (const char of match[0]) {
      range.setStart(node, offset);
      range.setEnd(node, offset + char.length);
      offset += char.length;
      const rect = range.getClientRects()[0];
      if (rect) yield { text: char, rect };
    }
  }
}

function collect(root: Element, section: Element, view: Window, ascent: (font: string) => number): Item[] {
  const items: Item[] = [];
  const origin = section.getBoundingClientRect();

  const visitText = (node: Text) => {
    const parent = node.parentElement;
    if (!parent || !node.data) return;
    const style = view.getComputedStyle(parent);
    if (style.visibility === 'hidden') return;
    const size = parseFloat(style.fontSize);
    const family = FAMILIES.find((name) => style.fontFamily.includes(name)) ?? 'arimo';
    const face = (Number(style.fontWeight) >= 600 ? 1 : 0) + (style.fontStyle === 'normal' ? 0 : 2);
    const color = parseColor(style.color);
    const rise = ascent(`${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`);
    const spaced = parseFloat(style.letterSpacing) || 0;
    const change = (text: string) =>
      style.textTransform === 'uppercase' ? text.toLocaleUpperCase('tr') : text;

    for (const { text, rect } of words(node)) {
      const box = toBox(rect, origin);
      const shared = { kind: 'text' as const, size, family, face, color, y: box.y, h: box.h, baseline: box.y + rise };
      if (!spaced) {
        items.push({ ...shared, text: change(text), x: box.x, w: box.w });
        continue;
      }
      const step = box.w / Math.max(1, [...text].length);
      [...text].forEach((char, index) => items.push({ ...shared, text: change(char), x: box.x + step * index, w: step }));
    }

    // Çizgi, süslemeyi taşıyan üst öğeden gelir; boşluklar da çizilir
    for (let element: Element | null = parent; element && element !== section; element = element.parentElement) {
      const own = view.getComputedStyle(element);
      const lines = own.textDecorationLine;
      if (lines === 'none') continue;
      const range = node.ownerDocument.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const box = toBox(rect, origin);
        const fill = {
          kind: 'fill' as const,
          color: parseColor(own.textDecorationColor),
          dotted: own.textDecorationStyle === 'dotted',
          anchor: box.y + box.h / 2,
          x: box.x,
          w: box.w,
          h: Math.max(0.7, size / 16),
        };
        if (lines.includes('underline')) items.push({ ...fill, y: box.y + rise + size * 0.1 });
        if (lines.includes('line-through')) items.push({ ...fill, y: box.y + rise - size * 0.28 });
      }
      break;
    }
  };

  const visitElement = (element: Element) => {
    const style = view.getComputedStyle(element);
    if (style.display === 'none') return;
    const background = parseColor(style.backgroundColor);
    const sides = (['Top', 'Right', 'Bottom', 'Left'] as const).map((side) => ({
      width: style[`border${side}Style`] === 'none' ? 0 : parseFloat(style[`border${side}Width`]),
      color: parseColor(style[`border${side}Color`]),
    }));
    if (background.a > 0 || sides.some((side) => side.width > 0)) {
      const isMerged = style.borderCollapse === 'collapse' && /^t[dh]$/.test(element.localName);
      // Birleşik kenarlı tabloda çizgiler hücrelerden gelir
      const hasBorders = !(style.borderCollapse === 'collapse' && element.localName === 'table');
      for (const rect of element.getClientRects()) {
        const { x, y, w, h } = toBox(rect, origin);
        if (background.a > 0) items.push({ kind: 'fill', color: background, x, y, w, h });
        if (!hasBorders) continue;
        const [top, right, bottom, left] = sides;
        const out = (width: number) => (isMerged ? width / 2 : 0);
        const add = (color: Color, box: Box, anchor?: number) => {
          if (box.w > 0 && box.h > 0 && color.a > 0) items.push({ kind: 'fill', color, anchor, ...box });
        };
        add(top.color, { x, y: y - out(top.width), w, h: top.width }, y + Math.min(2, h / 2));
        add(bottom.color, { x, y: y + h - bottom.width + out(bottom.width), w, h: bottom.width }, y + h - Math.min(2, h / 2));
        add(left.color, { x: x - out(left.width), y, w: left.width, h });
        add(right.color, { x: x + w - right.width + out(right.width), y, w: right.width, h });
      }
    }
    if (element.localName === 'img') {
      const box = toBox(element.getBoundingClientRect(), origin);
      if (box.w > 0 && box.h > 0) items.push({ kind: 'image', source: element as HTMLImageElement, ...box });
      return;
    }
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) visitText(child as Text);
      else if (child.nodeType === Node.ELEMENT_NODE) visitElement(child as Element);
    }
  };

  visitElement(root);
  return items;
}

interface Block {
  top: number;
  bottom: number;
  isHeading?: boolean;
}

/** İçeriği satır, görsel ve kısa tablo satırlarını kesmeden sayfalara böler. */
function paginate(blocks: Block[], first: number, capacity: number): { from: number; to: number }[] {
  const sorted = blocks.filter((block) => block.bottom > block.top).sort((a, b) => a.top - b.top);
  const end = sorted.reduce((max, block) => Math.max(max, block.bottom), first);
  const pages: { from: number; to: number }[] = [];
  let from = first;
  while (pages.length < 2000) {
    let to = from + capacity;
    if (end <= to + 1) {
      pages.push({ from, to: end + 1 });
      break;
    }
    for (;;) {
      const cut = sorted.find((block) => block.top > from + 1 && block.top < to - 0.5 && block.bottom > to + 0.5);
      if (cut) {
        to = cut.top;
        continue;
      }
      // Başlık, altındaki metinden ayrı sayfada kalmaz
      const last = sorted.filter((block) => block.top >= from && block.bottom <= to + 0.5).at(-1);
      if (last?.isHeading && last.top > from + 1) {
        to = last.top;
        continue;
      }
      break;
    }
    pages.push({ from, to });
    from = sorted.find((block) => block.top >= to - 0.5)?.top ?? to;
  }
  return pages;
}

async function toPdfImage(doc: PDFDocument, image: HTMLImageElement): Promise<PDFImage | null> {
  if (!image.naturalWidth) return null;
  const bytes = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
  if (/^data:image\/jpe?g/.test(image.src)) {
    try {
      return await doc.embedJpg(await bytes(image.src));
    } catch {
      // Alışılmadık JPG'ler aşağıda PNG'ye çevrilir
    }
  }
  const canvas = document.createElement('canvas');
  const fit = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * fit));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * fit));
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return doc.embedPng(await bytes(canvas.toDataURL('image/png')));
}

/** Yazı tipinde olmayan karakterleri (emoji, Arapça...) tarayıcının tipiyle resme çevirir. */
async function rasterWord(doc: PDFDocument, item: Extract<Item, { kind: 'text' }>): Promise<{ image: PDFImage; box: Box } | null> {
  const scale = 4;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const font = `${item.face > 1 ? 'italic ' : ''}${item.face % 2 ? 'bold ' : ''}${item.size * scale}px sans-serif`;
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(item.text).width) + 2;
  canvas.height = Math.ceil(item.size * 1.5 * scale);
  ctx.font = font;
  ctx.fillStyle = `rgb(${item.color.r * 255} ${item.color.g * 255} ${item.color.b * 255})`;
  ctx.fillText(item.text, 0, item.size * 1.1 * scale);
  const data = await (await fetch(canvas.toDataURL('image/png'))).arrayBuffer();
  return {
    image: await doc.embedPng(data),
    box: { x: item.x, y: item.baseline - item.size * 1.1, w: Math.min(item.w, canvas.width / scale), h: item.size * 1.5 },
  };
}

export async function convertDocx(file: File, onProgress: (percent: number) => void): Promise<{ blob: Blob; pages: number }> {
  const fontData = await loadFonts().catch((err: unknown) => {
    throw new Error(t('Yazı tipleri yüklenemedi. İnternet bağlantınızı kontrol edin.'), { cause: err });
  });
  const { body, view, dispose } = await renderDocx(file, fontData);
  try {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    doc.setTitle(file.name.replace(/\.[^.]+$/, ''));
    const fonts = new Map<string, { font: PDFFont; known: Set<number> }>();
    const getFont = async (family: Family, face: number) => {
      const key = `${family}${face}`;
      let entry = fonts.get(key);
      if (!entry) {
        const font = await doc.embedFont(fontData[family][face], { features: { liga: false, kern: false } });
        entry = { font, known: new Set(font.getCharacterSet()) };
        fonts.set(key, entry);
      }
      return entry;
    };
    const images = new Map<string, PDFImage | null>();

    const ctx = body.ownerDocument.createElement('canvas').getContext('2d');
    const ascents = new Map<string, number>();
    const ascent = (font: string) => {
      let value = ascents.get(font);
      if (value === undefined && ctx) {
        ctx.font = font;
        value = ctx.measureText('A').fontBoundingBoxAscent;
        ascents.set(font, value);
      }
      return value ?? 0;
    };

    const plan: { width: number; height: number; items: { item: Item; dy: number; from: number; to: number }[] }[] = [];
    for (const section of Array.from(body.querySelectorAll('section'))) {
      const style = view.getComputedStyle(section);
      const width = section.offsetWidth;
      const height = parseFloat(style.minHeight) || section.offsetHeight;
      const header = section.querySelector(':scope > header');
      const footer = section.querySelector(':scope > footer');
      const content = Array.from(section.children).filter((child) => child !== header && child !== footer);
      const origin = section.getBoundingClientRect();
      const first = (content[0]?.getBoundingClientRect().top ?? origin.top) - origin.top;
      const footerSpace = footer ? origin.bottom - footer.getBoundingClientRect().top : 0;
      const capacity = Math.max(100, height - first - Math.max(parseFloat(style.paddingBottom), footerSpace));
      for (const image of section.querySelectorAll('img')) {
        if (image.offsetHeight > capacity) {
          image.style.maxHeight = `${capacity - 2}px`;
          image.style.objectFit = 'contain';
        }
      }

      const items = content.flatMap((child) => collect(child, section, view, ascent));
      const blocks: Block[] = items
        .filter((item) => item.kind !== 'fill')
        .map((item) => ({ top: item.y, bottom: item.y + Math.min(item.h, capacity) }));
      const rows = content.flatMap((child) => Array.from(child.querySelectorAll('tr')));
      const headings = content.flatMap((child) => Array.from(child.querySelectorAll('p[class*="heading" i], p[class*="balk" i]')));
      const top = section.getBoundingClientRect().top;
      for (const [list, isHeading] of [[rows, false], [headings, true]] as const) {
        for (const element of list) {
          const rect = element.getBoundingClientRect();
          if (rect.height < capacity / 2) blocks.push({ top: rect.top - top, bottom: rect.bottom - top, isHeading });
        }
      }

      const headerItems = header ? collect(header, section, view, ascent) : [];
      const footerItems = footer ? collect(footer, section, view, ascent) : [];
      const sectionHeight = section.getBoundingClientRect().height;
      for (const { from, to } of paginate(blocks, first, capacity)) {
        const all = { from: -Infinity, to: Infinity };
        plan.push({
          width,
          height,
          items: [
            ...headerItems.map((item) => ({ item, dy: 0, ...all })),
            ...items.map((item) => ({ item, dy: first - from, from, to })),
            ...footerItems.map((item) => ({ item, dy: height - sectionHeight, ...all })),
          ],
        });
      }
    }

    for (const [index, sheet] of plan.entries()) {
      const page: PDFPage = doc.addPage([sheet.width * POINT, sheet.height * POINT]);
      const place = ({ x, y, w, h }: Box, dy: number) => ({
        x: x * POINT,
        y: (sheet.height - y - dy - h) * POINT,
        width: w * POINT,
        height: h * POINT,
      });
      for (const { item, dy, from, to } of sheet.items) {
        if (item.kind === 'fill') {
          if (item.anchor !== undefined && (item.anchor < from || item.anchor >= to)) continue;
          const isWhole = item.anchor !== undefined;
          const top = isWhole ? item.y : Math.max(item.y, from);
          const bottom = isWhole ? item.y + item.h : Math.min(item.y + item.h, to);
          if (bottom <= top) continue;
          const color = rgb(item.color.r, item.color.g, item.color.b);
          const box = place({ ...item, y: top, h: bottom - top }, dy);
          if (item.dotted) {
            page.drawLine({
              start: { x: box.x, y: box.y },
              end: { x: box.x + box.width, y: box.y },
              thickness: box.height,
              dashArray: [box.height, box.height * 2],
              color,
            });
          } else page.drawRectangle({ ...box, color, opacity: item.color.a });
          continue;
        }
        // Sıkışık satırda harf kutusu satırdan taşar; bu yüzden orta noktaya bakılır
        const middle = item.y + Math.min(item.h, 40) / 2;
        if (middle < from || middle >= to) continue;
        if (item.kind === 'image') {
          let image = images.get(item.source.src);
          if (image === undefined) {
            image = await toPdfImage(doc, item.source);
            images.set(item.source.src, image);
          }
          if (image) page.drawImage(image, place(item, dy));
          continue;
        }
        const text = item.text.replaceAll(PAGE_MARK, String(index + 1)).replaceAll(TOTAL_MARK, String(plan.length));
        const { font, known } = await getFont(item.family, item.face);
        if ([...text].every((char) => known.has(char.codePointAt(0) ?? 0))) {
          page.drawText(text, {
            x: item.x * POINT,
            y: (sheet.height - item.baseline - dy) * POINT,
            size: item.size * POINT,
            font,
            color: rgb(item.color.r, item.color.g, item.color.b),
          });
        } else {
          const raster = await rasterWord(doc, { ...item, text });
          if (raster) page.drawImage(raster.image, place(raster.box, dy));
        }
      }
      onProgress(Math.round(((index + 1) / plan.length) * 100));
      await new Promise((resolve) => setTimeout(resolve));
    }
    const bytes = await doc.save();
    return { blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), pages: plan.length };
  } finally {
    dispose();
  }
}
