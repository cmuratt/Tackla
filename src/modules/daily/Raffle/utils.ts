/** Kalan (modulo) yanlılığı olmadan 0..max-1 arası güvenli rastgele sayı */
export function randomBelow(max: number): number {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

/** Listeden birbirinden farklı `count` öğe seçer (kısmi Fisher-Yates) */
export function pick<T>(items: T[], count: number): T[] {
  const pool = [...items];
  const total = Math.min(count, pool.length);
  for (let i = 0; i < total; i++) {
    const j = i + randomBelow(pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, total);
}

/** min ile max dahil, birbirinden farklı sayılar */
export function pickNumbers(min: number, max: number, count: number): number[] {
  const chosen = new Set<number>();
  while (chosen.size < count) chosen.add(min + randomBelow(max - min + 1));
  return [...chosen];
}

export function parseNames(text: string, unique: boolean): string[] {
  const names = text
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean);
  return unique ? [...new Set(names)] : names;
}

export const parseInteger = (text: string) => (/^-?\d{1,9}$/.test(text.trim()) ? Number(text) : null);
