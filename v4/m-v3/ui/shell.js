/* 내사바 v4 · m-v3 · 앱 셸 (헤더 · 1줄 날짜/활동 스탬프 · 하단 텍스트 4탭 · 오버레이 연결)
   - 헤더: 앱 아이콘(icon-192.png) + '내사바' / '1보호소 · 김포 누산리' — 누르면 보호소 안내 시트가 열린다
   - 헤더 오른쪽 '로그인'(로그인하면 닉네임 → 내 정보)
   - 하단 탭: 홈(민트) · 아이들(크림옐로) · 게시판(피치) · 내 정보(화이트그레이) — 텍스트만, v3 입체 버튼
   - 인증 상태 구독은 main.js 에서 딱 1번만 한다. 이 모듈은 render(state, ctx) 로만 불린다. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as loginView from '../../m-v1/ui/loginView.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as link from './link.js';
import * as dogDetail from './dogDetail.js';
import * as postDetail from './postDetail.js';
import * as mediaViewer from './mediaViewer.js';
import * as shelterInfo from './shelterInfo.js';
import { todayLabel, relTime, fmtDateTime, nicknameOf, esc } from '../data/format.js';

export const TABS = ['home', 'dogs', 'board', 'me'];
const TAB_LABELS = { home: '홈', dogs: '아이들', board: '게시판', me: '내 정보' };
const TAB_TONE = { home: 'mint', dogs: 'cream', board: 'peach', me: 'gray' };

const USER_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.4" r="3.6"/><path d="M5 20c.8-3.3 3.6-5.2 7-5.2s6.2 1.9 7 5.2"/></svg>';

let appEl = null;
let built = false;
let refs = null;
let views = {};
let currentTab = 'home';
let currentState = authMachine.getState();
let currentCtx = authMachine.getContext();
let booted = false;
let pendingReopen = null;
let pendingWatch = null;
let subOverride = null;

/* ---------- 안드로이드·제스처 뒤로가기 (v3.5 처럼 단계별로 닫는다) ----------
   화면 위에 '뭔가'가 떠 있으면(사진 라이트박스·영상 보기 · 상세·로그인·보호소 안내 오버레이 · 홈이 아닌 탭)
   history 엔트리 1개를 가드로 밀어 둔다. 뒤로가기(popstate)가 오면 가장 위 한 겹만 닫고,
   아직 위에 뭔가 남아 있으면 가드를 다시 민다.
   홈 탭에 아무것도 없을 때는 첫 사용자 입력 뒤에 가드를 밀어 두고, 첫 뒤로가기에는
   '한 번 더 누르면 종료돼요' 토스트를 2초 보여 준다. 그 2초 안에 다시 뒤로가기를 누르면 그대로 앱을 떠난다. */
let navPushed = false;
let navPendingBack = false;
let homeGuardReady = false;      /* 첫 사용자 입력(pointerdown/click) 뒤에만 history 가드를 민다 */
let exitWarnUntil = 0;           /* '한 번 더 누르면 종료돼요' 가 살아 있는 시각(ms) */
let exitToastEl = null;
let exitToastTimer = null;
let homeReguardTimer = null;
const EXIT_WARN_MS = 2000;

function navAnyLayerOpen() {
  try { if (mediaViewer.isOpen()) return true; } catch (e0) { /* 무시 */ }
  try { if (overlayManager.isAnyOpen()) return true; } catch (e1) { /* 무시 */ }
  return currentTab !== 'home';
}

function navPushGuard() {
  if (navPushed || navPendingBack) return;
  try { history.pushState({ v4: 1, guard: 1 }, ''); navPushed = true; } catch (e) { /* 무시 */ }
}

export function syncNavHistory() {
  if (navPendingBack) return;
  if (navAnyLayerOpen()) { navPushGuard(); return; }
  if (homeGuardReady) {
    /* 홈 + 열린 화면 없음: 종료 확인 가드를 유지한다.
       방금 뒤로가기로 가드가 벗겨진 2초 창에서는 다시 밀지 않는다(두 번째 뒤로가기 = 종료). */
    if (!navPushed && Date.now() >= exitWarnUntil) navPushGuard();
    return;
  }
  if (navPushed) {
    navPushed = false;
    navPendingBack = true;
    try { history.back(); } catch (e) { navPendingBack = false; }
  }
}

function navCloseOneLayer() {
  if (mediaViewer.isOpen()) { mediaViewer.close(); return true; }
  if (overlayManager.isAnyOpen()) {
    const stack = overlayManager.getStack();
    if (stack.length) {
      const top = stack[stack.length - 1];
      if (overlayManager.closeOverlay(top, 'back')) return true;
    }
  }
  if (currentTab !== 'home') { setTab('home'); return true; }
  return false;
}

function showExitToast(msg) {
  if (!exitToastEl) {
    exitToastEl = document.createElement('div');
    exitToastEl.id = 'v4-exit-toast';
    exitToastEl.className = 'v4-toast v4-exit-toast';
    exitToastEl.setAttribute('role', 'status');
    document.body.appendChild(exitToastEl);
  }
  exitToastEl.textContent = msg;
  exitToastEl.classList.add('on');
  clearTimeout(exitToastTimer);
  exitToastTimer = setTimeout(function () { exitToastEl.classList.remove('on'); }, EXIT_WARN_MS);
}

function hideExitToast() {
  clearTimeout(exitToastTimer);
  if (exitToastEl) exitToastEl.classList.remove('on');
}

function onNavPopState() {
  if (navPendingBack) {           /* 우리가 가드를 거둔 것 — 닫을 화면은 없다 */
    navPendingBack = false;
    navPushed = false;
    setTimeout(function () { if (navAnyLayerOpen()) syncNavHistory(); }, 0);
    return;
  }
  navPushed = false;              /* 사용자가 뒤로가기 — 가드 엔트리가 벗겨졌다 */
  if (navAnyLayerOpen()) {
    navCloseOneLayer();
    setTimeout(function () { if (navAnyLayerOpen()) syncNavHistory(); }, 0);
    return;
  }
  /* 홈 탭 + 열린 화면 없음 → 종료 확인 */
  const now = Date.now();
  if (exitWarnUntil && now < exitWarnUntil) {
    /* 2초 안의 두 번째 뒤로가기 — 가드를 다시 밀지 않고 브라우저가 앱을 떠나게 둔다 */
    exitWarnUntil = 0;
    clearTimeout(homeReguardTimer);
    hideExitToast();
    return;
  }
  exitWarnUntil = now + EXIT_WARN_MS;
  showExitToast('한 번 더 누르면 종료돼요');
  clearTimeout(homeReguardTimer);
  homeReguardTimer = setTimeout(function () {
    exitWarnUntil = 0;
    if (currentTab === 'home' && !navAnyLayerOpen() && !navPushed && !navPendingBack) navPushGuard();
  }, EXIT_WARN_MS);
}

/* 브라우저 정책상 history 가드는 사용자 입력 뒤에만 밀 수 있다 — 첫 pointerdown/click 에서 한 번 민다 */
function armHomeExitGuard() {
  if (homeGuardReady) return;
  homeGuardReady = true;
  if (!navAnyLayerOpen() && !navPushed && !navPendingBack) navPushGuard();
}

function skeleton() {
  const navBtn = function (tab) {
    return '<button type="button" class="v3-nav-btn v3-tone-' + TAB_TONE[tab] + '" data-tab="' + tab + '" aria-label="' + TAB_LABELS[tab] + '">' + TAB_LABELS[tab] + '</button>';
  };
  return [
    '<section id="v4-screen-loading" class="v4-screen v4-loading" role="status" aria-live="polite">',
    '  <div class="v4-spinner" aria-hidden="true"></div>',
    '  <p class="v4-loading-text">불러오는 중…</p>',
    '</section>',

    '<div id="v4-app" class="v2-app v3-app" hidden>',
    '  <header class="v3-header" id="v3-header">',
    '    <div class="v3-header-row">',
    '      <button type="button" class="v3-brand" id="v3-brand-btn" aria-label="내사바 · 보호소 안내 보기" aria-haspopup="dialog">',
    '        <img class="v3-brand-ico" src="./icons/icon-192.png" alt="" width="24" height="24" decoding="async">',
    '        <span class="v3-brand-text">',
    '          <span class="v3-brand-name">내사바</span>',
    '          <span class="v3-brand-sub">1보호소 · 김포 누산리</span>',
    '        </span>',
    '      </button>',
    '      <button type="button" class="v3-btn v3-tone-mint v3-login-btn" id="v3-login-btn" aria-label="로그인 또는 내 정보">' +
           '<span class="v3-login-ico" aria-hidden="true">' + USER_SVG + '</span><span id="v3-login-label">로그인</span></button>',
    '    </div>',
    '    <div class="v3-stamp" id="v3-stamp">',
    '      <span id="v3-stamp-left" class="v3-stamp-left"></span>',
    '      <span id="v3-stamp-right" class="v3-stamp-right"></span>',
    '    </div>',
    '  </header>',

    '  <div id="v4-reauth" class="v4-reauth v3-reauth" hidden>',
    '    <p class="v4-reauth-text">로그인이 만료됐어요. 다시 로그인하면 기록이 그대로 이어져요.</p>',
    '    <button type="button" id="v4-reauth-btn" class="v3-btn v3-tone-teal">다시 로그인</button>',
    '  </div>',

    '  <main class="v2-main v3-main" id="v2-main">',
    '    <section id="v2-panel-home" class="v2-panel v3-panel" data-tab="home" aria-label="홈"></section>',
    '    <section id="v2-panel-dogs" class="v2-panel v3-panel" data-tab="dogs" aria-label="아이들" hidden></section>',
    '    <section id="v2-panel-board" class="v2-panel v3-panel" data-tab="board" aria-label="게시판" hidden></section>',
    '    <section id="v2-panel-me" class="v2-panel v3-panel" data-tab="me" aria-label="내 정보" hidden></section>',
    '  </main>',

    '  <nav class="v3-nav" id="v2-nav" aria-label="주요 메뉴">',
    '    <div class="v3-nav-inner">' + navBtn('home') + navBtn('dogs') + navBtn('board') + navBtn('me') + '</div>',
    '  </nav>',
    '</div>',
  ].join('\n');
}

export function initShell() {
  if (built) return;
  built = true;
  appEl = document.getElementById('app');
  if (!appEl) return;
  appEl.innerHTML = skeleton();
  const $ = function (id) { return document.getElementById(id); };
  refs = {
    loading: $('v4-screen-loading'),
    app: $('v4-app'),
    brandBtn: $('v3-brand-btn'),
    loginBtn: $('v3-login-btn'),
    loginLabel: $('v3-login-label'),
    reauth: $('v4-reauth'),
    reauthBtn: $('v4-reauth-btn'),
    subLeft: $('v3-stamp-left'),
    subRight: $('v3-stamp-right'),
    panels: { home: $('v2-panel-home'), dogs: $('v2-panel-dogs'), board: $('v2-panel-board'), me: $('v2-panel-me') },
    nav: $('v2-nav'),
  };
  refs.navBtns = Array.prototype.slice.call(refs.nav.querySelectorAll('.v3-nav-btn'));

  refs.nav.addEventListener('click', function (e) {
    const b = e.target.closest('.v3-nav-btn');
    if (!b) return;
    setTab(b.dataset.tab);
  });
  if (refs.brandBtn) refs.brandBtn.addEventListener('click', function () { shelterInfo.open(); });
  refs.loginBtn.addEventListener('click', function () {
    if (currentState === 'LOGGED_IN') setTab('me');
    else if (currentState === 'NEEDS_REAUTH') loginView.open('login', { notice: '다시 로그인해 주세요.' });
    else loginView.open('login');
  });
  refs.reauthBtn.addEventListener('click', function () {
    loginView.open('login', { notice: '다시 로그인해 주세요.' });
  });

  dogDetail.initDogDetail();
  postDetail.initPostDetail();
  shelterInfo.initShelterInfo();

  /* 뒤로가기: 오버레이·미디어 보기가 열리고 닫힐 때마다 history 가드를 맞춘다 */
  overlayManager.setChangeListener(syncNavHistory);
  mediaViewer.setOnChange(syncNavHistory);
  window.addEventListener('popstate', onNavPopState);
  /* 홈 종료 확인 가드는 첫 사용자 입력 뒤에만 밀 수 있다 */
  window.addEventListener('pointerdown', armHomeExitGuard, { passive: true });
  window.addEventListener('click', armHomeExitGuard, { passive: true });

  link.bindHandlers({
    setTab: setTab,
    setSubline: setSubline,
    openDog: openDog,
    openPost: openPost,
    requestLogin: requestLogin,
  });
}

/* main.js 가 각 뷰를 꽂는다: { home, dogs, board, me } */
export function bindViews(v) {
  views = v || {};
  TABS.forEach(function (t) { if (views[t] && typeof views[t].init === 'function') views[t].init(refs.panels[t]); });
  /* 주소로 바로 열기: ?tab=dogs · ?dog=d009 (3D 마당 토스트에서 '피드 보기' 로 들어올 때) */
  let q = null;
  try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
  const startTab = (q && TABS.indexOf(q.get('tab')) >= 0) ? q.get('tab') : 'home';
  currentTab = startTab;
  setTab(startTab);
  if (q && q.get('dog') && views.dogs && typeof views.dogs.focusDog === 'function') {
    try { views.dogs.focusDog(q.get('dog')); } catch (e) { /* 무시 */ }
  }
  if (q && q.get('name') && views.dogs && typeof views.dogs.focusDogByName === 'function') {
    try { views.dogs.focusDogByName(q.get('name')); } catch (e) { /* 무시 */ }
  }
}

export function getPanel(name) { return refs ? refs.panels[name] : null; }
export function getTab() { return currentTab; }

export function setSubline(s) {
  if (!refs) return;
  const o = s || {};
  refs.subLeft.textContent = o.left ? String(o.left) : todayLabel();
  if (o.right !== undefined && o.right !== null) refs.subRight.textContent = String(o.right);
}

export function setTab(name) {
  if (TABS.indexOf(name) < 0) name = 'home';
  currentTab = name;
  if (!refs) return;
  TABS.forEach(function (t) { refs.panels[t].hidden = t !== name; });
  refs.navBtns.forEach(function (b) {
    const on = b.dataset.tab === name;
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  try { window.scrollTo(0, 0); } catch (e) { /* 무시 */ }
  const v = views[name];
  if (v && typeof v.activate === 'function') {
    try { v.activate(); } catch (e) { console.warn('[v4] tab activate error', e); }
  }
  /* 이 탭이 스탬프를 직접 안 채웠으면 기본값(오늘 날짜 · 최근 활동)으로 채운다 */
  if (refs && !refs.subLeft.textContent) refs.subLeft.textContent = todayLabel();
  if (refs && !refs.subRight.textContent) refs.subRight.textContent = '내사바 1보호소';
  try { window.dispatchEvent(new CustomEvent('v4:tab', { detail: { tab: name } })); } catch (e2) {}
  try { syncRoomStickyTop(); } catch (e3) {}
  try { syncNavHistory(); } catch (e4) {}
}

/* 아이들 탭 '방 배치별' 칩 바가 헤더 바로 아래에 붙도록(고정 헤더 높이만큼) CSS 변수를 맞춘다 */
function syncRoomStickyTop() {
  const h = document.getElementById('v3-header');
  if (!h) return;
  document.documentElement.style.setProperty('--v3-head-h', h.offsetHeight + 'px');
}

export function openDog(id) { dogDetail.open(id); }
export function openPost(id) { postDetail.open(id); }

function clearPendingWatch() {
  if (pendingWatch) { clearInterval(pendingWatch); pendingWatch = null; }
}

export function requestLogin(reopen) {
  pendingReopen = reopen || null;
  clearPendingWatch();
  const opts = (reopen && reopen.notice) ? { notice: reopen.notice } : undefined;
  loginView.open('login', opts);
  if (pendingReopen) {
    pendingWatch = setInterval(function () {
      if (authMachine.getState() === 'LOGGED_IN') { clearPendingWatch(); return; }
      if (overlayManager.getStack().indexOf('login') < 0) {
        pendingReopen = null;
        clearPendingWatch();
      }
    }, 250);
  }
}

/* main.js 의 단일 auth 구독에서 불린다. */
export function render(state, ctx) {
  currentState = state;
  currentCtx = ctx || {};
  if (!built || !refs) return;
  appEl.dataset.authState = state;
  refs.loading.hidden = state !== 'LOADING';
  refs.app.hidden = state === 'LOADING';
  if (state === 'LOADING') return;
  try { syncRoomStickyTop(); } catch (e0) {}

  /* 헤더 로그인 버튼: 게스트=로그인 / 로그인=닉네임(내 정보) / 만료=다시 로그인 */
  const logged = state === 'LOGGED_IN' || state === 'NEEDS_REAUTH';
  refs.loginBtn.classList.toggle('is-user', logged);
  if (state === 'LOGGED_IN') {
    const nick = nicknameOf(currentCtx);
    refs.loginLabel.textContent = nick.length > 7 ? nick.slice(0, 7) + '…' : nick;
  } else if (state === 'NEEDS_REAUTH') {
    refs.loginLabel.textContent = '다시 로그인';
  } else {
    refs.loginLabel.textContent = '로그인';
  }
  refs.reauth.hidden = state !== 'NEEDS_REAUTH';

  for (let i = 0; i < TABS.length; i++) {
    const v = views[TABS[i]];
    if (v && typeof v.onAuth === 'function') {
      try { v.onAuth(state, currentCtx); } catch (e) { console.warn('[v4] view onAuth error', e); }
    }
  }
  dogDetail.onAuthChange(state, currentCtx);
  postDetail.onAuthChange(state, currentCtx);

  if (!booted) { booted = true; setTab(currentTab); }

  if (state === 'LOGGED_IN' && pendingReopen) {
    const p = pendingReopen;
    pendingReopen = null;
    clearPendingWatch();
    setTimeout(function () {
      if (p.type === 'dog') dogDetail.open(p.id);
      else if (p.type === 'post') postDetail.open(p.id);
    }, 0);
  }
}

export function currentAuthState() { return currentState; }

export function debugState() {
  return {
    tab: currentTab,
    state: currentState,
    reauthHidden: refs ? refs.reauth.hidden : null,
    online: currentCtx ? currentCtx.online : null,
    navPushed: navPushed,
    navPendingBack: navPendingBack,
    homeGuardReady: homeGuardReady,
    exitWarnUntil: exitWarnUntil,
  };
}

export { esc, relTime, fmtDateTime };
window.addEventListener('resize', function () { try { syncRoomStickyTop(); } catch (e) {} });
