import { t } from '../../../../i18n';
import { formatDate, group, number, yesNo, type InfoGroup } from '../format';

const PAGE_NAMES: [string, number, number][] = [
  ['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['Letter', 215.9, 279.4], ['Legal', 215.9, 355.6],
];

function pageSize(widthPt: number, heightPt: number): string {
  const [width, height] = [widthPt, heightPt].map((value) => (value / 72) * 25.4);
  const isNear = (a: number, b: number) => Math.abs(a - b) < 3;
  const name = PAGE_NAMES.find(
    ([, w, h]) => (isNear(w, width) && isNear(h, height)) || (isNear(h, width) && isNear(w, height))
  );
  return `${number(width)} x ${number(height)} mm${name ? ` (${name[0]})` : ''}`;
}

export async function readPdf(file: File): Promise<InfoGroup[]> {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const doc = await task.promise;
    const { info } = (await doc.getMetadata()) as { info: Record<string, unknown> };
    const text = (name: string) => (typeof info[name] === 'string' ? info[name] : '');
    const { width, height } = (await doc.getPage(1)).getViewport({ scale: 1 });
    // Taranmış belgede ilk sayfalarda hiç yazı bulunmaz
    let characters = 0;
    for (let i = 1; i <= Math.min(3, doc.numPages); i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      characters += items.reduce((sum, item) => sum + ('str' in item ? item.str.trim().length : 0), 0);
    }
    return [
      ...group('PDF', [
        [t('Sayfa sayısı'), doc.numPages],
        [t('Sayfa boyutu'), pageSize(width, height)],
        [t('PDF sürümü'), text('PDFFormatVersion')],
        [t('Seçilebilir yazı'), yesNo(characters > 0)],
        [t('Form alanı'), yesNo(Boolean(info.IsAcroFormPresent))],
        [t('Dijital imza'), yesNo(Boolean(info.IsSignaturesPresent))],
      ]),
      ...group(t('Sahibi ve düzenleme'), [
        [t('Başlığı'), text('Title')],
        [t('Yazar'), text('Author') || t('Dosyada yazmıyor')],
        [t('Konu'), text('Subject')],
        [t('Anahtar kelimeler'), text('Keywords')],
        [t('Oluşturulma'), formatDate(pdfjs.PDFDateString.toDateObject(text('CreationDate')))],
        [t('Son düzenleme'), formatDate(pdfjs.PDFDateString.toDateObject(text('ModDate')))],
        [t('Hazırlayan program'), text('Creator')],
        [t("PDF'e çeviren"), text('Producer')],
      ]),
    ];
  } catch (err) {
    if ((err as Error).name === 'PasswordException') return group('PDF', [[t('Koruma'), t('Parolalı, içeriği okunamıyor')]]);
    throw err;
  } finally {
    task.destroy();
  }
}
