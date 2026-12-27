/* 내사바 v4 · m-v2 · 게시판 탭 (57개 글)
   - 태그 칩은 DB 에 실제로 있는 값(공지 · 멍냥 신문 · 카페 소식 · 인스타 · 유튜브 · 틱톡 · 자유글)으로 만든다.
   - 고정 공지 2~3개를 맨 위에 따로 보여 준다(공지 필터일 때는 목록과 겹치므로 숨김).
   - 목록은 커서 페이지네이션 10개씩 (created_at.desc, id.desc + or=(created_at.lt.X, and(created_at.eq.X, id.lt.Y))).
   - 목록 조회에는 body · image_url 을 절대 넣지 않는다 → 3.9MB 공지 원본은 이 목록에서 요청되지 않는다(상세에서만). */
import * as store from '../data/store.js';
import { sbGetPage } from '../api.js';
import { esc, stripTitlePrefix } from '../data/format.js';
import { postCardHtml } from './cards.js';
import * as link from './link.js';
import * as share from './share.js';

const PAGE = 10;
const KNOWN_TAGS = ['공지', '멍냥 신문', '카페 소식', '인스타', '유튜브', '틱톡', '자유글'];

let root = null;
let el = null;
let tag = 'all';
let tags = KNOWN_TAGS.slice();
let posts = [];
let seen = null;
let cursor = null;
let hasMore = true;
let loading = false;
let loaded = false;
let error = '';
let total = null;
let seq = 0;
let pinned = [];
let activatedOnce = false;

function panelHtml() {
  return [
    '<div class="v2-chips v2-chips-tags" id="v2-board-tags" role="group" aria-label="게시판 분류"></div>',
    '<section class="v2-pinned" id="v2-pinned" hidden aria-label="고정 공지">',
    '  <h2 class="v2-pinned-head">고정 공지</h2>',
    '  <div class="v2-pinned-list" id="v2-pinned-list"></div>',
    '</section>',
    '<div class="v2-post-list" id="v2-posts"></div>',
    '<p class="v2-empty" id="v2-posts-empty" hidden></p>',
    '<div class="v2-error-box" id="v2-posts-error" hidden><p></p><button type="button" class="v4-btn" data-retry>다시 시도</button></div>',
    '<button type="button" class="v2-more-btn" id="v2-posts-more" hidden>더 보기</button>',
  ].join('\n');
}

export function init(panelEl) {
  root = panelEl;
  root.innerHTML = panelHtml();
  el = {
    tags: root.querySelector('#v2-board-tags'),
    pinned: root.querySelector('#v2-pinned'),
    pinnedList: root.querySelector('#v2-pinned-list'),
    posts: root.querySelector('#v2-posts'),
    empty: root.querySelector('#v2-posts-empty'),
    errBox: root.querySelector('#v2-posts-error'),
    more: root.querySelector('#v2-posts-more'),
  };
  renderChips();
  el.tags.addEventListener('click', function (e) {
    const b = e.target.closest('[data-tag]');
    if (!b) return;
    setTag(b.dataset.tag);
  });
  el.pinnedList.addEventListener('click', function (e) {
    const b = e.target.closest('[data-post-id]');
    if (b) link.openPost(b.dataset.postId);
  });
  el.posts.addEventListener('click', function (e) {
    /* v4.19(88번): 게시글마다 황금 '공유' 버튼 — 글 열기보다 먼저 처리 */
    const sh = e.target.closest('[data-post-share]');
    if (sh) {
      e.preventDefault(); e.stopPropagation();
      const pid = sh.getAttribute('data-post-share') || '';
      const hit = posts.filter(function (p) { return String(p.id) === String(pid); })[0];
      share.sharePost({ id: pid, title: hit ? hit.title : '' });
      return;
    }
    const card = e.target.closest('[data-post-id]');
    if (card) link.openPost(card.dataset.postId);
  });
  el.errBox.addEventListener('click', function (e) {
    if (e.target.closest('[data-retry]')) loadPage(true);
  });
  el.more.addEventListener('click', function () { loadPage(false); });
  /* v4.12: 상세에서 게시글을 지우면 목록·고정 공지를 바로 다시 받아 온다 */
  window.addEventListener('v4:post-deleted', function () {
    if (!activatedOnce) return;
    store.loadNotices({ force: true }).then(function (arr) {
      pinned = (arr || []).slice(0, 3);
      renderPinned();
    }).catch(function () { /* 고정 공지는 없어도 됨 */ });
    loadPage(true);
  });
}

function renderChips() {
  const all = [{ value: 'all', label: '전체' }].concat(tags.map(function (t) { return { value: t, label: t }; }));
  el.tags.innerHTML = all.map(function (x) {
    const on = x.value === tag;
    return '<button type="button" class="v2-chip' + (on ? ' is-active' : '') + '" data-tag="' + esc(x.value) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(x.label) + '</button>';
  }).join('');
}

function setTag(t) {
  if (tag === t) return;
  tag = t;
  renderChips();
  loadPage(true);
}

export function activate() {
  if (!activatedOnce) { activatedOnce = true; loadAll(); return; }
  renderSubline();
}

export function refresh() { return loadPage(true); }

async function loadAll() {
  store.loadNotices().then(function (arr) {
    pinned = (arr || []).slice(0, 3);
    renderPinned();
  }).catch(function () { /* 고정 공지는 없어도 됨 */ });
  await loadPage(true);
}

function cursorCond(c) {
  return 'or=(' + 'created_at.lt.' + encodeURIComponent(c.created_at) +
    ',and(created_at.eq.' + encodeURIComponent(c.created_at) + ',id.lt.' + encodeURIComponent(c.id) + '))';
}

export function buildUrl(cursorObj) {
  let url = 'board_posts?select=id,title,author,tag,created_at&order=created_at.desc,id.desc&limit=' + (PAGE + 1);
  if (tag !== 'all') url += '&tag=eq.' + encodeURIComponent(tag);
  if (cursorObj && cursorObj.created_at && cursorObj.id) url += '&' + cursorCond(cursorObj);
  return url;
}

async function loadPage(reset) {
  if (!reset && (loading || !hasMore)) return;
  const mySeq = ++seq;
  loading = true;
  error = '';
  /* v4.12: 새 목록을 받기 전에는 기존 목록을 지우지 않는다 — 재탭·삭제 뒤 새로고침이 실패해도 보던 목록은 그대로 */
  const prev = reset ? { posts: posts, seen: seen, cursor: cursor, hasMore: hasMore, loaded: loaded, total: total } : null;
  setBusy(true);
  renderSubline();
  try {
    const res = await sbGetPage(buildUrl(reset ? null : cursor), { timeoutMs: 12000 });
    if (mySeq !== seq) return;
    if (reset) { posts = []; seen = new Set(); cursor = null; hasMore = true; loaded = false; total = null; }
    const arr = res.rows || [];
    const more = arr.length > PAGE;
    const pageRows = arr.slice(0, PAGE);
    const fresh = [];
    let tagsAdded = false;
    pageRows.forEach(function (p) {
      if (p && p.id && !seen.has(p.id)) { seen.add(p.id); posts.push(p); fresh.push(p); }
      if (p && p.tag && tags.indexOf(p.tag) < 0) { tags.push(p.tag); tagsAdded = true; }
    });
    if (tagsAdded) renderChips();
    if (pageRows.length) cursor = { created_at: pageRows[pageRows.length - 1].created_at, id: pageRows[pageRows.length - 1].id };
    hasMore = more;
    loaded = true;
    total = res.total;
    if (reset && tag === 'all' && posts.length) store.noteLatestPost(posts[0].created_at);
    if (reset) el.posts.innerHTML = '';
    if (fresh.length) el.posts.insertAdjacentHTML('beforeend', fresh.map(postCardHtml).join(''));
    renderPinned();
    renderList();
  } catch (e) {
    if (mySeq !== seq) return;
    if (reset && prev) { posts = prev.posts; seen = prev.seen; cursor = prev.cursor; hasMore = prev.hasMore; loaded = prev.loaded; total = prev.total; }
    if (!posts.length) { error = '게시글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'; }
    renderList();
  } finally {
    if (mySeq === seq) {
      loading = false;
      el.more.disabled = false;
      el.more.textContent = '더 보기';
      renderList();
    }
  }
}

function setBusy(b) {
  el.more.disabled = !!b;
  el.more.textContent = b ? '불러오는 중…' : '더 보기';
}

function renderPinned() {
  const show = tag === 'all' && pinned.length > 0;
  el.pinned.hidden = !show;
  if (!show) return;
  el.pinnedList.innerHTML = pinned.map(function (p) {
    return '<button type="button" class="v2-pinned-item" data-post-id="' + esc(p.id) + '">' +
      '<span class="v2-tag v2-tag-notice">공지</span>' +
      '<span class="v2-pinned-title">' + esc(stripTitlePrefix(p.title)) + '</span>' +
      '<span class="v2-pinned-go" aria-hidden="true">›</span>' +
    '</button>';
  }).join('');
}

function renderList() {
  el.errBox.hidden = !error;
  if (error) el.errBox.querySelector('p').textContent = error;
  el.empty.hidden = !(loaded && !posts.length && !error);
  if (loaded && !posts.length) el.empty.textContent = tag === 'all' ? '아직 게시글이 없어요.' : ('"' + tag + '" 글이 아직 없어요.');
  el.more.hidden = !(loaded && hasMore && !error);
  renderSubline();
}

function renderSubline() {
  let right = '불러오는 중…';
  if (error && !posts.length) right = '불러오기 실패';
  else if (loaded) {
    const label = tag === 'all' ? '전체' : tag;
    if (total !== null && total !== undefined) right = label + ' ' + total + '개' + (hasMore ? ' · 지금 ' + posts.length + '개' : '');
    else right = label + ' · 지금 ' + posts.length + '개';
  }
  link.setSubline({ left: '게시판', right: right });
}

export function debug() {
  return { tag: tag, count: posts.length, hasMore: hasMore, total: total, loading: loading, ids: posts.map(function (p) { return p.id; }) };
}
