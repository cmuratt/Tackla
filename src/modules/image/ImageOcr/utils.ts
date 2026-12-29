import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import { t } from '../../../i18n';

export type OcrLanguage = 'tur' | 'eng' | 'tur+eng';

export type OcrStage = { kind: 'loading' } | { kind: 'reading'; percent: number };

const MAX_EDGE = 3200;
const MIN_EDGE = 1400;

/** Motor harfleri ~30 piksel yükseklikte en iyi okur: küçük görsel büyütülür, dev fotoğraf küçültülür. */
async function prepare(file: File): Promise<HTMLCanvasElement> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (err) {
    throw new Error(t('"{0}" görseli yüklenemedi.', file.name), { cause: err });
  }
  const edge = Math.max(image.width, image.height);
  const scale = edge > MAX_EDGE ? MAX_EDGE / edge : edge < MIN_EDGE ? Math.min(3, MIN_EDGE / edge) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t('Canvas 2D render context oluşturulamadı.'));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

export async function readText(
  file: File,
  language: OcrLanguage,
  onStage: (stage: OcrStage) => void
): Promise<string> {
  onStage({ kind: 'loading' });
  const canvas = await prepare(file);
  const { createWorker, OEM } = await import('tesseract.js');
  const absolute = (path: string) => new URL(path, window.location.origin).href;
  // Bütün dosyalar siteden gelir; verilmezse kütüphane bunları CDN'den çeker
  let fail: (reason: Error) => void = () => undefined;
  const failure = new Promise<never>((_, reject) => {
    fail = reject;
  });
  const starting = createWorker(language.split('+'), OEM.LSTM_ONLY, {
    workerPath: absolute(workerUrl),
    corePath: absolute(coreUrl),
    langPath: absolute(`${import.meta.env.BASE_URL}ocr`),
    workerBlobURL: false,
    // Dosya inemezse createWorker hiç sonuçlanmaz; hata yalnızca buraya düşer
    errorHandler: () => fail(new Error(t('Yazı okuma başlatılamadı. İnternet bağlantınızı kontrol edin.'))),
    logger: ({ status, progress }) => {
      if (status === 'recognizing text') onStage({ kind: 'reading', percent: Math.round(progress * 100) });
    },
  });
  const worker = await Promise.race([starting, failure]);
  try {
    const { data } = await Promise.race([worker.recognize(canvas), failure]);
    return data.text.replace(/\n{3,}/g, '\n\n').trim();
  } finally {
    await worker.terminate();
  }
}

export function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function createSample(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 620;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(t('Örnek görsel oluşturulamadı.'));
  ctx.fillStyle = '#fbfaf6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#222222';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(t('Kütüphane duyurusu'), 80, 130);
  ctx.font = '38px Georgia, serif';
  [
    t('Çalışma salonu hafta içi 08.30 ile 22.00'),
    t('arasında açıktır. Ödünç alınan kitaplar'),
    t('en geç on beş gün içinde geri getirilmelidir.'),
    t('İyi okumalar dileriz.'),
  ].forEach((line, index) => ctx.fillText(line, 80, 230 + index * 80));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error(t('Örnek görsel oluşturulamadı.'));
  return new File([blob], t('ornek_yazi.png'), { type: 'image/png' });
}
