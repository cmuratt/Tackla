import type { Paragraph, Table } from 'docx';
import { cellText, columnOf, findColumns, toRows } from './extract';
import type { Line, PageText, Run } from './types';

interface Block {
  runs: Run[];
  size: number;
  isCentered: boolean;
  isBullet: boolean;
}

const BULLET = /^[•▪●○◦■–-]\s+/;

function bodySize(pages: PageText[]): number {
  const counts = new Map<number, number>();
  for (const line of pages.flatMap((page) => page.lines)) {
    const size = Math.round(line.size * 2) / 2;
    counts.set(size, (counts.get(size) ?? 0) + line.cells.reduce((sum, cell) => sum + cellText(cell).length, 0));
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11;
}

/** Gazete düzenindeki iki sütunlu sayfada önce sol, sonra sağ sütun okunur. */
function readingOrder(page: PageText): Line[][] {
  const columns = findColumns(page.lines);
  const isNewspaper =
    columns.length === 2 &&
    columns.every((column) => column.right - column.x > page.width * 0.3) &&
    page.lines.filter((line) => line.cells.length === 2).length > 8;
  if (!isNewspaper) return [page.lines];
  const result: Line[][] = [];
  let sides: [Line[], Line[]] = [[], []];
  const flush = () => {
    result.push(...sides.filter((side) => side.length > 0));
    sides = [[], []];
  };
  for (const line of page.lines) {
    if (line.cells.some((cell) => cell.x < columns[0].right - 5 && cell.right > columns[1].x + 5)) {
      flush();
      result.push([line]);
      continue;
    }
    for (const side of [0, 1] as const) {
      const cells = line.cells.filter((cell) => columnOf(cell, columns) === side);
      if (cells.length) sides[side].push({ ...line, cells });
    }
  }
  flush();
  return result;
}

const lineRuns = (line: Line): Run[] =>
  line.cells.flatMap((cell, index) => (index ? [{ text: '\t', bold: false, italic: false }, ...cell.runs] : cell.runs));

function toBlocks(lines: Line[], page: PageText): Block[] {
  const left = Math.min(...lines.map((line) => line.cells[0].x));
  const right = Math.max(...lines.map((line) => line.cells[line.cells.length - 1].right));
  const blocks: Block[] = [];
  let previous: Line | undefined;
  for (const line of lines) {
    const start = line.cells[0].x;
    const end = line.cells[line.cells.length - 1].right;
    const width = right - left;
    const isCentered =
      start - left > width * 0.08 && Math.abs((start + end) / 2 - page.width / 2) < page.width * 0.02;
    const isBullet = BULLET.test(cellText(line.cells[0]));
    const before = blocks.at(-1);
    const previousEnd = previous?.cells[previous.cells.length - 1].right ?? 0;
    const gap = previous ? line.y - previous.y : Infinity;
    const continues =
      before && previous && !isBullet && before.isCentered === isCentered &&
      Math.abs(before.size - line.size) < 0.6 && gap > 0 && gap < line.size * 1.9 &&
      // Önceki satır sağa kadar dolmuşsa paragraf sürüyordur
      (previousEnd > left + width * 0.84 || isCentered) && line.cells.length === 1 && start - left < width * 0.12 + (isCentered ? width : 0);
    if (continues) {
      const last = before.runs[before.runs.length - 1];
      // Satır sonunda tireyle bölünen kelime birleştirilir
      const isHyphenated = /\p{Ll}-$/u.test(last.text) && /^\p{Ll}/u.test(line.cells[0].runs[0].text);
      last.text = isHyphenated ? last.text.slice(0, -1) : `${last.text.trimEnd()} `;
      before.runs.push(...lineRuns(line));
    } else blocks.push({ runs: lineRuns(line).map((run) => ({ ...run })), size: line.size, isCentered, isBullet });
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

export async function buildWord(pages: PageText[]): Promise<Blob> {
  const docx = await import('docx');
  const body = bodySize(pages);
  const children: (Paragraph | Table)[] = [];
  for (const page of pages) {
    for (const part of readingOrder(page).flatMap(splitTables)) {
      if (part.isTable) {
        const columns = findColumns(part.lines);
        const rows = toRows(part.lines, columns);
        const total = columns[columns.length - 1].right - columns[0].x;
        const widths = columns.map((column, index) =>
          Math.max(400, Math.round((((columns[index + 1]?.x ?? column.right) - column.x) / total) * 9000))
        );
        children.push(
          new docx.Table({
            columnWidths: widths,
            width: { size: widths.reduce((sum, width) => sum + width, 0), type: docx.WidthType.DXA },
            rows: rows.map(
              (row) =>
                new docx.TableRow({
                  children: row.map(
                    (text, index) =>
                      new docx.TableCell({
                        width: { size: widths[index], type: docx.WidthType.DXA },
                        margins: { left: 80, right: 80, top: 40, bottom: 40 },
                        children: [
                          new docx.Paragraph({ children: [new docx.TextRun({ text, size: Math.round(part.lines[0].size * 2) })] }),
                        ],
                      })
                  ),
                })
            ),
          }),
          new docx.Paragraph({})
        );
        continue;
      }
      for (const block of toBlocks(part.lines, page)) {
        const ratio = block.size / body;
        const heading =
          ratio > 1.6 ? docx.HeadingLevel.HEADING_1 : ratio > 1.15 ? docx.HeadingLevel.HEADING_2 : undefined;
        const runs = block.runs.map((run, index) => ({
          ...run,
          text: block.isBullet && index === 0 ? run.text.replace(BULLET, '') : run.text,
        }));
        children.push(
          new docx.Paragraph({
            heading,
            alignment: block.isCentered ? docx.AlignmentType.CENTER : undefined,
            bullet: block.isBullet ? { level: 0 } : undefined,
            spacing: { after: block.isBullet ? 60 : 140 },
            children: runs.map(
              (run) =>
                new docx.TextRun({
                  text: run.text,
                  bold: run.bold,
                  italics: run.italic,
                  size: Math.round(block.size * 2),
                  color: heading ? '000000' : undefined,
                })
            ),
          })
        );
      }
    }
  }
  const { width, height } = pages[0];
  const doc = new docx.Document({
    creator: 'Tackla',
    styles: { default: { document: { run: { font: 'Calibri', size: Math.round(body * 2) } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: Math.round(Math.min(width, height) * 20), height: Math.round(Math.max(width, height) * 20),
              orientation: width > height ? docx.PageOrientation.LANDSCAPE : docx.PageOrientation.PORTRAIT },
            margin: { top: 1200, bottom: 1200, left: 1300, right: 1300 },
          },
        },
        children,
      },
    ],
  });
  return docx.Packer.toBlob(doc);
}
