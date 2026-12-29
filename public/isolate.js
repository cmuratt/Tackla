/*
 * GitHub Pages özel başlık gönderemez; LibreOffice motorunun paylaşımlı belleği
 * ise bu iki başlığı ister. Hiçbir şeyi saklamaz, yalnızca yanıtlara başlık ekler.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (new URL(request.url).origin !== self.location.origin) return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  event.respondWith(
    fetch(request).then((response) => {
      if (response.status === 0) return response;
      const headers = new Headers(response.headers);
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      headers.set('Cross-Origin-Resource-Policy', 'same-origin');
      const hasBody = ![204, 205, 304].includes(response.status);
      return new Response(hasBody ? response.body : null, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    })
  );
});
