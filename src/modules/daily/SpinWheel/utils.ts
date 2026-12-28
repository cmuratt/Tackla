export const MAX_OPTIONS = 40;
export const SPIN_MS = 4500;

/** Zemin ve üzerindeki yazı; çakının emaye, çelik ve koyu tonları */
const COLORS = [
  { fill: '#8f1419', text: '#ffffff' },
  { fill: '#d5dade', text: '#1c2126' },
  { fill: '#2b3238', text: '#ffffff' },
  { fill: '#e9c79a', text: '#1c2126' },
];

/** Çember kapanırken ilk ve son dilim aynı renge düşmez */
export const colorOf = (index: number, total: number) =>
  COLORS[index === total - 1 && index % COLORS.length === 0 && total > 1 ? 2 : index % COLORS.length];

export function randomBelow(max: number): number {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

export const parseOptions = (text: string) =>
  text
    .split(/\r?\n/)
    .map((option) => option.trim())
    .filter(Boolean);

const point = (degrees: number, radius: number) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return `${(Math.cos(angle) * radius).toFixed(3)} ${(Math.sin(angle) * radius).toFixed(3)}`;
};

/** Merkezi 0,0 olan dilim; 0 derece saat 12 yönü */
export function slicePath(index: number, total: number, radius: number): string {
  const size = 360 / total;
  return `M0 0 L${point(index * size, radius)} A${radius} ${radius} 0 ${size > 180 ? 1 : 0} 1 ${point((index + 1) * size, radius)} Z`;
}

/** Kazanan dilimi üstteki işarete getiren, ileri yönde yeni açı */
export function targetRotation(current: number, winner: number, total: number): number {
  const size = 360 / total;
  // Dilimin tam ortasında değil, içinde rastgele bir noktada durur
  const within = 0.15 + (randomBelow(701) / 1000);
  const stop = 360 - (winner + within) * size;
  const turns = Math.ceil(current / 360) * 360 + 5 * 360;
  return turns + stop;
}

export const shorten = (label: string, max: number) => (label.length > max ? `${label.slice(0, max - 1)}…` : label);
