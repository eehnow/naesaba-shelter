/* 내사바 v4 · m-v3 · 앱 셸 (헤더 · 1줄 날짜/활동 스탬프 · 하단 텍스트 4탭 · 오버레이 연결)
   - 헤더: 앱 아이콘(icon-192.png) + '내사바' / '1보호소 · 누산리' (1줄 고정 · v4.20 → v4.22 문구 변경) — 누르면 보호소 안내 시트가 열린다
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
import * as search from './search.js';
import * as notif from './notif.js';
import * as exp from '../data/exp.js';
import { todayLabel, relTime, fmtDateTime, nicknameOf, esc } from '../data/format.js';

export const TABS = ['home', 'dogs', 'board', 'me'];
const TAB_LABELS = { home: '홈', dogs: '아이들', board: '게시판', me: '내 정보' };
const TAB_TONE = { home: 'mint', dogs: 'cream', board: 'peach', me: 'gray' };

/* v4.15(38번): 탭 위치 유지 새로고침 — location.hash(#dogs …) + sessionStorage 에 지금 탭을 기록한다 */
const TAB_KEY = 'naesaba_v4_tab';
/* v4.15(32번): 헤더 아바타 바스트샷 — world3d-v4 가 localStorage 에 저장한 아바타(gender/outfit)를 읽는다 */
const WORLD_ST_KEY = 'naesaba-v4-world-state';
const APP_ICON = './icons/icon-192.png';
const AVATAR_OUTFITS = {
  f: ['hoodie_skyblue', 'coverall', 'volunteer_vest'],
  m: ['hoodie_skyblue', 'coverall', 'overalls_tee', 'shorts_tee'],
};

const USER_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.4" r="3.6"/><path d="M5 20c.8-3.3 3.6-5.2 7-5.2s6.2 1.9 7 5.2"/></svg>';
/* v4.19(90번) 미니멀 헤더 — 버튼 박스·테두리 없이 선 아이콘만(돋보기 → 종 → [Lv.N] 민트칩 + 닉네임) */
const SEARCH_LINE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.6"/><path d="M16 16l4.2 4.2"/></svg>';
const BELL_LINE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 16.2V11a5.8 5.8 0 0 1 11.6 0v5.2l1.6 2H4.6l1.6-2Z"/><path d="M10 20.2a2.2 2.2 0 0 0 4 0"/></svg>';
/* v4.23b: 상단 공유 아이콘 ② 네모 위 화살표(아이폰 스타일 미니멀 — 열린 네모 상자 위로 올라가는 화살표 · 돋보기·종과 같은 22px·stroke 2.1) */
const SHARE_LINE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.6 10.2H6.4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h11.2a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2.2"/><path d="M12 15.2V4.5"/><path d="M8.35 8.15 12 4.5l3.65 3.65"/></svg>';
let pendingDeep = null;   /* v4.19(88번): ?dog= / ?post= 공유 딥링크 — 로그인/게스트 복원이 끝나면 그 화면을 바로 연다 */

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

/* ---------- 안드로이드·제스처 뒤로가기 (v4.24: 가드 엔트리 하나 + forward 로 다시 세우기) ----------
   왜 바꿨나: v4.11 방식은 화면이 한 겹 열릴 때마다 history.pushState 로 엔트리를 하나씩 밀었다.
   크롬은 '사용자 입력 한 번에 엔트리 하나'만 정상으로 보고, 그 밖에 민 엔트리(한 번의 탭에 두 칸,
   popstate 처리 중에 다시 민 칸, 앱을 열자마자 민 칸)는 뒤로가기에서 건너뛴다(history manipulation intervention).
   그렇게 건너뛰다 맨 앞 엔트리까지 넘어가면 확인 없이 앱이 바로 꺼졌다 — 게시판·아이 피드에서 사진을 보다
   뒤로가기를 여러 번 누를 때 '가끔 앱이 그냥 꺼지는' 원인.
   지금 방식:
   - history 는 늘 [base(p=0)] + [가드(p=1)] 두 칸뿐이다. 화면을 열고 닫아도 history 는 건드리지 않는다.
   - 가드는 사용자 탭(click) 안에서만, 그리고 가드가 없을 때만 딱 한 번 민다.
   - 뒤로가기 → 가드에서 base 로 내려온다(popstate) → 화면을 한 겹 닫는다
     (순서 고정: 영상·사진 보기 → 게시글 상세·팝업 → 탭(게시판 등) → 홈) →
     바로 앞에 남아 있는 가드로 history.forward() — 새 엔트리를 밀지 않으니 크롬이 건너뛸 칸이 생기지 않는다.
   - 홈에서 뒤로가기 (v4.23b 그대로 — 보통 앱처럼 두 번 누르면 닫기 · 확인 시트 없음):
       · 1번째 → 아래 한 줄 스낵바 '종료하려면 다시 누르세요' 만 띄우고 머문다(가드를 forward 로 다시 세운다)
       · 2초 안에 2번째 → 바로 나간다 (standalone/PWA·opener 창은 window.close() 먼저 → 아니면 history.back())
       · 2초가 지나면 타이머가 풀려 다음 뒤로가기에 토스트가 다시 뜬다
       · 카카오톡 인앱 브라우저는 뒤로가기로 못 나가니 → '왼쪽 위 × 버튼으로 닫아 주세요' 한 줄만 한 번
   - 예전 버전이 남긴 더 깊은 엔트리(p=2+)에 서 있어도 그대로 한 겹씩 닫는다. */
let navPos = 0;             /* 지금 서 있는 history 엔트리: 0 = base, 1+ = 가드 */
let retapCount = 0;         /* v4.12: 같은 탭을 한 번 더 누른 횟수(맨 위 스크롤 + 경량 재조회) */
let navSeq = 0;
let reconciling = false;    /* popstate 에서 화면을 닫는 중 — syncNavHistory 가 history 를 건드리지 않게 */
let navSyncQueued = false;
let guardAhead = false;     /* base 에 서 있고, 바로 앞(forward)에 우리 가드가 남아 있다 */
let rearmPending = false;   /* history.forward() 로 가드에 돌아가는 중 — 그 popstate 는 우리 것 */
let rearmTimer = null;
/* v4.23b: 뒤로가기 두 번으로 앱 닫기 — 확인 시트·안내 상자 없음(팝업 0개) */
const EXIT_ARM_MS = 2000;     /* 1번 뒤로가기 뒤 이 시간(2초) 안에 한 번 더 → 나간다 */
let exitArmedUntil = 0;
let exitBusy = false;         /* 나가는 중 — 가드를 다시 세우거나 토스트를 또 띄우지 않는다 */
let exitLeft = false;         /* pagehide 가 떴다 = 실제로 화면을 떠났다 */
let kakaoGuideShown = false;
/* v4.18(91번): 엔트리마다 URL 해시(#dogs …)를 물고 있어서, 뒤로가기·forward 로 엔트리를 오갈 때
   브라우저가 hashchange 를 쏜다. 그 hashchange 가 탭을 되돌리지 않게 잠깐 막고, 현재 탭 해시로 replaceState 로 맞춘다. */
let hashSuppressUntil = 0;

function navLayerDepth() {
  let d = 0;
  if (currentTab !== 'home') d += 1;
  try { d += overlayManager.getStack().length; } catch (e0) { /* 무시 */ }
  try { if (mediaViewer.isOpen()) d += 1; } catch (e1) { /* 무시 */ }
  return d;
}

function navPosOf(state) {
  if (state && typeof state === 'object' && state.v4 === 1 && typeof state.p === 'number' && state.p >= 1) return state.p;
  return 0;
}

function navUrlForTab() {
  try {
    const curHash = String(location.hash || '');
    const bare = curHash.replace(/^#/, '');
    if (curHash && TABS.indexOf(bare) < 0) return undefined;   /* OAuth 토큰·오류 해시(#access_token=…)는 건드리지 않는다 */
    return location.pathname + location.search + '#' + currentTab;
  } catch (e) { return undefined; }
}

/* 가드 엔트리를 새로 민다 — 사용자 탭(click) 안에서만 부른다 */
function navPushGuard() {
  try {
    const st = { v4: 1, k: 'g', p: 1, s: ++navSeq };
    const u = navUrlForTab();
    if (u) history.pushState(st, '', u);
    else history.pushState(st, '');
    navPos = 1;
    guardAhead = false;
  } catch (e) { /* 무시 */ }
}

/* base 에 내려왔을 때 바로 앞에 남아 있는 가드로 forward — 새 엔트리를 밀지 않는다.
   forward 할 가드가 없으면(또는 forward 가 먹히지 않으면) 다음 사용자 탭에서 새로 민다. */
function rearmGuard() {
  if (exitBusy || navPos >= 1 || rearmPending || !guardAhead) return;
  rearmPending = true;
  hashSuppressUntil = Math.max(hashSuppressUntil, Date.now() + 800);   /* forward 가 부르는 hashchange 는 탭 전환이 아니다 */
  try { history.forward(); } catch (e) { rearmPending = false; guardAhead = false; return; }
  if (rearmTimer) clearTimeout(rearmTimer);
  rearmTimer = setTimeout(function () {
    rearmTimer = null;
    if (!rearmPending) return;
    rearmPending = false;
    guardAhead = false;   /* 앞에 가드가 없었다 — 다음 탭에서 새로 민다 */
  }, 900);
}

function navFlush() {
  if (reconciling || exitBusy || !refs) return;
  if (navPos === 0) rearmGuard();
}

export function syncNavHistory() {
  if (reconciling || navSyncQueued) return;
  navSyncQueued = true;
  Promise.resolve().then(function () { navSyncQueued = false; navFlush(); });
}

function navCloseOneLayer() {
  if (mediaViewer.isOpen()) { mediaViewer.close(); return true; }
  try {
    if (overlayManager.isAnyOpen() && overlayManager.closeTopOverlay('back')) return true;
  } catch (e0) { /* 무시 */ }
  if (currentTab !== 'home') { setTab('home'); return true; }
  return false;
}

/* ---------- v4.23b: 홈에서 뒤로가기 = 두 번 누르면 앱 닫기 (보통 앱·쿠팡처럼) · 확인 시트 없음 ----------
   · 1번째: 아래 한 줄 스낵바 '종료하려면 다시 누르세요' 만 띄우고 머문다(가드를 history.forward() 로 다시 세운다 — 새 엔트리 push 없음).
   · 2초 안에 2번째: 바로 나간다 — standalone/PWA·opener 창은 window.close() 먼저, 아니면 history.back().
   · 2초가 지나면 저절로 풀려 다음 뒤로가기에는 토스트가 다시 뜬다.
   · 카카오톡 인앱 브라우저: 뒤로가기로는 못 나가니 한 줄 스낵바 '왼쪽 위 × 버튼으로 닫아 주세요' 만 한 번. */
function isStandalonePwa() {
  try {
    if (navigator.standalone === true) return true;   /* iOS 홈 화면 앱 */
    if (window.matchMedia && (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches
    )) return true;
  } catch (e0) { /* 무시 */ }
  return false;
}

/* 앱 밖으로 나가는 길 — standalone/PWA·opener 창은 window.close() 먼저, 아니면(안 닫히면) history.back() */
function leaveApp() {
  if (exitBusy) return;
  exitBusy = true;
  exitArmedUntil = 0;
  let canClose = false;
  try { canClose = !!window.opener; } catch (e0) { canClose = false; }
  if (!canClose) { try { canClose = isStandalonePwa(); } catch (e1) { canClose = false; } }
  if (canClose) {
    try { window.close(); } catch (e2) { /* 무시 */ }
    let closed = false;
    try { closed = !!window.closed; } catch (e3) { closed = false; }
    if (closed) return;
  }
  try { history.back(); } catch (e4) { /* 무시 */ }
  /* 브라우저가 막아 아직 이 화면에 남아 있으면(일반 데스크톱 탭 등) 잠시 뒤 상태만 풀어 앱을 그대로 쓸 수 있게 한다(팝업·재시도 없음) */
  setTimeout(function () {
    if (exitLeft) return;
    exitBusy = false;
    exitArmedUntil = 0;
  }, 600);
}

function onHomeBack() {
  /* 카카오톡 인앱 브라우저 — 뒤로가기로는 못 나간다: 한 줄 안내만 한 번, 가드는 다시 세워 앱은 그대로 쓴다 */
  if (isKakaoInApp()) {
    if (!kakaoGuideShown) { kakaoGuideShown = true; showShellToast('왼쪽 위 × 버튼으로 닫아 주세요', 2000); }
    rearmGuard();
    return;
  }
  const now = Date.now();
  if (exitArmedUntil && now <= exitArmedUntil) {   /* 2초 안에 한 번 더 → 바로 나간다 */
    leaveApp();
    return;
  }
  exitArmedUntil = now + EXIT_ARM_MS;
  showShellToast('종료하려면 다시 누르세요', EXIT_ARM_MS);
  rearmGuard();
}

/* ---------- v4.23b: 카카오톡 인앱 브라우저 → 외부 브라우저로 자동 이동 (한 세션에 한 번) ----------
   - UA 에 KAKAOTALK 이 있으면 앱을 열자마자 kakaotalk://web/openExternal?url=<지금 주소> 로 외부 브라우저를 연다.
   - sessionStorage 한 번 가드(naesaba_v4_kakao_ext_once)로 막혀도 다시 부르지 않는다(무한 반복 방지).
   - 저장소가 막힌 환경에서도 이번 페이지 수명에서는 딱 한 번만 시도한다. */
const KAKAO_ONCE_KEY = 'naesaba_v4_kakao_ext_once';
let kakaoRedirect = { detected: false, tried: false, blocked: false, url: '' };
let kakaoMemTried = false;

export function isKakaoInApp() {
  try { return /KAKAOTALK/i.test(String((typeof navigator !== 'undefined' && navigator.userAgent) || '')); }
  catch (e0) { return false; }
}

export function kakaoAutoOpenExternal() {
  kakaoRedirect = { detected: isKakaoInApp(), tried: false, blocked: false, url: '' };
  if (!kakaoRedirect.detected) return false;
  let already = false;
  try {
    already = !!sessionStorage.getItem(KAKAO_ONCE_KEY);
    if (!already) sessionStorage.setItem(KAKAO_ONCE_KEY, String(Date.now()));
  } catch (e1) {
    already = kakaoMemTried;   /* 저장소가 막히면 이번 페이지 수명에서 딱 한 번만 */
  }
  if (already) { kakaoRedirect.blocked = true; return false; }
  kakaoMemTried = true;
  const target = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
  kakaoRedirect.tried = true;
  kakaoRedirect.url = target;
  try { location.href = target; } catch (e2) { /* 무시 */ }
  return true;
}

function onNavPopState(ev) {
  if (exitBusy || exitLeft) return;   /* v4.22: 종료 시도(history.back) 중 도착한 popstate 로 화면을 다시 열지 않는다 */
  const st = (ev && ev.state !== undefined) ? ev.state : history.state;
  hashSuppressUntil = Math.max(hashSuppressUntil, Date.now() + 400);   /* popstate 뒤따라오는 내부 hashchange 는 무시 */
  /* v4.15(38번): 브라우저가 주소 해시(#dogs …)로 새 엔트리를 만든 외부 이동 — 뒤로가기로 닫지 않고 그 탭으로 간다 */
  if ((!st || typeof st !== 'object' || st.v4 !== 1)) {
    const ht = readHashTab();
    if (ht) {
      if (currentTab !== ht) setTab(ht);
      navPos = 0;
      guardAhead = false;   /* 가드는 다음 탭에서 새로 민다 */
      rearmPending = false;
      return;
    }
  }
  const targetP = navPosOf(st);

  /* 우리 forward() 가 가드로 돌아왔다 — 화면은 그대로, 가드 URL 만 지금 탭에 맞춘다 */
  if (rearmPending && targetP >= 1) {
    rearmPending = false;
    if (rearmTimer) { clearTimeout(rearmTimer); rearmTimer = null; }
    navPos = targetP;
    guardAhead = false;
    try { syncTabUrl(currentTab); } catch (e0) { /* 무시 */ }
    return;
  }
  /* 앞으로 가기(사용자) — 화면은 그대로 두고 자리만 기록한다 */
  if (targetP >= navPos) {
    navPos = targetP;
    if (targetP >= 1) guardAhead = false;
    try { syncTabUrl(currentTab); } catch (e1) { /* 무시 */ }
    return;
  }

  /* 뒤로 한 칸 */
  const from = navPos;
  navPos = targetP;
  if (targetP === 0) guardAhead = from >= 1;   /* 방금 서 있던 가드가 바로 앞에 남아 있다 */
  let closed = false;
  reconciling = true;
  try { closed = navCloseOneLayer(); } finally { reconciling = false; }
  if (closed) {
    try { syncTabUrl(currentTab); } catch (e2) { /* 무시 */ }
    rearmGuard();
    return;
  }
  if (targetP >= 1) return;   /* 예전 버전이 남긴 깊은 엔트리 — 아직 뒤에 가드가 있다 */
  /* 홈 + 열린 화면 없음 → 뒤로가기 두 번으로 앱 닫기 (확인 시트 없음) */
  onHomeBack();
}

/* 사용자 탭(click)마다: 가드가 없으면 그 탭 안에서 딱 한 칸 민다(입력이 있는 엔트리 — 크롬이 건너뛰지 않는다).
   capture 로 먼저 받아 손가락 탭(touch)에서도 사용자 입력으로 인정된다(pointerdown 은 터치에서 입력 인정이 안 됨). */
function onUserTapForGuard() {
  if (exitBusy || !refs || navPos >= 1) return;
  if (guardAhead || rearmPending) { rearmGuard(); return; }
  navPushGuard();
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
    '        <span class="v3-avatar-wrap" id="v3-avatar-wrap">',
    '          <button type="button" class="v3-brand-ico-btn" id="v3-brand-ico-btn" aria-label="내 정보 · 내 아바타 보기" aria-haspopup="dialog">',
    '            <img class="v3-brand-ico" id="v3-brand-ico" src="./icons/icon-192.png" alt="" width="24" height="24" decoding="async">',
    '          </button>',
    '          <span class="v3-lv-chip" id="v3-lv-chip" hidden>Lv.1</span>',
    '        </span>',
    '        <button type="button" class="v3-brand-text-btn" id="v3-brand-btn" aria-label="내사바 · 홈으로">',
    '          <span class="v3-brand-text">',
    '            <span class="v3-brand-name">내사바</span>',
    '            <span class="v3-brand-sub">1보호소 · 누산리</span>',
    '          </span>',
    '        </button>',
    '      </div>',
    '      <div class="v3-header-right">',
    '        <button type="button" class="v3-ico-btn" id="v3-search-btn" aria-label="검색" aria-haspopup="dialog">' + SEARCH_LINE_SVG + '</button>',
    '        <button type="button" class="v3-ico-btn v3-bell-btn" id="v3-bell-btn" aria-label="알림" aria-haspopup="dialog" hidden>' + BELL_LINE_SVG + '<span class="v3-bell-dot" id="v3-bell-dot" hidden aria-hidden="true"></span></button>',
    '        <button type="button" class="v3-ico-btn v3-share-top-btn" id="v3-share-btn" aria-label="공유">' + SHARE_LINE_SVG + '</button>',
    '        <button type="button" class="v3-user-btn" id="v3-login-btn" aria-label="로그인 또는 내 정보">' +
           '<span id="v3-login-label" class="v3-user-name">로그인</span></button>',
    '      </div>',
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
  kakaoAutoOpenExternal();   /* v4.23b: 카카오톡 인앱 브라우저면 외부 브라우저로 한 번만 자동 이동 */
  appEl = document.getElementById('app');
  if (!appEl) return;
  appEl.innerHTML = skeleton();
  const $ = function (id) { return document.getElementById(id); };
  refs = {
    loading: $('v4-screen-loading'),
    app: $('v4-app'),
    brandBtn: $('v3-brand-btn'),
    brandIcoBtn: $('v3-brand-ico-btn'),
    brandIco: $('v3-brand-ico'),
    searchBtn: $('v3-search-btn'),
    bellBtn: $('v3-bell-btn'),
    bellDot: $('v3-bell-dot'),
    shareBtn: $('v3-share-btn'),
    lvChip: $('v3-lv-chip'),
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
    const name = b.dataset.tab;
    /* v4.12: 이미 열려 있는 같은 탭을 한 번 더 누르면 → 맨 위로 부드럽게 + 이 탭만 가볍게 최신으로 */
    if (name === currentTab) { retapTab(name); return; }
    setTab(name);
  });
  if (refs.brandBtn) refs.brandBtn.addEventListener('click', function () { if (currentTab === 'home') { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} } else setTab('home'); });
  /* v4.15(32번): 헤더 왼쪽 아이콘 — 로그인하면 본인 아바타 바스트샷(탭 → 내 정보), 로그인 전엔 앱 아이콘(탭 → 보호소 안내) */
  if (refs.brandIcoBtn) refs.brandIcoBtn.addEventListener('click', function (ev) {
    try { ev.preventDefault(); ev.stopPropagation(); } catch (e0) {}
    var stNow = currentState; try { stNow = authMachine.getState() || currentState; } catch (e1) {}
    if (stNow === 'LOGGED_IN') setTab('me');
    else if (stNow === 'NEEDS_REAUTH') loginView.open('login', { notice: '다시 로그인해 주세요.' });
    else loginView.open('login');
  });
  var _avWrap = document.getElementById('v3-avatar-wrap');
  if (_avWrap) _avWrap.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#v3-brand-ico-btn')) return; if (refs.brandIcoBtn) refs.brandIcoBtn.click(); });
  /* 아바타 이미지를 못 불러오면 앱 아이콘으로 폴백 */
  if (refs.brandIco) refs.brandIco.addEventListener('error', function () {
    if (refs.brandIco.getAttribute('src') !== APP_ICON) {
      refs.brandIco.setAttribute('src', APP_ICON);
      refs.brandIco.setAttribute('width', '24'); refs.brandIco.setAttribute('height', '24');
      if (refs.brandIcoBtn) { refs.brandIcoBtn.classList.remove('is-avatar'); refs.brandIcoBtn.setAttribute('data-avatar', ''); }
    }
  });
  window.addEventListener('visibilitychange', function () { if (!document.hidden) syncBrandAvatar(); });
  window.addEventListener('focus', function () { syncBrandAvatar(); });
  window.addEventListener('storage', function (e) { if (!e || e.key === WORLD_ST_KEY || e.key === null) syncBrandAvatar(); });
  /* v4.20: 내 정보 [여 | 남] 토글 → 헤더 아바타 즉시 갱신 */
  window.addEventListener('v4:avatar', function () { syncBrandAvatar(); });
  /* v4.15(38번): 주소 해시가 바뀌면(뒤로가기·직접 입력) 그 탭으로 */
  window.addEventListener('hashchange', function () {
    if (Date.now() < hashSuppressUntil) return;   /* v4.18(91번): 우리 뒤로가기·forward 가 부른 hashchange — 탭을 되돌리지 않는다 */
    const h = readHashTab();
    if (h && h !== currentTab) setTab(h);
  });
  /* v4.14(27번): 헤더 돋보기 — 앱 전체 통합 검색(아이들·게시글·댓글 · 초성 · 메모리 검색) */
  if (refs.searchBtn) refs.searchBtn.addEventListener('click', function () { search.open(); });
  /* v4.19(90번): 알림 종 — 탭하면 유저용 알림 시트(폴링 0회 · 앱 열 때/복귀 때만 조회) */
  if (refs.bellBtn) refs.bellBtn.addEventListener('click', function () { notif.open(); });
  /* v4.23b: 상단 공유 — navigator.share → 미지원/실패(취소 제외) 시 링크 복사 + 토스트 */
  if (refs.shareBtn) refs.shareBtn.addEventListener('click', function () { shareFromHeader(); });
  window.addEventListener('v4:exp', function () { syncHeaderLevel(); });
  /* v4.23: 종 빨간 점 = 내 활동 알림 + 아직 안 본 업데이트 소식 (bellUnread) */
  window.addEventListener('v4:notif', function (e) {
    const d = e && e.detail ? e.detail : null;
    syncBellDot(d ? (d.bellUnread !== undefined ? d.bellUnread : d.unread) : 0);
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
  shelterInfo.initShelterInfo();
  search.initSearch();
  notif.initNotif();

  /* 뒤로가기: 오버레이·미디어 보기가 열리고 닫힐 때마다 history 엔트리를 맞춘다 */
  navPos = navPosOf(history.state);   /* 새로고침으로 돌아왔으면 지금 서 있는 자리를 그대로 읽는다 */
  overlayManager.setChangeListener(syncNavHistory);
  mediaViewer.setOnChange(syncNavHistory);
  window.addEventListener('popstate', onNavPopState);
  /* v4.22: 종료 시도 중 앱 밖으로 나가는 순간(pagehide) / bfcache 로 되돌아온 순간(pageshow) 정리 */
  window.addEventListener('pagehide', function () { exitLeft = true; });
  window.addEventListener('pageshow', function (ev) {
    if (ev && ev.persisted) {   /* bfcache 로 되돌아옴 — 지금 서 있는 자리를 다시 읽는다 */
      navPos = navPosOf(history.state);
      guardAhead = false;
      rearmPending = false;
    }
    if (!exitLeft) return;
    exitLeft = false;
    exitBusy = false;
    exitArmedUntil = 0;
  });
  /* 뒤로가기 가드는 사용자 탭(click) 안에서만 민다 */
  window.addEventListener('click', onUserTapForGuard, { capture: true, passive: true });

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
  /* 주소로 바로 열기: ?tab=dogs · ?dog=d009 (산책 화면 토스트에서 '피드 보기' 로 들어올 때)
     v4.15(38번): 새로고침해도 그 자리 탭 그대로 — ?tab= → location.hash → sessionStorage 순서로 고른다 */
  let q = null;
  try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
  const qTab = (q && TABS.indexOf(q.get('tab')) >= 0) ? q.get('tab') : '';
  let startTab = qTab || readHashTab() || readStoredTab() || 'home';
  currentTab = startTab;
  /* v4.18(91번): 맨 처음 엔트리(base)에 v4 표식을 남긴다 — 상태가 null 인 엔트리를 '외부 해시 이동'으로
     오해해 뒤로가기(홈 종료 확인)가 엉뚝하게 타는 일을 막는다 */
  try {
    if (!(history.state && typeof history.state === 'object' && history.state.v4 === 1)) {
      history.replaceState({ v4: 1, k: 'b', p: 0, s: ++navSeq }, '');
    }
  } catch (eBase) { /* 무시 */ }
  /* v4.19(88번): 공유 딥링크 — ?dog=d009 / ?post=<id> 는 그 아이·글을 바로 연다(비로그인도 열람).
     ?tab=dogs&name=마송(산책 화면 '피드 보기')은 예전처럼 그 카드로 이동한다. */
  const qDog = q ? String(q.get('dog') || '').trim() : '';
  const qPost = q ? String(q.get('post') || '').trim() : '';
  if (!qTab && qDog) startTab = 'dogs';
  else if (!qTab && qPost) startTab = 'board';
  setTab(startTab);
  if (!qTab && qDog) pendingDeep = { kind: 'dog', id: qDog };
  else if (!qTab && qPost) pendingDeep = { kind: 'post', id: qPost };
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
  syncTabUrl(name);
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

/* ---------- v4.15(38번): 탭 위치 유지 새로고침 ---------- */
function readStoredTab() {
  try { const t = sessionStorage.getItem(TAB_KEY) || ''; return TABS.indexOf(t) >= 0 ? t : ''; } catch (e) { return ''; }
}
function readHashTab() {
  const h = String((typeof location !== 'undefined' && location.hash) || '').replace(/^#/, '').trim();
  return TABS.indexOf(h) >= 0 ? h : '';
}
function syncTabUrl(name) {
  try { sessionStorage.setItem(TAB_KEY, name); } catch (e) { /* 무시 */ }
  try {
    const curHash = String(location.hash || '');
    const bare = curHash.replace(/^#/, '');
    if (curHash && TABS.indexOf(bare) < 0) return;   /* OAuth 토큰·오류 해시(#access_token=…)는 건드리지 않는다 */
    const want = '#' + name;
    if (curHash === want) return;
    history.replaceState(history.state, '', location.pathname + location.search + want);
  } catch (e2) { /* 무시 */ }
}

/* ---------- v4.15(32번) → v4.20: 헤더 아바타 — 2D 모델 포즈 시안(thumbs_pose) 바스트 크롭 · [여|남] 토글 연동 ---------- */
export function avatarInfo(state, ctx) {
  const st = state || currentState;
  if (st !== 'LOGGED_IN') return null;
  const c = ctx || currentCtx || {};
  const prof = c.profile || null;
  if (!prof && !c.user && !(c.session && c.session.user)) return null;   /* 아바타를 알 수 없으면 앱 아이콘 폴백 */
  let gender = '', outfit = '';
  try {
    const raw = localStorage.getItem(WORLD_ST_KEY);
    const o = raw ? JSON.parse(raw) : null;
    const av = o && o.avatar;
    if (av && (av.gender === 'm' || av.gender === 'f')) {
      gender = av.gender;
      if (av.outfit) outfit = String(av.outfit);
    }
  } catch (e) { /* 무시 */ }
  if (!gender) gender = (String((prof && prof.avatar_base) || '').toLowerCase() === 'boy') ? 'm' : 'f';
  const list = AVATAR_OUTFITS[gender] || AVATAR_OUTFITS.f;
  if (list.indexOf(outfit) < 0) outfit = 'hoodie_skyblue';
  return { gender: gender, outfit: outfit, src: './assets/thumbs_pose/' + gender + '_' + outfit + '.webp' };
}

function syncBrandAvatar() {
  if (!refs || !refs.brandIco) return;
  const info = (currentState === 'LOGGED_IN') ? avatarInfo(currentState, currentCtx) : null;
  const url = info ? info.src : APP_ICON;
  if (refs.brandIco.getAttribute('src') !== url) refs.brandIco.setAttribute('src', url);
  const px = info ? '40' : '24';
  if (refs.brandIco.getAttribute('width') !== px) refs.brandIco.setAttribute('width', px);
  if (refs.brandIco.getAttribute('height') !== px) refs.brandIco.setAttribute('height', px);
  if (refs.brandIcoBtn) {
    refs.brandIcoBtn.classList.toggle('is-avatar', !!info);
    refs.brandIcoBtn.setAttribute('aria-label', info ? '내 정보 · 내 아바타 보기' : '보호소 안내 보기');
    refs.brandIcoBtn.setAttribute('data-avatar', info ? (info.gender + '_' + info.outfit) : '');
  }
}

/* 아이들 탭 '방 배치별' 칩 바가 헤더 바로 아래에 붙도록(고정 헤더 높이만큼) CSS 변수를 맞춘다 */
function syncRoomStickyTop() {
  const h = document.getElementById('v3-header');
  if (!h) return;
  document.documentElement.style.setProperty('--v3-head-h', h.offsetHeight + 'px');
}

export function openDog(id) { dogDetail.open(id); }
export function openPost(id) { postDetail.open(id); }

/* v4.12: 같은 탭 재탭 — 페이지를 통째로 새로고침하지 않고(약 1~25KB 조회) 보던 화면은 그대로 둔 채
   ① 맨 위로 부드럽게 스크롤 ② 그 탭의 최신 글·피드만 다시 받는다. */
export function retapTab(name) {
  if (TABS.indexOf(name) < 0) name = currentTab;
  if (!refs || name !== currentTab) return false;
  retapCount += 1;
  try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e0) { try { window.scrollTo(0, 0); } catch (e1) { /* 무시 */ } }
  const v = views[name];
  let job = null;
  try { job = (v && typeof v.refresh === 'function') ? v.refresh() : null; } catch (e2) { job = null; }
  Promise.resolve(job).then(function () {
    showShellToast('최신 소식으로 새로고침했어요');
  }).catch(function () {
    showShellToast('새로고침하지 못했어요. 잠시 후 다시 시도해 주세요.');
  });
  return true;
}

function showShellToast(msg, ms) {
  let t = document.getElementById('v4-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'v4-toast'; t.className = 'v4-toast'; t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(showShellToast._t);
  showShellToast._t = setTimeout(function () { t.classList.remove('on'); }, (typeof ms === 'number' && ms > 0) ? ms : 1800);
}

/* ---------- v4.23b: 상단 공유 아이콘(② 네모 위 화살표) ----------
   - 탭 → navigator.share({ title:'내사랑바둑이', text:'내사랑바둑이 보호소와 아이들을 만나 보세요!', url })
   - ?dog= / ?post= 깊은 링크를 보고 있으면 지금 주소(해시만 뺀 주소), 아니면 깨끗한 기본 주소
   - 미지원·실패(사용자가 공유창을 닫은 AbortError 는 복사하지 않는다) → 클립보드 복사(textarea 폴백) + '공유 링크를 복사했어요!' 토스트 */
const CANONICAL_SHARE_URL = 'https://naesaba.com/v4/';
const SHARE_TITLE = '내사랑바둑이';
const SHARE_TEXT = '내사랑바둑이 보호소와 아이들을 만나 보세요!';
let lastShare = null;

export function headerShareUrl() {
  try {
    const q = new URLSearchParams(location.search);
    const dog = String(q.get('dog') || '').trim();
    const post = String(q.get('post') || '').trim();
    if (dog || post) return location.origin + location.pathname + location.search;
  } catch (e0) { /* 무시 */ }
  return CANONICAL_SHARE_URL;
}

async function copyShareLink(url) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch (e0) { /* 권한·비보안 컨텍스트 → textarea 폴백 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.left = '-1000px'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { ta.setSelectionRange(0, url.length); } catch (e1) { /* 무시 */ }
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
    return ok;
  } catch (e3) { return false; }
}

async function shareFromHeader() {
  const url = headerShareUrl();
  const data = { title: SHARE_TITLE, text: SHARE_TEXT, url: url };
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      lastShare = { mode: 'share', url: url, title: SHARE_TITLE, text: SHARE_TEXT, at: Date.now() };
      return { ok: true, mode: 'share', url: url };
    } catch (e0) {
      if (e0 && e0.name === 'AbortError') {
        /* 사용자가 공유창을 닫음 → 링크 복사·토스트 없이 조용히 끝 */
        lastShare = { mode: 'cancel', url: url, at: Date.now() };
        return { ok: false, mode: 'cancel', url: url };
      }
    }
  }
  const copied = await copyShareLink(url);
  if (copied) {
    showShellToast('공유 링크를 복사했어요!');
    lastShare = { mode: 'copy', url: url, at: Date.now() };
    return { ok: true, mode: 'copy', url: url };
  }
  showShellToast('공유 링크를 복사하지 못했어요. 주소창의 주소를 복사해 주세요.');
  lastShare = { mode: 'fail', url: url, at: Date.now() };
  return { ok: false, mode: 'fail', url: url };
}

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

  /* 헤더 로그인 버튼: 게스트=로그인 글씨 / 로그인=[Lv.N] 민트칩 + 닉네임 글씨(내 정보) / 만료=다시 로그인 */
  const logged = state === 'LOGGED_IN' || state === 'NEEDS_REAUTH';
  refs.loginBtn.classList.toggle('is-user', logged);
  if (state === 'LOGGED_IN') {
    /* v4.23c: 닉네임은 자르지 않는다 — 길면 🔍 🔔 📤 가 왼쪽으로 밀리고, 정말 넘칠 때만 CSS 말줄임 */
    const nick = nicknameOf(currentCtx);
    refs.loginLabel.textContent = nick;
    exp.setFromProfile(currentCtx && currentCtx.profile ? currentCtx.profile : null);
  } else if (state === 'NEEDS_REAUTH') {
    refs.loginLabel.textContent = '다시 로그인';
  } else {
    refs.loginLabel.textContent = '로그인';
  }
  syncHeaderLevel();
  syncBellDot(0);
  /* v4.23: 종 = 업데이트 소식(로그인 전에도) + 내 활동 알림 — 로그인 전에도 보인다 */
  if (refs.bellBtn) refs.bellBtn.hidden = false;
  refs.reauth.hidden = state !== 'NEEDS_REAUTH';
  syncBrandAvatar();
  notif.onAuth(state);

  for (let i = 0; i < TABS.length; i++) {
    const v = views[TABS[i]];
    if (v && typeof v.onAuth === 'function') {
      try { v.onAuth(state, currentCtx); } catch (e) { console.warn('[v4] view onAuth error', e); }
    }
  }
  dogDetail.onAuthChange(state, currentCtx);
  postDetail.onAuthChange(state, currentCtx);

  if (!booted) { booted = true; setTab(currentTab); }

  /* v4.19(88번): 공유 딥링크(?dog= / ?post=) — 로그인/게스트 상태가 정해진 뒤 바로 그 화면을 연다 */
  if (pendingDeep && state !== 'LOADING') {
    const deep = pendingDeep;
    pendingDeep = null;
    setTimeout(function () {
      if (deep.kind === 'dog') dogDetail.open(deep.id);
      else if (deep.kind === 'post') postDetail.open(deep.id);
    }, 0);
  }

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

/* v4.19(90번): 헤더 [Lv.N] 민트칩 · 알림 빨간 점 */
function syncHeaderLevel() {
  if (!refs || !refs.lvChip) return;
  if (currentState !== 'LOGGED_IN') { refs.lvChip.hidden = true; return; }
  const lv = exp.current().level || 1;
  refs.lvChip.hidden = false;
  refs.lvChip.textContent = 'Lv.' + lv;
}
function syncBellDot(unread) {
  if (!refs || !refs.bellDot) return;
  refs.bellDot.hidden = !(unread > 0);
  if (refs.bellBtn) refs.bellBtn.classList.toggle('has-new', unread > 0);
}

export function currentAuthState() { return currentState; }

export function debugState() {
  return {
    tab: currentTab,
    hash: (typeof location !== 'undefined' ? String(location.hash || '') : ''),
    storedTab: readStoredTab(),
    avatar: (refs && refs.brandIcoBtn) ? (refs.brandIcoBtn.getAttribute('data-avatar') || '') : '',
    avatarSrc: (refs && refs.brandIco) ? refs.brandIco.getAttribute('src') : '',
    state: currentState,
    reauthHidden: refs ? refs.reauth.hidden : null,
    online: currentCtx ? currentCtx.online : null,
    navPos: navPos,
    navDepth: navLayerDepth(),
    guardAhead: guardAhead,
    rearmPending: rearmPending,
    exitBusy: exitBusy,
    exitLeft: exitLeft,
    exitArmedUntil: exitArmedUntil,
    kakaoInApp: isKakaoInApp(),
    kakaoGuideShown: kakaoGuideShown,
    kakaoRedirect: Object.assign({}, kakaoRedirect),
    retapCount: retapCount,
    lvChip: refs && refs.lvChip ? refs.lvChip.textContent : '',
    lvHidden: refs && refs.lvChip ? refs.lvChip.hidden : null,
    bellHidden: refs && refs.bellBtn ? refs.bellBtn.hidden : null,
    bellDot: refs && refs.bellDot ? !refs.bellDot.hidden : null,
    nickname: refs && refs.loginLabel ? refs.loginLabel.textContent : '',
    lvChipParent: refs && refs.lvChip ? (refs.lvChip.parentElement ? refs.lvChip.parentElement.id : '') : '',
    shareBtn: refs && refs.shareBtn ? !refs.shareBtn.hidden : null,
    shareUrl: headerShareUrl(),
    lastShare: lastShare ? Object.assign({}, lastShare) : null,
  };
}

export { esc, relTime, fmtDateTime };
window.addEventListener('resize', function () { try { syncRoomStickyTop(); } catch (e) {} });
