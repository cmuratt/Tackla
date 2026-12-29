/** GIF'in 256 renginden biri "bir önceki kareyle aynı" anlamına gelen saydam renktir */
export const MAX_COLORS = 255;

/**
 * Bir piksel ancak bu kadar değişirse yeniden çizilir. Video sıkıştırmasının ve kameranın
 * bıraktığı küçük oynamalar bunun altında kalır, sabit arka plan titremez.
 */
const LOCAL_CHANGE = 7;
const PIXEL_CHANGE = 26;

/**
 * Kamera dönüyorsa her yer azar azar değişir; eski kareden kalan pikseller benek gibi görünür.
 * Ortalaması bu kadar değişen blok bütünüyle yeniden çizilir. Gürültü ortalamada sıfırlanır,
 * hareket sıfırlanmaz.
 */
const BLOCK = 16;
const BLOCK_CHANGE = 2;

/** 8×8 Bayer matrisi: ara renk iki yakın rengin düzenli karışımıyla gösterilir */
const BAYER = Array.from({ length: 64 }, (_, i) => {
  const [x, y] = [i % 8, i >> 3];
  let value = 0;
  for (let bit = 0; bit < 3; bit++) value = value * 4 + (((((x ^ y) >> bit) & 1) << 1) | ((y >> bit) & 1));
  return (value + 0.5) / 64;
});

/**
 * Bütün kareleri aynı renk paletine çevirir. Karıştırma deseni ekrana sabittir ve yalnızca
 * renge bağlıdır; aynı renk her karede aynı görünür.
 */
export function createColorMapper(palette: number[][], width: number, height: number) {
  const transparent = palette.length;
  // Renk başına 7 bit: ilk iki yakın palet rengi ve ikincinin karışımdaki payı
  const first = new Int16Array(1 << 21).fill(-1);
  const second = new Uint8Array(1 << 21);
  const share = new Float32Array(1 << 21);

  const nearest = (r: number, g: number, b: number) => {
    let best = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const [pr, pg, pb] = palette[i];
      const distance = 2 * (pr - r) ** 2 + 4 * (pg - g) ** 2 + 3 * (pb - b) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  };

  const lookUp = (key: number) => {
    const color = [(key >> 14) * 2 + 1, ((key >> 7) & 127) * 2 + 1, (key & 127) * 2 + 1];
    const a = nearest(color[0], color[1], color[2]);
    // Hatanın öbür yanındaki renk
    const b = nearest(...(color.map((value, i) => 2 * value - palette[a][i]) as [number, number, number]));
    const step = palette[b].map((value, i) => value - palette[a][i]);
    const length = step.reduce((sum, value) => sum + value * value, 0);
    const along = color.reduce((sum, value, i) => sum + (value - palette[a][i]) * step[i], 0);
    first[key] = a;
    second[key] = b;
    // Düz renkli yüzeylerde ölçüm yuvarlaması desen oluşturmasın
    share[key] = length === 0 || along / length < 0.06 ? 0 : Math.min(0.5, along / length);
  };

  /** Ekranda duran rengin kaynak değeri */
  let shown: Uint8ClampedArray | null = null;

  return (data: Uint8ClampedArray): { index: Uint8Array; transparent: number } => {
    const index = new Uint8Array(width * height);
    const changed = shown ? findChanges(data, shown, width, height) : null;
    for (let i = 0; i < index.length; i++) {
      if (changed && !changed[i]) {
        index[i] = transparent;
        continue;
      }
      const at = i * 4;
      const key = ((data[at] >> 1) << 14) | ((data[at + 1] >> 1) << 7) | (data[at + 2] >> 1);
      if (first[key] < 0) lookUp(key);
      const x = i % width;
      const y = (i - x) / width;
      index[i] = BAYER[(y & 7) * 8 + (x & 7)] < share[key] ? second[key] : first[key];
      if (shown) {
        shown[at] = data[at];
        shown[at + 1] = data[at + 1];
        shown[at + 2] = data[at + 2];
      }
    }
    shown ??= data.slice();
    return { index, transparent };
  };
}

/**
 * Gürültü tek tek pikselleri, gerçek hareket komşularıyla birlikte değiştirir: 3×3 ortalamaya da bakılır.
 */
function findChanges(
  data: Uint8ClampedArray,
  shown: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  const size = width * height;
  const difference = new Uint8Array(size);
  const around = new Uint16Array(size);
  const changed = new Uint8Array(size);
  const columns = Math.ceil(width / BLOCK);
  const blockOf = (i: number) => Math.floor(i / width / BLOCK) * columns + Math.floor((i % width) / BLOCK);
  const blockMoved = new Uint8Array(columns * Math.ceil(height / BLOCK));
  const blockSizes = new Uint16Array(blockMoved.length);
  for (let i = 0; i < size; i++) blockSizes[blockOf(i)]++;
  // İşaretli fark toplanır: gürültü birbirini götürür, gerçek değişim götürmez
  for (let channel = 0; channel < 3; channel++) {
    const signed = new Int16Array(size);
    for (let i = 0; i < size; i++) {
      signed[i] = data[i * 4 + channel] - shown[i * 4 + channel];
      difference[i] = Math.max(difference[i], Math.abs(signed[i]));
    }
    const blockSums = new Int32Array(blockMoved.length);
    for (let i = 0; i < size; i++) blockSums[blockOf(i)] += signed[i];
    blockSums.forEach((sum, block) => {
      if (Math.abs(sum) > BLOCK_CHANGE * blockSizes[block]) blockMoved[block] = 1;
    });
    const sums = new Int16Array(size);
    for (let i = 0; i < size; i++) {
      const x = i % width;
      sums[i] = signed[x > 0 ? i - 1 : i] + signed[i] + signed[x < width - 1 ? i + 1 : i];
    }
    for (let i = 0; i < size; i++) {
      const sum = sums[i >= width ? i - width : i] + sums[i] + sums[i < size - width ? i + width : i];
      around[i] = Math.max(around[i], Math.abs(sum));
    }
  }
  for (let i = 0; i < size; i++) {
    changed[i] = blockMoved[blockOf(i)] || around[i] > LOCAL_CHANGE * 9 || difference[i] > PIXEL_CHANGE ? 1 : 0;
  }
  return changed;
}
