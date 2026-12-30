import { useEffect, useRef } from 'react';
import { takeHandoff } from '../../config/handoff';
import { isHeic, toReadableAll } from '../../config/heic';

interface IncomingFiles {
  /** Dosya girdisindeki `accept` ile aynı biçim */
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}

/** Genel olarak görsel alan araçlara iPhone fotoğrafı çevrilip verilir; `.heic` yazan araç onu kendi açar */
export const convertsHeic = (accept: string) => accept.includes('image/*') && !accept.includes('.heic');

export function matchesAccept(file: File, accept: string): boolean {
  return accept.split(',').some((item) => {
    const rule = item.trim().toLowerCase();
    if (!rule || rule === '*' || rule === '*/*') return true;
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
    if (rule === 'image/*' && isHeic(file)) return true;
    return rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule;
  });
}

/**
 * Araca dosya seçme düğmesi dışından gelen dosyalar: Ctrl+V ile yapıştırılan ve
 * ana sayfadan ya da başka bir aracın sonucundan aktarılan (`config/handoff.ts`).
 */
export function useIncomingFiles(options: IncomingFiles) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    const deliver = (files: File[]) => {
      const { accept, multiple, disabled, onFiles } = latest.current;
      const usable = files.filter((file) => matchesAccept(file, accept));
      if (usable.length === 0 || disabled) return false;
      const chosen = multiple ? usable : usable.slice(0, 1);
      if (convertsHeic(accept) && chosen.some(isHeic)) void toReadableAll(chosen).then(onFiles);
      else onFiles(chosen);
      return true;
    };
    const handlePaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented) return;
      if (deliver(Array.from(event.clipboardData?.files ?? []))) event.preventDefault();
    };
    window.addEventListener('paste', handlePaste);
    takeHandoff().then(deliver);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);
}
