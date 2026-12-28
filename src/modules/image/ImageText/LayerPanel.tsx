import type { FC } from 'react';
import { Trash2 } from 'lucide-react';
import { Slider } from '../../../components/common/Slider';
import { t } from '../../../i18n';
import type { FontId, TextLayer } from './types';
import { FONTS } from './utils';

interface LayerPanelProps {
  layer: TextLayer;
  onChange: (patch: Partial<TextLayer>) => void;
  onRemove: () => void;
}

const COLORS = ['#ffffff', '#000000', '#d92027', '#f5c518', '#1f7a3f', '#1d5fa8'];

export const LayerPanel: FC<LayerPanelProps> = ({ layer, onChange, onRemove }) => (
  <div className="flex flex-col gap-4">
    <label className="block text-sm font-semibold">
      {t('Yazı')}
      <textarea
        rows={2}
        value={layer.text}
        onChange={(e) => onChange({ text: e.target.value })}
        className="input-base mt-1 resize-y font-normal"
      />
    </label>

    <label className="block text-sm font-semibold">
      {t('Yazı tipi')}
      <select
        value={layer.font}
        onChange={(e) => onChange({ font: e.target.value as FontId })}
        className="input-base mt-1 font-normal"
      >
        {Object.entries(FONTS).map(([id, font]) => (
          <option key={id} value={id}>
            {font.label}
          </option>
        ))}
      </select>
    </label>

    <div>
      <span className="mb-1.5 block text-sm font-semibold">{t('Renk')}</span>
      <div className="flex flex-wrap items-center gap-2">
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            aria-pressed={layer.color === color}
            onClick={() => onChange({ color })}
            className="size-7 rounded-full border border-line-strong aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
            style={{ background: color }}
          />
        ))}
        <input
          type="color"
          aria-label={t('Özel renk')}
          value={layer.color}
          onChange={(e) => onChange({ color: e.target.value })}
          className="h-8 w-11 cursor-pointer rounded border border-line bg-panel p-0.5"
        />
      </div>
    </div>

    <Slider label={t('Boyut')} value={layer.size} min={2} max={40} display={`${layer.size}`} onChange={(size) => onChange({ size })} />
    <Slider
      label={t('Opaklık')}
      value={layer.opacity}
      min={5}
      max={100}
      step={5}
      display={t('%{0}', layer.opacity)}
      onChange={(opacity) => onChange({ opacity })}
    />
    <Slider
      label={t('Açı')}
      value={layer.rotation}
      min={-90}
      max={90}
      display={`${layer.rotation}°`}
      onChange={(rotation) => onChange({ rotation })}
    />

    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {(
        [
          ['bold', t('Kalın')],
          ['outline', t('Kontur')],
          ['tile', t('Tüm görsele tekrarla')],
        ] as const
      ).map(([key, label]) => (
        <label key={key} className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={layer[key]}
            onChange={(e) => onChange({ [key]: e.target.checked })}
            className="size-4 accent-ink"
          />
          {label}
        </label>
      ))}
    </div>

    <button type="button" onClick={onRemove} className="btn-ghost justify-center text-sm hover:text-bad">
      <Trash2 size={16} />
      {t('Yazıyı sil')}
    </button>
  </div>
);
