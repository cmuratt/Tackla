import type { ExternalHyperlink, ImageRun, ISectionOptions, Paragraph, Table, TextRun } from 'docx';
import { cellText } from './extract';
import { naturalWidth } from './fonts';
import { ASCENT, layOut, pieceAtom } from './layout';
import type { Align, Atom, Column, Part } from './layout';
import type { Figure, Grid, Line, PageText, Rule, Run } from './types';

interface Block {
  runs: Run[];
  size: number;
  /** İlk ve son satırın yazı çizgisi ile satır aralığı, punto */
  firstY: number;
  lastY: number;
  leading: number;
  align: Align;
  isJustified: boolean;
  lineCount: number;
  bullet?: string;
  /** Bölgenin soluna göre: ilk satır ve sonrakiler */
  first: number;
  indent: number;
  tabs: { at: number; isRight: boolean }[];
  /** Satırlardaki en küçük harf aralığı farkı; iki yana yaslı satırlar yanıltmasın */
  spacing?: number;
}

/** Özel alandaki harfler Wingdings gibi simge yazı tiplerinin madde işaretleridir */
const BULLET = /^([•▪●○◦■▶►➢✓–\ue000-\uf8ff-])\s+/;
const BULLETS = ['•', '○', '■', '▪', '►', '✓', '–', '-'];

function bodySize(pages: PageText[]): number {
  const counts = new Map<number, number>();
  const inCells = (page: PageText) => page.objects.flatMap((item) => (item.kind === 'grid' ? item.cells.flatMap((cell) => cell.lines) : []));
  for (const line of pages.flatMap((page) => [...page.lines, ...inCells(page)])) {
    const size = Math.round(line.size * 2) / 2;
    counts.set(size, (counts.get(size) ?? 0) + line.cells.reduce((sum, cell) => sum + cellText(cell).length, 0));
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11;
}

/** Madde işareti ile yazısı arasına sekme konur, kayan satırlar yazının altına hizalanır */
function lineRuns(line: Line): Run[] {
  return line.cells.flatMap((cell, index) => (index ? [{ text: '\t', bold: false, italic: false }, ...cell.runs] : cell.runs));
}

interface Region {
  left: number;
  right: number;
  /** Sağda yazının kullanabileceği fazladan pay */
  slack: number;
  align?: Align;
}

function toBlocks(lines: Line[], { left, right, align }: Region): Block[] {
  const blocks: Block[] = [];
  const width = right - left;
  let previous: Line | undefined;
  for (const line of lines) {
    const [head] = line.cells;
    const start = head.x;
    const end = line.cells[line.cells.length - 1].right;
    const isSingle = line.cells.length === 1;
    const text = cellText(head);
    const isMarked = head.textX !== undefined || BULLET.test(text);
    let own: Align = 'left';
    if (align) own = align;
    else if (isSingle && !isMarked && start - left > width * 0.04) {
      if (Math.abs((start + end) / 2 - (left + right) / 2) < Math.max(2, width * 0.012)) own = 'center';
      else if (right - end < 2 && start - left > width * 0.3) own = 'right';
    }
    const before = blocks.at(-1);
    const gap = previous ? line.y - previous.y : Infinity;
    const lastCell = previous?.cells.at(-1);
    const word = (/^\S*/.exec(text)?.[0].length ?? 0) * line.size * 0.5;
    // Sıradaki sözcük önceki satıra sığmıyorsa satır kendiliğinden kırılmıştır, paragraf sürüyordur
    // Dar sütunda her satır doluymuş gibi görünür (iletişim bilgisi, liste); ancak cümle sürüyorsa birleştirilir
    // Sağ kenara tam yaslanan satır iki yana yaslı paragraftandır
    const isFlush = own === 'left' && width > line.size * 18 && Math.abs((lastCell?.right ?? 0) - right) < 1;
    const isRunning = isFlush || /^\p{Ll}[\p{L}'’-]*[,;.]?(\s|$)/u.test(text) || (own === 'left' && width > line.size * 24 && !/[.:!?]$/.test(previous ? cellText(previous.cells[0]) : ''));
    const isFull = isRunning && lastCell && previous && (before?.align === 'left'
      ? lastCell.right + word > right - line.size * 0.6
      : lastCell.right - previous.cells[0].x + word > width - line.size * 0.6);
    const isAligned = before && (own !== 'left' ||
      (before.lineCount > 1 || before.bullet || head.textX !== undefined
        ? Math.abs(start - left - before.indent) < 4
        : start - left < before.first + 4 || Math.abs(start - left - before.indent) < 4));
    const spacing = letterSpacing(line);
    if (
      before && previous && isFull && isAligned && isSingle && previous.cells.length === 1 && !isMarked && !head.runs[0].image && before.align === own &&
      Math.abs(before.size - line.size) < 0.6 && gap > 0 && gap < line.size * 1.9 && (before.lineCount === 1 || Math.abs(gap - before.leading) < line.size * 0.3)
    ) {
      const last = before.runs[before.runs.length - 1];
      // Satır sonunda tireyle bölünen kelime birleştirilir
      const isHyphenated = /\p{Ll}-$/u.test(last.text) && /^\p{Ll}/u.test(head.runs[0].text);
      if (before.lineCount === 1) {
        before.leading = gap;
        if (own === 'left') before.indent = start - left;
      }
      before.lineCount++;
      const previousEnd = lastCell?.right ?? 0;
      // Ara satırlar sağ kenara tam yaslanıyorsa iki yana yaslıdır
      before.isJustified = Math.abs(previousEnd - right) < 1.5 && (before.isJustified || before.lineCount === 2);
      last.text = isHyphenated ? last.text.slice(0, -1) : `${last.text.trimEnd()} `;
      before.runs.push(...head.runs.map((run) => ({ ...run })));
      before.lastY = line.y;
      if (spacing !== undefined) before.spacing = Math.min(before.spacing ?? Infinity, spacing);
    } else {
      const mark = BULLET.exec(text)?.[1];
      const runs = lineRuns(line).map((run) => ({ ...run }));
      const textX = head.textX ?? (mark ? start + Math.max(line.size * 0.8, naturalWidth([{ ...head.runs[0], text: `${mark} ` }], line.size)) : undefined);
      const indent = own === 'left' ? Math.max(0, start - left) : 0;
      blocks.push({
        runs, size: line.size, firstY: line.y, lastY: line.y, leading: line.size * 1.2, align: own, isJustified: false, lineCount: 1,
        bullet: mark && (BULLETS.includes(mark) ? mark : '•'),
        first: indent,
        indent: textX !== undefined && own === 'left' ? Math.max(textX - left, mark ? indent + line.size * 0.7 : 0) : indent,
        tabs: line.cells.slice(1).map((cell) => {
          const isRight = right - cell.right < 3;
          return { at: (isRight ? cell.right : cell.x) - left, isRight };
        }),
        spacing,
      });
      if (!mark && head.textX !== undefined && own === 'left') tabAfterMarker(runs);
    }
    previous = line;
  }
  return blocks;
}

/** "1. Yazı" → "1.<sekme>Yazı" */
function tabAfterMarker(runs: Run[]) {
  const index = runs.findIndex((run) => /\S/.test(run.text));
  if (index < 0) return;
  if (/^\s*\S+$/.test(runs[index].text) && runs[index + 1]) runs[index + 1].text = `\t${runs[index + 1].text.trimStart()}`;
  else runs[index].text = runs[index].text.replace(/^(\s*\S+)\s+/, '$1\t');
}

/** Word'deki yazı tipi daha geniş veya darsa harf aralığı farkı, punto */
function letterSpacing(line: Line): number | undefined {
  if (line.cells.length > 1) return undefined;
  const [cell] = line.cells;
  const { length } = cellText(cell);
  if (length < 5 || cell.textX !== undefined) return undefined;
  return (cell.right - cell.x - naturalWidth(cell.runs, line.size)) / length;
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
  return { pages: pages.map((page) => {
      const { y } = page.lines[page.lines.length - 1];
      return { ...page, lines: page.lines.slice(0, -1), pieces: page.pieces.filter((piece) => piece.y < y - 2) };
    }), firstNumber: numbers[0] ?? 1 };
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
    const slack = Math.min(6, page.width - right);
    const margin = {
      top: twips(top), left: twips(left), right: twips(page.width - right - slack),
      // Yazı tipi farkı yüzünden birkaç satır uzarsa sonraki sayfaya taşmasın
      bottom: twips(Math.max(18, page.height - bottom - 40)),
      header: 0, footer: footer ? 480 : 0,
    };
    let isFirst = true;
    const close = (children: (Paragraph | Table)[], columns?: Column[]) => {
      if (children.length === 0 && !isFirst) return;
      sections.push({
        properties: {
          type: isFirst ? docx.SectionType.NEXT_PAGE : docx.SectionType.CONTINUOUS,
          page: { size, margin, pageNumbers: footer && sections.length === 0 ? { start: firstNumber } : undefined },
          column: columns && { count: columns.length, space: twips(columns[1].left - columns[0].right), equalWidth: true },
        },
        footers: footer && { default: footer },
        children,
      });
      isFirst = false;
    };

    const atoms: Atom[] = [
      ...page.pieces.map(pieceAtom),
      ...page.rules.map((rule) => ({ rule, box: rule.box })),
      ...page.objects.map((object) => ({ object, box: object.box })),
    ];
    const region: Region = { left, right, slack };
    let writer = new Writer(docx, region, top, body);
    if (page.panels.length) writer.children.push(await backgrounds(docx, page));
    for (const part of layOut(atoms, right, true)) {
      if (part.kind !== 'columns' || !part.isNewspaper) {
        writer.add(part);
        continue;
      }
      // Gazete düzeni Word'ün kendi sütunlarıyla kurulur, yazı bir sütundan ötekine akar
      const [row] = part.rows;
      const { y } = writer;
      if (writer.children.length) writer.finish();
      close(writer.children);
      const columns = part.columns.map((column, index) => {
        const cell = new Writer(docx, { ...column, slack: 0 }, y, body);
        if (index) cell.children.push(new docx.Paragraph({ spacing: { line: 20, lineRule: 'exact' }, children: [new docx.ColumnBreak()] }));
        for (const inner of layOut(row.cells[index], column.right)) cell.add(inner);
        return cell.children;
      });
      close(columns.flat(), part.columns);
      writer = new Writer(docx, region, part.bottom, body);
    }
    if (writer.children.length > 0 || isFirst) {
      writer.finish();
      close(writer.children);
    }
  }

  const doc = new docx.Document({
    creator: 'Tackla',
    styles: { default: { document: { run: { font: commonFont(pages), size: Math.round(body * 2) } } } },
    numbering: {
      config: BULLETS.map((mark, index) => ({
          reference: `bullet${index}`,
          levels: [
            { level: 0, format: docx.LevelFormat.BULLET, text: mark, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
          ],
        })),
    },
    sections,
  });
  return docx.Packer.toBlob(doc);
}

function margins(page: PageText) {
  const boxes = [
    ...page.lines.map((line) => ({
      left: line.cells[0].x, right: line.cells[line.cells.length - 1].right, top: line.y - line.size * ASCENT, bottom: line.y,
    })),
    ...page.objects.map((item) => item.box),
    ...page.rules.map((rule) => rule.box),
  ];
  if (boxes.length === 0) return { left: 60, right: page.width - 60, top: 60, bottom: page.height - 60 };
  const left = Math.max(10, Math.min(...boxes.map((box) => box.left)));
  // Kısa satırlı sayfada sağ boşluk sol kadar sayılır
  const right = Math.min(page.width - 10, Math.max(page.width - left, ...boxes.map((box) => box.right)));
  return { left, right, top: Math.max(10, Math.min(...boxes.map((box) => box.top))), bottom: Math.max(...boxes.map((box) => box.bottom)) };
}

function commonFont(pages: PageText[]): string {
  const counts = new Map<string, number>();
  for (const run of pages.flatMap((page) => page.lines.flatMap((line) => line.cells.flatMap((cell) => cell.runs)))) {
    if (run.font) counts.set(run.font, (counts.get(run.font) ?? 0) + run.text.length);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Calibri';
}

const pixels = (points: number) => (points * 96) / 72;

function textRuns(docx: Docx, runs: Run[], size: number, spacing = 0): (TextRun | ImageRun | ExternalHyperlink)[] {
  return runs.map((run) => {
    const child = run.image
      ? new docx.ImageRun({
          type: run.image.type,
          data: run.image.data,
          transformation: { width: pixels(run.image.box.right - run.image.box.left), height: pixels(run.image.box.bottom - run.image.box.top) },
        })
      : new docx.TextRun({
          // Sekme düz metin içinde boşluğa dönüşür
          children: run.text.split(/(\t)/).filter(Boolean).map((text) => (text === '\t' ? new docx.Tab() : text)),
          bold: run.bold,
          italics: run.italic,
          color: run.color,
          font: run.font,
          underline: run.isUnderlined ? {} : undefined,
          superScript: run.isRaised || undefined,
          characterSpacing: Math.floor(spacing * 20) || undefined,
          size: Math.round((run.height ?? size) * 2),
        });
    return run.link ? new docx.ExternalHyperlink({ link: run.link, children: [child] }) : child;
  });
}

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

/** Bölümü yukarıdan aşağıya yazar; `y` sayfada gelinen yerdir, her öğe kaynaktaki yüksekliğine bununla oturur. */
class Writer {
  readonly children: (Paragraph | Table)[] = [];
  y: number;
  private readonly docx: Docx;
  private readonly region: Region;
  private readonly body: number;
  private endsWithTable = false;

  constructor(docx: Docx, region: Region, y: number, body: number) {
    this.docx = docx;
    this.region = region;
    this.y = y;
    this.body = body;
  }

  /** Boş ama yüksekliği belli paragraf */
  space(height: number) {
    const line = Math.max(1, Math.min(1500, height));
    this.children.push(new this.docx.Paragraph({ spacing: { before: twips(line - 1), after: 0, line: 20, lineRule: 'exact' } }));
    this.y += line;
    this.endsWithTable = false;
  }

  /** Word hücrenin ve sayfanın sonunda tablo değil paragraf ister */
  finish() {
    if (this.endsWithTable || this.children.length === 0) this.space(1);
  }

  add(part: Part) {
    if (part.kind === 'lines') for (const block of toBlocks(part.lines, this.region)) this.paragraph(block);
    else if (part.kind === 'rule') this.rule(part.rule);
    else if (part.kind === 'columns') this.columns(part);
    else if (part.object.kind === 'figure') this.figure(part.object);
    else {
      this.beforeTable(part.object.box.top);
      this.children.push(gridTable(this.docx, part.object, this.region.left, this.body));
      this.y = part.object.box.bottom;
      this.endsWithTable = true;
    }
  }

  private beforeTable(top: number) {
    // Bitişik iki tabloyu Word birleştirir, araya boş satır gerekir
    if (this.endsWithTable || top - this.y > 0.5) this.space(top - this.y);
  }

  private paragraph(block: Block) {
    const { docx, region } = this;
    const { size, leading, align } = block;
    const top = block.firstY - (leading - size * (1.2 - ASCENT));
    const before = Math.max(0, top - this.y);
    this.y = Math.max(this.y, top) + leading * block.lineCount;
    this.endsWithTable = false;

    const ratio = size / this.body;
    const isShort = block.runs.reduce((sum, run) => sum + run.text.length, 0) < 120;
    const heading =
      block.bullet || !isShort || block.tabs.length || ratio <= 1.15 ? undefined : ratio > 1.6 ? docx.HeadingLevel.HEADING_1 : docx.HeadingLevel.HEADING_2;
    const runs = (block.bullet ? withoutBullet(block.runs) : block.runs).map((run) => ({
      ...run,
      // Başlık biçiminin mavi rengi, siyah yazılmış başlığa bulaşmasın
      color: run.color ?? (heading ? '000000' : undefined),
    }));
    const spacing = Math.max(-0.07 * size, Math.min(0.1 * size, block.spacing ?? 0));
    const hanging = block.indent - block.first;
    const isJustified = block.isJustified && block.lineCount > 2;
    this.children.push(
      new docx.Paragraph({
        heading,
        alignment:
          align === 'center' ? docx.AlignmentType.CENTER : align === 'right' ? docx.AlignmentType.RIGHT : isJustified ? docx.AlignmentType.JUSTIFIED : undefined,
        numbering: block.bullet ? { reference: `bullet${BULLETS.indexOf(block.bullet)}`, level: 0 } : undefined,
        indent: {
          left: twips(block.indent),
          right: align !== 'left' || isJustified ? twips(region.slack) : undefined,
          ...(hanging > 0.5 ? { hanging: twips(hanging) } : hanging < -0.5 ? { firstLine: twips(-hanging) } : {}),
        },
        tabStops: block.tabs.map(({ at, isRight }) => ({
          type: isRight ? docx.TabStopType.RIGHT : docx.TabStopType.LEFT, position: twips(at),
        })),
        // Madde işareti rengini ve boyunu paragraf sonu işaretinden alır
        run: block.bullet ? { color: runs[0].color, size: Math.round(size * 2) } : undefined,
        spacing: {
          before: twips(before), after: 0, line: twips(leading),
          // Seyrek satırda en az değeri yeter: yazı sonradan büyütülürse kesilmez
          lineRule: leading < size * 1.25 ? 'exact' : 'atLeast',
        },
        children: textRuns(docx, runs, size, Math.abs(spacing) > size * 0.006 ? spacing : 0),
      })
    );
  }

  private rule({ box, color }: Rule) {
    const { docx, region } = this;
    const height = box.bottom - box.top;
    const before = Math.max(0, box.top - this.y);
    this.children.push(
      new docx.Paragraph({
        spacing: { before: twips(before), after: 0, line: 20, lineRule: 'exact' },
        indent: { left: twips(Math.max(0, box.left - region.left)), right: twips(Math.max(0, region.right + region.slack - box.right)) },
        border: { top: { style: docx.BorderStyle.SINGLE, size: Math.max(2, Math.min(96, Math.round(height * 8))), color, space: 0 } },
      })
    );
    this.y = Math.max(this.y, box.top) + height + 1;
    this.endsWithTable = false;
  }

  private figure(item: Figure) {
    const { docx, region } = this;
    const { box } = item;
    const width = box.right - box.left;
    const scale = Math.min(1, (region.right + region.slack - region.left) / width);
    const isCentered = Math.abs((box.left + box.right) / 2 - (region.left + region.right) / 2) < 3;
    this.children.push(
      new docx.Paragraph({
        alignment: isCentered ? docx.AlignmentType.CENTER : undefined,
        indent: isCentered ? { right: twips(region.slack) } : { left: twips(Math.max(0, box.left - region.left)) },
        spacing: { before: twips(Math.max(0, box.top - this.y)), after: 0 },
        children: [
          new docx.ImageRun({
            type: item.type,
            data: item.data,
            transformation: { width: pixels(width * scale), height: pixels((box.bottom - box.top) * scale) },
          }),
        ],
      })
    );
    this.y = Math.max(this.y, box.top) + (box.bottom - box.top) * scale + 2;
    this.endsWithTable = false;
  }

  /** Yan yana bölümler çizgisiz tabloya yazılır */
  private columns({ columns, rows, bottom }: Extract<Part, { kind: 'columns' }>) {
    const { docx, region } = this;
    this.beforeTable(rows[0].top);
    const none = { style: docx.BorderStyle.NONE, size: 0, color: 'auto' };
    // Sağa yaslı sütunun payı solundadır: yazı tipi biraz genişse satır kırılmasın
    const starts = columns.map((column, index) =>
      column.align !== 'right' ? column.left : index ? (columns[index - 1].right + column.left) / 2 : Math.min(region.left, column.left)
    );
    const ends = columns.map((_, index) => starts[index + 1] ?? region.right + region.slack);
    const widths = columns.map((_, index) => twips(ends[index] - starts[index]));
    this.children.push(
      new docx.Table({
        columnWidths: widths,
        layout: docx.TableLayoutType.FIXED,
        indent: { size: twips(Math.max(0, starts[0] - region.left)), type: docx.WidthType.DXA },
        width: { size: widths.reduce((sum, width) => sum + width, 0), type: docx.WidthType.DXA },
        margins: { left: 0, right: 0, top: 0, bottom: 0 },
        borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
        rows: rows.map(
          (row, rowIndex) =>
            new docx.TableRow({
              height: { value: twips(Math.max(1, (rows[rowIndex + 1]?.top ?? bottom) - row.top)), rule: docx.HeightRule.ATLEAST },
              children: columns.map((column, index) => {
                // Aradaki boşluğun yarısı yazıya bırakılır: yazı tipi biraz genişse satır kırılmasın
                const gap = ends[index] - column.right;
                const cell = new Writer(docx, { ...column, left: starts[index], slack: gap / 2 }, row.top, this.body);
                for (const part of layOut(row.cells[index], column.right)) cell.add(part);
                cell.finish();
                return new docx.TableCell({
                  width: { size: widths[index], type: docx.WidthType.DXA },
                  margins: { left: 0, right: twips(gap / 2), top: 0, bottom: 0 },
                  children: cell.children,
                });
              }),
            })
        ),
      })
    );
    this.y = Math.max(this.y, bottom);
    this.endsWithTable = true;
  }
}

/** Renkli zeminler sayfadaki yerlerinde, yazının arkasında durur */
async function backgrounds(docx: Docx, page: PageText): Promise<Paragraph> {
  const images = await Promise.all(
    page.panels.map(async ({ box, color }) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 4;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = `#${color}`;
        ctx.fillRect(0, 0, 4, 4);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
      const offset = (points: number) => Math.round(points * 12700);
      return new docx.ImageRun({
        type: 'png',
        data: new Uint8Array((await blob?.arrayBuffer()) ?? []),
        transformation: { width: pixels(box.right - box.left), height: pixels(box.bottom - box.top) },
        floating: {
          behindDocument: true,
          horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.PAGE, offset: offset(box.left) },
          verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PAGE, offset: offset(box.top) },
        },
      });
    })
  );
  return new docx.Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' }, children: images });
}

function gridTable(docx: Docx, grid: Grid, left: number, body: number): Table {
  const widths = grid.xs.slice(1).map((x, i) => twips(x - grid.xs[i]));
  const border = { style: docx.BorderStyle.SINGLE, size: 4, color: grid.borders.color };
  const none = { style: docx.BorderStyle.NONE, size: 0, color: 'auto' };
  const across = grid.borders.isHorizontal ? border : none;
  const down = grid.borders.isVertical ? border : none;
  return new docx.Table({
    columnWidths: widths,
    layout: docx.TableLayoutType.FIXED,
    indent: { size: twips(Math.max(0, grid.box.left - left)), type: docx.WidthType.DXA },
    width: { size: widths.reduce((sum, width) => sum + width, 0), type: docx.WidthType.DXA },
    borders: {
      top: across, bottom: across, insideHorizontal: across, left: down, right: down, insideVertical: down,
    },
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
                verticalAlign: isAtTop(cell) ? docx.VerticalAlignTable.TOP : docx.VerticalAlignTable.CENTER,
                children: cell.lines.length
                  ? cell.lines.map(
                      (line, index) =>
                        new docx.Paragraph({
                          alignment: cellAlignment(docx, line, inner),
                          // Sıkı satırlı tablo sayfadan taşmasın
                          spacing: { before: 0, after: 0, line: twips(cellLeading(cell.lines, index)), lineRule: 'exact' },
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

function isAtTop({ box, lines }: Grid['cells'][number]): boolean {
  if (lines.length === 0) return false;
  const last = lines[lines.length - 1];
  const above = lines[0].y - lines[0].size - box.top;
  const below = box.bottom - last.y - last.size * 0.2;
  return below > above + last.size * 0.6;
}

/** Hücredeki satır aralığı kaynaktakiyle aynı kalır */
function cellLeading(lines: Line[], index: number): number {
  const { size, y } = lines[index];
  const gap = index ? y - lines[index - 1].y : lines[1] ? lines[1].y - y : size * 1.15;
  return Math.max(size, Math.min(size * 1.6, gap));
}

function cellAlignment(docx: Docx, line: Line, inner: { left: number; right: number }) {
  const before = line.cells[0].x - inner.left;
  const after = inner.right - line.cells[line.cells.length - 1].right;
  if (before < 6) return undefined;
  if (Math.abs(before - after) < 5) return docx.AlignmentType.CENTER;
  return after < before / 2 ? docx.AlignmentType.RIGHT : undefined;
}
