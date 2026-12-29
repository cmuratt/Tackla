import { useEffect, useSyncExternalStore } from 'react';

/** Bir aracın ürettiği son dosya; ToolLayout bununla devam edilebilecek araçları gösterir. */
export interface ToolResult {
  name: string;
  blob: Blob;
}

let current: ToolResult | null = null;
const listeners = new Set<() => void>();

export function announceResult(blob: Blob | null, name = '') {
  current = blob && { blob, name };
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useResult = () => useSyncExternalStore(subscribe, () => current);

/** Sonucu indirme bağlantısı olarak gösteren araçlar için; bağlantı değişince öneri de değişir. */
export function useAnnouncedResult(url: string | undefined | null, name: string) {
  useEffect(() => {
    if (!url) return;
    let isCurrent = true;
    fetch(url)
      .then((response) => response.blob())
      .then((blob) => {
        if (isCurrent) announceResult(blob, name);
      })
      .catch(() => undefined); // öneri çıkmaz, indirme etkilenmez
    return () => {
      isCurrent = false;
      announceResult(null);
    };
  }, [url, name]);
}
