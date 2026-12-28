/* world3d-v4 · activity/care-adapter.js
   1단계 모듈 분리 ①+② — 순수 상태 머신(care-machine.js)과 게임 UI·toast·보상 사이 어댑터.
   · index.html 의 v4Care* 함수들이 이 어댑터로 위임한다. (롤백 플래그 legacy 또는 로드 실패 시 기존 본문)
   · 모든 DOM·토스트·보상 지급은 index.html 이 넘겨준 hooks 로만 한다. (Node 테스트에서는 가짜 hooks)
   ── ② 커밋 추가 ──
     · 아이 ID 기준(견사 k.id 금지): hooks.dogKey(dogId, name) 로 정규화해 대기열·기록을 아이 ID 로 통일
     · completeWalk → 낮잠 1회 권한 → walkReward(walkId) 를 같은 완료 이벤트로 묶음(멱등 · 중복 지급 0)
     · eval 때 완료됐지만 보상 기록이 없는 산책(강제 종료)을 1회만 재개 */
(function (root) {
  'use strict';

  var M = root.W3DCareMachine;
  var H = null;
  var _inited = false;

  function call(name, a, b, c, d, e) {
    try { if (H && typeof H[name] === 'function') return H[name](a, b, c, d, e); } catch (err) {}
    return undefined;
  }
  function state() { return H && H.getState ? H.getState() : null; }
  function save() { call('save'); }
  function toast(txt, onTap, ms, key) { call('toast', txt, onTap, ms, key); }
  function say(msg) { call('sayUi', String(msg == null ? '' : msg)); }
  function dogKey(dogId, name) {
    var k = call('dogKey', dogId, name);
    var out = (k && String(k).trim()) || String(dogId || name || '').trim();
    return out;
  }

  function init(hooks) {
    H = hooks || {};
    _inited = true;
  }
  function ready() { return !!(H && _inited && M); }

  /* ---------- 대기열 조회 ---------- */
  function queue() { var s = state(); if (!s) return []; try { return M.list(s); } catch (e) { return []; } }
  function byId(id) { var s = state(); if (!s) return null; try { return M.get(s, id); } catch (e) { return null; } }
  function findDog(dogId, name) { var s = state(); if (!s) return null; try { return M.find(s, dogKey(dogId, name), name); } catch (e) { return null; } }

  /* ---------- 산책 기록 ---------- */
  function walkedMap() { var s = state(); if (!s) return {}; try { return M.walkedAt(s); } catch (e) { return {}; } }
  function markWalked(info) {
    var s = state(); if (!s) return;
    info = info || {};
    try { M.markWalked(s, { dogId: dogKey(info.dogId, info.name), name: info.name }, Date.now()); save(); } catch (e) {}
  }
  function wasWalked(info) {
    var s = state(); if (!s) return false;
    info = info || {};
    try { return M.wasWalked(s, { dogId: dogKey(info.dogId, info.name), name: info.name }); } catch (e) { return false; }
  }
  function canNap(info) {
    var s = state(); if (!s) return false;
    info = info || {};
    try { return M.canNap(s, { dogId: dogKey(info.dogId, info.name), name: info.name }); } catch (e) { return false; }
  }

  /* ---------- 저장 + 준비 완료 재확인 (기존 v4CareSave) ---------- */
  function saveAndEval() { save(); try { api.eval(false); } catch (e) {} }

  /* ---------- 랜덤 추천 (최근 산책 못 한 아이) ---------- */
  function randPick() {
    try {
      var kn = call('kennels');
      var rows = (call('rows') || []).filter(function (d) {
        return d && d.name && d.room && !d.absent && M.autoEligible({ id: d.id || d.name, room: d.room }) && kn && kn[d.room];   /* away-*(병원·외출) 제외 */
      });
      if (!rows.length) return null;
      var m = walkedMap(), q = queue();
      var scored = [];
      rows.forEach(function (d) {
        var busy = false;
        for (var i = 0; i < q.length; i++) { if (q[i] && q[i].kind === 'walk' && (q[i].name === d.name || q[i].dogId === d.id)) busy = true; }
        if (busy) return;
        var t = m[d.id] || m[d.name] || 0;
        scored.push({ d: d, t: t });
      });
      if (!scored.length) return null;
      scored.sort(function (a, b) { return a.t - b.t; });
      var minT = scored[0].t, pool = scored.filter(function (x) { return x.t === minT; });
      return pool[(Math.random() * pool.length) | 0].d;
    } catch (e) { return null; }
  }

  function randomWalk() {
    var d = randPick();
    if (!d) { say('추천할 아이를 찾지 못했어요 — [직접 선택]으로 골라 주세요'); return false; }
    var q = queue();
    if (q.length >= M.MAX_QUEUE) { say('산책 · 낮잠은 3마리까지예요 — 끝난 아이부터 보상을 받아 주세요'); return false; }
    if (findDog(d.id, d.name)) { say(d.name + '은(는) 이미 산책 중이에요'); return false; }
    var ok = false;
    try { ok = call('escort', { id: '', dogId: d.id, name: d.name, room: d.room }); } catch (e) {}
    if (!ok) { say(d.name + ' 쪽으로 지금은 갈 수 없어요 — 잠시 뒤 다시 해 주세요'); return false; }
    return true;
  }

  /* ---------- 대기열에 넣기 (기존 v4CareAdd) ---------- */
  function add(kind, info) {
    var s = state(); if (!s) return null;
    info = info || {};
    var nm = String(info.name || '').trim() || '아이';
    var dk = dogKey(info.dogId, nm);
    var r = M.start(s, kind, { dogId: dk, name: nm, room: info.room }, Date.now());
    if (!r.ok) {
      if (r.reason === 'busy') {
        var o = r.other || {};
        say(r.name + '은(는) 이미 ' + (o.kind === 'nap' ? '낮잠' : '산책') + ' 중이에요');
      } else if (r.reason === 'nap_locked') {
        say(r.name + '은(는) 산책을 마친 아이만 낮잠을 시작할 수 있어요');
      } else if (r.reason === 'full') {
        say('산책 · 낮잠은 3마리까지예요 — 끝난 아이부터 보상을 받아 주세요');
      }
      return null;
    }
    if (r.existing) return r.entry;
    var e = r.entry;
    saveAndEval();
    toast(e.name + (e.kind === 'nap' ? ' 낮잠 시작 · 3시간 뒤 선물을 받아요' : ' 산책 대기열에 넣었어요 · 1시간'), null, 2400, 'careadd:' + e.id);
    call('sfx', 'gift');
    return e;
  }

  /* ---------- 준비 완료 확인 (기존 v4CareEval) ---------- */
  function evalCare(talk) {
    var s = state(); if (!s) return null;
    var now = Date.now();
    /* ② 강제 종료 등으로 완료만 기록되고 보상이 남은 산책 — 같은 완료 이벤트로 1회만 지급 재개 */
    try {
      var pend = M.pendingRewards(s);
      for (var pi = 0; pi < pend.length && pi < 3; pi++) {
        var pr = pend[pi];
        try { api.walkReward({ names: [pr.name] }, pr.name, pr.walkId); } catch (ePr) {}
      }
    } catch (ePen) {}
    var r = M.tick(s, now);
    if (r.changed) save();
    call('setLastEval', now);
    if (talk && r.readyNow && !call('sheetOpenWalkcare')) {
      toast(r.readyNow.name + (r.readyNow.kind === 'nap' ? ' 낮잠이 끝났어요 — 선물을 받아 보세요 ›' : ' 산책이 끝났어요 — 보상을 받아 보세요 ›'),
        function () { call('openWalkSheet'); }, 3400, 'careready:' + r.readyNow.id);
    }
    return r.readyNow;
  }

  /* ---------- 산책 완료 보상 (기존 v4WalkRewardFinish) — walkId 멱등 ---------- */
  function walkReward(k, guestName, walkId) {
    var s = state(); if (!s) return null;
    var nm = guestName || ((k && k.names && k.names[0]) ? k.names[0] : '아이');
    var ws = call('walkState');
    try {
      var r = M.reward(s, 'walk', { walkId: walkId || '', name: nm, dogId: dogKey('', nm) }, Date.now());
      if (r.duplicate) {
        if (ws) ws.lastReward = { granted: false, duplicate: true, at: r.at, walkId: r.walkId };
        return ws ? ws.lastReward : { granted: false, duplicate: true, at: r.at, walkId: r.walkId };
      }
      if (!r.granted) {
        save();   /* ② 쿨타임에 막힌 것도 장부에 기록해 재시도에서 중복·반복 없음 */
        if (ws) ws.lastReward = { granted: false, left: r.left, at: r.at };
        call('fmtLeftToast', r.left);
        return ws ? ws.lastReward : { granted: false, left: r.left, at: r.at };
      }
      save();
      call('netAward', r.coin, r.exp);
      if (ws) { ws.rewarded = (ws.rewarded || 0) + 1; ws.lastReward = { granted: true, coin: r.coin, exp: r.exp, walks: r.walks, at: r.at, walkId: r.walkId }; }
      call('rewardToast', nm);
      if (r.milestone) { save(); call('openShareCard', r.milestone, true); }
      return ws ? ws.lastReward : { granted: true, coin: r.coin, exp: r.exp, walks: r.walks, at: r.at, walkId: r.walkId };
    } catch (e) { return null; }
  }

  /* ---------- 대기열 수령 (기존 v4CareHarvest) ---------- */
  function harvest(id) {
    var s = state(); if (!s) return false;
    var now = Date.now();
    var c = M.claim(s, id, now);
    if (!c.ok) {
      if (c.entry) toast(c.entry.name + ' 아직 ' + M.fmt(c.left) + ' 남았어요', null, 2000, 'carewait');
      return false;
    }
    var e = c.entry;
    save();
    if (e.kind === 'walk') {
      var wd = e.walkId || e.id;
      try { M.completeWalk(s, { walkId: wd, name: e.name, dogId: e.dogId, room: e.room }, now); } catch (eCw) {}
      save();
      var wr = null;
      try { wr = walkReward({ names: [e.name] }, e.name, wd); } catch (eW) {}
      if (wr && wr.granted) { call('animPlayOnce', 'Clapping', 1600); }
      else if (!wr) { toast(e.name + ' 산책 완료!', null, 2200, 'carehw0'); }
    } else {
      var nr = null;
      try { nr = M.reward(s, 'nap', { id: e.id }, now); } catch (eNr) {}
      if (!nr || !nr.duplicate) call('napHarvest', e);
    }
    call('rerenderSheet', false);
    return true;
  }

  /* ---------- 3D 산책 종료 (기존 v4CareFinishWalk) — walkId + status + completedAt ---------- */
  function finishWalk(nameOrK, walkId) {
    try {
      var s = state(); if (!s) return false;
      var nm = (typeof nameOrK === 'string') ? nameOrK : ((nameOrK && (nameOrK.guestName || nameOrK.name)) || '');
      nm = String(nm || '').trim();
      var wId = walkId || ((nameOrK && typeof nameOrK === 'object' && nameOrK.walkId) || '');
      if (!nm && !wId) return false;
      var r = M.completeWalk(s, { walkId: wId, name: nm, dogId: dogKey('', nm) }, Date.now());
      if (!r.ok) return false;
      save();
      return !!r.removed;
    } catch (e) { return false; }
  }

  /* ---------- 1단계 대개편 · AFK 방치 3축 자동 정산 ---------- */
  function autoSettle(opts) {
    var s = state(); if (!s) return null;
    opts = opts || {};
    var now = (typeof opts.now === 'number') ? opts.now : Date.now();
    var rows = opts.dogs || call('rows') || [];
    var res = null;
    try { res = M.autoSettle(s, { dogs: rows, now: now }, now); } catch (e) { return null; }
    save();
    try { if (call('onAutoSettle')) call('onAutoSettle')(res); } catch (e1) {}
    return res;
  }
  function claimBundle() {
    var s = state(); if (!s) return null;
    var b = null;
    try { b = M.claimBundle(s); } catch (e) { return null; }
    if (!b) return null;
    save();
    if (b.coin || b.exp) call('netAward', b.coin || 0, b.exp || 0);
    return b;
  }
  function pendingBundle() { var s = state(); if (!s) return null; try { return M.bundleHas(s.care && s.care.bundle) ? s.care.bundle : null; } catch (e) { return null; } }

  var api = {
    init: init, ready: ready,
    autoSettle: autoSettle, claimBundle: claimBundle, pendingBundle: pendingBundle,
    queue: queue, byId: byId, findDog: findDog,
    walkedMap: walkedMap, markWalked: markWalked, wasWalked: wasWalked, canNap: canNap,
    saveAndEval: saveAndEval,
    randPick: randPick, randomWalk: randomWalk,
    say: say, add: add, eval: evalCare,
    walkReward: walkReward, harvest: harvest, finishWalk: finishWalk
  };
  root.W3DCareAdapter = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
