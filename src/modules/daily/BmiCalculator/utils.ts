import type { MessageKey } from '../../../i18n';

export interface BmiClass {
  label: MessageKey;
  /** Bu sınıfın üst sınırı (dahil değil) */
  below: number;
  tone: string;
}

/** Dünya Sağlık Örgütü yetişkin sınıflaması */
export const CLASSES: BmiClass[] = [
  { label: 'Zayıf (18,5 altı)', below: 18.5, tone: 'bg-warn' },
  { label: 'Normal (18,5 – 24,9)', below: 25, tone: 'bg-good' },
  { label: 'Fazla kilolu (25 – 29,9)', below: 30, tone: 'bg-warn' },
  { label: 'Obez (30 ve üzeri)', below: Infinity, tone: 'bg-bad' },
];

export const SCALE_MIN = 15;
export const SCALE_MAX = 40;

export const bmiOf = (heightCm: number, weightKg: number) => weightKg / (heightCm / 100) ** 2;

/** Sınıf, ekranda görünen yuvarlanmış değere göre bulunur ki ikisi çelişmesin */
export const classOf = (bmi: number) => CLASSES.find((item) => Math.round(bmi * 10) / 10 < item.below) ?? CLASSES[3];

export const healthyRange = (heightCm: number): [number, number] => {
  const square = (heightCm / 100) ** 2;
  return [18.5 * square, 24.9 * square];
};

/** Boş, sayı olmayan veya sınır dışı girişte null */
export function parseWithin(text: string, min: number, max: number): number | null {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() && value >= min && value <= max ? value : null;
}
