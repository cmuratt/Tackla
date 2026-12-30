import type { Run } from './types';

export interface FontStyle {
  bold: boolean;
  italic: boolean;
  font?: string;
  /** İkon yazı tipinin harfleri anlamsızdır (# gibi), sayfadan resim olarak alınır */
  isIcon?: boolean;
}

const KNOWN: [RegExp, string][] = [
  [/^times/i, 'Times New Roman'],
  [/^(arial|helvetica|liberationsans|arimo)/i, 'Arial'],
  [/^(calibri|carlito)/i, 'Calibri'],
  [/^(cambria|caladea)/i, 'Cambria'],
  [/^courier/i, 'Courier New'],
];

const FALLBACK: Record<string, string> = { serif: 'Times New Roman', 'sans-serif': 'Calibri', monospace: 'Courier New' };

/** LaTeX yazı tipleri kalın ve eğikliği adında kısaltmayla taşır: SFSX = sans kalın, CMTI = eğik */
function latexStyle(name: string): FontStyle | undefined {
  const match = /^(?:SF|CM|EC|TC)(SSBX|SSI|SSDC|SS|SX|SI|SO|BXTI|BXSL|BX|BI|BL|B|TI|SL|U|CSC|CC|XC|TT|ST|IT|RM|R)\d*$/i.exec(name);
  if (match) {
    const code = match[1].toUpperCase();
    return {
      bold: /^(SSBX|SSDC|SX|SO|BX|BI|BL|B|XC)/.test(code),
      italic: /^(SSI|SI|SO|BXTI|BXSL|BI|TI|SL|ST|IT)$/.test(code),
      font: /^S[SXIO]/.test(code) ? 'Calibri' : /^(TT|ST|IT)$/.test(code) ? 'Courier New' : 'Times New Roman',
    };
  }
  const modern = /^LM(Roman|Sans|Mono)/i.exec(name);
  if (!modern) return undefined;
  return {
    bold: /bold|demi/i.test(name), italic: /italic|oblique|slanted/i.test(name),
    font: { roman: 'Times New Roman', sans: 'Calibri', mono: 'Courier New' }[modern[1].toLowerCase()],
  };
}

const SAMPLE = 'mwIğŞ 0123 fjQ';
let ruler: CanvasRenderingContext2D | null | undefined;
const installed = new Map<string, boolean>();

function measure(text: string, font: string): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) return 0;
  ruler.font = font;
  return ruler.measureText(text).width;
}

export const textWidth = (text: string) => measure(text, '100px Arial');

/** Bilgisayarda olmayan yazı tipi yedeğiyle aynı genişlikte çizilir */
function isInstalled(font: string): boolean {
  let result = installed.get(font);
  if (result === undefined) {
    result = ['serif', 'monospace'].every((base) => measure(SAMPLE, `40px "${font}", ${base}`) !== measure(SAMPLE, `40px ${base}`));
    installed.set(font, result);
  }
  return result;
}

/** "ABCDEF+TimesNewRomanPS-BoldMT" → Times New Roman, kalın */
export function readFont(raw: string, generic = 'sans-serif'): FontStyle {
  const name = raw.replace(/^[A-Z]{6}\+/, '');
  if (/awesome|material|icon|glyphs/i.test(name)) return { bold: false, italic: false, isIcon: true };
  const latex = latexStyle(name);
  if (latex) return latex;
  const style = { bold: /bold|black|heavy|semibd|demi/i.test(name), italic: /italic|oblique/i.test(name) };
  const plain = name.replace(/[-,].*$/, '');
  const known = KNOWN.find(([pattern]) => pattern.test(plain))?.[1];
  if (known) return { ...style, font: known };
  const spaced = plain.replace(/(PS)?MT$/, '').replace(/([a-z])([A-Z\d])/g, '$1 $2').replace(/ (Semi|Demi)? ?Bold$/, '');
  const isSerif = /serif|roman|georgia|garamond|minion|palat|book|merriweather|playfair|lora|tinos/i.test(plain) && !/sans/i.test(plain);
  const family = isSerif ? 'serif' : generic;
  const isNamed = plain && !/^(g_|CIDFont|F\d)/.test(plain);
  const own = isNamed ? [spaced, spaced.replace(/([A-Z])([A-Z][a-z])/g, '$1 $2'), spaced.replace(/ ?UI$/, ' UI')].find(isInstalled) : undefined;
  return { ...style, font: own ?? FALLBACK[family] ?? 'Calibri' };
}

/** Yazının Word'deki yazı tipiyle kaplayacağı genişlik, punto */
export function naturalWidth(runs: Run[], size: number): number {
  return runs.reduce(
    (sum, run) =>
      sum + (run.image
        ? run.image.box.right - run.image.box.left
        : (measure(run.text, `${run.italic ? 'italic ' : ''}${run.bold ? 'bold ' : ''}100px "${run.font ?? 'Calibri'}"`) * (run.height ?? size)) / 100),
    0
  );
}
