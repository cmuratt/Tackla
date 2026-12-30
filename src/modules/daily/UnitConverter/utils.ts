import { isEnglish, locale, type MessageKey } from '../../../i18n';

export interface Unit {
  id: string;
  label: MessageKey;
  /** Temel birime çarpan; sıcaklıkta kullanılmaz */
  factor: number;
}

export interface UnitGroup {
  id: string;
  label: MessageKey;
  units: Unit[];
  /** İlk açılışta seçili çift */
  initial: [string, string];
}

export const GROUPS: UnitGroup[] = [
  {
    id: 'length',
    label: 'Uzunluk',
    initial: ['cm', 'in'],
    units: [
      { id: 'mm', label: 'Milimetre (mm)', factor: 0.001 },
      { id: 'cm', label: 'Santimetre (cm)', factor: 0.01 },
      { id: 'm', label: 'Metre (m)', factor: 1 },
      { id: 'km', label: 'Kilometre (km)', factor: 1000 },
      { id: 'in', label: 'İnç (in)', factor: 0.0254 },
      { id: 'ft', label: 'Fit (ft)', factor: 0.3048 },
      { id: 'yd', label: 'Yarda (yd)', factor: 0.9144 },
      { id: 'mi', label: 'Mil (mi)', factor: 1609.344 },
      { id: 'nmi', label: 'Deniz mili (nmi)', factor: 1852 },
    ],
  },
  {
    id: 'mass',
    label: 'Ağırlık',
    initial: ['kg', 'lb'],
    units: [
      { id: 'mg', label: 'Miligram (mg)', factor: 0.000001 },
      { id: 'g', label: 'Gram (g)', factor: 0.001 },
      { id: 'kg', label: 'Kilogram (kg)', factor: 1 },
      { id: 't', label: 'Ton (t)', factor: 1000 },
      { id: 'oz', label: 'Ons (oz)', factor: 0.028349523125 },
      { id: 'lb', label: 'Libre (lb)', factor: 0.45359237 },
    ],
  },
  {
    id: 'temperature',
    label: 'Sıcaklık (derece)',
    initial: ['c', 'f'],
    units: [
      { id: 'c', label: 'Santigrat (°C)', factor: 1 },
      { id: 'f', label: 'Fahrenhayt (°F)', factor: 1 },
      { id: 'k', label: 'Kelvin (K)', factor: 1 },
    ],
  },
  {
    id: 'volume',
    label: 'Hacim',
    initial: ['cup', 'ml'],
    units: [
      { id: 'ml', label: 'Mililitre (ml)', factor: 0.001 },
      { id: 'l', label: 'Litre (l)', factor: 1 },
      { id: 'm3', label: 'Metreküp (m³)', factor: 1000 },
      { id: 'tsp', label: 'Çay kaşığı (5 ml)', factor: 0.005 },
      { id: 'tbsp', label: 'Yemek kaşığı (15 ml)', factor: 0.015 },
      { id: 'cup', label: 'Su bardağı (200 ml)', factor: 0.2 },
      { id: 'uscup', label: 'ABD bardağı (cup)', factor: 0.2365882365 },
      { id: 'floz', label: 'ABD sıvı onsu (fl oz)', factor: 0.0295735295625 },
      { id: 'gal', label: 'ABD galonu (gal)', factor: 3.785411784 },
    ],
  },
  {
    id: 'area',
    label: 'Alan',
    initial: ['donum', 'm2'],
    units: [
      { id: 'cm2', label: 'Santimetrekare (cm²)', factor: 0.0001 },
      { id: 'm2', label: 'Metrekare (m²)', factor: 1 },
      { id: 'donum', label: 'Dönüm (1000 m²)', factor: 1000 },
      { id: 'ha', label: 'Hektar (ha)', factor: 10000 },
      { id: 'km2', label: 'Kilometrekare (km²)', factor: 1000000 },
      { id: 'ft2', label: 'Fitkare (ft²)', factor: 0.09290304 },
      { id: 'acre', label: 'Akre (ac)', factor: 4046.8564224 },
    ],
  },
  {
    id: 'speed',
    label: 'Hız',
    initial: ['kmh', 'mph'],
    units: [
      { id: 'kmh', label: 'Kilometre/saat (km/h)', factor: 1 / 3.6 },
      { id: 'ms', label: 'Metre/saniye (m/s)', factor: 1 },
      { id: 'mph', label: 'Mil/saat (mph)', factor: 0.44704 },
      { id: 'kn', label: 'Knot (kn)', factor: 1852 / 3600 },
    ],
  },
  {
    id: 'data',
    label: 'Dijital veri',
    initial: ['gb', 'mb'],
    units: [
      { id: 'kb', label: 'Kilobayt (KB)', factor: 1e3 },
      { id: 'mb', label: 'Megabayt (MB)', factor: 1e6 },
      { id: 'gb', label: 'Gigabayt (GB)', factor: 1e9 },
      { id: 'tb', label: 'Terabayt (TB)', factor: 1e12 },
      { id: 'mbit', label: 'Megabit (Mb)', factor: 125000 },
      { id: 'gib', label: 'Gibibayt (GiB)', factor: 1073741824 },
    ],
  },
];

const toCelsius = (value: number, unit: string) =>
  unit === 'f' ? ((value - 32) * 5) / 9 : unit === 'k' ? value - 273.15 : value;

const fromCelsius = (value: number, unit: string) =>
  unit === 'f' ? (value * 9) / 5 + 32 : unit === 'k' ? value + 273.15 : value;

export function convert(value: number, from: Unit, to: Unit, groupId: string): number {
  if (groupId === 'temperature') return fromCelsius(toCelsius(value, from.id), to.id);
  return (value * from.factor) / to.factor;
}

/**
 * Binlik ayraçlı yazımı da çözer: "1.500,5", "1,500.5", "1 500".
 * Tek noktalı "1.500" Türkçede bin beş yüzdür; sonuçlar da böyle yazılır.
 */
function plainNumber(text: string): string {
  const compact = text.trim().replace(/\s/g, '');
  if (/^-?[1-9]\d{0,2}(\.\d{3})+,\d*$/.test(compact) || (!isEnglish() && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(compact))) {
    return compact.replaceAll('.', '').replace(',', '.');
  }
  if (/^-?[1-9]\d{0,2}(,\d{3})+\.\d*$/.test(compact) || (isEnglish() && /^-?[1-9]\d{0,2}(,\d{3})+$/.test(compact))) {
    return compact.replaceAll(',', '');
  }
  return compact.replace(',', '.');
}

/** "1,5" ve "1.5" kabul edilir; sayı değilse null */
export function parseNumber(text: string): number | null {
  const normalized = plainNumber(text);
  if (!normalized) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function formatNumber(value: number): string {
  const size = Math.abs(value);
  if (size !== 0 && (size >= 1e15 || size < 1e-6)) {
    return value.toLocaleString(locale(), { notation: 'scientific', maximumSignificantDigits: 6 });
  }
  // Kayan nokta artıkları (0,30000000000000004) görünmesin
  return value.toLocaleString(locale(), { maximumSignificantDigits: size >= 1e6 ? 12 : 7 });
}
