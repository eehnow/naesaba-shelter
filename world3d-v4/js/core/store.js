/* world3d-v4 · core/store.js
   1단계 모듈 분리 ①+② — 저장 상태 기본값·보정·로드·저장 + ② 동기화 충돌 방지(Lost Update 차단).
   · 일반 <script> (type="module" 금지) · 저장 형식 v:1 절대 유지 · 새 필드는 추가만 한다.
   · index.html 의 stDefault / stFixData / stLoadLocal / stSave (+ stPull / stPush) 가 이 모듈로 위임한다.
   · 롤백 플래그 localStorage['naesaba-v4-care-engine'] === 'legacy' 또는 이 스크립트 로드 실패 시
     index.html 기존 본문 경로로 자동 폴백한다.
   ── ② 커밋에서 추가된 v:1 내부 필드(추가만) ──
     care.walked   { 아이ID: { at, walkId, napLeft, legacy? } }   산책 완료 1회 → 낮잠 1회 권한
     care.walkLog  { walkId: { walkId, kind, dogId, name, room, status, startedAt, readyAt, completedAt, napCredited, reward } }
     care.rewarded { id: { granted, coin, exp, ..., at } }         보상 지급 멱등 장부(중복 지급 0)
     _rev(숫자) · _at(ms) · _ts({ 섹션: ms })                      저장 버전·시각 — 오래된 탭이 최신 세이브를 덮어쓰지 않게 */
(function (root) {
  'use strict';

  var KEY = 'naesaba-v4-world-state';
  var META_KEYS = { _rev: 1, _at: 1, _ts: 1 };

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function clone(o) { return (o === undefined) ? undefined : JSON.parse(JSON.stringify(o)); }
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

  function defaults() {
    return { v: 1, slots: {}, poops: {},
      ward: { human: { hair: false, hat: null, vest: false, scarf: false }, pet: { neck: null, head: null, back: null } },
      att: { days: [] },
      care: { walkUsed: 0, walkLast: 0, napUsed: 0, napLast: 0, walks: 0, shared: [], queue: [], walkedAt: {}, lastEval: 0,
        walked: {}, walkLog: {}, rewarded: {}, auto: { last: 0 } },   /* auto: AFK 자동 정산 다음 시간칸 (1단계 대개편) */
      legend: 0, legends: [], rares: {}, rareCards: [], gifts: {}, legendSeeds: 0, gardenBag: {}, gardenPlaced: [] };
  }

  /* 기존 stFixData 와 같은 규칙 — v:1 이 아니면 기본값, 빠진 필드만 채우고 기존 값·알 수 없는 필드는 그대로 둔다.
     ② 추가: walked·walkLog·rewarded·_rev·_at·_ts 를 채우고, 옛 walkedAt(숫자)만 있으면 walked 로 "1회 낮잠 권한"만 이전한다. */
  function fix(d) {
    var df = defaults();
    if (!d || d.v !== 1) return df;
    if (!d.slots) d.slots = df.slots;
    if (!d.poops) d.poops = df.poops;
    if (!d.ward || !d.ward.human || !d.ward.pet) d.ward = df.ward;
    if (!d.att || !Array.isArray(d.att.days)) d.att = df.att;
    if (!d.care) d.care = df.care;
    if (!Array.isArray(d.care.shared)) d.care.shared = [];
    if (!Array.isArray(d.care.queue)) d.care.queue = [];
    if (!d.care.walkedAt || typeof d.care.walkedAt !== 'object') d.care.walkedAt = {};
    if (!isObj(d.care.walked)) d.care.walked = {};
    if (!isObj(d.care.walkLog)) d.care.walkLog = {};
    if (!isObj(d.care.rewarded)) d.care.rewarded = {};
    if (!isObj(d.care.auto)) d.care.auto = { last: 0 };
    if (d.care.bundle != null && !isObj(d.care.bundle)) d.care.bundle = null;
    /* ② 구형 walkedAt(아이ID/이름 → 완료 시각 숫자) → walked 로 1회 낮잠 권한 이전.
       새 walked 가 이미 있으면 건너뛴다(재실행 안전). 값은 객체 { at, walkId:'', napLeft:1, legacy:true }. */
    try {
      var wa = d.care.walkedAt, wk = d.care.walked;
      var wkeys = Object.keys(wa);
      for (var wi = 0; wi < wkeys.length; wi++) {
        var wk0 = wkeys[wi], ts0 = wa[wk0];
        if (typeof ts0 !== 'number' || !ts0) continue;
        if (wk[wk0] && typeof wk[wk0] === 'object') continue;
        wk[wk0] = { at: ts0, walkId: '', napLeft: 1, legacy: true };
      }
    } catch (eWk0) {}
    if (!Array.isArray(d.legends)) d.legends = [];
    if (!d.gardenBag || typeof d.gardenBag !== 'object') d.gardenBag = {};
    if (!Array.isArray(d.gardenPlaced)) d.gardenPlaced = [];
    if (!d.rares || typeof d.rares !== 'object') d.rares = {};
    if (!Array.isArray(d.rareCards)) d.rareCards = [];
    if (!d.gifts || typeof d.gifts !== 'object') d.gifts = {};
    if (typeof d.legendSeeds !== 'number') d.legendSeeds = 0;
    if (typeof d._rev !== 'number' || !isFinite(d._rev)) d._rev = 0;
    if (typeof d._at !== 'number' || !isFinite(d._at)) d._at = 0;
    if (!isObj(d._ts)) d._ts = {};
    return d;
  }

  function getStorage(storage) {
    if (storage) return storage;
    try { return root.localStorage; } catch (e) { return null; }
  }

  function load(storage) {
    var s = getStorage(storage), d = null;
    try { d = JSON.parse((s && s.getItem(KEY)) || 'null'); } catch (e) { d = null; }
    d = fix(d);
    /* 밭(작물) 사라짐 보호: 저장이 다른 탭·동기화로 덮여도 최근 심은 기록을 백업에서 되살린다 */
    try {
      var b = JSON.parse((s && s.getItem('naesaba-v4-slots-backup')) || 'null');
      if (b && typeof b === 'object') {
        if (!isObj(d.slots)) d.slots = {};
        var ch = false;
        Object.keys(b).forEach(function (k) {
          var cur = d.slots[k], old = b[k];
          if (!cur) { d.slots[k] = clone(old); ch = true; }
          else if (old && old.p && cur && cur.p && old.p > cur.p) { d.slots[k] = clone(old); ch = true; }
        });
        if (ch) { if (!isObj(d._ts)) d._ts = {}; d._ts.slots = Date.now(); }
      }
    } catch (eBk) {}
    return d;
  }

  function save(data, storage) {
    var s = getStorage(storage);
    if (!data || !s) return false;
    try { s.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
  }

  /* ============================================================
     ② 저장 버전·섹션 타임스탬프 (Lost Update 차단용 — v:1 내부 추가 필드)
     ============================================================ */
  function stripMeta(d) {
    var o = {};
    if (!d) return o;
    Object.keys(d).forEach(function (k) { if (!META_KEYS[k]) o[k] = d[k]; });
    return o;
  }
  function sameSave(a, b) {
    try { return JSON.stringify(stripMeta(a)) === JSON.stringify(stripMeta(b)); } catch (e) { return false; }
  }
  function stampOf(d, key) { return (d && d._ts && typeof d._ts[key] === 'number') ? d._ts[key] : 0; }

  /* 로컬 변경 표시: _rev +1 · _at=now · 바뀐 섹션(과 care 하위 필드)만 _ts=now.
     prev: 직전 저장 스냅샷(없으면 모든 섹션 변경으로 본다). */
  function touch(data, now, prev) {
    if (!data || typeof data !== 'object') return data;
    now = (typeof now === 'number') ? now : Date.now();
    data._rev = (typeof data._rev === 'number' ? data._rev : 0) + 1;
    data._at = now;
    if (!isObj(data._ts)) data._ts = {};
    var ts = data._ts, keys = {};
    Object.keys(data).forEach(function (k) { if (!META_KEYS[k]) keys[k] = 1; });
    if (prev) Object.keys(prev).forEach(function (k) { if (!META_KEYS[k]) keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      var changed = !prev;
      if (!changed) { try { changed = JSON.stringify(prev[k]) !== JSON.stringify(data[k]); } catch (e) { changed = true; } }
      if (!changed) return;
      ts[k] = now;
      if (k === 'care' && isObj(data.care)) {
        var lc = data.care, pc = (prev && isObj(prev.care)) ? prev.care : {};
        var sks = {};
        Object.keys(pc).forEach(function (s) { sks[s] = 1; });
        Object.keys(lc).forEach(function (s) { sks[s] = 1; });
        Object.keys(sks).forEach(function (sk) {
          var diff = false;
          try { diff = JSON.stringify(pc[sk]) !== JSON.stringify(lc[sk]); } catch (e2) { diff = true; }
          if (diff) ts['care.' + sk] = now;
        });
      }
    });
    return data;
  }

  /* 두 세이브 병합: 섹션별 _ts 가 큰 쪽(최신 수정)을 채택, 같으면 _at 이 큰 쪽, 그래도 같으면 원격.
     care 는 하위 필드(care.queue · care.walks · care.walkedAt …) 단위로 비교한다. */
  function mergeSave(local, remote, now) {
    local = fix(clone(local || {}));
    remote = fix(clone(remote || {}));
    var out = {}, tsOut = {};
    var lAt = local._at || 0, rAt = remote._at || 0;
    var keys = {};
    Object.keys(local).forEach(function (k) { if (!META_KEYS[k]) keys[k] = 1; });
    Object.keys(remote).forEach(function (k) { if (!META_KEYS[k]) keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      var lts = stampOf(local, k), rts = stampOf(remote, k);
      if (k === 'care') {
        var lc = local.care || {}, rc = remote.care || {};
        var careOut = {}, sks = {};
        Object.keys(lc).forEach(function (s) { sks[s] = 1; });
        Object.keys(rc).forEach(function (s) { sks[s] = 1; });
        Object.keys(sks).forEach(function (sk) {
          var ls = stampOf(local, 'care.' + sk), rs = stampOf(remote, 'care.' + sk);
          if (!ls && !rs) { ls = lts; rs = rts; }        // 하위 스탬프가 없는 옛 세이브는 care 전체 스탬프로
          var hasL = has(lc, sk), hasR = has(rc, sk), src;
          if (ls > rs) src = lc[sk];
          else if (rs > ls) src = rc[sk];
          else if (hasL && !hasR) src = lc[sk];
          else if (!hasL && hasR) src = rc[sk];
          else if (lAt > rAt) src = lc[sk];
          else src = rc[sk];
          if (hasL || hasR) careOut[sk] = clone(src);
          if (stampOf(local, 'care.' + sk) || stampOf(remote, 'care.' + sk)) tsOut['care.' + sk] = Math.max(stampOf(local, 'care.' + sk), stampOf(remote, 'care.' + sk));
        });
        out.care = careOut;
        if (lts || rts) tsOut.care = Math.max(lts, rts);
        return;
      }
      var hasL2 = has(local, k), hasR2 = has(remote, k), pick;
      if (lts > rts) pick = local[k];
      else if (rts > lts) pick = remote[k];
      else if (hasL2 && !hasR2) pick = local[k];
      else if (!hasL2 && hasR2) pick = remote[k];
      else if (lAt > rAt) pick = local[k];
      else pick = remote[k];
      out[k] = clone(pick);
      if (lts || rts) tsOut[k] = Math.max(lts, rts);
    });
    out.v = 1;
    out._ts = tsOut;
    out._rev = Math.max(local._rev || 0, remote._rev || 0) + 1;
    out._at = Math.max(lAt, rAt, now || 0);
    return out;
  }

  function normMeta(m) {
    m = m || {};
    return { baseAt: (typeof m.baseAt === 'string' && m.baseAt) ? m.baseAt : null,
      dirty: !!m.dirty, dirtyAt: (typeof m.dirtyAt === 'number') ? m.dirtyAt : 0, uid: String(m.uid || '') };
  }

  /* pull 판단(순수): row(서버 행)와 로컬·meta 를 보고 무엇을 채택할지 정한다.
     · 같은 사용자(uid)의 미전송 로컬 변경(meta.dirty)이 있으면 → 서버 + 로컬을 섹션별 _ts 로 병합(충돌 시 유실 0)
     · 아니면(다른 계정/손님 데이터/깨끗함) → 기존처럼 서버 세이브 채택
     · 서버 행이 없으면 → 로컬 유지 + dirty=true (업로드 대상) */
  function syncPull(o) {
    o = o || {};
    var now = (typeof o.now === 'number') ? o.now : Date.now();
    var meta = normMeta(o.meta);
    var uid = String(o.uid || meta.uid || '');
    var row = o.row || null;
    if (row && row.data && row.data.v === 1) {
      var remote = fix(clone(row.data));
      var local = o.local ? fix(clone(o.local)) : null;
      var sameOwner = !meta.uid || meta.uid === uid;
      if (meta.dirty && local && sameOwner) {
        var merged = mergeSave(local, remote, now);
        if (sameSave(merged, remote)) {
          return { data: remote, meta: { baseAt: row.updated_at || null, dirty: false, dirtyAt: meta.dirtyAt, uid: uid }, applied: 'remote', conflict: true, merged: true };
        }
        return { data: merged, meta: { baseAt: row.updated_at || null, dirty: true, dirtyAt: meta.dirtyAt || now, uid: uid }, applied: 'merged', conflict: true, merged: true };
      }
      if (local && sameOwner) {
        /* 밭(작물) 보호: 로컬 slots 가 서버보다 새롭거나 서버에 없는 칸이면 합쳐서 올린다 */
        var ls = local.slots || {}, rs = remote.slots || {}, lts = stampOf(local, 'slots'), rts = stampOf(remote, 'slots'), keep = {};
        if (lts > rts) Object.keys(ls).forEach(function (k) { keep[k] = ls[k]; });
        else if (lts === rts) Object.keys(ls).forEach(function (k) { if (!has(rs, k)) keep[k] = ls[k]; });
        if (Object.keys(keep).length) {
          var out = fix(clone(remote)); out.slots = out.slots || {};
          Object.keys(keep).forEach(function (k) { out.slots[k] = clone(keep[k]); });
          return { data: out, meta: { baseAt: row.updated_at || null, dirty: true, dirtyAt: meta.dirtyAt || now, uid: uid }, applied: 'merged', conflict: true, merged: true };
        }
      }
      return { data: remote, meta: { baseAt: row.updated_at || null, dirty: false, dirtyAt: 0, uid: uid }, applied: 'remote', conflict: false, merged: false };
    }
    var base = o.local ? fix(clone(o.local)) : defaults();
    return { data: base, meta: { baseAt: null, dirty: true, dirtyAt: meta.dirtyAt || now, uid: uid }, applied: 'none', conflict: false, merged: false };
  }

  /* push(순수 오케스트레이션 + transport 주입):
     · baseAt 이 있으면 CAS PATCH(user_id + updated_at=baseAt) → 0행이면 충돌 → 서버 최신을 받아 병합 후 재시도
     · baseAt 이 없으면 insert(ignore-duplicates) → 0행이면(다른 기기가 먼저 만듦) 병합 후 CAS 재시도
     · transport: { getRemote()→row|null, insert(data, iso)→row|null, casUpdate(data, iso, baseAt)→row|null } (모두 Promise)
     결과: { pushed, conflict, merged, adopted, data(최종 로컬), meta, error?, reason? } */
  function syncPush(o) {
    o = o || {};
    var now = (typeof o.now === 'number') ? o.now : Date.now();
    var transport = o.transport || {};
    var local = o.local ? fix(clone(o.local)) : defaults();
    var meta = normMeta(o.meta);
    if (!meta.dirty) return Promise.resolve({ pushed: false, conflict: false, merged: false, data: local, meta: meta, reason: 'clean' });
    var attempt = 0, didMerge = false;
    function step() {
      if (attempt >= 3) return Promise.resolve({ pushed: false, conflict: true, merged: false, data: local, meta: meta, reason: 'retry-exhausted' });
      var t = now + attempt;
      var iso = new Date(t).toISOString();
      attempt++;
      var op;
      try {
        if (meta.baseAt) op = transport.casUpdate(local, iso, meta.baseAt);
        else op = transport.insert(local, iso);
      } catch (e0) { return Promise.resolve({ pushed: false, conflict: false, merged: false, data: local, meta: meta, error: e0 }); }
      return Promise.resolve(op).then(function (row) {
        if (row) {
          meta.baseAt = row.updated_at || iso;
          meta.dirty = false;
          return { pushed: true, conflict: attempt > 1, merged: didMerge, data: local, meta: meta };
        }
        // 충돌: 서버 최신 행을 받아 병합
        return Promise.resolve(transport.getRemote()).then(function (r2) {
          if (r2 && r2.data && r2.data.v === 1) {
            var remote = fix(clone(r2.data));
            var m = mergeSave(local, remote, t);
            meta.baseAt = r2.updated_at || null;
            if (sameSave(m, remote)) {
              meta.dirty = false;
              return { pushed: false, conflict: true, merged: true, adopted: true, data: remote, meta: meta, reason: 'adopted-remote' };
            }
            local = m;
            didMerge = true;
            meta.dirty = true;
            return step();
          }
          if (r2) { meta.baseAt = r2.updated_at || null; meta.dirty = true; return step(); }
          meta.baseAt = null; meta.dirty = true; return step();
        });
      }, function (e) {
        return { pushed: false, conflict: false, merged: false, data: local, meta: meta, error: e };
      });
    }
    return step();
  }

  root.W3DStore = {
    KEY: KEY, defaults: defaults, fix: fix, load: load, save: save,
    touch: touch, mergeSave: mergeSave, sameSave: sameSave, stripMeta: stripMeta, stampOf: stampOf,
    syncPull: syncPull, syncPush: syncPush, normMeta: normMeta
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
