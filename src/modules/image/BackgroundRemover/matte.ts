/** Yapay zekâ maskesini fotoğrafın gerçek kenarlarına oturtan, React'siz piksel işlemleri. */

export interface Matte {
  alpha: Float32Array;
  width: number;
  height: number;
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function normalize(alpha: Float32Array): Float32Array {
  let low = Infinity;
  let high = -Infinity;
  for (const value of alpha) {
    if (value < low) low = value;
    if (value > high) high = value;
  }
  const range = Math.max(1e-6, high - low);
  return alpha.map((value) => (value - low) / range);
}

/**
 * Nesne maskesi asıl karardır. Kişi modeli yalnızca onun kararsız kaldığı yerleri
 * (örneğin eldeki telefon) doldurur, yeni bir bölge ekleyemez.
 */
export function combine(object: Float32Array, person: Float32Array | null): Float32Array {
  return object.map((value, i) => {
    const sure = person && value > 0.12 ? Math.max(value, person[i]) : value;
    const x = clamp((sure - 0.08) / 0.84);
    return x * x * (3 - 2 * x);
  });
}

/** Deliğin rengi çevresindeki nesneyle bu kadar yakınsa (0-255) delik yanlışlıkla açılmıştır */
const SAME_COLOR = 28;
/** Kenardaki karışık renk yerine nesnenin biraz içinden örnek alınır */
const RING_STEPS = 4;

/**
 * Nesnenin ortasında yanlışlıkla açılan delikleri (örneğin boyun) kapatır. Bisiklet
 * tekeri gibi gerçek boşluklarda renk çevreden farklı olduğu için onlara dokunmaz.
 */
export function fillHoles(object: Float32Array, person: Float32Array | null, photo: ImageData): Float32Array {
  const { width, height, data } = photo;
  const result = object.slice();
  const seen = new Uint8Array(object.length);
  const region = new Int32Array(object.length);
  for (let start = 0; start < object.length; start++) {
    if (seen[start] || object[start] >= 0.5) continue;
    let size = 0;
    let sum = 0;
    const inside = [0, 0, 0];
    const ring = [0, 0, 0, 0];
    let isOpen = false;
    region[size++] = start;
    seen[start] = 1;
    for (let at = 0; at < size; at++) {
      const i = region[at];
      const x = i % width;
      sum += person?.[i] ?? 0;
      for (let c = 0; c < 3; c++) inside[c] += data[i * 4 + c];
      if (x === 0 || x === width - 1 || i < width || i >= width * (height - 1)) isOpen = true;
      for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (next < 0 || next >= object.length || seen[next]) continue;
        if (object[next] >= 0.5) {
          const deep = i + (next - i) * RING_STEPS;
          if (object[deep] >= 0.5) {
            for (let c = 0; c < 3; c++) ring[c] += data[deep * 4 + c];
            ring[3]++;
          }
          continue;
        }
        seen[next] = 1;
        region[size++] = next;
      }
    }
    if (isOpen) continue;
    const isSameColor = ring[3] > 0 && inside.every((value, c) => Math.abs(value / size - ring[c] / ring[3]) < SAME_COLOR);
    if (!isSameColor && sum / size < 0.6) continue;
    for (let at = 0; at < size; at++) result[region[at]] = 1;
  }
  return result;
}

/** Kayan pencereyle ortalama; yarıçap süreyi etkilemez */
function boxBlur(source: Float32Array, width: number, height: number, radius: number): Float32Array {
  const pass = (input: Float32Array, length: number, lines: number, step: number, lineStep: number) => {
    const output = new Float32Array(input.length);
    for (let line = 0; line < lines; line++) {
      const base = line * lineStep;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < Math.min(radius, length); i++) {
        sum += input[base + i * step];
        count++;
      }
      for (let i = 0; i < length; i++) {
        if (i + radius < length) {
          sum += input[base + (i + radius) * step];
          count++;
        }
        if (i - radius - 1 >= 0) {
          sum -= input[base + (i - radius - 1) * step];
          count--;
        }
        output[base + i * step] = sum / count;
      }
    }
    return output;
  };
  return pass(pass(source, width, height, 1, width), height, width, width, 1);
}

/** Maske = a * parlaklık + b (guided filter); katsayılar küçük, uygulama tam boyutta */
function edgeModel({ alpha, width, height }: Matte, luma: Float32Array) {
  const blur = (data: Float32Array) => boxBlur(data, width, height, 5);
  const meanI = blur(luma);
  const meanP = blur(alpha);
  const meanII = blur(luma.map((value) => value * value));
  const meanIP = blur(luma.map((value, i) => value * alpha[i]));
  const a = meanI.map((mean, i) => (meanIP[i] - mean * meanP[i]) / (meanII[i] - mean * mean + 1e-3));
  const b = meanP.map((mean, i) => mean - a[i] * meanI[i]);
  return { a: blur(a), b: blur(b) };
}

export const luminance = (data: Uint8ClampedArray, i: number) =>
  (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;

const SPILL_EDGE = 256;

/**
 * Maskeyi uygular. Yarı saydam kenarlarda eski arka planın rengi de ayıklanır,
 * yoksa kesilen nesnenin çevresinde ince bir hale kalır.
 */
export function applyMatte(photo: ImageData, small: ImageData, matte: Matte) {
  const { width: mw, height: mh } = matte;
  const luma = new Float32Array(mw * mh).map((_, i) => luminance(small.data, i * 4));
  const { a, b } = edgeModel(matte, luma);

  // Arka planın yerel rengi: maske dışındaki piksellerin geniş ortalaması
  const step = Math.max(1, Math.floor(Math.max(mw, mh) / SPILL_EDGE));
  const sw = Math.ceil(mw / step);
  const sh = Math.ceil(mh / step);
  const weight = new Float32Array(sw * sh);
  const colors = [0, 1, 2].map(() => new Float32Array(sw * sh));
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const source = Math.min(mh - 1, y * step) * mw + Math.min(mw - 1, x * step);
      const outside = (1 - matte.alpha[source]) ** 4 + 1e-4;
      weight[y * sw + x] = outside;
      colors.forEach((color, c) => (color[y * sw + x] = small.data[source * 4 + c] * outside));
    }
  }
  const outsideWeight = boxBlur(weight, sw, sh, 6);
  const backdrop = colors.map((color) => boxBlur(color, sw, sh, 6).map((value, i) => value / outsideWeight[i]));

  const { data, width, height } = photo;
  for (let y = 0; y < height; y++) {
    const fy = Math.min(mh - 1.001, Math.max(0, ((y + 0.5) / height) * mh - 0.5));
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(mw - 1.001, Math.max(0, ((x + 0.5) / width) * mw - 0.5));
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      const at = y0 * mw + x0;
      const sample = (map: Float32Array) =>
        (map[at] * (1 - tx) + map[at + 1] * tx) * (1 - ty) + (map[at + mw] * (1 - tx) + map[at + mw + 1] * tx) * ty;
      const i = (y * width + x) * 4;
      const base = sample(matte.alpha);
      let alpha = base;
      if (base > 0.01 && base < 0.99) {
        // Kararlı bölgelere dokunulmaz, yalnızca geçiş bandı fotoğraftaki kenara çekilir
        const refined = clamp(sample(a) * luminance(data, i) + sample(b));
        const band = Math.min(1, 6 * Math.min(base, 1 - base));
        alpha = base + (refined - base) * band * 0.7;
        alpha = clamp((alpha - 0.05) / 0.9);
        if (alpha > 0.05 && alpha < 0.98) {
          const cell =
            Math.min(sh - 1, Math.floor(y0 / step)) * sw + Math.min(sw - 1, Math.floor(x0 / step));
          for (let c = 0; c < 3; c++) {
            const clean = (data[i + c] - (1 - alpha) * backdrop[c][cell]) / alpha;
            const limited = Math.max(0, Math.min(255, clean));
            data[i + c] += (limited - data[i + c]) * 0.8;
          }
        }
      }
      data[i + 3] = Math.round(alpha * 255);
    }
  }
}
