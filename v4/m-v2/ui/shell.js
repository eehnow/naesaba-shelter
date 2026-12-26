/* 내사바 v4 · m-v2 · 앱 셸 (헤더 · 하단 4탭 · 패널 · 오버레이 연결)
   - 인증 상태 구독은 main.js 에서 딱 1번만 한다. 이 모듈은 render(state, ctx) 로만 불린다(1단계 보장).
   - 하단 탭: 홈 · 아이들 · 게시판 · 내 정보 (고정, safe-area 아래 여백, 44px 이상 터치 영역)
   - LOADING 이면 부팅 화면만, GUEST 부터는 4탭 앱이 뜬다. 인증 UI(로그인·로그아웃·재로그인)는 '내 정보' 안에 있다.
   - 오버레이는 1단계 overlayManager 하나만 쓴다(한 번에 하나, 닫으면 inert 해제). */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as loginView from '../../m-v1/ui/loginView.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as link from './link.js';
import * as dogDetail from './dogDetail.js';
import * as postDetail from './postDetail.js';

export const TABS = ['home', 'dogs', 'board', 'me'];
const TAB_LABELS = { home: '홈', dogs: '아이들', board: '게시판', me: '내 정보' };

const ICON = {
  home: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.8V20h13v-9.2"/></svg>',
  dogs: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="9" r="1.9"/><circle cx="12" cy="6.6" r="1.9"/><circle cx="17" cy="9" r="1.9"/><path d="M12 11.2c-3 0-5.5 2.4-5.5 5 0 1.6 1.3 2.6 2.9 2.6 1 0 1.8-.5 2.6-.5s1.6.5 2.6.5c1.6 0 2.9-1 2.9-2.6 0-2.6-2.5-5-5.5-5Z"/></svg>',
  board: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2.6"/><path d="M8 9.6h8M8 13h8M8 16.2h5"/></svg>',
  me: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.4" r="3.6"/><path d="M5 20c.8-3.3 3.6-5.2 7-5.2s6.2 1.9 7 5.2"/></svg>',
};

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

function skeleton() {
  const navBtn = function (tab) {
    return '<button type="button" class="v2-nav-btn" data-tab="' + tab + '" aria-label="' + TAB_LABELS[tab] + '">' +
      '<span class="v2-nav-icon">' + ICON[tab] + '</span>' +
      '<span class="v2-nav-label">' + TAB_LABELS[tab] + '</span>' +
    '</button>';
  };
  return [
    '<section id="v4-screen-loading" class="v4-screen v4-loading" role="status" aria-live="polite">',
    '  <div class="v4-spinner" aria-hidden="true"></div>',
    '  <p class="v4-loading-text">불러오는 중…</p>',
    '</section>',

    '<div id="v4-app" class="v2-app" hidden>',
    '  <header class="v2-header" id="v2-header">',
    '    <div class="v2-header-row">',
    '      <div class="v2-brand">',
    '        <img class="v2-brand-mark" src="./icons/icon-192.png" alt="" width="36" height="36">',
    '        <div class="v2-brand-text">',
    '          <div class="v2-brand-name">내사랑바둑이</div>',
    '          <div class="v2-brand-sub">1보호소 · 김포 누산리</div>',
    '        </div>',
    '      </div>',
    '      <span id="v4-net" class="v4-badge v4-badge-online">온라인</span>',
    '    </div>',
    '    <div class="v2-subline" id="v2-subline">',
    '      <span id="v2-sub-left" class="v2-sub-left"></span>',
    '      <span id="v2-sub-right" class="v2-sub-right"></span>',
    '    </div>',
    '  </header>',

    '  <div id="v4-reauth" class="v4-reauth" hidden>',
    '    <p class="v4-reauth-text">로그인이 만료됐어요. 다시 로그인하면 기록이 그대로 이어져요.</p>',
    '    <button type="button" id="v4-reauth-btn" class="v4-btn v4-btn-primary v4-btn-big">다시 로그인</button>',
    '  </div>',

    '  <main class="v2-main" id="v2-main">',
    '    <section id="v2-panel-home" class="v2-panel" data-tab="home" aria-label="홈"></section>',
    '    <section id="v2-panel-dogs" class="v2-panel" data-tab="dogs" aria-label="아이들" hidden></section>',
    '    <section id="v2-panel-board" class="v2-panel" data-tab="board" aria-label="게시판" hidden></section>',
    '    <section id="v2-panel-me" class="v2-panel" data-tab="me" aria-label="내 정보" hidden></section>',
    '  </main>',

    '  <nav class="v2-nav" id="v2-nav" aria-label="주요 메뉴">',
    '    <div class="v2-nav-inner">',
    navBtn('home') + navBtn('dogs') + navBtn('board') + navBtn('me'),
    '    </div>',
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
    net: $('v4-net'),
    reauth: $('v4-reauth'),
    reauthBtn: $('v4-reauth-btn'),
    subLeft: $('v2-sub-left'),
    subRight: $('v2-sub-right'),
    panels: { home: $('v2-panel-home'), dogs: $('v2-panel-dogs'), board: $('v2-panel-board'), me: $('v2-panel-me') },
    nav: $('v2-nav'),
  };
  refs.navBtns = Array.prototype.slice.call(refs.nav.querySelectorAll('.v2-nav-btn'));

  refs.nav.addEventListener('click', function (e) {
    const b = e.target.closest('.v2-nav-btn');
    if (!b) return;
    setTab(b.dataset.tab);
  });
  refs.reauthBtn.addEventListener('click', function () {
    loginView.open('login', { notice: '다시 로그인해 주세요.' });
  });

  dogDetail.initDogDetail();
  postDetail.initPostDetail();

  link.bindHandlers({
    setTab: setTab,
    setSubline: setSubline,
    openDog: openDog,
    openPost: openPost,
    requestLogin: requestLogin,
  });
}

/* main.js 가 각 뷰를 꽂는다: { home, dogs, board, me } — 각각 init(panelEl) · 선택적 activate() · onAuth(state, ctx) */
export function bindViews(v) {
  views = v || {};
  TABS.forEach(function (t) { if (views[t] && typeof views[t].init === 'function') views[t].init(refs.panels[t]); });
  setTab(currentTab);
}

export function getPanel(name) { return refs ? refs.panels[name] : null; }
export function getTab() { return currentTab; }

export function setSubline(s) {
  if (!refs) return;
  const o = s || {};
  refs.subLeft.textContent = o.left ? String(o.left) : '';
  refs.subRight.textContent = o.right ? String(o.right) : '';
}

const DEFAULT_SUB = {
  home: { left: '', right: '' },
  dogs: { left: '아이들', right: '' },
  board: { left: '게시판', right: '' },
  me: { left: '내 정보', right: '' },
};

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
  if (name !== 'home') setSubline(DEFAULT_SUB[name]);
  try { window.scrollTo(0, 0); } catch (e) { /* 무시 */ }
  const v = views[name];
  if (v && typeof v.activate === 'function') {
    try { v.activate(); } catch (e) { console.warn('[v4] tab activate error', e); }
  }
}

export function openDog(id) { dogDetail.open(id); }
export function openPost(id) { postDetail.open(id); }

function clearPendingWatch() {
  if (pendingWatch) { clearInterval(pendingWatch); pendingWatch = null; }
}

/* 게스트 안내에서 '로그인' 을 누를 때: 로그인 시트를 열고, 로그인되면 보던 상세를 다시 연다.
   시트를 그냥 닫으면 다시 열 예약을 지운다. */
export function requestLogin(reopen) {
  pendingReopen = reopen || null;
  clearPendingWatch();
  const opts = (reopen && reopen.notice) ? { notice: reopen.notice } : undefined;
  loginView.open('login', opts);
  if (pendingReopen) {
    pendingWatch = setInterval(function () {
      if (authMachine.getState() === 'LOGGED_IN') { clearPendingWatch(); return; }
      if (overlayManager.getStack().indexOf('login') < 0) {
        /* 시트가 닫힘(취소) — 다시 열 예약 해제 */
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

  /* 네트워크 배지 (오프라인·지연은 로그아웃 사유가 아니다) */
  const online = currentCtx.online !== false && (typeof navigator === 'undefined' || navigator.onLine !== false);
  refs.net.textContent = online ? '온라인' : '오프라인';
  refs.net.classList.toggle('v4-badge-online', online);
  refs.net.classList.toggle('v4-badge-offline', !online);

  refs.reauth.hidden = state !== 'NEEDS_REAUTH';

  for (let i = 0; i < TABS.length; i++) {
    const v = views[TABS[i]];
    if (v && typeof v.onAuth === 'function') {
      try { v.onAuth(state, currentCtx); } catch (e) { console.warn('[v4] view onAuth error', e); }
    }
  }
  dogDetail.onAuthChange(state, currentCtx);
  postDetail.onAuthChange(state, currentCtx);

  if (!booted) { booted = true; setTab('home'); }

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

/* 테스트·검수용 읽기 전용 창구 */
export function debugState() {
  return {
    tab: currentTab,
    state: currentState,
    reauthHidden: refs ? refs.reauth.hidden : null,
    online: currentCtx ? currentCtx.online : null,
  };
}
