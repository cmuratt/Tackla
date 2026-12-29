import type { Corners, Point } from './types';

const EDGE = 420;
/** Kâğıt fotoğrafın en az bu kadarını kaplamalı */
const MIN_AREA = 0.12;
const MIN_SUPPORT = 0.7;
/** Kâğıtla zemin arasında aranan en az parlaklık farkı */
const CONTRAST = 5;
const INSET = 0.006;

const area = (points: Point[]) => {
  let sum = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  });
  return Math.abs(sum) / 2;
};

function hullOf(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]) => {
    const chain: Point[] = [];
    for (const p of list) {
      while (chain.length > 1) {
        const [a, b] = [chain[chain.length - 2], chain[chain.length - 1]];
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0) break;
        chain.pop();
      }
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Alanı en az değiştiren noktaları atarak sadeleştirir */
function simplify(hull: Point[], count: number): Point[] {
  const points = [...hull];
  while (points.length > count) {
    let least = Infinity;
    let at = 0;
    points.forEach((p, i) => {
      const loss = area([points[(i + points.length - 1) % points.length], p, points[(i + 1) % points.length]]);
      if (loss < least) [least, at] = [loss, i];
    });
    points.splice(at, 1);
  }
  return points;
}

function largestQuad(points: Point[]): Point[] | null {
  let best: Point[] | null = null;
  let bestArea = 0;
  const n = points.length;
  for (let a = 0; a < n - 3; a++) {
    for (let b = a + 1; b < n - 2; b++) {
      for (let c = b + 1; c < n - 1; c++) {
        for (let d = c + 1; d < n; d++) {
          const quad = [points[a], points[b], points[c], points[d]];
          const size = area(quad);
          if (size > bestArea) [best, bestArea] = [quad, size];
        }
      }
    }
  }
  return best;
}

export function sortCorners(points: Point[]): Corners {
  const cx = points.reduce((sum, p) => sum + p.x, 0) / 4;
  const cy = points.reduce((sum, p) => sum + p.y, 0) / 4;
  const round = [...points].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  // Saat yönünde sıralı; sol üste en yakın olan başa alınır
  let first = 0;
  round.forEach((p, i) => {
    if (p.x + p.y < round[first].x + round[first].y) first = i;
  });
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => round[(first + i) % 4]);
  return [a, b, c, d];
}

function blur(source: Float32Array, width: number, height: number): Float32Array<ArrayBuffer> {
  const pass = (from: Float32Array, step: number, limit: number, stride: number) => {
    const to = new Float32Array(from.length);
    for (let i = 0; i < from.length; i++) {
      const at = Math.floor(i / step) % limit;
      let sum = 0;
      let count = 0;
      for (let k = -2; k <= 2; k++) {
        if (at + k >= 0 && at + k < limit) {
          sum += from[i + k * stride];
          count++;
        }
      }
      to[i] = sum / count;
    }
    return to;
  };
  return pass(pass(source, 1, width, 1), width, height, width);
}

function otsu(values: Float32Array): number {
  const histogram = new Array<number>(256).fill(0);
  values.forEach((value) => histogram[Math.min(255, Math.round(value))]++);
  const total = histogram.reduce((sum, count, level) => sum + count * level, 0);
  let [below, belowSum, best, threshold] = [0, 0, 0, 128];
  for (let level = 0; level < 256; level++) {
    below += histogram[level];
    belowSum += histogram[level] * level;
    const above = values.length - below;
    if (!below || !above) continue;
    const gap = belowSum / below - (total - belowSum) / above;
    const spread = below * above * gap * gap;
    if (spread > best) [best, threshold] = [spread, level];
  }
  return threshold;
}

const ANGLES = 180;

/** Uzun düz kenarlardan (Hough) dörtgen adayları; kâğıt zemine yakın renkteyse eşikleme yetmez */
function quadsFromLines(luma: Float32Array, width: number, height: number): Corners[] {
  const reach = Math.ceil(Math.hypot(width, height));
  const votes = new Float32Array(ANGLES * (2 * reach + 1));
  const cos = Array.from({ length: ANGLES }, (_, i) => Math.cos((i * Math.PI) / ANGLES));
  const sin = Array.from({ length: ANGLES }, (_, i) => Math.sin((i * Math.PI) / ANGLES));
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x;
      const gx = luma[i + 2] - luma[i - 2];
      const gy = luma[i + 2 * width] - luma[i - 2 * width];
      const strength = Math.hypot(gx, gy);
      if (strength < 5) continue;
      // Kenarın yönü bilindiği için yalnızca o açının çevresine oy verilir
      const angle = Math.round((Math.atan2(gy, gx) * ANGLES) / Math.PI);
      for (let k = -3; k <= 3; k++) {
        const at = (angle + k + 2 * ANGLES) % ANGLES;
        votes[at * (2 * reach + 1) + Math.round(x * cos[at] + y * sin[at]) + reach] += Math.min(strength, 16);
      }
    }
  }
  const pickLines = (isVertical: boolean) => {
    const lines: { angle: number; rho: number }[] = [];
    const allowed = (angle: number) => (angle < 45 || angle >= 135) === isVertical;
    while (lines.length < 9) {
      let [most, angle, rho] = [0, 0, 0];
      for (let a = 0; a < ANGLES; a++) {
        if (!allowed(a)) continue;
        for (let r = 0; r <= 2 * reach; r++) {
          const vote = votes[a * (2 * reach + 1) + r];
          if (vote > most) [most, angle, rho] = [vote, a, r - reach];
        }
      }
      if (most === 0) break;
      lines.push({ angle, rho });
      // Aynı kenarın komşu oyları silinir
      for (let a = angle - 8; a <= angle + 8; a++) {
        const wrapped = (a + ANGLES) % ANGLES;
        const center = a === wrapped ? rho : -rho;
        for (let r = center - 9; r <= center + 9; r++) {
          if (Math.abs(r) <= reach) votes[wrapped * (2 * reach + 1) + r + reach] = 0;
        }
      }
    }
    return lines;
  };
  const vertical = pickLines(true);
  const horizontal = pickLines(false);
  const cross = (a: { angle: number; rho: number }, b: { angle: number; rho: number }): Point => {
    const det = cos[a.angle] * sin[b.angle] - sin[a.angle] * cos[b.angle] || 1e-9;
    return {
      x: (a.rho * sin[b.angle] - b.rho * sin[a.angle]) / det,
      y: (b.rho * cos[a.angle] - a.rho * cos[b.angle]) / det,
    };
  };
  const quads: Corners[] = [];
  vertical.forEach((left, i) =>
    vertical.slice(i + 1).forEach((right) =>
      horizontal.forEach((top, j) =>
        horizontal.slice(j + 1).forEach((bottom) => {
          const points = [cross(left, top), cross(right, top), cross(right, bottom), cross(left, bottom)];
          if (points.every((p) => p.x > -3 && p.y > -3 && p.x < width + 3 && p.y < height + 3)) {
            quads.push(sortCorners(points));
          }
        })
      )
    )
  );
  return quads;
}

/** Her kenarı çevresindeki en keskin geçişe doğru olarak oturtur, köşeler kesişimlerden çıkar */
function refine(quad: Corners, luma: Float32Array, width: number, height: number, search: number): Corners {
  const cx = quad.reduce((sum, p) => sum + p.x, 0) / 4;
  const cy = quad.reduce((sum, p) => sum + p.y, 0) / 4;
  const level = (x: number, y: number) => {
    const px = Math.min(width - 1.01, Math.max(0, x));
    const py = Math.min(height - 1.01, Math.max(0, y));
    const [x0, y0] = [Math.floor(px), Math.floor(py)];
    const [fx, fy] = [px - x0, py - y0];
    const i = y0 * width + x0;
    return (
      (luma[i] * (1 - fx) + luma[i + 1] * fx) * (1 - fy) + (luma[i + width] * (1 - fx) + luma[i + width + 1] * fx) * fy
    );
  };
  /** Kenar: başlangıç noktası, yön ve içeri bakan normal boyunca kayma (a + b·s) */
  const sides = quad.map((a, i) => {
    const b = quad[(i + 1) % 4];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [dx, dy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const sign = (cx - a.x) * dy - (cy - a.y) * dx < 0 ? -1 : 1;
    const [nx, ny] = [dy * sign, -dx * sign];
    let found: { s: number; off: number }[] = [];
    for (let k = 0; k < 60; k++) {
      const s = length * (0.05 + (0.9 * k) / 59);
      let [most, at] = [CONTRAST, 0];
      let hasEdge = false;
      for (let off = -search; off <= search; off += 0.5) {
        const [x, y] = [a.x + dx * s + nx * off, a.y + dy * s + ny * off];
        const step = level(x + nx * 2, y + ny * 2) - level(x - nx * 2, y - ny * 2);
        if (step > most) [most, at, hasEdge] = [step, off, true];
      }
      if (hasEdge) found.push({ s, off: at });
    }
    let [shift, slope] = [0, 0];
    for (let round = 0; round < 4 && found.length >= 15; round++) {
      const meanS = found.reduce((sum, p) => sum + p.s, 0) / found.length;
      const meanOff = found.reduce((sum, p) => sum + p.off, 0) / found.length;
      const spread = found.reduce((sum, p) => sum + (p.s - meanS) ** 2, 0) || 1;
      slope = found.reduce((sum, p) => sum + (p.s - meanS) * (p.off - meanOff), 0) / spread;
      shift = meanOff - slope * meanS;
      const errors = found.map((p) => Math.abs(p.off - shift - slope * p.s));
      const limit = Math.max(0.6, 2 * [...errors].sort((x, y) => x - y)[Math.floor(errors.length / 2)]);
      found = found.filter((_, index) => errors[index] <= limit);
    }
    return { x: a.x + nx * shift, y: a.y + ny * shift, dx: dx + nx * slope, dy: dy + ny * slope };
  });
  const corners = sides.map((side, i) => {
    const before = sides[(i + 3) % 4];
    const det = before.dx * side.dy - before.dy * side.dx;
    if (Math.abs(det) < 0.05) return quad[i];
    const f = ((side.x - before.x) * side.dy - (side.y - before.y) * side.dx) / det;
    const point = { x: before.x + before.dx * f, y: before.y + before.dy * f };
    return Math.hypot(point.x - quad[i].x, point.y - quad[i].y) < search * 3 ? point : quad[i];
  });
  return corners as Corners;
}

/** Fotoğraftaki kâğıdın köşelerini arar; emin olamazsa null */
export function detectCorners(source: HTMLCanvasElement): Corners | null {
  const scale = EDGE / Math.max(source.width, source.height);
  const width = Math.max(8, Math.round(source.width * scale));
  const height = Math.max(8, Math.round(source.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  const size = width * height;
  let luma: Float32Array = new Float32Array(size);
  let white: Float32Array = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    luma[i] = 0.3 * r + 0.59 * g + 0.11 * b;
    white[i] = Math.min(r, g, b); // renkli zemin kâğıttan ayrılsın
  }
  luma = blur(luma, width, height);
  white = blur(white, width, height);

  /** Kenar boyunca içerisi dışarıdan ne kadar sık daha açık; en zayıf kenar sonucu aşağı çeker */
  const support = (quad: Corners) => {
    const cx = quad.reduce((sum, p) => sum + p.x, 0) / 4;
    const cy = quad.reduce((sum, p) => sum + p.y, 0) / 4;
    let worst = 1;
    let total = 0;
    for (let i = 0; i < 4; i++) {
      const [a, b] = [quad[i], quad[(i + 1) % 4]];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      let [nx, ny] = [(b.y - a.y) / length, (a.x - b.x) / length];
      if ((cx - a.x) * nx + (cy - a.y) * ny < 0) [nx, ny] = [-nx, -ny];
      let hits = 0;
      const samples = 40;
      for (let s = 0; s < samples; s++) {
        const f = 0.04 + (0.92 * s) / (samples - 1);
        const [x, y] = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f];
        const at = (off: number) => {
          const px = Math.round(x + nx * off);
          const py = Math.round(y + ny * off);
          return px < 0 || py < 0 || px >= width || py >= height ? -1 : py * width + px;
        };
        const [inside, outside] = [at(4), at(-4)];
        if (outside < 0 || inside < 0) hits += 0.5; // kâğıt fotoğrafın kenarına dayanmış olabilir
        else if (Math.max(luma[inside] - luma[outside], white[inside] - white[outside]) > CONTRAST) hits++;
      }
      worst = Math.min(worst, hits / samples);
      total += hits / samples / 4;
    }
    return (worst + total) / 2;
  };

  let best: Corners | null = null;
  let bestScore = 0;
  /** Gölge de kâğıdı bölen bir kenar gibi görünür; eşit güçte olanlardan büyüğü kâğıdın kendisidir */
  const consider = (quad: Corners) => {
    const quadArea = area(quad);
    if (quadArea < size * MIN_AREA || quadArea > size * 0.985) return;
    const strength = support(quad);
    const score = strength * strength * Math.sqrt(quadArea / size);
    if (strength > MIN_SUPPORT && score > bestScore) [best, bestScore] = [quad, score];
  };
  const seen = new Uint8Array(size);
  const queue = new Int32Array(size);
  for (const map of [luma, white]) {
    const middle = otsu(map);
    for (const offset of [-36, -24, -12, 0, 12, 24, 36, 48]) {
      const threshold = middle + offset;
      seen.fill(0);
      for (let start = 0; start < size; start++) {
        if (seen[start] || map[start] < threshold) continue;
        let [head, tail] = [0, 0];
        queue[tail++] = start;
        seen[start] = 1;
        while (head < tail) {
          const at = queue[head++];
          const x = at % width;
          const visit = (next: number) => {
            if (!seen[next] && map[next] >= threshold) {
              seen[next] = 1;
              queue[tail++] = next;
            }
          };
          if (x > 0) visit(at - 1);
          if (x < width - 1) visit(at + 1);
          if (at >= width) visit(at - width);
          if (at < size - width) visit(at + width);
        }
        if (tail < size * MIN_AREA) continue;
        const ends = new Map<number, [number, number]>();
        for (let i = 0; i < tail; i++) {
          const [x, y] = [queue[i] % width, Math.floor(queue[i] / width)];
          const row = ends.get(y);
          if (!row) ends.set(y, [x, x]);
          else if (x < row[0]) row[0] = x;
          else if (x > row[1]) row[1] = x;
        }
        const hull = hullOf([...ends].flatMap(([y, [left, right]]) => [{ x: left, y }, { x: right, y }]));
        if (hull.length < 4) continue;
        const quad = largestQuad(simplify(hull, 16));
        if (!quad) continue;
        // Gerçek dörtgende 1'e yakın
        if (area(quad) / area(hull) > 0.88) consider(sortCorners(quad));
      }
    }
  }
  for (const quad of quadsFromLines(luma, width, height)) consider(quad);
  if (!best) return null;
  const found = refine(refine(best, luma, width, height, 8), luma, width, height, 3);
  const cx = found.reduce((sum, p) => sum + p.x, 0) / 4;
  const cy = found.reduce((sum, p) => sum + p.y, 0) / 4;
  // Kenarda zeminden ince bir çizgi kalmasın diye köşeler azıcık içeri alınır
  return found.map((p) => ({
    x: (p.x + (cx - p.x) * INSET + 0.5) / width,
    y: (p.y + (cy - p.y) * INSET + 0.5) / height,
  })) as Corners;
}
