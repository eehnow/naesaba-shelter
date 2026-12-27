/* 내사바 v4 · m-v1 · 인증 서비스
   - 아이디 → 내부 이메일 매핑은 main(v3.8)과 완전히 동일하다(기존 계정과 호환).
       · 영문/숫자/._- 아이디 → id_<소문자>@naesaba.app
       · 한글 등 비ASCII 아이디 → UTF-8 16진수 h_<hex>@naesaba.app (50자를 넘으면 SHA-256 앞 32자)
       · @ 가 들어간 이메일은 그대로 사용
   - 로그인 · 가입 · 세션 복원 · 토큰 자동 갱신(60초 틱 + online/포커스/가시성)을 맡는다.
   - 저장소 키는 v4 전용(V4_SESS_KEY)만 쓴다. 비밀번호는 어떤 저장소에도 남기지 않는다.
   - 전역 이벤트·타이머 등록은 initialized 가드로 딱 1번만 한다. */
import { SB_URL, SB_KEY, V4_SESS_KEY, V4_SESS_BAK_KEY, LOGIN_EMAIL_DOMAIN, V4_BASE_PATH } from '../config/env.js';
import { AUTH_STATES, getState, getContext, transition, patchContext } from './authMachine.js';
import * as cache from '../data/cache.js';

const REFRESH_MARGIN_SEC = 300;   /* 만료 5분 전부터 미리 갱신 */
const TICK_MS = 60 * 1000;        /* 60초마다 만료 임박 확인 */
const AUTH_FETCH_TIMEOUT_MS = 15000;
const REFRESH_TIMEOUT_MS = 12000;
const PROFILE_TIMEOUT_MS = 8000;

let initialized = false;
let initPromise = null;
let refreshing = null;
let authBusy = false;
let autoTimer = null;

/* 간편 로그인 (카카오·구글 OAuth PKCE) 상태 */
const OAUTH_PKCE_KEY = 'naesaba_v4_oauth_pkce';
const OAUTH_PKCE_MAX_AGE_MS = 15 * 60 * 1000;
const OAUTH_SETTINGS_TTL_MS = 60 * 1000;
const OAUTH_PROVIDERS = ['kakao', 'google'];
let oauthSettings = { ok: false, kakao: null, google: null, checkedAt: 0 };
let oauthPendingNotice = '';
let oauthStarting = false;

/* ---------- 작은 유틸 ---------- */
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function fetchWithTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms);
  const o = Object.assign({}, opts || {}, { signal: ctrl.signal });
  return fetch(url, o).finally(function () { clearTimeout(timer); });
}

function decodeJwt(token) {
  try {
    let b64 = String(token || '').split('.')[1] || '';
    b64 = b64.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    return JSON.parse(atob(b64)) || {};
  } catch (e) {
    return {};
  }
}

/* ---------- 아이디 ↔ 내부 이메일 (main 과 동일) ---------- */
export function loginIdNorm(id) {
  const s = String(id === undefined || id === null ? '' : id);
  try { return (s.normalize ? s.normalize('NFC') : s).trim(); } catch (e) { return s.trim(); }
}

export function loginIdValid(id) {
  const s = loginIdNorm(id);
  if (s.length < 2 || s.length > 20) return false;
  if (s.indexOf('@') >= 0) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  return /^[A-Za-z0-9가-힣._-]+$/.test(s);
}

/* 사칭 방지 예약어 — 공식 이름(내사바 · 내사랑바둑이 · 관리자 · 운영자 · 대표)이 들어간 아이디·닉네임은 가입·변경 차단 */
export const RESERVED_NAME_WORDS = ['내사바', '내사랑바둑이', '관리자', '운영자', '대표', '유기견tv', '유기견티비', 'yugidogtv', 'luvdogtv'];
export function isReservedName(v) {
  const s = loginIdNorm(v).toLowerCase().replace(/\s+/g, '');
  if (!s) return false;
  for (let i = 0; i < RESERVED_NAME_WORDS.length; i++) {
    if (s.indexOf(RESERVED_NAME_WORDS[i]) >= 0) return true;
  }
  return false;
}

export function loginIdToEmailAscii(id) {
  const s = loginIdNorm(id).toLowerCase();
  if (s.indexOf('@') >= 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return s;
  if (/^[a-z0-9._-]+$/.test(s)) return 'id_' + s + '@' + LOGIN_EMAIL_DOMAIN;
  return '';
}

export async function loginIdToEmail(id) {
  const ascii = loginIdToEmailAscii(id);
  if (ascii) return ascii;
  const low = loginIdNorm(id).toLowerCase();
  if (!low) return '';
  const bytes = new TextEncoder().encode(low);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += ('0' + bytes[i].toString(16)).slice(-2);
  if (hex.length <= 50) return 'h_' + hex + '@' + LOGIN_EMAIL_DOMAIN;
  try {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const u = new Uint8Array(digest);
    let h = '';
    for (let j = 0; j < 16; j++) h += ('0' + u[j].toString(16)).slice(-2);
    return 'h_' + h + '@' + LOGIN_EMAIL_DOMAIN;
  } catch (e) {
    return 'h_' + hex.slice(0, 50) + '@' + LOGIN_EMAIL_DOMAIN;
  }
}

/* ---------- 세션 저장/읽기 (v4 전용 키만) ---------- */
function parseSession(raw) {
  try {
    const s = JSON.parse(raw || 'null');
    return (s && s.access_token) ? s : null;
  } catch (e) { return null; }
}

function normalizeSession(j) {
  const s = Object.assign({}, j || {});
  if (!s.expires_at && s.expires_in) s.expires_at = Math.floor(Date.now() / 1000) + (Number(s.expires_in) || 3600);
  if (!s.expires_at && s.access_token) {
    const p = decodeJwt(s.access_token);
    if (p && p.exp) s.expires_at = Number(p.exp) || 0;
  }
  if (!s.user && s.access_token) {
    const p = decodeJwt(s.access_token);
    if (p && p.sub) s.user = { id: p.sub, email: p.email || '', user_metadata: p.user_metadata || {} };
  }
  if (!s.user && j && j.user) s.user = j.user;
  return s;
}

function saveStoredSession(s) {
  try {
    if (s) {
      const raw = JSON.stringify(s);
      localStorage.setItem(V4_SESS_KEY, raw);
      localStorage.setItem(V4_SESS_BAK_KEY, raw);
    } else {
      /* 백업을 먼저 지운다 — 다른 탭의 storage 이벤트가 '백업에서 자가 복원'으로 되살리지 않게 */
      localStorage.removeItem(V4_SESS_BAK_KEY);
      localStorage.removeItem(V4_SESS_KEY);
    }
  } catch (e) { /* 저장소 오류 */ }
}

function loadStoredSession() {
  try {
    let s = parseSession(localStorage.getItem(V4_SESS_KEY));
    if (!s) {
      const bak = parseSession(localStorage.getItem(V4_SESS_BAK_KEY));
      if (bak) {
        s = bak;
        try { localStorage.setItem(V4_SESS_KEY, JSON.stringify(bak)); } catch (e) {}
      }
    }
    return s;
  } catch (e) { return null; }
}

function sessionExp(s) {
  if (!s) return 0;
  if (s.expires_at) return Number(s.expires_at) || 0;
  const p = decodeJwt(s.access_token);
  return Number(p.exp) || 0;
}

function needsRefresh(s) {
  const exp = sessionExp(s);
  if (!exp) return false;
  return (exp - Date.now() / 1000) <= REFRESH_MARGIN_SEC;
}

function uidOfSession(s) {
  return (s && s.user && s.user.id) ? String(s.user.id) : '';
}

/* ---------- 공개 접근자 ---------- */
export function getSession() { return getContext().session || null; }
export function getUser() { const s = getSession(); return (s && s.user) || null; }
export function getProfile() { return getContext().profile || null; }
export function isAuthBusy() { return authBusy; }

function updateContextFromSession(s, reason) {
  const uid = uidOfSession(s);
  const patch = { session: s, user: (s && s.user) || null };
  const prof = uid ? cache.loadProfile(uid) : null;
  if (prof) patch.profile = prof;
  const st = getState();
  if (st === AUTH_STATES.NEEDS_REAUTH) {
    transition(AUTH_STATES.LOGGED_IN, patch, reason || 'session_restored');
  } else {
    patchContext(patch, reason || 'session_updated');
  }
}

/* ---------- 토큰 갱신 ---------- */
function withRefreshLock(fn) {
  try {
    if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
      return navigator.locks.request('naesaba_v4_auth_refresh', function () { return fn(); });
    }
  } catch (e) {}
  return Promise.resolve().then(fn);
}

function isDefinitiveRefreshFailure(status, body) {
  const txt = String((body && (body.error_code || body.code || body.error || body.msg || body.error_description || body.message)) || '').toLowerCase();
  if (status === 429 || /rate.?limit|too.?many|over_request/.test(txt)) return false;
  if (txt.indexOf('invalid_grant') >= 0 || txt.indexOf('refresh_token') >= 0 || txt.indexOf('invalid token') >= 0) return true;
  return status === 400 || status === 401 || status === 403;
}

function markNeedsReauth(cause) {
  const s = getSession() || loadStoredSession();
  if (!s) return;
  /* 토큰·캐시 프로필·기록·오프라인 큐는 절대 지우지 않는다. '재로그인 필요' 표시만 붙인다. */
  const flagged = Object.assign({}, s, { reauthRequired: true });
  saveStoredSession(flagged);
  const uid = uidOfSession(flagged);
  const prof = (uid && cache.loadProfile(uid)) || getProfile() || null;
  const st = getState();
  if (st === AUTH_STATES.NEEDS_REAUTH) {
    patchContext({ session: flagged, user: flagged.user || null, profile: prof }, cause || 'needs_reauth');
    return;
  }
  transition(AUTH_STATES.NEEDS_REAUTH, { session: flagged, user: flagged.user || null, profile: prof }, cause || 'needs_reauth');
}

/* 반환: 'ok' | 'invalid' | 'transient' | 'no_session' */
export function refreshSession(reason) {
  if (refreshing) return refreshing;
  const job = (async function () {
    try {
      return await withRefreshLock(async function () {
        const fresh = loadStoredSession();
        if (!fresh) return 'no_session';
        const cur = getSession() || fresh;

        /* 다른 탭이 이미 새 토큰으로 회전시켰으면 그대로 채택한다 (네트워크 호출 없음) */
        if (fresh.access_token !== cur.access_token && fresh.reauthRequired !== true && !needsRefresh(fresh)) {
          updateContextFromSession(fresh, 'adopt_rotated');
          return 'ok';
        }
        if (reason !== '401' && reason !== 'restore' && reason !== 'online' && !needsRefresh(fresh) && fresh.reauthRequired !== true) {
          updateContextFromSession(fresh, 'still_fresh');
          return 'ok';
        }
        if (!fresh.refresh_token) {
          markNeedsReauth('no_refresh_token');
          return 'invalid';
        }

        let res;
        try {
          res = await fetchWithTimeout(SB_URL + '/auth/v1/token?grant_type=refresh_token', {
            method: 'POST',
            headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: fresh.refresh_token }),
          }, REFRESH_TIMEOUT_MS);
        } catch (netErr) {
          /* 오프라인·타임아웃 → 절대 로그아웃하지 않는다 */
          return 'transient';
        }
        if (!res.ok) {
          let j = null;
          try { j = await res.json(); } catch (e) {}
          if (isDefinitiveRefreshFailure(res.status, j)) {
            /* 400 invalid_grant 도 다른 탭의 회전 직후일 수 있어 0.9초 뒤 한 번 더 저장소를 본다 */
            await sleep(900);
            const again = loadStoredSession();
            if (again && again.refresh_token && again.refresh_token !== fresh.refresh_token && !needsRefresh(again)) {
              updateContextFromSession(again, 'adopt_rotated_retry');
              return 'ok';
            }
            markNeedsReauth('refresh_rejected');
            return 'invalid';
          }
          /* 500 · 429 등은 일시적 — 로그인 유지 */
          return 'transient';
        }
        let j = null;
        try { j = await res.json(); } catch (e) {}
        if (!j || !j.access_token) return 'transient';
        const s2 = normalizeSession(j);
        if (!s2.user && fresh.user) s2.user = fresh.user;
        delete s2.reauthRequired;
        saveStoredSession(s2);
        updateContextFromSession(s2, 'refreshed');
        return 'ok';
      });
    } catch (e) {
      return 'transient';
    } finally {
      refreshing = null;
    }
  })();
  refreshing = job;
  return job;
}

/* ---------- 프로필 조회 (실패·빈 행·닉네임 없음 모두 로그아웃 사유가 아니다) ---------- */
export async function refreshProfile(uid) {
  const target = String(uid || '');
  if (!target) return null;
  let rows = null;
  try {
    rows = await sbGet('profiles?select=*&id=eq.' + encodeURIComponent(target) + '&limit=1', { timeoutMs: PROFILE_TIMEOUT_MS });
  } catch (e) {
    return getProfile(); /* 지연·타임아웃·500·429 → 캐시 유지, 상태 그대로 */
  }
  const cur = getSession();
  if (!cur || uidOfSession(cur) !== target) return null; /* 계정이 바뀌었으면 반영하지 않는다 */
  const st = getState();
  if (st !== AUTH_STATES.LOGGED_IN && st !== AUTH_STATES.NEEDS_REAUTH) return null;
  const row = (Array.isArray(rows) && rows[0]) ? rows[0] : null;
  if (row) {
    cache.saveProfile(target, row);
    patchContext({ profile: Object.assign({}, cache.loadProfile(target) || row) }, 'profile_loaded');
    return getProfile();
  }
  /* 행 0 · 닉네임 없음 → 아무것도 강요하지 않는다 (강제 닉네임 팝업 금지). 캐시 프로필이 있으면 유지. */
  return getProfile();
}

/* ---------- 세션 복원 (부팅, LOADING → GUEST | LOGGED_IN | NEEDS_REAUTH) ---------- */
async function restoreSession() {
  /* 카카오·구글 간편 로그인에서 돌아온 주소(?code= / #access_token= / ?error=)를 먼저 마무리한다 */
  let oauthRes = { handled: false };
  try { oauthRes = await handleOAuthRedirect(); } catch (e) { oauthRes = { handled: false }; }
  const stored = loadStoredSession();
  if (!stored) {
    transition(AUTH_STATES.GUEST, { session: null, user: null, profile: null }, 'no_session');
    return;
  }
  let s = normalizeSession(stored);
  const uid = uidOfSession(s);
  let prof = uid ? cache.loadProfile(uid) : null;

  if (s.reauthRequired === true) {
    transition(AUTH_STATES.NEEDS_REAUTH, { session: s, user: s.user || null, profile: prof }, 'reauth_required');
    return;
  }

  if (needsRefresh(s)) {
    const r = await refreshSession('restore');   /* 복원 중에는 LOADING 을 유지한다 */
    if (getState() === AUTH_STATES.NEEDS_REAUTH) return;
    if (r === 'ok') {
      s = getSession() || s;
      const u2 = uidOfSession(s);
      if (u2) prof = cache.loadProfile(u2) || prof;
    } else {
      /* 오프라인·타임아웃·500·429 → 저장된 세션 그대로 LOGGED_IN 유지 */
      s = normalizeSession(getSession() || stored);
    }
  }

  transition(AUTH_STATES.LOGGED_IN, {
    session: s,
    user: s.user || null,
    profile: prof,
    online: (typeof navigator !== 'undefined') ? navigator.onLine !== false : true,
  }, (oauthRes && oauthRes.ok) ? 'oauth_login' : 'restore');

  const uid2 = uidOfSession(s);
  if (uid2) {
    /* 뒤에서 비동기 갱신 — 실패해도 로그아웃 없음.
       방금 간편 로그인으로 들어온 새 계정이면 프로필 행이 없을 수 있어 한 번 만들어 준다(기존 계정·기존 행은 건드리지 않음). */
    refreshProfile(uid2).then(function () {
      if (oauthRes && oauthRes.ok) return ensureOAuthProfile(uid2, s, oauthRes.provider);
      return null;
    }).catch(function () {});
  }
}

/* ---------- 전역 리스너 (딱 1번) ---------- */
function adoptFromStorage(latest, reason) {
  if (!latest) return;
  const st = getState();
  if (st === AUTH_STATES.LOADING) return;
  const cur = getSession();
  if (cur && latest.access_token === cur.access_token && (latest.refresh_token || '') === (cur.refresh_token || '')) return;
  const s = normalizeSession(latest);
  const uid = uidOfSession(s);
  const prof = uid ? cache.loadProfile(uid) : null;
  if (s.reauthRequired === true) {
    if (st !== AUTH_STATES.NEEDS_REAUTH) {
      transition(AUTH_STATES.NEEDS_REAUTH, { session: s, user: s.user || null, profile: prof }, reason || 'storage_sync');
    }
    return;
  }
  if (st === AUTH_STATES.GUEST || st === AUTH_STATES.NEEDS_REAUTH) {
    transition(AUTH_STATES.LOGGED_IN, { session: s, user: s.user || null, profile: prof }, reason || 'storage_sync');
    if (uid) refreshProfile(uid);
  } else if (st === AUTH_STATES.LOGGED_IN) {
    patchContext({ session: s, user: s.user || null, profile: prof || getProfile() }, reason || 'storage_sync');
    if (uid) refreshProfile(uid);
  }
}

function onStorage(e) {
  if (!e) return;
  if (e.key === V4_SESS_KEY || e.key === V4_SESS_BAK_KEY || e.key === null) {
    /* 로그아웃 중간 상태(백업만 지워진 순간)는 무시한다 */
    if (e.key === V4_SESS_BAK_KEY && e.newValue === null) return;
    const latest = loadStoredSession();
    const cur = getSession();
    const st = getState();
    if (!latest) {
      if (cur && (st === AUTH_STATES.LOGGED_IN || st === AUTH_STATES.NEEDS_REAUTH)) {
        transition(AUTH_STATES.GUEST, { session: null, user: null, profile: null }, 'storage_signout');
      }
    } else {
      adoptFromStorage(latest, 'storage_sync');
    }
  }
  if (e.key && (e.key.indexOf('naesaba_v4_cache_v1') === 0 || e.key === 'naesaba_v4_queue_v1')) {
    try { window.dispatchEvent(new CustomEvent('v4:sync', { detail: { reason: 'storage' } })); } catch (err) {}
  }
}

function autoTick(reason) {
  if (getState() !== AUTH_STATES.LOGGED_IN) return;
  const s = getSession();
  if (!s) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return; /* 오프라인이면 online 이벤트 때 갱신 */
  if (needsRefresh(s)) refreshSession(reason || 'timer');
}

function bindGlobalListeners() {
  window.addEventListener('online', function () {
    patchContext({ online: true }, 'network_online');
    if (getState() === AUTH_STATES.LOGGED_IN) {
      const s = getSession();
      if (s && (needsRefresh(s) || s.reauthRequired === true)) refreshSession('online');
    }
    try { window.dispatchEvent(new CustomEvent('v4:sync', { detail: { reason: 'online' } })); } catch (e) {}
  });
  window.addEventListener('offline', function () {
    patchContext({ online: false }, 'network_offline');
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && typeof navigator !== 'undefined' && navigator.onLine !== false) autoTick('resume');
  });
  window.addEventListener('focus', function () { if (typeof navigator === 'undefined' || navigator.onLine !== false) autoTick('focus'); });
  window.addEventListener('pageshow', function () { if (typeof navigator === 'undefined' || navigator.onLine !== false) autoTick('pageshow'); });
  window.addEventListener('storage', onStorage);
  autoTimer = setInterval(function () { autoTick('timer'); }, TICK_MS);
}

/* ---------- 부팅 진입점 (중복 호출 안전 — 구독·타이머는 딱 1번) ---------- */
export function initAuth() {
  if (initPromise) return initPromise;
  initPromise = (async function () {
    if (!initialized) {
      initialized = true;
      bindGlobalListeners();
    }
    await restoreSession();
    return getState();
  })();
  return initPromise;
}

/* ---------- 오류 코드 매핑 ---------- */
function mapAuthError(j, status) {
  const txt = String((j && (j.error_code || j.code || j.error || j.msg || j.error_description || j.message)) || '').toLowerCase();
  if (txt.indexOf('email_not_confirmed') >= 0 || txt.indexOf('email not confirmed') >= 0) return 'confirm_needed';
  if (txt.indexOf('weak_password') >= 0 || txt.indexOf('password should be') >= 0) return 'weak_password';
  if (txt.indexOf('user_already_exists') >= 0 || txt.indexOf('already registered') >= 0 || txt.indexOf('already been registered') >= 0) return 'exists';
  if (txt.indexOf('invalid_credentials') >= 0 || txt.indexOf('invalid login') >= 0 || txt.indexOf('invalid_grant') >= 0) return 'invalid';
  if (status === 429 || txt.indexOf('rate') >= 0 || txt.indexOf('too many') >= 0 || txt.indexOf('over_request') >= 0) return 'rate';
  if (status === 400 || status === 401 || status === 403) return 'invalid';
  if (status >= 500) return 'server';
  return 'unknown';
}

/* ---------- 로그인 / 가입 / 로그아웃 ---------- */
export async function signIn(loginId, password) {
  if (authBusy) return { ok: false, code: 'busy' };
  authBusy = true;
  try {
    const id = loginIdNorm(loginId);
    if (!loginIdValid(id)) return { ok: false, code: 'bad_id' };
    const email = await loginIdToEmail(id);
    if (!email) return { ok: false, code: 'bad_id' };
    let res;
    try {
      res = await fetchWithTimeout(SB_URL + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: String(password || '') }),
      }, AUTH_FETCH_TIMEOUT_MS);
    } catch (e) {
      return { ok: false, code: 'network' };
    }
    let j = null;
    try { j = await res.json(); } catch (e) {}
    if (!res.ok) return { ok: false, code: mapAuthError(j, res.status) };
    if (!j || !j.access_token) return { ok: false, code: 'unknown' };
    const s = normalizeSession(j);
    if (!s.user) s.user = { id: decodeJwt(s.access_token).sub || '', email: email };
    delete s.reauthRequired;
    saveStoredSession(s);
    const uid = uidOfSession(s);
    const prof = uid ? cache.loadProfile(uid) : null;
    transition(AUTH_STATES.LOGGED_IN, { session: s, user: s.user, profile: prof }, 'password_login');
    if (uid) refreshProfile(uid);
    return { ok: true, user: s.user };
  } finally {
    authBusy = false;
  }
}

export async function signUp(loginId, password, nickname) {
  if (authBusy) return { ok: false, code: 'busy' };
  authBusy = true;
  try {
    const id = loginIdNorm(loginId);
    if (!loginIdValid(id)) return { ok: false, code: 'bad_id' };
    if (isReservedName(id)) return { ok: false, code: 'reserved' };
    if (String(password || '').length < 6) return { ok: false, code: 'weak_password' };
    if (nickname && String(nickname).trim() && isReservedName(nickname)) return { ok: false, code: 'reserved' };
    const email = await loginIdToEmail(id);
    if (!email) return { ok: false, code: 'bad_id' };
    const nick = loginIdNorm(nickname || id).slice(0, 20) || id;
    let res;
    try {
      res = await fetchWithTimeout(SB_URL + '/auth/v1/signup', {
        method: 'POST',
        headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: String(password || ''), data: { login_id: id, nickname: nick } }),
      }, AUTH_FETCH_TIMEOUT_MS);
    } catch (e) {
      return { ok: false, code: 'network' };
    }
    let j = null;
    try { j = await res.json(); } catch (e) {}
    if (!res.ok) return { ok: false, code: mapAuthError(j, res.status) };
    if (!j || (!j.access_token && !(j.session && j.session.access_token))) {
      /* 이메일 확인(Confirm email)이 켜져 있으면 session 없이 user 만 돌아온다 → 강제 닉네임 팝업 없이 안내만 */
      if (j && j.user && Array.isArray(j.user.identities) && j.user.identities.length === 0) return { ok: false, code: 'exists' };
      return { ok: false, code: 'confirm_needed' };
    }
    const raw = j.access_token ? j : j.session;
    const s = normalizeSession(raw);
    if (!s.user) s.user = (j.user || raw.user) || { id: '', email: email };
    delete s.reauthRequired;
    saveStoredSession(s);
    const uid = uidOfSession(s);
    const prof = uid ? cache.loadProfile(uid) : null;
    transition(AUTH_STATES.LOGGED_IN, { session: s, user: s.user, profile: prof }, 'password_signup');
    if (uid) refreshProfile(uid);
    return { ok: true, user: s.user };
  } finally {
    authBusy = false;
  }
}

export async function signOut() {
  const s = getSession();
  try {
    if (s && s.access_token) {
      await fetchWithTimeout(SB_URL + '/auth/v1/logout', {
        method: 'POST',
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.access_token },
      }, 5000).catch(function () {});
    }
  } catch (e) {}
  saveStoredSession(null);
  const st = getState();
  if (st === AUTH_STATES.LOGGED_IN || st === AUTH_STATES.NEEDS_REAUTH) {
    transition(AUTH_STATES.GUEST, { session: null, user: null, profile: null }, 'explicit_signout');
  } else if (st === AUTH_STATES.GUEST) {
    patchContext({ session: null, user: null, profile: null }, 'explicit_signout');
  }
  /* 프로필·기록 캐시와 uid 태깅된 오프라인 큐는 지우지 않는다 — 같은 uid 로 다시 로그인하면 이어 쓴다. */
}

/* ======================================================================
   간편 로그인 — 카카오·구글 OAuth (PKCE)
   - 제공자가 켜져 있는지 /auth/v1/settings 로 먼저 확인한다(꺼져 있으면 이동하지 않고 not_enabled).
   - 돌아온 ?code= 는 /auth/v1/token?grant_type=pkce 로 세션 교환 → 기존 세션 저장소(V4_SESS_KEY)에 저장.
   - 아이디+비밀번호 계정과 같은 세션 구조를 쓰므로 로그인 상태는 언제나 하나다.
   - 주소창에는 code·토큰을 남기지 않는다(history.replaceState).
   ====================================================================== */
const OAUTH_ERROR_TEXT_DEFAULT = '간편 로그인을 마치지 못했어요. 잠시 후 다시 시도해 주세요.';

function bytesToBase64Url(input) {
  const u = (input instanceof Uint8Array) ? input : new Uint8Array(input);
  let bin = '';
  for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function makePkce() {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues || !crypto.subtle || typeof TextEncoder === 'undefined') {
    throw new Error('unsupported');
  }
  const rnd = new Uint8Array(48);
  crypto.getRandomValues(rnd);
  const verifier = bytesToBase64Url(rnd);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier: verifier, challenge: bytesToBase64Url(digest) };
}

function loadPkce() {
  try {
    const p = JSON.parse(localStorage.getItem(OAUTH_PKCE_KEY) || 'null');
    return (p && p.verifier) ? p : null;
  } catch (e) { return null; }
}
function savePkce(o) {
  try { localStorage.setItem(OAUTH_PKCE_KEY, JSON.stringify(o)); } catch (e) {}
}
function clearPkce() {
  try { localStorage.removeItem(OAUTH_PKCE_KEY); } catch (e) {}
}

function oauthRedirectTo() {
  try {
    const u = new URL('./', location.href);
    if (/\/v4\/$/.test(u.pathname)) return u.origin + u.pathname;
    return u.origin + V4_BASE_PATH;
  } catch (e) { return V4_BASE_PATH; }
}

function userProviderOf(s) {
  const u = s && s.user;
  if (!u) return '';
  const am = u.app_metadata || {};
  if (am.provider) return String(am.provider);
  if (Array.isArray(u.identities) && u.identities[0] && u.identities[0].provider) return String(u.identities[0].provider);
  const um = u.user_metadata || {};
  if (um.provider) return String(um.provider);
  return '';
}

function oauthNoticeForError(code, desc) {
  const c = String(code || '').toLowerCase();
  const d = String(desc || '').toLowerCase();
  const both = c + ' ' + d;
  if (c === 'access_denied' || d.indexOf('access_denied') >= 0 || d.indexOf('denied') >= 0 || d.indexOf('cancel') >= 0) {
    return '로그인이 취소됐어요.';
  }
  if (c === 'provider_disabled' || both.indexOf('not enabled') >= 0 || both.indexOf('unsupported provider') >= 0) {
    return '간편 로그인이 아직 준비 중이에요. 아이디로 로그인해 주세요.';
  }
  if (both.indexOf('email_exists') >= 0 || both.indexOf('identity_already_exists') >= 0 || both.indexOf('already') >= 0) {
    return '이미 같은 정보로 가입된 계정이 있어요. 아이디로 로그인하거나 관리자에게 말씀해 주세요.';
  }
  if (both.indexOf('timeout') >= 0 || both.indexOf('network') >= 0) return '인터넷 연결을 확인해 주세요.';
  return OAUTH_ERROR_TEXT_DEFAULT;
}

const OAUTH_QUERY_KEYS = ['code', 'state', 'error', 'error_code', 'error_description'];

/* 주소창에서 OAuth 흔적(code·토큰·오류)만 지운다. ?tab= 같은 다른 파라미터는 유지한다. */
function cleanOAuthUrl() {
  try {
    if (!history || !history.replaceState) return;
    const u = new URL(location.href);
    OAUTH_QUERY_KEYS.forEach(function (k) { u.searchParams.delete(k); });
    let hash = u.hash || '';
    if (hash && hash !== '#') {
      const hp = new URLSearchParams(hash.slice(1));
      ['access_token', 'refresh_token', 'token_type', 'expires_in', 'expires_at', 'provider_token', 'provider_refresh_token', 'error', 'error_code', 'error_description', 'state', 'code'].forEach(function (k) { hp.delete(k); });
      const rest = hp.toString();
      hash = rest ? ('#' + rest) : '';
    }
    const qs = u.searchParams.toString();
    history.replaceState(history.state, '', u.pathname + (qs ? ('?' + qs) : '') + hash);
  } catch (e) {}
}

/* 부팅 때 한 번 — 간편 로그인에서 돌아온 주소를 세션으로 바꾼다.
   반환: { handled:boolean, ok?:boolean, provider?:string, code?:string } */
async function handleOAuthRedirect() {
  if (typeof location === 'undefined' || typeof URLSearchParams === 'undefined') return { handled: false };
  let q;
  try { q = new URLSearchParams(location.search || ''); } catch (e) { q = new URLSearchParams(); }
  let hq;
  try { hq = new URLSearchParams(String(location.hash || '').replace(/^#/, '')); } catch (e) { hq = new URLSearchParams(); }

  /* 오래된 PKCE 흔적은 버린다 */
  const oldPkce = loadPkce();
  if (oldPkce && (Date.now() - (Number(oldPkce.at) || 0)) > OAUTH_PKCE_MAX_AGE_MS) clearPkce();

  const errCode = String(q.get('error_code') || q.get('error') || hq.get('error_code') || hq.get('error') || '');
  const errDesc = String(q.get('error_description') || hq.get('error_description') || '');
  if (errCode || errDesc) {
    oauthPendingNotice = oauthNoticeForError(errCode, errDesc);
    clearPkce();
    cleanOAuthUrl();
    return { handled: true, ok: false, code: errCode || 'error' };
  }

  /* implicit 흐름(#access_token=...)으로 돌아온 경우 (공급자·브라우저 설정 대비) */
  const hashAccess = hq.get('access_token');
  if (hashAccess) {
    const expIn = Number(hq.get('expires_in')) || 3600;
    const s0 = normalizeSession({
      access_token: hashAccess,
      refresh_token: hq.get('refresh_token') || '',
      token_type: hq.get('token_type') || 'bearer',
      expires_in: expIn,
      expires_at: Math.floor(Date.now() / 1000) + expIn,
    });
    const prov = userProviderOf(s0);
    clearPkce();
    cleanOAuthUrl();
    if (!s0.user || !s0.user.id) {
      oauthPendingNotice = OAUTH_ERROR_TEXT_DEFAULT;
      return { handled: true, ok: false, code: 'invalid_token' };
    }
    delete s0.reauthRequired;
    saveStoredSession(s0);
    return { handled: true, ok: true, provider: prov };
  }

  const code = q.get('code');
  if (!code) return { handled: false };

  const pkce = loadPkce();
  if (!pkce || !pkce.verifier) {
    oauthPendingNotice = '로그인 정보가 만료됐어요. 다시 시도해 주세요.';
    cleanOAuthUrl();
    return { handled: true, ok: false, code: 'no_verifier' };
  }

  let res;
  try {
    res = await fetchWithTimeout(SB_URL + '/auth/v1/token?grant_type=pkce', {
      method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ auth_code: code, code_verifier: pkce.verifier }),
    }, AUTH_FETCH_TIMEOUT_MS);
  } catch (e) {
    oauthPendingNotice = '인터넷 연결을 확인해 주세요.';
    cleanOAuthUrl();
    return { handled: true, ok: false, code: 'network' };
  }
  let j = null;
  try { j = await res.json(); } catch (e) {}
  if (!res.ok || !j || !j.access_token) {
    const ec = String((j && (j.error_code || j.error || j.code || j.msg || j.error_description)) || '');
    oauthPendingNotice = oauthNoticeForError(ec, String((j && (j.error_description || j.msg || j.message)) || ''));
    clearPkce();
    cleanOAuthUrl();
    return { handled: true, ok: false, code: 'exchange_failed' };
  }

  const s = normalizeSession(j);
  if (!j.user) {
    /* 토큰 응답에 user 가 없으면 /auth/v1/user 로 한 번 채운다 */
    try {
      const ures = await fetchWithTimeout(SB_URL + '/auth/v1/user', {
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.access_token },
      }, PROFILE_TIMEOUT_MS);
      if (ures.ok) {
        const uj = await ures.json();
        if (uj && uj.id) s.user = uj;
      }
    } catch (e) {}
  }
  const provider = String(pkce.provider || userProviderOf(s) || '');
  clearPkce();
  cleanOAuthUrl();
  if (!s.user || !s.user.id) {
    oauthPendingNotice = OAUTH_ERROR_TEXT_DEFAULT;
    return { handled: true, ok: false, code: 'invalid_token' };
  }
  delete s.reauthRequired;
  saveStoredSession(s);
  return { handled: true, ok: true, provider: provider };
}

/* 제공자 설정 확인(읽기 전용 · 비밀 없음) — 카카오·구글 OAuth 가 켜져 있는지 */
export async function checkOAuthProviders(opts) {
  const o = opts || {};
  const now = Date.now();
  if (!o.force && oauthSettings.checkedAt && (now - oauthSettings.checkedAt) < OAUTH_SETTINGS_TTL_MS) return oauthSettings;
  let res;
  try {
    res = await fetchWithTimeout(SB_URL + '/auth/v1/settings', {
      method: 'GET',
      headers: { apikey: SB_KEY, Accept: 'application/json' },
    }, PROFILE_TIMEOUT_MS);
  } catch (e) {
    return oauthSettings.checkedAt ? oauthSettings : { ok: false, kakao: null, google: null, checkedAt: 0 };
  }
  let j = null;
  try { j = await res.json(); } catch (e) {}
  if (!res.ok || !j || !j.external) {
    return oauthSettings.checkedAt ? oauthSettings : { ok: false, kakao: null, google: null, checkedAt: 0 };
  }
  oauthSettings = {
    ok: true,
    kakao: j.external.kakao === true,
    google: j.external.google === true,
    checkedAt: Date.now(),
  };
  return oauthSettings;
}

export function getOAuthProviderState() { return oauthSettings; }
export function peekOAuthNotice() { return oauthPendingNotice; }
export function consumeOAuthNotice() { const n = oauthPendingNotice; oauthPendingNotice = ''; return n; }

/* 간편 로그인 시작 — 꺼져 있는 제공자면 이동하지 않고 not_enabled 를 돌려준다 */
export async function startOAuth(provider) {
  const p = String(provider || '').toLowerCase();
  if (OAUTH_PROVIDERS.indexOf(p) < 0) return { ok: false, code: 'bad_provider', provider: p };
  if (oauthStarting) return { ok: false, code: 'busy', provider: p };
  oauthStarting = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, code: 'offline', provider: p };
    const settings = await checkOAuthProviders({ force: true });
    if (!settings || !settings.ok) return { ok: false, code: 'network', provider: p };
    if (!settings[p]) return { ok: false, code: 'not_enabled', provider: p };
    let pkce;
    try { pkce = await makePkce(); } catch (e) { return { ok: false, code: 'unsupported', provider: p }; }
    const redirectTo = oauthRedirectTo();
    savePkce({ verifier: pkce.verifier, provider: p, redirectTo: redirectTo, at: Date.now() });
    const url = SB_URL + '/auth/v1/authorize'
      + '?provider=' + encodeURIComponent(p)
      + '&code_challenge=' + encodeURIComponent(pkce.challenge)
      + '&code_challenge_method=s256'
      + '&redirect_to=' + encodeURIComponent(redirectTo);
    try { window.location.assign(url); } catch (e) { return { ok: false, code: 'failed', provider: p }; }
    return { ok: true, provider: p, url: url, redirectTo: redirectTo };
  } finally {
    oauthStarting = false;
  }
}

/* 간편 로그인으로 처음 들어온 계정의 프로필 행을 한 번 만들어 준다(이미 있으면 아무것도 하지 않음) */
async function ensureOAuthProfile(uid, session, provider) {
  if (!uid || getProfile()) return;
  const s = getSession();
  if (!s || !s.access_token) return;
  const user = (session && session.user) || {};
  const meta = user.user_metadata || {};
  const prov = String(provider || userProviderOf(session) || '');
  let nick = loginIdNorm(meta.nickname || meta.name || meta.full_name || meta.user_name || meta.preferred_username || '').slice(0, 20);
  if (!nick) {
    const local = String(user.email || '').split('@')[0];
    nick = loginIdNorm(local).slice(0, 20);
  }
  if (!nick) nick = (prov === 'google' ? '구글' : prov === 'kakao' ? '카카오' : '회원') + String(uid).slice(0, 4);
  if (isReservedName(nick)) nick = (nick.slice(0, 15) + '_' + String(uid).slice(0, 4)).slice(0, 20);
  let taken = false;
  try {
    const rows = await sbGet('public_profiles?select=id&nickname=eq.' + encodeURIComponent(nick) + '&limit=1', { timeoutMs: PROFILE_TIMEOUT_MS });
    if (Array.isArray(rows) && rows[0] && String(rows[0].id) !== String(uid)) taken = true;
  } catch (e) { /* 확인 실패 시 그대로 시도 */ }
  if (taken) nick = (nick.slice(0, 15) + '_' + String(uid).slice(0, 4)).slice(0, 20);
  const now = new Date().toISOString();
  const row = {
    id: uid,
    nickname: nick,
    email: String(user.email || ''),
    provider: prov,
    nickname_changed_at: now,
    updated_at: now,
    exp: 0,
    level: 1,
    avatar_base: 'girl',
  };
  try {
    const res = await fetchWithTimeout(SB_URL + '/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + s.access_token,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify(row),
    }, 12000);
    if (!res.ok) return;
    let saved = null;
    try { saved = await res.json(); } catch (e) {}
    const savedRow = (Array.isArray(saved) && saved[0]) ? saved[0] : (saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : null);
    const rec = Object.assign({}, row, savedRow || {});
    cache.saveProfile(uid, rec);
    patchContext({ profile: rec }, 'oauth_profile_created');
  } catch (e) { /* 프로필 생성 실패는 로그인 유지에 영향 없음 */ }
}

/* ---------- 인증된 REST GET ---------- */
export async function sbGet(path, opts) {
  const o = opts || {};
  const timeoutMs = o.timeoutMs || 10000;
  const doFetch = async function () {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs);
    try {
      const s = getSession();
      const token = (s && s.access_token) || SB_KEY;
      return await fetch(SB_URL + '/rest/v1/' + path, {
        method: 'GET',
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token, Accept: 'application/json' },
        signal: ctrl.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };
  let res;
  try {
    res = await doFetch();
  } catch (e) {
    const err = new Error('network');
    err.code = 'network';
    throw err;
  }
  if (res.status === 401 && o.retryAuth !== false && getState() === AUTH_STATES.LOGGED_IN) {
    const r = await refreshSession('401');
    if (r === 'ok') {
      try { res = await doFetch(); } catch (e) {
        const err = new Error('network');
        err.code = 'network';
        throw err;
      }
    }
  }
  if (!res.ok) {
    const err = new Error('http_' + res.status);
    err.status = res.status;
    err.code = (res.status === 429) ? 'rate' : 'http';
    throw err;
  }
  try { return await res.json(); } catch (e) { return null; }
}
