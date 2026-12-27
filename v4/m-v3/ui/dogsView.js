/* 내사바 v4 · m-v3 · 아이들 탭 — 1줄 풀폭 인스타 피드
   - 탭을 열자마자 1단 풀폭 피드: 큰 사진 · 방 배지 · 이름 · [♡ 좋아요] [댓글] [사진 올리기 +]
   - 맨 위 가로 '방 배치별' 칩 8개(방 전체 · 견사(좌) · 견사(우) · 쪼꼬미방 · 꼬물이방 · 고양이방 · 운동장 · 사무실) — v4.13 11개 → 8개 통합
   - 그 아래 '상태별' 칩 2개(전체 · 입양 간 아이) — 전체 = 보호 중(입양·별이 된 아이만 제외, 병원·학원(away-*)은 그대로 보인다) / 입양 간 아이 = room_id === 'adopted'
   - 전체: '오늘의 아이' 가로 카드 캐러셀(하루 6마리, 날짜 씨앗으로 결정) — 누르면 아래 그 아이 카드로 이동
   - 방 선택: 그 방 아이들의 동그란 스토리 스트립(사진 먼저) — 누르면 아래 그 아이 카드로 이동
   - 정렬: 사진 있는 아이 먼저(최근 갱신 순) → 사진 없는 아이는 맨 아래 (방 필터에서도 동일)
   - 피드는 IntersectionObserver 로 6장씩 이어 그린다(이미지 lazy). */
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import { esc, roomLabel, roomGroupKey, kstDateKey, ROOM_FILTER_ORDER, ROOM_FILTER_LABELS, DOG_STATUS_FILTERS, dogMatchesStatus, isAdoptedDog, todayLabel } from '../data/format.js';
import * as link from './link.js';
import * as feedCard from './feedCard.js';

const CHUNK = 6;

let root = null;
let el = null;
let allDogs = [];
let byId = new Map();
let filter = 'all';
let status = 'all';   /* 'all' = 보호 중(입양·별이 된 아이 제외) · 'adopted' = 입양 간 아이 */
let ordered = [];
let rendered = 0;
let io = null;
let seq = 0;
let activatedOnce = false;
let loaded = false;
let error = '';
let pendingFocus = '';
let jumpTimer = null;

function panelHtml() {
  return [
    '<div class="v3-roombar">',
    '  <div class="v3-roombar-row" id="v3-room-row">',
    '    <span class="v3-roombar-label">방 배치별</span>',
    '    <div class="v3-chips" id="v3-room-chips" role="tablist" aria-label="방 배치별 고르기"></div>',
    '  </div>',
    '  <div class="v3-roombar-row" id="v3-status-row">',
    '    <span class="v3-roombar-label">상태별</span>',
    '    <div class="v3-chips" id="v3-status-chips" role="tablist" aria-label="상태별 고르기"></div>',
    '  </div>',
    '</div>',
    '<section class="v3-strip" id="v3-strip" aria-label="오늘의 아이"></section>',
    '<div class="v3-dogfeed" id="v3-dogfeed"></div>',
    '<p class="v3-empty" id="v3-dogs-empty" hidden></p>',
    '<div class="v3-error-box" id="v3-dogs-error" hidden><p></p><button type="button" class="v3-btn v3-tone-mint" data-retry>다시 시도</button></div>',
    '<button type="button" class="v3-more-btn" id="v3-dogs-more" hidden>더 보기</button>',
    '<div id="v3-dogs-sentinel" class="v3-sentinel" aria-hidden="true"></div>',
  ].join('\n');
}

export function init(panelEl) {
  root = panelEl;
  root.innerHTML = panelHtml();
  el = {
    chips: root.querySelector('#v3-room-chips'),
    roomRow: root.querySelector('#v3-room-row'),
    statusChips: root.querySelector('#v3-status-chips'),
    strip: root.querySelector('#v3-strip'),
    feed: root.querySelector('#v3-dogfeed'),
    empty: root.querySelector('#v3-dogs-empty'),
    errBox: root.querySelector('#v3-dogs-error'),
    more: root.querySelector('#v3-dogs-more'),
    sentinel: root.querySelector('#v3-dogs-sentinel'),
  };

  el.chips.addEventListener('click', function (e) {
    const b = e.target.closest('[data-room]');
    if (!b) return;
    setFilter(b.getAttribute('data-room'));
  });
  el.statusChips.addEventListener('click', function (e) {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    setStatus(b.getAttribute('data-status'));
  });
  el.strip.addEventListener('click', function (e) {
    const b = e.target.closest('[data-jump-dog]');
    if (b) jumpToDog(b.getAttribute('data-jump-dog'));
  });
  el.feed.addEventListener('click', function (e) {
    const retry = e.target.closest('[data-retry]');
    if (retry) { loadAll(true); }
  });
  el.errBox.addEventListener('click', function (e) {
    if (e.target.closest('[data-retry]')) loadAll(true);
  });
  el.more.addEventListener('click', function () { renderMore(); });

  feedCard.bindFeed(el.feed, {
    openDog: link.openDog,
    requestLogin: link.requestLogin,
    onExpand: function (card) { /* 댓글 펼칠 때 카드가 화면 밖이면 살짝 올림 */ try { const r = card.getBoundingClientRect(); if (r.bottom > window.innerHeight - 120) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} },
    onComment: function (id) { feedCard.refreshCard(el.feed, id); },
    onPhoto: function (id, dog) { feedCard.setCardDog(el.feed, id, dog); },
  });

  window.addEventListener('v4:feed', function (e) {
    if (!el) return;
    const what = e && e.detail && e.detail.what;
    if (what === 'all') {
      Array.prototype.forEach.call(el.feed.querySelectorAll('[data-card-id]'), function (card) {
        feedCard.refreshCard(el.feed, card.getAttribute('data-card-id'));
      });
      renderStrip();
    } else if (what && what.indexOf('like:') === 0) {
      feedCard.refreshCard(el.feed, what.slice(5));
    } else if (what && what.indexOf('comment:') === 0) {
      feedCard.refreshCard(el.feed, what.slice(8));
    } else if (what && what.indexOf('photo:') === 0) {
      const id = what.slice(6);
      if (!sortAfterUpload(id)) feedCard.refreshCard(el.feed, id);
    }
  });
  window.addEventListener('v4:data', function (e) {
    /* 아직 아이들 탭을 연 적 없으면 홈 방문만으로는 미리 그리지 않는다(홈 첫 화면 페이로드 절약) */
    if (!activatedOnce) return;
    if (e && e.detail && e.detail.what === 'dogs') { allDogs = store.peekDogsIndex() || allDogs; rebuild(); }
  });

  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && rendered < ordered.length) renderMore();
      });
    }, { rootMargin: '600px 0px' });
    io.observe(el.sentinel);
  }
}

export function activate() {
  if (!activatedOnce) {
    activatedOnce = true;
    if (store.peekDogsIndex()) { allDogs = store.peekDogsIndex(); rebuild(); }
    else loadAll();
    feed.load().then(function () { renderStrip(); refreshAllCards(); });
    return;
  }
  renderStamp();
}

export function refresh() { return loadAll(true); }

async function loadAll(force) {
  const mySeq = ++seq;
  error = '';
  /* v4.12: 재탭·재조회 때는 보던 피드를 '불러오는 중…'으로 지우지 않는다 — 새 데이터가 오면 조용히 바꿔 그린다 */
  if (!allDogs.length) { el.feed.innerHTML = '<p class="v3-slim-empty">아이들을 불러오는 중…</p>'; }
  el.errBox.hidden = true;
  try {
    const r = await store.loadDogsIndex({ force: !!force });
    if (mySeq !== seq) return;
    allDogs = r.rows || [];
    loaded = true;
    rebuild();
    feed.load(!!force).then(function () { renderStrip(); refreshAllCards(); });
  } catch (e) {
    if (mySeq !== seq) return;
    if (!allDogs.length) {
      error = '아이 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
      el.errBox.hidden = false; el.errBox.querySelector('p').textContent = error;
      el.feed.innerHTML = '';
    }
  }
}

function rebuild() {
  byId = new Map();
  allDogs.forEach(function (d) { byId.set(String(d.id), d); });
  if (filter !== 'all' && ROOM_FILTER_ORDER.indexOf(filter) < 0) filter = 'all';
  renderChips();
  applyFilter();
}

/* 상태 칩(status)에 맞는 아이들 — 전체 = 보호 중(입양·별이 된 아이 제외, 병원·학원은 포함) */
function activeDogs() {
  return allDogs.filter(function (d) { return dogMatchesStatus(d, status); });
}
function statusCount(key) {
  return allDogs.filter(function (d) { return dogMatchesStatus(d, key); }).length;
}
function roomCounts() {
  const counts = {};
  activeDogs().forEach(function (d) {
    const g = roomGroupKey(d.room_id);
    if (g !== 'none') counts[g] = (counts[g] || 0) + 1;
  });
  return counts;
}

function renderChips() {
  /* 방 배치별: 확정 8개(방 전체 → 견사(좌) → 견사(우) → 쪼꼬미방 → 꼬물이방 → 고양이방 → 운동장 → 사무실) 를 항상 같은 순서로 */
  const counts = roomCounts();
  const keys = ['all'].concat(ROOM_FILTER_ORDER);
  el.chips.innerHTML = keys.map(function (k) {
    const on = k === filter && status !== 'adopted';
    const label = ROOM_FILTER_LABELS[k] || k;
    const n = k === 'all' ? statusCount('all') : (counts[k] || 0);
    return '<button type="button" class="v3-chip' + (on ? ' is-on' : '') + '" data-room="' + esc(k) + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '">' +
      esc(label) + '<span class="v3-chip-n">' + n + '</span></button>';
  }).join('');
  /* 상태별: 전체 · 입양 간 아이 2개만 */
  el.statusChips.innerHTML = DOG_STATUS_FILTERS.map(function (f) {
    const on = f.key === status;
    return '<button type="button" class="v3-chip v3-chip-status' + (on ? ' is-on' : '') + '" data-status="' + esc(f.key) + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '">' +
      esc(f.label) + '<span class="v3-chip-n">' + statusCount(f.key) + '</span></button>';
  }).join('');
  /* 입양 간 아이는 방이 없으므로 방 배치별 줄은 숨긴다 */
  el.roomRow.hidden = status === 'adopted';
}

function setFilter(k) {
  if (filter === k) return;
  filter = k;
  renderChips();
  applyFilter();
  try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
}

function setStatus(k) {
  if (status === k) return;
  status = k;
  if (k === 'adopted') filter = 'all';
  renderChips();
  applyFilter();
  try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
}

function filteredDogs() {
  const base = activeDogs();
  const rows = (status === 'adopted' || filter === 'all')
    ? base
    : base.filter(function (d) { return roomGroupKey(d.room_id) === filter; });
  return feed.orderPhotoFirst(rows);
}

function applyFilter() {
  ordered = filteredDogs();
  rendered = 0;
  el.feed.innerHTML = '';
  el.feed.classList.toggle('is-single', true);
  if (!ordered.length) {
    el.empty.hidden = false;
    el.empty.textContent = status === 'adopted' ? '아직 입양 간 아이가 없어요.' : filter === 'all' ? '아직 등록된 아이가 없어요.' : '이 방에는 아직 아이가 없어요.';
  } else {
    el.empty.hidden = true;
    renderMore(true);
  }
  renderStrip();
  renderStamp();
  if (pendingName) applyPendingName();
  if (pendingFocus) {
    const id = pendingFocus; pendingFocus = '';
    setTimeout(function () { jumpToDog(id); }, 60);
  }
}

function renderMore(initial) {
  if (rendered >= ordered.length) { el.more.hidden = true; return; }
  const end = Math.min(ordered.length, rendered + (initial ? CHUNK : CHUNK));
  let html = '';
  for (let i = rendered; i < end; i++) {
    const d = ordered[i];
    html += feedCard.feedCardHtml(d, { eager: i < 2 });
  }
  el.feed.insertAdjacentHTML('beforeend', html);
  for (let i = rendered; i < end; i++) feedCard.setCardDog(el.feed, ordered[i].id, ordered[i]);
  rendered = end;
  el.more.hidden = rendered >= ordered.length;
  el.more.textContent = '더 보기';
}

function refreshAllCards() {
  if (!el) return;
  Array.prototype.forEach.call(el.feed.querySelectorAll('[data-card-id]'), function (card) {
    feedCard.refreshCard(el.feed, card.getAttribute('data-card-id'));
  });
}

/* v4.10 최신 사진순 자동 정렬: 사진을 올린 아이를 맨 위로 — 순서가 바뀌면 다시 그리고 맨 위로 올린다 */
function sortAfterUpload(id) {
  if (!el || !allDogs.length) return false;
  const before = ordered.map(function (d) { return String(d.id); }).join(',');
  const next = filteredDogs();
  const after = next.map(function (d) { return String(d.id); }).join(',');
  if (before === after) { ordered = next; return false; }
  ordered = next; rendered = 0;
  el.feed.innerHTML = '';
  if (ordered.length) renderMore(true);
  renderStrip();
  try { window.scrollTo(0, 0); } catch (e) { /* 무시 */ }
  return true;
}

/* ---------- 스토리 스트립 ----------
   전체: '오늘의 아이' 카드 캐러셀 (하루 6마리, 결정적)
   방 선택: 그 방 아이들의 동그란 스토리 아바타 스트립 (사진 먼저) */
function renderStrip() {
  if (!el) return;
  const list = ordered.length ? ordered : filteredDogs();
  if (!list.length) { el.strip.innerHTML = ''; el.strip.hidden = true; return; }
  el.strip.hidden = false;
  if (status !== 'adopted' && filter === 'all') {
    const picks = feed.pickTodayDogs(activeDogs(), kstDateKey(), 6);
    if (!picks.length) { el.strip.innerHTML = ''; el.strip.hidden = true; return; }
    el.strip.className = 'v3-strip is-today';
    el.strip.setAttribute('aria-label', '오늘의 아이');
    el.strip.innerHTML =
      '<div class="v3-strip-head"><h2 class="v3-strip-title">오늘의 아이</h2><span class="v3-strip-date">' + esc(todayLabel()) + ' · 가로로 넘겨 보세요</span></div>' +
      '<div class="v3-today-rail" role="list">' + picks.map(function (d) {
        const ph = feed.coverPhoto(d.id);
        return '<button type="button" class="v3-today-card" role="listitem" data-jump-dog="' + esc(d.id) + '" aria-label="' + esc(d.name) + ' 카드로 이동">' +
          '<span class="v3-today-photo"><img src="' + esc(ph) + '" alt="" loading="lazy" decoding="async"></span>' +
          '<span class="v3-today-name">' + esc(d.name) + '</span>' +
          '<span class="v3-today-room">' + esc(roomLabel(d.room_id)) + '</span>' +
        '</button>';
      }).join('') + '</div>';
    return;
  }
  const label = status === 'adopted' ? '입양 간 아이' : (ROOM_FILTER_LABELS[filter] || filter);
  el.strip.className = 'v3-strip is-room';
  el.strip.setAttribute('aria-label', label + ' 아이들 한눈에 보기');
  el.strip.innerHTML =
    '<div class="v3-strip-head"><h2 class="v3-strip-title">' + esc(label) + '</h2><span class="v3-strip-date">' + list.length + '마리 · 누르면 그 아이로 이동</span></div>' +
    '<div class="v3-story-rail" role="list">' + list.map(function (d) {
      const ph = feed.coverPhoto(d.id);
      const has = !!ph;
      return '<button type="button" class="v3-story' + (has ? '' : ' is-nophoto') + '" role="listitem" data-jump-dog="' + esc(d.id) + '" aria-label="' + esc(d.name) + ' 카드로 이동">' +
        '<span class="v3-story-ring' + (has ? '' : ' is-none') + '">' +
          (has ? '<img src="' + esc(ph) + '" alt="" loading="lazy" decoding="async">' : '<span class="v3-story-initial">' + esc(String(d.name || '?').slice(0, 1)) + '</span>') +
        '</span>' +
        '<span class="v3-story-name">' + esc(d.name) + '</span>' +
      '</button>';
    }).join('') + '</div>';
}

/* ---------- 그 아이 카드로 이동 (필요하면 그 앞까지 먼저 그린다) ---------- */
export function jumpToDog(dogId) {
  const id = String(dogId || '');
  if (!id) return false;
  const idx = ordered.findIndex(function (d) { return String(d.id) === id; });
  if (idx < 0) {
    /* 다른 방 아이면 방 전체로 돌아가 찾는다(입양 간 아이는 상태를 바꾸지 않는다) */
    if (status !== 'adopted' && filter !== 'all' && byId.has(id)) { filter = 'all'; renderChips(); applyFilter(); return jumpToDog(id); }
    return false;
  }
  if (idx >= rendered) {
    while (rendered <= idx) renderMore();
  }
  const card = root.querySelector('[data-card-id="' + id + '"]');
  if (!card) return false;
  const top = card.getBoundingClientRect().top + window.scrollY - (document.querySelector('.v3-header') ? document.querySelector('.v3-header').offsetHeight : 0) - 10;
  try { window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); } catch (e) { window.scrollTo(0, top); }
  card.classList.remove('is-jump');
  void card.offsetWidth;
  card.classList.add('is-jump');
  clearTimeout(jumpTimer);
  jumpTimer = setTimeout(function () { card.classList.remove('is-jump'); }, 2200);
  return true;
}

/* 3D 마당 토스트(‘마송 · 피드 보기 ›’)나 주소 ?dog=d009 로 들어올 때 */
export function focusDog(dogId) {
  pendingFocus = String(dogId || '');
  if (loaded && allDogs.length) {
    const id = pendingFocus; pendingFocus = '';
    const dog = byId.get(id);
    if (dog) {
      /* 해당 방(또는 입양 간 아이 상태)을 먼저 고른 뒤 이동 — 병원·학원(방 없음) 아이는 방 전체에서 찾는다 */
      const g = roomGroupKey(dog.room_id);
      const nextStatus = isAdoptedDog(dog) ? 'adopted' : 'all';
      const nextFilter = nextStatus === 'adopted' ? 'all' : (ROOM_FILTER_ORDER.indexOf(g) >= 0 ? g : 'all');
      if (nextStatus !== status || nextFilter !== filter) {
        status = nextStatus; filter = nextFilter;
        renderChips(); applyFilter();
      }
    }
    setTimeout(function () { jumpToDog(id); }, 80);
  }
}

/* 3D 마당 토스트의 '피드 보기' 는 이름으로 들어온다 (?tab=dogs&name=마송) — 데이터가 아직 없으면 기다렸다 적용 */
let pendingName = '';
export function focusDogByName(name) {
  pendingName = String(name || '').trim();
  if (!pendingName) return false;
  if (loaded && allDogs.length) applyPendingName();
  return true;
}
function applyPendingName() {
  const nm = pendingName; if (!nm || !allDogs.length) return;
  const hit = allDogs.find(function (d) { return String(d.name) === nm; }) || allDogs.find(function (d) { return String(d.name).indexOf(nm) === 0; });
  pendingName = '';
  if (!hit) return;
  filter = 'all';
  status = isAdoptedDog(hit) ? 'adopted' : 'all';
  pendingFocus = String(hit.id);
  renderChips();
  applyFilter();
}

function renderStamp() {
  let right = '불러오는 중…';
  if (loaded) {
    const photoN = ordered.filter(function (d) { return feed.hasPhoto(d.id); }).length;
    if (status === 'adopted') right = '입양 간 아이 ' + ordered.length + '마리 · 사진 있는 아이 ' + photoN + '마리 먼저';
    else if (filter === 'all') right = (ROOM_FILTER_LABELS.all || '방 전체') + ' ' + ordered.length + '마리 · 사진 있는 아이 ' + photoN + '마리 먼저';
    else right = (ROOM_FILTER_LABELS[filter] || filter) + ' ' + ordered.length + '마리 · 사진 있는 아이 먼저';
  }
  link.setSubline({ left: todayLabel(), right: right });
}

export function debug() {
  return { filter: filter, status: status, total: allDogs.length, ordered: ordered.length, rendered: rendered, ids: ordered.slice(0, 10).map(function (d) { return d.id; }), loaded: loaded, error: error };
}
