import { useEffect, useRef, useState } from 'react';

/** Sayacı sayfaya yayar (sekmeler görünür kalır) veya tüm ekranı kaplatır. */
export function useLargeView() {
  const ref = useRef<HTMLDivElement>(null);
  const [isPage, setIsPage] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isLarge = isPage || isFullscreen;

  useEffect(() => {
    const update = () => setIsFullscreen(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  useEffect(() => {
    if (!isPage) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) setIsPage(false);
    };
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', close);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', close);
    };
  }, [isPage]);

  // Uzaktan izlenen sayaçta ekran kendiliğinden kararmasın
  useEffect(() => {
    if (!isLarge || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let isOver = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (isOver) await lock.release();
      } catch {
        // Pil tasarrufunda tarayıcı izin vermez; sayaç yine çalışır
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      isOver = true;
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => undefined);
    };
  }, [isLarge]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else ref.current?.requestFullscreen().catch(() => setIsPage(true));
  };

  return { ref, isPage, isFullscreen, isLarge, togglePage: () => setIsPage(!isPage), toggleFullscreen };
}
