import { useEffect, useRef } from 'react';

export interface ZoomGesture {
  /** Yakınlaştırma çarpanı: 1'den büyükse yaklaşır */
  factor: number;
  /** Ekranda sabit kalacak nokta */
  x: number;
  y: number;
  /** İki parmakla kaydırma */
  dx: number;
  dy: number;
}

/**
 * Ctrl + fare tekerleği, dokunmatik yüzeyde ve telefonda iki parmak. Tarayıcının sayfayı
 * büyütmesini engeller, yakınlaştırmayı öğeye bırakır.
 */
export function useZoomGesture(element: HTMLElement | null, onGesture: (gesture: ZoomGesture) => void) {
  const latest = useRef(onGesture);
  useEffect(() => {
    latest.current = onGesture;
  });

  useEffect(() => {
    if (!element) return;

    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === 0 ? 1 : 16);
      const step = Math.max(-50, Math.min(50, pixels));
      latest.current({ factor: Math.exp(-step * 0.004), x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
    };

    let pinch: { distance: number; x: number; y: number } | null = null;
    let first: { id: number; target: EventTarget } | null = null;
    const read = ([a, b]: TouchList) => ({
      distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    });
    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      event.preventDefault();
      pinch = read(event.touches);
      // İlk parmak çizmeye veya sürüklemeye başlamış olabilir, yarıda kesilir
      first?.target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: first.id }));
    };
    const handleTouchMove = (event: TouchEvent) => {
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      const next = read(event.touches);
      latest.current({
        factor: next.distance / pinch.distance,
        x: next.x,
        y: next.y,
        dx: next.x - pinch.x,
        dy: next.y - pinch.y,
      });
      pinch = next;
    };
    const handleTouchEnd = (event: TouchEvent) => {
      if (event.touches.length === 0) pinch = null;
    };
    const handlePointer = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || !event.isTrusted) return;
      if (event.type === 'pointerdown' && event.isPrimary && event.target) {
        first = { id: event.pointerId, target: event.target };
      }
      // İki parmak ekrandayken araç çizmez
      if (pinch || !event.isPrimary) event.stopPropagation();
    };

    const pointerEvents = ['pointerdown', 'pointermove', 'pointerup'] as const;
    element.addEventListener('wheel', handleWheel, { passive: false });
    element.addEventListener('touchstart', handleTouchStart, { passive: false });
    element.addEventListener('touchmove', handleTouchMove, { passive: false });
    element.addEventListener('touchend', handleTouchEnd);
    element.addEventListener('touchcancel', handleTouchEnd);
    pointerEvents.forEach((type) => element.addEventListener(type, handlePointer, true));
    return () => {
      element.removeEventListener('wheel', handleWheel);
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('touchcancel', handleTouchEnd);
      pointerEvents.forEach((type) => element.removeEventListener(type, handlePointer, true));
    };
  }, [element]);
}
