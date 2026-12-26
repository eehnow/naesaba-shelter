/* 내사바 v4 · m-v1 · uid 태깅 오프라인 큐
   - 모든 항목에 uid 를 붙여 저장한다. (소유자 없는 항목은 만들지 않는다)
   - 전송(플러시) 직전에 반드시 이중 검증한다:
       ① authMachine.state === 'LOGGED_IN'
       ② 현재 세션의 user.id === item.uid
     불일치·만료·로그아웃 상태면 절대 전송하지 않고 그대로 대기시킨다.
   - 전송 경로(transport)는 2단계에서 연결한다. 기본값은 null 이며, 그때는 아무것도 보내지 않고 항목을 그대로 남긴다.
   - 여러 탭이 동시에 플러시하지 않도록 Web Locks('naesaba_v4_queue_flush')로 직렬화하고, 잠금 안에서 큐를 다시 읽는다. */
import { V4_QUEUE_KEY } from '../config/env.js';
import { getState } from '../auth/authMachine.js';
import { getSession } from '../auth/authService.js';

let transport = null;
let flushing = null;

function readQueue() {
  try {
    const raw = localStorage.getItem(V4_QUEUE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function writeQueue(arr) {
  try { localStorage.setItem(V4_QUEUE_KEY, JSON.stringify(arr)); } catch (e) { /* 저장소 오류는 조용히 */ }
}

function newId() {
  return 'q_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

/* 전송 경로 등록 (2단계 데이터 저장소가 연결한다. 테스트에서도 이 함수로 모의 전송자를 꽂는다) */
export function setTransport(fn) {
  transport = typeof fn === 'function' ? fn : null;
}

export function getTransport() { return transport; }

export function loadQueue() { return readQueue(); }

export function enqueue(uid, kind, payload) {
  const owner = uid === undefined || uid === null ? '' : String(uid).trim();
  if (!owner) throw new Error('[v4] syncQueue: uid 가 없는 항목은 넣을 수 없습니다');
  const item = {
    id: newId(),
    uid: owner,
    kind: String(kind || 'record'),
    payload: payload === undefined ? null : payload,
    createdAt: new Date().toISOString(),
    tries: 0,
  };
  const q = readQueue();
  q.push(item);
  writeQueue(q);
  return item;
}

export function listQueue(uid) {
  const q = readQueue();
  if (uid === undefined || uid === null || uid === '') return q;
  return q.filter(function (it) { return it && String(it.uid) === String(uid); });
}

export function countForUid(uid) {
  if (!uid) return 0;
  return listQueue(uid).length;
}

export function sameUid(a, b) {
  return String(a) === String(b);
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* 플러시. opts: { onSent(item), transport } — state/session 은 항상 라이브 값을 읽는다. */
export function flush(opts) {
  if (flushing) return flushing;
  const o = opts || {};
  const run = async function () {
    const result = { sent: 0, skippedOtherUid: 0, left: 0, reason: '' };
    const q = readQueue();
    result.left = q.length;

    // 1차 검증: 로그인 상태인가
    if (getState() !== 'LOGGED_IN') { result.reason = 'not_logged_in'; return result; }
    const session = getSession();
    const uid = (session && session.user && session.user.id) ? String(session.user.id) : '';
    if (!uid) { result.reason = 'no_uid'; return result; }
    if (!q.length) { result.reason = 'empty'; return result; }
    if (!session.access_token) { result.reason = 'no_token'; return result; }

    const send = (o.transport !== undefined) ? o.transport : transport;
    if (typeof send !== 'function') { result.reason = 'no_transport'; return result; }

    for (let i = 0; i < q.length; i++) {
      const item = q[i];
      if (!item || !item.uid || !item.id) continue;
      // 남의 계정 항목은 절대 보내지 않는다. (그대로 큐에 남는다)
      if (String(item.uid) !== uid) { result.skippedOtherUid++; continue; }

      // 2차 검증 — 항목을 보내기 직전에 라이브 상태로 다시 확인한다.
      const liveState = getState();
      const liveSession = getSession();
      const liveUid = (liveSession && liveSession.user && liveSession.user.id) ? String(liveSession.user.id) : '';
      if (liveState !== 'LOGGED_IN' || liveUid !== String(item.uid)) {
        result.reason = 'guard_changed';
        break;
      }

      let ok = false;
      try {
        const res = await send(Object.assign({}, item));
        ok = !(res === false || (res && res.ok === false));
      } catch (e) {
        ok = false;
      }
      const latest = readQueue();
      if (ok) {
        // 성공: 이 항목만 큐에서 제거
        writeQueue(latest.filter(function (x) { return x && x.id !== item.id; }));
        result.sent++;
        if (typeof o.onSent === 'function') {
          try { o.onSent(item); } catch (e) { /* 콜백 오류는 전송 결과를 뒤집지 않는다 */ }
        }
      } else {
        writeQueue(latest.map(function (x) {
          return (x && x.id === item.id) ? Object.assign({}, x, { tries: (Number(x.tries) || 0) + 1 }) : x;
        }));
        result.reason = 'transport_failed';
      }
    }
    result.left = readQueue().length;
    return result;
  };

  let p;
  try {
    if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
      p = navigator.locks.request('naesaba_v4_queue_flush', run);
    } else {
      p = Promise.resolve().then(run);
    }
  } catch (e) {
    p = Promise.resolve().then(run);
  }
  flushing = Promise.resolve(p).catch(function () {
    return { sent: 0, skippedOtherUid: 0, left: readQueue().length, reason: 'error' };
  }).finally(function () { flushing = null; });
  return flushing;
}

/* 테스트·복구용: 특정 uid 의 항목만 비운다 */
export function clearForUid(uid) {
  if (!uid) return 0;
  const before = readQueue();
  const after = before.filter(function (it) { return String(it.uid) !== String(uid); });
  writeQueue(after);
  return before.length - after.length;
}
