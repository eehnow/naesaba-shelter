/* 내사바 v4 · m-v3 · 커뮤니티 활동 EXP (v4.19 · 90번)
   - 레벨 표는 meView · world3d-v4 의 levelFromExp 와 같은 공식이다(1~10레벨 30 EXP 간격, 10레벨 뒤 22%씩 증가).
   - 저장소는 산책 화면과 같은 곳 — profiles.exp / profiles.level  (PATCH profiles?id=eq.<uid>)
   - 읽기: 로그인 직후 이미 받아 둔 profile(currentCtx.profile.exp/level)을 그대로 쓰고,
           앱으로 복귀할 때 notif.sync 가 public_profiles(level, exp) 를 한 번 읽어 맞춘다(폴링 0 · 추가 호출 0).
   - 표시: 활동 성공 직후 0.0초 낙관적 반영 → 하단 탭바 바로 위 초미세 "+N EXP" 토스트가 1.6초 만에 스르르 사라진다.
           서버 저장이 실패하면 조용히 되돌린다.
   - 반복 어뷰징 차단: 같은 활동 키(예: dog:d009 좋아요)는 하루 한 번만, 하루 상한 30 EXP, localStorage 원장. */
import { sbPatch } from '../api.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as authService from '../../m-v1/auth/authService.js';
import { kstDateKey } from './format.js';

const LEDGER_PREFIX = 'naesaba_v4_exp:';
const DAILY_CAP = 30;
const MAX_KEYS = 180;
export const EXP_GAIN = { like: 1, comment: 2, photo: 3, post: 3 };

/* meView 와 같은 표 — t[1]=0, t[2]=30, t[3]=60 … (10레벨 이후 22% 증가) */
export const EXP_TABLE = (function () {
  const t = [0, 0];
  let need = 30, acc = 0;
  for (let lv = 1; lv < 90; lv++) {
    acc += Math.round(need);
    t[lv + 1] = acc;
    if (lv >= 10) need *= 1.22;
  }
  return t;
})();

export function levelFromExp(exp) {
  exp = Math.max(0, Number(exp) || 0);
  let lv = 1;
  while (lv < EXP_TABLE.length - 1 && EXP_TABLE[lv + 1] <= exp) lv++;
  return Math.min(50, lv);
}

/* 다음 레벨까지 진행률 — 리니지식 가로 EXP 게이지용 */
export function progressOf(exp) {
  const e = Math.max(0, Math.floor(Number(exp) || 0));
  const lv = levelFromExp(e);
  const base = EXP_TABLE[lv] || 0;
  const nextAt = (EXP_TABLE[lv + 1] !== undefined) ? EXP_TABLE[lv + 1] : null;
  const need = nextAt === null ? 0 : Math.max(1, nextAt - base);
  const into = nextAt === null ? need : Math.max(0, Math.min(need, e - base));
  const pct = nextAt === null ? 100 : Math.round((into / need) * 100);
  return { exp: e, level: lv, base: base, nextAt: nextAt, need: need, into: into, remain: nextAt === null ? 0 : Math.max(0, nextAt - e), pct: pct };
}

const S = { uid: '', exp: 0, level: 1, ready: false };
let lastProfileRaw = '';   /* 같은 프로필 값이 다시 와도(리렌더) 공용 읽기·활동으로 바뀐 EXP 를 되돌리지 않는다 */
let saveChain = Promise.resolve();

function emit(delta) {
  try {
    window.dispatchEvent(new CustomEvent('v4:exp', {
      detail: { exp: S.exp, level: S.level, delta: Number(delta) || 0, progress: progressOf(S.exp) },
    }));
  } catch (e) { /* 무시 */ }
}

function applyRaw(uid, exp) {
  S.uid = String(uid || '');
  S.exp = Math.max(0, Math.floor(Number(exp) || 0));
  S.level = levelFromExp(S.exp);
  S.ready = !!S.uid;
}

/* 로그인 프로필(profiles 행)에서 — 부팅·로그인 직후 1회, 추가 요청 없음.
   같은 계정에서 이미 더 큰 EXP 를 알고 있으면(공용 읽기·활동 반영) 낡은 캐시 프로필로 되돌리지 않는다. */
export function setFromProfile(profile) {
  if (!profile || !profile.id) { S.uid = ''; S.exp = 0; S.level = 1; S.ready = false; lastProfileRaw = ''; return; }
  const uid = String(profile.id);
  const exp = Math.max(0, Math.floor(Number(profile.exp) || 0));
  const raw = uid + ':' + exp;
  if (S.uid === uid && S.ready) {
    if (lastProfileRaw === raw || exp <= S.exp) { lastProfileRaw = raw; return; }
    lastProfileRaw = raw;
    const before = S.exp;
    applyRaw(uid, exp);
    if (S.exp !== before) emit(0);
    return;
  }
  lastProfileRaw = raw;
  applyRaw(uid, exp);
  emit(0);
}

/* public_profiles 공용 읽기(level, exp) — 산책 화면에서 쌓은 레벨을 커뮤니티로 실시간 공유 */
export function applyServerRow(row) {
  if (!row || !row.id) return false;
  const uid = String(row.id);
  const exp = Number(row.exp);
  if (!isFinite(exp)) return false;
  const changed = (S.uid !== uid) || (S.exp !== Math.max(0, Math.floor(exp)));
  applyRaw(uid, exp);
  if (changed) emit(0);
  return changed;
}

/* 로그인 상태가 아니면 0 */
export function current() {
  if (authMachine.getState() !== 'LOGGED_IN') return { uid: '', exp: 0, level: 1, progress: progressOf(0), ready: false };
  if (!S.uid) {
    const p = authService.getProfile();
    if (p && p.id) applyRaw(p.id, p.exp);
  }
  return Object.assign({ uid: S.uid, ready: S.ready }, S, { progress: progressOf(S.exp) });
}

export function progress() { return progressOf(current().exp); }
export function level() { return current().level; }

function loadLedger(uid) {
  try {
    const raw = localStorage.getItem(LEDGER_PREFIX + uid);
    const o = raw ? JSON.parse(raw) : null;
    if (o && typeof o === 'object') return { day: String(o.day || ''), total: Number(o.total) || 0, keys: (o.keys && typeof o.keys === 'object') ? o.keys : {} };
  } catch (e) { /* 무시 */ }
  return { day: '', total: 0, keys: {} };
}
function saveLedger(uid, led) {
  try { localStorage.setItem(LEDGER_PREFIX + uid, JSON.stringify(led)); } catch (e) { /* 무시 */ }
}

/* 활동 성공 직후 호출: kind = like | comment | photo | post, key = 활동 대상(하루 1회) */
export function award(kind, key) {
  const amount = EXP_GAIN[kind] || 0;
  if (!amount) return 0;
  if (authMachine.getState() !== 'LOGGED_IN') return 0;
  const cur = current();
  const uid = cur.uid;
  if (!uid) return 0;

  const led = loadLedger(uid);
  const day = kstDateKey();
  if (led.day !== day) { led.day = day; led.total = 0; led.keys = {}; }
  const k = String(key || kind);
  if (led.keys[k]) return 0;                        /* 같은 대상 — 오늘 이미 받았다 */
  if (led.total >= DAILY_CAP) return 0;             /* 하루 상한 */
  const cap = Math.min(amount, DAILY_CAP - led.total);
  led.keys[k] = 1;
  led.total += cap;
  const keyList = Object.keys(led.keys);
  if (keyList.length > MAX_KEYS) {
    keyList.slice(0, keyList.length - MAX_KEYS).forEach(function (old) { delete led.keys[old]; });
  }
  saveLedger(uid, led);

  const prevLv = S.level;
  S.exp += cap;
  S.level = levelFromExp(S.exp);
  emit(cap);
  showExpToast(cap, S.level > prevLv ? S.level : 0);
  persist(uid, cap, k);
  return cap;
}

function persist(uid, cap, key) {
  saveChain = saveChain.then(function () {
    if (S.uid !== String(uid)) return null;
    const targetExp = S.exp, targetLv = S.level;
    return sbPatch('profiles?id=eq.' + encodeURIComponent(uid), {
      exp: targetExp, level: targetLv, updated_at: new Date().toISOString(),
    }).then(function () {
      return true;
    }).catch(function () {
      /* 저장 실패 → 조용히 되돌린다 (토스트는 이미 0.0초에 떴고, 다음 화면은 서버와 같은 값으로 복귀) */
      if (S.uid !== String(uid)) return false;
      S.exp = Math.max(0, S.exp - cap);
      S.level = levelFromExp(S.exp);
      const led = loadLedger(uid);
      if (led.keys[key]) { delete led.keys[key]; led.total = Math.max(0, led.total - cap); saveLedger(uid, led); }
      emit(-cap);
      return false;
    });
  }).catch(function () { /* 무시 */ });
  return saveChain;
}

/* 하단 탭바 바로 위 초미세 반투명 "+N EXP" — 0.0초 즉시, 1.6초 페이드 */
export function showExpToast(amount, levelUp) {
  if (!amount && !levelUp) return;
  let t = document.getElementById('v4-exp-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'v4-exp-toast';
    t.className = 'v4-exp-toast';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    document.body.appendChild(t);
  }
  t.textContent = (amount ? '+' + amount + ' EXP' : '') + (levelUp ? (amount ? ' · ' : '') + 'Lv.' + levelUp : '');
  t.classList.remove('on');
  try { void t.offsetWidth; } catch (e) { /* 무시 */ }
  t.classList.add('on');
  clearTimeout(t._t);
  t._t = setTimeout(function () { t.classList.remove('on'); }, 1600);
}

export function resetForTest() { S.uid = ''; S.exp = 0; S.level = 1; S.ready = false; lastProfileRaw = ''; }

export function debug() {
  const cur = current();
  return { uid: cur.uid, exp: cur.exp, level: cur.level, progress: cur.progress, table: EXP_TABLE.slice(0, 13), cap: DAILY_CAP, gain: EXP_GAIN };
}
