const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const MATH = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const COMPATIBILITY = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
const RELATION = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

interface Piece {
  text: string;
  /** Üs için pozitif, alt simge için negatif; binde bir yüzde */
  baseline: number;
  style?: Element;
}

const child = (parent: Element | undefined, name: string) =>
  parent && [...parent.children].find((item) => item.localName === name);
const value = (parent: Element | undefined, name: string) => child(parent, name)?.getAttributeNS(MATH, 'val') ?? undefined;

/** Eğik matematik harfleri (𝐴, 𝟓) çoğu yazı tipinde yoktur; aynı harfin sıradan hali kullanılır */
const plainLetters = (text: string) => text.replace(/[\u{1D400}-\u{1D7FF}\u210E]/gu, (letter) => letter.normalize('NFKC'));

/** PowerPoint işlemlerin çevresinde boşluk bırakır */
const spaced = (text: string) => text.replace(/\s*([=+*∗×÷≤≥≈≠<>])\s*/g, ' $1 ');

/** Formülü satır içi yazıya açar: a/b, √(x), üs ve alt simge */
function flatten(node: Element, baseline: number): Piece[] {
  const symbol = (text: string): Piece => ({ text, baseline });
  const part = (name: string, shift = 0) => {
    const item = child(node, name);
    return item ? inside(item, baseline + shift) : [];
  };
  const grouped = (pieces: Piece[]) =>
    pieces.map((piece) => piece.text).join('').trim().length > 1 && pieces.some((piece) => /[\s+\-−*∗/=]/.test(piece.text))
      ? [symbol('('), ...pieces, symbol(')')]
      : pieces;
  switch (node.localName) {
    case 'r': {
      const text = [...node.children].filter((item) => item.localName === 't').map((item) => item.textContent).join('');
      return [{ text: baseline ? plainLetters(text) : spaced(plainLetters(text)), baseline, style: [...node.children].find((item) => item.namespaceURI === DRAWING) }];
    }
    case 'f':
      return [...grouped(part('num')), symbol('/'), ...grouped(part('den'))];
    case 'func':
      return [...part('fName'), symbol(' '), ...part('e')];
    case 'sSup':
      return [...part('e'), ...part('sup', 30_000)];
    case 'sSub':
      return [...part('e'), ...part('sub', -25_000)];
    case 'sSubSup':
      return [...part('e'), ...part('sub', -25_000), ...part('sup', 30_000)];
    case 'sPre':
      return [...part('sub', -25_000), ...part('sup', 30_000), ...part('e')];
    case 'nary':
      return [symbol(value(child(node, 'naryPr'), 'chr') ?? '∫'), ...part('sub', -25_000), ...part('sup', 30_000), symbol(' '), ...part('e')];
    case 'rad': {
      const degree = part('deg', 30_000);
      return [...degree, symbol('√('), ...part('e'), symbol(')')];
    }
    case 'd': {
      const properties = child(node, 'dPr');
      const items = [...node.children].filter((item) => item.localName === 'e').map((item) => inside(item, baseline));
      const separator = value(properties, 'sepChr') ?? '|';
      return [
        symbol(value(properties, 'begChr') ?? '('),
        ...items.flatMap((pieces, index) => (index ? [symbol(separator), ...pieces] : pieces)),
        symbol(value(properties, 'endChr') ?? ')'),
      ];
    }
    case 'm':
      return [...node.children]
        .filter((row) => row.localName === 'mr')
        .flatMap((row, index) => [
          ...(index ? [symbol('; ')] : []),
          ...[...row.children].flatMap((item, column) => [...(column ? [symbol(' ')] : []), ...inside(item, baseline)]),
        ]);
    default:
      // Ayar öğeleri (fPr, ctrlPr...) yazı içermez
      return node.localName.endsWith('Pr') ? [] : inside(node, baseline);
  }
}

const inside = (node: Element, baseline: number): Piece[] =>
  [...node.children].filter((item) => item.namespaceURI === MATH).flatMap((item) => flatten(item, baseline));

function toRuns(math: Element): Element[] {
  const xml = math.ownerDocument;
  const pieces = inside(math, 0).filter((piece) => piece.text);
  // Parantez gibi eklenen işaretler komşu harfin boyunu ve rengini alır
  const common = pieces.find((piece) => piece.style)?.style;
  return pieces.map(({ text, baseline, style }) => {
    const run = xml.createElementNS(DRAWING, 'a:r');
    const source = style ?? common;
    const properties = source ? (source.cloneNode(true) as Element) : xml.createElementNS(DRAWING, 'a:rPr');
    if (baseline) properties.setAttribute('baseline', String(Math.max(-40_000, Math.min(60_000, baseline))));
    const content = xml.createElementNS(DRAWING, 'a:t');
    content.textContent = text;
    run.append(properties, content);
    return run;
  });
}

/**
 * LibreOffice slayttaki formülü okuyamaz, yanındaki yedek resmi kullanır. Bazı dosyalarda o resim
 * yoktur (`Target="NULL"`) ve formül tamamen kaybolur; o zaman formül yazıya çevrilir.
 */
export function keepEquations(slide: Document, hasPicture: (relation: string) => boolean) {
  for (const block of [...slide.getElementsByTagNameNS(COMPATIBILITY, 'AlternateContent')]) {
    const choice = child(block, 'Choice');
    const formulas = choice ? [...choice.getElementsByTagNameNS('*', 'm')].filter((item) => item.namespaceURI !== MATH) : [];
    if (!choice || formulas.length === 0) continue;
    const pictures = [...(child(block, 'Fallback')?.getElementsByTagNameNS(DRAWING, 'blip') ?? [])];
    if (pictures.length > 0 && pictures.every((item) => hasPicture(item.getAttributeNS(RELATION, 'embed') ?? ''))) continue;
    for (const formula of formulas) formula.replaceWith(...toRuns(formula));
    block.replaceWith(...choice.children);
  }
}
