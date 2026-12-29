import { useSyncExternalStore } from 'react';

/** Favoriler ve son açılan araçlar. Yalnızca araç id'leri, yalnızca bu tarayıcıda saklanır. */
export interface Shortcuts {
  favorites: string[];
  recent: string[];
}

const KEY = 'tackla:shortcuts';
const MAX_RECENT = 6;

function read(): Shortcuts {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Shortcuts>;
    const ids = (value: unknown) => (Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
    return { favorites: ids(stored.favorites), recent: ids(stored.recent) };
  } catch {
    return { favorites: [], recent: [] }; // depolama kapalı veya içerik bozuk
  }
}

let current = read();
const listeners = new Set<() => void>();

function update(patch: Partial<Shortcuts>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // depolama kapalıysa liste yalnızca bu sekmede yaşar
  }
  listeners.forEach((listener) => listener());
}

export function toggleFavorite(id: string) {
  const { favorites } = current;
  update({ favorites: favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id] });
}

export function rememberTool(id: string) {
  if (current.recent[0] !== id) {
    update({ recent: [id, ...current.recent.filter((item) => item !== id)].slice(0, MAX_RECENT) });
  }
}

export const clearRecent = () => update({ recent: [] });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useShortcuts = () => useSyncExternalStore(subscribe, () => current);
