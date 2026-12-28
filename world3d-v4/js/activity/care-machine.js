/* world3d-v4 · activity/care-machine.js
   1단계 모듈 분리 ①+② — 산책·낮잠 대기열의 순수 상태 머신.
   · DOM · toast · fetch · 타이머 없음. 넘겨받은 state(ST.data) 객체만 읽고 쓴다.
   · 저장 형식 v:1 유지 · 새 필드는 추가만 한다.
   · 노출 API: list · get · find · start · tick · claim · complete · reward
     (+ completeWalk · pendingRewards · canNap · consumeNap · walkedAt · markWalked · wasWalked · careLeft · fmt · ensure)
   ── ② 커밋에서 바뀐 규칙 ──
     · 산책 완료(3D 산책 종료 또는 대기열 '보상 받기')는 walkId + status + completedAt 으로 한 번만 기록 → 낮잠 1회 권한 지급
     · 보상은 walkId 기준 장부(care.rewarded)로 멱등 — 강제 종료/재시도에도 중복 지급 0 · 쿨타임에 막힌 건도 기록해 재시도 0
     · 낮잠 시작은 아이 ID 기준 낮잠 권한(napLeft)을 1 소모 — 산책 전 거부 · 완료 후 1회 허용 · 두 번째 거부 */
(function (root) {
  'use strict';

  var WALK_MS = 60 * 60 * 1000;
  var NAP_MS = 3 * 60 * 60 * 1000;
  var WALK_CD = 60 * 60 * 1000;
  var NAP_CD = 3 * 60 * 60 * 1000;
  var MAX_QUEUE = 3;
  var MAX_NAP_CREDITS = 3;
  var MILESTONES = [50, 100, 200, 300];

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function tnow(now) { return (typeof now === 'number') ? now : Date.now(); }

  function ensure(state) {
    if (!state.care) state.care = {};
    var c = state.care;
    if (!Array.isArray(c.queue)) c.queue = [];
    if (!Array.isArray(c.shared)) c.shared = [];
    if (!c.walkedAt || typeof c.walkedAt !== 'object') c.walkedAt = {};
    if (!isObj(c.walked)) c.walked = {};
    if (!isObj(c.walkLog)) c.walkLog = {};
    if (!isObj(c.rewarded)) c.rewarded = {};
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

  function getWalk(state, walkId) {
    var c = ensure(state);
    return (walkId && c.walkLog[walkId]) ? c.walkLog[walkId] : null;
  }

  /* ---------- 산책 기록 (아이 ID 기준 — 견사 ID 금지) ---------- */
  function walkedAt(state) { return ensure(state).walkedAt; }

  function markWalked(state, info, now) {
    var m = walkedAt(state);
    info = info || {};
    var k = String(info.dogId || info.name || '').trim();
    if (!k) return m;
    m[k] = tnow(now);
    return m;
  }

  function walkedRecord(state, info) {
    var c = ensure(state);
    info = info || {};
    var k = String(info.dogId || info.name || '').trim();
    var nm = String(info.name || '').trim();
    if (k && c.walked[k]) return { key: k, rec: c.walked[k] };
    if (nm && nm !== k && c.walked[nm]) return { key: nm, rec: c.walked[nm] };
    if (k && c.walkedAt[k]) return { key: k, rec: null };
    if (nm && c.walkedAt[nm]) return { key: nm, rec: null };
    return null;
  }

  function wasWalked(state, info) { return !!walkedRecord(state, info); }

  function canNap(state, info) {
    var r = walkedRecord(state, info);
    return !!(r && r.rec && (r.rec.napLeft || 0) > 0);
  }

  /* 낮잠 1회 권한 소모 — 산책 1회 완료당 1회.
     옛 세이브에서 이전된 항목(legacy:true)은 같은 완료 시각(at)을 가진 아이ID·이름 중복 키를 함께 소모한다. */
  function consumeNap(state, info, now) {
    var c = ensure(state);
    var t = tnow(now);
    var r = walkedRecord(state, info);
    if (!r || !r.rec || !((r.rec.napLeft || 0) > 0)) return { ok: false, reason: 'nap_locked' };
    if (r.rec.legacy) {
      var at = r.rec.at;
      Object.keys(c.walked).forEach(function (k) {
        var x = c.walked[k];
        if (x && x.legacy && x.at === at) x.napLeft = 0;
      });
    } else {
      r.rec.napLeft = (r.rec.napLeft || 0) - 1;
    }
    r.rec.lastNapAt = t;
    return { ok: true, key: r.key };
  }

  /* ---------- 시작 ---------- */
  function start(state, kind, info, now) {
    info = info || {};
    kind = (kind === 'nap') ? 'nap' : 'walk';
    var t = tnow(now);
    var nm = String(info.name || '').trim() || '아이';
    var dogKey = String(info.dogId || nm).trim();
    var cur = find(state, dogKey, nm);
    if (cur) {
      if (cur.kind === kind) return { ok: true, existing: true, entry: cur, reason: 'existing' };
      return { ok: false, reason: 'busy', other: cur, name: nm };
    }
    if (kind === 'nap' && !canNap(state, { dogId: dogKey, name: nm })) {
      return { ok: false, reason: 'nap_locked', name: nm };
    }
    var q = list(state);
    if (q.length >= MAX_QUEUE) return { ok: false, reason: 'full', name: nm };
    var id = 'q' + t.toString(36) + '_' + (q.length + 1);
    var walkId = (kind === 'walk') ? ('w:' + id) : '';
    var e = { id: id, kind: kind, dogId: dogKey, name: nm, room: String(info.room || ''),
      start_at: t, ready_at: t + (kind === 'nap' ? NAP_MS : WALK_MS), notified: false,
      walkId: walkId, status: 'queued', completedAt: 0 };   /* ② walkId + status + completedAt */
    if (kind === 'nap') {
      var cn = consumeNap(state, { dogId: dogKey, name: nm }, t);
      if (!cn.ok) return { ok: false, reason: 'nap_locked', name: nm };
    }
    q.push(e);
    if (kind === 'walk') {
      ensure(state).walkLog[walkId] = { walkId: walkId, kind: 'walk', dogId: dogKey, name: nm, room: e.room,
        status: 'queued', startedAt: t, readyAt: e.ready_at, completedAt: 0, napCredited: false, reward: null };
    }
    return { ok: true, entry: e, reason: 'started' };
  }

  /* ---------- 시간 경과: 준비 완료 표시 ---------- */
  function tick(state, now) {
    var q = list(state), t = tnow(now);
    var changed = false, readyNow = null;
    for (var i = 0; i < q.length; i++) {
      var e = q[i]; if (!e) continue;
      if (t >= e.ready_at && !e.notified) { e.notified = true; changed = true; if (!readyNow) readyNow = e; }
    }
    return { changed: changed, readyNow: readyNow };
  }

  /* ---------- 수령: 준비된 항목을 대기열에서 꺼낸다 ---------- */
  function claim(state, id, now) {
    var t = tnow(now);
    var e = get(state, id);
    if (!e) return { ok: false, reason: 'missing', entry: null };
    if (t < e.ready_at) return { ok: false, reason: 'wait', entry: e, left: e.ready_at - t };
    var q = list(state), i = q.indexOf(e);
    if (i >= 0) q.splice(i, 1);
    return { ok: true, entry: e, reason: 'claimed' };
  }

  /* ---------- 산책 완료 이벤트 (walkId + status + completedAt) ----------
     · 상태 전이 queued → completed 는 딱 1번만 (이미 completed 면 already:true, 낮잠 권한 재지급 0)
     · 완료 1회당 care.walked[아이ID].napLeft +1 (최대 3) · care.walkedAt[아이ID] = completedAt 미러 */
  function completeWalk(state, ref, now) {
    var c = ensure(state), t = tnow(now);
    ref = ref || {};
    var nm = String(ref.name || '').trim();
    var walkId = String(ref.walkId || '').trim();
    var q = list(state), idx = -1, hit = null;
    if (walkId) {
      for (var i = 0; i < q.length; i++) {
        if (q[i] && q[i].kind === 'walk' && (q[i].walkId === walkId || q[i].id === walkId)) { idx = i; hit = q[i]; break; }
      }
    }
    if (!hit && nm) {
      for (var j = q.length - 1; j >= 0; j--) {
        if (q[j] && q[j].kind === 'walk' && q[j].name === nm) { idx = j; hit = q[j]; break; }
      }
    }
    if (!nm && hit) nm = hit.name;
    if (!walkId && hit) walkId = hit.walkId || hit.id;
    var dogKey = String((hit && hit.dogId) || ref.dogId || nm).trim();
    if (!dogKey) return { ok: false, reason: 'name', completed: false, already: false, removed: false, entry: null, walkId: walkId };
    if (!walkId) walkId = 'auto:' + dogKey + ':' + t;
    var existing = c.walkLog[walkId];
    if (existing && existing.status === 'completed') {
      if (hit && idx >= 0) q.splice(idx, 1);
      return { ok: true, completed: false, already: true, removed: !!hit, entry: hit, walkId: walkId,
        dogId: existing.dogId, name: existing.name, credited: false };
    }
    var rec = existing || { walkId: walkId, kind: 'walk', dogId: dogKey, name: nm,
      room: (hit && hit.room) || String(ref.room || ''), status: 'queued',
      startedAt: hit ? hit.start_at : t, readyAt: hit ? hit.ready_at : 0,
      completedAt: 0, napCredited: false, reward: null };
    c.walkLog[walkId] = rec;
    rec.status = 'completed'; rec.completedAt = t;
    rec.dogId = dogKey;
    if (nm) rec.name = nm;
    if (hit && idx >= 0) q.splice(idx, 1);
    if (hit) { hit.status = 'completed'; hit.completedAt = t; }
    var credited = false;
    if (!rec.napCredited && rec.dogId) {
      var w = c.walked[rec.dogId];
      if (!isObj(w)) w = { at: t, walkId: walkId, napLeft: 0 };
      w.at = t; w.walkId = walkId; w.legacy = false;
      w.napLeft = Math.min(MAX_NAP_CREDITS, (w.napLeft || 0) + 1);
      c.walked[rec.dogId] = w;
      rec.napCredited = true;
      credited = true;
    }
    if (rec.dogId) c.walkedAt[rec.dogId] = t;
    return { ok: true, completed: true, already: false, removed: !!hit, entry: hit, walkId: walkId, dogId: rec.dogId, name: rec.name, credited: credited };
  }

  /* 기존 이름 호환: complete(state, nameOrK, now) → completeWalk */
  function complete(state, nameOrK, now) {
    var nm = (typeof nameOrK === 'string') ? nameOrK : ((nameOrK && (nameOrK.guestName || nameOrK.name)) || '');
    nm = String(nm || '').trim();
    var ref = { name: nm };
    if (nameOrK && typeof nameOrK === 'object') { if (nameOrK.dogId) ref.dogId = nameOrK.dogId; if (nameOrK.walkId) ref.walkId = nameOrK.walkId; }
    var r = completeWalk(state, ref, now);
    return { ok: r.ok, removed: !!r.removed, entry: r.entry, reason: 'completed', walkId: r.walkId };
  }

  /* 완료는 됐는데 보상 기록이 없는 산책(강제 종료 등) — 다음 eval 에서 1회만 지급 재개 */
  function pendingRewards(state) {
    var c = ensure(state), out = [];
    Object.keys(c.walkLog).forEach(function (id) {
      var r = c.walkLog[id];
      if (r && r.status === 'completed' && !r.reward) out.push(r);
    });
    return out;
  }

  /* ---------- 쿨타임 ---------- */
  function careLeft(state, kind, now) {
    var c = ensure(state);
    var t = tnow(now);
    var last = kind === 'walk' ? c.walkLast : c.napLast;
    var used = kind === 'walk' ? c.walkUsed : c.napUsed;
    var cd = kind === 'walk' ? WALK_CD : NAP_CD;
    if (!used) return 0;                      // 가입 첫날 1회 체험 — 첫 쿨타임만 0
    return Math.max(0, cd - (t - last));
  }

  /* ---------- 보상 (멱등 장부 care.rewarded[walkId]) ----------
     산책: 1시간 쿨타임 · +1 동전 / +2 경험치 · 50/100/200/300 마일스톤.
     낮잠: 쿨타임 없이 +1 동전 / +1 경험치 (기존 v4NapHarvest 와 동일하게 상태 필드는 건드리지 않음). */
  function reward(state, kind, opts, now) {
    opts = opts || {};
    var c = ensure(state);
    var t = tnow(now);
    if (kind === 'walk') {
      var nm = opts.name || '';
      var walkId = String(opts.walkId || '');
      if (!walkId && nm) {
        var pend = null;
        Object.keys(c.walkLog).forEach(function (id) {
          var r = c.walkLog[id];
          if (r && r.status === 'completed' && !r.reward && r.name === nm) {
            if (!pend || (r.completedAt || 0) >= (pend.completedAt || 0)) pend = r;
          }
        });
        if (pend) walkId = pend.walkId;
      }
      if (!walkId && opts.id) walkId = String(opts.id);
      if (walkId && c.rewarded[walkId]) {
        var prev = c.rewarded[walkId];
        return { granted: false, duplicate: true, alreadyGranted: !!prev.granted, coin: 0, exp: 0, at: t, walkId: walkId };
      }
      var left = careLeft(state, 'walk', t);
      var rec = null;
      if (walkId) {
        rec = c.walkLog[walkId];
        if (!rec) rec = c.walkLog[walkId] = { walkId: walkId, kind: 'walk', dogId: String(opts.dogId || ''), name: nm, room: '', status: 'completed', startedAt: t, readyAt: 0, completedAt: t, napCredited: false, reward: null };
      }
      if (left > 0) {
        if (walkId) c.rewarded[walkId] = { granted: false, reason: 'cooldown', left: left, at: t };
        if (rec) rec.reward = { granted: false, reason: 'cooldown', at: t };
        return { granted: false, left: left, at: t, walkId: walkId };
      }
      c.walkUsed = (c.walkUsed || 0) + 1; c.walkLast = t; c.walks = (c.walks || 0) + 1;
      var n = c.walks, milestone = null;
      if (MILESTONES.indexOf(n) >= 0 && (c.shared || []).indexOf(n) < 0) {
        c.shared = (c.shared || []).concat([n]);
        milestone = n;
      }
      if (walkId) c.rewarded[walkId] = { granted: true, coin: 1, exp: 2, walks: n, milestone: milestone, at: t };
      if (rec) rec.reward = { granted: true, coin: 1, exp: 2, walks: n, at: t };
      return { granted: true, coin: 1, exp: 2, walks: n, milestone: milestone, at: t, walkId: walkId };
    }
    var nid = String(opts.id || opts.walkId || '');
    if (nid && c.rewarded[nid]) return { granted: false, duplicate: true, alreadyGranted: true, coin: 0, exp: 0, at: t };
    if (nid) c.rewarded[nid] = { granted: true, coin: 1, exp: 1, at: t };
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
    WALK_MS: WALK_MS, NAP_MS: NAP_MS, WALK_CD: WALK_CD, NAP_CD: NAP_CD, MAX_QUEUE: MAX_QUEUE, MAX_NAP_CREDITS: MAX_NAP_CREDITS, MILESTONES: MILESTONES,
    ensure: ensure,
    list: list, get: get, find: find,
    start: start, tick: tick, claim: claim, complete: complete, completeWalk: completeWalk, reward: reward,
    pendingRewards: pendingRewards, getWalk: getWalk,
    walkedAt: walkedAt, markWalked: markWalked, wasWalked: wasWalked, walkedRecord: walkedRecord, canNap: canNap, consumeNap: consumeNap,
    careLeft: careLeft, fmt: fmt
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
