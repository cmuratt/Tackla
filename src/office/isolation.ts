/**
 * LibreOffice motoru paylaşımlı bellek ister, tarayıcı da bunu yalnızca iki özel
 * başlıkla gelen sayfaya verir. Başlıkları `public/isolate.js` ekler; ilk açılışta
 * sayfanın bir kez yenilenmesi gerekir. Ctrl+F5 service worker'ı atladığı için ondan sonra da
 * gerekir; bu yüzden işaret değil, yenilemenin zamanı saklanır.
 */
const RELOADED = 'tackla-isolated';
/** Sayfa, bizim yenilememizden bu kadar ms içinde açılmaya başladıysa onun sonucudur */
const RELOAD_GAP = 1500;
let hasFailed = false;

export const isIsolated = () => typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated;

/** Service worker'ı kurar; bundan sonra yüklenen ilk sayfa yalıtılmış olur */
export async function prepareIsolation(): Promise<void> {
  const base = import.meta.env.BASE_URL;
  await navigator.serviceWorker.register(`${base}isolate.js`, { scope: base });
  await navigator.serviceWorker.ready;
  sessionStorage.setItem(RELOADED, String(Date.now()));
}

/** Araç sayfası çağrılır, kullanıcı henüz dosya seçmemiştir. */
export async function ensureIsolation(): Promise<void> {
  const wasReloaded = performance.timeOrigin - Number(sessionStorage.getItem(RELOADED)) < RELOAD_GAP;
  if (isIsolated() || hasFailed || !('serviceWorker' in navigator)) return;
  if (wasReloaded) {
    hasFailed = true; // Yenileme işe yaramadı, tarayıcı desteklemiyor; yedek dönüştürücü kullanılır
    return;
  }
  try {
    await prepareIsolation();
    window.location.reload();
  } catch (err) {
    console.warn('Service worker kurulamadı', err);
  }
}
