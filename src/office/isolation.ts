/**
 * LibreOffice motoru paylaşımlı bellek ister, tarayıcı da bunu yalnızca iki özel
 * başlıkla gelen sayfaya verir. Başlıkları `public/isolate.js` ekler; ilk açılışta
 * sayfanın bir kez yenilenmesi gerekir.
 */
const RELOADED = 'tackla-isolated';

export const isIsolated = () => typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated;

/** Araç sayfası açılırken çağrılır, kullanıcı henüz dosya seçmemiştir. */
export async function ensureIsolation(): Promise<void> {
  if (isIsolated() || !('serviceWorker' in navigator)) return;
  if (sessionStorage.getItem(RELOADED)) return; // Tarayıcı desteklemiyor; yedek dönüştürücü kullanılır
  try {
    const base = import.meta.env.BASE_URL;
    await navigator.serviceWorker.register(`${base}isolate.js`, { scope: base });
    await navigator.serviceWorker.ready;
    sessionStorage.setItem(RELOADED, '1');
    window.location.reload();
  } catch (err) {
    console.warn('Service worker kurulamadı', err);
  }
}
