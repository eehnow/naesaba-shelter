/* 내사바 v4 · m-v3 · '홈 화면에 추가' 유도 (PWA 설치 배너)
   legacy v3.5 의 beforeinstallprompt · '공유 → 홈 화면에 추가' 안내를 v4 슬림 배너 한 줄로 되살렸다.
   - 이미 홈 화면(standalone · fullscreen)에서 열고 있거나 이미 설치(appinstalled)했으면 절대 안 보인다
   - v4 수정: 30일 숨김(localStorage) 잠금과 × 닫기 버튼을 없앴다 — 설치 안 한 사람에게는 홈 탭에 항상 한 줄로 보인다
   - 안드로이드 인앱 웹뷰(카카오톡·네이버·인스타·픽클 등 ; wv)에서는 'Chrome으로 열기' 버튼으로
     intent://…package=com.android.chrome;end 로 크롬을 띄운다. 웹뷰가 막으면 한 줄 안내로 바꿔 준다
   - 부팅 때 팝업 금지 — 홈 탭 상단(공지 바 아래)의 얇은 카드 한 줄뿐
   - beforeinstallprompt 는 여기 한 곳에서만 잡는다(내 정보 탭의 '지금 설치' 버튼도 이걸 쓴다) */

let deferred = null;
let installed = false;
let inited = false;
let bannerEl = null;
let titleEl = null;
let subEl = null;
let addBtnEl = null;
let intentTimer = null;
const availableCbs = [];
const installedCbs = [];

export function isStandalone() {
  try {
    if (navigator.standalone === true) return true;
    if (window.matchMedia) {
      if (window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
      if (window.matchMedia('(display-mode: minimal-ui)').matches) return true;
    }
  } catch (e) { /* 무시 */ }
  return false;
}

function isIframe() {
  try { return window.self !== window.top; } catch (e) { return true; }
}

function isAndroid() {
  return /Android/i.test(navigator.userAgent || '');
}

function isIOS() {
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
}

/* 맥 사파리(데스크톱) — Safari 이면서 Chrome·Chromium·Edg 가 아닌 UA (iOS 는 위에서 걸러진다) */
function isMacSafari() {
  if (isIOS()) return false;
  const ua = navigator.userAgent || '';
  if (!/Macintosh/.test(ua) || !/Safari\//.test(ua)) return false;
  return !/Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|Firefox|FxiOS/i.test(ua);
}

/* PC · 맥 크롬 또는 엣지 */
function isDesktopChromium() {
  if (isAndroid() || isIOS()) return false;
  const ua = navigator.userAgent || '';
  return /Chrome\/|Chromium\/|Edg\//i.test(ua);
}

export function inAppWebview() {
  const ua = navigator.userAgent || '';
  return /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|FB_IAB|Line\/|Band\/|DaumApps|YouTube|musical_ly|BytedanceWebview|TikTok|;\s*wv\)/i.test(ua);
}

/* 안드로이드 인앱 웹뷰에서 크롬 앱으로 지금 화면을 그대로 띄우는 intent 주소 */
export function chromeIntentUrl() {
  return 'intent://' + location.host + location.pathname + location.search +
    '#Intent;scheme=https;package=com.android.chrome;end';
}

/* 안드로이드 인앱 웹뷰 — '추가' 대신 'Chrome으로 열기' 를 보여 준다 */
export function useChromeIntent() { return isAndroid() && inAppWebview(); }

export function isInstalled() { return installed; }

export function canPrompt() { return !!deferred; }

export function onAvailable(fn) {
  if (typeof fn !== 'function') return;
  availableCbs.push(fn);
  if (deferred) { try { fn(); } catch (e) {} }
}

export function onInstalled(fn) {
  if (typeof fn !== 'function') return;
  installedCbs.push(fn);
  if (installed) { try { fn(); } catch (e) {} }
}

export function markInstalled() {
  installed = true;
  deferred = null;
  hideBanner();
  installedCbs.forEach(function (fn) { try { fn(); } catch (e) {} });
}

/* 네이티브 설치 창을 띄운다. 'accepted' | 'dismissed' | 'unavailable' | 'error' */
export async function promptInstall() {
  if (!deferred) return 'unavailable';
  const p = deferred;
  deferred = null;
  try {
    p.prompt();
    const choice = await p.userChoice;
    if (choice && choice.outcome === 'accepted') { markInstalled(); return 'accepted'; }
    return 'dismissed';
  } catch (e) {
    return 'error';
  }
}

/* 네이티브 창이 없을 때(iOS 사파리·인앱 브라우저·PC·맥) 손으로 추가하는 길 안내 */
export function guideText() {
  if (inAppWebview()) {
    return isIOS()
      ? '오른쪽 위 메뉴 → Safari로 열기 → 아래 공유 버튼 → 홈 화면에 추가'
      : '오른쪽 위 ⋮ → 다른 브라우저로 열기';
  }
  if (isIOS()) return '사파리 아래 공유 버튼 → 홈 화면에 추가 → 추가';
  /* 맥 사파리(아이폰 아님) — 위 메뉴의 공유 버튼에서 Dock에 추가 */
  if (isMacSafari()) return '위 메뉴 공유 버튼 → Dock에 추가';
  /* PC · 맥 크롬 또는 엣지 — 주소창 오른쪽 끝 설치 아이콘(모니터) 클릭 */
  if (isDesktopChromium()) return '주소창 오른쪽 끝 설치 아이콘(모니터) 클릭';
  /* 안드로이드 크롬 등: 네이티브 설치 창이 없을 때의 짧고 솔직한 안내 한 줄 */
  return '⋮ → 홈 화면에 추가 (있으면 아이콘으로 열기)';
}

function setGuide(text) {
  if (!bannerEl) return;
  bannerEl.classList.add('is-guide');
  if (subEl) subEl.textContent = text || guideText();
  if (addBtnEl) addBtnEl.hidden = true;
}

function restoreDefault() {
  if (!bannerEl) return;
  bannerEl.classList.remove('is-guide');
  if (useChromeIntent()) {
    if (titleEl) titleEl.textContent = '내사바를 홈 화면에 추가';
    if (subEl) subEl.textContent = '크롬으로 열어 추가해요';
    if (addBtnEl) { addBtnEl.hidden = false; addBtnEl.textContent = 'Chrome으로 열기'; }
    return;
  }
  if (titleEl) titleEl.textContent = '내사바를 홈 화면에 추가';
  if (subEl) subEl.textContent = '앱처럼 한 번에 열려요';
  if (addBtnEl) { addBtnEl.hidden = false; addBtnEl.textContent = '추가'; }
}

/* 설치 안 한 사람에게는 항상 보인다 — 30일 숨김 잠금·× 닫기 없음 */
function showBanner() {
  if (!bannerEl) return;
  const show = !isStandalone() && !installed && !isIframe();
  bannerEl.hidden = !show;
}

function hideBanner() {
  if (bannerEl) bannerEl.hidden = true;
}

function buildBanner() {
  const panel = document.getElementById('v2-panel-home');
  if (!panel) return;
  let el = panel.querySelector('#v4-pwa-banner');
  if (el) { bannerEl = el; titleEl = el.querySelector('.v3-pwa-title'); subEl = el.querySelector('#v4-pwa-sub'); addBtnEl = el.querySelector('#v4-pwa-add'); return; }
  el = document.createElement('section');
  el.className = 'v3-pwa-banner';
  el.id = 'v4-pwa-banner';
  el.setAttribute('aria-label', '내사바 홈 화면에 추가');
  el.innerHTML = [
    '<img class="v3-pwa-ico" src="./icons/icon-192.png" alt="" width="40" height="40">',
    '<div class="v3-pwa-mid">',
    '  <strong class="v3-pwa-title">내사바를 홈 화면에 추가</strong>',
    '  <span class="v3-pwa-sub" id="v4-pwa-sub">앱처럼 한 번에 열려요</span>',
    '</div>',
    '<button type="button" class="v3-btn v3-tone-teal v3-btn-sm v3-pwa-add" id="v4-pwa-add">추가</button>',
  ].join('');
  const notice = panel.querySelector('#v3-notice');
  if (notice && notice.parentNode === panel) notice.insertAdjacentElement('afterend', el);
  else panel.insertBefore(el, panel.firstChild);
  bannerEl = el;
  titleEl = el.querySelector('.v3-pwa-title');
  subEl = el.querySelector('#v4-pwa-sub');
  addBtnEl = el.querySelector('#v4-pwa-add');
  addBtnEl.addEventListener('click', onAddClick);
  restoreDefault();
}

/* 웹뷰가 intent:// 를 막으면 잠시 뒤 한 줄 안내(오른쪽 위 ⋮ → 다른 브라우저로 열기)로 바꾼다 */
export function openInChrome() {
  const intent = chromeIntentUrl();
  if (bannerEl) bannerEl.dataset.lastIntent = intent;
  let left = false;
  const markLeft = function () { left = true; };
  window.addEventListener('blur', markLeft);
  try { window.location.href = intent; } catch (e) { /* 웹뷰 차단 — 아래 타이머가 안내로 바꾼다 */ }
  clearTimeout(intentTimer);
  intentTimer = setTimeout(function () {
    window.removeEventListener('blur', markLeft);
    if (left || document.hidden) return;     /* 크롬으로 넘어갔다 */
    setGuide('오른쪽 위 ⋮ → 다른 브라우저로 열기');
  }, 1400);
}

async function onAddClick() {
  if (useChromeIntent()) { openInChrome(); return; }
  const res = await promptInstall();
  if (res === 'accepted') { markInstalled(); return; }
  if (res === 'dismissed') { restoreDefault(); return; }   /* 닫아도 배너는 그대로 보인다 */
  /* 네이티브 창이 없으면(iOS 사파리·인앱 등) 한 줄 안내로 바꾼다 */
  setGuide(guideText());
}

export function initPwaInstall() {
  if (inited) return;
  inited = true;
  window.addEventListener('beforeinstallprompt', function (e) {
    try { e.preventDefault(); } catch (err) { /* 무시 */ }
    deferred = e;
    /* 늦게 도착한 설치 신호 — 안내 모드였으면 빠져나와 '추가' 버튼을 되살린다 */
    restoreDefault();
    availableCbs.forEach(function (fn) { try { fn(); } catch (err2) {} });
    showBanner();
  });
  window.addEventListener('appinstalled', function () { markInstalled(); });
  try {
    if (window.matchMedia) {
      const mq = window.matchMedia('(display-mode: standalone)');
      const onChange = function () { if (isStandalone()) hideBanner(); else showBanner(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  } catch (e2) { /* 무시 */ }
  buildBanner();
  showBanner();
}

export function debug() {
  return {
    standalone: isStandalone(),
    dismissed: false,
    canPrompt: !!deferred,
    installed: installed,
    banner: !!(bannerEl && !bannerEl.hidden),
    inApp: inAppWebview(),
    android: isAndroid(),
    intent: useChromeIntent(),
    intentUrl: chromeIntentUrl(),
    buttonText: addBtnEl ? addBtnEl.textContent : '',
    guide: !!(bannerEl && bannerEl.classList.contains('is-guide')),
    guideLine: guideText(),
  };
}
