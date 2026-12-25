/* 내사바 1보호소 · PWA service worker
   - GitHub Pages 처럼 하위 경로(/naesaba-shelter/)에 놓여도 동작하도록 모든 주소를 상대 경로로 다룬다.
   - 2026-12-25: 메인(index.html)이 '원래 홈페이지 틀(v25.20) + 가운데 둥근 맵 창에 3D(world3d-v3/?embed=1)' 로 바뀌면서 캐시 이름을 v2522-home3d 로 올렸다.
     (activate에서 예전 naesaba-shell-v2521-3d·v2520 캐시를 지운다. 2D 단독 페이지는 world2d.html에 그대로 보존.)
   - 페이지·사진·아이콘만 캐시하고 Supabase 등 외부 요청은 건드리지 않는다. (network-first: 항상 새 내용 우선, 오프라인일 때만 캐시) */
const CACHE = 'naesaba-shell-v35-20261225';   /* v3.5 (2026-12-25): 최종 통합 빌드 — 실제 로스터·견사 이름표·산책 목줄/동행·식물 31종·자연물·새 옷·실시간 날씨·Meshopt 경량화·정문 자동문·틱톡 카드 */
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
