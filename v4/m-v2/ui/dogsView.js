/* 내사바 v4 · m-v2 · 아이들 탭 (164마리)
   - 좁은 컬럼만: id,name,room_id,absent,updated_at
   - 커서 페이지네이션 12마리씩 (id.asc + id=gt.<마지막 id> — 동점·중복·누락 없음)
   - 가벼운 검색(이름 ilike) · 상태 칩 · 방 선택 — 모두 서버 필터(and=(...))
   - IntersectionObserver 로 자동 이어 불러오기 + '더 보기' 버튼 대체 경로
   - 카드를 누르면 dogDetail 오버레이가 열린다(상세·사진·담당 아이·댓글). */
import * as store from '../data/store.js';
import { sbGet } from '../api.js';
import { esc, roomLabel, ROOM_GROUPS, DOG_STATUS_FILTERS } from '../data/format.js';
import { dogCardHtml } from './cards.js';
import * as link from './link.js';

const PAGE = 12;

let root = null;
let el = null;
let items = [];
let seen = null;
let cursor = null;
let hasMore = true;
let loading = false;
let loaded = false;
let error = '';
let seq = 0;
let filters = { q: '', status: 'all', room: '' };
let io = null;
let searchTimer = null;

function panelHtml() {
  const chips = DOG_STATUS_FILTERS.map(function (f, i) {
    return '<button type="button" class="v2-chip' + (i === 0 ? ' is-active' : '') + '" data-status="' + f.key + '" aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' + esc(f.label) + '</button>';
  }).join('');
  const opts = ROOM_GROUPS.map(function (g) {
    return '<option value="' + esc(g.key) + '">' + esc(g.label) + '</option>';
  }).join('');
  return [
    '<div class="v2-searchbar">',
    '  <label class="v2-sr-only" for="v2-dog-search">이름으로 찾기</label>',
    '  <input id="v2-dog-search" class="v2-search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="20" placeholder="이름으로 찾기 (예: 세모)">',
    '</div>',
    '<div class="v2-chips" id="v2-dog-status" role="group" aria-label="상태 고르기">' + chips + '</div>',
    '<div class="v2-filter-row">',
    '  <label class="v2-select-wrap"><span class="v2-select-label">방</span>',
    '    <select id="v2-dog-room" class="v2-select" aria-label="방 고르기">' + opts + '</select>',
    '  </label>',
    '  <span class="v2-summary" id="v2-dogs-summary" role="status"></span>',
    '</div>',
    '<div class="v2-dogs-grid" id="v2-dogs-grid"></div>',
    '<p class="v2-empty" id="v2-dogs-empty" hidden></p>',
    '<button type="button" class="v2-more-btn" id="v2-dogs-more" hidden>더 보기</button>',
    '<div id="v2-dogs-sentinel" class="v2-sentinel" aria-hidden="true"></div>',
  ].join('\n');
}

export function init(panelEl) {
  root = panelEl;
  root.innerHTML = panelHtml();
  el = {
    search: root.querySelector('#v2-dog-search'),
    status: root.querySelector('#v2-dog-status'),
    room: root.querySelector('#v2-dog-room'),
    summary: root.querySelector('#v2-dogs-summary'),
    grid: root.querySelector('#v2-dogs-grid'),
    empty: root.querySelector('#v2-dogs-empty'),
    more: root.querySelector('#v2-dogs-more'),
    sentinel: root.querySelector('#v2-dogs-sentinel'),
  };

  el.search.addEventListener('input', function () {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      const q = el.search.value.trim();
      if (q === filters.q) return;
      filters.q = q;
      loadPage(true);
    }, 350);
  });
  el.search.addEventListener('search', function () {
    /* 검색 지우기(X) 누름 */
    if (!el.search.value && filters.q) { filters.q = ''; loadPage(true); }
  });
  el.status.addEventListener('click', function (e) {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    setStatus(b.dataset.status);
  });
  el.room.addEventListener('change', function () {
    filters.room = el.room.value || '';
    loadPage(true);
  });
  el.grid.addEventListener('click', function (e) {
    const retry = e.target.closest('[data-retry]');
    if (retry) { loadPage(true); return; }
    const card = e.target.closest('[data-dog-id]');
    if (card) link.openDog(card.dataset.dogId);
  });
  el.more.addEventListener('click', function () { loadPage(false); });

  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && hasMore && !loading && loaded && !error) loadPage(false);
      });
    }, { rootMargin: '480px 0px' });
    io.observe(el.sentinel);
  }
}

function setStatus(key) {
  if (filters.status === key) return;
  filters.status = key;
  Array.prototype.forEach.call(el.status.querySelectorAll('[data-status]'), function (b) {
    const on = b.dataset.status === key;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  loadPage(true);
}

let activatedOnce = false;
export function activate() {
  if (!activatedOnce) { activatedOnce = true; loadPage(true); return; }
  renderSummary();
}

export function refresh() { return loadPage(true); }

function filtersActive() { return !!(filters.q || filters.status !== 'all' || filters.room); }

function filterConds() {
  const out = [];
  const q = String(filters.q || '').trim().replace(/[,()*"\\:]/g, ' ').trim();
  if (q) out.push('name.ilike.*' + encodeURIComponent(q) + '*');
  if (filters.status === 'here') {
    out.push('absent.eq.false');
    out.push('room_id.not.in.(' + encodeURIComponent('"adopted","star","away-hospital","away-academy","away-ceo-home","away-vice-home"') + ')');
  } else if (filters.status === 'absent') {
    out.push('absent.eq.true');
  } else if (filters.status === 'gone') {
    out.push('room_id.in.(' + encodeURIComponent('"adopted","star"') + ')');
  }
  if (filters.room) {
    const g = ROOM_GROUPS.filter(function (x) { return x.key === filters.room; })[0];
    if (g && g.ids) out.push('room_id.in.(' + encodeURIComponent(g.ids.map(function (id) { return '"' + id + '"'; }).join(',')) + ')');
  }
  return out;
}

export function buildUrl(cursorId) {
  let url = 'dogs?select=id,name,room_id,absent,updated_at&order=id.asc&limit=' + (PAGE + 1);
  const c = filterConds();
  /* 조건 1개: 최상위 파라미터 형식 'field=op.value' / 2개 이상: and=(field.op.value, ...) 점 형식 */
  if (c.length === 1) url += '&' + c[0].replace('.', '=');
  else if (c.length > 1) url += '&and=(' + c.join(',') + ')';
  if (cursorId) url += '&id=gt.' + encodeURIComponent(cursorId);
  return url;
}

async function loadPage(reset) {
  if (!reset && (loading || !hasMore)) return;
  const mySeq = ++seq;
  loading = true;
  error = '';
  if (reset) { items = []; seen = new Set(); cursor = null; hasMore = true; loaded = false; }
  setBusy(true);
  renderSummary();
  try {
    const rows = await sbGet(buildUrl(reset ? null : cursor), { timeoutMs: 12000 });
    if (mySeq !== seq) return;
    const arr = Array.isArray(rows) ? rows : [];
    const more = arr.length > PAGE;
    const pageRows = arr.slice(0, PAGE);
    const fresh = [];
    pageRows.forEach(function (r) {
      if (r && r.id && !seen.has(r.id)) { seen.add(r.id); items.push(r); fresh.push(r); }
    });
    if (pageRows.length) cursor = pageRows[pageRows.length - 1].id;
    hasMore = more;
    loaded = true;
    appendCards(fresh, reset);
  } catch (e) {
    if (mySeq !== seq) return;
    if (!items.length) { error = '아이 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'; }
    renderList();
  } finally {
    if (mySeq === seq) { loading = false; setBusy(false); renderSummary(); renderMoreButton(); }
  }
}

function setBusy(b) {
  el.more.disabled = !!b;
  el.more.textContent = b ? '불러오는 중…' : '더 보기';
}

function appendCards(fresh, reset) {
  if (reset) el.grid.innerHTML = '';
  if (fresh.length) el.grid.insertAdjacentHTML('beforeend', fresh.map(function (d) { return dogCardHtml(d, { rail: false }); }).join(''));
  renderList();
}

function renderList() {
  if (error) {
    el.grid.innerHTML = '<div class="v2-error-box"><p>' + esc(error) + '</p><button type="button" class="v4-btn" data-retry>다시 시도</button></div>';
    el.empty.hidden = true;
  } else if (loaded && !items.length) {
    el.empty.hidden = false;
    el.empty.textContent = filtersActive() ? '조건에 맞는 아이가 없어요. 검색어나 필터를 바꿔 보세요.' : '아직 등록된 아이가 없어요.';
  } else {
    el.empty.hidden = true;
  }
  renderMoreButton();
  renderSummary();
}

function renderMoreButton() {
  el.more.hidden = !(hasMore && loaded && !error);
}

function renderSummary() {
  let txt = '';
  if (error && !items.length) txt = '불러오기 실패';
  else if (!loaded) txt = '불러오는 중…';
  else if (filtersActive()) txt = '찾은 아이 ' + items.length + (hasMore ? '+' : '') + '마리';
  else {
    const idx = store.peekDogsIndex();
    const total = idx && idx.length ? idx.length : null;
    txt = total ? ('전체 ' + total + '마리 중 ' + items.length + '마리') : ('전체 ' + items.length + (hasMore ? '+' : '') + '마리');
  }
  if (el.summary) el.summary.textContent = txt;
  link.setSubline({ left: '아이들', right: txt });
}

export function debug() {
  return {
    count: items.length,
    hasMore: hasMore,
    loading: loading,
    filters: Object.assign({}, filters),
    ids: items.map(function (d) { return d.id; }),
  };
}
