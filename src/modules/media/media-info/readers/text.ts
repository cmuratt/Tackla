import { t } from '../../../../i18n';
import { group, number, type InfoGroup } from '../format';

type CommentStyle = 'slash' | 'hash' | 'dash' | 'percent' | 'markup' | 'css' | null;

const LANGUAGES: Record<string, [name: string, comments: CommentStyle]> = {
  js: ['JavaScript', 'slash'], mjs: ['JavaScript', 'slash'], cjs: ['JavaScript', 'slash'], jsx: ['JavaScript (React)', 'slash'],
  ts: ['TypeScript', 'slash'], tsx: ['TypeScript (React)', 'slash'], java: ['Java', 'slash'], kt: ['Kotlin', 'slash'],
  c: ['C', 'slash'], h: ['C / C++', 'slash'], cpp: ['C++', 'slash'], cc: ['C++', 'slash'], hpp: ['C++', 'slash'],
  cs: ['C#', 'slash'], go: ['Go', 'slash'], rs: ['Rust', 'slash'], swift: ['Swift', 'slash'], dart: ['Dart', 'slash'],
  php: ['PHP', 'slash'], scala: ['Scala', 'slash'], groovy: ['Groovy', 'slash'], ino: ['Arduino', 'slash'], m: ['Objective-C / MATLAB', 'slash'],
  py: ['Python', 'hash'], rb: ['Ruby', 'hash'], sh: ['Shell', 'hash'], bash: ['Shell', 'hash'], ps1: ['PowerShell', 'hash'],
  pl: ['Perl', 'hash'], r: ['R', 'hash'], yml: ['YAML', 'hash'], yaml: ['YAML', 'hash'], toml: ['TOML', 'hash'], ini: ['INI', 'hash'],
  sql: ['SQL', 'dash'], lua: ['Lua', 'dash'], hs: ['Haskell', 'dash'], tex: ['LaTeX', 'percent'],
  html: ['HTML', 'markup'], htm: ['HTML', 'markup'], xml: ['XML', 'markup'], vue: ['Vue', 'markup'], svelte: ['Svelte', 'markup'],
  css: ['CSS', 'css'], scss: ['SCSS', 'slash'], less: ['Less', 'slash'], bat: ['Batch', null],
  json: ['JSON', null], ipynb: ['Jupyter Notebook', null], md: ['Markdown', null], csv: ['CSV', null], tsv: ['TSV', null],
  srt: ['SRT', null], vtt: ['WebVTT', null],
};

const COMMENTS: Record<Exclude<CommentStyle, null>, { line?: RegExp; open?: string; close?: string }> = {
  slash: { line: /^\/\//, open: '/*', close: '*/' },
  hash: { line: /^#(?!!)/ },
  dash: { line: /^--/, open: '/*', close: '*/' },
  percent: { line: /^%/ },
  markup: { open: '<!--', close: '-->' },
  css: { open: '/*', close: '*/' },
};

export const isKnownText = (extension: string) => extension in LANGUAGES || ['txt', 'log', 'cfg', 'conf', 'env'].includes(extension);

function decode(bytes: Uint8Array): { text: string; encoding: string } {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(bytes), encoding: 'UTF-16 LE' };
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(bytes), encoding: 'UTF-16 BE' };
  const hasMark = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return { text, encoding: hasMark ? 'UTF-8 (BOM)' : 'UTF-8' };
  } catch {
    return { text: new TextDecoder('windows-1254').decode(bytes), encoding: 'Windows-1254 / ANSI' };
  }
}

/** Yorum işaretlerini ve kapanan tırnakları temizler */
const clean = (text: string) =>
  text.replace(/(\*\/|-->|["'`,;]+|(?<=\d)\.)\s*$/, '').replace(/^["'`\s]+/, '').trim().slice(0, 120);

function unique(values: string[]): string {
  const seen = new Map<string, string>();
  for (const value of values.map(clean)) if (value) seen.set(value.toLocaleLowerCase('tr'), value);
  return [...seen.values()].slice(0, 5).join(', ');
}

const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((match) => match[1]);

/** Kodun içinde yazılı olan yazar bilgisi; dosya sisteminin sahibi tarayıcıya verilmez */
function findOwners(text: string, extension: string) {
  const head = text.split('\n', 200).join('\n');
  const authors = [
    ...all(text, /@authors?[ \t:]+(.+)/gi),
    ...all(text, /__author__\s*=\s*(.+)/g),
    ...all(text, /\\author\{([^}]+)\}/g),
    ...all(head, /<meta\s+name=["']author["']\s+content=["']([^"']+)/gi),
    ...all(head, /^[\s/*#%;<!-]*(?:authors?|yazan|yazar|hazırlayan|geliştiren|geliştirici|developers?|programmer|maintainer|coded by|written by|created by|oluşturan)[ \t]*[:=][ \t]*(.+)/gim),
    ...all(head, /^[\s/*#%;<!-]*(?:created|written|coded|developed) by[ \t]+(.+?)(?:[ \t]+on[ \t]+.+)?\.?$/gim),
  ];
  const dates = [
    ...all(head, /^[\s/*#%;<!-]*(?:date|created|created on|tarih|oluşturulma)[ \t]*[:=][ \t]*(.*\d.*)/gim),
    ...all(head, /(?:created|written) by .+? on ([\d./-]+)/gi),
  ];
  const versions = [
    ...all(head, /@version[ \t:]+(.+)/gi),
    ...all(head, /__version__\s*=\s*(.+)/g),
    ...all(head, /^[\s/*#%;<!-]*(?:version|sürüm)[ \t]*[:=][ \t]*(.+)/gim),
  ];
  const copyrights = all(head, /((?:copyright|©|telif hakkı)[^\n]*\d{4}[^\n]*)/gi);
  let license = /SPDX-License-Identifier:\s*([\w.+-]+)/.exec(head)?.[1] ?? /@license[ \t:]+(.+)/i.exec(head)?.[1] ?? '';
  if (!license) license = /\b(MIT License|Apache License|GNU (?:Lesser |Affero )?General Public License|BSD \d-Clause|Mozilla Public License)\b/i.exec(head)?.[1] ?? '';

  if (extension === 'json') {
    try {
      const data = JSON.parse(text) as Record<string, unknown> | null;
      const name = (value: unknown): string =>
        typeof value === 'string' ? value : typeof value === 'object' && value && 'name' in value ? String(value.name) : '';
      if (data && !Array.isArray(data)) {
        authors.push(name(data.author), ...(Array.isArray(data.contributors) ? data.contributors.map(name) : []));
        if (typeof data.version === 'string') versions.push(data.version);
        if (typeof data.license === 'string') license ||= data.license;
      }
    } catch {
      // Bozuk JSON; aşağıda ayrıca belirtilir
    }
  }
  return { authors: unique(authors), dates: unique(dates), versions: unique(versions), copyrights: unique(copyrights), license: clean(license) };
}

function countLines(lines: string[], style: CommentStyle) {
  let blank = 0;
  let comment = 0;
  let isInside = false;
  const rules = style ? COMMENTS[style] : null;
  for (const line of lines) {
    const text = line.trim();
    if (!text) blank++;
    else if (isInside) {
      comment++;
      if (rules?.close && text.includes(rules.close)) isInside = false;
    } else if (rules?.line?.test(text)) comment++;
    else if (rules?.open && text.startsWith(rules.open)) {
      comment++;
      isInside = !text.slice(rules.open.length).includes(rules.close!);
    }
  }
  return { blank, comment };
}

function indentOf(lines: string[]): string {
  const tabs = lines.filter((line) => line.startsWith('\t')).length;
  const widths = lines.map((line) => /^ +(?=\S)/.exec(line)?.[0].length ?? 0).filter((width) => width > 1);
  if (tabs === 0 && widths.length === 0) return '';
  if (tabs > widths.length) return t('Sekme');
  const size = [4, 2, 3, 8].find((width) => widths.filter((value) => value % width === 0).length > widths.length * 0.85);
  return size ? t('{0} boşluk', size) : t('Karışık');
}

function structureOf(text: string, extension: string): InfoGroup[] {
  if (extension === 'json') {
    try {
      const data: unknown = JSON.parse(text);
      return group('JSON', [
        [t('Geçerli'), t('Evet')],
        [t('Kök öğe'), Array.isArray(data) ? t('Liste, {0} öğe', data.length) : typeof data === 'object' && data ? t('Nesne, {0} alan', Object.keys(data).length) : typeof data],
      ]);
    } catch (err) {
      return group('JSON', [[t('Geçerli'), t('Hayır: {0}', (err as Error).message)]]);
    }
  }
  if (extension === 'csv' || extension === 'tsv') {
    const [first = '', ...rest] = text.trim().split(/\r?\n/);
    const separator = extension === 'tsv' ? '\t' : [';', ',', '\t'].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a));
    const columns = first.split(separator);
    return group(t('Tablo'), [
      [t('Satır sayısı'), rest.length + 1],
      [t('Sütun sayısı'), columns.length],
      [t('Ayraç'), separator === '\t' ? t('Sekme') : separator],
      [t('İlk satır'), columns.slice(0, 8).join(', ').slice(0, 200)],
    ]);
  }
  if (extension === 'ipynb') {
    try {
      const { cells = [], metadata = {} } = JSON.parse(text) as { cells?: { cell_type: string }[]; metadata?: { kernelspec?: { display_name?: string } } };
      return group('Jupyter', [
        [t('Kod hücresi'), cells.filter((cell) => cell.cell_type === 'code').length],
        [t('Metin hücresi'), cells.filter((cell) => cell.cell_type === 'markdown').length],
        [t('Çekirdek'), metadata.kernelspec?.display_name],
      ]);
    } catch {
      return [];
    }
  }
  return [];
}

export async function readText(file: File, extension: string): Promise<InfoGroup[]> {
  const { text, encoding } = decode(new Uint8Array(await file.arrayBuffer()));
  const lines = text.split(/\r\n|\r|\n/);
  const [language, style] = LANGUAGES[extension] ?? ['', null];
  const isCode = style !== null || extension === 'json';
  const { blank, comment } = countLines(lines, style);
  const words = text.match(/[\p{L}\p{N}_]+/gu)?.length ?? 0;
  const windows = text.split('\r\n').length - 1;
  const unix = text.split('\n').length - 1 - windows;
  const owners = findOwners(text, extension);
  return [
    ...(isCode || owners.authors || owners.copyrights
      ? group(t('Sahibi ve düzenleme'), [
          [t('Yazar'), owners.authors || t('Dosyada yazmıyor')],
          [t('Telif hakkı'), owners.copyrights],
          [t('Lisans'), owners.license],
          [t('Sürüm'), owners.versions],
          [t('Yazılan tarih'), owners.dates],
        ])
      : []),
    ...structureOf(text, extension),
    ...group(isCode ? t('Kod') : t('Metin'), [
      [t('Dil'), language],
      [t('Çalıştırıcı'), /^#!\s*(.+)/.exec(lines[0])?.[1]],
      [t('Satır sayısı'), lines.length],
      [t('Boş satır'), blank],
      [t('Yorum satırı'), style ? comment : ''],
      [t('Kelime sayısı'), isCode ? '' : words],
      [t('Karakter sayısı'), text.length],
      [t('En uzun satır'), t('{0} karakter', number(lines.reduce((max, line) => Math.max(max, line.length), 0)))],
      [t('Girinti'), isCode ? indentOf(lines) : ''],
      [t('Karakter kodlaması'), encoding],
      [t('Satır sonu'), windows && unix ? t('Karışık') : windows ? 'Windows (CRLF)' : unix ? 'Unix (LF)' : ''],
    ]),
  ];
}

export async function readEmail(file: File): Promise<InfoGroup[]> {
  const raw = decode(new Uint8Array(await file.arrayBuffer())).text;
  const head = raw.split(/\r?\n\r?\n/, 1)[0].replace(/\r?\n[ \t]+/g, ' ');
  const field = (name: string) => {
    const value = new RegExp(`^${name}:\\s*(.+)$`, 'im').exec(head)?.[1] ?? '';
    // "=?utf-8?B?...?=" kodlu başlıklar
    return value.replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=\s*/gi, (whole, charset: string, kind: string, data: string) => {
      try {
        const binary = /b/i.test(kind) ? atob(data) : data.replace(/_/g, ' ').replace(/=([\dA-F]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
        return new TextDecoder(charset).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
      } catch {
        return whole;
      }
    });
  };
  return group(t('E-posta'), [
    [t('Gönderen'), field('From')],
    [t('Alıcı'), field('To')],
    [t('Konu'), field('Subject')],
    [t('Tarih'), field('Date')],
    [t('Ek sayısı'), raw.match(/^Content-Disposition:\s*attachment/gim)?.length],
  ]);
}
