/* 내사바 v4 전용 Service Worker — /naesaba-shelter/v4/ 만 담당한다. (v4.23c: 캐시 이름 naesaba-v4-v23c · 상단 헤더 ③ 아바타 하단 중앙 Lv.N + 긴 닉네임만큼 아이콘 자동 왼쪽 밀림 · '+ 아이 정보 추가' 알약 전체 터치 · 내 댓글 뒤에 새 댓글 알림 · 게시판 하단 중앙 [+ 글쓰기] 리퀴드 유리 알약 + 새 글 쓰기 시트(공지 권한 유기견TV·내사바) · 게시판 카드 시간·공유 겹침 수정 · v4.23b: 상단 공유 아이콘 ② 네모 위 화살표 · 뒤로가기 두 번 종료 · v4.23: 빈 사진 칸 탭 → 사진 올리기 · 홈 '최근 댓글' · 사진 한 번에 최대 10장 · 아이 한 줄 정보(dogs.memo) · 대부·대모 다중 지정 · 종 업데이트 소식(updates.json))
   - 캐시는 'naesaba-v4-v23c' 하나뿐이다. 루트(main) SW 의 'naesaba-shell-*' 캐시와 완전히 분리된다.
   - activate 에서 지우는 것은 'naesaba-v4-' 로 시작하는 옛 캐시(naesaba-v4-v1 등)뿐이다.
     main 캐시(naesaba-shell-*)·localStorage 는 절대 건드리지 않는다.
   - Supabase(co주소) REST/Auth/Storage 요청은 절대 가로채지도, 캐시에 넣지도 않는다(그대로 네트워크로 통과).
   - /v4/ 밖의 같은 출처 요청도 건드리지 않는다.
   - network-first: 온라인일 땐 항상 새 내용, 오프라인일 때만 캐시로 응답한다.
     (같은 출처 /v4/ 정적 셸·에셋·WebP 썸네일만 응답 후 캐시에 복사한다) */
const CACHE = 'naesaba-v4-v23c';
const CACHE_PREFIX = 'naesaba-v4-';
const V4_BASE = new URL('./', self.location.href).pathname; /* '/naesaba-shelter/v4/' */
const SUPABASE_HOST = /(^|\.)supabase\.co$/i;

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './updates.json',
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
  './m-v3/data/exp.js',
  './m-v3/data/media.js',
  './m-v3/data/search.js',
  './m-v3/data/dogCrop.js',
  './m-v3/ui/link.js',
  './m-v3/ui/heart.js',
  './m-v3/ui/keyboard.js',
  './m-v3/ui/search.js',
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
  './m-v3/ui/mapSheet.js',
  './m-v3/ui/share.js',
  './m-v3/ui/notif.js',
  './assets/og-default.jpg',
  /* v4.18(85번) — 2D 배치도 시트(실측 도면) · 81번 내 정보 2D 미니룸 스티커 */
  './assets/map2d/naesaba_2d_map.svg',
  './assets/stickers2d/f_hoodie_skyblue.webp',
  './assets/stickers2d/f_coverall.webp',
  './assets/stickers2d/f_volunteer_vest.webp',
  './assets/stickers2d/m_hoodie_skyblue.webp',
  './assets/stickers2d/m_coverall.webp',
  './assets/stickers2d/m_overalls_tee.webp',
  './assets/stickers2d/m_shorts_tee.webp',
  /* v4.22 — MY MINIROOM 강아지 2D 시안 스티커 19종 (map2d_a_assets 동물 스티커 · 200px WebP) */
  './assets/pets2d/pet_01_cat_chubby.webp',
  './assets/pets2d/pet_02_mix_small.webp',
  './assets/pets2d/pet_03_mix_med_floppy.webp',
  './assets/pets2d/pet_04_mix_med_semiprick.webp',
  './assets/pets2d/pet_05_mix_large_floppy.webp',
  './assets/pets2d/pet_06_maltese.webp',
  './assets/pets2d/pet_07_poodle.webp',
  './assets/pets2d/pet_08_pome_spitz.webp',
  './assets/pets2d/pet_09_papillon.webp',
  './assets/pets2d/pet_10_welsh_corgi.webp',
  './assets/pets2d/pet_11_dachshund.webp',
  './assets/pets2d/pet_12_golden_retriever.webp',
  './assets/pets2d/pet_13_husky_malamute.webp',
  './assets/pets2d/pet_14_pyrenees_chow.webp',
  './assets/pets2d/pet_15_mix_small_prick.webp',
  './assets/pets2d/pet_16_mix_med_prick.webp',
  './assets/pets2d/pet_17_baekgu.webp',
  './assets/pets2d/pet_18_cat_cheese.webp',
  './assets/pets2d/pet_19_bichon.webp',
  /* v4.15(32번) — 헤더 본인 아바타 정면 바스트샷 (GLB 히어로 7벌 → 128px WebP) */
  './assets/thumbs_pose/f_hoodie_skyblue.webp',
  './assets/thumbs_pose/f_coverall.webp',
  './assets/thumbs_pose/f_volunteer_vest.webp',
  './assets/thumbs_pose/m_hoodie_skyblue.webp',
  './assets/thumbs_pose/m_coverall.webp',
  './assets/thumbs_pose/m_overalls_tee.webp',
  './assets/thumbs_pose/m_shorts_tee.webp',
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
