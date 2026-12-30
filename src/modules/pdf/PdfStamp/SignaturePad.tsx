import { useRef, useState, type FC, type PointerEvent } from 'react';
import { useRemembered } from '../../../config/remembered';
import { t } from '../../../i18n';
import type { Stamp } from './types';
import { signatureFromFile, toSignature } from './utils';

interface SignaturePadProps {
  onSignature: (stamp: Stamp) => void;
  onError: (message: string) => void;
}

const INKS = ['#111111', '#1b3a8a'];

export const SignaturePad: FC<SignaturePadProps> = ({ onSignature, onError }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [ink, setInk] = useRemembered('pdf-ink', INKS[0]);
  const [isEmpty, setIsEmpty] = useState(true);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const drawTo = (e: PointerEvent<HTMLCanvasElement>) => {
    const from = last.current;
    const ctx = e.currentTarget.getContext('2d');
    if (!from || !ctx) return;
    const to = point(e);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    last.current = to;
    setIsEmpty(false);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setIsEmpty(true);
  };

  const use = () => {
    const stamp = canvasRef.current && toSignature(canvasRef.current, false);
    if (stamp) onSignature(stamp);
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      onSignature(await signatureFromFile(file));
    } catch (err) {
      onError((err as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <canvas
        ref={canvasRef}
        width={800}
        height={360}
        role="img"
        aria-label={t('İmza alanı')}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = point(e);
          drawTo(e);
        }}
        onPointerMove={drawTo}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
        // Kâğıt her temada beyaz: mürekkep koyu
        style={{ background: '#ffffff' }}
        className="w-full cursor-crosshair touch-none rounded-lg border border-line-strong"
      />
      <div className="flex flex-wrap items-center gap-2">
        {INKS.map((color, index) => (
          <button
            key={color}
            type="button"
            aria-label={index === 0 ? t('Siyah kalem') : t('Mavi kalem')}
            aria-pressed={ink === color}
            onClick={() => setInk(color)}
            className="size-7 rounded-full border border-line-strong aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-ink"
            style={{ background: color }}
          />
        ))}
        <button type="button" onClick={clear} disabled={isEmpty} className="btn-ghost ml-auto text-sm disabled:opacity-50">
          {t('Temizle')}
        </button>
        <button type="button" onClick={use} disabled={isEmpty} className="btn-accent text-sm disabled:opacity-50">
          {t('İmzayı kullan')}
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="self-start text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        {t('İmza fotoğrafı yükle')}
      </button>
    </div>
  );
};
