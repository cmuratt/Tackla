import { toReadable } from '../../../config/heic';
import { announceResult } from '../../../config/result';
import JSZip from 'jszip';
import type { ConverterSettings, ImageItem, TargetFormat } from './types';
import { t } from '../../../i18n';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Loads an image file and extracts its natural width, height and temporary preview URL.
 */
export function loadImageInfo(
  file: File
): Promise<{ width: number; height: number; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const previewUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      resolve({
        width: img.naturalWidth || 800,
        height: img.naturalHeight || 600,
        previewUrl,
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error(t('"{0}" görseli okunamadı.', file.name)));
    };

    img.src = previewUrl;
  });
}

/**
 * Calculates new width and height while maintaining aspect ratio, capped at maxDim.
 */
export function calculateDimensions(
  origW: number,
  origH: number,
  maxDim: number
): { width: number; height: number } {
  if (maxDim === 0 || (origW <= maxDim && origH <= maxDim)) {
    return { width: origW, height: origH };
  }

  if (origW > origH) {
    const width = maxDim;
    const height = Math.round((origH * maxDim) / origW);
    return { width, height };
  } else {
    const height = maxDim;
    const width = Math.round((origW * maxDim) / origH);
    return { width, height };
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Hedef boyutun altında kalan en iyi sonucu arar: önce kalite düşürülür,
 * yetmezse görsel küçültülür. PNG kayıpsız olduğundan yalnızca küçültülür.
 */
async function fitToSize(source: HTMLCanvasElement, type: string, maxBytes: number, maxQuality: number) {
  let canvas = source;
  for (;;) {
    if (type === 'image/png') {
      const blob = await toBlob(canvas, type);
      if (blob && blob.size <= maxBytes) return { blob, canvas };
    } else {
      let low = Math.min(0.4, maxQuality);
      let high = maxQuality;
      let best = await toBlob(canvas, type, low);
      if (best && best.size <= maxBytes) {
        for (let step = 0; step < 6; step++) {
          const quality = step === 0 ? high : (low + high) / 2;
          const blob = await toBlob(canvas, type, quality);
          if (blob && blob.size <= maxBytes) {
            best = blob;
            low = quality;
            if (step === 0) break;
          } else {
            high = quality;
          }
        }
        return { blob: best, canvas };
      }
    }
    if (canvas.width <= 32 || canvas.height <= 32) return null;
    const smaller = document.createElement('canvas');
    smaller.width = Math.max(1, Math.round(canvas.width * 0.8));
    smaller.height = Math.max(1, Math.round(canvas.height * 0.8));
    const ctx = smaller.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    // Her adımda asıl görselden küçültülür, bulanıklık birikmez
    ctx.drawImage(source, 0, 0, smaller.width, smaller.height);
    canvas = smaller;
  }
}

/** iPhone fotoğrafını açar; listede asıl adı ve boyutu görünsün diye dosyanın kendisi değiştirilmez */
export async function loadHeicInfo(file: File) {
  try {
    return await loadImageInfo(await toReadable(file));
  } catch (err) {
    throw new Error(t('Dosya bozuk olabilir.'), { cause: err });
  }
}

/** Biçim veya ayar değiştiyse eldeki sonuç eskidir ve indirilmez; yoksa .jpg adlı dosyanın içinden WebP çıkar */
export const recipeOf = (item: ImageItem, settings: ConverterSettings) =>
  [item.customFormat || settings.targetFormat, settings.quality, settings.maxDimension, settings.targetKB].join('|');

/** İndirilecek dosya: hazır sonuç güncelse o, değilse yeniden çevrilir */
export async function currentBlob(item: ImageItem, settings: ConverterSettings): Promise<Blob> {
  if (item.convertedBlob && item.convertedRecipe === recipeOf(item, settings)) return item.convertedBlob;
  const result = await convertSingleImage(item, settings);
  URL.revokeObjectURL(result.url);
  return result.blob;
}

/**
 * Converts and compresses an image item based on given settings.
 */
export async function convertSingleImage(
  item: ImageItem,
  settings: ConverterSettings
): Promise<{
  blob: Blob;
  width: number;
  height: number;
  url: string;
}> {
  const format: TargetFormat = item.customFormat || settings.targetFormat;
  const mimeType =
    format === 'webp'
      ? 'image/webp'
      : format === 'jpeg'
      ? 'image/jpeg'
      : 'image/png';

  const { width: targetWidth, height: targetHeight } = calculateDimensions(
    item.width,
    item.height,
    settings.maxDimension
  );

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));

        // Better image scaling quality
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // White background for JPEG to prevent transparent alpha rendering black
        if (format === 'jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        // Quality parameter (0.10 to 1.0)
        const qualityFactor =
          format === 'png' ? undefined : Math.max(0.05, Math.min(1, settings.quality / 100));

        if (settings.targetKB > 0) {
          fitToSize(canvas, mimeType, settings.targetKB * 1024, qualityFactor ?? 1).then((result) => {
            if (!result) {
              reject(new Error(t('"{0}" dönüştürme işlemi başarısız oldu.', item.name)));
              return;
            }
            resolve({
              blob: result.blob,
              width: result.canvas.width,
              height: result.canvas.height,
              url: URL.createObjectURL(result.blob),
            });
          }, reject);
          return;
        }

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error(t('"{0}" dönüştürme işlemi başarısız oldu.', item.name)));
              return;
            }
            // Yeniden kaydetmek zaten küçük bir dosyayı büyütebilir; o zaman asıl dosya verilir
            const isSame = item.file.type === mimeType && targetWidth === item.width && item.file.size <= blob.size;
            const output = isSame ? item.file : blob;
            const url = URL.createObjectURL(output);
            resolve({
              blob: output,
              width: targetWidth,
              height: targetHeight,
              url,
            });
          },
          mimeType,
          qualityFactor
        );
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => reject(new Error(t('"{0}" görseli işlenemedi.', item.name)));
    img.src = item.previewUrl;
  });
}

/**
 * Batch exports all converted images into a single ZIP archive.
 */
export async function exportAllToZip(
  items: ImageItem[],
  settings: ConverterSettings,
  onProgress?: (current: number, total: number, status: string) => void
): Promise<Blob> {
  if (items.length === 0) {
    throw new Error(t('İndirilecek görsel bulunamadı.'));
  }

  const zip = new JSZip();
  const total = items.length;

  for (let i = 0; i < total; i++) {
    const item = items[i];
    const format = item.customFormat || settings.targetFormat;
    const ext = format === 'jpeg' ? 'jpg' : format;
    const baseName = item.name.substring(0, item.name.lastIndexOf('.')) || item.name;
    // foto.png ile foto.jpg aynı ada dönüşür; biri ötekinin üstüne yazılmasın
    let fileName = `${baseName}_converted.${ext}`;
    for (let copy = 2; zip.file(fileName); copy++) fileName = `${baseName}_converted_${copy}.${ext}`;

    onProgress?.(i + 1, total, t('İşleniyor ({0}/{1}): {2}', i + 1, total, fileName));

    zip.file(fileName, await currentBlob(item, settings));
  }

  onProgress?.(total, total, t('ZIP arşivi sıkıştırılıyor...'));
  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

/**
 * Generates sample demo image cards for immediate testing.
 */
export async function createSampleImages(): Promise<ImageItem[]> {
  const samples = [
    {
      title: t('Yüksek Çözünürlüklü Doğa Fotoğrafı'),
      sub: t('Detaylı Manzara ve Renk Geçişleri'),
      w: 1920,
      h: 1080,
      name: t('ornek_manzara_1920x1080.png'),
      c1: '#0ea5e9',
      c2: '#8b5cf6',
    },
    {
      title: t('Modern Mimari & Çizim'),
      sub: t('Dikey Format ve Keskin Hatlar'),
      w: 1200,
      h: 1600,
      name: t('ornek_mimari_1200x1600.png'),
      c1: '#10b981',
      c2: '#047857',
    },
    {
      title: t('Ürün & E-Ticaret Banner'),
      sub: t('Kare Format & Web Sıkıştırma Testi'),
      w: 1000,
      h: 1000,
      name: t('ornek_urun_1000x1000.png'),
      c1: '#f59e0b',
      c2: '#dc2626',
    },
  ];

  const results: ImageItem[] = [];

  for (const s of samples) {
    const canvas = document.createElement('canvas');
    canvas.width = s.w;
    canvas.height = s.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // Gradient background
    const grad = ctx.createLinearGradient(0, 0, s.w, s.h);
    grad.addColorStop(0, s.c1);
    grad.addColorStop(1, s.c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s.w, s.h);

    // Decorative texture & circles
    for (let i = 0; i < 25; i++) {
      ctx.beginPath();
      ctx.arc(
        (i * 137) % s.w,
        (i * 243) % s.h,
        (i * 19) % 150 + 40,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = `rgba(255, 255, 255, ${0.03 + (i % 5) * 0.02})`;
      ctx.fill();
    }

    // Center card
    const cardW = s.w * 0.75;
    const cardH = s.h * 0.35;
    const cardX = (s.w - cardW) / 2;
    const cardY = (s.h - cardH) / 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.roundRect(cardX, cardY, cardW, cardH, 28);
    ctx.fill();

    // Texts
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(s.title, s.w / 2, s.h / 2 - 30);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '24px sans-serif';
    ctx.fillText(s.sub, s.w / 2, s.h / 2 + 25);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '18px monospace';
    ctx.fillText(t('Orijinal: {0} × {1} px (Kayıpsız PNG)', s.w, s.h), s.w / 2, s.h / 2 + 70);

    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, 'image/png')
    );
    if (!blob) continue;

    const file = new File([blob], s.name, { type: 'image/png' });
    const previewUrl = URL.createObjectURL(blob);

    results.push({
      id: `sample-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      file,
      name: s.name,
      originalSize: blob.size,
      width: s.w,
      height: s.h,
      previewUrl,
    });
  }

  return results;
}

/**
 * Triggers a browser download for a given Blob.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  announceResult(blob, filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
