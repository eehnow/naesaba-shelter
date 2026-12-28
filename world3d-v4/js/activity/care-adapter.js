/* world3d-v4 · activity/care-adapter.js
   1단계 모듈 분리 ① (동작 동일) — 순수 상태 머신(care-machine.js)과 게임 UI·toast·보상 사이 어댑터.
   · index.html 의 v4Care* 함수들이 이 어댑터로 위임한다. (롤백 플래그 legacy 또는 로드 실패 시 기존 본문)
   · 모든 DOM·토스트·보상 지급은 index.html 이 넘겨준 hooks 로만 한다. (Node 테스트에서는 가짜 hooks) */
(function (root) {
  'use strict';

  var M = root.W3DCareMachine;
  var H = null;
  var _inited = false;

  function num(v) { return (typeof v === 'number') ? v : Date.now(); }
  function call(name, a, b, c, d, e) {
    try { if (H && typeof H[name] === 'function') return H[name](a, b, c, d, e); } catch (err) {}
    return undefined;
  }
  function state() { return H && H.getState ? H.getState() : null; }
  function save() { call('save'); }
  function toast(txt, onTap, ms, key) { call('toast', txt, onTap, ms, key); }
  function say(msg) { call('sayUi', String(msg == null ? '' : msg)); }

  function init(hooks) {
    H = hooks || {};
    _inited = true;
  }
  function ready() { return !!(H && _inited && M); }

  /* ---------- 대기열 조회 ---------- */
  function queue() { var s = state(); if (!s) return []; try { return M.list(s); } catch (e) { return []; } }
  function byId(id) { var s = state(); if (!s) return null; try { return M.get(s, id); } catch (e) { return null; } }
  function findDog(dogId, name) { var s = state(); if (!s) return null; try { return M.find(s, dogId, name); } catch (e) { return null; } }

  /* ---------- 산책 기록 ---------- */
  function walkedMap() { var s = state(); if (!s) return {}; try { return M.walkedAt(s); } catch (e) { return {}; } }
  function markWalked(info) {
    var s = state(); if (!s) return;
    try { M.markWalked(s, info, Date.now()); save(); } catch (e) {}
  }
  function wasWalked(info) {
    var s = state(); if (!s) return false;
    try { return M.wasWalked(s, info); } catch (e) { return false; }
  }

  /* ---------- 저장 + 준비 완료 재확인 (기존 v4CareSave) ---------- */
  function saveAndEval() { save(); try { api.eval(false); } catch (e) {} }

  /* ---------- 랜덤 추천 (최근 산책 못 한 아이) ---------- */
  function randPick() {
    try {
      var rows = (call('rows') || []).filter(function (d) {
        return d && d.name && d.room && !d.absent && String(d.room) !== 'adopted' && String(d.room) !== 'star' && H.kennels && H.kennels() && H.kennels()[d.room];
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
    var r = M.start(s, kind, info, Date.now());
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
    var r = M.tick(s, now);
    if (r.changed) save();
    call('setLastEval', now);
    if (talk && r.readyNow && !call('sheetOpenWalkcare')) {
      toast(r.readyNow.name + (r.readyNow.kind === 'nap' ? ' 낮잠이 끝났어요 — 선물을 받아 보세요 ›' : ' 산책이 끝났어요 — 보상을 받아 보세요 ›'),
        function () { call('openWalkSheet'); }, 3400, 'careready:' + r.readyNow.id);
    }
    return r.readyNow;
  }

  /* ---------- 산책 완료 보상 (기존 v4WalkRewardFinish) ---------- */
  function walkReward(k, guestName) {
    var s = state(); if (!s) return null;
    var nm = guestName || ((k && k.names && k.names[0]) ? k.names[0] : '아이');
    var ws = call('walkState');
    try {
      var r = M.reward(s, 'walk', { name: nm }, Date.now());
      if (!r.granted) {
        if (ws) ws.lastReward = { granted: false, left: r.left, at: r.at };
        call('fmtLeftToast', r.left);
        return ws ? ws.lastReward : { granted: false, left: r.left, at: r.at };
      }
      save();
      call('netAward', r.coin, r.exp);
      if (ws) { ws.rewarded = (ws.rewarded || 0) + 1; ws.lastReward = { granted: true, coin: r.coin, exp: r.exp, walks: r.walks, at: r.at }; }
      call('rewardToast', nm);
      if (r.milestone) { save(); call('openShareCard', r.milestone, true); }
      return ws ? ws.lastReward : { granted: true, coin: r.coin, exp: r.exp, walks: r.walks, at: r.at };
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
      markWalked({ dogId: e.dogId, name: e.name });
      var wr = null;
      try { wr = walkReward({ names: [e.name] }, e.name); } catch (eW) {}
      if (wr && wr.granted) { call('animPlayOnce', 'Clapping', 1600); }
      else if (!wr) { toast(e.name + ' 산책 완료!', null, 2200, 'carehw0'); }
    } else {
      call('napHarvest', e);
    }
    call('rerenderSheet', false);
    return true;
  }

  /* ---------- 3D 산책 종료 (기존 v4CareFinishWalk) ---------- */
  function finishWalk(nameOrK) {
    try {
      var s = state(); if (!s) return false;
      var r = M.complete(s, nameOrK, Date.now());
      if (!r.ok) return false;
      save();
      return r.removed;
    } catch (e) { return false; }
  }

  var api = {
    init: init, ready: ready,
    queue: queue, byId: byId, findDog: findDog,
    walkedMap: walkedMap, markWalked: markWalked, wasWalked: wasWalked,
    saveAndEval: saveAndEval,
    randPick: randPick, randomWalk: randomWalk,
    say: say, add: add, eval: evalCare,
    walkReward: walkReward, harvest: harvest, finishWalk: finishWalk
  };
  root.W3DCareAdapter = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
