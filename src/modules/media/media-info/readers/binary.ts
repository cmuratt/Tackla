import { t } from '../../../../i18n';
import { formatDate, group, type InfoGroup } from '../format';

const LIMIT = 64 * 1024 * 1024;

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** TTF, OTF, TTC ve WOFF; WOFF2 tarayıcıda açılamayan bir sıkıştırma kullanır */
export async function readFont(file: File): Promise<InfoGroup[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const signature = String.fromCharCode(...bytes.slice(0, 4));
  if (signature === 'wOF2') return [];
  const isWoff = signature === 'wOFF';
  const base = signature === 'ttcf' ? view.getUint32(12) : 0;
  const count = view.getUint16(isWoff ? 12 : base + 4);
  const table = async (name: string): Promise<DataView | null> => {
    for (let i = 0; i < count; i++) {
      const at = isWoff ? 44 + i * 20 : base + 12 + i * 16;
      if (String.fromCharCode(...bytes.slice(at, at + 4)) !== name) continue;
      if (!isWoff) {
        const offset = view.getUint32(at + 8);
        return new DataView(bytes.buffer, offset, view.getUint32(at + 12));
      }
      const packed = bytes.slice(view.getUint32(at + 4), view.getUint32(at + 4) + view.getUint32(at + 8));
      const data = packed.length < view.getUint32(at + 12) ? await inflate(packed) : packed;
      return new DataView(data.buffer, data.byteOffset, data.byteLength);
    }
    return null;
  };

  const names = new Map<number, string>();
  const nameTable = await table('name');
  if (nameTable) {
    const strings = nameTable.getUint16(4);
    for (let i = 0; i < nameTable.getUint16(2); i++) {
      const at = 6 + i * 12;
      const [platform, , language, id, length, offset] = [0, 2, 4, 6, 8, 10].map((step) => nameTable.getUint16(at + step));
      if (names.has(id) && language !== 0x409) continue;
      const data = new Uint8Array(nameTable.buffer, nameTable.byteOffset + strings + offset, length);
      names.set(id, new TextDecoder(platform === 1 ? 'macintosh' : 'utf-16be').decode(data).trim());
    }
  }
  const glyphs = (await table('maxp'))?.getUint16(4);
  return [
    ...group(t('Yazı tipi'), [
      [t('Aile'), names.get(16) ?? names.get(1)],
      [t('Stil'), names.get(17) ?? names.get(2)],
      [t('Tam ad'), names.get(4)],
      [t('Sürüm'), names.get(5)],
      [t('Karakter şekli sayısı'), glyphs],
    ]),
    ...group(t('Sahibi ve düzenleme'), [
      [t('Tasarımcı'), names.get(9)],
      [t('Üretici'), names.get(8)],
      [t('Telif hakkı'), names.get(0)?.slice(0, 200)],
      [t('Lisans'), names.get(13)?.slice(0, 300)],
      [t('İnternet sitesi'), names.get(11) ?? names.get(12)],
    ]),
  ];
}

const MACHINES: Record<number, string> = { 0x14c: '32 bit (x86)', 0x8664: '64 bit (x64)', 0xaa64: '64 bit (ARM)' };

/** Windows .exe ve .dll: başlık ve sürüm kaynağı */
export async function readProgram(file: File): Promise<InfoGroup[]> {
  const bytes = new Uint8Array(await file.slice(0, LIMIT).arrayBuffer());
  const view = new DataView(bytes.buffer);
  const header = view.getUint32(60, true);
  if (header + 24 > bytes.length || view.getUint32(header, true) !== 0x4550) return [];
  // Sürüm bilgisi UTF-16 "anahtar\0 değer\0" çiftleri olarak durur
  const text = new TextDecoder('utf-16le');
  const encode = (value: string) => Uint8Array.from([...value].flatMap((char) => [char.charCodeAt(0), 0]));
  const find = (needle: Uint8Array, from: number, to: number) => {
    for (let i = bytes.indexOf(needle[0], from); i !== -1 && i < to; i = bytes.indexOf(needle[0], i + 1)) {
      let k = 1;
      while (k < needle.length && bytes[i + k] === needle[k]) k++;
      if (k === needle.length) return i;
    }
    return -1;
  };
  const start = find(encode('StringFileInfo'), 0, bytes.length);
  const value = (key: string) => {
    if (start < 0) return '';
    const needle = encode(`${key}\0`);
    const at = find(needle, start, Math.min(bytes.length, start + 8192));
    if (at < 0) return '';
    let from = at + needle.length;
    while (bytes[from] === 0 && bytes[from + 1] === 0 && from < at + needle.length + 8) from += 2;
    let to = from;
    while (to + 1 < bytes.length && (bytes[to] || bytes[to + 1]) && to - from < 600) to += 2;
    return text.decode(bytes.slice(from, to)).trim();
  };
  const built = new Date(view.getUint32(header + 8, true) * 1000);
  const isPlausible = built.getFullYear() > 1995 && built.getTime() < Date.now();
  return [
    ...group(t('Program'), [
      [t('Ürün'), value('ProductName')],
      [t('Açıklama'), value('FileDescription')],
      [t('Sürüm'), value('ProductVersion') || value('FileVersion')],
      [t('Mimari'), MACHINES[view.getUint16(header + 4, true)]],
      [t('Özgün dosya adı'), value('OriginalFilename')],
    ]),
    ...group(t('Sahibi ve düzenleme'), [
      [t('Şirket'), value('CompanyName') || t('Dosyada yazmıyor')],
      [t('Telif hakkı'), value('LegalCopyright')],
      [t('Derlenme tarihi'), isPlausible ? formatDate(built) : ''],
    ]),
  ];
}
