import { isIsolated, prepareIsolation } from '../office/isolation';
import type { Tool } from '../types/tool';

/**
 * Bir sayfadan ötekine taşınan dosyalar. Normalde bellekte kalır. Office araçları ve ses çevirme sayfayı
 * yeniden yüklettiği için onlarda dosya tarayıcının önbelleğine yazılır, alınınca silinir.
 */
let pending: File[] = [];

const CACHE = 'tackla-handoff';
const MAX_AGE = 60_000;

/** `src/office` motorunu kullanan araçlar */
const ISOLATED_TOOLS = ['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf', 'audio-to-text'];

export async function openWith(tool: Tool, files: File[], navigate: (path: string) => void) {
  if (ISOLATED_TOOLS.includes(tool.id) && !isIsolated() && 'serviceWorker' in navigator) {
    try {
      await caches.delete(CACHE); // Yarım kalmış bir aktarımın dosyaları karışmasın
      const cache = await caches.open(CACHE);
      await Promise.all(
        files.map((file, index) =>
          cache.put(
            `/file-${index}`,
            new Response(file, { headers: { 'X-Name': encodeURIComponent(file.name), 'X-Time': String(Date.now()) } })
          )
        )
      );
      await prepareIsolation();
      window.location.assign(`${import.meta.env.BASE_URL.replace(/\/$/, '')}${tool.path}`);
      return;
    } catch (err) {
      console.warn('Dosya aktarılamadı', err);
    }
  }
  pending = files;
  navigate(tool.path);
}

export async function takeHandoff(): Promise<File[]> {
  if (pending.length > 0) {
    const files = pending;
    pending = [];
    return files;
  }
  try {
    if (!(await caches.has(CACHE))) return [];
    const cache = await caches.open(CACHE);
    const files: File[] = [];
    for (let index = 0; ; index++) {
      const response = await cache.match(`/file-${index}`);
      if (!response || Date.now() - Number(response.headers.get('X-Time')) > MAX_AGE) break;
      const blob = await response.blob();
      files.push(new File([blob], decodeURIComponent(response.headers.get('X-Name') ?? ''), { type: blob.type }));
    }
    await caches.delete(CACHE);
    return files;
  } catch {
    return []; // önbellek kapalıysa aktarılacak dosya da yoktur
  }
}
