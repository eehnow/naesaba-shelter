/* 내사바 v4 · m-v3 · '홈 화면에 추가' 유도 (PWA 설치 배너)
   legacy v3.5 의 beforeinstallprompt · '공유 → 홈 화면에 추가' 안내를 v4 슬림 배너 한 줄로 되살렸다.
   - 이미 홈 화면(standalone · fullscreen)에서 열고 있거나 이미 설치(appinstalled)했으면 절대 안 보인다
   - v4 수정: 30일 숨김(localStorage) 잠금과 × 닫기 버튼을 없앴다 — 설치 안 한 사람에게는 홈 탭에 항상 한 줄로 보인다
   - v4.8.1 (2026-12-27 긴급): 앱을 지정해 넘기던 예전 크롬 전용 주소를 완전히 없앴다 — 그 주소로 넘어가면
     피클 등 다른 앱으로 열려 버리는 사고가 있었다. 이제는 이렇게 동작한다.
       · 카카오톡 인앱 브라우저(KAKAOTALK) → 카카오톡 공식 외부 브라우저 열기 스킴
         (kakaotalk://web/openExternal?url=…) 으로 사용자의 기본 브라우저(삼성 인터넷·크롬)를 연다.
         스킴이 먹지 않으면 1.4초 뒤 안내 시트로 바꾼다.
       · 그 밖의 안드로이드 인앱 웹뷰(피클·네이버·인스타 등) → 어떤 주소로도 이동하지 않고
         '오른쪽 위 ⋮ → 다른 브라우저로 열기' 2단계 안내 시트만 띄운다(절대 다른 앱으로 튀지 않는다).
       · 버튼 이름은 '브라우저로 열기', 홈 배너 문구는 '삼성 인터넷·크롬으로 열어요'
   - 부팅 때 팝업 금지 — 홈 탭 상단(공지 바 아래)의 얇은 카드 한 줄뿐
   - beforeinstallprompt 는 여기 한 곳에서만 잡는다(내 정보 탭의 '지금 설치' 버튼도 이걸 쓴다) */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';

export const BROWSER_OPEN_URL = 'https://eehnow.github.io/naesaba-shelter/';
export const KAKAOTALK_EXTERNAL_SCHEME = 'kakaotalk://web/openExternal?url=';

let deferred = null;
let installed = false;
let inited = false;
let bannerEl = null;
let titleEl = null;
let subEl = null;
let addBtnEl = null;
let guideSheetEl = null;
let guideSheetBuilt = false;
let fallbackTimer = null;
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

/* 안드로이드 삼성 인터넷 */
function isSamsungInternet() {
  if (!isAndroid()) return false;
  return /SamsungBrowser/i.test(navigator.userAgent || '');
}

export function isKakaoTalk() {
  return /KAKAOTALK/i.test(navigator.userAgent || '');
}

export function inAppWebview() {
  const ua = navigator.userAgent || '';
  return /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|FB_IAB|Line\/|Band\/|DaumApps|YouTube|musical_ly|BytedanceWebview|TikTok|;\s*wv\)/i.test(ua);
}

/* 안드로이드 인앱 웹뷰 — '추가' 대신 '브라우저로 열기' 버튼을 보여 준다 */
export function isAndroidInApp() { return isAndroid() && inAppWebview(); }

/* 버튼이 '브라우저로 열기' 로 바뀌는 조건(안드로이드 인앱 웹뷰) */
export function useBrowserOpen() { return isAndroidInApp(); }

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
  /* 안드로이드 삼성 인터넷 — 브라우저 메뉴에서 현재 페이지 추가 */
  if (isSamsungInternet()) return '메뉴(≡) → 현재 페이지 추가 → 홈 화면에 추가';
  /* 안드로이드 크롬 등: 네이티브 설치 창이 없을 때의 짧고 솔직한 안내 한 줄 */
  return '⋮ → 홈 화면에 추가 (있으면 아이콘으로 열기)';
}

function setGuide(text) {
  if (!bannerEl) return;
  bannerEl.classList.remove('is-open-browser');
  bannerEl.classList.add('is-guide');
  if (subEl) subEl.textContent = text || guideText();
  if (addBtnEl) addBtnEl.hidden = true;
}

function restoreDefault() {
  if (!bannerEl) return;
  bannerEl.classList.remove('is-guide');
  const browserOpen = useBrowserOpen();
  bannerEl.classList.toggle('is-open-browser', browserOpen);
  if (titleEl) titleEl.textContent = '내사바를 홈 화면에 추가';
  if (browserOpen) {
    if (subEl) subEl.textContent = '삼성 인터넷·크롬으로 열어요';
    if (addBtnEl) { addBtnEl.hidden = false; addBtnEl.textContent = '브라우저로 열기'; }
    return;
  }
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
  if (el) { bannerEl = el; titleEl = el.querySelector('.v3-pwa-title'); subEl = el.querySelector('#v4-pwa-sub'); addBtnEl = el.querySelector('#v4-pwa-add'); restoreDefault(); return; }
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

/* 브라우저로 열기를 눌렀는데 인앱 웹뷰에서는 다른 브라우저로 튀지 않는다 —
   '오른쪽 위 ⋮ → 다른 브라우저로 열기' 2단계와 주소(길게 눌러 복사)를 보여 주는 안내 시트 */
function buildGuideSheet() {
  if (guideSheetBuilt) return;
  guideSheetBuilt = true;
  guideSheetEl = document.createElement('section');
  guideSheetEl.className = 'v4-overlay v4-pwa-guide-overlay';
  guideSheetEl.id = 'v4-pwa-guide-overlay';
  guideSheetEl.setAttribute('role', 'dialog');
  guideSheetEl.setAttribute('aria-modal', 'true');
  guideSheetEl.setAttribute('aria-labelledby', 'v4-pwa-guide-title');
  guideSheetEl.innerHTML = [
    '<div class="v4-sheet v4-pwa-guide-sheet" role="document">',
    '  <button type="button" class="v4-overlay-close" data-close aria-label="닫기">×</button>',
    '  <h2 class="v4-sheet-title" id="v4-pwa-guide-title">브라우저로 열기</h2>',
    '  <p class="v4-pwa-guide-lead">지금은 앱 안의 브라우저로 보고 있어요. 삼성 인터넷이나 크롬으로 열어야 홈 화면에 추가할 수 있어요.</p>',
    '  <ol class="v4-pwa-guide-steps">',
    '    <li><span class="v4-pwa-guide-num" aria-hidden="true">1</span><span>오른쪽 위 점 3개(<b>⋮</b>)를 눌러요.</span></li>',
    '    <li><span class="v4-pwa-guide-num" aria-hidden="true">2</span><span><b>다른 브라우저로 열기</b>를 눌러요.</span></li>',
    '  </ol>',
    '  <div class="v4-pwa-guide-urlbox">',
    '    <span class="v4-pwa-guide-url-label">주소로 직접 열기</span>',
    '    <p class="v4-pwa-guide-url v4-plain-url">' + BROWSER_OPEN_URL + '</p>',
    '    <span class="v4-pwa-guide-hint">주소를 길게 눌러 복사할 수 있어요.</span>',
    '  </div>',
    '  <button type="button" class="v3-btn v3-tone-teal v3-btn-big v3-btn-wide" data-close>확인</button>',
    '</div>',
  ].join('\n');
  overlayManager.registerOverlay({ id: 'pwaGuide', el: guideSheetEl, dismissible: true, ttlMs: 10 * 60 * 1000 });
  guideSheetEl.addEventListener('click', function (e) {
    if (e.target === guideSheetEl) { overlayManager.closeOverlay('pwaGuide', 'backdrop'); return; }
    if (e.target.closest('[data-close]')) { overlayManager.closeOverlay('pwaGuide', 'close_button'); }
  });
}

export function openGuideSheet() {
  buildGuideSheet();
  overlayManager.openOverlay('pwaGuide');
}

/* '브라우저로 열기' 동작
   - 카카오톡 → 카카오톡 공식 외부 브라우저 열기 스킴으로 기본 브라우저(삼성 인터넷·크롬)를 연다
   - 그 밖의 인앱 웹뷰(피클·네이버·인스타 등) → 어떤 주소로도 이동하지 않고 안내 시트만 띄운다 */
export function openInBrowser() {
  if (isKakaoTalk()) {
    let left = false;
    const markLeft = function () { left = true; };
    window.addEventListener('blur', markLeft);
    try { window.location.href = KAKAOTALK_EXTERNAL_SCHEME + encodeURIComponent(location.href); }
    catch (e) { /* 막혔으면 아래 타이머가 안내 시트를 띄운다 */ }
    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(function () {
      window.removeEventListener('blur', markLeft);
      if (left || document.hidden) return;   /* 기본 브라우저로 넘어갔다 */
      openGuideSheet();
    }, 1400);
    return 'kakaotalk_scheme';
  }
  openGuideSheet();
  return 'guide_sheet';
}

async function onAddClick() {
  if (useBrowserOpen()) { openInBrowser(); return; }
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
  buildGuideSheet();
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
    kakao: isKakaoTalk(),
    browserOpen: useBrowserOpen(),
    buttonText: addBtnEl ? addBtnEl.textContent : '',
    guide: !!(bannerEl && bannerEl.classList.contains('is-guide')),
    guideLine: guideText(),
    guideUrl: BROWSER_OPEN_URL,
  };
}
