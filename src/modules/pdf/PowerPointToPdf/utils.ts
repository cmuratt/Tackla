import arimoBold from '../../../assets/fonts/Arimo-Bold.ttf?url';
import arimoBoldItalic from '../../../assets/fonts/Arimo-BoldItalic.ttf?url';
import arimoItalic from '../../../assets/fonts/Arimo-Italic.ttf?url';
import arimoRegular from '../../../assets/fonts/Arimo-Regular.ttf?url';
import carlitoBold from '../../../assets/fonts/Carlito-Bold.ttf?url';
import carlitoBoldItalic from '../../../assets/fonts/Carlito-BoldItalic.ttf?url';
import carlitoItalic from '../../../assets/fonts/Carlito-Italic.ttf?url';
import carlitoRegular from '../../../assets/fonts/Carlito-Regular.ttf?url';
import tinosBold from '../../../assets/fonts/Tinos-Bold.ttf?url';
import tinosBoldItalic from '../../../assets/fonts/Tinos-BoldItalic.ttf?url';
import tinosItalic from '../../../assets/fonts/Tinos-Italic.ttf?url';
import tinosRegular from '../../../assets/fonts/Tinos-Regular.ttf?url';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { t } from '../../../i18n';

const FONTS: [string, string[]][] = [
  ['Carlito', [carlitoRegular, carlitoBold, carlitoItalic, carlitoBoldItalic]],
  ['Arimo', [arimoRegular, arimoBold, arimoItalic, arimoBoldItalic]],
  ['Tinos', [tinosRegular, tinosBold, tinosItalic, tinosBoldItalic]],
];

/** Slaytın uzun kenarı bu kadar piksel çizilir; projeksiyon ve A4 baskı için yeterli */
const EDGE = 2560;
const POINT = 72 / 96;

async function loadFonts() {
  return Promise.all(
    FONTS.flatMap(([name, urls]) =>
      urls.map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(String(response.status));
        return { name, data: new Uint8Array(await response.arrayBuffer()) };
      })
    )
  );
}

const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const P = 'http://schemas.openxmlformats.org/presentationml/2006/main';

/** Adıyla yazılmış renk (`black`, `dkBlue`) → RRGGBB; CSS renk adlarıyla aynıdır, yalnızca kısaltmaları farklıdır */
function presetToHex(name: string): string {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return '000000';
  ctx.fillStyle = '#000000';
  ctx.fillStyle = name.replace(/^dk/, 'dark').replace(/^lt/, 'light').replace(/^med(?!ium)/, 'medium');
  return ctx.fillStyle.slice(1);
}

/** pptx-glimpse adıyla yazılmış renkleri tanımaz, yazı kutunun rengine döner (beyaz üstüne beyaz). */
function replacePresetColors(doc: Document): boolean {
  const presets = Array.from(doc.getElementsByTagNameNS(A, 'prstClr'));
  for (const preset of presets) {
    const color = doc.createElementNS(A, 'a:srgbClr');
    color.setAttribute('val', presetToHex(preset.getAttribute('val') ?? 'black'));
    color.append(...Array.from(preset.children));
    preset.replaceWith(color);
  }
  return presets.length > 0;
}

/** pptx-glimpse şeklin stilinden gelen yazı rengini (koyu kutuda beyaz) atlıyor; renk yazılara açıkça eklenir. */
async function writeShapeTextColors(data: Uint8Array): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(data);
  for (const part of zip.file(/^ppt\/slides\/slide\d+\.xml$/)) {
    const doc = new DOMParser().parseFromString(await part.async('string'), 'application/xml');
    let isChanged = replacePresetColors(doc);
    for (const shape of Array.from(doc.getElementsByTagNameNS(P, 'sp'))) {
      const color = shape.getElementsByTagNameNS(A, 'fontRef')[0]?.firstElementChild;
      if (!color) continue;
      for (const run of Array.from(shape.querySelectorAll('r, fld')).filter((node) => node.namespaceURI === A)) {
        let props = Array.from(run.children).find((child) => child.localName === 'rPr');
        if (!props) {
          props = doc.createElementNS(A, 'a:rPr');
          run.prepend(props);
        }
        const names = Array.from(props.children, (child) => child.localName);
        if (names.some((name) => /Fill$/.test(name))) continue;
        const fill = doc.createElementNS(A, 'a:solidFill');
        fill.append(color.cloneNode(true));
        // Şemada dolgu, çizgi tanımından hemen sonra gelir
        const line = Array.from(props.children).find((child) => child.localName === 'ln');
        if (line) line.after(fill);
        else props.prepend(fill);
        isChanged = true;
      }
    }
    if (isChanged) zip.file(part.name, new XMLSerializer().serializeToString(doc));
  }
  return zip.generateAsync({ type: 'uint8array' });
}

async function drawSlide(svg: string): Promise<{ jpg: ArrayBuffer; width: number; height: number }> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = EDGE / Math.max(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) throw new Error(t('Görsel dışa aktarılamadı.'));
    return { jpg: await blob.arrayBuffer(), width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function convertPptx(file: File, onProgress: (percent: number) => void): Promise<{ blob: Blob; pages: number }> {
  const data = new Uint8Array(await file.arrayBuffer());
  if (data[0] === 0xd0 && data[1] === 0xcf) {
    throw new Error(t('Eski .ppt veya parolalı dosyalar açılamıyor. PowerPoint’te parolasız .pptx olarak kaydedip tekrar deneyin.'));
  }
  const fonts = await loadFonts().catch((err: unknown) => {
    throw new Error(t('Yazı tipleri yüklenemedi. İnternet bağlantınızı kontrol edin.'), { cause: err });
  });
  const { convertPptxToSvg } = await import('pptx-glimpse');
  const slides = await writeShapeTextColors(data)
    .then((fixed) => convertPptxToSvg(fixed, { fonts, textOutput: 'path' }))
    .then(
    (report) => report.slides,
    (err: unknown) => {
      throw new Error(t('Bu dosya bir sunum (.pptx) olarak okunamadı.'), { cause: err });
    }
  );
  if (slides.length === 0) throw new Error(t('Bu sunumda slayt yok.'));

  const doc = await PDFDocument.create();
  doc.setTitle(file.name.replace(/\.[^.]+$/, ''));
  for (const [index, slide] of slides.entries()) {
    const { jpg, width, height } = await drawSlide(slide.svg);
    const size = { width: width * POINT, height: height * POINT };
    doc.addPage([size.width, size.height]).drawImage(await doc.embedJpg(jpg), { x: 0, y: 0, ...size });
    onProgress(Math.round(((index + 1) / slides.length) * 100));
  }
  const bytes = await doc.save();
  return { blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), pages: slides.length };
}
