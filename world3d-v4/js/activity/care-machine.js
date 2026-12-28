/* world3d-v4 · activity/care-machine.js
   1단계 모듈 분리 ①+② — 산책·낮잠 대기열의 순수 상태 머신.
   · DOM · toast · fetch · 타이머 없음. 넘겨받은 state(ST.data) 객체만 읽고 쓴다.
   · 저장 형식 v:1 유지 · 새 필드는 추가만 한다.
   · 노출 API: list · get · find · start · tick · claim · complete · reward
     (+ completeWalk · pendingRewards · canNap · consumeNap · walkedAt · markWalked · wasWalked · careLeft · fmt · ensure)
   ── ② 커밋에서 바뀐 규칙 ──
     · 산책 완료(3D 산책 종료 또는 대기열 '보상 받기')는 walkId + status + completedAt 으로 한 번만 기록 → 낮잠 1회 권한 지급
     · 보상은 walkId 기준 장부(care.rewarded)로 멱등 — 강제 종료/재시도에도 중복 지급 0 · 쿨타임에 막힌 건도 기록해 재시도 0
     · 낮잠 시작은 아이 ID 기준 낮잠 권한(napLeft)을 1 소모 — 산책 전 거부 · 완료 후 1회 허용 · 두 번째 거부
   ── 1단계 대개편 (AFK 방치 3축: 산책·청소·농사) 추가 ──
     · autoSettle: 시간칸(날짜+시간칸+dogs.id+행동) 기반 멱등 자동 정산 + 대기열에 다 된 항목 자동 수령(쿨타임 거절로 버려지지 않음)
     · 하루 상한(DAILY_HOURS) · 최대 24시간 되돌아보기 · away- 접두/입양/별이 된 아이 제외 · Trot 등 별도
     · clampClock: 미래 walkLast/타임스탬프를 now 로 clamp (폰 시계 되돌리기로 25시간 잠김 0)
     · compactRewarded: care.rewarded 무한 누적 방지 (최근 KEEP_DAYS 일만 보존 + 하드 상한)
     · bundle / claimBundle: 복귀 선물 바구니(미수령 정산 누적 → 한 번에 수령) */
(function (root) {
  'use strict';

  var WALK_MS = 60 * 60 * 1000;
  var NAP_MS = 3 * 60 * 60 * 1000;
  var WALK_CD = 60 * 60 * 1000;
  var NAP_CD = 3 * 60 * 60 * 1000;
  var MAX_QUEUE = 3;
  var MAX_NAP_CREDITS = 3;
  var MILESTONES = [50, 100, 200, 300];
  /* 1단계 대개편 · AFK 방치 3축 자동 정산 상수 (내부 전용 — UI 에 숫자·타이머 노출 0) */
  var AUTO = {
    HOUR_MS: 3600000,
    DAILY_HOURS: 12,                 /* 하루 자동 정산 상한 = 시간칸 12개 (12시간) */
    MAX_LOOKBACK_MS: 24 * 3600000,   /* 한 번에 최대 24시간 전까지 */
    KEEP_DAYS: 4,                    /* care.rewarded 자동 장부 보존 일수 (롤링) */
    MANUAL_KEEP_DAYS: 14,            /* 비자동 장부 보존 일수 */
    MAX_REWARDED: 800,               /* 장부 하드 상한 */
    TZ_MS: 9 * 3600000,              /* KST */
    REWARD: { walk: { coin: 2, exp: 2 }, clean: { coin: 1, exp: 1 }, farm: { coin: 1, exp: 1 }, walkq: { coin: 2, exp: 2 }, napq: { coin: 1, exp: 1 } }
  };
  function isObj(v){ return !!v && typeof v === 'object' && !Array.isArray(v); }
  function pad2(n){ return n < 10 ? '0' + n : '' + n; }
  function dayStr(ms){ var d = new Date(ms + AUTO.TZ_MS); return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate()); }
  function hourStr(ms){ var d = new Date(ms + AUTO.TZ_MS); return pad2(d.getUTCHours()); }
  function floorHour(ms){ return Math.floor(ms / AUTO.HOUR_MS) * AUTO.HOUR_MS; }   /* KST 는 UTC+9 정수시 → 정시 경계 동일 */
  function slotIdFor(slotT, dogKey, act){ return 'a:' + dayStr(slotT) + ':' + hourStr(slotT) + ':' + String(dogKey) + ':' + act; }
  function hash32(str){ var h = 2166136261; str = String(str == null ? '' : str); for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  /* 자동 산책 제외 필터: away-*(병원·외출) · adopted(입양) · star(별이 된 아이) · absent */
  function isAwayRoom(room){ room = String(room || ''); return room === 'adopted' || room === 'star' || /^away-/.test(room) || /^away_/.test(room); }
  function autoEligible(d){ return !!(d && (d.id || d.dogId) && !d.absent && !isAwayRoom(d.room || d.room_id)); }
  function autoDogFor(list, slotT){
    var rows = (list || []).filter(autoEligible).slice().sort(function (a, b){
      var x = String(a.id || a.dogId), y = String(b.id || b.dogId); return x < y ? -1 : (x > y ? 1 : 0);
    });
    if (!rows.length) return null;
    return rows[hash32('auto:' + dayStr(slotT) + ':' + hourStr(slotT)) % rows.length];
  }
  function autoHoursOnDay(c, day){
    var n = 0, keys = Object.keys(c.rewarded || {});
    for (var i = 0; i < keys.length; i++){ var k = keys[i]; if (k.indexOf('a:' + day + ':') === 0 && /:walk$/.test(k)) n++; }
    return n;
  }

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
    if (!isObj(c.auto)) c.auto = { last: 0 };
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
    if (typeof last === 'number' && last > t) last = t;   /* 1단계 대개편: 시계 되돌림 방어 — 미래 시각은 now 로 clamp */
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

  /* ============================================================
     1단계 대개편 — AFK 방치 3축 자동 정산 (순수 함수 · DOM 없음)
     ============================================================ */
  /* ③ 시계 되돌림 방어: 미래 타임스탬프를 now 로 clamp */
  function clampClock(state, now) {
    var c = ensure(state), t = tnow(now), changed = false;
    function cv(v){ return (typeof v === 'number' && v > t) ? t : v; }
    if (typeof c.walkLast === 'number' && c.walkLast > t){ c.walkLast = t; changed = true; }
    if (typeof c.napLast === 'number' && c.napLast > t){ c.napLast = t; changed = true; }
    if (isObj(c.auto) && typeof c.auto.last === 'number' && c.auto.last > t){ c.auto.last = t; changed = true; }
    Object.keys(c.walkedAt || {}).forEach(function (k){ if (typeof c.walkedAt[k] === 'number' && c.walkedAt[k] > t){ c.walkedAt[k] = t; changed = true; } });
    Object.keys(c.walked || {}).forEach(function (k){
      var w = c.walked[k]; if (!isObj(w)) return;
      if (typeof w.at === 'number' && w.at > t){ w.at = t; changed = true; }
      if (typeof w.lastNapAt === 'number' && w.lastNapAt > t){ w.lastNapAt = t; changed = true; }
    });
    Object.keys(c.walkLog || {}).forEach(function (k){
      var r = c.walkLog[k]; if (!isObj(r)) return;
      if (typeof r.completedAt === 'number' && r.completedAt > t){ r.completedAt = t; changed = true; }
      if (typeof r.startedAt === 'number' && r.startedAt > t){ r.startedAt = t; changed = true; }
      if (typeof r.readyAt === 'number' && r.readyAt > t){ r.readyAt = t; changed = true; }
    });
    (c.queue || []).forEach(function (e){
      if (!isObj(e)) return;
      var dur = (e.kind === 'nap') ? NAP_MS : WALK_MS;
      if (typeof e.start_at === 'number' && e.start_at > t){ var d = e.start_at - t; e.start_at = t; if (typeof e.ready_at === 'number') e.ready_at -= d; changed = true; }
      if (typeof e.ready_at === 'number' && e.start_at && e.ready_at > e.start_at + dur){ e.ready_at = e.start_at + dur; changed = true; }
    });
    return changed;
  }

  /* ② care.rewarded 비대화 방지 — 오래된 자동 장부는 날짜 기준으로, 비자동은 시각 기준으로 정리 + 하드 상한 */
  function compactRewarded(state, now) {
    var c = ensure(state), t = tnow(now);
    var cutoff = t - AUTO.KEEP_DAYS * 86400000, dayCut = dayStr(cutoff);
    var manualCut = t - AUTO.MANUAL_KEEP_DAYS * 86400000;
    var keep = {};
    (c.queue || []).forEach(function (e){ if (e && (e.walkId || e.id)) keep[e.walkId || e.id] = 1; });
    Object.keys(c.walkLog || {}).forEach(function (k){ var r = c.walkLog[k]; if (r && !r.reward) keep[k] = 1; });
    /* 완료 장부가 계약상 남아 있어야 하는 '방금 완료된 walkId' 는 보호 */
    var removed = 0, keys = Object.keys(c.rewarded || {});
    keys.forEach(function (k){
      if (keep[k]) return;
      var v = c.rewarded[k] || {};
      if (k.indexOf('a:') === 0){
        var d = k.slice(2, 10);
        if (d.length === 8 && d < dayCut){ delete c.rewarded[k]; removed++; }
        return;
      }
      var at = (typeof v.at === 'number') ? v.at : 0;
      if (at && at < manualCut){ delete c.rewarded[k]; removed++; }
    });
    keys = Object.keys(c.rewarded || {});
    if (keys.length > AUTO.MAX_REWARDED){
      keys.sort(function (a, b){ return ((c.rewarded[a] || {}).at || 0) - ((c.rewarded[b] || {}).at || 0); });
      var drop = keys.length - AUTO.MAX_REWARDED;
      for (var i = 0; i < drop; i++){ if (!keep[keys[i]] && c.rewarded[keys[i]]){ delete c.rewarded[keys[i]]; removed++; } }
    }
    Object.keys(c.walkLog || {}).forEach(function (k){
      var r = c.walkLog[k];
      if (r && r.status === 'completed' && r.reward && (r.completedAt || 0) < cutoff && !keep[k]) delete c.walkLog[k];
    });
    return removed;
  }

  function awardSlot(state, slotT, dogKey, act, now) {
    var c = ensure(state), t = tnow(now);
    var id = slotIdFor(slotT, dogKey, act);
    if (c.rewarded[id]) return null;
    var rw = AUTO.REWARD[act] || AUTO.REWARD.clean;
    c.rewarded[id] = { granted: true, auto: true, act: act, dogId: String(dogKey), coin: rw.coin, exp: rw.exp, at: t, slotAt: slotT };
    return { id: id, act: act, dogId: String(dogKey), coin: rw.coin, exp: rw.exp, at: slotT };
  }

  function bundleAdd(state, res, now) {
    var c = ensure(state), t = tnow(now);
    if (!isObj(c.bundle)) c.bundle = { coin: 0, exp: 0, walks: [], naps: 0, hours: 0, cleaned: 0, farmed: 0, at: 0, n: 0 };
    var b = c.bundle;
    if (res.coin) b.coin = (b.coin || 0) + res.coin;
    if (res.exp) b.exp = (b.exp || 0) + res.exp;
    if (res.walks && res.walks.length){ b.walks = (b.walks || []).concat(res.walks).slice(-40); }
    b.naps = (b.naps || 0) + (res.naps || 0);
    b.hours = (b.hours || 0) + (res.hours || 0);
    b.cleaned = (b.cleaned || 0) + (res.cleaned || 0);
    b.farmed = (b.farmed || 0) + (res.farmed || 0);
    b.n = (b.n || 0) + (res.collected || 0) + (res.hours || 0);
    b.at = t;
    return b;
  }
  function bundleHas(b){ return !!(isObj(b) && ((b.coin || 0) > 0 || (b.exp || 0) > 0 || (b.n || 0) > 0)); }
  function claimBundle(state) {
    var c = ensure(state);
    if (!bundleHas(c.bundle)) return null;
    var b = c.bundle; c.bundle = null;
    return b;
  }

  /* 자동 정산 — opts.dogs (dogs.id 기준 명단) · opts.now
     반환: { coin, exp, walks, naps, hours, cleaned, farmed, collected, newSlots, capped, slots, bundle } */
  function autoSettle(state, opts, now) {
    opts = opts || {};
    var c = ensure(state), t = tnow(now);
    var res = { coin: 0, exp: 0, walks: [], naps: 0, hours: 0, cleaned: 0, farmed: 0, collected: 0, newSlots: 0, capped: false, slots: [], clockClamped: false };
    clampClock(state, t);
    if (c.auto.last > t) c.auto.last = t;
    /* ① 대기열에 다 된 항목은 자동 수령 (기존 reward() 의 쿨타임 거절로 버려지지 않는다) */
    var q = (c.queue || []).slice();
    var fromQueue = {};   /* 이번 호출에서 대기열로 접수한 walkId — 아래 pendingRewards 집계에서 중복 카운트 방지 */
    for (var i = 0; i < q.length; i++){
      var e = q[i]; if (!e || t < e.ready_at) continue;
      var dkey = String(e.dogId || e.name || 'x').trim();
      if (e.kind === 'nap'){
        var cl = claim(state, e.id, t);
        if (!cl.ok) continue;
        var nA = awardSlot(state, e.ready_at - 1, dkey, 'napq', t);
        res.naps++; res.collected++;
        if (nA){ res.coin += nA.coin; res.exp += nA.exp; res.slots.push(nA); res.newSlots++; }
      } else {
        var wd = e.walkId || ('auto:' + dkey + ':' + e.ready_at);
        completeWalk(state, { walkId: wd, name: e.name, dogId: dkey, room: e.room }, Math.min(t, e.ready_at));
        fromQueue[wd] = 1; fromQueue[e.id] = 1;
        res.collected++;
      }
    }
    /* 완료만 기록되고 보상이 없는 산책(walkLog) — walkId 기준 1회 자동 정산 */
    var pend = pendingRewards(state);
    for (var p = 0; p < pend.length; p++){
      var pr = pend[p]; if (!pr || !pr.walkId) continue;
      var dk = String(pr.dogId || pr.name || 'x').trim();
      var st2 = (pr.completedAt || t) - 1;
      var s2 = awardSlot(state, st2, dk, 'walkq', t);
      var c2 = s2 ? s2.coin : 0, e2 = s2 ? s2.exp : 0;
      c.rewarded[pr.walkId] = { granted: true, auto: true, act: 'walkq', dogId: dk, coin: c2, exp: e2, at: t };
      pr.reward = { granted: true, auto: true, coin: c2, exp: e2, at: t };
      if (!fromQueue[pr.walkId]) res.collected++;
      if (s2){ res.coin += c2; res.exp += e2; res.slots.push(s2); res.newSlots++; }
      if (pr.name || dk) res.walks.push(pr.name || dk);
    }
    /* ④ 시간칸 자동 정산 — 산책·청소·농사 (날짜 + 시간칸 + dogs.id + 행동) · 하루 상한 · away 제외 */
    var dogs = Array.isArray(opts.dogs) ? opts.dogs.filter(autoEligible) : [];
    if (dogs.length){
      var lastA = (typeof c.auto.last === 'number' && isFinite(c.auto.last)) ? c.auto.last : 0;
      /* c.auto.last = 다음에 처리할 시간칸의 시작(정시 경계). 첫 실행이면 지금 시간칸은 건너뛰고 다음 정시부터 (과거 소급 0) */
      var nextSlot = lastA > 0 ? floorHour(lastA) : (floorHour(t) + AUTO.HOUR_MS);
      var minSlot = floorHour(t) - AUTO.MAX_LOOKBACK_MS;
      if (nextSlot < minSlot) nextSlot = minSlot;
      while (nextSlot + AUTO.HOUR_MS <= t){
        var day = dayStr(nextSlot);
        if (autoHoursOnDay(c, day) < AUTO.DAILY_HOURS){
          var dog = autoDogFor(dogs, nextSlot);
          if (dog){
            var dogId = String(dog.id || dog.dogId);
            var a1 = awardSlot(state, nextSlot, dogId, 'walk', t);
            var a2 = awardSlot(state, nextSlot, dogId, 'clean', t);
            var a3 = awardSlot(state, nextSlot, dogId, 'farm', t);
            var any = false;
            [a1, a2, a3].forEach(function (a){ if (!a) return; any = true; res.coin += a.coin; res.exp += a.exp; res.slots.push(a); res.newSlots++; });
            if (any){ res.hours++; if (a1) res.walks.push(dog.name || dogId); if (a2) res.cleaned++; if (a3) res.farmed++; }
          }
        } else res.capped = true;
        nextSlot += AUTO.HOUR_MS;
      }
      c.auto.last = nextSlot;
    }
    compactRewarded(state, t);
    if (res.coin || res.exp || res.collected || res.hours) bundleAdd(state, res, t);
    res.bundle = isObj(c.bundle) ? c.bundle : null;
    return res;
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
    careLeft: careLeft, fmt: fmt,
    AUTO: AUTO, clampClock: clampClock, compactRewarded: compactRewarded, autoSettle: autoSettle,
    awardSlot: awardSlot, claimBundle: claimBundle, bundleHas: bundleHas, bundleAdd: bundleAdd, autoEligible: autoEligible, isAwayRoom: isAwayRoom,
    dayStr: dayStr, hourStr: hourStr, slotIdFor: slotIdFor
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
