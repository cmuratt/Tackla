import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { matchesAccept } from './useIncomingFiles';

export interface BatchOutput {
  blob: Blob;
  name: string;
  /** Satırda görünen kısa bilgi: sayfa sayısı, yeni boyut... */
  note?: string;
  /** Yedek yolla üretildi, sonucu denetlemek gerekir */
  isPoor?: boolean;
}

export interface BatchItem {
  id: number;
  file: File;
  /** rejected: aracın açmadığı tür, yeniden denenmez */
  state: 'waiting' | 'running' | 'done' | 'failed' | 'rejected';
  note: string;
  output?: BatchOutput & { url: string };
}

/** Tek dosyanın işi. İptal edilirse null döner. */
export type BatchTask = (
  file: File,
  onStatus: (text: string) => void,
  signal: AbortSignal
) => Promise<BatchOutput | null>;

let nextId = 1;

/** Dosyaları sırayla işler (aynı anda işlemek belleği doldurur); birinin hatası ötekileri durdurmaz. */
export function useBatch(accept: string) {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const latest = useRef<BatchItem[]>([]);
  const controller = useRef<AbortController | null>(null);

  const update = (next: BatchItem[]) => {
    for (const { id, output } of latest.current) {
      if (output && !next.some((item) => item.id === id && item.output === output)) URL.revokeObjectURL(output.url);
    }
    latest.current = next;
    setItems(next);
  };
  const patch = (id: number, change: Partial<BatchItem>) =>
    update(latest.current.map((item) => (item.id === id ? { ...item, ...change } : item)));

  useEffect(
    () => () => {
      controller.current?.abort();
      latest.current.forEach(({ output }) => output && URL.revokeObjectURL(output.url));
      latest.current = [];
    },
    []
  );

  const add = (files: File[]) => {
    const isListed = (file: File) =>
      latest.current.some(
        (item) =>
          item.file.name === file.name &&
          item.file.size === file.size &&
          item.file.lastModified === file.lastModified
      );
    const added = files
      .filter((file) => !isListed(file))
      .map((file): BatchItem => {
        const isUsable = matchesAccept(file, accept);
        return {
          id: nextId++,
          file,
          state: isUsable ? 'waiting' : 'rejected',
          note: isUsable ? '' : t('Bu dosya türü burada açılmıyor.'),
        };
      });
    update([...latest.current, ...added]);
  };

  /** Ayar değişince sonuçlar geçersizdir; yalnızca hatalılar da sıraya alınabilir */
  const reset = (which: 'all' | 'failed') =>
    update(
      latest.current.map((item) =>
        item.state === 'failed' || (which === 'all' && item.state === 'done')
          ? { ...item, state: 'waiting', note: '', output: undefined }
          : item
      )
    );

  const run = async (task: BatchTask) => {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setIsBusy(true);
    while (!current.signal.aborted) {
      const item = latest.current.find(({ state }) => state === 'waiting');
      if (!item) break;
      patch(item.id, { state: 'running', note: t('Hazırlanıyor') });
      try {
        const output = await task(item.file, (note) => patch(item.id, { note }), current.signal);
        // Sayfadan çıkıldıysa satır da kalmamıştır, boşuna adres açılmaz
        if (!latest.current.some(({ id }) => id === item.id)) break;
        if (output) {
          patch(item.id, {
            state: 'done',
            note: output.note ?? '',
            output: { ...output, url: URL.createObjectURL(output.blob) },
          });
        } else patch(item.id, { state: 'waiting', note: '' });
      } catch (err) {
        patch(item.id, { state: 'failed', note: (err as Error).message });
      }
    }
    controller.current = null;
    setIsBusy(false);
    setIsStopping(false);
  };

  return {
    items,
    isActive: items.length > 0,
    isBusy,
    isStopping,
    add,
    reset,
    run,
    remove: (id: number) => update(latest.current.filter((item) => item.id !== id)),
    clear: () => update([]),
    stop: () => {
      controller.current?.abort();
      setIsStopping(true);
    },
  };
}

export type Batch = ReturnType<typeof useBatch>;
