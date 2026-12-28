export interface PasswordOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
  /** 0/O ve 1/l/I gibi karışan karakterleri çıkarır */
  readable: boolean;
}

const SETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%&*?-_+=',
} as const;

export type SetName = keyof typeof SETS;
export const SET_NAMES = Object.keys(SETS) as SetName[];

/** Kalan (modulo) yanlılığı olmadan 0..max-1 arası güvenli rastgele sayı */
function randomBelow(max: number): number {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

const activeSets = (options: PasswordOptions) =>
  SET_NAMES.filter((name) => options[name]).map((name) =>
    options.readable ? SETS[name].replace(/[0O1lI]/g, '') : SETS[name]
  );

export function generatePassword(options: PasswordOptions): string {
  const sets = activeSets(options);
  const all = sets.join('');
  if (!all) return '';
  // Seçilen her türden en az bir karakter bulunur, sonra sıra karıştırılır
  const chars = sets.map((set) => set[randomBelow(set.length)]);
  while (chars.length < options.length) chars.push(all[randomBelow(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/** Tahmin zorluğu, bit cinsinden */
export const entropyBits = (options: PasswordOptions) =>
  options.length * Math.log2(Math.max(1, activeSets(options).join('').length));
