import { measure } from './fonts';
import type { Cv, CvLanguage, CvSettings, Entry, Layout, Mark, Weight } from './types';

export const PAGE = { width: 595.28, height: 841.89 };

/** Belgeye basılan başlıklar: arayüzün değil, CV'nin dilinde */
const HEADINGS: Record<CvLanguage, Record<'summary' | 'jobs' | 'schools' | 'projects' | 'skills' | 'languages' | 'extra' | 'contact', string>> = {
  tr: {
    summary: 'Hakkımda',
    jobs: 'İş Deneyimi',
    schools: 'Eğitim',
    projects: 'Projeler',
    skills: 'Yetenekler',
    languages: 'Diller',
    extra: 'Ek Bilgiler',
    contact: 'İletişim',
  },
  en: {
    summary: 'About Me',
    jobs: 'Work Experience',
    schools: 'Education',
    projects: 'Projects',
    skills: 'Skills',
    languages: 'Languages',
    extra: 'Additional Information',
    contact: 'Contact',
  },
};

const INK = '#1f2328';
const SOFT = '#5a626b';

interface Column {
  x: number;
  width: number;
  top: number;
  /** İkinci ve sonraki sayfalarda başlangıç */
  nextTop: number;
}

interface TextStyle {
  size: number;
  weight?: Weight;
  color?: string;
  indent?: number;
  leading?: number;
}

const BOTTOM = PAGE.height - 44;

const listOf = (text: string) =>
  text
    .split(/[\n,;]/)
    .map((item) => item.trim())
    .filter(Boolean);

const linesOf = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const toUrl = (text: string) => {
  if (/^\S+@\S+\.\S+$/.test(text)) return `mailto:${text}`;
  if (/^https?:\/\//i.test(text)) return text;
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? `https://${text}` : null;
};

/** Yazıyı sütunun altına ekleyerek ilerler, yer kalmayınca yeni sayfaya geçer */
class Flow {
  page = 0;
  y: number;
  readonly marks: Mark[];
  readonly column: Column;
  private readonly settings: CvSettings;

  constructor(marks: Mark[], column: Column, settings: CvSettings) {
    this.marks = marks;
    this.column = column;
    this.settings = settings;
    this.y = column.top;
  }

  need(height: number) {
    if (this.y + height > BOTTOM && this.y > this.column.nextTop) {
      this.page++;
      this.y = this.column.nextTop;
    }
  }

  width(text: string, size: number, weight: Weight = 400) {
    return measure(text, size, weight, this.settings.template);
  }

  wrap(text: string, size: number, weight: Weight, width: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (let word of text.split(/\s+/)) {
      const joined = line ? `${line} ${word}` : word;
      if (this.width(joined, size, weight) <= width) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      // Satıra sığmayan tek kelime (uzun adres) bölünür
      while (this.width(word, size, weight) > width && word.length > 1) {
        let count = word.length - 1;
        while (count > 1 && this.width(word.slice(0, count), size, weight) > width) count--;
        lines.push(word.slice(0, count));
        word = word.slice(count);
      }
      line = word;
    }
    if (line) lines.push(line);
    return lines;
  }

  put(text: string, x: number, style: TextStyle) {
    const { size, weight = 400, color = INK } = style;
    this.marks.push({ kind: 'text', page: this.page, x, y: this.y + size * 0.8, text, size, weight, color });
  }

  text(text: string, style: TextStyle & { bullet?: boolean; link?: string | null }) {
    const { size, weight = 400, leading = 1.35, bullet, link } = style;
    const indent = bullet ? 10 : (style.indent ?? 0);
    const x = this.column.x + indent;
    this.wrap(text, size, weight, this.column.width - indent).forEach((line, index) => {
      this.need(size * leading);
      if (bullet && index === 0) this.put('•', this.column.x + 1, style);
      this.put(line, x, style);
      if (link) {
        const width = this.width(line, size, weight);
        this.marks.push({ kind: 'link', page: this.page, x, y: this.y, width, height: size * 1.1, url: link });
      }
      this.y += size * leading;
    });
  }

  rect(height: number, color: string, width = this.column.width, x = this.column.x) {
    this.marks.push({ kind: 'rect', page: this.page, x, y: this.y, width, height, color });
  }

  space(height: number) {
    this.y += height;
  }

  paragraphs(text: string, style: TextStyle) {
    const lines = linesOf(text);
    const isList = lines.length > 1 || /^[-•*]\s/.test(lines[0] ?? '');
    lines.forEach((line) => this.text(isList ? line.replace(/^[-•*]\s*/, '') : line, { ...style, bullet: isList }));
  }

  entries(list: Entry[], size: number, accent: string) {
    list.forEach((entry, index) => {
      if (index > 0) this.space(size * 0.7);
      this.need(size * 5); // başlık açıklamasından ayrı sayfada kalmasın
      const dates = [entry.start, entry.end].map((date) => date.trim()).filter(Boolean).join(' – ');
      const datesWidth = dates ? this.width(dates, size - 0.5) + 12 : 0;
      const title = entry.title.trim() || entry.place.trim();
      const lines = this.wrap(title, size + 1, 700, this.column.width - datesWidth);
      if (dates) {
        this.put(dates, this.column.x + this.column.width - datesWidth + 12, { size: size - 0.5, color: SOFT });
      }
      lines.forEach((line) => {
        this.put(line, this.column.x, { size: size + 1, weight: 700 });
        this.y += (size + 1) * 1.3;
      });
      if (lines.length === 0 && dates) this.y += size * 1.3;
      if (entry.title.trim() && entry.place.trim()) this.text(entry.place.trim(), { size, color: accent, leading: 1.4 });
      if (entry.text.trim()) {
        this.space(1.5);
        this.paragraphs(entry.text, { size });
      }
    });
  }
}

const filled = (list: Entry[]) => list.filter((entry) => entry.title.trim() || entry.place.trim() || entry.text.trim());

/** Koyu zeminde beyaz, açık zeminde koyu yazı */
const onColor = (hex: string) => {
  const value = parseInt(hex.slice(1), 16);
  const light = 0.3 * ((value >> 16) & 255) + 0.59 * ((value >> 8) & 255) + 0.11 * (value & 255);
  return light > 160 ? INK : '#ffffff';
};

export function layoutCv(cv: Cv, settings: CvSettings): Layout {
  return settings.template === 'modern' ? modern(cv, settings) : single(cv, settings);
}

type Section = keyof (typeof HEADINGS)['tr'];

function modern(cv: Cv, settings: CvSettings): Layout {
  const { color, language } = settings;
  const titles = HEADINGS[language];
  const side = 186;
  const marks: Mark[] = [];
  const main = new Flow(marks, { x: side + 26, width: PAGE.width - side - 26 - 36, top: 44, nextTop: 44 }, settings);
  const aside = new Flow(marks, { x: 22, width: side - 40, top: 40, nextTop: 44 }, settings);
  const light = onColor(color);

  if (cv.name.trim()) main.text(cv.name.trim(), { size: 26, weight: 700, leading: 1.12 });
  if (cv.headline.trim()) main.text(cv.headline.trim(), { size: 13, color, leading: 1.4 });
  const section = (title: Section, draw: () => void) => {
    main.space(main.y > main.column.nextTop + 1 ? 16 : 0);
    main.need(64);
    main.text(titles[title], { size: 13.5, weight: 700, color, leading: 1.3 });
    main.rect(1, color);
    main.space(8);
    draw();
  };
  if (cv.summary.trim()) section('summary', () => main.text(cv.summary.replace(/\s+/g, ' ').trim(), { size: 10.5 }));
  for (const key of ['jobs', 'schools', 'projects'] as const) {
    const list = filled(cv[key]);
    if (list.length > 0) section(key, () => main.entries(list, 10.5, color));
  }
  if (cv.extra.trim()) section('extra', () => main.paragraphs(cv.extra, { size: 10.5 }));

  if (cv.photo) {
    const size = 112;
    marks.push({ kind: 'photo', page: 0, x: (side - size) / 2, y: aside.y, size });
    aside.space(size + 22);
  }
  const block = (title: Section, items: string[], hasBullets: boolean) => {
    if (items.length === 0) return;
    aside.need(50);
    aside.text(titles[title], { size: 12.5, weight: 700, color: light, leading: 1.3 });
    aside.rect(0.8, light, 26);
    aside.space(8);
    items.forEach((item) => {
      aside.text(item, { size: 10, color: light, bullet: hasBullets, link: hasBullets ? null : toUrl(item) });
      aside.space(2.5);
    });
    aside.space(16);
  };
  block('contact', [cv.phone, cv.email, cv.city, ...linesOf(cv.links)].map((item) => item.trim()).filter(Boolean), false);
  block('skills', listOf(cv.skills), true);
  block('languages', listOf(cv.languages), true);

  const pages = Math.max(main.page, aside.page) + 1;
  const bands: Mark[] = Array.from({ length: pages }, (_, page) => ({
    kind: 'rect',
    page,
    x: 0,
    y: 0,
    width: side,
    height: PAGE.height,
    color,
  }));
  return { marks: [...bands, ...marks], pages };
}

function single(cv: Cv, settings: CvSettings): Layout {
  const { color, language, template } = settings;
  const titles = HEADINGS[language];
  const isClassic = template === 'classic';
  const margin = 54;
  const size = isClassic ? 11 : 10;
  const marks: Mark[] = [];
  const photo = cv.photo ? 82 : 0;
  const full: Column = { x: margin, width: PAGE.width - margin * 2, top: 48, nextTop: 48 };
  const head = new Flow(marks, { ...full, width: full.width - (photo ? photo + 18 : 0) }, settings);

  if (photo) marks.push({ kind: 'photo', page: 0, x: margin + full.width - photo, y: 46, size: photo });
  const isCentered = isClassic && !photo;
  const headLine = (text: string, style: TextStyle) => {
    const { size: fontSize, weight = 400, leading = 1.35 } = style;
    head.wrap(text, fontSize, weight, head.column.width).forEach((line) => {
      const shift = isCentered ? (head.column.width - head.width(line, fontSize, weight)) / 2 : 0;
      head.put(line, head.column.x + shift, style);
      head.y += fontSize * leading;
    });
  };
  if (cv.name.trim()) headLine(cv.name.trim(), { size: isClassic ? 25 : 23, weight: 700, color, leading: 1.15 });
  if (cv.headline.trim()) headLine(cv.headline.trim(), { size: 12.5, color: SOFT, leading: 1.45 });

  // İletişim bilgileri tek satırda, sığmazsa alta geçer
  const contacts = [cv.email, cv.phone, cv.city, ...linesOf(cv.links)].map((item) => item.trim()).filter(Boolean);
  const gap = head.width('   |   ', size);
  const rows: string[][] = [];
  let used = Infinity;
  for (const item of contacts) {
    const width = head.width(item, size);
    if (used + gap + width > head.column.width) {
      rows.push([]);
      used = -gap;
    }
    rows[rows.length - 1].push(item);
    used += gap + width;
  }
  head.space(2);
  for (const row of rows) {
    const total = row.reduce((sum, item) => sum + head.width(item, size), 0) + gap * (row.length - 1);
    let x = head.column.x + (isCentered ? (head.column.width - total) / 2 : 0);
    row.forEach((item, index) => {
      if (index > 0) {
        head.put('|', x + gap / 2 - head.width('|', size) / 2, { size, color: SOFT });
        x += gap;
      }
      const width = head.width(item, size);
      head.put(item, x, { size });
      const url = toUrl(item);
      if (url) marks.push({ kind: 'link', page: 0, x, y: head.y, width, height: size * 1.1, url });
      x += width;
    });
    head.y += size * 1.45;
  }

  const body = new Flow(marks, full, settings);
  body.y = Math.max(head.y, photo ? 46 + photo : 0) + 4;
  const section = (title: Section, draw: () => void) => {
    body.space(isClassic ? 13 : 15);
    body.need(62);
    if (isClassic) {
      body.text(titles[title].toLocaleUpperCase(language), { size: 11.5, weight: 700, color, leading: 1.35 });
      body.rect(0.8, color);
      body.space(7);
    } else {
      body.text(titles[title], { size: 13, weight: 700, color, leading: 1.5 });
      body.space(2);
    }
    draw();
  };
  if (cv.summary.trim()) section('summary', () => body.text(cv.summary.replace(/\s+/g, ' ').trim(), { size }));
  for (const key of ['jobs', 'schools', 'projects'] as const) {
    const list = filled(cv[key]);
    if (list.length > 0) section(key, () => body.entries(list, size, SOFT));
  }
  for (const key of ['skills', 'languages'] as const) {
    const list = listOf(cv[key]);
    if (list.length > 0) section(key, () => body.text(list.join(', '), { size }));
  }
  if (cv.extra.trim()) section('extra', () => body.paragraphs(cv.extra, { size }));
  return { marks, pages: body.page + 1 };
}
