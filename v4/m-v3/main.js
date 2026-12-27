/* 내사바 v4 · 3단계(m-v3) 진입점 — v3 스타일 홈 · 아이들 1줄 인스타 피드 · world3d-v4 연결
   1단계(m-v1)의 인증·캐시·오프라인 큐·오버레이·로그인 뷰를 그대로 쓰고, 그 위에 4탭 커뮤니티 셸을 얹는다.
   부팅 순서(1단계 보장 그대로):
     1) LOADING 화면으로 시작 (authMachine 초기 상태 = LOADING)
     2) 오버레이 관리자 · 로그인 뷰 · 셸(4탭) · 뷰 4개를 준비하고 auth 구독은 앱 전체에서 딱 1번만 등록
     3) initAuth() → 세션 복원이 끝난 뒤에만 GUEST / LOGGED_IN / NEEDS_REAUTH 로 이동
     4) v4 전용 Service Worker 등록 (scope: /naesaba-shelter/v4/, updateViaCache: 'none') */
import * as authMachine from '../m-v1/auth/authMachine.js';
import * as authService from '../m-v1/auth/authService.js';
import * as cache from '../m-v1/data/cache.js';
import * as syncQueue from '../m-v1/data/syncQueue.js';
import * as overlayManager from '../m-v1/ui/overlayManager.js';
import * as loginView from '../m-v1/ui/loginView.js';
import { V4_MODULE_VERSION, V4_BASE_PATH, V4_CACHE_NAME } from '../m-v1/config/env.js';
import * as api from './api.js';
import * as store from './data/store.js';
import * as format from './data/format.js';
import * as thumbMap from './data/thumbMap.js';
import * as photoMap from './data/photoMap.js';
import * as feed from './data/feed.js';
import * as shell from './ui/shell.js';
import * as homeView from './ui/homeView.js';
import * as dogsView from './ui/dogsView.js';
import * as boardView from './ui/boardView.js';
import * as meView from './ui/meView.js';
import * as dogDetail from './ui/dogDetail.js';
import * as postDetail from './ui/postDetail.js';
import * as mediaViewer from './ui/mediaViewer.js';
import * as pwaInstall from './ui/pwaInstall.js';
import * as shelterInfo from './ui/shelterInfo.js';
import * as search from './ui/search.js';
import * as keyboard from './ui/keyboard.js';
import * as mapSheet from './ui/mapSheet.js';
import * as share from './ui/share.js';
import * as notif from './ui/notif.js';
import * as exp from './data/exp.js';

const appEl = document.getElementById('app');
const overlayRoot = document.getElementById('v4-overlay-root');

const swState = {
  supported: (typeof navigator !== 'undefined' && 'serviceWorker' in navigator),
  registered: false,
  scope: '',
  scriptURL: '',
  updateViaCache: '',
  cacheName: V4_CACHE_NAME,
  error: null,
};

overlayManager.initOverlayManager({ rootEl: overlayRoot, baseEl: appEl });
loginView.initLoginView();
mediaViewer.initMediaViewer();
shell.initShell();
mapSheet.initMapSheet();   /* v4.18(85번): 방 배지 → 2D 배치도 그 칸으로 점프 */
shell.bindViews({ home: homeView, dogs: dogsView, board: boardView, me: meView });
pwaInstall.initPwaInstall();
keyboard.initKeyboardFix();   /* v4.14(28번): 모바일 키보드에 댓글 입력칸이 가리지 않게 */

/* auth 상태 구독 — 앱 전체에서 딱 1번만 등록한다. */
let prevState = authMachine.getState();
authMachine.subscribe(function (state, ctx) {
  shell.render(state, ctx);
  if (state === authMachine.AUTH_STATES.LOGGED_IN && prevState !== authMachine.AUTH_STATES.LOGGED_IN) {
    /* 로그인·복원 직후 대기 중인 내 계정 몫 오프라인 큐를 조용히 비운다 (전송 경로가 있을 때만 실제 전송) */
    syncQueue.flush({ onSent: meView.handleSent }).then(function () { meView.refreshDynamic(); });
  }
  prevState = state;
});

/* 온라인 복귀 시 내 계정 몫 큐를 다시 시도한다 */
window.addEventListener('online', function () {
  if (authMachine.getState() === authMachine.AUTH_STATES.LOGGED_IN) {
    syncQueue.flush({ onSent: meView.handleSent }).then(function () { meView.refreshDynamic(); });
  }
});

/* 세션 복원 시작: LOADING → (복원 완료) → GUEST | LOGGED_IN | NEEDS_REAUTH */
authService.initAuth().then(function () {
  meView.refreshDynamic();
  /* 카카오·구글 간편 로그인에서 오류로 돌아왔으면 로그인 창을 바로 열어 이유를 보여 준다 */
  var oauthNotice = authService.peekOAuthNotice();
  if (oauthNotice && authMachine.getState() !== authMachine.AUTH_STATES.LOGGED_IN) {
    loginView.open('login', { notice: authService.consumeOAuthNotice() });
  }
});

function registerServiceWorker() {
  if (!swState.supported) return;
  let regPromise;
  try {
    regPromise = navigator.serviceWorker.register('./sw.js', {
      scope: '/naesaba-shelter/v4/',
      updateViaCache: 'none',
    });
  } catch (err) {
    swState.error = String((err && err.message) || err);
    console.warn('[v4] service worker 등록 예외', err);
    return;
  }
  regPromise.then(function (reg) {
    if (!reg) { swState.error = 'registration_unavailable'; return; }
    swState.registered = true;
    swState.scope = reg.scope || '';
    swState.updateViaCache = reg.updateViaCache || '';
    try { swState.scriptURL = (reg.active || reg.installing || reg.waiting || {}).scriptURL || ''; } catch (e) {}
  }).catch(function (err) {
    swState.error = String((err && err.message) || err);
    console.warn('[v4] service worker 등록 실패', err);
  });
}
registerServiceWorker();

/* 테스트·검수용 공개 핸들 (민감 정보 없음) — 1단계 이름을 그대로 유지하고 2단계 모듈을 더한다 */
window.__NAESABA_V4__ = Object.freeze({
  moduleVersion: V4_MODULE_VERSION,
  basePath: V4_BASE_PATH,
  authMachine: authMachine,
  authService: authService,
  cache: cache,
  syncQueue: syncQueue,
  overlayManager: overlayManager,
  loginView: loginView,
  appShell: shell,
  swState: swState,
  getState: authMachine.getState,
  getContext: authMachine.getContext,
  getHistory: authMachine.getHistory,
  getSession: authService.getSession,
  subscriberCount: authMachine.listenerCount,
  /* 2단계 */
  api: api,
  store: store,
  format: format,
  thumbMap: thumbMap,
  photoMap: photoMap,
  feed: feed,
  shell: shell,
  homeView: homeView,
  dogsView: dogsView,
  boardView: boardView,
  meView: meView,
  dogDetail: dogDetail,
  postDetail: postDetail,
  mediaViewer: mediaViewer,
  pwaInstall: pwaInstall,
  shelterInfo: shelterInfo,
  search: search,
  keyboard: keyboard,
  mapSheet: mapSheet,
  share: share,
  notif: notif,
  exp: exp,
  syncNavHistory: shell.syncNavHistory,
});
