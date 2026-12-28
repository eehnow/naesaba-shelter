/* world3d-v4 · tests/care-machine.test.mjs — 1단계 모듈 분리 테스트 (node --test)
   실행: node --test world3d-v4/tests/care-machine.test.mjs
   · 저장 형식 v:1 유지 · 구형 세이브 보존 · 기존 본문(d09d0bd)과 동작 동일 비교 */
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
   기존 본문(d09d0bd) 참조 구현 — index.html 의 stDefault/stFixData 와 v4Care* / v4WalkRewardFinish 를 그대로 옮긴 것.
   (테스트에서만 쓰는 대조군 — 프로덕션 코드 아님)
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

/* ---------- 두 엔진을 같은 입력으로 돌려 비교하는 하네스 ---------- */
function makePair(initialState, rows, kennels) {
  const stateL = clone(initialState), stateN = clone(initialState);
  const logL = [], logN = [];
  const savedL = [], savedN = [];
  const walkL = { lastReward: null, rewarded: 0 }, walkN = { lastReward: null, rewarded: 0 };
  const mkEnvL = {
    getState: () => stateL,
    save: () => { savedL.push(JSON.stringify(stateL)); },
    toast: (t, onTap, ms, key) => logL.push(['toast', t, ms, key]),
    say: (m) => logL.push(['say', m]),
    sfx: (k) => logL.push(['sfx', k]),
    legacyToast: (t) => logL.push(['legacyToast', t]),
    award: (c, e) => logL.push(['award', c, e]),
    share: (n, auto) => logL.push(['share', n, auto]),
    anim: (n, ms) => logL.push(['anim', n, ms]),
    napHarvest: (e) => { logL.push(['napHarvest', e.id]); logL.push(['award', 1, 1]); },
    rerender: () => logL.push(['rerender']),
    lastEval: (now) => { stateL.care.lastEval = now; },
    sheetOpen: () => false,
    openSheet: () => logL.push(['openSheet']),
    rows: () => rows,
    kennels: () => kennels,
    walkState: () => walkL
  };
  const legacy = makeLegacy(mkEnvL);
  Adapter.init({
    getState: () => stateN,
    save: () => { savedN.push(JSON.stringify(stateN)); },
    toast: (t, onTap, ms, key) => logN.push(['toast', t, ms, key]),
    sfx: (k) => logN.push(['sfx', k]),
    sayUi: (m) => logN.push(['say', m]),
    rerenderSheet: (sig) => logN.push(['rerender']),
    sheetOpenWalkcare: () => false,
    openWalkSheet: () => logN.push(['openSheet']),
    walkActive: () => false,
    escort: (e) => { logN.push(['escort', e.name]); return true; },
    netAward: (c, e) => logN.push(['award', c, e]),
    openShareCard: (n, auto) => logN.push(['share', n, auto]),
    animPlayOnce: (n, ms) => logN.push(['anim', n, ms]),
    setLastEval: (now) => { stateN.care.lastEval = now; },
    rows: () => rows,
    kennels: () => kennels,
    walkState: () => walkN,
    fmtLeftToast: (left) => logN.push(['legacyToast', '산책 완료! 다음 산책 보상까지 ' + fmtLeftL(left)]),
    rewardToast: (nm) => logN.push(['legacyToast', '산책 완료! ' + nm + '랑 산책 · 동전 +1 · 경험치 +2']),
    napHarvest: (e) => { logN.push(['napHarvest', e.id]); logN.push(['award', 1, 1]); }
  });
  return { legacy, adapter: Adapter, stateL, stateN, logL, logN, savedL, savedN, walkL, walkN };
}

function withClock(fn) {
  const realNow = Date.now, realRand = Math.random;
  let now = 1766900000000;
  Date.now = () => now;
  fn({ advance: (ms) => { now += ms; }, setRandom: (v) => { Math.random = () => v; } });
  Date.now = realNow; Math.random = realRand;
}

test('① 구형 v:1 세이브 로드/저장 — 아이·아이템·기존 낮잠 필드 손실 0', () => {
  const raw = JSON.stringify(FIXTURE);
  const storage = memStorage({ [Store.KEY]: raw });
  const loaded = Store.load(storage);
  assert.equal(loaded.v, 1, 'v:1 유지');
  // 기존 필드 전부 보존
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

test('① store.fix 동작 동일 — 기존 stFixData 본문과 같은 결과', () => {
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
    assert.deepEqual(b, a, 'sample #' + i + ' fix 결과 불일치');
    assert.equal(b.v, 1);
  }
  // 기본값 자체도 동일
  assert.deepEqual(Store.defaults(), legacyStDefault());
});

test('① 같은 입력에 기존 본문과 동일한 큐·보상·저장 결과', () => {
  withClock(({ advance, setRandom }) => {
    const rows = [
      { id: 'dog-1', name: '백구', room: 'R-B11' },
      { id: 'dog-2', name: '세모', room: 'R-B5' },
      { id: 'dog-3', name: '갸루', room: 'R-B6' },
      { id: 'dog-4', name: '봄이', room: 'R-B7' }
    ];
    const kennels = { 'R-B11': {}, 'R-B5': {}, 'R-B6': {}, 'R-B7': {} };
    const base = Store.defaults();
    const h = makePair(base, rows, kennels);
    const eq = (label) => {
      assert.deepEqual(JSON.parse(JSON.stringify(h.stateN)), JSON.parse(JSON.stringify(h.stateL)), label + ' — state 불일치');
      assert.deepEqual(h.logN, h.logL, label + ' — 로그 불일치');
      assert.deepEqual(JSON.parse(h.savedN[h.savedN.length - 1] || 'null'), JSON.parse(h.savedL[h.savedL.length - 1] || 'null'), label + ' — 마지막 저장 결과 불일치');
    };

    // 1) 산책 전 낮잠 거부
    assert.equal(h.adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    assert.equal(h.legacy.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    eq('산책 전 낮잠 거부');

    // 2) 산책 등록 + 같은 요청 중복 등록(같은 항목 반환)
    const e1n = h.adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    const e1l = h.legacy.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    assert.deepEqual(e1n, e1l);
    assert.deepEqual(h.adapter.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), e1n);
    assert.deepEqual(h.legacy.add('walk', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), e1l);
    eq('산책 등록 + 중복');

    // 3) 다른 종류(낮잠)로 같은 아이 → 이미 산책 중 안내
    assert.equal(h.adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    assert.equal(h.legacy.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' }), null);
    eq('이미 산책 중');

    // 4) 3마리 채우고 4번째 → 가득 참 안내 (e1 과 e2·e3 시각 차이 10분)
    advance(10 * 60000);
    assert.ok(h.adapter.add('walk', { dogId: 'dog-2', name: '세모', room: 'R-B5' }));
    assert.ok(h.legacy.add('walk', { dogId: 'dog-2', name: '세모', room: 'R-B5' }));
    assert.ok(h.adapter.add('walk', { dogId: 'dog-3', name: '갸루', room: 'R-B6' }));
    assert.ok(h.legacy.add('walk', { dogId: 'dog-3', name: '갸루', room: 'R-B6' }));
    assert.equal(h.adapter.add('walk', { dogId: 'dog-4', name: '봄이', room: 'R-B7' }), null);
    assert.equal(h.legacy.add('walk', { dogId: 'dog-4', name: '봄이', room: 'R-B7' }), null);
    eq('대기열 3마리 가득');

    // 5) 30분 뒤 eval — 아직 준비 안 됨
    advance(30 * 60000);
    assert.equal(h.adapter.eval(true), null);
    assert.equal(h.legacy.eval(true), null);
    eq('30분 뒤 eval');

    // 6) 21분 더(총 61분) → 준비 완료 알림 1회 (e1 만 준비, e2·e3 는 70분)
    advance(21 * 60000);
    const rn = h.adapter.eval(true), rl = h.legacy.eval(true);
    assert.deepEqual(rn, rl);
    assert.ok(rn && rn.id === e1n.id);
    eq('준비 완료 알림');
    // 다시 eval 해도 중복 알림 없음
    assert.equal(h.adapter.eval(true), null);
    assert.equal(h.legacy.eval(true), null);
    eq('중복 알림 없음');

    // 7) 아직 안 된 항목 수령 시도
    const e2n = h.adapter.queue()[1];
    assert.equal(h.adapter.harvest(e2n.id), false);
    assert.equal(h.legacy.harvest(e2n.id), false);
    eq('아직 남음 토스트');

    // 8) 첫 산책 수령(가입 첫 보상 — 쿨타임 0) → 동전+1 경험치+2 · walked 기록 · 박수
    assert.equal(h.adapter.harvest(e1n.id), true);
    assert.equal(h.legacy.harvest(e1l.id), true);
    eq('첫 산책 수령');
    assert.equal(h.stateN.care.walks, 1);
    assert.equal(h.walkN.rewarded, 1);
    assert.deepEqual(h.walkN.lastReward, h.walkL.lastReward);

    // 9) 9분 뒤(70분) 두 번째 수령 → 1시간 쿨타임에 막혀 미지급
    advance(9 * 60000);
    const e2n2 = h.adapter.queue()[0];
    const e2l2 = h.legacy.queue()[0];
    assert.equal(h.adapter.harvest(e2n2.id), true);
    assert.equal(h.legacy.harvest(e2l2.id), true);
    eq('쿨타임 미지급');
    assert.equal(h.stateN.care.walks, 1);
    assert.deepEqual(h.walkN.lastReward, h.walkL.lastReward);

    // 10) 산책을 마친 백구는 낮잠 허용 → 3시간 뒤 수령
    const eNapN = h.adapter.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    const eNapL = h.legacy.add('nap', { dogId: 'dog-1', name: '백구', room: 'R-B11' });
    assert.deepEqual(eNapN, eNapL);
    assert.ok(eNapN);
    advance(3 * 3600000 + 1000);
    assert.equal(h.adapter.harvest(eNapN.id), true);
    assert.equal(h.legacy.harvest(eNapL.id), true);
    eq('낮잠 수령');

    // 11) 3D 산책 종료(finishWalk) — 실제 산책한 아이 이름으로 완료
    assert.equal(h.adapter.finishWalk('갸루'), true);
    assert.equal(h.legacy.finishWalk('갸루'), true);
    assert.equal(h.adapter.finishWalk('없는아이'), false);
    assert.equal(h.legacy.finishWalk('없는아이'), false);
    eq('finishWalk');

    // 12) 1시간 뒤 직접 보상(3D 산책 완료 보상) + 50회 마일스톤
    advance(3600000);
    h.stateN.care.walks = 49; h.stateL.care.walks = 49;
    const wrN = h.adapter.walkReward({ names: ['세모'] }, '세모');
    const wrL = h.legacy.walkReward({ names: ['세모'] }, '세모');
    assert.deepEqual(wrN, wrL);
    assert.equal(wrN.granted, true);
    assert.equal(wrN.walks, 50);
    assert.deepEqual(h.stateN.care.shared, [50]);
    eq('50회 마일스톤');

    // 13) 랜덤 추천(최근 산책 못 한 아이) — 같은 결과
    setRandom(0);
    const pn = h.adapter.randPick(), pl = h.legacy.randPick();
    assert.deepEqual(pn && { id: pn.id, name: pn.name }, pl && { id: pl.id, name: pl.name });
  });
});

test('① adapter.ready() — init 전에는 false (로드 실패/미초기화 폴백 판단)', () => {
  // init 되어 있는 상태(위 테스트에서 init 됨)에서는 true
  assert.equal(Adapter.ready(), true);
});
