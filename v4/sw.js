/* 내사바 v4 전용 Service Worker — /naesaba-shelter/v4/ 만 담당한다. (v4.13: 캐시 이름 naesaba-v4-v13 · 아이들 탭 방 배치 8분류(방 전체·견사(좌)·견사(우)·쪼꼬미방·꼬물이방·고양이방·운동장·사무실) · 상태 칩 2개(전체·입양 간 아이) · 기본 전체=보호 중(입양·별이 된 아이 제외, 병원·학원 포함))
   - 캐시는 'naesaba-v4-v13' 하나뿐이다. 루트(main) SW 의 'naesaba-shell-*' 캐시와 완전히 분리된다.
   - activate 에서 지우는 것은 'naesaba-v4-' 로 시작하는 옛 캐시(naesaba-v4-v1 등)뿐이다.
     main 캐시(naesaba-shell-*)·localStorage 는 절대 건드리지 않는다.
   - Supabase(co주소) REST/Auth/Storage 요청은 절대 가로채지도, 캐시에 넣지도 않는다(그대로 네트워크로 통과).
   - /v4/ 밖의 같은 출처 요청도 건드리지 않는다.
   - network-first: 온라인일 땐 항상 새 내용, 오프라인일 때만 캐시로 응답한다.
     (같은 출처 /v4/ 정적 셸·에셋·WebP 썸네일만 응답 후 캐시에 복사한다) */
const CACHE = 'naesaba-v4-v13';
const CACHE_PREFIX = 'naesaba-v4-';
const V4_BASE = new URL('./', self.location.href).pathname; /* '/naesaba-shelter/v4/' */
const SUPABASE_HOST = /(^|\.)supabase\.co$/i;

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  /* 1단계(m-v1) — 인증 · 캐시 · 오프라인 큐 · 오버레이 · 로그인 뷰 · 기본 스타일 */
  './m-v1/styles/base.css',
  './m-v1/config/env.js',
  './m-v1/auth/authMachine.js',
  './m-v1/auth/authService.js',
  './m-v1/data/cache.js',
  './m-v1/data/syncQueue.js',
  './m-v1/ui/overlayManager.js',
  './m-v1/ui/loginView.js',
  /* 2단계(m-v2) — 게시판 · 아이 상세 · 게시글 상세 · 댓글 스타일 (v4 수정: 복원) */
  './m-v2/styles/v2.css',
  /* 3단계(m-v3) — v3 스타일 홈 · 아이들 1줄 인스타 피드 · 게시판 · 내 정보 */
  './m-v3/main.js',
  './m-v3/api.js',
  './m-v3/styles/v3.css',
  './m-v3/data/format.js',
  './m-v3/data/store.js',
  './m-v3/data/thumbMap.js',
  './m-v3/data/photoMap.js',
  './m-v3/data/feed.js',
  './m-v3/data/media.js',
  './m-v3/ui/link.js',
  './m-v3/ui/cards.js',
  './m-v3/ui/feedCard.js',
  './m-v3/ui/shell.js',
  './m-v3/ui/shelterInfo.js',
  './m-v3/ui/homeView.js',
  './m-v3/ui/dogsView.js',
  './m-v3/ui/dogDetail.js',
  './m-v3/ui/boardView.js',
  './m-v3/ui/postDetail.js',
  './m-v3/ui/mediaViewer.js',
  './m-v3/ui/pwaInstall.js',
  './m-v3/ui/meView.js',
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
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE)  /* 'naesaba-v4-*' 옛 캐시만 */
          .map((k) => caches.delete(k))
      ))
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
  if (req.method !== 'GET') return;                            /* 쓰기(POST 등)는 절대 가로채지 않는다 */
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (SUPABASE_HOST.test(url.hostname)) return;               /* Supabase REST/Auth/Storage — 캐시 금지, 그대로 통과 */
  if (url.origin !== self.location.origin) return;            /* 외부 CDN 등은 그대로 통과 */
  if (url.pathname.indexOf(V4_BASE) !== 0) return;            /* /v4/ 밖은 절대 건드리지 않는다 */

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
