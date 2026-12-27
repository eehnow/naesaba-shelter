/* 내사바 v4 · m-v3 · 앱 셸 (헤더 · 1줄 날짜/활동 스탬프 · 하단 텍스트 4탭 · 오버레이 연결)
   - 헤더: 발바닥 아이콘 + '내사바' / '1보호소 · 김포 누산리' + 오른쪽 '로그인'(로그인하면 닉네임 → 내 정보)
   - 하단 탭: 홈(민트) · 아이들(크림옐로) · 게시판(피치) · 내 정보(화이트그레이) — 텍스트만, v3 입체 버튼
   - 인증 상태 구독은 main.js 에서 딱 1번만 한다. 이 모듈은 render(state, ctx) 로만 불린다. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as loginView from '../../m-v1/ui/loginView.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as link from './link.js';
import * as dogDetail from './dogDetail.js';
import * as postDetail from './postDetail.js';
import * as mediaViewer from './mediaViewer.js';
import { todayLabel, relTime, fmtDateTime, nicknameOf, esc } from '../data/format.js';

export const TABS = ['home', 'dogs', 'board', 'me'];
const TAB_LABELS = { home: '홈', dogs: '아이들', board: '게시판', me: '내 정보' };
const TAB_TONE = { home: 'mint', dogs: 'cream', board: 'peach', me: 'gray' };

const PAW_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">' +
  '<ellipse cx="6.2" cy="9.4" rx="2.1" ry="2.7" transform="rotate(-18 6.2 9.4)"/>' +
  '<ellipse cx="10.2" cy="5.9" rx="2.1" ry="2.8"/>' +
  '<ellipse cx="14.6" cy="6.1" rx="2.1" ry="2.8"/>' +
  '<ellipse cx="18.2" cy="9.9" rx="2.1" ry="2.7" transform="rotate(18 18.2 9.9)"/>' +
  '<path d="M12.3 11.2c-3.1 0-5.9 2.6-5.9 5.6 0 2 1.6 3.4 3.5 3.4 1.1 0 1.7-.5 2.4-.5s1.3.5 2.4.5c1.9 0 3.5-1.4 3.5-3.4 0-3-2.8-5.6-5.9-5.6Z"/></svg>';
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
   화면 위에 '뭔가'가 떠 있으면(사진 라이트박스·영상 보기 · 상세·로그인 오버레이 · 홈이 아닌 탭)
   history 엔트리 1개를 가드로 밀어 둔다. 뒤로가기(popstate)가 오면 가장 위 한 겹만 닫고,
   아직 위에 뭔가 남아 있으면 가드를 다시 민다. 아무것도 없으면 원래대로 앱을 떠난다. */
let navPushed = false;
let navPendingBack = false;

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

function onNavPopState() {
  if (navPendingBack) {           /* 우리가 가드를 거둔 것 — 닫을 화면은 없다 */
    navPendingBack = false;
    navPushed = false;
    setTimeout(function () { if (navAnyLayerOpen()) syncNavHistory(); }, 0);
    return;
  }
  navPushed = false;              /* 사용자가 뒤로가기 — 가드 엔트리가 벗겨졌다 */
  navCloseOneLayer();
  setTimeout(function () { if (!navPendingBack && navAnyLayerOpen()) syncNavHistory(); }, 0);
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
    '      <div class="v3-brand">',
    '        <span class="v3-brand-paw" aria-hidden="true">' + PAW_SVG + '</span>',
    '        <div class="v3-brand-text">',
    '          <div class="v3-brand-name">내사바</div>',
    '          <div class="v3-brand-sub">1보호소 · 김포 누산리</div>',
    '        </div>',
    '      </div>',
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

  /* 뒤로가기: 오버레이·미디어 보기가 열리고 닫힐 때마다 history 가드를 맞춘다 */
  overlayManager.setChangeListener(syncNavHistory);
  mediaViewer.setOnChange(syncNavHistory);
  window.addEventListener('popstate', onNavPopState);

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
  };
}

export { esc, relTime, fmtDateTime };
window.addEventListener('resize', function () { try { syncRoomStickyTop(); } catch (e) {} });
