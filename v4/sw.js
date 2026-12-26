/* 내사바 v4 전용 Service Worker — /naesaba-shelter/v4/ 만 담당한다.
   - 캐시 이름은 'naesaba-v4-v1' 하나뿐이다. 루트(main) SW 의 'naesaba-shell-*' 캐시와 완전히 분리된다.
   - activate 에서 지우는 것은 'naesaba-v4-' 로 시작하는 옛 캐시뿐이다. (main 캐시·localStorage 는 절대 건드리지 않는다)
   - /v4/ 밖의 요청과 외부(Supabase 등) 요청은 그대로 통과시킨다.
   - network-first: 온라인일 땐 항상 새 내용, 오프라인일 때만 캐시로 응답한다. */
const CACHE = 'naesaba-v4-v1';
const CACHE_PREFIX = 'naesaba-v4-';
const V4_BASE = new URL('./', self.location.href).pathname; /* '/naesaba-shelter/v4/' */
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './m-v1/app.js',
  './m-v1/styles/base.css',
  './m-v1/config/env.js',
  './m-v1/auth/authMachine.js',
  './m-v1/auth/authService.js',
  './m-v1/data/cache.js',
  './m-v1/data/syncQueue.js',
  './m-v1/ui/overlayManager.js',
  './m-v1/ui/loginView.js',
  './m-v1/ui/appShell.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(SHELL.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event && event.data && event.data.type === 'SKIP_WAITING') {
    try { self.skipWaiting(); } catch (e) {}
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;          /* Supabase·외부 CDN 등은 그대로 통과 */
  if (url.pathname.indexOf(V4_BASE) !== 0) return;          /* /v4/ 밖은 절대 건드리지 않는다 */

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && (res.type === 'basic' || res.type === 'default')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) =>
          hit || (req.mode === 'navigate' ? caches.match('./index.html') : null) || Response.error()
        )
      )
  );
});
