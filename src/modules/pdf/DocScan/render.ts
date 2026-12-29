import { t } from '../../../i18n';
import type { Corners, ScanFilter, ScanPage } from './types';

const A4 = Math.SQRT2;
const PHONE_FOCUS = 0.6;

/** Kare (0,0)-(1,1) → dörtgen izdüşümü */
function projection([p0, p1, p2, p3]: Corners, width: number, height: number) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = [p0, p1, p2, p3].flatMap((p) => [p.x * width, p.y * height]);
  const [dx1, dx2, sx] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, sy] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}

/**
 * Eğik çekilmiş kâğıdın gerçek en/boy oranı (Zhang, "Whiteboard scanning"): görüntü ortası
 * mercek ekseni sayılır. Sonuç inandırıcı değilse null.
 */
function trueRatio(corners: Corners, width: number, height: number): number | null {
  const unit = Math.max(width, height);
  const [m1, m2, m4, m3] = corners.map((p) => [((p.x - 0.5) * width) / unit, ((p.y - 0.5) * height) / unit, 1]);
  const cross = (a: number[], b: number[]) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const k2 = dot(cross(m1, m4), m3) / dot(cross(m2, m4), m3);
  const k3 = dot(cross(m1, m4), m2) / dot(cross(m3, m4), m2);
  const n2 = m2.map((value, i) => k2 * value - m1[i]);
  const n3 = m3.map((value, i) => k3 * value - m1[i]);
  // Odak uzaklığının karesi. Kâğıt tek yöne eğikse bulunamaz, telefon kamerasının olağan değeri alınır
  let focus = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
  if (Math.min(Math.abs(n2[2]), Math.abs(n3[2])) < 0.04 || !(focus > 0.3 && focus < 4)) focus = PHONE_FOCUS;
  const length = (n: number[]) => (n[0] * n[0] + n[1] * n[1]) / focus + n[2] * n[2];
  const ratio = Math.sqrt(length(n2) / length(n3));
  return ratio > 0.2 && ratio < 5 ? ratio : null;
}

function outputSize(corners: Corners, width: number, height: number, maxEdge: number) {
  const side = (a: number, b: number) =>
    Math.hypot((corners[a].x - corners[b].x) * width, (corners[a].y - corners[b].y) * height);
  const [top, right, bottom, left] = [side(0, 1), side(1, 2), side(3, 2), side(0, 3)];
  let w = Math.max(top, bottom, 1);
  let h = Math.max(left, right, 1);
  let ratio = trueRatio(corners, width, height) ?? w / h;
  // Ne kadar eğik çekildiyse ölçülen oran o kadar oynak; A4'e yakınsa A4 kabul edilir
  const slant = Math.max(1 - Math.min(top, bottom) / w, 1 - Math.min(left, right) / h);
  const tolerance = 0.12 + Math.min(0.2, slant);
  if (Math.abs(ratio - A4) < tolerance) ratio = A4;
  else if (Math.abs(1 / ratio - A4) < tolerance) ratio = 1 / A4;
  if (w / h < ratio) w = h * ratio;
  else h = w / ratio;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Kâğıdın boş yerlerinin rengi: gölge ve sarı ışık buna bölünerek silinir */
function paperLight(image: ImageData) {
  const { data, width, height } = image;
  const cell = Math.max(8, Math.round(Math.max(width, height) / 64));
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  let grid = new Float32Array(columns * rows * 3);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      for (let c = 0; c < 3; c++) {
        const values: number[] = [];
        for (let y = row * cell; y < Math.min(height, (row + 1) * cell); y += 2) {
          for (let x = column * cell; x < Math.min(width, (column + 1) * cell); x += 2) {
            values.push(data[(y * width + x) * 4 + c]);
          }
        }
        values.sort((a, b) => a - b);
        grid[(row * columns + column) * 3 + c] = values[Math.floor(values.length * 0.85)] ?? 255;
      }
    }
  }
  // Resim, logo gibi koyu veya renkli hücreler kâğıt değildir: ışıklarını komşu kâğıttan alırlar
  const white = [0, 1, 2].map((c) => {
    const values = Array.from({ length: columns * rows }, (_, i) => grid[i * 3 + c]).sort((x, y) => x - y);
    return Math.max(1, values[Math.floor(values.length * 0.9)]);
  });
  let isPaper = Array.from({ length: columns * rows }, (_, i) => {
    const levels = white.map((level, c) => grid[i * 3 + c] / level);
    const top = Math.max(...levels);
    return Math.min(...levels) > 0.35 && (top - Math.min(...levels)) / top < 0.25;
  });
  while (isPaper.includes(false) && isPaper.includes(true)) {
    const known = [...isPaper];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const at = row * columns + column;
        if (isPaper[at]) continue;
        const near = [
          column > 0 ? at - 1 : -1,
          column < columns - 1 ? at + 1 : -1,
          row > 0 ? at - columns : -1,
          row < rows - 1 ? at + columns : -1,
        ].filter((i) => i >= 0 && isPaper[i]);
        if (near.length === 0) continue;
        for (let c = 0; c < 3; c++) grid[at * 3 + c] = near.reduce((sum, i) => sum + grid[i * 3 + c], 0) / near.length;
        known[at] = true;
      }
    }
    isPaper = known;
  }
  const spread = (pick: (values: number[]) => number) => {
    const next = new Float32Array(grid.length);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        for (let c = 0; c < 3; c++) {
          const values: number[] = [];
          for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
            for (let x = Math.max(0, column - 1); x <= Math.min(columns - 1, column + 1); x++) {
              values.push(grid[(y * columns + x) * 3 + c]);
            }
          }
          next[(row * columns + column) * 3 + c] = pick(values);
        }
      }
    }
    grid = next;
  };
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  spread((values) => Math.max(...values)); // kalın yazının kararttığı hücreler
  spread((values) => Math.min(...values)); // gölgenin kenarı yerine dönsün
  spread(mean);
  return (x: number, y: number, c: number) => {
    const gx = Math.min(columns - 1, Math.max(0, x / cell - 0.5));
    const gy = Math.min(rows - 1, Math.max(0, y / cell - 0.5));
    const [x0, y0] = [Math.floor(gx), Math.floor(gy)];
    const [x1, y1] = [Math.min(columns - 1, x0 + 1), Math.min(rows - 1, y0 + 1)];
    const [fx, fy] = [gx - x0, gy - y0];
    const at = (px: number, py: number) => grid[(py * columns + px) * 3 + c];
    return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
  };
}

function applyFilter(image: ImageData, filter: ScanFilter) {
  if (filter === 'original') return;
  const { data, width, height } = image;
  const light = paperLight(image);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let [r, g, b] = [0, 1, 2].map((c) => data[i + c] / Math.max(40, light(x, y, c)));
      if (filter !== 'clean') r = g = b = 0.3 * r + 0.59 * g + 0.11 * b;
      // Kâğıt tam beyaz, mürekkep daha koyu; siyah beyazda geçiş dar
      const [low, high] = filter === 'bw' ? [0.62, 0.8] : [0.18, 0.92];
      const curve = (value: number) => Math.min(1, Math.max(0, (value - low) / (high - low))) * 255;
      data[i] = curve(r);
      data[i + 1] = curve(g);
      data[i + 2] = curve(b);
    }
  }
}

/** Kâğıdı düzleştirir, filtreyi uygular ve döndürür */
export function renderPage(page: ScanPage, maxEdge: number): HTMLCanvasElement {
  const { source, corners } = page;
  const from = source.getContext('2d', { willReadFrequently: true })?.getImageData(0, 0, source.width, source.height);
  const canvas = document.createElement('canvas');
  const { w, h } = outputSize(corners, source.width, source.height, maxEdge);
  const isSideways = page.turns % 2 === 1;
  canvas.width = isSideways ? h : w;
  canvas.height = isSideways ? w : h;
  const ctx = canvas.getContext('2d');
  if (!from || !ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));

  const [a, b, c, d, e, f, g, i] = projection(corners, source.width, source.height);
  const image = new ImageData(w, h);
  const { data: input, width: sw, height: sh } = from;
  // Küçültürken harfler kırılmasın diye her nokta birkaç örneğin ortalamasıdır
  const steps = Math.min(4, Math.max(1, Math.round(Math.hypot(a, d) / w)));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let [red, green, blue] = [0, 0, 0];
      for (let s = 0; s < steps * steps; s++) {
        const u = (x + ((s % steps) + 0.5) / steps) / w;
        const v = (y + (Math.floor(s / steps) + 0.5) / steps) / h;
        const z = g * u + i * v + 1;
        const px = Math.min(sw - 1.001, Math.max(0, (a * u + b * v + c) / z - 0.5));
        const py = Math.min(sh - 1.001, Math.max(0, (d * u + e * v + f) / z - 0.5));
        const [x0, y0] = [px | 0, py | 0];
        const [fx, fy] = [px - x0, py - y0];
        const at = (y0 * sw + x0) * 4;
        const down = at + sw * 4;
        const [w0, w1, w2, w3] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
        red += input[at] * w0 + input[at + 4] * w1 + input[down] * w2 + input[down + 4] * w3;
        green += input[at + 1] * w0 + input[at + 5] * w1 + input[down + 1] * w2 + input[down + 5] * w3;
        blue += input[at + 2] * w0 + input[at + 6] * w1 + input[down + 2] * w2 + input[down + 6] * w3;
      }
      const to = (y * w + x) * 4;
      image.data[to] = red / (steps * steps);
      image.data[to + 1] = green / (steps * steps);
      image.data[to + 2] = blue / (steps * steps);
      image.data[to + 3] = 255;
    }
  }
  applyFilter(image, page.filter);
  if (page.turns === 0) {
    ctx.putImageData(image, 0, 0);
    return canvas;
  }
  const flat = document.createElement('canvas');
  flat.width = w;
  flat.height = h;
  flat.getContext('2d')?.putImageData(image, 0, 0);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((page.turns * Math.PI) / 2);
  ctx.drawImage(flat, -w / 2, -h / 2);
  return canvas;
}
