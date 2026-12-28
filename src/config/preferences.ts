import { useSyncExternalStore } from 'react';

export type Theme = 'system' | 'light' | 'dark';
export type Lang = 'tr' | 'en';

export interface Preferences {
  theme: Theme;
  lang: Lang;
}

const THEME_KEY = 'tackla:theme'; // index.html'deki ilk boyama betiği de bunu okur
const LANG_KEY = 'tackla:lang';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // depolama kapalıysa tercih yalnızca bu sekmede geçerli olur
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // yok sayılır, bkz. read
  }
}

const storedTheme = read(THEME_KEY);
const storedLang = read(LANG_KEY);

let current: Preferences = {
  theme: storedTheme === 'light' || storedTheme === 'dark' ? storedTheme : 'system',
  lang:
    storedLang === 'tr' || storedLang === 'en'
      ? storedLang
      : navigator.language.toLowerCase().startsWith('tr')
        ? 'tr'
        : 'en',
};

const listeners = new Set<() => void>();

export const getPreferences = () => current;

export function setPreferences(patch: Partial<Preferences>) {
  current = { ...current, ...patch };
  if (patch.theme) write(THEME_KEY, patch.theme);
  if (patch.lang) write(LANG_KEY, patch.lang);
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const usePreferences = () => useSyncExternalStore(subscribe, getPreferences);

/** Seçilen temayı sayfaya uygular; 'system' işletim sistemini izler. index.html ilk boyamada aynısını yapar. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  // Tarayıcı çubuğunun rengi
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const scheme = theme === 'system' ? meta.dataset.scheme : theme;
    meta.content = scheme === 'dark' ? '#15181a' : '#e6e8e9';
  });
}
