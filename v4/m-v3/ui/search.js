/* 내사바 v4 · m-v3 · 앱 전체 통합 검색 UI (v4.14 · 27번)
   - 입구 2곳: 상단 헤더 돋보기 버튼(전체 화면 검색 시트) + '아이들' 탭 상단 슬림 검색창(결과를 그 자리에 표시)
   - 검색은 이미 불러온 메모리 데이터만 쓴다 — 추가 서버 호출 0회
       · 아이 명부: store.peekDogsIndex() (164마리)
       · 게시글 머리말: store.peekPostsMeta() (가벼운 목록 — 아직 없으면 store 의 기존 목록 조회를 한 번)
       · 아이 댓글: feed.allComments() (feed.load 로 이미 받아 둔 댓글)
   - 결과는 아이들 · 게시글 · 댓글 섹션. 누르면 바로 그 아이 상세 · 게시글 상세로 이동 */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import * as link from './link.js';
import * as mapSheet from './mapSheet.js';
import { esc, roomLabel, relTime, tagClass, tagShort } from '../data/format.js';
import { searchAll } from '../data/search.js';

const SEARCH_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="M15.8 15.8 21 21"/></svg>';
const BACK_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>';

let el = null;
let inputEl = null;
let resultsEl = null;
let clearEl = null;
let inited = false;
let fetchedFor = '';     /* 이번 검색 세션에서 이미 채워 본 데이터 표시 */
let lastResult = { dogs: 0, posts: 0, comments: 0, q: '' };

export function searchIconSvg() { return SEARCH_ICON; }

function currentData() {
  return {
    dogs: store.peekDogsIndex() || [],
    posts: store.peekPostsMeta() || [],
    comments: feed.allComments(),
  };
}

function ensureData() {
  const jobs = [];
  if (!store.peekDogsIndex()) jobs.push(store.loadDogsIndex().catch(function () {}));
  if (!store.peekPostsMeta()) jobs.push(store.loadPostsMeta().catch(function () {}));
  if (!feed.isLoaded()) jobs.push(feed.load().catch(function () {}));
  if (!jobs.length) return Promise.resolve();
  return Promise.all(jobs);
}

/* 결과 HTML (검색 시트 · 아이들 탭 슬림 검색 공용) */
export function resultsHtml(query) {
  const q = String(query || '').trim();
  if (!q) {
    lastResult = { dogs: 0, posts: 0, comments: 0, q: '' };
    return '<div class="v3-search-help">' +
      '<p class="v3-search-help-t">찾는 아이 이름 · 글 제목 · 댓글을 적어 주세요.</p>' +
      '<p class="v3-search-help-s">초성으로도 찾아요. <b>ㅅㅁ</b> → 세모 · <b>ㄴㄴ</b> → 누리</p>' +
      '<p class="v3-search-help-s">띄어쓰기는 무시하고, 여러 단어는 모두 들어간 것만 보여요. <b>초코 상처</b></p>' +
    '</div>';
  }
  const res = searchAll(q, currentData());
  lastResult = { dogs: res.dogs.length, posts: res.posts.length, comments: res.comments.length, q: q };
  let html = '';
  if (res.dogs.length) {
    html += '<section class="v3-sres-sec"><h2 class="v3-sres-title">아이들 <span>' + res.dogs.length + '</span></h2><ul class="v3-sres-list">' +
      res.dogs.map(function (d) {
        const ph = feed.coverPhoto(d.id);
        return '<li><button type="button" class="v3-sres-row" data-search-dog="' + esc(d.id) + '">' +
          '<span class="v3-sres-th">' + (ph
            ? '<img src="' + esc(ph) + '" alt="" loading="lazy" decoding="async">'
            : '<span class="v3-sres-ini">' + esc(String(d.name || '?').slice(0, 1)) + '</span>') + '</span>' +
          '<span class="v3-sres-main"><b>' + esc(d.name || '') + '</b><span>' + esc(roomLabel(d.room_id)) + '</span></span>' +
          '<span class="v3-sres-go" aria-hidden="true">›</span></button></li>';
      }).join('') + '</ul></section>';
  }
  if (res.posts.length) {
    html += '<section class="v3-sres-sec"><h2 class="v3-sres-title">게시글 <span>' + res.posts.length + '</span></h2><ul class="v3-sres-list">' +
      res.posts.map(function (p) {
        const tag = String(p.tag || '소식');
        return '<li><button type="button" class="v3-sres-row" data-search-post="' + esc(p.id) + '">' +
          '<span class="v3-tagpill v3-tag-' + tagClass(tag) + '">' + esc(tagShort(tag)) + '</span>' +
          '<span class="v3-sres-main"><b>' + esc(p.title || '') + '</b><span>' + esc(p.author || '내사바') + ' · ' + esc(relTime(p.created_at)) + '</span></span>' +
          '<span class="v3-sres-go" aria-hidden="true">›</span></button></li>';
      }).join('') + '</ul></section>';
  }
  if (res.comments.length) {
    html += '<section class="v3-sres-sec"><h2 class="v3-sres-title">댓글 <span>' + res.comments.length + '</span></h2><ul class="v3-sres-list">' +
      res.comments.map(function (x) {
        const c = x.c;
        const dn = x.dog ? String(x.dog.name || '') : String(c.dog_id || '');
        return '<li><button type="button" class="v3-sres-row" data-search-dog="' + esc(c.dog_id || '') + '" data-search-cmt="1">' +
          '<span class="v3-sres-main"><b>' + esc(dn) + '</b><span>' + esc(c.author_name || '익명') + ' · ' + esc(String(c.content || '').slice(0, 80)) + '</span></span>' +
          '<span class="v3-sres-go" aria-hidden="true">›</span></button></li>';
      }).join('') + '</ul></section>';
  }
  if (!html) html = '<p class="v3-search-none">‘' + esc(q) + '’에 맞는 아이·글·댓글이 없어요.</p>';
  return html;
}

/* 결과 클릭 위임 — 누르면 onPick(정리) 뒤 바로 그 아이/게시글로 이동 */
export function bindResultClicks(root, opts) {
  if (!root || root.__sresBound) return;
  root.__sresBound = true;
  root.addEventListener('click', function (e) {
    const db = e.target.closest ? e.target.closest('[data-search-dog]') : null;
    if (db) {
      const id = db.getAttribute('data-search-dog');
      if (opts && opts.onPick) { try { opts.onPick(); } catch (er) { /* 무시 */ } }
      /* v4.20: 검색으로 찾은 아이 — 다음에 배치도를 열어도 그 아이의 방(칸)이 초록색으로 선택·강조된다 */
      if (id) { try { mapSheet.noteDog(id); } catch (er2) { /* 무시 */ } }
      if (id) link.openDog(id);
      return;
    }
    const pb = e.target.closest ? e.target.closest('[data-search-post]') : null;
    if (pb) {
      const id = pb.getAttribute('data-search-post');
      if (opts && opts.onPick) { try { opts.onPick(); } catch (er) { /* 무시 */ } }
      if (id) link.openPost(id);
    }
  });
}

/* ---------- 전체 화면 검색 시트 (헤더 돋보기) ---------- */
export function initSearch() {
  if (inited) return;
  inited = true;
  el = document.createElement('section');
  el.className = 'v4-overlay v3-search-overlay';
  el.id = 'v4-search-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '앱 통합 검색');
  el.innerHTML = [
    '<div class="v3-search-sheet" role="document">',
    '  <div class="v3-search-top">',
    '    <button type="button" class="v3-search-back" data-search-close aria-label="검색 닫기">' + BACK_ICON + '</button>',
    '    <div class="v3-searchbar is-sheet">',
    '      <span class="v3-searchbar-ico" aria-hidden="true">' + SEARCH_ICON + '</span>',
    '      <input type="search" id="v4-search-input" class="v3-search-input" placeholder="아이 이름·글 제목·댓글 (초성 ㅅㅁ)" enterkeyhint="search" autocomplete="off" aria-label="검색어">',
    '      <button type="button" class="v3-search-clear" id="v4-search-clear" hidden aria-label="검색어 지우기">×</button>',
    '    </div>',
    '  </div>',
    '  <div class="v3-search-body" id="v4-search-results"></div>',
    '</div>',
  ].join('\n');
  inputEl = el.querySelector('#v4-search-input');
  clearEl = el.querySelector('#v4-search-clear');
  resultsEl = el.querySelector('#v4-search-results');

  overlayManager.registerOverlay({
    id: 'search',
    el: el,
    dismissible: true,
    ttlMs: 10 * 60 * 1000,
    onOpen: function () {
      render();
      try { inputEl.focus({ preventScroll: true }); } catch (e0) { /* 무시 */ }
      ensureData().then(function () { if (isOpen()) render(); });
    },
    onClose: function () { /* 입력은 다음에 열 때도 비워 둔다 */ try { inputEl.value = ''; } catch (e1) {} setClear(false); },
  });

  el.addEventListener('click', function (e) {
    if (e.target === el) { overlayManager.closeOverlay('search', 'backdrop'); return; }
    if (e.target.closest('[data-search-close]')) { overlayManager.closeOverlay('search', 'close_button'); return; }
    if (e.target.closest('#v4-search-clear')) { inputEl.value = ''; setClear(false); render(); try { inputEl.focus(); } catch (er) {} return; }
  });
  inputEl.addEventListener('input', function () { setClear(!!inputEl.value); render(); });
  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); try { inputEl.blur(); } catch (er) {} }
  });
  bindResultClicks(resultsEl, { onPick: function () { overlayManager.closeOverlay('search', 'picked'); } });

  window.addEventListener('v4:data', function () {
    if (isOpen() && inputEl && inputEl.value.trim()) render();
  });
  window.addEventListener('v4:feed', function () {
    if (isOpen() && inputEl && inputEl.value.trim()) render();
  });
}

function setClear(show) { if (clearEl) clearEl.hidden = !show; }
function render() {
  if (!resultsEl || !inputEl) return;
  resultsEl.innerHTML = resultsHtml(inputEl.value);
}

export function isOpen() { return !!(el && overlayManager.getStack().indexOf('search') >= 0); }

export function open() {
  initSearch();
  overlayManager.openOverlay('search');
  /* 오버레이 루트가 display 로 바뀐 뒤에 포커스 — 열자마자 키보드로 검색어를 칠 수 있게 */
  setTimeout(function () { try { inputEl.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }, 0);
}

export function close() { overlayManager.closeOverlay('search', 'closed'); }

export function debug() {
  return { open: isOpen(), query: inputEl ? inputEl.value : '', last: lastResult, loaded: { dogs: (store.peekDogsIndex() || []).length, posts: (store.peekPostsMeta() || []).length, comments: feed.allComments().length } };
}
