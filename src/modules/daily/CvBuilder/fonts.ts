import sansBold from '../../../assets/fonts/Arimo-Bold.ttf?url';
import sans from '../../../assets/fonts/Arimo-Regular.ttf?url';
import humanBold from '../../../assets/fonts/Carlito-Bold.ttf?url';
import human from '../../../assets/fonts/Carlito-Regular.ttf?url';
import serifBold from '../../../assets/fonts/Tinos-Bold.ttf?url';
import serif from '../../../assets/fonts/Tinos-Regular.ttf?url';
import type { Template, Weight } from './types';

const FONTS: Record<Template, { family: string; files: Record<Weight, string> }> = {
  modern: { family: 'Tackla CV Modern', files: { 400: human, 700: humanBold } },
  classic: { family: 'Tackla CV Classic', files: { 400: serif, 700: serifBold } },
  plain: { family: 'Tackla CV Plain', files: { 400: sans, 700: sansBold } },
};

export const fontFamily = (template: Template) => `'${FONTS[template].family}', sans-serif`;
export const fontFile = (template: Template, weight: Weight) => FONTS[template].files[weight];

const loaded = new Map<Template, Promise<void>>();

/** Satır sonları PDF ile aynı yere düşsün diye ölçü de önizleme de gömülecek yazı tipiyle yapılır */
export function loadFonts(template: Template): Promise<void> {
  const known = loaded.get(template);
  if (known) return known;
  const loading = Promise.all(
    ([400, 700] as Weight[]).map(async (weight) => {
      const face = new FontFace(FONTS[template].family, `url(${fontFile(template, weight)})`, { weight: String(weight) });
      document.fonts.add(await face.load());
    })
  ).then(() => undefined);
  loading.catch(() => loaded.delete(template));
  loaded.set(template, loading);
  return loading;
}

let context: CanvasRenderingContext2D | null = null;

export function measure(text: string, size: number, weight: Weight, template: Template): number {
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) return text.length * size * 0.5;
  context.font = `${weight} 100px ${fontFamily(template)}`;
  context.fontKerning = 'none'; // PDF'te harf arası ayarı yok
  return (context.measureText(text).width * size) / 100;
}
