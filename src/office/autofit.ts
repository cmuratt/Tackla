const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const SLIDE = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const DEFAULT_SIZE = 1800;

/** Slaytın biçimini aldığı sayfalar, yakından uzağa: slayt düzeni, asıl slayt */
export type Parents = Document[];

const child = (parent: Element | undefined, name: string) =>
  parent && [...parent.children].find((item) => item.localName === name);

const placeholder = (shape: Element) => shape.getElementsByTagNameNS(SLIDE, 'ph')[0] as Element | undefined;

/** Başlık türleri ve gövde türleri asıl slaytta tek kutudan beslenir */
const family = (type: string | null) =>
  type === 'title' || type === 'ctrTitle' ? 'title' : ['dt', 'ftr', 'sldNum'].includes(type ?? '') ? type : 'body';

function findSource(page: Document, target: Element): Element | undefined {
  const shapes = [...page.getElementsByTagNameNS(SLIDE, 'sp')].filter(placeholder);
  const [type, index] = [target.getAttribute('type'), target.getAttribute('idx')];
  return (
    shapes.find((shape) => index !== null && placeholder(shape)?.getAttribute('idx') === index) ??
    shapes.find((shape) => family(placeholder(shape)?.getAttribute('type') ?? null) === family(type))
  );
}

/** Şeklin bir düzeydeki yazı biçimini veren `lvlNpPr` öğeleri, öncelik sırasıyla */
function levelStyles(shape: Element, parents: Parents, level: number): Element[] {
  const name = `lvl${level + 1}pPr`;
  const target = placeholder(shape);
  const sources = target ? parents.map((page) => findSource(page, target)) : [];
  const lists = [shape, ...sources].map((item) => child(child(item, 'txBody'), 'lstStyle'));
  const master = parents.at(-1)?.getElementsByTagNameNS(SLIDE, 'txStyles')[0];
  const kind = target ? family(target.getAttribute('type')) : 'other';
  lists.push(child(master, kind === 'title' ? 'titleStyle' : kind === 'body' ? 'bodyStyle' : 'otherStyle'));
  return lists.map((list) => child(list, name)).filter((item) => item !== undefined);
}

/**
 * PowerPoint "sığdırmak için küçült" oranını dosyaya yazar. LibreOffice onu kullanmaz, kendi
 * hesabıyla başlığı yarıya kadar indirebilir. Oran burada yazı boylarına işlenir.
 */
export function bakeAutofit(slide: Document, parents: Parents) {
  for (const fit of [...slide.getElementsByTagNameNS(DRAWING, 'normAutofit')]) {
    const scale = Number(fit.getAttribute('fontScale') ?? 100_000) / 100_000;
    const reduction = Number(fit.getAttribute('lnSpcReduction') ?? 0);
    const body = fit.parentElement?.parentElement;
    const shape = body?.parentElement;
    if (!body || !shape) continue;
    for (const paragraph of [...body.children].filter((item) => item.localName === 'p')) {
      const properties = child(paragraph, 'pPr');
      const styles = levelStyles(shape, parents, Number(properties?.getAttribute('lvl') ?? 0));
      if (scale !== 1) {
        const inherited = [child(properties, 'defRPr'), ...styles.map((style) => child(style, 'defRPr'))]
          .map((item) => item?.getAttribute('sz'))
          .find(Boolean);
        for (const run of [...paragraph.children].filter((item) => ['r', 'fld', 'br'].includes(item.localName))) {
          if (child(run, 'rPr')) continue;
          run.insertBefore(slide.createElementNS(DRAWING, 'a:rPr'), run.firstChild);
        }
        const marks = [...paragraph.getElementsByTagNameNS(DRAWING, 'rPr'), ...paragraph.getElementsByTagNameNS(DRAWING, 'endParaRPr')];
        for (const mark of marks) {
          const size = Number(mark.getAttribute('sz') ?? inherited ?? DEFAULT_SIZE);
          mark.setAttribute('sz', String(Math.max(100, Math.round((size * scale) / 10) * 10)));
        }
      }
      if (reduction > 0) reduceSpacing(slide, paragraph, properties, styles, reduction);
    }
    fit.replaceWith(slide.createElementNS(DRAWING, 'a:noAutofit'));
  }
}

function reduceSpacing(slide: Document, paragraph: Element, own: Element | undefined, styles: Element[], reduction: number) {
  const spacing = [own, ...styles].map((item) => child(item, 'lnSpc')).find((item) => item !== undefined);
  const percent = child(spacing, 'spcPct');
  if (spacing && !percent) return; // Sabit punto aralık küçültülmez
  const value = Number(percent?.getAttribute('val') ?? 100_000) - reduction;
  let properties = own;
  if (!properties) {
    properties = slide.createElementNS(DRAWING, 'a:pPr');
    paragraph.insertBefore(properties, paragraph.firstChild);
  }
  child(properties, 'lnSpc')?.remove();
  const line = slide.createElementNS(DRAWING, 'a:lnSpc');
  const amount = slide.createElementNS(DRAWING, 'a:spcPct');
  amount.setAttribute('val', String(Math.max(10_000, value)));
  line.append(amount);
  properties.insertBefore(line, properties.firstChild);
}
