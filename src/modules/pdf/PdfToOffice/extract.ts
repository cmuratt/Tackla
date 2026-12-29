import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { t } from '../../../i18n';
import { PageImage } from './canvas';
import { area, contains, findFigures, findGrids, readShapes } from './graphics';
import type { Box, Cell, Figure, Grid, Line, PageText, Run } from './types';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

interface Piece extends Run {
  x: number;
  right: number;
  y: number;
  size: number;
}

/** Sayfa bu ölçekte çizilir; kesilen resimler Word'de net dursun */
const RENDER_SCALE = 2;
/** Madde işareti veya sıra numarası, arkasındaki boşluk ne kadar büyük olursa olsun yazıya aittir */
const MARKER = /^([•▪●○◦■▶►➢✓\u2013\u2022\uf0b7\uf0a7\uf0d8\uf0fc-]|o|\(?\d{1,2}[.)]|[a-z][.)])$/;

const KNOWN_FONTS: [RegExp, string][] = [
  [/^times/i, 'Times New Roman'],
  [/^(arial|helvetica|liberationsans|arimo)/i, 'Arial'],
  [/^(calibri|carlito)/i, 'Calibri'],
  [/^(cambria|caladea)/i, 'Cambria'],
  [/^courier/i, 'Courier New'],
];

/** "ABCDEF+TimesNewRomanPS-BoldMT" → "Times New Roman" */
function fontFamily(raw: string): string | undefined {
  const plain = raw.replace(/^[A-Z]{6}\+/, '').replace(/[-,].*$/, '');
  if (!plain || /^(g_|CIDFont|F\d)/.test(plain)) return undefined;
  const known = KNOWN_FONTS.find(([pattern]) => pattern.test(plain));
  return known?.[1] ?? plain.replace(/(PS)?MT$/, '').replace(/([a-z])([A-Z\d])/g, '$1 $2');
}

const sameStyle = (a: Run, b: Run) =>
  a.bold === b.bold && a.italic === b.italic && a.color === b.color && a.font === b.font && a.isRaised === b.isRaised;

export const cellText = (cell: Cell) => cell.runs.map((run) => run.text).join('').trim();

function toLines(pieces: Piece[]): Line[] {
  const rows: { y: number; size: number; pieces: Piece[] }[] = [];
  for (const piece of [...pieces].sort((a, b) => a.y - b.y)) {
    // Alt/üst simge gibi küçük kaymalar aynı satırda kalır
    const row = rows.findLast((item) => Math.abs(item.y - piece.y) < Math.max(item.size, piece.size) * 0.45);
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
        const cell = cells.at(-1);
        const gap = cell ? x - cell.right : Infinity;
        const isAfterMarker = cells.length === 1 && gap < size * 5 && MARKER.test(cellText(cells[0]));
        if (!cell || (gap > size * 0.9 && !isAfterMarker)) {
          cells.push({ x, right, runs: [run] });
          continue;
        }
        const last = cell.runs[cell.runs.length - 1];
        run.text = (gap > size * 0.12 && !last.text.endsWith(' ') && !run.text.startsWith(' ') ? ' ' : '') + run.text;
        if (sameStyle(last, run)) last.text += run.text;
        else cell.runs.push(run);
        cell.right = Math.max(cell.right, right);
      }
      return { y, size, cells };
    });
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
      const [content, operators] = await Promise.all([page.getTextContent(), page.getOperatorList()]);
      const styles = new Map<string, { bold: boolean; italic: boolean; font?: string }>();
      const styleOf = (name: string) => {
        let style = styles.get(name);
        if (!style) {
          const font = page.commonObjs.has(name) ? (page.commonObjs.get(name) as { name?: string }).name ?? '' : '';
          style = { bold: /bold|black|heavy|semibd|demi/i.test(font), italic: /italic|oblique/i.test(font), font: fontFamily(font) };
          styles.set(name, style);
        }
        return style;
      };
      const image = await draw(page);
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
        const { ink } = image.colors({ left: x, right: x + item.width, top: y - size * 0.8, bottom: y + size * 0.2 });
        // Siyaha yakın gri, kenar yumuşatmasından gelir
        const color = ink && Number.parseInt(ink, 16) !== 0 && !/^([0-3].){3}$/.test(ink) ? ink : undefined;
        // Kırpılmış yazının görünmeyen yarısı onu bulunduğu hücrenin dışına taşımasın
        const half = x + item.width / 2;
        const isCut = ink && !image.colors({ left: half, right: x + item.width, top: y - size * 0.8, bottom: y + size * 0.2 }).ink;
        pieces.push({ text: item.str, x, right: isCut && item.str.length > 6 ? x + size / 2 : x + item.width, y, size, color, ...styleOf(item.fontName) });
      }
      const frame: Box = { left: 0, top: 0, right: viewport.width, bottom: viewport.height };
      const shapes = readShapes(operators, viewport.transform, frame);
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
      const figures: Figure[] = [];
      for (const box of findFigures(shapes, areas, frame)) figures.push(await image.crop(box));
      const objects = [...grids, ...figures].sort((a, b) => a.box.top - b.box.top);
      const free = pieces.filter((piece) => !objects.some((object) => inside(object.box)(piece)));
      pages.push({ width: viewport.width, height: viewport.height, lines: toLines(free), objects, backdrop });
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
