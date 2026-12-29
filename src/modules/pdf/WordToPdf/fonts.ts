import arimoBold from '../../../assets/fonts/Arimo-Bold.ttf?url';
import arimoBoldItalic from '../../../assets/fonts/Arimo-BoldItalic.ttf?url';
import arimoItalic from '../../../assets/fonts/Arimo-Italic.ttf?url';
import arimoRegular from '../../../assets/fonts/Arimo-Regular.ttf?url';
import carlitoBold from '../../../assets/fonts/Carlito-Bold.ttf?url';
import carlitoBoldItalic from '../../../assets/fonts/Carlito-BoldItalic.ttf?url';
import carlitoItalic from '../../../assets/fonts/Carlito-Italic.ttf?url';
import carlitoRegular from '../../../assets/fonts/Carlito-Regular.ttf?url';
import tinosBold from '../../../assets/fonts/Tinos-Bold.ttf?url';
import tinosBoldItalic from '../../../assets/fonts/Tinos-BoldItalic.ttf?url';
import tinosItalic from '../../../assets/fonts/Tinos-Italic.ttf?url';
import tinosRegular from '../../../assets/fonts/Tinos-Regular.ttf?url';

export type Family = 'arimo' | 'carlito' | 'tinos';

/** Sıra: normal, kalın, eğik, kalın eğik */
const FILES: Record<Family, string[]> = {
  arimo: [arimoRegular, arimoBold, arimoItalic, arimoBoldItalic],
  carlito: [carlitoRegular, carlitoBold, carlitoItalic, carlitoBoldItalic],
  tinos: [tinosRegular, tinosBold, tinosItalic, tinosBoldItalic],
};

export const FAMILIES = Object.keys(FILES) as Family[];

/** Harf genişlikleri aynı olan serbest karşılık: Calibri→Carlito, Times→Tinos, Arial→Arimo */
export function matchFamily(cssFamily: string): Family {
  const first = cssFamily.split(',')[0].toLowerCase();
  if (/calibri|carlito|aptos|candara|corbel|segoe/.test(first)) return 'carlito';
  if (/times|tinos|cambria|georgia|garamond|book|palatino|serif|roman|constantia|minion/.test(first)) {
    return /sans/.test(first) ? 'arimo' : 'tinos';
  }
  return 'arimo';
}

export type FontData = Record<Family, ArrayBuffer[]>;

export async function loadFonts(): Promise<FontData> {
  const load = (family: Family) =>
    Promise.all(
      FILES[family].map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(String(response.status));
        return response.arrayBuffer();
      })
    );
  const [arimo, carlito, tinos] = await Promise.all([load('arimo'), load('carlito'), load('tinos')]);
  return { arimo, carlito, tinos };
}
