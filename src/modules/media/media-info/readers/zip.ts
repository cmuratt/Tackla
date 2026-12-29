import type JSZip from 'jszip';
import { t } from '../../../../i18n';
import { formatDate, formatSize, group, type InfoGroup } from '../format';

const parse = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml');

async function xmlOf(zip: JSZip, path: string): Promise<(name: string) => string> {
  const doc = parse((await zip.file(path)?.async('string')) ?? '<x/>');
  return (name) => doc.getElementsByTagNameNS('*', name)[0]?.textContent?.trim() ?? '';
}

const dateOf = (text: string) => (text ? formatDate(new Date(text)) : '');

/** "PT1H20M" veya dakika sayısı */
function editingTime(text: string): string {
  const iso = /^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?/.exec(text);
  const minutes = iso ? Number(iso[1] ?? 0) * 1440 + Number(iso[2] ?? 0) * 60 + Number(iso[3] ?? 0) : Number(text);
  if (!minutes) return '';
  return minutes < 60 ? t('{0} dk', minutes) : t('{0} sa {1} dk', Math.floor(minutes / 60), minutes % 60);
}

async function readOoxml(zip: JSZip): Promise<InfoGroup[]> {
  const core = await xmlOf(zip, 'docProps/core.xml');
  const app = await xmlOf(zip, 'docProps/app.xml');
  const sheetXml = await zip.file('xl/workbook.xml')?.async('string');
  const sheets = sheetXml
    ? [...parse(sheetXml).getElementsByTagNameNS('*', 'sheet')].map((sheet) => sheet.getAttribute('name')).join(', ')
    : '';
  const slides = zip.file(/^ppt\/slides\/slide\d+\.xml$/).length;
  const pictures = zip.file(/^(word|xl|ppt)\/media\//).length;
  return [
    ...group(t('Sahibi ve düzenleme'), [
      [t('Yazar'), core('creator') || t('Dosyada yazmıyor')],
      [t('Son düzenleyen'), core('lastModifiedBy')],
      [t('Şirket'), app('Company')],
      [t('Yönetici'), app('Manager')],
      [t('Oluşturulma'), dateOf(core('created'))],
      [t('Son düzenleme'), dateOf(core('modified'))],
      [t('Son yazdırma'), dateOf(core('lastPrinted'))],
      [t('Kaydetme sayısı'), core('revision')],
      [t('Toplam düzenleme süresi'), editingTime(app('TotalTime'))],
      [t('Hazırlayan program'), [app('Application'), app('AppVersion')].filter(Boolean).join(' ')],
    ]),
    ...group(t('İçerik'), [
      [t('Başlığı'), core('title')],
      [t('Konu'), core('subject')],
      [t('Anahtar kelimeler'), core('keywords')],
      [t('Açıklama'), core('description')],
      [t('Sayfa sayısı'), slides || sheets ? '' : Number(app('Pages')) || ''],
      [t('Kelime sayısı'), Number(app('Words')) || ''],
      [t('Karakter sayısı'), Number(app('Characters')) || ''],
      [t('Slayt sayısı'), slides || ''],
      [t('Konuşmacı notu'), Number(app('Notes')) || ''],
      [t('Çalışma sayfaları'), sheets],
      [t('Görsel sayısı'), pictures || ''],
      [t('Makro'), zip.file(/vbaProject\.bin$/).length ? t('Var') : ''],
    ]),
  ];
}

async function readOpenDocument(zip: JSZip): Promise<InfoGroup[]> {
  const xml = parse((await zip.file('meta.xml')?.async('string')) ?? '<x/>');
  const tag = (name: string) => xml.getElementsByTagNameNS('*', name)[0]?.textContent?.trim() ?? '';
  const stats = xml.getElementsByTagNameNS('*', 'document-statistic')[0];
  const stat = (name: string) => [...(stats?.attributes ?? [])].find((item) => item.localName === name)?.value;
  return [
    ...group(t('Sahibi ve düzenleme'), [
      [t('Yazar'), tag('initial-creator') || tag('creator') || t('Dosyada yazmıyor')],
      [t('Son düzenleyen'), tag('creator')],
      [t('Oluşturulma'), dateOf(tag('creation-date'))],
      [t('Son düzenleme'), dateOf(tag('date'))],
      [t('Toplam düzenleme süresi'), editingTime(tag('editing-duration'))],
      [t('Hazırlayan program'), tag('generator')],
    ]),
    ...group(t('İçerik'), [
      [t('Başlığı'), tag('title')],
      [t('Sayfa sayısı'), stat('page-count')],
      [t('Kelime sayısı'), stat('word-count')],
      [t('Karakter sayısı'), stat('character-count')],
    ]),
  ];
}

async function readEpub(zip: JSZip): Promise<InfoGroup[]> {
  const path = zip.file(/\.opf$/)[0]?.name;
  if (!path) return [];
  const tag = await xmlOf(zip, path);
  return group(t('Kitap'), [
    [t('Başlığı'), tag('title')],
    [t('Yazar'), tag('creator') || t('Dosyada yazmıyor')],
    [t('Yayınevi'), tag('publisher')],
    [t('Dil'), tag('language')],
    [t('Tarih'), tag('date')],
    [t('Telif hakkı'), tag('rights')],
  ]);
}

/** Office, OpenDocument ve EPUB da aslında ZIP'tir; içeriğine göre ayrılır */
export async function readZip(file: File): Promise<InfoGroup[]> {
  const { default: Zip } = await import('jszip');
  let zip: JSZip;
  try {
    zip = await Zip.loadAsync(file);
  } catch (err) {
    if (/encrypted/i.test((err as Error).message)) return group(t('Arşiv'), [[t('Koruma'), t('Parolalı, içeriği okunamıyor')]]);
    throw err;
  }
  if (zip.file('[Content_Types].xml')) return readOoxml(zip);
  if (zip.file('mimetype')) {
    return (await zip.file('mimetype')!.async('string')).includes('epub') ? readEpub(zip) : readOpenDocument(zip);
  }
  const entries = Object.values(zip.files);
  const files = entries.filter((entry) => !entry.dir);
  const sizeOf = (entry: JSZip.JSZipObject) =>
    (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
  const total = files.reduce((sum, entry) => sum + sizeOf(entry), 0);
  const largest = files.reduce<JSZip.JSZipObject | null>((best, entry) => (!best || sizeOf(entry) > sizeOf(best) ? entry : best), null);
  const kinds = new Map<string, number>();
  for (const { name } of files) {
    const kind = /\.([^./]+)$/.exec(name)?.[1].toLowerCase() ?? t('uzantısız');
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  const dates = files.map((entry) => entry.date.getTime());
  return group(t('Arşiv'), [
    [t('Dosya sayısı'), files.length],
    [t('Klasör sayısı'), entries.length - files.length || ''],
    [t('Açılmış boyut'), total ? formatSize(total) : ''],
    [t('En büyük dosya'), largest ? `${largest.name} (${formatSize(sizeOf(largest))})` : ''],
    [t('İçindeki türler'), [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([kind, count]) => `${kind} (${count})`).join(', ')],
    [t('En yeni dosya'), dates.length ? formatDate(new Date(Math.max(...dates))) : ''],
  ]);
}
