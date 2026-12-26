/* 내사바 v4 · m-v2 · 게시글 상세 오버레이
   - 여기서만 body 와 image_url(원본)을 받는다: board_posts?select=...,body,image_url&id=eq.<id>&limit=1
   - 사진 처리:
       · data:image/... (보호소가 직접 넣은 원본 — 3.9MB 공지 포함) → 원본 그대로 표시(지연 로딩)
       · 인스타그램 media URL → 로컬 WebP 썸네일 + '인스타그램에서 보기' 링크(만료되는 원본 URL 에 의존하지 않음)
       · 그 밖의 원격 사진 → 원본 URL 로 표시, 실패하면 로컬 썸네일로 폴백
       · 틱톡·인스타 릴스 등 영상 링크 → 링크 카드
   - 댓글(board_comments)은 LOGGED_IN 일 때만 보낸다. GUEST 에게는 깔끔한 로그인 안내. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as store from '../data/store.js';
import { sbGet, sbInsert } from '../api.js';
import { esc, parseImageField, linkify, fmtFull, relTime, nicknameOf, tagClass } from '../data/format.js';
import { thumbForUrl, hasThumbForUrl, postThumb } from '../data/thumbMap.js';
import { BACK_SVG } from './cards.js';
import * as link from './link.js';

const detailCache = new Map();
let el = null;
let bodyEl = null;
let sheetEl = null;
let currentId = null;
let post = null;
let items = [];
let detailSeq = 0;
let comments = [];
let commentsState = 'idle';
let commentsError = '';
let commentsSeq = 0;
let posting = false;
let composeErr = '';

export function initPostDetail() {
  el = document.createElement('section');
  el.className = 'v4-overlay v2-detail-overlay';
  el.id = 'v2-post-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'v2-post-title');
  el.innerHTML =
    '<div class="v2-detail-sheet" role="document">' +
      '<header class="v2-detail-bar">' +
        '<button type="button" class="v2-icon-btn" data-close aria-label="닫기">' + BACK_SVG + '</button>' +
        '<span class="v2-detail-bar-title">게시글</span>' +
        '<span class="v2-icon-spacer" aria-hidden="true"></span>' +
      '</header>' +
      '<div class="v2-detail-body" id="v2-post-detail-body"></div>' +
    '</div>';
  sheetEl = el.querySelector('.v2-detail-sheet');
  bodyEl = el.querySelector('#v2-post-detail-body');

  overlayManager.registerOverlay({
    id: 'post',
    el: el,
    dismissible: true,
    ttlMs: 10 * 60 * 1000,
    onClose: function () { currentId = null; post = null; items = []; comments = []; commentsState = 'idle'; posting = false; composeErr = ''; },
  });

  el.addEventListener('click', function (e) {
    if (e.target === el) { overlayManager.closeOverlay('post', 'backdrop'); return; }
    if (e.target.closest('[data-close]')) { overlayManager.closeOverlay('post', 'close_button'); return; }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'login') { link.requestLogin({ type: 'post', id: currentId, notice: btn.dataset.notice || '' }); }
    else if (act === 'detail-retry') { post = null; renderLoading(); loadDetail(); }
    else if (act === 'comments-retry') { loadComments(); }
    else if (act === 'comment-submit') { submitComment(); }
  });
  el.addEventListener('submit', function (e) {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    if (f.dataset.form === 'post') submitComment();
  });
  el.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target && e.target.id === 'v2-post-comment-input') {
      e.preventDefault();
      submitComment();
    }
  });
  /* 사진이 깨지면(원격 차단·만료) 로컬 썸네일로 한 번 폴백, 그것도 없으면 안내 문구로 바꾼다. */
  el.addEventListener('error', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    const fb = img.getAttribute('data-fallback');
    if (fb && img.getAttribute('data-used-fallback') !== '1') {
      img.setAttribute('data-used-fallback', '1');
      img.src = fb;
      return;
    }
    const fig = img.closest('.v2-gallery-item');
    if (fig) {
      img.remove();
      if (!fig.querySelector('.v2-gallery-broken')) {
        const s = document.createElement('span');
        s.className = 'v2-gallery-broken';
        s.textContent = '사진을 불러오지 못했어요';
        fig.appendChild(s);
      }
    }
  }, true);
}

export function open(postId) {
  const id = String(postId || '');
  if (!id) return;
  currentId = id;
  composeErr = ''; posting = false;
  comments = []; commentsState = 'loading'; commentsError = '';
  const hit = detailCache.get(id);
  post = (hit && (Date.now() - hit.ts < 60000)) ? hit.post : null;
  items = post ? parseImageField(post.image_url) : [];
  if (post) renderAll(); else renderLoading();
  overlayManager.openOverlay('post');
  try { sheetEl.scrollTop = 0; } catch (e) { /* 무시 */ }
  loadComments();
  if (!post) loadDetail();
}

export function close() { overlayManager.closeOverlay('post', 'closed'); }
export function isOpen() { return overlayManager.getStack().indexOf('post') >= 0; }

export function onAuthChange(state, ctx) {
  if (!currentId || !post) return;
  if (overlayManager.getStack().indexOf('post') < 0) return;
  renderComments();
}

function renderLoading() {
  let title = '';
  const meta = store.peekPostsMeta();
  if (meta) {
    for (let i = 0; i < meta.length; i++) if (String(meta[i].id) === currentId) { title = meta[i].title; break; }
  }
  bodyEl.innerHTML = '<div class="v2-detail-loading"><div class="v4-spinner" aria-hidden="true"></div><p>' + (title ? esc(title) : '게시글') + '</p><p class="v2-detail-loading-sub">불러오는 중…</p></div>';
}

function renderAll() {
  if (!post) return;
  bodyEl.innerHTML = articleHtml(post) + commentsSectionHtml();
}

/* ---------- 본문 + 사진 ---------- */
function galleryHtml(list) {
  if (!list.length) return '';
  const parts = list.map(function (it, i) {
    const cap = it.caption ? '<figcaption class="v2-gallery-cap">' + esc(it.caption) + '</figcaption>' : '';
    if (it.type === 'image') {
      const local = hasThumbForUrl(it.url) ? thumbForUrl(it.url) : '';
      if (it.instagram) {
        if (local) {
          return '<figure class="v2-gallery-item v2-gallery-ig"><img src="' + esc(local) + '" alt="' + esc(it.caption || ('사진 ' + (i + 1))) + '" loading="lazy" decoding="async">' + cap +
            '<figcaption class="v2-gallery-cap v2-gallery-go"><a class="v2-link" href="' + esc(it.href) + '" target="_blank" rel="noopener noreferrer">인스타그램에서 보기</a></figcaption></figure>';
        }
        return '<a class="v2-gallery-item v2-gallery-linkcard" href="' + esc(it.href) + '" target="_blank" rel="noopener noreferrer"><span class="v2-gallery-link-title">' + esc(it.caption || '인스타그램 게시물') + '</span><span class="v2-gallery-link-url">인스타그램에서 보기</span></a>';
      }
      return '<figure class="v2-gallery-item"><img src="' + esc(it.url) + '" alt="' + esc(it.caption || ('사진 ' + (i + 1))) + '" loading="lazy" decoding="async" data-fallback="' + esc(local) + '">' + cap + '</figure>';
    }
    return '<a class="v2-gallery-item v2-gallery-linkcard" href="' + esc(it.href) + '" target="_blank" rel="noopener noreferrer">' +
      '<span class="v2-gallery-link-title">' + esc(it.caption || it.label) + '</span>' +
      '<span class="v2-gallery-link-url">' + esc(it.label) + ' · 열기</span>' +
    '</a>';
  }).join('');
  return '<div class="v2-gallery" id="v2-post-gallery" aria-label="사진 ' + list.length + '장">' + parts + '</div>';
}

function articleHtml(p) {
  const tc = tagClass(p.tag);
  const count = items.length;
  const countNote = count > 1 ? '<p class="v2-post-count">사진 ' + count + '장</p>' : '';
  return '<article class="v2-post-article">' +
    '<span class="v2-tag v2-tag-' + tc + '">' + esc(p.tag || '소식') + '</span>' +
    '<h2 class="v2-post-heading" id="v2-post-title">' + esc(p.title || '') + '</h2>' +
    '<p class="v2-post-byline">' + esc(p.author || '내사바') + ' · ' + esc(fmtFull(p.created_at)) + '</p>' +
    galleryHtml(items) + countNote +
    '<div class="v2-post-body">' + linkify(p.body || '') + '</div>' +
  '</article>';
}

/* ---------- 댓글 ---------- */
function commentsSectionHtml() {
  const count = comments.length;
  let listHtml = '';
  if (commentsState === 'loading') listHtml = '<p class="v2-comments-note">댓글을 불러오는 중…</p>';
  else if (commentsState === 'error') listHtml = '<div class="v2-comments-note"><p>' + esc(commentsError || '댓글을 불러오지 못했어요.') + '</p><button type="button" class="v4-btn v4-btn-small" data-action="comments-retry">다시 불러오기</button></div>';
  else if (!count) listHtml = '<p class="v2-comments-note v2-comments-empty">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</p>';
  else {
    listHtml = '<ul class="v2-comments-list">' + comments.map(function (c) {
      return '<li class="v2-comment">' +
        '<div class="v2-comment-head"><strong class="v2-comment-author">' + esc(c.author || '익명') + '</strong><span class="v2-comment-time">' + esc(relTime(c.created_at)) + '</span></div>' +
        '<p class="v2-comment-body">' + esc(c.body || '') + '</p>' +
      '</li>';
    }).join('') + '</ul>';
  }

  const state = authMachine.getState();
  let composer;
  if (state === 'LOGGED_IN') {
    composer = '<form class="v2-comment-form" data-form="post" novalidate>' +
      '<label class="v2-sr-only" for="v2-post-comment-input">댓글 남기기</label>' +
      '<textarea id="v2-post-comment-input" class="v2-comment-input" rows="2" maxlength="300" placeholder="따뜻한 댓글을 남겨 주세요 (300자)"></textarea>' +
      '<div class="v2-comment-row">' +
        '<span class="v2-comment-err" id="v2-post-comment-err" role="alert"' + (composeErr ? '' : ' hidden') + '>' + esc(composeErr) + '</span>' +
        '<button type="submit" class="v4-btn v4-btn-primary" data-action="comment-submit"' + (posting ? ' disabled' : '') + '>' + (posting ? '남기는 중…' : '남기기') + '</button>' +
      '</div>' +
    '</form>';
  } else if (state === 'NEEDS_REAUTH') {
    composer = '<div class="v2-login-prompt">' +
      '<p>로그인이 만료됐어요. 다시 로그인하면 댓글을 남길 수 있어요.</p>' +
      '<button type="button" class="v4-btn v4-btn-primary" data-action="login" data-notice="다시 로그인해 주세요.">다시 로그인</button>' +
    '</div>';
  } else {
    composer = '<div class="v2-login-prompt">' +
      '<p>댓글을 남기려면 로그인이 필요해요.</p>' +
      '<button type="button" class="v4-btn v4-btn-primary" data-action="login">로그인</button>' +
    '</div>';
  }

  return '<section class="v2-comments" id="v2-post-comments" aria-labelledby="v2-post-comments-title">' +
    '<h3 class="v2-sub-title" id="v2-post-comments-title">댓글 <span class="v2-num" id="v2-post-comments-count">' + (commentsState === 'ok' ? count : '') + '</span></h3>' +
    listHtml + composer +
  '</section>';
}

function renderComments() {
  if (!post) return;
  const sec = bodyEl.querySelector('#v2-post-comments');
  if (sec) sec.outerHTML = commentsSectionHtml();
}

async function loadDetail() {
  const mySeq = ++detailSeq;
  const id = currentId;
  try {
    const rows = await sbGet('board_posts?select=id,title,body,author,tag,created_at,image_url&id=eq.' + encodeURIComponent(id) + '&limit=1', { timeoutMs: 20000 });
    if (mySeq !== detailSeq || currentId !== id) return;
    const p = Array.isArray(rows) && rows[0] ? rows[0] : null;
    if (!p) { bodyEl.innerHTML = '<div class="v2-error-box"><p>이 게시글을 찾지 못했어요.</p></div>'; return; }
    post = p;
    items = parseImageField(p.image_url);
    detailCache.set(id, { post: p, ts: Date.now() });
    renderAll();
  } catch (e) {
    if (mySeq !== detailSeq || currentId !== id) return;
    bodyEl.innerHTML = '<div class="v2-error-box"><p>게시글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p><button type="button" class="v4-btn" data-action="detail-retry">다시 시도</button></div>';
  }
}

async function loadComments() {
  const mySeq = ++commentsSeq;
  const id = currentId;
  commentsState = 'loading'; commentsError = '';
  if (post) renderComments();
  try {
    const rows = await sbGet('board_comments?select=id,post_id,author,body,created_at&post_id=eq.' + encodeURIComponent(id) + '&order=created_at.asc&limit=200', { timeoutMs: 12000 });
    if (mySeq !== commentsSeq || currentId !== id) return;
    comments = Array.isArray(rows) ? rows : [];
    commentsState = 'ok';
  } catch (e) {
    if (mySeq !== commentsSeq || currentId !== id) return;
    commentsState = 'error'; commentsError = '댓글을 불러오지 못했어요.';
  }
  if (post) renderComments();
}

function lastMine(rows, who) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const c = rows[i] || {};
    if (c.author === who) return c;
  }
  return null;
}

function showComposeErr(msg) {
  composeErr = msg || '';
  const node = bodyEl.querySelector('#v2-post-comment-err');
  if (node) { node.textContent = composeErr; node.hidden = !composeErr; }
}

async function submitComment() {
  if (posting) return;
  if (authMachine.getState() !== 'LOGGED_IN') return;
  if (!post) return;
  const input = bodyEl.querySelector('#v2-post-comment-input');
  if (!input) return;
  const text = String(input.value || '').trim().slice(0, 300);
  if (!text) { try { input.focus(); } catch (e) {} return; }
  const who = nicknameOf(authMachine.getContext());
  const last = lastMine(comments, who);
  if (last) {
    if (String(last.body || '').trim() === text) { showComposeErr('같은 글에 같은 댓글을 반복해서 남길 수 없어요.'); return; }
    const t = Date.parse(last.created_at || '');
    if (t && (Date.now() - t) < 10000) { showComposeErr('댓글을 너무 빨리 연달아 남겼어요. 잠시 후 다시 시도해 주세요.'); return; }
  }
  posting = true; composeErr = '';
  renderComments();
  const again = bodyEl.querySelector('#v2-post-comment-input');
  if (again) again.value = text;
  try {
    const created = await sbInsert('board_comments', { post_id: post.id, author: who, body: text });
    const row = (created && created.id) ? created : { id: 'local_' + Date.now(), post_id: post.id, author: who, body: text, created_at: new Date().toISOString() };
    comments.push({ id: row.id, post_id: row.post_id || post.id, author: row.author || who, body: row.body || text, created_at: row.created_at || new Date().toISOString() });
    commentsState = 'ok';
    posting = false; composeErr = '';
    renderComments();
    const fresh = bodyEl.querySelector('#v2-post-comment-input');
    if (fresh) { fresh.value = ''; try { fresh.focus({ preventScroll: true }); } catch (e) {} }
  } catch (e) {
    posting = false;
    renderComments();
    const retryInput = bodyEl.querySelector('#v2-post-comment-input');
    if (retryInput) retryInput.value = text;
    showComposeErr('댓글을 남기지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

export function debug() {
  return { id: currentId, open: isOpen(), hasPost: !!post, items: items.length, comments: comments.length, commentsState: commentsState, posting: posting };
}
