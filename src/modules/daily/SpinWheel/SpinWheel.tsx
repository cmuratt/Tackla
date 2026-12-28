import { useEffect, useRef, useState } from 'react';
import { ToolLayout } from '../../../components/layout/ToolLayout';
import { getToolById } from '../../../config/tools';
import { t } from '../../../i18n';
import { colorOf, MAX_OPTIONS, parseOptions, randomBelow, shorten, slicePath, SPIN_MS, targetRotation } from './utils';

const tool = getToolById('spin-wheel')!;

export default function SpinWheel() {
  const [text, setText] = useState(() => [t('Pizza'), t('Döner'), t('Makarna'), t('Salata'), t('Mantı'), t('Çorba')].join('\n'));
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<{ index: number; label: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const all = parseOptions(text);
  const options = all.slice(0, MAX_OPTIONS);
  const canSpin = options.length >= 2 && !isSpinning;
  const fontSize = Math.min(9, Math.max(3.4, 90 / options.length));

  const spin = () => {
    if (!canSpin) return;
    const index = randomBelow(options.length);
    const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setWinner(null);
    setIsSpinning(true);
    setRotation((current) => targetRotation(current, index, options.length));
    timer.current = setTimeout(
      () => {
        setIsSpinning(false);
        setWinner({ index, label: options[index] });
      },
      isCalm ? 0 : SPIN_MS
    );
  };

  const removeWinner = () => {
    if (!winner) return;
    setText(all.filter((_, index) => index !== winner.index).join('\n'));
    setWinner(null);
  };

  return (
    <ToolLayout tool={tool}>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="surface flex flex-col items-center gap-5 p-5">
          <div className="relative w-full max-w-lg">
            <svg viewBox="-106 -112 212 218" className="block w-full" role="img" aria-label={t('Çark')}>
              <circle r="104" fill="var(--text-primary)" />
              <g
                className="motion-reduce:transition-none"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: isSpinning ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.75, 0.1, 1)` : 'none',
                }}
              >
                {options.length < 2 ? (
                  <circle r="100" fill="#d5dade" />
                ) : (
                  options.map((option, index) => {
                    const { fill, text: textColor } = colorOf(index, options.length);
                    const middle = ((index + 0.5) * 360) / options.length - 90;
                    return (
                      <g key={index}>
                        <path d={slicePath(index, options.length, 100)} fill={fill} />
                        <text
                          transform={`rotate(${middle})`}
                          x="93"
                          textAnchor="end"
                          dominantBaseline="central"
                          fontSize={fontSize}
                          fontWeight="700"
                          fill={textColor}
                        >
                          {shorten(option, Math.floor(118 / fontSize))}
                        </text>
                      </g>
                    );
                  })
                )}
              </g>
              <circle r="9" fill="#ffffff" stroke="var(--text-primary)" strokeWidth="3" />
              <path d="M-8 -111 H8 L0 -91 Z" fill="var(--text-primary)" stroke="#ffffff" strokeWidth="1.5" />
            </svg>
          </div>
          <div className="flex min-h-24 flex-col items-center justify-center gap-3 text-center" role="status">
            {winner && (
              <>
                <p className="display text-3xl break-words">{winner.label}</p>
                <button type="button" onClick={removeWinner} className="btn-ghost text-sm">
                  {t('Çıkanı listeden sil')}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <button type="button" onClick={spin} disabled={!canSpin} className="btn-accent justify-center py-3 disabled:opacity-50">
            {isSpinning ? t('Dönüyor') : t('Çarkı çevir')}
          </button>
          <label className="surface flex flex-col gap-1.5 p-4 text-sm font-semibold">
            <span className="flex justify-between">
              {t('Seçenekler')}
              <span className="font-normal text-muted tabular-nums">
                {all.length} / {MAX_OPTIONS}
              </span>
            </span>
            <textarea
              rows={12}
              value={text}
              disabled={isSpinning}
              placeholder={t('Her satıra bir seçenek yazın')}
              onChange={(e) => {
                setText(e.target.value);
                setWinner(null);
              }}
              className="input-base resize-y font-normal"
            />
            {options.length < 2 && <span className="font-normal text-muted">{t('En az iki seçenek yazın.')}</span>}
            {all.length > MAX_OPTIONS && (
              <span className="font-normal text-bad">{t('Yalnızca ilk {0} seçenek çarka girer.', MAX_OPTIONS)}</span>
            )}
          </label>
        </div>
      </div>
    </ToolLayout>
  );
}
