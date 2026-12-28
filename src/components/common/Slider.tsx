import type { FC } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Değerin ekranda görünen hali; verilmezse sayı yazılır */
  display?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export const Slider: FC<SliderProps> = ({ label, value, min, max, step = 1, display, disabled, onChange }) => (
  <label className={`block text-sm ${disabled ? 'opacity-50' : ''}`}>
    <span className="mb-1 flex justify-between gap-3 font-semibold">
      {label}
      <span className="font-medium text-muted tabular-nums">{display ?? value}</span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-ink"
    />
  </label>
);
