import { useEffect, useRef } from 'react';
import { takeHandoff } from '../../config/handoff';

interface IncomingFiles {
  /** Dosya girdisindeki `accept` ile aynı biçim */
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}

export function matchesAccept(file: File, accept: string): boolean {
  return accept.split(',').some((item) => {
    const rule = item.trim().toLowerCase();
    if (!rule || rule === '*' || rule === '*/*') return true;
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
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
      onFiles(multiple ? usable : usable.slice(0, 1));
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
