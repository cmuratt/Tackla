export type DateUnit = 'day' | 'week' | 'month' | 'year';

const DAY = 86_400_000;

/** Yaz saati kaymasın diye bütün hesaplar UTC gün başıyla yapılır */
export function parseDate(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const date = new Date(`${text}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || Number(match[1]) < 1000 ? null : date;
}

export function todayText(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 31 Ocak + 1 ay = 28/29 Şubat: hedef ayda olmayan gün ayın sonuna çekilir */
function addMonths(date: Date, months: number): Date {
  const result = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return result;
}

export function addToDate(date: Date, amount: number, unit: DateUnit): Date {
  if (unit === 'month') return addMonths(date, amount);
  if (unit === 'year') return addMonths(date, amount * 12);
  return new Date(date.getTime() + amount * (unit === 'week' ? 7 : 1) * DAY);
}

export interface Difference {
  /** Bitiş başlangıçtan önceyse eksi */
  days: number;
  years: number;
  months: number;
  restDays: number;
  weekdays: number;
}

export function difference(start: Date, end: Date): Difference {
  const days = Math.round((end.getTime() - start.getTime()) / DAY);
  const [from, to] = days >= 0 ? [start, end] : [end, start];
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  if (addMonths(from, months) > to) months--;
  const restDays = Math.round((to.getTime() - addMonths(from, months).getTime()) / DAY);

  const total = Math.abs(days);
  let weekdays = Math.floor(total / 7) * 5;
  for (let i = 0; i < total % 7; i++) {
    const day = (from.getUTCDay() + i) % 7;
    if (day !== 0 && day !== 6) weekdays++;
  }
  return { days, years: Math.floor(months / 12), months: months % 12, restDays, weekdays };
}
