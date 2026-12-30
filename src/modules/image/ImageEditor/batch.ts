import type { PercentCrop, PixelCrop } from 'react-image-crop';
import type { EditorSettings } from './types';
import { getNumericAspectRatio } from './utils';

interface Size {
  width: number;
  height: number;
}

interface Edit {
  /** Önizlenen fotoğrafın boyutu, kırpması ve ayarları */
  reference: Size;
  crop: PixelCrop | undefined;
  settings: EditorSettings;
}

export interface Plan {
  percentCrop: PercentCrop | undefined;
  crop: PixelCrop | undefined;
  settings: EditorSettings;
}

const centered = (center: number, length: number, total: number) =>
  Math.min(total - length, Math.max(0, center - length / 2));

const largest = ({ width, height }: Size, aspect: number): Size =>
  width / height > aspect ? { width: height * aspect, height } : { width, height: width / aspect };

/** Oranlı kırpma her fotoğrafta aynı oranı, serbest kırpma aynı yüzdeyi alır */
function cropFor(photo: Size, { reference, crop, settings }: Edit): PixelCrop | undefined {
  if (!crop) return undefined;
  const aspect = getNumericAspectRatio(settings.aspectRatio);
  const [scaleX, scaleY] = [photo.width / reference.width, photo.height / reference.height];
  let size = { width: crop.width * scaleX, height: crop.height * scaleY };
  if (aspect) {
    const share = Math.min(1, crop.width / largest(reference, aspect).width);
    const full = largest(photo, aspect);
    size = { width: full.width * share, height: full.height * share };
  }
  return {
    unit: 'px',
    ...size,
    x: centered((crop.x + crop.width / 2) * scaleX, size.width, photo.width),
    y: centered((crop.y + crop.height / 2) * scaleY, size.height, photo.height),
  };
}

/** Önizlenen fotoğrafta yapılan düzenlemenin başka bir fotoğraftaki karşılığı */
export function planFor(photo: Size, edit: Edit): Plan {
  const { reference, settings } = edit;
  const { targetWidth, targetHeight, scalePercent } = settings;
  const source = edit.crop ?? reference;
  let crop = cropFor(photo, edit);
  const own = crop ?? photo;
  let target = { width: own.width, height: own.height };

  const isResized =
    Math.abs(targetWidth - source.width) > 1 || Math.abs(targetHeight - source.height) > 1;
  if (scalePercent !== null) {
    target = { width: (own.width * scalePercent) / 100, height: (own.height * scalePercent) / 100 };
  } else if (isResized && (settings.aspectRatio !== 'free' || !settings.aspectLocked)) {
    // Kesin ölçü: oranı uymayan fotoğraf esnetilmez, taşan kenarı kesilir
    target = { width: targetWidth, height: targetHeight };
    const box = crop ?? { x: 0, y: 0, ...photo };
    const fit = largest(box, targetWidth / targetHeight);
    if (box.width - fit.width > 1 || box.height - fit.height > 1) {
      crop = {
        unit: 'px',
        ...fit,
        x: box.x + (box.width - fit.width) / 2,
        y: box.y + (box.height - fit.height) / 2,
      };
    }
  } else if (isResized) {
    // Oran kilitliyken uzun kenar eşitlenir; dikey ve yatay fotoğraflar kendi oranını korur
    const scale = Math.max(targetWidth, targetHeight) / Math.max(own.width, own.height);
    target = { width: own.width * scale, height: own.height * scale };
  }

  return {
    crop,
    percentCrop: crop && {
      unit: '%',
      x: (crop.x / photo.width) * 100,
      y: (crop.y / photo.height) * 100,
      width: (crop.width / photo.width) * 100,
      height: (crop.height / photo.height) * 100,
    },
    settings: {
      ...settings,
      targetWidth: Math.max(1, Math.round(target.width)),
      targetHeight: Math.max(1, Math.round(target.height)),
    },
  };
}
