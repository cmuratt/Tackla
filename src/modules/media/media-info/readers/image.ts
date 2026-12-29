import { t } from '../../../../i18n';
import { formatDate, group, number, ratioName, type InfoGroup } from '../format';

type Tags = Record<string, { description?: unknown; value?: unknown } | undefined>;

/** "2024:05:01 13:45:00" biçimindeki EXIF tarihi */
function exifDate(text: string): string {
  const parts = /^(\d{4})[:-](\d\d)[:-](\d\d)[ T](\d\d):(\d\d)/.exec(text);
  if (!parts) return text;
  const [year, month, day, hour, minute] = parts.slice(1).map(Number);
  return year ? formatDate(new Date(year, month - 1, day, hour, minute)) : '';
}

/** EXIF metni çoğu programda UTF-8 yazılır ama tek baytlık harfler gibi okunur: "AyÅŸe" */
function fixEncoding(text: string): string {
  const codes = [...text].map((char) => char.charCodeAt(0));
  if (codes.every((code) => code < 0x80) || codes.some((code) => code > 0xff)) return text;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(codes));
  } catch {
    return text;
  }
}

async function sizeOf(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const image = await createImageBitmap(file);
    const size = { width: image.width, height: image.height };
    image.close();
    return size;
  } catch {
    return null; // HEIC, TIFF, RAW ve PSD'yi tarayıcı açmaz; boyut etiketlerden gelir
  }
}

async function psdSize(file: File) {
  const view = new DataView(await file.slice(0, 26).arrayBuffer());
  if (view.byteLength < 26 || view.getUint32(0) !== 0x38425053) return null;
  return { height: view.getUint32(14), width: view.getUint32(18), depth: view.getUint16(22), channels: view.getUint16(12) };
}

export async function readImage(file: File): Promise<InfoGroup[]> {
  const { default: ExifReader } = await import('exifreader');
  let tags: Tags = {};
  try {
    tags = ExifReader.load(await file.arrayBuffer()) as unknown as Tags;
  } catch {
    // Etiket taşımayan biçim ya da görsel; boyut yine gösterilir
  }
  const text = (...names: string[]) => {
    for (const name of names) {
      const { description, value } = tags[name] ?? {};
      const found = description ?? (typeof value === 'string' ? value : undefined);
      if (found !== undefined && String(found).trim() && !/^(undefined|\[.*\])$/.test(String(found))) return fixEncoding(String(found).trim());
    }
    return '';
  };
  const numberOf = (...names: string[]) => Number.parseInt(text(...names), 10) || 0;

  const psd = await psdSize(file);
  const size = psd ?? (await sizeOf(file));
  const width = size?.width || numberOf('Image Width', 'ImageWidth', 'PixelXDimension');
  const height = size?.height || numberOf('Image Height', 'ImageLength', 'PixelYDimension');
  const dpi = Number.parseFloat(text('XResolution'));
  const isPerCentimeter = /cent|cm/i.test(text('ResolutionUnit', 'Resolution Unit'));
  const bits = numberOf('Bit Depth', 'Bits Per Sample', 'BitsPerSample') || (psd?.depth ?? 0);

  const latitude = text('GPSLatitude');
  const longitude = text('GPSLongitude');
  const isSouth = /^s/i.test(text('GPSLatitudeRef'));
  const isWest = /^w/i.test(text('GPSLongitudeRef'));
  const coordinate = (value: string, isNegative: boolean) => {
    const parsed = Math.abs(Number.parseFloat(value));
    return Number.isNaN(parsed) ? '' : ((isNegative ? -1 : 1) * parsed).toFixed(5);
  };

  const camera = [text('Make'), text('Model')].filter(Boolean);
  // Üretici adı çoğu modelde tekrar yazar: "Canon Canon EOS 80D"
  const cameraName = camera.length === 2 && camera[1].toLowerCase().startsWith(camera[0].toLowerCase()) ? camera[1] : camera.join(' ');
  const seconds = text('ExposureTime');
  const aperture = text('FNumber');
  const focal = text('FocalLength');

  return [
    ...group(t('Görsel'), [
      [t('Çözünürlük'), width && height ? `${width} x ${height}${ratioName(width, height)}` : ''],
      [t('Megapiksel'), width && height ? number((width * height) / 1_000_000, 1) : ''],
      [t('Baskı çözünürlüğü'), dpi > 1 ? `${number(isPerCentimeter ? dpi * 2.54 : dpi)} DPI` : ''],
      [t('Renk derinliği'), bits ? t('{0} bit', bits) : ''],
      [t('Renk türü'), text('Color Type', 'ColorSpace')],
      [t('Renk profili'), text('ICC Description', 'Profile Name')],
    ]),
    ...group(t('Sahibi ve düzenleme'), [
      [t('Çeken veya hazırlayan'), text('Artist', 'creator', 'By-line', 'Author', 'XPAuthor')],
      [t('Telif hakkı'), text('Copyright', 'rights', 'Copyright Notice')],
      [t('Başlığı'), text('title', 'Title', 'Object Name', 'XPTitle')],
      [t('Açıklama'), text('ImageDescription', 'description', 'Description', 'Caption/Abstract')],
      [t('Çekilme tarihi'), exifDate(text('DateTimeOriginal', 'CreateDate', 'DateCreated', 'Creation Time'))],
      [t('Son düzenleme'), exifDate(text('ModifyDate', 'DateTime', 'MetadataDate'))],
      [t('Düzenleyen program'), text('Software', 'CreatorTool')],
      [t('Yapay zekâ bilgisi'), text('parameters', 'DigitalSourceType')],
    ]),
    ...group(t('Kamera'), [
      [t('Cihaz'), cameraName],
      [t('Mercek'), text('LensModel', 'Lens')],
      [t('Pozlama süresi'), seconds ? t('{0} sn', seconds) : ''],
      [t('Diyafram'), aperture],
      ['ISO', text('ISOSpeedRatings', 'PhotographicSensitivity')],
      [t('Odak uzaklığı'), focal],
      [t('Flaş'), text('Flash')],
    ]),
    ...group(t('Çekildiği yer'), [
      [t('Koordinat'), latitude && longitude ? `${coordinate(latitude, isSouth)}, ${coordinate(longitude, isWest)}` : ''],
      [t('Yükseklik'), text('GPSAltitude')],
      [t('Not'), latitude && longitude ? t('Bu fotoğraf çekildiği yeri içeriyor. Paylaşırsanız başkaları da görebilir.') : ''],
    ]),
  ];
}

export async function readSvg(file: File): Promise<InfoGroup[]> {
  const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName !== 'svg') return [];
  const tag = (name: string) => doc.getElementsByTagNameNS('*', name)[0]?.textContent?.trim();
  return [
    ...group(t('Görsel'), [
      [t('Genişlik'), svg.getAttribute('width')],
      [t('Yükseklik'), svg.getAttribute('height')],
      [t('Çizim alanı'), svg.getAttribute('viewBox')],
      [t('Öğe sayısı'), svg.getElementsByTagName('*').length],
    ]),
    ...group(t('Sahibi ve düzenleme'), [
      [t('Başlığı'), tag('title')],
      [t('Çeken veya hazırlayan'), tag('creator')],
      [t('Açıklama'), tag('desc')],
      [t('Tarih'), tag('date')],
    ]),
  ];
}
