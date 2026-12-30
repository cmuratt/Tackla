const OVERLAP = 960; // 48 kHz'te 20 ms
const SEARCH = 480;
const COARSE = 8;

/**
 * Sesin perdesini bozmadan hızını değiştirir (WSOLA): kısa parçalar yeni aralıkla dizilir,
 * her parça bir öncekinin devamına en çok benzeyen yerden alınır.
 */
export class Stretcher {
  private left = new Float32Array(0);
  private right = new Float32Array(0);
  /** Tampondaki ilk örneğin kaynaktaki sırası */
  private base = 0;
  private frame = 0;
  private previous = 0;
  private readonly hop: number;

  constructor(speed: number) {
    this.hop = OVERLAP * speed;
  }

  push(left: Float32Array, right: Float32Array): [Float32Array, Float32Array] {
    const join = (kept: Float32Array, added: Float32Array) => {
      const joined = new Float32Array(kept.length + added.length);
      joined.set(kept);
      joined.set(added, kept.length);
      return joined;
    };
    this.left = join(this.left, left);
    this.right = join(this.right, right);

    const parts: [Float32Array, Float32Array][] = [];
    for (;;) {
      const ideal = Math.round(this.frame * this.hop);
      const needed = Math.max(ideal + SEARCH, this.previous + OVERLAP) + OVERLAP;
      if (needed > this.base + this.left.length) break;
      parts.push(this.next(ideal));
    }
    this.forget();

    const total = parts.reduce((sum, [part]) => sum + part.length, 0);
    const output: [Float32Array, Float32Array] = [new Float32Array(total), new Float32Array(total)];
    let at = 0;
    for (const [l, r] of parts) {
      output[0].set(l, at);
      output[1].set(r, at);
      at += l.length;
    }
    return output;
  }

  /** Kaynak bitince içeride kalan son parçaları verir */
  flush(): [Float32Array, Float32Array] {
    const silence = new Float32Array(Math.ceil(this.hop) + SEARCH + OVERLAP * 3);
    return this.push(silence, silence);
  }

  private next(ideal: number): [Float32Array, Float32Array] {
    const isFirst = this.frame++ === 0;
    const start = isFirst ? 0 : this.bestMatch(ideal);
    // Önceki parçanın kaldığı yerden yenisine yumuşak geçiş
    const tail = this.previous + OVERLAP - this.base;
    const head = start - this.base;
    const mix = (source: Float32Array) => {
      const output = new Float32Array(OVERLAP);
      for (let i = 0; i < OVERLAP; i++) {
        const share = isFirst ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / OVERLAP);
        output[i] = source[head + i] * share + (isFirst ? 0 : source[tail + i] * (1 - share));
      }
      return output;
    };
    const result: [Float32Array, Float32Array] = [mix(this.left), mix(this.right)];
    this.previous = start;
    return result;
  }

  private bestMatch(ideal: number): number {
    const target = this.previous + OVERLAP - this.base;
    const { left, right } = this;
    const score = (start: number, step: number) => {
      let product = 0;
      let energy = 1e-9;
      for (let i = 0; i < OVERLAP; i += step) {
        const a = left[target + i] + right[target + i];
        const b = left[start + i] + right[start + i];
        product += a * b;
        energy += b * b;
      }
      return product / Math.sqrt(energy);
    };
    const search = (from: number, to: number, by: number, step: number) => {
      let best = from;
      let highest = -Infinity;
      for (let start = Math.max(0, from); start <= to; start += by) {
        const value = score(start, step);
        if (value > highest) [best, highest] = [start, value];
      }
      return best;
    };
    const center = ideal - this.base;
    const rough = search(center - SEARCH, center + SEARCH, COARSE, 4);
    const low = Math.max(center - SEARCH, rough - COARSE);
    return search(low, Math.min(center + SEARCH, rough + COARSE), 1, 2) + this.base;
  }

  private forget() {
    const nextIdeal = Math.round(this.frame * this.hop) - SEARCH;
    const keep = Math.min(this.left.length, Math.max(0, Math.min(nextIdeal, this.previous + OVERLAP) - this.base));
    this.left = this.left.slice(keep);
    this.right = this.right.slice(keep);
    this.base += keep;
  }
}
