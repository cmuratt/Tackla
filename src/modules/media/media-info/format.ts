import { locale, t } from '../../../i18n';

export type InfoRow = [label: string, value: string];

export interface InfoGroup {
  title: string;
  rows: InfoRow[];
}

export const number = (value: number, digits = 0) => value.toLocaleString(locale(), { maximumFractionDigits: digits });

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${number(bytes)} B`;
  if (bytes < 1024 ** 2) return `${number(bytes / 1024, 1)} KB`;
  if (bytes < 1024 ** 3) return `${number(bytes / 1024 ** 2, 1)} MB`;
  return `${number(bytes / 1024 ** 3, 2)} GB`;
}

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  return (parts[0] ? parts : parts.slice(1)).map((part) => String(part).padStart(2, '0')).join(':');
}

export const formatBitrate = (bits: number) =>
  bits >= 1_000_000 ? `${number(bits / 1_000_000, 1)} Mbps` : `${number(bits / 1000)} kbps`;

export function formatDate(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' });
}

export function ratioName(width: number, height: number): string {
  const known: [number, string][] = [
    [16 / 9, '16:9'], [9 / 16, '9:16'], [4 / 3, '4:3'], [3 / 4, '3:4'],
    [3 / 2, '3:2'], [2 / 3, '2:3'], [1, '1:1'], [21 / 9, '21:9'],
  ];
  const match = known.find(([ratio]) => Math.abs(ratio - width / height) < 0.01);
  return match ? ` (${match[1]})` : '';
}

export const yesNo = (value: boolean) => (value ? t('Evet') : t('Hayır'));

/** Boş değerli satırları atar; hiç satır kalmazsa grup da gösterilmez */
export function group(title: string, rows: [label: string, value: string | number | null | undefined][]): InfoGroup[] {
  const filled = rows
    .map(([label, value]): InfoRow => [label, typeof value === 'number' ? number(value) : (value ?? '').trim()])
    .filter(([, value]) => value !== '');
  return filled.length > 0 ? [{ title, rows: filled }] : [];
}
