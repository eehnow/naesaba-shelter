/* 내사바 v4 · m-v3 · 아이들 탭 — 1줄 풀폭 인스타 피드
   - 탭을 열자마자 1단 풀폭 피드: 큰 사진 · 방 배지 · 이름 · [♡ 좋아요] [댓글] [사진 올리기 +]
   - v4.14(27번): 맨 위 슬림 검색창 — 아이 이름·초성(ㅅㅁ → 세모)·게시글·댓글을 메모리에서 바로 찾는다
   - v4.14(26번): '상태별' 둘째 줄 삭제 → '방 배치별' 1줄 9개
       방 전체 · 견사(좌) · 견사(우) · 쪼꼬미방 · 꼬물이방 · 고양이방 · 운동장 · 사무실 · 입양
       (병원·학원(away-*) 아이는 '방 전체'에 그대로, '별이 된 아이' 는 DB에만 보존)
   - 전체: '오늘의 아이' 가로 카드 캐러셀(하루 6마리, 날짜 씨앗으로 결정) — 누르면 아래 그 아이 카드로 이동
   - 방·입양 선택: 그 아이들의 동그란 스토리 스트립 — 누르면 아래 그 아이 카드로 이동
     (v4.14 · 21번: 탭하면 급스크롤 대신 0.18~0.22초 투명도(opacity) 페이드로 부드럽게 전환)
   - v4.15(30번): 방별 목록·스토리 줄 정렬 = 세션 단위 랜덤 셔플(새로 열 때만 섞임 · 쓰는 동안·뒤로가기·새로고침 유지 · 사진 없는 아이 포함)
     상단 검색창 옆에 슬림 '배치도' 바로가기 버튼(../world3d-v4/?open=map2d)
   - v4.15(37번): '방 배치별' 라벨 오른쪽 끝 연한 빨간 링크 '사진 없는 아이들만 보기 (N)' — 탭하면 무사진 아이만 모아 보여 준다(추가 서버 호출 0회)
   - 피드는 IntersectionObserver 로 6장씩 이어 그린다(이미지 lazy). */
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import { esc, roomLabel, roomGroupKey, kstDateKey, ROOM_FILTER_ORDER, ROOM_FILTER_LABELS, dogMatchesStatus, isAdoptedDog, todayLabel } from '../data/format.js';
import * as link from './link.js';
import * as feedCard from './feedCard.js';
import * as searchUi from './search.js';

const CHUNK = 6;

let root = null;
let el = null;
let allDogs = [];
let byId = new Map();
let filter = 'all';   /* 'all' | 'left' | … | 'office' | 'adopted' (입양 간 아이) */
let ordered = [];
let rendered = 0;
let io = null;
let seq = 0;
let activatedOnce = false;
let loaded = false;
let error = '';
let pendingFocus = '';
let jumpTimer = null;
let fadeTimer = null;
let searchQuery = '';

const SEARCH_ICON = searchUi.searchIconSvg();
const MAP_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5 9 4.5l6 2 5-2v13l-5 2-6-2-5 2v-13Z"/><path d="M9 4.5v13M15 6.5v13"/></svg>';

function panelHtml() {
  return [
    '<div class="v3-dogs-top">',
    '  <div class="v3-searchbar">',
    '    <span class="v3-searchbar-ico" aria-hidden="true">' + SEARCH_ICON + '</span>',
    '    <input type="search" id="v3-dogs-search-input" class="v3-search-input" placeholder="아이 이름 찾기 (초성 ㅅㅁ)" enterkeyhint="search" autocomplete="off" aria-label="아이·글·댓글 찾기">',
    '    <button type="button" class="v3-search-clear" id="v3-dogs-search-clear" hidden aria-label="검색어 지우기">×</button>',
    '  </div>',
    '  <a class="v3-dogs-map" id="v3-dogs-map" href="../world3d-v4/?open=map2d" data-map-room="" aria-label="배치도 보기">' + MAP_ICON + '<span>배치도</span></a>',
    '</div>',
    '<section class="v3-search-results" id="v3-dogs-search-results" hidden aria-label="검색 결과"></section>',
    '<div class="v3-roombar" id="v3-roombar">',
    '  <div class="v3-roombar-row" id="v3-room-row">',
    '    <div class="v3-roombar-head">',
    '      <span class="v3-roombar-label">방 배치별</span>',
    '      <button type="button" class="v3-nophoto-link" id="v3-nophoto-link" aria-pressed="false">사진 없는 아이들만 보기 (0)</button>',
    '    </div>',
    '    <div class="v3-chips" id="v3-room-chips" role="tablist" aria-label="방 배치별 고르기"></div>',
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
    roombar: root.querySelector('#v3-roombar'),
    chips: root.querySelector('#v3-room-chips'),
    roomRow: root.querySelector('#v3-room-row'),
    nophoto: root.querySelector('#v3-nophoto-link'),
    mapLink: root.querySelector('#v3-dogs-map'),
    strip: root.querySelector('#v3-strip'),
    feed: root.querySelector('#v3-dogfeed'),
    empty: root.querySelector('#v3-dogs-empty'),
    errBox: root.querySelector('#v3-dogs-error'),
    more: root.querySelector('#v3-dogs-more'),
    sentinel: root.querySelector('#v3-dogs-sentinel'),
    searchInput: root.querySelector('#v3-dogs-search-input'),
    searchClear: root.querySelector('#v3-dogs-search-clear'),
    searchResults: root.querySelector('#v3-dogs-search-results'),
  };

  el.chips.addEventListener('click', function (e) {
    const b = e.target.closest('[data-room]');
    if (!b) return;
    setFilter(b.getAttribute('data-room'));
  });
  /* v4.15(37번): '사진 없는 아이들만 보기 (N)' — 누르면 무사진 아이만, 한 번 더 누르면 방 전체로 */
  if (el.nophoto) el.nophoto.addEventListener('click', function () {
    setFilter(filter === 'nophoto' ? 'all' : 'nophoto');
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

  /* v4.14(27번): 아이들 탭 슬림 검색 — 결과를 그 자리에 보여 준다 */
  bindSearch();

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
    } else if (what && (what.indexOf('photo:') === 0 || what.indexOf('photo-del:') === 0)) {
      /* v4.15(30번): 순서는 세션 동안 고정 — 사진이 생기거나 지워지면 카드만 다시 그린다.
         무사진 보기에서도 보고 있던 아이는 목록에서 빼지 않는다(개수 글씨만 바꾼다). */
      const added = what.indexOf('photo:') === 0;
      const id = what.slice(what.indexOf(':') + 1);
      const listed = ordered.some(function (d) { return String(d.id) === id; });
      if (filter !== 'nophoto') { feedCard.refreshCard(el.feed, id); renderChips(); renderStrip(); }
      else if (listed && isShowing()) {
        if (added) keptNoPhoto.add(id);
        feedCard.refreshCard(el.feed, id); renderChips(); renderStamp();
      } else rebuild();
    } else if (what === 'db-photos') {
      /* v4.16(56번): DB 최신 사진 캐시 도착 — 카드·스토리·무사진 개수를 바로 맞춘다 */
      if (filter === 'nophoto') rebuild();
      else { refreshAllCards(); renderChips(); renderStrip(); }
    }
    if (searchQuery) renderSearch();
  });
  window.addEventListener('v4:data', function (e) {
    /* 아직 아이들 탭을 연 적 없으면 홈 방문만으로는 미리 그리지 않는다(홈 첫 화면 페이로드 절약) */
    if (!activatedOnce) return;
    if (e && e.detail && e.detail.what === 'dogs') { allDogs = store.peekDogsIndex() || allDogs; rebuild(); }
    if (searchQuery && (e && e.detail && (e.detail.what === 'dogs' || e.detail.what === 'posts'))) renderSearch();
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

/* ---------- 아이들 탭 슬림 검색 ---------- */
function bindSearch() {
  const inp = el.searchInput;
  if (!inp) return;
  inp.addEventListener('input', function () { onSearchInput(); });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); try { inp.blur(); } catch (er) { /* 무시 */ } }
  });
  el.searchClear.addEventListener('click', function () {
    inp.value = ''; onSearchInput(); try { inp.focus(); } catch (er) { /* 무시 */ }
  });
  searchUi.bindResultClicks(el.searchResults, { onPick: function () { clearSearch(); } });
}

function onSearchInput() {
  searchQuery = String(el.searchInput.value || '').trim();
  el.searchClear.hidden = !el.searchInput.value;
  applySearchMode();
}

function clearSearch() {
  if (el.searchInput) el.searchInput.value = '';
  searchQuery = '';
  if (el.searchClear) el.searchClear.hidden = true;
  applySearchMode();
}

function applySearchMode() {
  const on = !!searchQuery;
  if (!el) return;
  if (el.searchResults) el.searchResults.hidden = !on;
  if (el.roombar) el.roombar.hidden = on;
  el.feed.hidden = on;
  if (el.sentinel) el.sentinel.hidden = on;
  if (on) {
    el.strip.hidden = true;
    el.empty.hidden = true;
    el.more.hidden = true;
    renderSearch();
  } else {
    applyFilter();   /* 피드·스토리·빈 안내·더보기 상태를 검색 전 그대로 */
  }
}

function renderSearch() {
  if (!el.searchResults) return;
  if (!searchQuery) { el.searchResults.innerHTML = ''; return; }
  el.searchResults.innerHTML = searchUi.resultsHtml(searchQuery);
}

export function activate() {
  if (!activatedOnce) {
    activatedOnce = true;
    if (store.peekDogsIndex()) { allDogs = store.peekDogsIndex(); loaded = true; rebuild(); }
    else loadAll();
    feed.load().then(function () { renderStrip(); refreshAllCards(); if (searchQuery) renderSearch(); });
    feed.loadDbPhotos(false).catch(function () {});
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
    feed.load(!!force).then(function () { renderStrip(); refreshAllCards(); if (searchQuery) renderSearch(); });
    feed.loadDbPhotos(false).catch(function () {});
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
  if (filter !== 'all' && filter !== 'nophoto' && ROOM_FILTER_ORDER.indexOf(filter) < 0) filter = 'all';
  renderChips();
  applyFilter();
  if (searchQuery) renderSearch();
}

/* 전체 = 보호 중(입양·별이 된 아이 제외, 병원·학원은 포함) · 입양 = room_id === 'adopted' */
function activeDogs() {
  return allDogs.filter(function (d) { return dogMatchesStatus(d, 'all'); });
}
function adoptedDogs() {
  return allDogs.filter(function (d) { return isAdoptedDog(d); });
}
/* v4.15(37번): 사진 없는 보호 중 아이 — 실시간 계산(추가 서버 호출 0회) */
function noPhotoDogs() {
  return activeDogs().filter(function (d) { return !feed.hasPhoto(d.id); });
}
/* 사진 없는 목록을 보다가 사진을 올린 아이 — 다른 칸을 고르기 전까지는 그 자리에 남긴다 */
const keptNoPhoto = new Set();
function noPhotoListDogs() {
  return activeDogs().filter(function (d) { return !feed.hasPhoto(d.id) || keptNoPhoto.has(String(d.id)); });
}
/* 아이들 탭이 화면에 보이는 중인지 */
function isShowing() {
  const box = el && el.feed && el.feed.parentElement;
  return !!box && !(box.closest && box.closest('[hidden]'));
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
  /* v4.14(26번): 1줄 9개 — 방 전체 → 견사(좌) → 견사(우) → 쪼꼬미방 → 꼬물이방 → 고양이방 → 운동장 → 사무실 → 입양 */
  const counts = roomCounts();
  const keys = ['all'].concat(ROOM_FILTER_ORDER);
  const protectedN = activeDogs().length;
  el.chips.innerHTML = keys.map(function (k) {
    const on = k === filter;
    const label = ROOM_FILTER_LABELS[k] || k;
    const n = k === 'all' ? protectedN : (k === 'adopted' ? adoptedDogs().length : (counts[k] || 0));
    return '<button type="button" class="v3-chip' + (on ? ' is-on' : '') + (k === 'adopted' ? ' v3-chip-adopted' : '') + '" data-room="' + esc(k) + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '">' +
      esc(label) + '<span class="v3-chip-n">' + n + '</span></button>';
  }).join('');
  renderNoPhotoLink();
}

/* v4.15(37번): '사진 없는 아이들만 보기 (N)' — 개수는 보호 중 무사진 아이 수를 실시간 계산 */
function renderNoPhotoLink() {
  if (!el || !el.nophoto) return;
  const n = noPhotoDogs().length;
  el.nophoto.textContent = '사진 없는 아이들만 보기 (' + n + ')';
  const on = filter === 'nophoto';
  el.nophoto.classList.toggle('is-on', on);
  el.nophoto.setAttribute('aria-pressed', on ? 'true' : 'false');
}

function setFilter(k) {
  if (filter === k) return;
  filter = k;
  keptNoPhoto.clear();
  renderChips();
  applyFilter();
  try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
}

/* v4.15(30번): 방별 목록 정렬 = 세션 단위 랜덤 셔플 (사진 없는 아이 포함 · 새로 열 때만 섞이고 쓰는 동안 고정) */
function filteredDogs() {
  if (filter === 'adopted') return feed.sessionShuffle(adoptedDogs(), 'adopted');
  if (filter === 'nophoto') return feed.sessionShuffle(noPhotoListDogs(), 'nophoto');
  const base = activeDogs();
  const rows = filter === 'all' ? base : base.filter(function (d) { return roomGroupKey(d.room_id) === filter; });
  return feed.sessionShuffle(rows, filter);
}

function applyFilter() {
  ordered = filteredDogs();
  rendered = 0;
  el.feed.innerHTML = '';
  el.feed.classList.toggle('is-single', true);
  if (!ordered.length) {
    el.empty.hidden = false;
    el.empty.textContent = filter === 'adopted' ? '아직 입양 간 아이가 없어요.' : filter === 'nophoto' ? '사진 없는 아이가 없어요. 모두 사진이 있어요!' : filter === 'all' ? '아직 등록된 아이가 없어요.' : '이 방에는 아직 아이가 없어요.';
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

/* ---------- 스토리 스트립 ----------
   전체: '오늘의 아이' 카드 캐러셀 (하루 6마리, 결정적)
   방·입양 선택: 그 아이들의 동그란 스토리 아바타 스트립 (사진 먼저) */
function renderStrip() {
  if (!el) return;
  if (searchQuery) { el.strip.hidden = true; return; }
  if (filter === 'nophoto') { el.strip.innerHTML = ''; el.strip.hidden = true; return; }   /* v4.15(37번): 무사진 보기는 카드만 */
  const list = ordered.length ? ordered : filteredDogs();
  if (!list.length) { el.strip.innerHTML = ''; el.strip.hidden = true; return; }
  el.strip.hidden = false;
  if (filter === 'all') {
    const picks = feed.pickTodayDogs(activeDogs(), kstDateKey(), 6);
    if (!picks.length) { el.strip.innerHTML = ''; el.strip.hidden = true; return; }
    el.strip.className = 'v3-strip is-today';
    el.strip.setAttribute('aria-label', '오늘의 아이');
    el.strip.innerHTML =
      '<div class="v3-strip-head"><h2 class="v3-strip-title">오늘의 아이</h2><span class="v3-strip-date">' + esc(todayLabel()) + ' · 가로로 넘겨 보세요</span></div>' +
      '<div class="v3-today-rail" role="list">' + picks.map(function (d) {
        const ph = feed.coverPhoto(d.id);
        /* v4.18(85번): 방 배지는 별도 버튼(누르면 배치도 그 칸으로) — 카드(사진·이름)는 그대로 그 아이로 이동 */
        return '<div class="v3-today-card" role="listitem">' +
          '<button type="button" class="v3-today-go" data-jump-dog="' + esc(d.id) + '" aria-label="' + esc(d.name) + ' 카드로 이동">' +
            '<span class="v3-today-photo"><img src="' + esc(ph) + '" alt="" loading="lazy" decoding="async"></span>' +
            '<span class="v3-today-name">' + esc(d.name) + '</span>' +
          '</button>' +
          feedCard.roomBadge(d) +
        '</div>';
      }).join('') + '</div>';
    return;
  }
  const label = filter === 'adopted' ? '입양 간 아이' : (ROOM_FILTER_LABELS[filter] || filter);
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

/* ---------- 그 아이 카드로 이동 (필요하면 그 앞까지 먼저 그린다) ----------
   v4.14(21번): 스토리 줄을 누르면 예전처럼 급하게 스크롤하지 않고,
   0.18초 투명도 페이드 아웃 → 그 자리로 바로 이동 → 0.2초 페이드 인 (blur 없음 · opacity 만) */
export function jumpToDog(dogId) {
  const id = String(dogId || '');
  if (!id) return false;
  const idx = ordered.findIndex(function (d) { return String(d.id) === id; });
  if (idx < 0) {
    /* 다른 방 아이면 방 전체로 돌아가 찾는다(입양 간 아이는 필터를 바꾸지 않는다) */
    if (filter !== 'adopted' && filter !== 'all' && byId.has(id)) { filter = 'all'; renderChips(); applyFilter(); return jumpToDog(id); }
    return false;
  }
  if (idx >= rendered) {
    while (rendered <= idx) renderMore();
  }
  const card = root.querySelector('[data-card-id="' + id + '"]');
  if (!card) return false;
  const top = card.getBoundingClientRect().top + window.scrollY - (document.querySelector('.v3-header') ? document.querySelector('.v3-header').offsetHeight : 0) - 10;
  fadeJumpTo(Math.max(0, top), card);
  return true;
}

function markJump(card) {
  if (!card) return;
  card.classList.remove('is-jump');
  void card.offsetWidth;
  card.classList.add('is-jump');
  clearTimeout(jumpTimer);
  jumpTimer = setTimeout(function () { card.classList.remove('is-jump'); }, 2200);
}

function fadeJumpTo(top, card) {
  clearTimeout(fadeTimer);
  let reduce = false;
  try { reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { /* 무시 */ }
  if (!el || !el.feed || reduce) {
    try { window.scrollTo(0, top); } catch (e2) { /* 무시 */ }
    markJump(card);
    return;
  }
  el.feed.classList.add('is-fade');            /* 0.18초 opacity 페이드 아웃 */
  fadeTimer = setTimeout(function () {
    try { window.scrollTo(0, top); } catch (e3) { /* 무시 */ }
    markJump(card);
    el.feed.classList.remove('is-fade');       /* 0.2초 opacity 페이드 인 */
  }, 180);
}

/* 산책 화면 토스트(‘마송 · 피드 보기 ›’)나 주소 ?dog=d009 로 들어올 때 */
export function focusDog(dogId) {
  pendingFocus = String(dogId || '');
  if (loaded && allDogs.length) {
    const id = pendingFocus; pendingFocus = '';
    const dog = byId.get(id);
    if (dog) {
      /* 해당 방(또는 입양)을 먼저 고른 뒤 이동 — 병원·학원(방 없음) 아이는 방 전체에서 찾는다 */
      const g = roomGroupKey(dog.room_id);
      const nextFilter = isAdoptedDog(dog) ? 'adopted' : (ROOM_FILTER_ORDER.indexOf(g) >= 0 ? g : 'all');
      if (nextFilter !== filter) {
        filter = nextFilter;
        renderChips(); applyFilter();
      }
    }
    setTimeout(function () { jumpToDog(id); }, 80);
  }
}

/* 산책 화면 토스트의 '피드 보기' 는 이름으로 들어온다 (?tab=dogs&name=마송) — 데이터가 아직 없으면 기다렸다 적용 */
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
  filter = isAdoptedDog(hit) ? 'adopted' : 'all';
  pendingFocus = String(hit.id);
  renderChips();
  applyFilter();
}

function renderStamp() {
  let right = '불러오는 중…';
  if (loaded) {
    const photoN = ordered.filter(function (d) { return feed.hasPhoto(d.id); }).length;
    if (filter === 'adopted') right = '입양 간 아이 ' + ordered.length + '마리';
    else if (filter === 'all') right = (ROOM_FILTER_LABELS.all || '방 전체') + ' ' + ordered.length + '마리 · 사진 있는 아이 ' + photoN + '마리';
    else if (filter === 'nophoto') right = '사진 없는 아이 ' + noPhotoDogs().length + '마리 · 첫 사진을 올려 주세요';
    else right = (ROOM_FILTER_LABELS[filter] || filter) + ' ' + ordered.length + '마리';
  }
  link.setSubline({ left: todayLabel(), right: right });
}

export function debug() {
  return {
    filter: filter,
    status: filter === 'adopted' ? 'adopted' : 'all',
    total: allDogs.length,
    ordered: ordered.length,
    rendered: rendered,
    ids: ordered.slice(0, 10).map(function (d) { return d.id; }),
    loaded: loaded,
    error: error,
    searchQuery: searchQuery,
    searchOpen: !!searchQuery,
    nophotoCount: noPhotoDogs().length,
    nophotoLink: el && el.nophoto ? el.nophoto.textContent : '',
    nophotoActive: filter === 'nophoto',
    mapHref: el && el.mapLink ? el.mapLink.getAttribute('href') : '',
    seed: (function () { try { return sessionStorage.getItem('naesaba_v4_shuffle_seed') || ''; } catch (e) { return ''; } })(),
    chips: Array.prototype.map.call(el ? el.chips.querySelectorAll('[data-room]') : [], function (b) { return b.getAttribute('data-room') + ':' + b.textContent; }),
  };
}
