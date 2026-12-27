/* 내사바 v4 · m-v1 · 중앙 오버레이 관리
   목표: 어떤 오버레이도 게임/기저 화면 입력을 영구 차단하지 못하게 한다.
   - 한 번에 하나만 열린다. 새 오버레이를 열면 이전 것은 닫힌다.
   - 스택이 비면 #app 의 inert 를 반드시 해제하고 오버레이 루트를 완전히 숨긴다(pointer-events 없음).
   - DOM 에서 사라진 오버레이, 최대 수명(기본 5분)이 지난 오버레이는 watchdog 이 회수한다.
   - Esc(뒤로 가기)로 닫을 수 있는 오버레이는 닫는다. */
export const MAX_OVERLAY_MS = 5 * 60 * 1000;
const WATCHDOG_MS = 1000;

const entries = new Map();
let stack = [];
let rootEl = null;
let baseEl = null;
let watchdogTimer = null;
let escBound = false;
let changeListener = null;

/* 셸(뒤로가기 history 가드)이 오버레이가 열리고 닫힐 때마다 알림을 받는다 */
export function setChangeListener(fn) {
  changeListener = (typeof fn === 'function') ? fn : null;
  if (changeListener) { try { changeListener(); } catch (e) {} }
}
function notifyChange() {
  if (changeListener) { try { changeListener(); } catch (e) {} }
}

export function initOverlayManager(opts) {
  const o = opts || {};
  rootEl = o.rootEl || document.getElementById('v4-overlay-root');
  baseEl = o.baseEl || document.getElementById('app');
  if (!escBound && typeof document !== 'undefined') {
    escBound = true;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && stack.length) {
        const top = entries.get(stack[stack.length - 1]);
        if (top && top.dismissible) { e.preventDefault(); closeOverlay(top.id, 'escape'); }
      }
    });
  }
  if (!watchdogTimer && typeof setInterval !== 'undefined') {
    watchdogTimer = setInterval(watchdogTick, WATCHDOG_MS);
  }
  syncRoot();
}

export function registerOverlay(def) {
  if (!def || !def.id || !def.el) throw new Error('[v4] overlay id and el are required');
  const entry = {
    id: String(def.id),
    el: def.el,
    dismissible: def.dismissible !== false,
    ttlMs: (typeof def.ttlMs === 'number' && def.ttlMs > 0) ? def.ttlMs : MAX_OVERLAY_MS,
    onOpen: typeof def.onOpen === 'function' ? def.onOpen : null,
    onClose: typeof def.onClose === 'function' ? def.onClose : null,
    openedAt: 0,
  };
  entries.set(entry.id, entry);
  if (entry.el && entry.el.classList) entry.el.classList.remove('is-open');
  if (entry.el && entry.el.setAttribute) entry.el.setAttribute('aria-hidden', 'true');
  return entry;
}

export function openOverlay(id) {
  const entry = entries.get(String(id));
  if (!entry) { console.warn('[v4] unknown overlay', id); return false; }
  stack.slice().forEach(function (openId) {
    if (openId !== entry.id) closeOverlay(openId, 'replaced');
  });
  if (stack.indexOf(entry.id) < 0) stack.push(entry.id);
  entry.openedAt = Date.now();
  if (rootEl && entry.el && entry.el.parentElement !== rootEl) rootEl.appendChild(entry.el);
  if (entry.el && entry.el.classList) entry.el.classList.add('is-open');
  if (entry.el && entry.el.setAttribute) entry.el.setAttribute('aria-hidden', 'false');
  if (entry.onOpen) { try { entry.onOpen(); } catch (e) { console.warn('[v4] overlay onOpen error', e); } }
  syncRoot();
  notifyChange();
  return true;
}

export function closeOverlay(id, reason) {
  const key = String(id);
  const idx = stack.indexOf(key);
  if (idx < 0) return false;
  stack.splice(idx, 1);
  const entry = entries.get(key);
  if (entry) {
    if (entry.el && entry.el.classList) entry.el.classList.remove('is-open');
    if (entry.el && entry.el.setAttribute) entry.el.setAttribute('aria-hidden', 'true');
    if (entry.onClose) { try { entry.onClose(reason || 'closed'); } catch (e) { console.warn('[v4] overlay onClose error', e); } }
  }
  syncRoot();
  notifyChange();
  return true;
}

export function closeTopOverlay(reason) {
  if (!stack.length) return false;
  const entry = entries.get(stack[stack.length - 1]);
  if (entry && !entry.dismissible) return false;
  return closeOverlay(stack[stack.length - 1], reason || 'close_top');
}

export function resetAllOverlays(reason) {
  stack.slice().forEach(function (id) { closeOverlay(id, reason || 'reset'); });
}

export function isAnyOpen() { return stack.length > 0; }
export function isBlocking() { return stack.length > 0; }
export function getStack() { return stack.slice(); }

function syncRoot() {
  const open = stack.length > 0;
  if (rootEl) {
    rootEl.classList.toggle('is-open', open);
    rootEl.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
  if (baseEl) {
    if (open) baseEl.setAttribute('inert', '');
    else baseEl.removeAttribute('inert');
  }
}

function watchdogTick() {
  const now = Date.now();
  stack.slice().forEach(function (id) {
    const e = entries.get(id);
    if (!e || !e.el || !e.el.isConnected) { closeOverlay(id, 'watchdog_detached'); return; }
    if (e.dismissible && now - e.openedAt > e.ttlMs) closeOverlay(id, 'watchdog_ttl');
  });
}
