import type JSZip from 'jszip';

interface LocalFont {
  family: string;
  postscriptName: string;
  blob: () => Promise<Blob>;
}

type FontWindow = Window & { queryLocalFonts?: () => Promise<LocalFont[]> };

/** Şimdilik yalnızca bilgisayardaki Chrome ve Edge */
export const canReadLocalFonts = () => typeof (window as FontWindow).queryLocalFonts === 'function';

/** Tarayıcı izin sorar; tıklama anında çağrılmalıdır. */
export async function requestLocalFonts(): Promise<LocalFont[]> {
  const fonts = (await (window as FontWindow).queryLocalFonts?.()) ?? [];
  if (fonts.length === 0) throw new Error('denied');
  return fonts;
}

export type { LocalFont };

/** Belgenin içinde adı geçen yazı tipleri; bütün bilgisayarı motora kopyalamamak için */
async function documentText(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    // Eski .doc/.xls/.ppt adları tek veya çift baytla yazar
    return new TextDecoder('windows-1252').decode(bytes) + new TextDecoder('windows-1252').decode(bytes.filter((byte) => byte !== 0));
  }
  const { default: Zip } = await import('jszip');
  const zip: JSZip = await Zip.loadAsync(bytes);
  const parts = zip.file(/(theme|styles|fontTable|document|slide|slideMaster|slideLayout|sharedStrings|chart)[^/]*\.xml$/i);
  return (await Promise.all(parts.map((part) => part.async('string')))).join('\n');
}

/** Doğu Asya yazı tipleri belgede kendi dilindeki adıyla geçer, tarayıcı İngilizce adını verir */
const LOCAL_NAMES: Record<string, string> = {
  'Malgun Gothic': '맑은 고딕',
  Gulim: '굴림',
  Dotum: '돋움',
  Batang: '바탕',
  'MS Gothic': 'ＭＳ ゴシック',
  'MS PGothic': 'ＭＳ Ｐゴシック',
  'MS Mincho': 'ＭＳ 明朝',
  'Yu Gothic': '游ゴシック',
  Meiryo: 'メイリオ',
  SimSun: '宋体',
  SimHei: '黑体',
  'Microsoft YaHei': '微软雅黑',
  'Microsoft JhengHei': '微軟正黑體',
  PMingLiU: '新細明體',
};

const MAX_FILES = 60;

export async function fontsUsedBy(file: File, fonts: LocalFont[]): Promise<Uint8Array[]> {
  const text = await documentText(file).catch(() => '');
  const isPackage = text.startsWith('<');
  const families = new Set(fonts.map((font) => font.family));
  const used = new Set([...families].filter((family) =>
    [family, LOCAL_NAMES[family]].some((name) => name && text.includes(isPackage ? `"${name}"` : name))
  ));
  const chosen = fonts.filter((font) => used.has(font.family)).slice(0, MAX_FILES);
  const loaded = await Promise.all(
    chosen.map(async (font) => new Uint8Array(await (await font.blob()).arrayBuffer())).map((item) => item.catch(() => null))
  );
  return loaded.filter((bytes) => bytes !== null);
}
