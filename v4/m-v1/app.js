/* 내사바 v4 · 1단계 진입점 (m-v1)
   부팅 순서:
     1) LOADING 화면으로 시작 (authMachine 초기 상태 = LOADING)
     2) 오버레이·로그인 뷰·셸 준비 — auth 상태 구독은 앱 전체에서 딱 1번만 등록한다
     3) initAuth() → 세션 복원이 끝난 뒤에만 GUEST / LOGGED_IN / NEEDS_REAUTH 로 이동
     4) v4 전용 Service Worker 등록 (scope: /naesaba-shelter/v4/, updateViaCache: 'none') */
import * as authMachine from './auth/authMachine.js';
import * as authService from './auth/authService.js';
import * as cache from './data/cache.js';
import * as syncQueue from './data/syncQueue.js';
import * as overlayManager from './ui/overlayManager.js';
import * as loginView from './ui/loginView.js';
import * as appShell from './ui/appShell.js';
import { V4_MODULE_VERSION, V4_BASE_PATH, V4_CACHE_NAME } from './config/env.js';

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
appShell.initAppShell();

/* auth 상태 구독 — 앱 전체에서 딱 1번만 등록한다. */
let prevState = authMachine.getState();
authMachine.subscribe(function (state, ctx) {
  appShell.render(state, ctx);
  if (state === authMachine.AUTH_STATES.LOGGED_IN && prevState !== authMachine.AUTH_STATES.LOGGED_IN) {
    /* 로그인·복원 직후 대기 중인 내 계정 몫 오프라인 큐를 조용히 비운다 (전송 경로가 있을 때만 실제 전송) */
    syncQueue.flush({ onSent: appShell.handleSent }).then(function () { appShell.refreshDynamic(); });
  }
  prevState = state;
});

/* 온라인 복귀 시 내 계정 몫 큐를 다시 시도한다 */
window.addEventListener('online', function () {
  if (authMachine.getState() === authMachine.AUTH_STATES.LOGGED_IN) {
    syncQueue.flush({ onSent: appShell.handleSent }).then(function () { appShell.refreshDynamic(); });
  }
});

/* 세션 복원 시작: LOADING → (복원 완료) → GUEST | LOGGED_IN | NEEDS_REAUTH */
authService.initAuth().then(function () {
  appShell.refreshDynamic();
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

/* 1단계 진단용 공개 핸들 (민감 정보 없음 — 테스트·검수 창구) */
window.__NAESABA_V4__ = Object.freeze({
  moduleVersion: V4_MODULE_VERSION,
  basePath: V4_BASE_PATH,
  authMachine: authMachine,
  authService: authService,
  cache: cache,
  syncQueue: syncQueue,
  overlayManager: overlayManager,
  loginView: loginView,
  appShell: appShell,
  swState: swState,
  getState: authMachine.getState,
  getContext: authMachine.getContext,
  getHistory: authMachine.getHistory,
  getSession: authService.getSession,
  subscriberCount: authMachine.listenerCount,
});
