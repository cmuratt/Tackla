import type { ISectionOptions, Paragraph, Table } from 'docx';
import { cellText, columnOf, findColumns } from './extract';
import type { Cell, Figure, Grid, Line, PageText, Run } from './types';

interface Block {
  /** Önceki öğeyle arasındaki boşluk ve satır aralığı, punto */
  before: number;
  leading: number;
  indent: number;
  isJustified: boolean;
  lineCount: number;
  runs: Run[];
  size: number;
  isCentered: boolean;
  isBullet: boolean;
}

/** Özel alandaki harfler Wingdings gibi simge yazı tiplerinin madde işaretleridir */
const BULLET = /^[•▪●○◦■▶►➢✓–\ue000-\uf8ff-]\s+/;

function bodySize(pages: PageText[]): number {
  const counts = new Map<number, number>();
  const inCells = (page: PageText) => page.objects.flatMap((item) => (item.kind === 'grid' ? item.cells.flatMap((cell) => cell.lines) : []));
  for (const line of pages.flatMap((page) => [...page.lines, ...inCells(page)])) {
    const size = Math.round(line.size * 2) / 2;
    counts.set(size, (counts.get(size) ?? 0) + line.cells.reduce((sum, cell) => sum + cellText(cell).length, 0));
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11;
}

interface Part {
  lines: Line[];
  /** Gazete düzeninde sayfa iki sütuna bölünür, önce sol sonra sağ okunur */
  sides?: [Line[], Line[]];
}

const wordy = (cell: Cell) => /\p{L}{2,}.*\s/u.test(cellText(cell)) && cellText(cell).length > 14;

/** Yan yana iki yazı sütununu tablodan ayırır. */
function splitNewspaper(lines: Line[], page: PageText): Part[] {
  const isPair = (line: Line) => line.cells.length === 2 && line.cells.every(wordy);
  const pairs = lines.filter(isPair);
  if (pairs.length < 4) return [{ lines }];
  const columns = findColumns(pairs);
  if (columns.length !== 2 || columns.some((column) => column.right - column.x < page.width * 0.25)) return [{ lines }];
  const [left, right] = columns;
  const isCrossing = (line: Line) => line.cells.some((cell) => cell.x < right.x - 5 && cell.right > left.right + 5);
  const isInside = (line: Line) => !isCrossing(line) && line.cells.every((cell) => cell.x >= left.x - 5);
  const parts: Part[] = [];
  const firstPair = lines.findIndex(isPair);
  lines.forEach((line, index) => {
    const last = parts.at(-1);
    if (index < firstPair || !isInside(line)) {
      if (last && !last.sides) last.lines.push(line);
      else parts.push({ lines: [line] });
      return;
    }
    const sides: [Line[], Line[]] = last?.sides ?? [[], []];
    if (!last?.sides) parts.push({ lines: [], sides });
    for (const side of [0, 1] as const) {
      const cells = line.cells.filter((cell) => columnOf(cell, columns) === side);
      if (cells.length) sides[side].push({ ...line, cells });
    }
  });
  return parts;
}

const lineRuns = (line: Line): Run[] =>
  line.cells.flatMap((cell, index) => (index ? [{ text: '\t', bold: false, italic: false }, ...cell.runs] : cell.runs));

function toBlocks(lines: Line[], left: number, right: number, startY: number): Block[] {
  const blocks: Block[] = [];
  let previous: Line | undefined;
  for (const line of lines) {
    const start = line.cells[0].x;
    const end = line.cells[line.cells.length - 1].right;
    const width = right - left;
    const isCentered =
      start - left > width * 0.08 && Math.abs((start + end) / 2 - (left + right) / 2) < width * 0.03;
    const isBullet = BULLET.test(cellText(line.cells[0]));
    const firstWord = /^\S*/.exec(cellText(line.cells[0]))?.[0] ?? '';
    const before = blocks.at(-1);
    const previousEnd = previous?.cells[previous.cells.length - 1].right ?? 0;
    const gap = previous ? line.y - previous.y : Infinity;
    const continues =
      before && previous && !isBullet && before.isCentered === isCentered &&
      Math.abs(before.size - line.size) < 0.6 && gap > 0 && gap < line.size * 1.9 &&
      // Sıradaki sözcük önceki satıra sığmıyorsa satır kendiliğinden kırılmıştır, paragraf sürüyordur
      (previousEnd + firstWord.length * line.size * 0.5 > right - line.size || isCentered) && line.cells.length === 1 && start - left < width * 0.12 + (isCentered ? width : 0);
    if (continues) {
      const last = before.runs[before.runs.length - 1];
      // Satır sonunda tireyle bölünen kelime birleştirilir
      const isHyphenated = /\p{Ll}-$/u.test(last.text) && /^\p{Ll}/u.test(line.cells[0].runs[0].text);
      if (before.leading === 0) before.leading = gap;
      // Ara satırlar sağ kenara tam yaslanıyorsa iki yana yaslıdır
      before.lineCount++;
      before.isJustified = Math.abs(previousEnd - right) < 1.5 && (before.isJustified || before.lineCount === 2);
      last.text = isHyphenated ? last.text.slice(0, -1) : `${last.text.trimEnd()} `;
      before.runs.push(...lineRuns(line));
    } else blocks.push({ runs: lineRuns(line).map((run) => ({ ...run })), size: line.size, isCentered, isBullet,
      before: Math.max(0, previous ? gap - line.size * 1.25 : line.y - line.size - startY),
      leading: 0,
      indent: isCentered ? 0 : Math.max(0, start - left),
      isJustified: false,
      lineCount: 1,
    });
    previous = line;
  }
  return blocks;
}

/** Art arda gelen çok hücreli satırlar tablo sayılır. */
function splitTables(lines: Line[]): { isTable: boolean; lines: Line[] }[] {
  const parts: { isTable: boolean; lines: Line[] }[] = [];
  let index = 0;
  while (index < lines.length) {
    let end = index;
    if (lines[index].cells.length > 1) {
      while (
        end < lines.length &&
        (lines[end].cells.length > 1 ||
          // Hücre içinde kayan yazı: hemen altta ve ilk sütunun sağında
          (end > index && lines[end].y - lines[end - 1].y < lines[end].size * 1.45 && lines[end].cells[0].x > lines[index].cells[1].x - 5))
      ) end += 1;
    }
    const isTable = end - index >= 2;
    const slice = isTable ? lines.slice(index, end) : [lines[index]];
    const last = parts.at(-1);
    if (!isTable && last && !last.isTable) last.lines.push(...slice);
    else parts.push({ isTable, lines: slice });
    index += slice.length;
  }
  return parts;
}

const lineText = (line: Line) => line.cells.map(cellText).join(' ').trim();

/** Sayfa altındaki "1, 2, 3…" metin olarak değil, Word'ün kendi sayfa numarası olarak aktarılır */
function splitPageNumbers(pages: PageText[]): { pages: PageText[]; firstNumber?: number } {
  const numbers = pages.map((page) => {
    const last = page.lines.at(-1);
    return last && !page.backdrop && last.y > page.height * 0.85 && /^\d{1,4}$/.test(lineText(last)) ? Number(lineText(last)) : null;
  });
  const isSequence = pages.length > 1 && numbers.every((number, index) => number !== null && number === (numbers[0] ?? 0) + index);
  if (!isSequence) return { pages };
  return { pages: pages.map((page) => ({ ...page, lines: page.lines.slice(0, -1) })), firstNumber: numbers[0] ?? 1 };
}

type Docx = typeof import('docx');

const twips = (points: number) => Math.round(points * 20);

export async function buildWord(source: PageText[]): Promise<Blob> {
  const docx = await import('docx');
  const { pages, firstNumber } = splitPageNumbers(source);
  const footer =
    firstNumber === undefined
      ? undefined
      : new docx.Footer({
          children: [
            new docx.Paragraph({
              alignment: docx.AlignmentType.CENTER,
              children: [new docx.TextRun({ children: [docx.PageNumber.CURRENT] })],
            }),
          ],
        });
  const body = bodySize(pages);
  const sections: ISectionOptions[] = [];

  for (const page of pages) {
    const size = {
      // Kütüphane yatay sayfada en ve boyu kendisi değiştirir
      width: twips(Math.min(page.width, page.height)),
      height: twips(Math.max(page.width, page.height)),
      orientation: page.width > page.height ? docx.PageOrientation.LANDSCAPE : docx.PageOrientation.PORTRAIT,
    };
    if (page.backdrop) {
      sections.push({
        properties: {
          type: docx.SectionType.NEXT_PAGE,
          page: { size, margin: { top: 400, left: 400, right: 400, bottom: 400, header: 0, footer: 0 } },
        },
        children: slide(docx, page, page.backdrop),
      });
      continue;
    }
    const { left, right, top, bottom } = margins(page);
    const margin = {
      top: twips(top), left: twips(left), right: twips(page.width - right),
      // Yazı tipi farkı yüzünden birkaç satır uzarsa sonraki sayfaya taşmasın
      bottom: twips(Math.max(18, page.height - bottom - 40)),
      header: 0, footer: footer ? 480 : 0,
    };
    let isFirst = true;
    let children: (Paragraph | Table)[] = [];
    const close = (gutter?: number) => {
      if (children.length === 0 && !isFirst) return;
      sections.push({
        properties: {
          type: isFirst ? docx.SectionType.NEXT_PAGE : docx.SectionType.CONTINUOUS,
          page: {
            size,
            margin,
            pageNumbers: footer && sections.length === 0 ? { start: firstNumber } : undefined,
          },
          column: gutter === undefined ? undefined : { count: 2, space: twips(gutter), equalWidth: true },
        },
        footers: footer && { default: footer },
        children,
      });
      isFirst = false;
      children = [];
    };

    let y = top;
    const flow = (lines: Line[]) => {
      for (const part of splitNewspaper(lines, page)) {
        if (part.sides) {
          close();
          const [first, second] = part.sides.map((side) => ({
            left: Math.min(...side.map((line) => line.cells[0].x)),
            right: Math.max(...side.map((line) => line.cells[line.cells.length - 1].right)),
            lines: side,
          }));
          children.push(...toBlocks(first.lines, first.left, first.right, y).map((block) => paragraph(docx, block, body)));
          const other = toBlocks(second.lines, second.left, second.right, second.lines[0].y - second.lines[0].size);
          children.push(...other.map((block, index) => paragraph(docx, block, body, index === 0)));
          close(second.left - first.right);
        } else {
          for (const table of splitTables(part.lines)) {
            if (table.isTable) children.push(plainTable(docx, table.lines), new docx.Paragraph({ spacing: { line: 120, lineRule: 'exact' } }));
            else children.push(...toBlocks(table.lines, left, right, y).map((block) => paragraph(docx, block, body)));
            y = (table.lines.at(-1)?.y ?? y) + 2;
          }
        }
        y = Math.max(y, part.lines.at(-1)?.y ?? y, ...(part.sides ?? []).map((side) => side.at(-1)?.y ?? 0));
      }
    };

    let rest = page.lines;
    for (const object of page.objects) {
      const middle = (object.box.top + object.box.bottom) / 2;
      const above = rest.filter((line) => line.y - line.size * 0.35 < Math.min(middle, object.box.top + 12));
      rest = rest.filter((line) => !above.includes(line));
      if (above.length) flow(above);
      const space = Math.max(0, object.box.top - y);
      if (object.kind === 'figure') children.push(figure(docx, object, left, right, space));
      else {
        // Bitişik iki tabloyu Word birleştirir, araya boş satır gerekir
        children.push(new docx.Paragraph({ spacing: { line: Math.max(20, Math.min(400, twips(space))), lineRule: 'exact' } }));
        children.push(gridTable(docx, object, left, body));
      }
      y = object.box.bottom;
    }
    if (rest.length) flow(rest);
    if (children.length > 0 || isFirst) close();
  }

  const doc = new docx.Document({
    creator: 'Tackla',
    styles: { default: { document: { run: { font: commonFont(pages), size: Math.round(body * 2) } } } },
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: [
            {
              level: 0,
              format: docx.LevelFormat.BULLET,
              text: '•',
              style: { paragraph: { indent: { left: 540, hanging: 270 } } },
            },
          ],
        },
      ],
    },
    sections,
  });
  return docx.Packer.toBlob(doc);
}

function margins(page: PageText) {
  const boxes = [
    ...page.lines.map((line) => ({
      left: line.cells[0].x, right: line.cells[line.cells.length - 1].right, top: line.y - line.size, bottom: line.y,
    })),
    ...page.objects.map((item) => item.box),
  ];
  if (boxes.length === 0) return { left: 60, right: page.width - 60, top: 60, bottom: page.height - 60 };
  const left = Math.max(18, Math.min(...boxes.map((box) => box.left)));
  // Kısa satırlı sayfada sağ boşluk sol kadar sayılır
  const right = Math.min(page.width - 18, Math.max(page.width - left, ...boxes.map((box) => box.right)));
  return { left, right, top: Math.max(18, Math.min(...boxes.map((box) => box.top))), bottom: Math.max(...boxes.map((box) => box.bottom)) };
}

function commonFont(pages: PageText[]): string {
  const counts = new Map<string, number>();
  for (const run of pages.flatMap((page) => page.lines.flatMap((line) => line.cells.flatMap((cell) => cell.runs)))) {
    if (run.font) counts.set(run.font, (counts.get(run.font) ?? 0) + run.text.length);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Calibri';
}

const textRuns = (docx: Docx, runs: Run[], size: number) =>
  runs.map(
    (run) =>
      new docx.TextRun({
        text: run.text,
        bold: run.bold,
        italics: run.italic,
        color: run.color,
        font: run.font,
        superScript: run.isRaised || undefined,
        size: Math.round(size * 2),
      })
  );

/** İşaret kendi yazı tipiyle ayrı bir parça olabilir */
function withoutBullet(runs: Run[]): Run[] {
  const [first, ...rest] = runs;
  const text = first.text.trim();
  if (text.length > 1 || rest.length === 0) return [{ ...first, text: first.text.replace(BULLET, '') }, ...rest];
  return [{ ...rest[0], text: rest[0].text.trimStart() }, ...rest.slice(1)];
}

/** Slayt: yazısız sayfa zemine, her satır kendi yerindeki çerçeveye */
function slide(docx: Docx, page: PageText, { image, lines }: NonNullable<PageText['backdrop']>): Paragraph[] {
  const picture = new docx.ImageRun({
    type: image.type,
    data: image.data,
    transformation: { width: (page.width * 96) / 72, height: (page.height * 96) / 72 },
    floating: {
      behindDocument: true,
      horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.PAGE, offset: 0 },
      verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PAGE, offset: 0 },
    },
  });
  const frames = lines.flatMap((line) =>
    line.cells.map(
      (cell) =>
        new docx.Paragraph({
          spacing: { before: 0, after: 0 },
          frame: {
            type: 'absolute',
            position: { x: twips(cell.x), y: twips(line.y - line.size * 0.95) },
            // Benzer yazı tipi biraz geniş olsa da satır kırılmasın
            width: twips((cell.right - cell.x) * 1.12 + 6),
            height: twips(line.size * 1.2),
            anchor: { horizontal: docx.FrameAnchorType.PAGE, vertical: docx.FrameAnchorType.PAGE },
          },
          children: textRuns(docx, cell.runs, line.size),
        })
    )
  );
  // Word çerçeveyi kendinden sonra gelen paragrafa bağlar: resmin paragrafı en sonda durmalı
  return [...frames, new docx.Paragraph({ children: [picture] })];
}

function paragraph(docx: Docx, block: Block, body: number, startsColumn = false): Paragraph {
  const ratio = block.size / body;
  const isHeading = !block.isBullet && block.runs.map((run) => run.text).join('').length < 120;
  const heading = !isHeading || ratio <= 1.15 ? undefined : ratio > 1.6 ? docx.HeadingLevel.HEADING_1 : docx.HeadingLevel.HEADING_2;
  const runs = (block.isBullet ? withoutBullet(block.runs) : block.runs).map((run) => ({
    ...run,
    // Başlık biçiminin mavi rengi, siyah yazılmış başlığa bulaşmasın
    color: run.color ?? (heading ? '000000' : undefined),
  }));
  return new docx.Paragraph({
    heading,
    alignment: block.isCentered ? docx.AlignmentType.CENTER : block.isJustified && block.lineCount > 2 ? docx.AlignmentType.JUSTIFIED : undefined,
    numbering: block.isBullet ? { reference: 'bullets', level: 0 } : undefined,
    indent: !block.isBullet && block.indent > 4 ? { left: twips(block.indent) } : undefined,
    spacing: {
      before: twips(Math.min(block.before, 150)),
      after: 0,
      line: block.leading > 0 ? Math.round(Math.min(2.5, Math.max(0.9, block.leading / (block.size * 1.2))) * 240) : 240,
    },
    children: [...(startsColumn ? [new docx.TextRun({ children: [new docx.ColumnBreak()] })] : []), ...textRuns(docx, runs, block.size)],
  });
}

function figure(docx: Docx, item: Figure, left: number, right: number, space: number): Paragraph {
  const width = item.box.right - item.box.left;
  const scale = Math.min(1, (right - left) / width);
  const isCentered = Math.abs((item.box.left + item.box.right) / 2 - (left + right) / 2) < 6;
  return new docx.Paragraph({
    alignment: isCentered ? docx.AlignmentType.CENTER : undefined,
    indent: isCentered ? undefined : { left: twips(Math.max(0, item.box.left - left)) },
    spacing: { before: twips(Math.min(space, 150)), after: 0 },
    children: [
      new docx.ImageRun({
        type: item.type,
        data: item.data,
        // Kütüphane 96 dpi piksel bekler
        transformation: { width: (width * scale * 96) / 72, height: ((item.box.bottom - item.box.top) * scale * 96) / 72 },
      }),
    ],
  });
}

function gridTable(docx: Docx, grid: Grid, left: number, body: number): Table {
  const widths = grid.xs.slice(1).map((x, i) => twips(x - grid.xs[i]));
  const border = { style: docx.BorderStyle.SINGLE, size: 4, color: 'A6A6A6' };
  return new docx.Table({
    columnWidths: widths,
    layout: docx.TableLayoutType.FIXED,
    indent: { size: twips(Math.max(0, grid.box.left - left)), type: docx.WidthType.DXA },
    width: { size: widths.reduce((sum, width) => sum + width, 0), type: docx.WidthType.DXA },
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows: grid.ys.slice(1).map(
      (end, row) =>
        new docx.TableRow({
          height: { value: twips(end - grid.ys[row]), rule: docx.HeightRule.ATLEAST },
          children: grid.cells
            .filter((cell) => cell.row === row)
            .map((cell) => {
              const inner = { left: cell.box.left + 4, right: cell.box.right - 4 };
              return new docx.TableCell({
                columnSpan: cell.colSpan,
                rowSpan: cell.rowSpan,
                width: { size: twips(cell.box.right - cell.box.left), type: docx.WidthType.DXA },
                shading: cell.fill ? { type: docx.ShadingType.CLEAR, color: 'auto', fill: cell.fill } : undefined,
                margins: { left: 60, right: 40, top: 0, bottom: 0 },
                verticalAlign: docx.VerticalAlignTable.CENTER,
                children: cell.lines.length
                  ? cell.lines.map(
                      (line) =>
                        new docx.Paragraph({
                          alignment: cellAlignment(docx, line, inner),
                          spacing: { before: 0, after: 0 },
                          children: textRuns(docx, lineRuns(line), line.size),
                        })
                    )
                  : [new docx.Paragraph({ children: [new docx.TextRun({ text: '', size: Math.round(body * 2) })] })],
              });
            }),
        })
    ),
  });
}

function cellAlignment(docx: Docx, line: Line, inner: { left: number; right: number }) {
  const before = line.cells[0].x - inner.left;
  const after = inner.right - line.cells[line.cells.length - 1].right;
  if (before < 6) return undefined;
  if (Math.abs(before - after) < 5) return docx.AlignmentType.CENTER;
  return after < before / 2 ? docx.AlignmentType.RIGHT : undefined;
}

/** Çizgisi olmayan, yalnızca hizalanmış yazılardan oluşan tablo; Word'de de çizgisiz kalır */
function plainTable(docx: Docx, lines: Line[]): Table {
  const columns = findColumns(lines);
  const none = { style: docx.BorderStyle.NONE, size: 0, color: 'auto' };
  const widths = columns.map((column, index) => Math.max(300, twips((columns[index + 1]?.x ?? column.right + 12) - column.x)));
  return new docx.Table({
    columnWidths: widths,
    layout: docx.TableLayoutType.FIXED,
    width: { size: widths.reduce((sum, width) => sum + width, 0), type: docx.WidthType.DXA },
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: lines.map(
      (line) =>
        new docx.TableRow({
          children: columns.map((_, index) => {
            const cells = line.cells.filter((cell) => columnOf(cell, columns) === index);
            return new docx.TableCell({
              width: { size: widths[index], type: docx.WidthType.DXA },
              margins: { left: 0, right: 60, top: 20, bottom: 20 },
              children: [new docx.Paragraph({ children: textRuns(docx, lineRuns({ ...line, cells }), line.size) })],
            });
          }),
        })
    ),
  });
}
