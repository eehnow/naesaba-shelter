/* world3d-v4 · tests/care-machine.test.mjs — 1단계 모듈 분리 테스트 (node --test)
   실행: node --test world3d-v4/tests/care-machine.test.mjs
   · ① 구형 v:1 세이브 보존 · 기존 본문(d09d0bd)과 동작 동일 회귀
   · ② 낮잠 1회 권한 · walkId 멱등(중복 지급 0) · 두 탭 동시 저장 충돌(Lost Update 0) · 아이 ID 기준 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const FIXTURE = JSON.parse(readFileSync(path.join(HERE, 'fixtures', 'save-v1.json'), 'utf8'));

function loadScript(rel) {
  const code = readFileSync(path.join(ROOT, rel), 'utf8');
  vm.runInThisContext(code, { filename: rel });
}
loadScript('js/core/store.js');
loadScript('js/activity/care-machine.js');
loadScript('js/activity/care-adapter.js');

const Store = globalThis.W3DStore;
const Machine = globalThis.W3DCareMachine;
const Adapter = globalThis.W3DCareAdapter;

function clone(o) { return (o === undefined) ? undefined : JSON.parse(JSON.stringify(o)); }

function memStorage(initial) {
  const m = new Map(Object.entries(initial || {}));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    dump: () => Object.fromEntries(m.entries())
  };
}

/* ============================================================
   기존 본문(d09d0bd) 참조 구현 — index.html 의 v4Care* / v4WalkRewardFinish 를 그대로 옮긴 대조군(테스트 전용)
   ============================================================ */
function legacyStDefault() {
  return { v: 1, slots: {}, poops: {},
    ward: { human: { hair: false, hat: null, vest: false, scarf: false }, pet: { neck: null, head: null, back: null } },
    att: { days: [] },
    care: { walkUsed: 0, walkLast: 0, napUsed: 0, napLast: 0, walks: 0, shared: [], queue: [], walkedAt: {}, lastEval: 0 },
    legend: 0, legends: [], rares: {}, rareCards: [], gifts: {}, legendSeeds: 0, gardenBag: {}, gardenPlaced: [] };
}
function legacyStFixData(d) {
  var df = legacyStDefault();
  if (!d || d.v !== 1) return df;
  if (!d.slots) d.slots = df.slots;
  if (!d.poops) d.poops = df.poops;
  if (!d.ward || !d.ward.human || !d.ward.pet) d.ward = df.ward;
  if (!d.att || !Array.isArray(d.att.days)) d.att = df.att;
  if (!d.care) d.care = df.care;
  if (!Array.isArray(d.care.shared)) d.care.shared = [];
  if (!Array.isArray(d.care.queue)) d.care.queue = [];
  if (!d.care.walkedAt || typeof d.care.walkedAt !== 'object') d.care.walkedAt = {};
  if (!Array.isArray(d.legends)) d.legends = [];
  if (!d.gardenBag || typeof d.gardenBag !== 'object') d.gardenBag = {};
  if (!Array.isArray(d.gardenPlaced)) d.gardenPlaced = [];
  if (!d.rares || typeof d.rares !== 'object') d.rares = {};
  if (!Array.isArray(d.rareCards)) d.rareCards = [];
  if (!d.gifts || typeof d.gifts !== 'object') d.gifts = {};
  if (typeof d.legendSeeds !== 'number') d.legendSeeds = 0;
  return d;
}
function fmtLeftL(ms) { var m = Math.ceil(ms / 60000), h = Math.floor(m / 60); m = m % 60; return (h ? h + '시간 ' : '') + m + '분'; }
function fmtL(ms) {
  ms = Math.max(0, ms || 0); var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  if (h > 0) return h + '시간 ' + (m < 10 ? '0' : '') + m + '분';
  if (m > 0) return m + '분 ' + (ss < 10 ? '0' : '') + ss + '초';
  return Math.max(1, ss) + '초';
}

function makeLegacy(env) {
  const q = () => { const s = env.getState(); if (!s.care) s.care = legacyStDefault().care; if (!Array.isArray(s.care.queue)) s.care.queue = []; return s.care.queue; };
  const findDog = (dogId, name) => { const list = q(); for (let i = 0; i < list.length; i++) if (list[i] && ((dogId && list[i].dogId && String(list[i].dogId) === String(dogId)) || (name && list[i].name === name))) return list[i]; return null; };
  const byId = (id) => { const list = q(); for (let i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i]; return null; };
  const walkedMap = () => { const s = env.getState(); if (!s.care.walkedAt || typeof s.care.walkedAt !== 'object') s.care.walkedAt = {}; return s.care.walkedAt; };
  const markWalked = (info) => { const m = walkedMap(), k = String((info && (info.dogId || info.name)) || '').trim(); if (!k) return; const t = Date.now(); m[k] = t; if (info && info.name && m[info.name] !== undefined) m[info.name] = t; else if (info && info.name) m[info.name] = t; env.save(); };
  const wasWalked = (info) => { const m = walkedMap(), k = String((info && (info.dogId || info.name)) || '').trim(); return !!(k && m[k]) || !!(info && info.name && m[info.name]); };
  const careLeft = (kind) => { const c = env.getState().care; const last = kind === 'walk' ? c.walkLast : c.napLast; const used = kind === 'walk' ? c.walkUsed : c.napUsed; const cd = kind === 'walk' ? 3600000 : 10800000; if (!used) return 0; return Math.max(0, cd - (Date.now() - last)); };
  const save2 = () => { env.save(); evalCare(false); };
  const evalCare = (talk) => {
    const list = q(), now = Date.now(); let changed = false, readyNow = null;
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e) continue; if (now >= e.ready_at && !e.notified) { e.notified = true; changed = true; if (!readyNow) readyNow = e; } }
    if (changed) env.save();
    env.lastEval(now);
    if (talk && readyNow && !env.sheetOpen()) env.toast(readyNow.name + (readyNow.kind === 'nap' ? ' 낮잠이 끝났어요 — 선물을 받아 보세요 ›' : ' 산책이 끝났어요 — 보상을 받아 보세요 ›'), () => env.openSheet(), 3400, 'careready:' + readyNow.id);
    return readyNow;
  };
  const add = (kind, info) => {
    info = info || {}; kind = (kind === 'nap') ? 'nap' : 'walk';
    const nm = String(info.name || '').trim() || '아이', cur = findDog(info.dogId, nm);
    if (cur) { if (cur.kind === kind) return cur; env.say(nm + '은(는) 이미 ' + (cur.kind === 'nap' ? '낮잠' : '산책') + ' 중이에요'); return null; }
    if (kind === 'nap' && !wasWalked({ dogId: info.dogId, name: nm })) { env.say(nm + '은(는) 산책을 마친 아이만 낮잠을 시작할 수 있어요'); return null; }
    const list = q();
    if (list.length >= 3) { env.say('산책 · 낮잠은 3마리까지예요 — 끝난 아이부터 보상을 받아 주세요'); return null; }
    const now = Date.now();
    const e = { id: 'q' + now.toString(36) + '_' + (list.length + 1), kind: kind, dogId: String(info.dogId || nm), name: nm, room: String(info.room || ''), start_at: now, ready_at: now + (kind === 'nap' ? 10800000 : 3600000), notified: false };
    list.push(e); save2();
    env.toast(nm + (kind === 'nap' ? ' 낮잠 시작 · 3시간 뒤 선물을 받아요' : ' 산책 대기열에 넣었어요 · 1시간'), null, 2400, 'careadd:' + e.id);
    env.sfx('gift');
    return e;
  };
  const walkReward = (k, guestName) => {
    const s = env.getState();
    const nm = guestName || ((k && k.names && k.names[0]) ? k.names[0] : '아이');
    const left = careLeft('walk');
    if (left > 0) { env.walkState().lastReward = { granted: false, left: left, at: Date.now() }; env.legacyToast('산책 완료! 다음 산책 보상까지 ' + fmtLeftL(left)); return env.walkState().lastReward; }
    const c = s.care; c.walkUsed = (c.walkUsed || 0) + 1; c.walkLast = Date.now(); c.walks = (c.walks || 0) + 1;
    env.save();
    env.award(1, 2);
    env.walkState().rewarded++;
    env.walkState().lastReward = { granted: true, coin: 1, exp: 2, walks: c.walks, at: Date.now() };
    env.legacyToast('산책 완료! ' + nm + '랑 산책 · 동전 +1 · 경험치 +2');
    const n = c.walks;
    if ([50, 100, 200, 300].indexOf(n) >= 0 && (c.shared || []).indexOf(n) < 0) { c.shared = (c.shared || []).concat([n]); env.save(); env.share(n, true); }
    return env.walkState().lastReward;
  };
  const harvest = (id) => {
    const e = byId(id); if (!e) return false;
    if (Date.now() < e.ready_at) { env.toast(e.name + ' 아직 ' + fmtL(e.ready_at - Date.now()) + ' 남았어요', null, 2000, 'carewait'); return false; }
    const list = q(), i = list.indexOf(e); if (i >= 0) list.splice(i, 1);
    env.save();
    if (e.kind === 'walk') {
      markWalked({ dogId: e.dogId, name: e.name });
      let wr = null; try { wr = walkReward({ names: [e.name] }, e.name); } catch (eW) { wr = null; }
      if (wr && wr.granted) env.anim('Clapping', 1600);
      else if (!wr) env.toast(e.name + ' 산책 완료!', null, 2200, 'carehw0');
    } else env.napHarvest(e);
    env.rerender();
    return true;
  };
  const finishWalk = (nameOrK) => {
    let nm = (typeof nameOrK === 'string') ? nameOrK : ((nameOrK && (nameOrK.guestName || nameOrK.name)) || '');
    nm = String(nm || '').trim(); if (!nm) return false;
    const list = q(); let removed = false, hit = null;
    for (let i = list.length - 1; i >= 0; i--) { if (list[i] && list[i].kind === 'walk' && list[i].name === nm) { hit = list[i]; list.splice(i, 1); removed = true; break; } }
    markWalked({ dogId: hit ? hit.dogId : '', name: nm });
    if (removed) env.save();
    return removed;
  };
  const randPick = () => {
    const rows = (env.rows() || []).filter((d) => d && d.name && d.room && !d.absent && String(d.room) !== 'adopted' && String(d.room) !== 'star' && env.kennels() && env.kennels()[d.room]);
    if (!rows.length) return null;
    const m = walkedMap(), list = q(); const scored = [];
    rows.forEach((d) => { let busy = false; for (let i = 0; i < list.length; i++) if (list[i] && list[i].kind === 'walk' && (list[i].name === d.name || list[i].dogId === d.id)) busy = true; if (busy) return; const t = m[d.id] || m[d.name] || 0; scored.push({ d, t }); });
    if (!scored.length) return null;
    scored.sort((a, b) => a.t - b.t);
    const minT = scored[0].t, pool = scored.filter((x) => x.t === minT);
    return pool[(Math.random() * pool.length) | 0].d;
  };
  return { add, eval: evalCare, harvest, finishWalk, walkReward, randPick, walkedMap, markWalked, wasWalked, queue: q };
}

/* ---------- 어댑터 테스트 하네스 (가짜 hooks) ---------- */
function makeHarness(initial, opts = {}) {
  let state = initial;
  const h = { awards: [], logs: [], saved: null, walk: { lastReward: null, rewarded: 0 }, stateRef: null };
  Adapter.init({
    getState: () => state,
    save: () => { h.saved = JSON.stringify(state); },
    dogKey: opts.dogKey || ((d, n) => String(d || n || '').trim()),
    toast: (t, onTap, ms, key) => h.logs.push(['toast', t, ms, key]),
    sfx: (k) => h.logs.push(['sfx', k]),
    sayUi: (m) => h.logs.push(['say', m]),
    rerenderSheet: () => h.logs.push(['rerender']),
    sheetOpenWalkcare: () => false,
    openWalkSheet: () => h.logs.push(['openSheet']),
    walkActive: () => false,
    escort: (e) => { h.logs.push(['escort', e.name]); return true; },
    netAward: (c, e) => h.awards.push([c, e]),
    openShareCard: (n, auto) => h.logs.push(['share', n, auto]),
    animPlayOnce: (n, ms) => h.logs.push(['anim', n, ms]),
    setLastEval: (now) => { state.care.lastEval = now; },
    rows: () => opts.rows || [],
    kennels: () => opts.kennels || {},
    walkState: () => h.walk,
    fmtLeftToast: (left) => h.logs.push(['legacyToast', '산책 완료! 다음 산책 보상까지 ' + fmtLeftL(left)]),
    rewardToast: (nm) => h.logs.push(['legacyToast', '산책 완료! ' + nm + '랑 산책 · 동전 +1 · 경험치 +2']),
    napHarvest: (e) => { h.logs.push(['napHarvest', e.id]); h.awards.push([1, 1]); }
  });
  h.state = () => state;
  h.setState = (s) => { state = s; };
  h.reload = () => { state = Store.fix(JSON.parse(JSON.stringify(state))); };
  return h;
}

function withClock(fn) {
  const realNow = Date.now, realRand = Math.random;
  let now = 1766900000000;
  Date.now = () => now;
  try {
    return fn({ advance: (ms) => { now += ms; }, setNow: (v) => { now = v; }, setRandom: (v) => { Math.random = () => v; } });
  } finally {
    Date.now = realNow; Math.random = realRand;
  }
}
async function withClockAsync(fn) {
  const realNow = Date.now, realRand = Math.random;
  const clock = { t: 1767000000000 };
  Date.now = () => clock.t;
  try { return await fn(clock); } finally { Date.now = realNow; Math.random = realRand; }
}

/* ============================================================
   ① 구형 v:1 세이브 로드/저장 — 손실 0
   ============================================================ */
test('① 구형 v:1 세이브 로드/저장 — 아이·아이템·기존 낮잠 필드 손실 0', () => {
  const raw = JSON.stringify(FIXTURE);
  const storage = memStorage({ [Store.KEY]: raw });
  const loaded = Store.load(storage);
  assert.equal(loaded.v, 1, 'v:1 유지');
  assert.deepEqual(loaded.slots, FIXTURE.slots);
  assert.deepEqual(loaded.poops, FIXTURE.poops);
  assert.deepEqual(loaded.ward, FIXTURE.ward);
  assert.deepEqual(loaded.att, FIXTURE.att);
  assert.deepEqual(loaded.care.queue, FIXTURE.care.queue, '진행 중이던 기존 낮잠 대기열 유지');
  assert.deepEqual(loaded.care.walkedAt, FIXTURE.care.walkedAt, '기존 walkedAt 유지');
  assert.equal(loaded.care.walkUsed, FIXTURE.care.walkUsed);
  assert.equal(loaded.care.napUsed, FIXTURE.care.napUsed);
  assert.equal(loaded.care.walks, FIXTURE.care.walks);
  assert.deepEqual(loaded.care.shared, FIXTURE.care.shared);
  assert.deepEqual(loaded.rares, FIXTURE.rares, '아이템(희귀 동작) 기록 유지');
  assert.deepEqual(loaded.gifts, FIXTURE.gifts);
  assert.deepEqual(loaded.gardenBag, FIXTURE.gardenBag);
  assert.deepEqual(loaded.gardenPlaced, FIXTURE.gardenPlaced);
  assert.deepEqual(loaded.legends, FIXTURE.legends);
  assert.equal(loaded.legend, FIXTURE.legend);
  assert.equal(loaded.legendSeeds, FIXTURE.legendSeeds);
  assert.deepEqual(loaded.avatar, FIXTURE.avatar);
  assert.equal(loaded.sex, FIXTURE.sex);
  assert.deepEqual(loaded.extraUnknown, { keep: true }, '알 수 없는 기존 필드도 지우지 않음');
  // ② 추가 필드는 추가만 되고 v:1 유지
  assert.equal(typeof loaded.care.walked, 'object');
  assert.equal(typeof loaded.care.walkLog, 'object');
  assert.equal(typeof loaded.care.rewarded, 'object');
  assert.equal(typeof loaded._rev, 'number');
  assert.equal(typeof loaded._ts, 'object');
  // 저장 후 다시 읽어도 동일 + v:1
  assert.equal(Store.save(loaded, storage), true);
  const again = JSON.parse(storage.getItem(Store.KEY));
  assert.equal(again.v, 1);
  assert.deepEqual(again.care.queue, FIXTURE.care.queue);
  assert.deepEqual(again.care.walkedAt, FIXTURE.care.walkedAt);
  assert.deepEqual(again.slots, FIXTURE.slots);
  assert.deepEqual(again.rares, FIXTURE.rares);
  // 원본 fixture 객체는 변형되지 않음
  assert.equal(JSON.stringify(FIXTURE), raw);
});

test('① store.fix — 기존 stFixData 와 기존 필드 결과 동일 (새 필드는 추가만)', () => {
  function stripNew(d) {
    if (!d || typeof d !== 'object') return d;
    const c = clone(d);
    ['_rev', '_at', '_ts'].forEach(k => { delete c[k]; });
    if (c.care && typeof c.care === 'object') { delete c.care.walked; delete c.care.walkLog; delete c.care.rewarded; delete c.care.auto; delete c.care.bundle; }
    return c;
  }
  const samples = [
    null, undefined, 0, 'x', [], {}, { v: 2, slots: { a: 1 } }, { v: '1' },
    { v: 1 },
    { v: 1, care: {} },
    { v: 1, care: { queue: 'bad', shared: null, walkedAt: 5 } },
    { v: 1, slots: { x: 1 }, poops: { y: 2 } },
    clone(FIXTURE),
    { v: 1, att: { days: 'no' }, ward: { human: {} }, legends: {}, gardenBag: null, gardenPlaced: {}, rares: [], rareCards: {}, gifts: null, legendSeeds: '9' }
  ];
  for (let i = 0; i < samples.length; i++) {
    const a = legacyStFixData(clone(samples[i]));
    const b = Store.fix(clone(samples[i]));
    assert.deepEqual(stripNew(b), a, 'sample #' + i + ' 기존 필드 fix 결과 불일치');
    assert.equal(b.v, 1);
  }
  assert.deepEqual(stripNew(Store.defaults()), legacyStDefault());
  // fix 멱등 + v:1 유지
  const once = Store.fix(clone(FIXTURE));
  assert.deepEqual(Store.fix(clone(once)), once);
  assert.equal(once.v, 1);
});

/* ============================================================
   ① 동작 동일 회귀 — 기존 규칙(큐·보상·마일스톤) 유지
   ============================================================ */
test('① 동작 동일 회귀 — 기존 큐·보상·마일스톤 규칙 유지', () => {
  withClock(({ advance, setRandom }) => {
    const rows = [
      { id: 'dog-1', name: '백구', room: 'R-B11' },
      { id: 'dog-2', name: '세모', room: 'R-B5' },
      { id: 'dog-3', name: '갸루', room: 'R-B6' },
      { id: 'dog-4', name: '봄이', room: 'R-B7' }
    ];
    const kennels = { 'R-B11': {}, 'R-B5': {}, 'R-B6': {}, 'R-B7': {} };
    const stateL = Store.defaults(), stateN = Store.defaults();
    const logL = [], logN = [], walkL = { lastReward: null, rewarded: 0 }, walkN = { lastReward: null, rewarded: 0 };
    const legacy = makeLegacy({
      getState: () => stateL, save: () => {}, toast: (t, onTap, ms, key) => logL.push(['toast', t, ms, key]),
      say: (m) => logL.push(['say', m]), sfx: (k) => logL.push(['sfx', k]), legacyToast: (t) => logL.push(['legacyToast', t]),
      award: (c, e) => logL.push(['award', c, e]), share: (n, auto) => logL.push(['share', n, auto]), anim: (n, ms) => logL.push(['anim', n, ms]),
      napHarvest: (e) => { logL.push(['napHarvest', e.id]); logL.push(['award', 1, 1]); }, rerender: () => logL.push(['rerender']),
      lastEval: (now) => { stateL.care.lastEval = now; }, sheetOpen: () => false, openSheet: () => logL.push(['openSheet']),
      rows: () => rows, kennels: () => kennels, walkState: () => walkL
    });
    const h = makeHarness(stateN, { rows, kennels });
    // 어댑터 하네스 로그를 legacy 와 같은 형식으로 맞춘다
    Adapter.init({
      getState: () => stateN, save: () => {}, toast: (t, onTap, ms, key) => logN.push(['toast', t, ms, key]),
      sfx: (k) => logN.push(['sfx', k]), sayUi: (m) => logN.push(['say', m]), rerenderSheet: () => logN.push(['rerender']),
      sheetOpenWalkcare: () => false, openWalkSheet: () => logN.push(['openSheet']), walkActive: () => false, escort: () => true,
      netAward: (c, e) => logN.push(['award', c, e]), openShareCard: (n, auto) => logN.push(['share', n, auto]), animPlayOnce: (n, ms) => logN.push(['anim', n, ms]),
      setLastEval: (now) => { stateN.care.lastEval = now; }, rows: () => rows, kennels: () => kennels, walkState: () => walkN,
      fmtLeftToast: (left) => logN.push(['legacyToast', '산책 완료! 다음 산책 보상까지 ' + fmtLeftL(left)]),
      rewardToast: (nm) => logN.push(['legacyToast', '산책 완료! ' + nm + '랑 산책 · 동전 +1 · 경험치 +2']),
      napHarvest: (e) => { logN.push(['napHarvest', e.id]); logN.push(['award', 1, 1]); }
    });
    const qView = (s) => s.care.queue.map(e => ({ id: e.id, kind: e.kind, dogId: e.dogId, name: e.name, room: e.room, start_at: e.start_at, ready_at: e.ready_at, notified: e.notified }));
    const eq = (label) => {
      assert.deepEqual(logN, logL, label + ' — 로그 불일치');
      assert.equal(stateN.care.walkUsed, stateL.care.walkUsed, label + ' walkUsed');
      assert.equal(stateN.care.walkLast, stateL.care.walkLast, label + ' walkLast');
      assert.equal(stateN.care.walks, stateL.care.walks, label + ' walks');
      assert.deepEqual(stateN.care.shared, stateL.care.shared, label + ' shared');
      assert.equal(stateN.care.lastEval, stateL.care.lastEval, label + ' lastEval');
      assert.deepEqual(qView(stateN), qView(stateL), label + ' queue');
      ['dog-1', 'dog-2', 'dog-3', 'dog-4', '없는아이'].forEach((k) => {
        assert.equal((stateN.care.walkedAt || {})[k], (stateL.care.walkedAt || {})[k], label + ' walkedAt[' + k + ']');
      });
      assert.deepEqual({ r: walkN.rewarded, g: (walkN.lastReward || {}).granted, w: (walkN.lastReward || {}).walks }, { r: walkL.rewarded, g: (walkL.lastReward || {}).granted, w: (walkL.lastReward || {}).walks }, label + ' walkState');
    };

    // 산책 전 낮잠 거부
    assert.equal(Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    assert.equal(legacy.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    eq('산책 전 낮잠 거부');
    // 산책 등록 + 중복
    const e1n = Adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    const e1l = legacy.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    assert.equal(e1n.kind, e1l.kind);
    assert.equal(Adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' }).id, e1n.id);
    assert.equal(legacy.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' }).id, e1l.id);
    eq('산책 등록 + 중복');
    assert.equal(Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    assert.equal(legacy.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    eq('이미 산책 중');
    advance(10 * 60000);
    Adapter.add('walk', { dogId: 'dog-2', name: '세모', room: 'R-B5' }); legacy.add('walk', { dogId: 'dog-2', name: '세모', room: 'R-B5' });
    Adapter.add('walk', { dogId: 'dog-3', name: '갸루', room: 'R-B6' }); legacy.add('walk', { dogId: 'dog-3', name: '갸루', room: 'R-B6' });
    assert.equal(Adapter.add('walk', { dogId: 'dog-4', name: '봄이', room: 'R-B7' }), null);
    assert.equal(legacy.add('walk', { dogId: 'dog-4', name: '봄이', room: 'R-B7' }), null);
    eq('대기열 3마리 가득');
    advance(30 * 60000);
    assert.equal(Adapter.eval(true), null); assert.equal(legacy.eval(true), null);
    eq('30분 뒤 eval');
    advance(21 * 60000);
    const rn = Adapter.eval(true);
    assert.equal(rn && rn.id, e1n.id);
    const rl = legacy.eval(true);
    assert.equal(rl && rl.id, e1l.id);
    eq('준비 완료 알림');
    assert.equal(Adapter.eval(true), null);
    assert.equal(legacy.eval(true), null);
    eq('중복 알림 없음');
    const e2n = Adapter.queue().filter(x => x.id !== e1n.id)[0];
    const e2l = legacy.queue().filter(x => x.id !== e1l.id)[0];
    assert.equal(Adapter.harvest(e2n.id), false);
    assert.equal(legacy.harvest(e2l.id), false);
    eq('아직 남음 토스트');
    assert.equal(Adapter.harvest(e1n.id), true);
    assert.equal(legacy.harvest(e1l.id), true);
    eq('첫 산책 수령');
    advance(9 * 60000);
    assert.equal(Adapter.harvest(Adapter.queue()[0].id), true);
    assert.equal(legacy.harvest(legacy.queue()[0].id), true);
    eq('쿨타임 미지급');
    // 낮잠: 산책을 마친 백구 — 1회 권한 있음
    const nN = Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    const nL = legacy.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    assert.equal(nN && nN.kind, 'nap'); assert.equal(nL && nL.kind, 'nap');
    advance(3 * 3600000 + 1000);
    assert.equal(Adapter.harvest(nN.id), true);
    assert.equal(legacy.harvest(nL.id), true);
    eq('낮잠 수령');
    assert.equal(Adapter.finishWalk('갸루'), true);
    assert.equal(legacy.finishWalk('갸루'), true);
    assert.equal(Adapter.finishWalk('없는아이'), false);
    assert.equal(legacy.finishWalk('없는아이'), false);
    eq('finishWalk');
    advance(3600000);
    stateN.care.walks = 49; stateL.care.walks = 49;
    const wrN = Adapter.walkReward({ names: ['세모'] }, '세모');
    const wrL = legacy.walkReward({ names: ['세모'] }, '세모');
    assert.equal(wrN.granted, true); assert.equal(wrL.granted, true);
    assert.equal(wrN.walks, 50); assert.equal(wrL.walks, 50);
    assert.deepEqual(stateN.care.shared, [50]);
    eq('50회 마일스톤');
    setRandom(0);
    const pn = Adapter.randPick(), pl = legacy.randPick();
    assert.deepEqual(pn && { id: pn.id, name: pn.name }, pl && { id: pl.id, name: pl.name });
  });
});

/* ============================================================
   ② 낮잠 규칙 — 산책 1회 완료당 1회 · 새로고침 후에도 동일
   ============================================================ */
test('② 낮잠 규칙 — 산책 전 거부 → 완료 후 1회 허용 → 두 번째 거부 → 새로고침 후 동일', () => {
  withClock(({ advance }) => {
    const rows = [{ id: 'dog-1', name: '백구', room: 'R-B5' }, { id: 'dog-2', name: '세모', room: 'R-B6' }];
    const kennels = { 'R-B5': {}, 'R-B6': {} };
    const dogKey = (d, n) => { let x = String(d || '').trim(); const nm = String(n || '').trim(); if (x && kennels[x]) x = ''; if (!x && nm) { const r = rows.find(r0 => r0.name === nm); if (r) x = r.id; } return x || nm; };
    const h = makeHarness(Store.fix(Store.defaults()), { rows, kennels, dogKey });
    const S = () => h.state();

    // 1) 산책 전 낮잠 거부
    assert.equal(Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B5' }), null);
    assert.ok(h.logs.some(l => l[0] === 'say' && l[1].includes('산책을 마친 아이만')), '산책 전 낮잠 안내');
    assert.equal(Machine.canNap(S(), { dogId: 'dog-1', name: '백구' }), false);

    // 2) 산책 완료(대기열 1시간 수령) → 낮잠 1회 권한
    const w = Adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B5' });
    assert.ok(w && w.walkId);
    advance(3600000 + 1000);
    assert.equal(Adapter.harvest(w.id), true);
    assert.equal(Machine.canNap(S(), { dogId: 'dog-1', name: '백구' }), true);
    assert.equal(S().care.walked['dog-1'].napLeft, 1);
    assert.equal(S().care.walkLog[w.walkId].status, 'completed');
    assert.ok(S().care.walkLog[w.walkId].completedAt > 0);

    // 3) 새로고침 후에도 허용 상태 유지
    h.setSet = null;
    const persisted = JSON.parse(h.saved);
    h.setState(Store.fix(persisted));
    assert.equal(Machine.canNap(S(), { dogId: 'dog-1', name: '백구' }), true);

    // 4) 완료 후 1회 허용
    const nap1 = Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B5' });
    assert.ok(nap1 && nap1.kind === 'nap');
    assert.equal(S().care.walked['dog-1'].napLeft, 0, '낮잠 시작으로 권한 1회 소모');
    advance(3 * 3600000 + 1000);
    assert.equal(Adapter.harvest(nap1.id), true);
    assert.deepEqual(h.awards[h.awards.length - 1], [1, 1]);

    // 5) 두 번째 낮잠 거부 (권한 소모됨)
    const logsBefore = h.logs.length;
    assert.equal(Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B5' }), null);
    assert.ok(h.logs.length > logsBefore && h.logs[h.logs.length - 1][0] === 'say' && h.logs[h.logs.length - 1][1].includes('산책을 마친 아이만'));
    assert.equal(Machine.canNap(S(), { dogId: 'dog-1', name: '백구' }), false);

    // 6) 새로고침 후에도 두 번째 거부 유지
    h.setState(Store.fix(JSON.parse(h.saved)));
    assert.equal(Machine.canNap(S(), { dogId: 'dog-1', name: '백구' }), false);
    assert.equal(Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B5' }), null);

    // 7) 다른 아이(산책 안 함)는 여전히 거부
    assert.equal(Adapter.add('nap', { dogId: 'dog-2', name: '세모', room: 'R-B6' }), null);

    // 8) 한 번 더 산책을 마치면 다시 1회 허용
    const w2 = Adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B5' });
    assert.ok(w2);
    advance(3600000 + 1000);
    assert.equal(Adapter.harvest(w2.id), true);
    assert.equal(Machine.canNap(S(), { dogId: 'dog-1', name: '백구' }), true);
    const nap2 = Adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B5' });
    assert.ok(nap2 && nap2.kind === 'nap');
  });
});

test('② 구형 v:1 세이브 호환 — 옛 walkedAt 만 있어도 1회 낮잠 권한 이전 · 중복 키 1회 소모 · 기존 낮잠 유지', () => {
  const old = clone(FIXTURE);
  const fixed = Store.fix(clone(old));
  assert.equal(fixed.v, 1);
  assert.equal(fixed.care.queue.length, 1, '진행 중이던 기존 낮잠 대기열 유지');
  assert.equal(fixed.care.queue[0].kind, 'nap');
  assert.equal(fixed.care.queue[0].name, '백구');
  assert.equal(fixed.care.walked['백구'].napLeft, 1, '옛 walkedAt → 1회 낮잠 권한 이전');
  assert.equal(fixed.care.walked['세모'].napLeft, 1);
  assert.equal(fixed.care.walked['백구'].legacy, true);
  assert.equal(fixed.care.walked['백구'].at, old.care.walkedAt['백구']);
  // 옛 markWalked 가 아이ID(R-B5)·이름(백구)을 같은 시각으로 둘 다 기록했어도 → 한 번 소모로 함께 처리
  const c1 = Machine.consumeNap(fixed, { dogId: '백구', name: '백구' }, Date.now());
  assert.equal(c1.ok, true);
  assert.equal(fixed.care.walked['백구'].napLeft, 0);
  assert.equal(fixed.care.walked['R-B5'].napLeft, 0, '같은 완료 시각(at) 중복 키 함께 소모');
  assert.equal(fixed.care.walked['세모'].napLeft, 1, '다른 아이 권한은 유지');
  assert.equal(Machine.consumeNap(fixed, { dogId: '백구', name: '백구' }, Date.now()).ok, false, '두 번째는 거부');
  assert.equal(Machine.canNap(fixed, { dogId: 'ui-dog-semo', name: '세모' }), true, '이름으로도 권한 인식');
  // fix 멱등 · walkedAt 숫자 그대로
  assert.deepEqual(Store.fix(clone(fixed)), fixed);
  assert.equal(fixed.care.walkedAt['세모'], old.care.walkedAt['세모']);
  assert.equal(fixed.care.walkedAt['백구'], old.care.walkedAt['백구']);
});

/* ============================================================
   ② walkId + status + completedAt · 중복 지급 0
   ============================================================ */
test('② 산책 완료 중 강제 종료 → 재접속·재시도해도 코인 중복 지급 0', () => {
  withClock(({ advance }) => {
    const rows = [{ id: 'dog-1', name: '백구', room: 'R-B5' }];
    const kennels = { 'R-B5': {} };
    const dogKey = (d, n) => { let x = String(d || '').trim(); const nm = String(n || '').trim(); if (x && kennels[x]) x = ''; if (!x && nm) { const r = rows.find(r0 => r0.name === nm); if (r) x = r.id; } return x || nm; };
    const h = makeHarness(Store.fix(Store.defaults()), { rows, kennels, dogKey });

    const w = Adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B5' });
    assert.equal(h.state().care.walkLog[w.walkId].status, 'queued');
    advance(3600000 + 1000);
    assert.equal(Adapter.harvest(w.id), true);
    assert.deepEqual(h.awards, [[1, 2]]);
    const walkId = w.walkId;
    const savedAtCrash = JSON.parse(h.saved);   // 수령 직후 로컬 저장(=앱 강제 종료 시점)

    // 재접속: 저장본으로 새로 시작
    h.setState(Store.fix(savedAtCrash));
    assert.equal(h.state().care.walkLog[walkId].status, 'completed');
    assert.equal(h.state().care.rewarded[walkId].granted, true);

    // 재시도 1: 같은 대기열 항목 수령 재호출 → 항목 없음 · 지급 0
    assert.equal(Adapter.harvest(w.id), false);
    // 재시도 2: 3D 복귀 완료 콜백이 늦게 다시 와도 → already · 낮잠 권한 재지급 0
    const napBefore = h.state().care.walked['dog-1'].napLeft;
    Adapter.finishWalk('백구', walkId);
    assert.equal(h.state().care.walked['dog-1'].napLeft, napBefore, '낮잠 권한 중복 지급 0');
    // 재시도 3: 보상 함수 재호출 → duplicate · 지급 0
    const wr2 = Adapter.walkReward({ names: ['백구'] }, '백구', walkId);
    assert.equal(wr2.granted, false);
    assert.equal(wr2.duplicate, true);
    // 재시도 4: eval(강제 종료 재개 포함) 여러 번 → 지급 0
    Adapter.eval(false); Adapter.eval(false); Adapter.eval(true);
    // 같은 이름으로 새 보상 시도(완료 기록 없는 직접 호출)도 1시간 쿨타임에 막힘
    const wr3 = Adapter.walkReward({ names: ['백구'] }, '백구');
    assert.equal(wr3.granted, false);
    assert.deepEqual(h.awards, [[1, 2]], '코인 지급은 전체 기간 딱 1회');
    assert.equal(h.state().care.walks, 1);
    assert.equal(h.state().care.walkUsed, 1);

    // 시나리오 B: 완료 기록 직후(보상 장부 저장 전) 강제 종료 → 재접속 eval 이 1회만 재개
    const h2 = makeHarness(Store.fix(Store.defaults()), { rows, kennels, dogKey });
    const w2 = Adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B5' });
    advance(3600000 + 1000);
    // 어댑터 harvest 의 앞부분(수령→완료 기록→저장)만 일어나고 보상 전에 끊긴 상태를 만든다
    const st2 = h2.state();
    Machine.claim(st2, w2.id, Date.now());
    Machine.completeWalk(st2, { walkId: w2.walkId, name: '백구', dogId: 'dog-1', room: 'R-B5' }, Date.now());
    const midSnap = clone(st2);   // 로컬 저장됨, 보상 기록 없음
    assert.equal(midSnap.care.walkLog[w2.walkId].reward, null);
    h2.setState(Store.fix(midSnap));
    assert.deepEqual(h2.awards, []);
    Adapter.eval(false);          // 재접속 첫 eval → 미지급 완료 1건 재개
    assert.deepEqual(h2.awards, [[1, 2]]);
    assert.equal(h2.state().care.walkLog[w2.walkId].reward.granted, true);
    Adapter.eval(false); Adapter.eval(true); Adapter.walkReward({ names: ['백구'] }, '백구', w2.walkId);
    assert.deepEqual(h2.awards, [[1, 2]], '재개도 딱 1회');
    assert.equal(h2.state().care.walks, 1);
  });
});

test('② care.walked / walkedAt 일관성 — 아이 ID 기준(견사 k.id 금지) · 3D 완료 ↔ 보상 연결', () => {
  withClock(({ advance }) => {
    const rows = [{ id: 'uuid-baekgu', name: '백구', room: 'R-B5' }, { id: 'uuid-semo', name: '세모', room: 'R-B6' }];
    const kennels = { 'R-B5': {}, 'R-B6': {} };
    const dogKey = (d, n) => { let x = String(d || '').trim(); const nm = String(n || '').trim(); if (x && kennels[x]) x = ''; if (!x && nm) { const r = rows.find(r0 => r0.name === nm); if (r) x = r.id; } return x || nm; };
    const h = makeHarness(Store.fix(Store.defaults()), { rows, kennels, dogKey });
    const S = () => h.state();

    // 옛 경로처럼 견사 ID(R-B5)를 넘겨도 아이 ID 로 정규화
    const e = Adapter.add('walk', { dogId: 'R-B5', name: '백구', room: 'R-B5' });
    assert.equal(e.dogId, 'uuid-baekgu');
    assert.notEqual(e.dogId, 'R-B5');
    assert.equal(e.walkId, 'w:' + e.id);
    assert.equal(e.status, 'queued');
    assert.equal(S().care.walkLog[e.walkId].status, 'queued');
    assert.equal(S().care.walkLog[e.walkId].dogId, 'uuid-baekgu');

    // 3D 산책 종료(완료) → status completed · completedAt · 낮잠 1회 권한 · walkedAt 미러
    const removed = Adapter.finishWalk('백구', e.walkId);
    assert.equal(removed, true);
    const rec = S().care.walkLog[e.walkId];
    assert.equal(rec.status, 'completed');
    assert.ok(rec.completedAt > 0);
    assert.equal(S().care.walked['uuid-baekgu'].napLeft, 1);
    assert.equal(S().care.walkedAt['uuid-baekgu'], rec.completedAt);
    assert.equal(Object.prototype.hasOwnProperty.call(S().care.walked, 'R-B5'), false, '견사 ID 로 권한 기록 금지');
    assert.equal(Object.prototype.hasOwnProperty.call(S().care.walked, '백구'), false, '이름 중복 키 금지');
    assert.equal(Object.prototype.hasOwnProperty.call(S().care.walkedAt, '백구'), false);

    // 완료 직후 보상은 walkId 자동 연결(같은 완료 이벤트) · 1회만
    const r1 = Adapter.walkReward({ names: ['백구'] }, '백구');
    assert.equal(r1.granted, true);
    assert.equal(r1.walkId, e.walkId);
    assert.deepEqual(h.awards, [[1, 2]]);
    const r2 = Adapter.walkReward({ names: ['백구'] }, '백구', e.walkId);
    assert.equal(r2.granted, false);
    assert.equal(r2.duplicate, true);
    const r2b = Adapter.walkReward({ names: ['백구'] }, '백구');
    assert.equal(r2b.granted, false);
    assert.equal(S().care.walkLog[e.walkId].reward.granted, true);
    assert.equal(S().care.rewarded[e.walkId].granted, true);
    assert.deepEqual(h.awards, [[1, 2]]);

    // 낮잠은 아이 ID 기준으로 허용/소모
    assert.equal(Adapter.canNap({ dogId: 'uuid-baekgu', name: '백구' }), true);
    assert.equal(Adapter.canNap({ dogId: 'uuid-semo', name: '세모' }), false);
    const nap = Adapter.add('nap', { dogId: 'uuid-baekgu', name: '백구', room: 'R-B5' });
    assert.ok(nap && nap.kind === 'nap');
    assert.equal(S().care.walked['uuid-baekgu'].napLeft, 0);
    // 낮잠 보상도 같은 항목 id 로 멱등
    advance(3 * 3600000 + 1000);
    assert.equal(Adapter.harvest(nap.id), true);
    assert.equal(S().care.rewarded[nap.id].granted, true);
    assert.deepEqual(h.awards[h.awards.length - 1], [1, 1]);
    assert.equal(Machine.reward(S(), 'nap', { id: nap.id }, Date.now()).duplicate, true);
  });
});

/* ============================================================
   ② stPull / stPush 충돌 방지 — 두 탭 동시 저장 (Lost Update 0)
   ============================================================ */
function makeFakeServer() {
  return {
    row: null, writes: 0,
    async getRemote() { return this.row ? { data: clone(this.row.data), updated_at: this.row.updated_at } : null; },
    async insert(data, iso) {
      if (this.row) return null;
      this.row = { data: clone(data), updated_at: iso }; this.writes++;
      return { data: clone(this.row.data), updated_at: this.row.updated_at };
    },
    async casUpdate(data, iso, baseAt) {
      if (!this.row || this.row.updated_at !== baseAt) return null;
      this.row = { data: clone(data), updated_at: iso }; this.writes++;
      return { data: clone(this.row.data), updated_at: this.row.updated_at };
    }
  };
}
function makeTab(server, uid, clock) {
  const tab = { data: Store.fix(Store.defaults()), meta: { baseAt: null, dirty: false, dirtyAt: 0, uid: uid }, snap: JSON.stringify(Store.fix(Store.defaults())) };
  const transport = { getRemote: () => server.getRemote(), insert: (d, iso) => server.insert(d, iso), casUpdate: (d, iso, b) => server.casUpdate(d, iso, b) };
  tab.save = () => { Store.touch(tab.data, clock.t, JSON.parse(tab.snap)); tab.meta.dirty = true; tab.meta.dirtyAt = clock.t; tab.snap = JSON.stringify(tab.data); };
  tab.pull = async () => {
    const row = await server.getRemote();
    const res = Store.syncPull({ local: tab.data, meta: tab.meta, row, now: clock.t, uid });
    tab.data = res.data; tab.meta = res.meta; tab.snap = JSON.stringify(tab.data);
    if (res.applied === 'merged' || res.meta.dirty) await tab.push();
    return res;
  };
  tab.push = async () => {
    const res = await Store.syncPush({ local: tab.data, meta: tab.meta, transport, now: clock.t });
    if (res.meta) tab.meta = res.meta;
    if (res.merged && res.data) { tab.data = res.data; tab.snap = JSON.stringify(tab.data); }
    return res;
  };
  return tab;
}

test('② 두 탭 동시 저장 충돌 — 오래된 탭이 최신 세이브를 덮어쓰지 못한다 (Lost Update 0)', async () => {
  await withClockAsync(async (clock) => {
    const server = makeFakeServer();
    const A = makeTab(server, 'u1', clock);
    const B = makeTab(server, 'u1', clock);
    // 첫 접속: 서버에 행이 없으면 로컬을 만들어 올린다(행 생성)
    await A.pull();
    assert.ok(server.row, '첫 업로드로 행 생성');
    await B.pull();                              // 같은 행을 받음(baseAt 동일)
    assert.equal(A.meta.baseAt, B.meta.baseAt);
    assert.equal(A.meta.dirty, false); assert.equal(B.meta.dirty, false);
    const cleanWrites = server.writes;
    await B.push();                              // 변경 없음 → 쓰기 0
    assert.equal(server.writes, cleanWrites);
    assert.equal((await B.push()).reason, 'clean');

    // 탭 A: 산책 대기열 등록
    clock.t += 1000;
    const wr = Machine.start(A.data, 'walk', { dogId: 'dog-1', name: '백구', room: 'R-B5' }, clock.t);
    assert.equal(wr.ok, true);
    A.save();
    const pushA = await A.push();
    assert.equal(pushA.pushed, true);
    assert.equal(pushA.conflict, false);
    assert.equal(server.row.data.care.queue.length, 1);

    // 탭 B: 오래된 baseAt 그대로, 다른 섹션(legend·slots)을 수정해 저장
    clock.t += 1000;
    B.data.legend = 7;
    B.data.slots['F-01-1'] = { p: clock.t, w: [], sp: 'radish' };
    B.save();
    const pushB = await B.push();                // CAS 실패 → 서버 최신(A) 받아 병합 → 재시도 성공
    assert.equal(pushB.pushed, true, '충돌 후 병합 재시도 성공');
    assert.equal(pushB.conflict, true);
    assert.equal(pushB.merged, true);
    assert.equal(pushB.meta.dirty, false);

    // 서버 최종본: A 의 산책 대기열 + B 의 legend·slots 모두 보존 (Lost Update 0)
    const final = server.row.data;
    assert.equal(final.v, 1);
    assert.equal(final.care.queue.length, 1, 'A 의 대기열 유실 0');
    assert.equal(final.care.queue[0].name, '백구');
    assert.equal(final.legend, 7, 'B 의 legend 유실 0');
    assert.equal(final.slots['F-01-1'].sp, 'radish', 'B 의 slots 유실 0');

    // 탭 A 가 다시 pull 해도 두 변경 모두 보인다
    const pullA = await A.pull();
    assert.equal(pullA.applied, 'remote');
    assert.equal(A.data.legend, 7);
    assert.equal(A.data.slots['F-01-1'].sp, 'radish');
    assert.equal(A.data.care.queue.length, 1);

    // 오래된 탭(B)이 건드리지 않은 섹션은 서버 최신(A) 유지 · B 가 바꾼 섹션은 함께 저장
    clock.t += 1000;
    A.data.care.walkedAt['dog-9'] = clock.t;
    A.save();
    await A.push();
    const tsA = clock.t;
    clock.t += 1000;
    B.data.legend = 8; B.save();           // B 의 walkedAt 사본은 dog-9 이전 상태 그대로
    assert.equal(B.data.care.walkedAt['dog-9'], undefined);
    const pushB2 = await B.push();
    assert.equal(pushB2.pushed, true);
    assert.equal(pushB2.merged, true, 'B 가 건드리지 않은 walkedAt 은 A 최신 유지');
    assert.deepEqual(server.row.data.care.walkedAt, { 'dog-9': tsA });
    assert.equal(server.row.data.legend, 8);
  });
});

test('② syncPull — 다른 계정(손님) 로컬 데이터는 섞지 않고 서버 세이브 채택 · 같은 계정 미전송 변경만 병합', async () => {
  await withClockAsync(async (clock) => {
    const server = makeFakeServer();
    const A = makeTab(server, 'u1', clock);
    await A.pull();
    clock.t += 1000;
    A.data.legend = 3; A.save(); await A.push();
    const row = await server.getRemote();
    assert.equal(row.data.legend, 3);

    // 손님 로컬(uid 없음) 에 뭔가 있어도 계정 첫 로그인에서는 서버 세이브 채택
    const guestLocal = Store.fix(Store.defaults()); guestLocal.legend = 99; Store.touch(guestLocal, 500, null);
    const r1 = Store.syncPull({ local: guestLocal, meta: { baseAt: null, dirty: true, dirtyAt: 500, uid: '' }, row, now: 900, uid: 'u1' });
    assert.equal(r1.applied, 'remote');
    assert.equal(r1.data.legend, 3);
    assert.equal(r1.meta.dirty, false);
    assert.equal(r1.meta.uid, 'u1');

    // 같은 계정(u1)의 미전송 변경은 병합 후 dirty 유지
    const t2 = clock.t + 5000;
    const local2 = Store.fix(clone(row.data)); local2.legend = 5; Store.touch(local2, t2, JSON.parse(JSON.stringify(row.data)));
    const r2 = Store.syncPull({ local: local2, meta: { baseAt: row.updated_at, dirty: true, dirtyAt: t2, uid: 'u1' }, row, now: t2 + 100, uid: 'u1' });
    assert.equal(r2.applied, 'merged');
    assert.equal(r2.data.legend, 5);
    assert.equal(r2.meta.dirty, true);

    // 서버 행이 없으면 로컬 유지 + 업로드 대상(dirty)
    const r3 = Store.syncPull({ local: guestLocal, meta: { baseAt: null, dirty: false, dirtyAt: 0, uid: 'u1' }, row: null, now: 3000, uid: 'u1' });
    assert.equal(r3.applied, 'none');
    assert.equal(r3.meta.dirty, true);
    assert.equal(r3.data.legend, 99);
  });
});

test('① adapter.ready() — init 후 true', () => {
  assert.equal(Adapter.ready(), true);
});
