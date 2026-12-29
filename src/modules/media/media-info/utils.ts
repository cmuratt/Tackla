import { t } from '../../../i18n';
import { formatDate, formatSize, group, type InfoGroup } from './format';

type Kind = 'image' | 'svg' | 'media' | 'pdf' | 'zip' | 'ole' | 'font' | 'program' | 'email' | 'text' | 'other';

const EXTENSIONS: Partial<Record<Kind, string>> = {
  image: 'jpg jpeg jpe jfif png apng gif webp avif bmp ico tif tiff heic heif psd dng cr2 cr3 nef arw orf rw2 raf pef srw jxl',
  media: 'mp4 m4v mov mkv webm avi wmv flv 3gp mpg mpeg ts m2ts mp3 m4a m4b aac wav ogg oga opus flac wma aiff amr',
  zip: 'zip docx docm dotx xlsx xlsm xltx pptx pptm ppsx odt ods odp odg epub jar apk',
  ole: 'doc dot xls xlt ppt pps msi',
  font: 'ttf otf ttc woff woff2',
  program: 'exe dll sys scr ocx',
  email: 'eml',
  pdf: 'pdf',
  svg: 'svg',
};

const kindByExtension = new Map(
  Object.entries(EXTENSIONS).flatMap(([kind, list]) => list.split(' ').map((extension) => [extension, kind as Kind] as const))
);

const FORMAT_NAMES: Record<string, string> = {
  jpg: 'JPEG', jpeg: 'JPEG', jfif: 'JPEG', tif: 'TIFF', tiff: 'TIFF', heic: 'HEIC (iPhone)', psd: 'Photoshop',
  docx: 'Microsoft Word', doc: 'Microsoft Word 97-2003', xlsx: 'Microsoft Excel', xls: 'Microsoft Excel 97-2003',
  pptx: 'Microsoft PowerPoint', ppt: 'Microsoft PowerPoint 97-2003',
  odt: 'OpenDocument Text', ods: 'OpenDocument Spreadsheet', odp: 'OpenDocument Presentation',
  exe: 'Windows EXE', dll: 'Windows DLL', apk: 'Android APK', '7z': '7-Zip',
};

const starts = (bytes: Uint8Array, text: string, offset = 0) =>
  [...text].every((char, i) => bytes[offset + i] === char.charCodeAt(0));

/** Uzantı yanlış olabilir; tanınan imza varsa o belirler */
function kindBySignature(bytes: Uint8Array): Kind | null {
  if (starts(bytes, '%PDF')) return 'pdf';
  if (starts(bytes, 'PK\x03\x04') || starts(bytes, 'PK\x05\x06')) return 'zip';
  if (starts(bytes, '\xd0\xcf\x11\xe0')) return 'ole';
  if (starts(bytes, '\xff\xd8\xff') || starts(bytes, '\x89PNG') || starts(bytes, 'GIF8') || starts(bytes, '8BPS')) return 'image';
  if (starts(bytes, 'RIFF')) return starts(bytes, 'WEBP', 8) ? 'image' : 'media';
  if (starts(bytes, 'ftyp', 4)) return /^(hei|hev|mif|msf|avi)/.test(String.fromCharCode(...bytes.slice(8, 11))) ? 'image' : 'media';
  if (starts(bytes, 'OggS') || starts(bytes, 'fLaC') || starts(bytes, 'ID3') || starts(bytes, '\x1a\x45\xdf\xa3')) return 'media';
  if (starts(bytes, 'MZ')) return 'program';
  if (starts(bytes, 'wOF') || starts(bytes, 'OTTO') || starts(bytes, 'ttcf') || starts(bytes, '\0\x01\0\0\0')) return 'font';
  return null;
}

async function detect(file: File, extension: string): Promise<Kind> {
  const { isKnownText } = await import('./readers/text');
  const bytes = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const isBinary = bytes.includes(0) && !(bytes[0] === 0xff && bytes[1] === 0xfe) && !(bytes[0] === 0xfe && bytes[1] === 0xff);
  const known = kindByExtension.get(extension);
  // .ts hem TypeScript hem video uzantısıdır
  if (!isBinary && (isKnownText(extension) || known === undefined)) return kindBySignature(bytes) ?? 'text';
  return kindBySignature(bytes) ?? known ?? 'other';
}

async function readDetails(file: File, kind: Kind, extension: string): Promise<InfoGroup[]> {
  switch (kind) {
    case 'image': return (await import('./readers/image')).readImage(file);
    case 'svg': return (await import('./readers/image')).readSvg(file);
    case 'media': return (await import('./readers/audioVideo')).readAudioVideo(file);
    case 'pdf': return (await import('./readers/pdf')).readPdf(file);
    case 'zip': return (await import('./readers/zip')).readZip(file);
    case 'ole': return (await import('./readers/legacyOffice')).readLegacyOffice(file);
    case 'font': return (await import('./readers/binary')).readFont(file);
    case 'program': return (await import('./readers/binary')).readProgram(file);
    case 'email': return (await import('./readers/text')).readEmail(file);
    case 'text': return (await import('./readers/text')).readText(file, extension);
    default: return [];
  }
}

export interface FileInfo {
  groups: InfoGroup[];
  /** Türe özel bilgi okunamadıysa neden */
  note: string | null;
}

export async function readInfo(file: File): Promise<FileInfo> {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase() ?? '';
  const kind = await detect(file, extension);
  const common = group(t('Dosya'), [
    [t('Ad'), file.name],
    [t('Tür'), FORMAT_NAMES[extension] ?? (extension.toUpperCase() || t('Bilinmiyor'))],
    [t('Dosya boyutu'), formatSize(file.size)],
    [t('Bu cihazda son değişiklik'), formatDate(new Date(file.lastModified))],
  ]);
  try {
    const details = await readDetails(file, kind, extension);
    return {
      groups: [...common, ...details],
      note: details.length === 0 ? t('Bu dosya türü için başka bilgi okunamıyor.') : null,
    };
  } catch (err) {
    console.warn('Dosya bilgisi okunamadı', err);
    return { groups: common, note: t('Dosyanın içi okunamadı, bozuk olabilir.') };
  }
}
