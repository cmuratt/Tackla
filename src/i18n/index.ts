import { getPreferences } from '../config/preferences';
import { en } from './en';

/** Çeviri anahtarı Türkçe metnin kendisidir. en.ts'te karşılığı yoksa derleme hata verir. */
export type MessageKey = keyof typeof en;

/**
 * Metni seçili dilde döndürür; {0}, {1}... yerine sırayla argümanlar girer.
 * Dil değişince App bütün ağacı yeniden çizer. Bu yüzden t() modül seviyesinde
 * (sabit tanımında) değil, render veya olay sırasında çağrılmalıdır.
 */
export function t(key: MessageKey, ...args: (string | number)[]): string {
  let text: string = key;
  if (getPreferences().lang === 'en') {
    const entry: string | readonly [one: string, other: string] = en[key];
    text = typeof entry === 'string' ? entry : entry[Number(args[0]) === 1 ? 0 : 1];
  }
  return text.replace(/\{(\d)\}/g, (_, index) => String(args[Number(index)]));
}

export const isEnglish = () => getPreferences().lang === 'en';

/** Sayı ve tarih biçimi için. */
export const locale = () => (isEnglish() ? 'en-US' : 'tr-TR');
