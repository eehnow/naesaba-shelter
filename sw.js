/* 내사바 1보호소 · PWA service worker
   - GitHub Pages 처럼 하위 경로(/naesaba-shelter/)에 놓여도 동작하도록 모든 주소를 상대 경로로 다룬다.
   - 페이지·사진·아이콘만 캐시하고 Supabase 등 외부 요청은 건드리지 않는다. (network-first: 항상 새 내용 우선, 오프라인일 때만 캐시) */
const CACHE = 'naesaba-shell-v242';
const SHELL = ['./', './index.html', './manifest.webmanifest', './assets/map_3d_v23.webp', './assets/map_2d_v23.webp', './assets/props/broom.webp', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './assets/avatars/girl.webp', './assets/avatars/boy.webp', './assets/avatars/girl_tshirt.webp', './assets/avatars/boy_tshirt.webp', './assets/avatars/girl_vest.webp', './assets/avatars/boy_vest.webp', './assets/avatars/girl_suit.webp', './assets/avatars/boy_suit.webp', './assets/items/gold_crown.webp', './assets/pets/dog_white.webp', './assets/pets/dog_golden.webp', './assets/pets/dog_poodle.webp', './assets/pets/dog_bichon.webp', './assets/pets/dog_pomeranian.webp', './assets/pets/cat_cheese.webp', './assets/pets/cat_mackerel.webp', './assets/avatars/girl_kimchi_red.webp', './assets/avatars/boy_kimchi_red.webp', './assets/avatars/girl_hat_dog.webp', './assets/avatars/boy_hat_dog.webp', './assets/avatars/girl_hat_cat.webp', './assets/avatars/boy_hat_cat.webp', './assets/pets/ov_dog_white_kimchi.webp', './assets/pets/ov_dog_white_collar.webp', './assets/pets/ov_dog_golden_kimchi.webp', './assets/pets/ov_dog_golden_collar.webp', './assets/pets/ov_dog_poodle_kimchi.webp', './assets/pets/ov_dog_poodle_collar.webp', './assets/pets/ov_dog_bichon_kimchi.webp', './assets/pets/ov_dog_bichon_collar.webp', './assets/pets/ov_dog_pomeranian_kimchi.webp', './assets/pets/ov_dog_pomeranian_collar.webp', './assets/pets/ov_cat_cheese_kimchi.webp', './assets/pets/ov_cat_cheese_collar.webp', './assets/pets/ov_cat_mackerel_kimchi.webp', './assets/pets/ov_cat_mackerel_collar.webp', './assets/avatars/ov_girl_tshirt.webp', './assets/avatars/ov_girl_vest.webp', './assets/avatars/ov_girl_suit.webp', './assets/avatars/ov_girl_kimchi.webp', './assets/avatars/ov_boy_tshirt.webp', './assets/avatars/ov_boy_vest.webp', './assets/avatars/ov_boy_suit.webp', './assets/avatars/ov_boy_kimchi.webp', './assets/avatars/ov_girl_hat_dog.webp', './assets/avatars/ov_girl_hat_cat.webp', './assets/avatars/ov_boy_hat_dog.webp', './assets/avatars/ov_boy_hat_cat.webp', './assets/avatars/girl_walk.webp', './assets/avatars/boy_walk.webp', './assets/pets/dog_white_walk.webp', './assets/pets/dog_golden_walk.webp', './assets/pets/dog_poodle_walk.webp', './assets/pets/dog_bichon_walk.webp', './assets/pets/dog_pomeranian_walk.webp', './assets/pets/cat_cheese_walk.webp', './assets/pets/cat_mackerel_walk.webp', './assets/avatars/girl_tshirt_walk.webp', './assets/avatars/boy_tshirt_walk.webp', './assets/avatars/ov_girl_tshirt_walk.webp', './assets/avatars/ov_boy_tshirt_walk.webp', './assets/avatars/boy_suit_walk.webp', './assets/avatars/girl_suit_walk.webp', './assets/avatars/ov_boy_suit_walk.webp', './assets/avatars/ov_girl_suit_walk.webp', './assets/avatars/ov_boy_vest_walk.webp', './assets/avatars/ov_girl_vest_walk.webp', './assets/avatars/ov_boy_kimchi_walk.webp', './assets/avatars/ov_girl_kimchi_walk.webp', './assets/avatars/boy_hat_dog_walk.webp', './assets/avatars/girl_hat_dog_walk.webp', './assets/avatars/boy_hat_cat_walk.webp', './assets/avatars/girl_hat_cat_walk.webp', './assets/avatars/ov_boy_hat_dog_walk.webp', './assets/avatars/ov_girl_hat_dog_walk.webp', './assets/avatars/ov_boy_hat_cat_walk.webp', './assets/avatars/ov_girl_hat_cat_walk.webp'];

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
