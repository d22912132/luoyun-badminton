const VERSION = '__LUOYUN_VERSION__';
const CACHE_PREFIX = 'luoyun-offline-';
const CACHE = CACHE_PREFIX + VERSION;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([
    '/offline.html', '/icons/app-192.png', '/icons/app-512.png', '/icons/app-maskable-512.png'
  ])));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;
  if (event.request.method === 'GET' && url.origin === self.location.origin &&
      ['/icons/app-192.png', '/icons/app-512.png', '/icons/app-maskable-512.png'].includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(response => response || fetch(event.request)));
    return;
  }
  // 名單、帳號與所有寫入請求都走網路，不進入離線快取。
  if (event.request.method !== 'GET' || event.request.mode !== 'navigate' ||
      url.origin !== self.location.origin) return;
  // 導覽先向伺服器重新驗證；同版 console.html 可沿用瀏覽器的 HTTP 快取。
  event.respondWith(fetch(event.request, { cache: 'no-cache' }).catch(async () => {
    const cache = await caches.open(CACHE);
    const page = await cache.match('/offline.html');
    if (!page) return Response.error();
    // Cloudflare 會將 /offline.html 轉到 /offline。導覽不能直接使用帶有轉址紀錄的回應。
    return new Response(await page.text(), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }));
});
