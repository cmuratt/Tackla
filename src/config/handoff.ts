import { isIsolated, prepareIsolation } from '../office/isolation';
import type { Tool } from '../types/tool';

/**
 * Bir sayfadan ötekine taşınan dosyalar. Normalde bellekte kalır. Office araçları sayfayı
 * yeniden yüklettiği için onlarda dosya tarayıcının önbelleğine yazılır, alınınca silinir.
 */
let pending: File[] = [];

const CACHE = 'tackla-handoff';
const MAX_AGE = 60_000;

/** `src/office` motorunu kullanan araçlar */
const OFFICE_TOOLS = ['word-to-pdf', 'excel-to-pdf', 'powerpoint-to-pdf'];

export async function openWith(tool: Tool, files: File[], navigate: (path: string) => void) {
  if (OFFICE_TOOLS.includes(tool.id) && !isIsolated() && 'serviceWorker' in navigator) {
    try {
      const cache = await caches.open(CACHE);
      await cache.put(
        '/file',
        new Response(files[0], { headers: { 'X-Name': encodeURIComponent(files[0].name), 'X-Time': String(Date.now()) } })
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
    const response = await (await caches.open(CACHE)).match('/file');
    await caches.delete(CACHE);
    if (!response || Date.now() - Number(response.headers.get('X-Time')) > MAX_AGE) return [];
    const blob = await response.blob();
    return [new File([blob], decodeURIComponent(response.headers.get('X-Name') ?? ''), { type: blob.type })];
  } catch {
    return []; // önbellek kapalıysa aktarılacak dosya da yoktur
  }
}
