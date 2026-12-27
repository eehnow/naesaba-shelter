/* 내사바 1보호소 · 루트 PWA service worker
   - GitHub Pages 처럼 하위 경로(/naesaba-shelter/)에 놓여도 동작하도록 모든 주소를 상대 경로로 다룬다.
   - 2026-12-27: 루트 index.html 이 새 내사바(v4/)로 즉시 넘겨 주는 작은 안내 페이지가 되었다 (이전 v3.5 본문은 legacy-v35.html 로 그대로 백업 — SHELL 에 넣지 않는다).
     · 캐시 이름을 naesaba-shell-v4-redirect-20261227 로 올려 예전 v3.5 캐시(naesaba-shell-*)를 깨끗이 비운다.
     · /v4/ 와 /world3d-v4/ 는 각자의 SW(v4/sw.js)가 담당하므로 루트 SW 는 절대 가로채지 않는다.
   - 페이지·사진·아이콘만 캐시하고 Supabase 등 외부 요청은 건드리지 않는다. (network-first: 항상 새 내용 우선, 오프라인일 때만 캐시) */
const CACHE = 'naesaba-shell-v4-redirect-20261227';
const ROOT_BASE = new URL('./', self.location.href).pathname;   /* '/naesaba-shelter/' */
const V4_PATHS = [ROOT_BASE + 'v4/', ROOT_BASE + 'world3d-v4/'];
const SHELL = ['./', './index.html', './world2d.html', './world3d-v3/', './world3d-v3/index.html', './world3d-v3/layout.json', './world3d-v3/vendor/three.min.js', './world3d-v3/vendor/GLTFLoader.js', './world3d-v3/vendor/meshopt_decoder.js', './world3d-v3/vendor/OrbitControls.js', './manifest.webmanifest', './assets/map_3d_v23.webp', './assets/map_2d_v23.webp', './assets/props/broom.webp', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './assets/avatars/girl.webp', './assets/avatars/boy.webp', './assets/avatars/girl_tshirt.webp', './assets/avatars/boy_tshirt.webp', './assets/avatars/girl_suit.webp', './assets/avatars/boy_suit.webp', './assets/pets/dog_white.webp', './assets/pets/dog_golden.webp', './assets/pets/dog_poodle.webp', './assets/pets/dog_bichon.webp', './assets/pets/dog_pomeranian.webp', './assets/pets/cat_cheese.webp', './assets/pets/cat_mackerel.webp', './assets/avatars/girl_hat_dog.webp', './assets/avatars/boy_hat_dog.webp', './assets/avatars/girl_hat_cat.webp', './assets/avatars/boy_hat_cat.webp', './assets/pets/ov_dog_white_kimchi.webp', './assets/pets/ov_dog_white_collar.webp', './assets/pets/ov_dog_golden_kimchi.webp', './assets/pets/ov_dog_golden_collar.webp', './assets/pets/ov_dog_poodle_kimchi.webp', './assets/pets/ov_dog_poodle_collar.webp', './assets/pets/ov_dog_bichon_kimchi.webp', './assets/pets/ov_dog_bichon_collar.webp', './assets/pets/ov_dog_pomeranian_kimchi.webp', './assets/pets/ov_dog_pomeranian_collar.webp', './assets/pets/ov_cat_cheese_kimchi.webp', './assets/pets/ov_cat_cheese_collar.webp', './assets/pets/ov_cat_mackerel_kimchi.webp', './assets/pets/ov_cat_mackerel_collar.webp', './assets/avatars/ov_girl_tshirt.webp', './assets/avatars/ov_girl_vest.webp', './assets/avatars/ov_girl_suit.webp', './assets/avatars/ov_girl_kimchi.webp', './assets/avatars/ov_boy_tshirt.webp', './assets/avatars/ov_boy_vest.webp', './assets/avatars/ov_boy_suit.webp', './assets/avatars/ov_boy_kimchi.webp', './assets/avatars/ov_girl_hat_dog.webp', './assets/avatars/ov_girl_hat_cat.webp', './assets/avatars/ov_boy_hat_dog.webp', './assets/avatars/ov_boy_hat_cat.webp', './assets/avatars/girl_walk.webp', './assets/avatars/boy_walk.webp', './assets/pets/dog_white_walk.webp', './assets/pets/dog_golden_walk.webp', './assets/pets/dog_poodle_walk.webp', './assets/pets/dog_bichon_walk.webp', './assets/pets/dog_pomeranian_walk.webp', './assets/pets/cat_cheese_walk.webp', './assets/pets/cat_mackerel_walk.webp', './assets/avatars/girl_tshirt_walk.webp', './assets/avatars/boy_tshirt_walk.webp', './assets/avatars/ov_girl_tshirt_walk.webp', './assets/avatars/ov_boy_tshirt_walk.webp', './assets/avatars/boy_suit_walk.webp', './assets/avatars/girl_suit_walk.webp', './assets/avatars/ov_boy_suit_walk.webp', './assets/avatars/ov_girl_suit_walk.webp', './assets/avatars/ov_boy_vest_walk.webp', './assets/avatars/ov_girl_vest_walk.webp', './assets/avatars/ov_boy_kimchi_walk.webp', './assets/avatars/ov_girl_kimchi_walk.webp', './assets/avatars/boy_hat_dog_walk.webp', './assets/avatars/girl_hat_dog_walk.webp', './assets/avatars/boy_hat_cat_walk.webp', './assets/avatars/girl_hat_cat_walk.webp', './assets/avatars/ov_boy_hat_dog_walk.webp', './assets/avatars/ov_girl_hat_dog_walk.webp', './assets/avatars/ov_boy_hat_cat_walk.webp', './assets/avatars/ov_girl_hat_cat_walk.webp', './assets/v247_opp.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  /* v23.7: 여기서 지우는 것은 naesaba-shell-* 캐시 저장소뿐이다.
     localStorage(로그인 세션 naesaba_auth_session 등)는 절대 건드리지 않는다. */
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.indexOf('naesaba-shell-') === 0).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return; // Supabase·외부 CDN 등은 그대로 통과
  /* v4 (2026-12-27): /v4/ · /world3d-v4/ 는 v4/sw.js 가 담당 — 루트 SW 가 절대 가로채지 않는다 */
  for (let i = 0; i < V4_PATHS.length; i++){
    if (url.pathname.indexOf(V4_PATHS[i]) === 0) return;
  }

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && (res.type === 'basic' || res.type === 'default')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined) || Response.error())
      )
  );
});
