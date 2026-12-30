import jsQR from 'jsqr';
import QRCode from 'qrcode';
import type { QrOptions, WifiData, EmailData, PhoneData } from './types';

/**
 * Fotoğraftaki QR kodu arar. Telefon fotoğrafı çok büyük olduğunda gürültü kodu bozar,
 * çok küçültülünce de uzaktaki kod okunmaz; bu yüzden birkaç boyutta denenir.
 */
export function scanImage(image: ImageBitmap): { preview: string; text: string | null } {
  const longest = Math.max(image.width, image.height);
  const draw = (size: number) => {
    const scale = Math.min(1, size / longest);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { canvas, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height) };
  };
  const first = draw(1000);
  const preview = first.canvas.toDataURL('image/jpeg', 0.85);
  for (const size of [1000, 1800, 600, 3000]) {
    if (size > 1000 && longest <= 1000) continue;
    const { pixels } = size === 1000 ? first : draw(size);
    const code = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' });
    if (code?.data) return { preview, text: code.data };
  }
  return { preview, text: null };
}

export async function generateQrDataUrl(text: string, options: QrOptions): Promise<string> {
  if (!text.trim()) return '';
  return QRCode.toDataURL(text, {
    width: options.size,
    margin: 2,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: {
      dark: options.fgColor,
      light: options.bgColor,
    },
  });
}

export async function generateQrSvg(text: string, options: QrOptions): Promise<string> {
  if (!text.trim()) return '';
  return QRCode.toString(text, {
    type: 'svg',
    width: options.size,
    margin: 2,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: {
      dark: options.fgColor,
      light: options.bgColor,
    },
  });
}

/** Biçimin ayraç saydığı karakterler kaçışsız yazılırsa telefon ağa bağlanamaz */
const escapeWifi = (text: string) => text.replace(/[\\;,:"]/g, '\\$&');

export function buildWifiString(wifi: WifiData): string {
  const enc = wifi.encryption;
  const pass = enc === 'nopass' ? '' : wifi.password;
  const h = wifi.hidden ? 'true' : 'false';
  return `WIFI:T:${enc};S:${escapeWifi(wifi.ssid)};P:${escapeWifi(pass)};H:${h};;`;
}

export function buildEmailString(data: EmailData): string {
  const parts: string[] = [];
  if (data.subject) parts.push(`subject=${encodeURIComponent(data.subject)}`);
  if (data.body) parts.push(`body=${encodeURIComponent(data.body)}`);
  const query = parts.length > 0 ? `?${parts.join('&')}` : '';
  return `mailto:${data.email}${query}`;
}

export function buildPhoneString(data: PhoneData): string {
  return `tel:${data.phone.replace(/\s+/g, '')}`;
}

export function isUrl(text: string): boolean {
  if (!text) return false;
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return /^https?:\/\//i.test(text) || /^www\./i.test(text);
  }
}

export function parseWifi(text: string): { ssid: string; password?: string; type?: string } | null {
  if (!text.startsWith('WIFI:')) return null;
  const fields = new Map<string, string>();
  for (const [, key, value] of text.slice(5).matchAll(/([A-Z]+):((?:\\.|[^\\;])*);/g)) {
    fields.set(key, value.replace(/\\(.)/g, '$1'));
  }
  const ssid = fields.get('S');
  if (ssid === undefined) return null;
  return { ssid, password: fields.get('P'), type: fields.get('T') };
}
