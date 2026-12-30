import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFObjectCopier, PDFRef, type PDFPage } from 'pdf-lib';
import { t } from '../i18n';

/** Şifreli dosya zorla açılırsa sayfaları boş çıkar; bu yüzden reddedilir ve ne yapılacağı söylenir. */
export function pdfOpenError(err: unknown, name: string): Error {
  const { message, name: kind } = err as Error;
  const isProtected = kind === 'PasswordException' || message.includes('encrypted');
  return new Error(
    isProtected
      ? t('"{0}" parola veya kısıtlamayla korunuyor. Önce PDF Parolası aracıyla korumasını kaldırın.', name)
      : t('"{0}" açılamadı. Dosya bozuk olabilir.', name),
    { cause: err }
  );
}

export async function openPdfDocument(data: ArrayBuffer, name: string): Promise<PDFDocument> {
  try {
    const doc = await PDFDocument.load(data);
    doc.getPageCount(); // Kökü bozuk dosya ancak sayfalara bakınca hata verir
    return doc;
  } catch (err) {
    throw pdfOpenError(err, name);
  }
}

/**
 * Kopyalanan sayfalardaki form alanlarını yeni belgenin formuna bağlar. Bağlanmazsa
 * doldurulmuş form birçok programda boş görünür ve bir daha doldurulamaz.
 */
export function attachForms(output: PDFDocument, sources: { source: PDFDocument; pages: PDFPage[] }[]) {
  const { context, catalog } = output;
  const fields: PDFRef[] = [];
  const names = new Set<string>();
  let form: PDFDict | undefined;
  for (const { source, pages } of sources) {
    const sourceForm = source.catalog.lookup(PDFName.of('AcroForm'));
    if (!(sourceForm instanceof PDFDict)) continue;
    const own: PDFRef[] = [];
    for (const page of pages) {
      const annotations = page.node.Annots();
      for (let index = 0; index < (annotations?.size() ?? 0); index++) {
        const widget = annotations?.lookup(index);
        let ref = annotations?.get(index);
        if (!(widget instanceof PDFDict) || widget.get(PDFName.of('Subtype')) !== PDFName.of('Widget')) continue;
        // Radyo düğmeleri gibi alanların asıl kaydı üst öğededir
        for (let field: PDFDict = widget; ; ) {
          const parent = field.get(PDFName.of('Parent'));
          const next = field.lookup(PDFName.of('Parent'));
          if (!(parent instanceof PDFRef) || !(next instanceof PDFDict)) break;
          ref = parent;
          field = next;
        }
        if (ref instanceof PDFRef && !own.includes(ref) && !fields.includes(ref)) own.push(ref);
      }
    }
    // İki belgede aynı adlı alan varsa birini doldurmak ötekini de değiştirirdi
    const added: string[] = [];
    for (const ref of own) {
      const field = context.lookup(ref);
      if (!(field instanceof PDFDict)) continue;
      const name = field.lookup(PDFName.of('T'));
      const text = name && 'decodeText' in name ? (name as PDFHexString).decodeText() : '';
      let unique = text;
      for (let copy = 2; names.has(unique); copy++) unique = `${text}_${copy}`;
      if (unique !== text) field.set(PDFName.of('T'), PDFHexString.fromText(unique));
      added.push(unique);
    }
    added.forEach((name) => names.add(name));
    fields.push(...own);
    if (own.length > 0 && !form) {
      form = context.obj({});
      for (const key of ['DR', 'DA', 'NeedAppearances']) {
        const value = sourceForm.get(PDFName.of(key));
        if (value) form.set(PDFName.of(key), PDFObjectCopier.for(source.context, context).copy(value));
      }
    }
  }
  if (!form) return;
  form.set(PDFName.of('Fields'), context.obj(fields) as PDFArray);
  catalog.set(PDFName.of('AcroForm'), context.register(form));
}
