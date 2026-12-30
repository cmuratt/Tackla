import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { t } from '../../../i18n';
import { PageImage } from './canvas';
import { readFont, textWidth } from './fonts';
import type { FontStyle } from './fonts';
import { area, contains, findBullets, findFigures, findGrids, findPanels, findRules, readShapes, textColors } from './graphics';
import type { Box, Cell, Figure, Grid, Line, PageText, Piece, Run } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

/** Sayfa bu ölçekte çizilir; kesilen resimler Word'de net dursun */
const RENDER_SCALE = 3;
/** Madde işareti veya sıra numarası, arkasındaki boşluk ne kadar büyük olursa olsun yazıya aittir */
export const MARKER = /^([•▪●○◦■▶►➢✓\u2013\u2022\uf0b7\uf0a7\uf0d8\uf0fc-]|o|\(?\d{1,2}[.)]|[a-z][.)])$/;

const sameStyle = (a: Run, b: Run) =>
  a.bold === b.bold && a.italic === b.italic && a.color === b.color && a.font === b.font && a.isRaised === b.isRaised &&
  a.isUnderlined === b.isUnderlined && a.link === b.link && a.height === b.height && !a.image && !b.image;

export const cellText = (cell: Cell) => cell.runs.map((run) => run.text).join('').trim();

export function toLines(pieces: Piece[]): Line[] {
  const rows: { y: number; size: number; pieces: Piece[] }[] = [];
  for (const piece of [...pieces].sort((a, b) => a.y - b.y)) {
    const row = rows.findLast((item) => {
      const distance = Math.abs(item.y - piece.y);
      if (distance < Math.min(item.size, piece.size) * 0.3) return true;
      // Üst/alt simge ancak bitişiğindeki yazının satırına girer; yandaki küçük yazı kendi satırında kalır
      return distance < Math.max(item.size, piece.size) * 0.45 &&
        item.pieces.some((other) => piece.x - other.right < other.size * 0.3 && other.x - piece.right < other.size * 0.3);
    });
    if (row) {
      row.pieces.push(piece);
      if (piece.size > row.size) Object.assign(row, { size: piece.size, y: piece.y });
    } else rows.push({ y: piece.y, size: piece.size, pieces: [piece] });
  }
  return rows
    .sort((a, b) => a.y - b.y)
    .map(({ y, size, pieces: list }) => {
      const cells: Cell[] = [];
      for (const { x, right, y: baseline, size: height, ...run } of list.sort((a, b) => a.x - b.x)) {
        // Üst simge: hem küçük hem satırdan yukarıda
        if (height < size * 0.8 && y - baseline > size * 0.15) run.isRaised = true;
        else if (Math.abs(height - size) > 0.4) run.height = height;
        const cell = cells.at(-1);
        const gap = cell ? x - cell.right : Infinity;
        const isAfterMarker = cells.length === 1 && gap > size * 0.12 && gap < size * 5 && MARKER.test(cellText(cells[0]));
        if (!cell || (gap > size * 0.9 && !isAfterMarker)) {
          cells.push({ x, right, runs: [run] });
          continue;
        }
        const last = cell.runs[cell.runs.length - 1];
        if (gap > size * 0.12 && !last.text.endsWith(' ') && !run.text.startsWith(' ')) {
          // Boşluk, altı çizili yazının veya linkin dışında kalır
          if (last.image || ((last.isUnderlined || last.link) && last.link !== run.link)) run.text = ` ${run.text}`;
          else if ((run.isUnderlined || run.link || run.image) && !sameStyle(last, run)) last.text += ' ';
          else run.text = ` ${run.text}`;
        }
        if (sameStyle(last, run)) last.text += run.text;
        else cell.runs.push(run);
        if (isAfterMarker) cell.textX = x;
        cell.right = Math.max(cell.right, right);
      }
      return { y, size, cells };
    });
}

type Notes = Awaited<ReturnType<pdfjsLib.PDFPageProxy['getAnnotations']>>;

function readLinks(notes: Notes, viewport: pdfjsLib.PageViewport): { box: Box; url: string }[] {
  return (notes as { subtype?: string; url?: string; rect: number[] }[]).flatMap(({ subtype, url, rect }) => {
    if (subtype !== 'Link' || !url) return [];
    const [x1, y1] = viewport.convertToViewportPoint(rect[0], rect[1]) as number[];
    const [x2, y2] = viewport.convertToViewportPoint(rect[2], rect[3]) as number[];
    return [{ url, box: { left: Math.min(x1, x2), right: Math.max(x1, x2), top: Math.min(y1, y2), bottom: Math.max(y1, y2) } }];
  });
}

/** Tek parça gelen yazı içinde renk, link veya altı çizili kısım değişebilir; kelimelerin yeri orantıyla bulunur. */
function splitWords(text: string, x: number, width: number): { text: string; x: number; right: number }[] {
  const total = textWidth(text) || 1;
  const place = (index: number) => x + (textWidth(text.slice(0, index)) / total) * width;
  return [...text.matchAll(/\S+/g)].map((match) => ({
    text: match[0], x: place(match.index), right: place(match.index + match[0].length),
  }));
}

const channels = (color: string) => [0, 2, 4].map((at) => Number.parseInt(color.slice(at, at + 2), 16));

/** İnce harfin pikselleri zeminle karışıktır; belgede gerçekten kullanılan en yakın renge çekilir. */
function nearest(ink: string | undefined, palette: string[]): string | undefined {
  if (!ink || palette.length === 0) return ink;
  const target = channels(ink);
  const distance = (color: string) => channels(color).reduce((sum, value, index) => sum + Math.abs(value - target[index]), 0);
  return palette.reduce((best, color) => (distance(color) < distance(best) ? color : best));
}

/** Çizgi bir yazının hemen altındaysa ve ondan taşmıyorsa altı çizili yazıdır */
function underline(box: Box, pieces: Piece[]): boolean {
  if (box.bottom - box.top > 2) return false;
  const above = pieces.filter(
    ({ x, right, y, size }) => box.top > y - size * 0.05 && box.top < y + size * 0.28 && Math.min(right, box.right) - Math.max(x, box.left) > (right - x) * 0.6
  );
  if (above.length === 0) return false;
  const width = Math.max(...above.map((piece) => piece.right)) - Math.min(...above.map((piece) => piece.x));
  if (box.right - box.left > width * 1.15 + 3) return false;
  for (const piece of above) piece.isUnderlined = true;
  return true;
}

async function draw(page: pdfjsLib.PDFPageProxy, operationsFilter?: (index: number) => boolean): Promise<PageImage> {
  const viewport = page.getViewport({ scale: RENDER_SCALE });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport, background: '#ffffff', operationsFilter }).promise;
  return new PageImage(canvas, RENDER_SCALE);
}

export async function readPdf(file: File, onProgress: (percent: number) => void): Promise<PageText[]> {
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.4.299/cmaps/',
    cMapPacked: true,
    // Yazı tipi adları yalnızca bu seçenekle ana sayfaya aktarılır
    fontExtraProperties: true,
  });
  try {
    const doc = await task.promise;
    const pages: PageText[] = [];
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      // Yazı tipi adları (kalın/eğik) ancak çizim komutları okununca gelir
      const [content, operators, notes] = await Promise.all([page.getTextContent(), page.getOperatorList(), page.getAnnotations()]);
      const links = readLinks(notes, viewport);
      const palette = textColors(operators);
      const styles = new Map<string, FontStyle>();
      const styleOf = (name: string) => {
        let style = styles.get(name);
        if (!style) {
          const font = page.commonObjs.has(name) ? (page.commonObjs.get(name) as { name?: string }).name ?? '' : '';
          style = readFont(font, content.styles[name]?.fontFamily);
          styles.set(name, style);
        }
        return style;
      };
      const image = await draw(page);
      const frame: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
      const everything = readShapes(operators, viewport.transform, frame);
      const strokes = findRules(everything, frame);
      const pieces: Piece[] = [];
      let hasTurnedText = false;
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const [a, b, , , x, y] = pdfjsLib.Util.transform(viewport.transform, item.transform) as number[];
        // Dikey ve çapraz yazılar (filigran, kenar notu) satır düzenini bozar
        if (Math.abs(b) > Math.abs(a) * 0.2) {
          hasTurnedText = true;
          continue;
        }
        const size = Math.hypot(a, b) || item.height;
        const { isIcon, ...style } = styleOf(item.fontName);
        const half = x + item.width / 2;
        const text = { top: y - size * 0.8, bottom: y + size * 0.2 };
        if (isIcon && !MARKER.test(item.str.trim())) {
          const picture = await image.crop({ left: x - 0.5, right: x + item.width + 1, top: y - size * 0.9, bottom: y + size * 0.15 });
          const link = links.find(({ box }) => contains(box, half, y - size * 0.3, 1))?.url;
          pieces.push({ text: '', image: picture, x, right: x + item.width, y, size, link, ...style });
          continue;
        }
        // Kırpılmış yazının görünmeyen yarısı onu bulunduğu hücrenin dışına taşımasın
        const isCut = item.str.length > 6 && image.colors({ left: x, right: half, ...text }).ink && !image.colors({ left: half, right: x + item.width, ...text }).ink;
        const isMixed = !isCut && (palette.length > 1 || [...strokes, ...links].some(({ box }) =>
          box.top < y + size * 0.4 && box.bottom > y - size * 0.4 && box.left < x + item.width - 2 && box.right > x + 2 &&
          (box.left > x + 2 || box.right < x + item.width - 2)));
        for (const word of isMixed ? splitWords(item.str, x, item.width) : [{ text: item.str, x, right: x + item.width }]) {
          const { ink } = image.colors({ left: word.x, right: word.right, ...text });
          const color = nearest(ink, palette);
          const link = links.find(({ box }) => contains(box, (word.x + word.right) / 2, y - size * 0.3, 1))?.url;
          pieces.push({
            ...word, right: isCut ? x + size / 2 : word.right, y, size, link,
            color: color === '000000' ? undefined : color, ...style,
          });
        }
      }
      const bullets = findBullets(everything, pieces);
      for (const { shape: { box }, text, mark } of bullets) {
        pieces.push({ text: mark, x: box.left, right: box.right, y: text.y, size: text.size, bold: false, italic: false, color: text.color, font: text.font });
      }
      const drawn = new Set(bullets.map(({ shape }) => shape));
      const shapes = everything.filter((shape) => !shape.isWhite && !drawn.has(shape));
      const inside = (box: Box) => (piece: Piece) =>
        contains(box, (piece.x + piece.right) / 2, piece.y - piece.size * 0.35);
      const areas = findGrids(shapes, (box) => pieces.some(inside(box)));
      const grids = areas.map(
        (grid): Grid => ({
          kind: 'grid',
          ...grid,
          cells: grid.cells.map((cell) => {
            const { back } = image.colors({
              left: cell.box.left + 1.5, top: cell.box.top + 1.5, right: cell.box.right - 1.5, bottom: cell.box.bottom - 1.5,
            });
            return { ...cell, fill: back === 'ffffff' ? undefined : back, lines: toLines(pieces.filter(inside(cell.box))) };
          }),
        })
      );
      // Yatay sayfa + kenardan taşan çizim = slayt. Akışa dizilirse zemin ile yazı birbirine karışır.
      const isSlide =
        !hasTurnedText && viewport.width > viewport.height &&
        shapes.some(({ box, isImage, isFreeform }) => (isImage || isFreeform) && area(box) > 200);
      const backdrop = isSlide
        ? {
            image: await (await draw(page, (index) => operators.fnArray[index] !== pdfjsLib.OPS.showText)).crop(frame),
            lines: toLines(pieces),
          }
        : undefined;
      const { panels, rest } = findPanels(shapes, areas, frame, (box) => pieces.filter(inside(box)).length);
      const figures: Figure[] = [];
      for (const box of findFigures(rest, areas, frame)) figures.push(await image.crop(box));
      const objects = [...grids, ...figures].sort((a, b) => a.box.top - b.box.top);
      const free = pieces.filter((piece) => !objects.some((object) => inside(object.box)(piece)));
      const isLoose = ({ box }: { box: Box }) =>
        !objects.some((object) => contains(object.box, (box.left + box.right) / 2, (box.top + box.bottom) / 2, 2));
      const rules = strokes.filter(isLoose).filter(
        ({ box, color }) => !/^f{6}$/i.test(color) || panels.some((panel) => contains(panel.box, (box.left + box.right) / 2, box.top))
      ).filter((rule) => !underline(rule.box, free));
      pages.push({
        width: viewport.width, height: viewport.height, lines: toLines(free), objects, backdrop,
        pieces: free, rules, panels: panels.filter(isLoose),
      });
      page.cleanup();
      onProgress(Math.round((number / doc.numPages) * 100));
    }
    if (pages.every((page) => page.lines.length === 0 && page.objects.every((item) => item.kind === 'figure'))) {
      throw new Error(t('Bu PDF\'te seçilebilir yazı yok, taranmış olabilir. Sayfayı görsele çevirip Fotoğraftan Yazı aracını deneyin.'));
    }
    return pages;
  } catch (err) {
    if (err instanceof Error && err.name === 'PasswordException') {
      throw new Error(t('Bu PDF parola korumalı. Önce PDF Parolası aracıyla parolasını kaldırın.'), { cause: err });
    }
    if (err instanceof Error && err.name === 'InvalidPDFException') {
      throw new Error(t('Bu dosya PDF olarak okunamadı.'), { cause: err });
    }
    throw err;
  } finally {
    await task.destroy();
  }
}

/** Satırların çoğunun boş bıraktığı dikey şeritlerden sütun başlangıçlarını bulur. */
export function findColumns(lines: Line[]): { x: number; right: number }[] {
  const rows = lines.filter((line) => line.cells.length > 1);
  if (rows.length === 0) return [];
  const end = Math.ceil(Math.max(...rows.flatMap((line) => line.cells.map((cell) => cell.right)))) + 1;
  const cover = new Uint32Array(end + 1);
  for (const line of rows) {
    for (const cell of line.cells) {
      for (let x = Math.max(0, Math.floor(cell.x)); x <= Math.min(end, Math.ceil(cell.right)); x++) cover[x] += 1;
    }
  }
  const limit = rows.length * 0.04;
  const columns: { x: number; right: number }[] = [];
  let start = -1;
  for (let x = 0; x <= end; x++) {
    if (cover[x] > limit) {
      if (start < 0) start = x;
    } else if (start >= 0) {
      columns.push({ x: start, right: x });
      start = -1;
    }
  }
  if (start >= 0) columns.push({ x: start, right: end });
  return columns;
}

export function columnOf(cell: Cell, columns: { x: number; right: number }[]): number {
  let best = 0;
  let overlap = -Infinity;
  columns.forEach((column, index) => {
    const shared = Math.min(cell.right, column.right) - Math.max(cell.x, column.x);
    // Birden çok sütuna yayılan hücre en soldakinde kalır
    if (shared > overlap && !(overlap > 0)) {
      best = index;
      overlap = shared;
    }
  });
  return best;
}

/** Satırları tablo satırlarına yerleştirir; hücre içinde alta kayan yazı üst satıra eklenir. */
export function toRows(lines: Line[], columns: { x: number; right: number }[]): string[][] {
  const rows: string[][] = [];
  let previous: Line | undefined;
  for (const line of lines) {
    const row = columns.map(() => '');
    for (const cell of line.cells) {
      const index = columnOf(cell, columns);
      row[index] = row[index] ? `${row[index]} ${cellText(cell)}` : cellText(cell);
    }
    const target = rows.at(-1);
    const gap = previous ? line.y - previous.y : Infinity;
    const isWrapped =
      target && columns.length > 1 && !row[0] && gap > 0 && gap < line.size * 1.45 &&
      line.cells.length <= columns.length / 2 && row.every((text, index) => !text || target[index]);
    if (isWrapped) {
      row.forEach((text, index) => {
        if (text) target[index] += ` ${text}`;
      });
    } else rows.push(row);
    previous = line;
  }
  return rows;
}
