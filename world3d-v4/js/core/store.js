/* world3d-v4 · core/store.js
   1단계 모듈 분리 ① (동작 동일) — 저장 상태 기본값·보정·로드·저장만 담당.
   · 일반 <script> (type="module" 금지) · 저장 형식 v:1 절대 유지
   · index.html 의 stDefault / stFixData / stLoadLocal / stSave 가 이 모듈로 위임한다.
   · 롤백 플래그 localStorage['naesaba-v4-care-engine'] === 'legacy' 또는 이 스크립트 로드 실패 시
     index.html 기존 본문 경로로 자동 폴백한다. */
(function (root) {
  'use strict';

  var KEY = 'naesaba-v4-world-state';

  function defaults() {
    return { v: 1, slots: {}, poops: {},
      ward: { human: { hair: false, hat: null, vest: false, scarf: false }, pet: { neck: null, head: null, back: null } },
      att: { days: [] },
      care: { walkUsed: 0, walkLast: 0, napUsed: 0, napLast: 0, walks: 0, shared: [], queue: [], walkedAt: {}, lastEval: 0 },
      legend: 0, legends: [], rares: {}, rareCards: [], gifts: {}, legendSeeds: 0, gardenBag: {}, gardenPlaced: [] };
  }

  /* 기존 stFixData 와 같은 규칙 — v:1 이 아니면 기본값, 빠진 필드만 채우고 기존 값·알 수 없는 필드는 그대로 둔다 */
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
    if (!Array.isArray(d.legends)) d.legends = [];
    if (!d.gardenBag || typeof d.gardenBag !== 'object') d.gardenBag = {};
    if (!Array.isArray(d.gardenPlaced)) d.gardenPlaced = [];
    if (!d.rares || typeof d.rares !== 'object') d.rares = {};
    if (!Array.isArray(d.rareCards)) d.rareCards = [];
    if (!d.gifts || typeof d.gifts !== 'object') d.gifts = {};
    if (typeof d.legendSeeds !== 'number') d.legendSeeds = 0;
    return d;
  }

  function getStorage(storage) {
    if (storage) return storage;
    try { return root.localStorage; } catch (e) { return null; }
  }

  function load(storage) {
    var s = getStorage(storage), d = null;
    try { d = JSON.parse((s && s.getItem(KEY)) || 'null'); } catch (e) { d = null; }
    return fix(d);
  }

  function save(data, storage) {
    var s = getStorage(storage);
    if (!data || !s) return false;
    try { s.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
  }

  root.W3DStore = { KEY: KEY, defaults: defaults, fix: fix, load: load, save: save };
})(typeof globalThis !== 'undefined' ? globalThis : this);
