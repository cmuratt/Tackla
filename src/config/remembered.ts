import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

type Setting = string | number | boolean;

const PREFIX = 'tackla:set:';

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null');
  } catch {
    return null; // depolama kapalı veya içerik bozuk
  }
}

/** Yalnızca başlangıçtakiyle aynı türdeki değerler geri yüklenir */
function restore<T extends object | Setting>(key: string, initial: T, forget: readonly string[]): T {
  const stored = read(key);
  if (typeof initial !== 'object') return typeof stored === typeof initial ? (stored as T) : initial;
  if (typeof stored !== 'object' || stored === null) return initial;
  const known = Object.entries(stored).filter(
    ([name, value]) => !forget.includes(name) && typeof value === typeof (initial as Record<string, unknown>)[name]
  );
  return { ...initial, ...Object.fromEntries(known) };
}

/**
 * Bir aracın biçim, kalite gibi seçimini tarayıcıda saklayan `useState`.
 * Dosya, dosya adı, kullanıcının yazdığı metin ve parola için kullanılmaz; ayar nesnesinde böyle bir alan
 * varsa `forget` ile dışarıda bırakılır. Seçeneklerin anlamı değişirse anahtar da değiştirilmelidir.
 */
export function useRemembered<T extends object | Setting>(
  key: string,
  initial: T,
  forget: readonly (keyof T & string)[] = []
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => restore(key, initial, forget));

  const stored = JSON.stringify(
    typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).filter(([name]) => !(forget as readonly string[]).includes(name)))
      : value
  );
  // Dokunulmayan ayar yazılmaz; yoksa başlangıç değeri ileride değişse de eskisi kalırdı
  const saved = useRef(stored);
  useEffect(() => {
    if (stored === saved.current) return;
    saved.current = stored;
    try {
      localStorage.setItem(PREFIX + key, stored);
    } catch {
      // depolama kapalıysa seçim yalnızca bu sayfada yaşar
    }
  }, [key, stored]);

  return [value, setValue];
}
