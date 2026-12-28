/* world3d-v4 · activity/care-machine.js
   1단계 모듈 분리 ① (동작 동일) — 산책·낮잠 대기열의 순수 상태 머신.
   · DOM · toast · fetch · 타이머 없음. 넘겨받은 state(ST.data) 객체만 읽고 쓴다.
   · 저장 형식 v:1 유지 · 새 필드는 추가만 한다.
   · 노출 API: list · get · find · start · tick · claim · complete · reward
     (+ walkedAt · markWalked · wasWalked · careLeft · fmt · ensure) */
(function (root) {
  'use strict';

  var WALK_MS = 60 * 60 * 1000;
  var NAP_MS = 3 * 60 * 60 * 1000;
  var WALK_CD = 60 * 60 * 1000;
  var NAP_CD = 3 * 60 * 60 * 1000;
  var MAX_QUEUE = 3;
  var MILESTONES = [50, 100, 200, 300];

  function ensure(state) {
    if (!state.care) state.care = {};
    var c = state.care;
    if (!Array.isArray(c.queue)) c.queue = [];
    if (!Array.isArray(c.shared)) c.shared = [];
    if (!c.walkedAt || typeof c.walkedAt !== 'object') c.walkedAt = {};
    return c;
  }

  /* ---------- 대기열 ---------- */
  function list(state) { return ensure(state).queue; }

  function get(state, id) {
    var q = list(state);
    for (var i = 0; i < q.length; i++) if (q[i] && q[i].id === id) return q[i];
    return null;
  }

  function find(state, dogId, name) {
    var q = list(state);
    for (var i = 0; i < q.length; i++) {
      if (q[i] && ((dogId && q[i].dogId && String(q[i].dogId) === String(dogId)) || (name && q[i].name === name))) return q[i];
    }
    return null;
  }

  /* ---------- 산책 기록 (v4 QA Q7: 산책 마친 아이만 낮잠 · 최근 산책 못 한 아이 추천용) ---------- */
  function walkedAt(state) { return ensure(state).walkedAt; }

  function markWalked(state, info, now) {
    var m = walkedAt(state);
    info = info || {};
    var k = String(info.dogId || info.name || '').trim();
    if (!k) return m;
    var t = (typeof now === 'number') ? now : Date.now();
    m[k] = t;
    if (info.name) m[info.name] = t;
    return m;
  }

  function wasWalked(state, info) {
    var m = walkedAt(state);
    info = info || {};
    var k = String(info.dogId || info.name || '').trim();
    return !!(k && m[k]) || !!(info.name && m[info.name]);
  }

  /* ---------- 시작 ---------- */
  function start(state, kind, info, now) {
    info = info || {};
    kind = (kind === 'nap') ? 'nap' : 'walk';
    var t = (typeof now === 'number') ? now : Date.now();
    var nm = String(info.name || '').trim() || '아이';
    var cur = find(state, info.dogId, nm);
    if (cur) {
      if (cur.kind === kind) return { ok: true, existing: true, entry: cur, reason: 'existing' };
      return { ok: false, reason: 'busy', other: cur, name: nm };
    }
    if (kind === 'nap' && !wasWalked(state, { dogId: info.dogId, name: nm })) {
      return { ok: false, reason: 'nap_locked', name: nm };
    }
    var q = list(state);
    if (q.length >= MAX_QUEUE) return { ok: false, reason: 'full', name: nm };
    var e = { id: 'q' + t.toString(36) + '_' + (q.length + 1), kind: kind, dogId: String(info.dogId || nm), name: nm,
      room: String(info.room || ''), start_at: t, ready_at: t + (kind === 'nap' ? NAP_MS : WALK_MS), notified: false };
    q.push(e);
    return { ok: true, entry: e, reason: 'started' };
  }

  /* ---------- 시간 경과: 준비 완료 표시 ---------- */
  function tick(state, now) {
    var q = list(state), t = (typeof now === 'number') ? now : Date.now();
    var changed = false, readyNow = null;
    for (var i = 0; i < q.length; i++) {
      var e = q[i]; if (!e) continue;
      if (t >= e.ready_at && !e.notified) { e.notified = true; changed = true; if (!readyNow) readyNow = e; }
    }
    return { changed: changed, readyNow: readyNow };
  }

  /* ---------- 수령: 준비된 항목을 대기열에서 꺼낸다 ---------- */
  function claim(state, id, now) {
    var t = (typeof now === 'number') ? now : Date.now();
    var e = get(state, id);
    if (!e) return { ok: false, reason: 'missing', entry: null };
    if (t < e.ready_at) return { ok: false, reason: 'wait', entry: e, left: e.ready_at - t };
    var q = list(state), i = q.indexOf(e);
    if (i >= 0) q.splice(i, 1);
    return { ok: true, entry: e, reason: 'claimed' };
  }

  /* ---------- 산책 종료(3D 에스코트 복귀): 대기열에서 빼고 마친 기록 ---------- */
  function complete(state, nameOrK, now) {
    var nm = (typeof nameOrK === 'string') ? nameOrK : ((nameOrK && (nameOrK.guestName || nameOrK.name)) || '');
    nm = String(nm || '').trim();
    if (!nm) return { ok: false, reason: 'name', removed: false, entry: null };
    var q = list(state), removed = false, hit = null;
    for (var i = q.length - 1; i >= 0; i--) {
      if (q[i] && q[i].kind === 'walk' && q[i].name === nm) { hit = q[i]; q.splice(i, 1); removed = true; break; }
    }
    markWalked(state, { dogId: hit ? hit.dogId : '', name: nm }, now);
    return { ok: true, removed: removed, entry: hit, reason: 'completed' };
  }

  /* ---------- 쿨타임 ---------- */
  function careLeft(state, kind, now) {
    var c = ensure(state);
    var t = (typeof now === 'number') ? now : Date.now();
    var last = kind === 'walk' ? c.walkLast : c.napLast;
    var used = kind === 'walk' ? c.walkUsed : c.napUsed;
    var cd = kind === 'walk' ? WALK_CD : NAP_CD;
    if (!used) return 0;                      // 가입 첫날 1회 체험 — 첫 쿨타임만 0
    return Math.max(0, cd - (t - last));
  }

  /* ---------- 보상: 산책은 1시간 쿨타임 · +1 동전 / +2 경험치 · 50/100/200/300 마일스톤,
     낮잠은 쿨타임 없이 +1 동전 / +1 경험치 (기존 v4NapHarvest 와 동일하게 상태 필드는 건드리지 않음) ---------- */
  function reward(state, kind, opts, now) {
    opts = opts || {};
    var c = ensure(state);
    var t = (typeof now === 'number') ? now : Date.now();
    if (kind === 'walk') {
      var left = careLeft(state, 'walk', t);
      if (left > 0) return { granted: false, left: left, at: t };
      c.walkUsed = (c.walkUsed || 0) + 1; c.walkLast = t; c.walks = (c.walks || 0) + 1;
      var n = c.walks, milestone = null;
      if (MILESTONES.indexOf(n) >= 0 && (c.shared || []).indexOf(n) < 0) {
        c.shared = (c.shared || []).concat([n]);
        milestone = n;
      }
      return { granted: true, coin: 1, exp: 2, walks: n, milestone: milestone, at: t };
    }
    return { granted: true, coin: 1, exp: 1, at: t };
  }

  function fmt(ms) {
    ms = Math.max(0, ms || 0);
    var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    if (h > 0) return h + '시간 ' + (m < 10 ? '0' : '') + m + '분';
    if (m > 0) return m + '분 ' + (ss < 10 ? '0' : '') + ss + '초';
    return Math.max(1, ss) + '초';
  }

  root.W3DCareMachine = {
    WALK_MS: WALK_MS, NAP_MS: NAP_MS, WALK_CD: WALK_CD, NAP_CD: NAP_CD, MAX_QUEUE: MAX_QUEUE, MILESTONES: MILESTONES,
    ensure: ensure,
    list: list, get: get, find: find,
    start: start, tick: tick, claim: claim, complete: complete, reward: reward,
    walkedAt: walkedAt, markWalked: markWalked, wasWalked: wasWalked, careLeft: careLeft, fmt: fmt
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
