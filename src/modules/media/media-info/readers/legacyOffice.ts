import { t } from '../../../../i18n';
import { formatDate, group, type InfoGroup } from '../format';

/** OLE "SummaryInformation" akışındaki özellikler: [MS-OLEPS] */
function readProperties(bytes: Uint8Array): Map<number, string | number | Date> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const result = new Map<number, string | number | Date>();
  const section = view.getUint32(44, true);
  const count = view.getUint32(section + 4, true);
  const offsets = Array.from({ length: Math.min(count, 100) }, (_, i) => [
    view.getUint32(section + 8 + i * 8, true),
    section + view.getUint32(section + 12 + i * 8, true),
  ]);
  let encoding = 'windows-1254';
  const codePageAt = offsets.find(([id]) => id === 1)?.[1];
  if (codePageAt !== undefined) {
    const codePage = view.getUint16(codePageAt + 4, true);
    encoding = codePage === 65001 ? 'utf-8' : codePage === 1200 ? 'utf-16le' : `windows-${codePage}`;
  }
  const decode = (from: number, length: number, name: string) => {
    const data = bytes.slice(from, from + length);
    try {
      return new TextDecoder(name).decode(data).replace(/\0+$/, '').trim();
    } catch {
      return new TextDecoder('windows-1252').decode(data).replace(/\0+$/, '').trim();
    }
  };
  for (const [id, at] of offsets) {
    const type = view.getUint16(at, true);
    if (type === 30) result.set(id, decode(at + 8, view.getUint32(at + 4, true), encoding));
    else if (type === 31) result.set(id, decode(at + 8, view.getUint32(at + 4, true) * 2, 'utf-16le'));
    else if (type === 3) result.set(id, view.getInt32(at + 4, true));
    else if (type === 64) {
      // 1601'den beri 100 nanosaniye
      const ticks = view.getUint32(at + 4, true) + view.getUint32(at + 8, true) * 2 ** 32;
      result.set(id, id === 10 ? ticks / 600_000_000 : new Date(ticks / 10_000 - 11_644_473_600_000));
    }
  }
  return result;
}

/** Eski .doc, .xls, .ppt ve .msi dosyaları */
export async function readLegacyOffice(file: File): Promise<InfoGroup[]> {
  const { CFB } = await import('xlsx');
  const container = CFB.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
  const stream = (name: string) => {
    const content = CFB.find(container, name)?.content;
    if (!content) return new Map<number, string | number | Date>();
    try {
      return readProperties(Uint8Array.from(content as Iterable<number>));
    } catch {
      return new Map<number, string | number | Date>();
    }
  };
  const summary = stream('/\u0005SummaryInformation');
  const details = stream('/\u0005DocumentSummaryInformation');
  const value = (map: typeof summary, id: number) => {
    const found = map.get(id);
    if (found instanceof Date) return found.getFullYear() > 1970 ? formatDate(found) : '';
    return found || '';
  };
  const minutes = Math.round(Number(summary.get(10) ?? 0));
  const isLocked = Boolean(CFB.find(container, '/EncryptedPackage'));
  return [
    ...group(t('Koruma'), [[t('Parola'), isLocked ? t('Parolalı, içeriği okunamıyor') : '']]),
    ...group(t('Sahibi ve düzenleme'), [
      [t('Yazar'), value(summary, 4) || (isLocked ? '' : t('Dosyada yazmıyor'))],
      [t('Son düzenleyen'), value(summary, 8)],
      [t('Şirket'), value(details, 15)],
      [t('Oluşturulma'), value(summary, 12)],
      [t('Son düzenleme'), value(summary, 13)],
      [t('Son yazdırma'), value(summary, 11)],
      [t('Kaydetme sayısı'), value(summary, 9)],
      [t('Toplam düzenleme süresi'), minutes > 0 ? t('{0} dk', minutes) : ''],
      [t('Hazırlayan program'), value(summary, 18)],
    ]),
    ...group(t('İçerik'), [
      [t('Başlığı'), value(summary, 2)],
      [t('Konu'), value(summary, 3)],
      [t('Anahtar kelimeler'), value(summary, 5)],
      [t('Açıklama'), value(summary, 6)],
      [t('Sayfa sayısı'), value(summary, 14)],
      [t('Kelime sayısı'), value(summary, 15)],
      [t('Karakter sayısı'), value(summary, 16)],
      [t('Slayt sayısı'), value(details, 7)],
    ]),
  ];
}
