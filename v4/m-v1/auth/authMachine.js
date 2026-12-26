/* 내사바 v4 · m-v1 · 단일 4상태 인증 머신
   상태: LOADING → (세션 복원) → GUEST | LOGGED_IN | NEEDS_REAUTH

   안전 규칙(4중 검수):
   - 부팅은 항상 LOADING 으로 시작한다. 세션 복원이 끝나기 전에는 GUEST 화면을 띄우지 않는다.
   - 오프라인 · DB 지연 · 타임아웃 · 500/429 · 닉네임 없음 → 절대 로그아웃(GUEST)이 아니다. LOGGED_IN 유지 + 네트워크 배지로만 표시.
   - 명확한 토큰 폐기(invalid_grant 등)일 때만 NEEDS_REAUTH. (토큰·캐시·기록은 지우지 않는다)
   - GUEST 로 가는 길은 명시적 로그아웃(explicit_signout) 또는 다른 탭의 로그아웃(storage_signout) 뿐이다.
*/
export const AUTH_STATES = Object.freeze({
  LOADING: 'LOADING',
  GUEST: 'GUEST',
  LOGGED_IN: 'LOGGED_IN',
  NEEDS_REAUTH: 'NEEDS_REAUTH',
});

const ALLOWED = {
  LOADING: ['GUEST', 'LOGGED_IN', 'NEEDS_REAUTH'],
  GUEST: ['LOGGED_IN'],
  LOGGED_IN: ['LOGGED_IN', 'NEEDS_REAUTH', 'GUEST'],
  NEEDS_REAUTH: ['NEEDS_REAUTH', 'LOGGED_IN', 'GUEST'],
};

/* LOGGED_IN / NEEDS_REAUTH → GUEST 는 '사용자가 직접 로그아웃'했거나 '다른 탭이 로그아웃'했을 때만 허용한다. */
const GUEST_REASONS = new Set(['explicit_signout', 'storage_signout']);

const initialOnline = (typeof navigator !== 'undefined') ? (navigator.onLine !== false) : true;

let state = AUTH_STATES.LOADING;
let context = Object.freeze({
  session: null,
  user: null,
  profile: null,
  online: initialOnline,
  reason: 'boot',
});
let history = [{ from: null, to: AUTH_STATES.LOADING, reason: 'boot', at: Date.now() }];
const listeners = new Set();

export function getState() { return state; }
export function getContext() { return context; }
export function getHistory() { return history.slice(); }
export function listenerCount() { return listeners.size; }

export function subscribe(fn) {
  if (typeof fn !== 'function') return function noop() {};
  listeners.add(fn);
  return function unsubscribe() { listeners.delete(fn); };
}

function emit() {
  listeners.forEach(function (fn) {
    try { fn(state, context); } catch (e) {
      if (typeof console !== 'undefined') console.warn('[v4] auth state listener error', e);
    }
  });
}

export function transition(next, patch, reason) {
  if (!Object.prototype.hasOwnProperty.call(ALLOWED, next)) {
    throw new Error('[v4] unknown auth state: ' + next);
  }
  if (ALLOWED[state].indexOf(next) < 0) {
    console.warn('[v4] blocked auth transition', state, '->', next, reason || '');
    return false;
  }
  if (next === AUTH_STATES.GUEST && (state === AUTH_STATES.LOGGED_IN || state === AUTH_STATES.NEEDS_REAUTH) && !GUEST_REASONS.has(reason || '')) {
    console.warn('[v4] blocked logout transition (only explicit sign-out can leave LOGGED_IN)', reason || '');
    return false;
  }
  const from = state;
  state = next;
  context = Object.freeze(Object.assign({}, context, patch || {}, { reason: reason || context.reason }));
  history.push({ from: from, to: next, reason: reason || '', at: Date.now() });
  if (history.length > 200) history = history.slice(-200);
  emit();
  return true;
}

/* 상태는 그대로 두고 컨텍스트(세션·프로필·온라인 여부)만 갱신한다. */
export function patchContext(patch, reason) {
  const nextPatch = Object.assign({}, patch || {});
  if (reason) nextPatch.reason = reason;
  context = Object.freeze(Object.assign({}, context, nextPatch));
  emit();
}
