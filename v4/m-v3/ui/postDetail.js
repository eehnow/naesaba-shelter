/* 내사바 v4 · m-v3 · 게시글 상세 오버레이
   - 여기서만 body 와 image_url(원본)을 받는다: board_posts?select=...,body,image_url&id=eq.<id>&limit=1
   - 미디어 처리(v3.5 처럼 — data/media.js 가 image_url + 본문 URL 을 함께 해석):
       · 영상(유튜브·쇼츠·인스타 릴스·틱톡) → 글 맨 위 썸네일 카드, 누르면 전체화면 재생 + 이전/다음 버튼(mediaViewer)
       · 사진(data:image/... 원본 · 인스타 media → 로컬 WebP · 원격 사진 + 로컬 썸네일 폴백) → 지금 목록 모양 그대로,
         누르면 전체화면 라이트박스에서 이전/다음·스와이프로 넘긴다
       · 그 밖의 링크 → 링크 카드
   - 댓글(board_comments)은 LOGGED_IN 일 때만 보낸다. GUEST 에게는 깔끔한 로그인 안내. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as store from '../data/store.js';
import { sbGet, sbInsert, sbDelete, sbPatch } from '../api.js';
import { esc, linkify, fmtFull, relTime, nicknameOf, tagClass } from '../data/format.js';
import { getPostMedia, resolveTikTokThumb } from '../data/media.js';
import { BACK_SVG } from './cards.js';
import * as mediaViewer from './mediaViewer.js';
import * as link from './link.js';
import * as feed from '../data/feed.js';
import { likeHeartSvg } from './heart.js';
import * as share from './share.js';
import * as exp from '../data/exp.js';

const EMPTY_MEDIA = { videos: [], images: [], links: [] };
const PLAY_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>';
/* v4.12: 운영자 판별 — profiles.role === 'admin' 또는 아래 두 이메일(서버 is_naesaba_admin() 와 같은 기준) */
const ADMIN_EMAILS = ['eehnoweel@gmail.com', 'luvdogtv@gmail.com'];

const detailCache = new Map();
let el = null;
let bodyEl = null;
let sheetEl = null;
let delBtn = null;
let editBtn = null;
let delSpacer = null;
let delConfirmEl = null;
let deleting = false;
let delErr = '';
/* v4.23g: 운영자 게시글 수정 — 수정 시트 상태 */
let editEl = null;
let editTagsEl = null;
let editTitleEl = null;
let editBodyEl = null;
let editErrEl = null;
let editSaveEl = null;
let editCancelEl = null;
let editTag = '';
let editBusy = false;
let editErr = '';
const EDIT_TAGS = ['공지', '멍냥 신문', '카페 소식', '인스타', '유튜브', '틱톡', '자유글'];
let currentId = null;
let post = null;
let media = EMPTY_MEDIA;
let detailSeq = 0;
let comments = [];
let commentsState = 'idle';
let commentsError = '';
let commentsSeq = 0;
let posting = false;
let composeErr = '';
let likeBusy = false;   /* 게시글 ♥ 저장 중 */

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
        '<span class="v2-detail-right">' +
          '<span class="v2-icon-spacer" id="v2-post-del-spacer" aria-hidden="true"></span>' +
          '<button type="button" class="v4-post-edit" id="v2-post-edit" data-action="post-edit" hidden aria-label="이 게시글 수정">수정</button>' +
          '<button type="button" class="v4-post-del" id="v2-post-del" data-action="post-delete" hidden aria-label="이 게시글 삭제">삭제</button>' +
        '</span>' +
      '</header>' +
      '<div class="v2-detail-body" id="v2-post-detail-body"></div>' +
    '</div>';
  sheetEl = el.querySelector('.v2-detail-sheet');
  bodyEl = el.querySelector('#v2-post-detail-body');
  delBtn = el.querySelector('#v2-post-del');
  editBtn = el.querySelector('#v2-post-edit');
  delSpacer = el.querySelector('#v2-post-del-spacer');

  /* v4.12: 삭제 확인창 — 작성자·운영자에게만 보이는 '삭제' 버튼을 누르면 뜬다 */
  delConfirmEl = document.createElement('div');
  delConfirmEl.id = 'v4-post-del-confirm';
  delConfirmEl.className = 'v4-exit v4-del';
  delConfirmEl.hidden = true;
  delConfirmEl.setAttribute('aria-hidden', 'true');
  delConfirmEl.innerHTML = [
    '<div class="v4-exit-card" role="alertdialog" aria-modal="true" aria-labelledby="v4-del-title" aria-describedby="v4-del-desc">',
    '  <p class="v4-exit-badge">게시글 삭제</p>',
    '  <h2 class="v4-exit-title" id="v4-del-title">이 게시글을 삭제하시겠습니까?</h2>',
    '  <p class="v4-exit-desc" id="v4-del-desc">삭제한 글은 되돌릴 수 없어요.</p>',
    '  <p class="v4-del-err" id="v4-del-err" role="alert" hidden></p>',
    '  <div class="v4-exit-actions">',
    '    <button type="button" class="v3-btn v3-tone-gray v3-btn-big v4-exit-btn" data-del="cancel">취소</button>',
    '    <button type="button" class="v3-btn v3-tone-red v3-btn-big v4-exit-btn" data-del="confirm">삭제</button>',
    '  </div>',
    '</div>',
  ].join('\n');
  el.appendChild(delConfirmEl);

  /* v4.23g: 운영자 게시글 수정 시트 — 카테고리 · 제목 · 본문 편집(첨부 사진은 그대로 유지) */
  editEl = document.createElement('div');
  editEl.id = 'v4-post-edit-sheet';
  editEl.className = 'v4-pe';
  editEl.hidden = true;
  editEl.setAttribute('aria-hidden', 'true');
  editEl.innerHTML = [
    '<div class="v4-pe-sheet" role="dialog" aria-modal="true" aria-labelledby="v4pe-title">',
    '  <div class="v4-pe-grab" aria-hidden="true"></div>',
    '  <header class="v4-pe-head">',
    '    <h2 class="v4-pe-title" id="v4pe-title">게시글 수정</h2>',
    '    <button type="button" class="v4-pe-close" data-pe="cancel" aria-label="닫기">×</button>',
    '  </header>',
    '  <form class="v4-pe-form" id="v4pe-form" novalidate>',
    '    <p class="v4-pe-label" id="v4pe-cat-label">카테고리</p>',
    '    <div class="v4-pe-tags" id="v4pe-tags" role="group" aria-labelledby="v4pe-cat-label"></div>',
    '    <label class="v4-pe-field"><span>제목</span><input type="text" id="v4pe-title-input" maxlength="80" placeholder="제목을 적어 주세요" autocomplete="off" enterkeyhint="next"></label>',
    '    <label class="v4-pe-field"><span>본문</span><textarea id="v4pe-body" rows="6" maxlength="5000" placeholder="내용을 적어 주세요"></textarea></label>',
    '    <p class="v4-pe-note" id="v4pe-note">첨부 사진은 그대로 유지돼요</p>',
    '    <p class="v4-pe-err" id="v4pe-err" role="alert" hidden></p>',
    '    <div class="v4-pe-actions">',
    '      <button type="button" class="v3-btn v3-tone-gray v3-btn-big v4-pe-btn" data-pe="cancel">취소</button>',
    '      <button type="submit" class="v3-btn v3-tone-teal v3-btn-big v4-pe-btn" id="v4pe-save">저장</button>',
    '    </div>',
    '  </form>',
    '</div>',
  ].join('\n');
  el.appendChild(editEl);
  editTagsEl = editEl.querySelector('#v4pe-tags');
  editTitleEl = editEl.querySelector('#v4pe-title-input');
  editBodyEl = editEl.querySelector('#v4pe-body');
  editErrEl = editEl.querySelector('#v4pe-err');
  editSaveEl = editEl.querySelector('#v4pe-save');
  editCancelEl = editEl.querySelector('[data-pe="cancel"].v4-pe-btn');
  editEl.addEventListener('click', function (e) {
    if (e.target === editEl) { closeEditSheet(); return; }
    const cl = e.target.closest('[data-pe]');
    if (cl) {
      if (cl.getAttribute('data-pe') === 'cancel') closeEditSheet();
      return;
    }
    const tb = e.target.closest('[data-pe-tag]');
    if (tb) { selectEditTag(tb.getAttribute('data-pe-tag') || ''); return; }
  });
  editEl.addEventListener('submit', function (e) {
    e.preventDefault();
    saveEdit();
  });
  editEl.addEventListener('input', function () { if (editErr) setEditErr(''); });

  overlayManager.registerOverlay({
    id: 'post',
    el: el,
    dismissible: true,
    ttlMs: 10 * 60 * 1000,
    onClose: function () {
      try { mediaViewer.close(); } catch (e0) { /* 무시 */ }
      currentId = null; post = null; media = EMPTY_MEDIA; comments = []; commentsState = 'idle'; posting = false; composeErr = ''; deleting = false; delErr = '';
      if (delConfirmEl) { delConfirmEl.hidden = true; delConfirmEl.setAttribute('aria-hidden', 'true'); }
      editBusy = false; editErr = ''; editTag = '';
      if (editEl) { editEl.hidden = true; editEl.setAttribute('aria-hidden', 'true'); }
    },
  });

  el.addEventListener('click', function (e) {
    if (e.target === el) { overlayManager.closeOverlay('post', 'backdrop'); return; }
    if (e.target.closest('[data-close]')) { overlayManager.closeOverlay('post', 'close_button'); return; }
    const db = e.target.closest('[data-del]');
    if (db) {
      if (db.getAttribute('data-del') === 'confirm') performDelete();
      else closeDelConfirm();
      return;
    }
    if (delConfirmEl && !delConfirmEl.hidden && e.target === delConfirmEl) { closeDelConfirm(); return; }
    const vb = e.target.closest('[data-video-idx]');
    if (vb) { mediaViewer.openVideos(media.videos, parseInt(vb.getAttribute('data-video-idx'), 10) || 0); return; }
    const ib = e.target.closest('[data-img-idx]');
    if (ib) {
      mediaViewer.openImages(media.images, parseInt(ib.getAttribute('data-img-idx'), 10) || 0, {
        share: { type: 'post', id: currentId, title: post ? post.title : '' },
      });
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'login') { link.requestLogin({ type: 'post', id: currentId, notice: btn.dataset.notice || '' }); }
    else if (act === 'post-delete') { openDelConfirm(); }
    else if (act === 'post-edit') { openEditSheet(); }
    else if (act === 'post-share') { if (post) share.sharePost({ id: post.id, title: post.title }); }
    else if (act === 'post-like') { onPostLikeClick(); }
    else if (act === 'comment-like') { onCommentLikeClick(btn.getAttribute('data-cmt-id') || ''); }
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
    if (e.key === 'Escape' && editEl && !editEl.hidden) {
      e.preventDefault(); e.stopPropagation(); closeEditSheet(); return;
    }
    if (e.key === 'Escape' && delConfirmEl && !delConfirmEl.hidden) {
      e.preventDefault(); e.stopPropagation(); closeDelConfirm(); return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target && e.target.id === 'v2-post-comment-input') {
      e.preventDefault();
      submitComment();
    }
  });
  /* 쇼츠 세로 썸네일이 아주 작게(120×90 플레이스홀더) 오면 가로 썸네일(hqdefault)로 한 번 바꿔 준다 */
  el.addEventListener('load', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || !img.getAttribute) return;
    if (img.getAttribute('data-vthumb') === '1' && img.getAttribute('data-vkind') === 'yt' && img.getAttribute('data-vert') === '1' && img.getAttribute('data-fb') !== '1' && img.naturalWidth && img.naturalWidth < 320) {
      img.setAttribute('data-fb', '1');
      img.src = 'https://img.youtube.com/vi/' + encodeURIComponent(img.getAttribute('data-vid')) + '/hqdefault.jpg';
    }
  }, true);
  /* 사진이 깨지면(원격 차단·만료) 로컬 썸네일로 한 번 폴백, 그것도 없으면 안내 문구로 바꾼다. */
  el.addEventListener('error', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    /* 영상 썸네일: 쇼츠 세로 썸네일(oardefault)이 없으면 가로 썸네일(hqdefault)로 한 번 바꾼다 */
    if (img.getAttribute && img.getAttribute('data-vthumb') === '1') {
      if (img.getAttribute('data-vkind') === 'yt' && img.getAttribute('data-fb') !== '1' && img.getAttribute('data-vert') === '1' && img.getAttribute('data-vid')) {
        img.setAttribute('data-fb', '1');
        img.src = 'https://img.youtube.com/vi/' + encodeURIComponent(img.getAttribute('data-vid')) + '/hqdefault.jpg';
        return;
      }
      img.style.visibility = 'hidden';
      return;
    }
    const fb = img.getAttribute('data-fallback');
    if (fb && img.getAttribute('data-used-fallback') !== '1') {
      img.setAttribute('data-used-fallback', '1');
      img.src = fb;
      return;
    }
    const fig = img.closest('.v2-gallery-item');
    if (fig) {
      const wrapBtn = img.closest('.v4-gallery-btn');
      if (wrapBtn) wrapBtn.remove(); else img.remove();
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
  composeErr = ''; posting = false; deleting = false; delErr = '';
  if (delConfirmEl) { delConfirmEl.hidden = true; delConfirmEl.setAttribute('aria-hidden', 'true'); }
  editBusy = false; editErr = ''; editTag = '';
  if (editEl) { editEl.hidden = true; editEl.setAttribute('aria-hidden', 'true'); }
  comments = []; commentsState = 'loading'; commentsError = '';
  const hit = detailCache.get(id);
  post = (hit && (Date.now() - hit.ts < 60000)) ? hit.post : null;
  media = post ? getPostMedia(post) : EMPTY_MEDIA;
  syncDeleteButton();
  if (post) renderAll(); else renderLoading();
  overlayManager.openOverlay('post');
  try { sheetEl.scrollTop = 0; } catch (e) { /* 무시 */ }
  loadComments();
  /* 게시글·댓글 ♥ 카운트는 피드 캐시(feed.load) 에 있다 — 아직 없으면 한 번 불러온다 */
  if (!feed.isLoaded()) feed.load().then(function () { if (post) { syncPostLikeBtn(); if (commentsState === 'ok') renderComments(); } }).catch(function () {});
  if (!post) loadDetail();
}

export function close() { overlayManager.closeOverlay('post', 'closed'); }
export function isOpen() { return overlayManager.getStack().indexOf('post') >= 0; }

export function onAuthChange(state, ctx) {
  if (!currentId || !post) return;
  if (overlayManager.getStack().indexOf('post') < 0) return;
  renderComments();
  syncDeleteButton();
}

/* ---------- v4.12: 게시글 삭제 (운영자 또는 작성자 본인에게만) ---------- */
function normAuthor(v) {
  let s = String(v === undefined || v === null ? '' : v);
  try { if (s.normalize) s = s.normalize('NFC'); } catch (e) { /* 무시 */ }
  return s.replace(/\s+/g, ' ').trim();
}

export function isAdminCtx(ctx) {
  const c = ctx || {};
  const p = c.profile || null;
  if (p && String(p.role || '').toLowerCase() === 'admin') return true;
  const u = c.user || (c.session && c.session.user) || null;
  const emails = [u && u.email, p && p.email];
  for (let i = 0; i < emails.length; i++) {
    const em = String(emails[i] || '').trim().toLowerCase();
    if (em && ADMIN_EMAILS.indexOf(em) >= 0) return true;
  }
  return false;
}

/* 삭제 버튼 노출 조건: 로그인 상태 + (운영자 또는 글쓴이 닉네임과 내 닉네임이 같을 때) */
export function canDeletePost(p, state, ctx) {
  if (!p) return false;
  if (state !== 'LOGGED_IN') return false;
  if (isAdminCtx(ctx)) return true;
  const me = normAuthor(nicknameOf(ctx || {}));
  const author = normAuthor(p.author);
  return !!me && !!author && me === author;
}

function currentDeleteAllowed() {
  return canDeletePost(post, authMachine.getState(), authMachine.getContext());
}

/* v4.23g: 수정 버튼 노출 조건 — 로그인 상태 + 운영자(isAdminCtx)만. 작성자 본인·일반 사용자·비로그인은 미표시 */
export function canEditPost(p, state, ctx) {
  if (!p) return false;
  if (state !== 'LOGGED_IN') return false;
  return isAdminCtx(ctx);
}

function currentEditAllowed() {
  return canEditPost(post, authMachine.getState(), authMachine.getContext());
}

function syncDeleteButton() {
  const showEdit = currentEditAllowed();
  if (editBtn) {
    editBtn.hidden = !showEdit;
    editBtn.disabled = editBusy;
    editBtn.textContent = editBusy ? '저장 중…' : '수정';
  }
  if (!showEdit && editEl && !editEl.hidden) closeEditSheet();
  if (!delBtn) return;
  const show = currentDeleteAllowed();
  delBtn.hidden = !show;
  delBtn.disabled = deleting;
  delBtn.textContent = deleting ? '삭제 중…' : '삭제';
  if (delSpacer) delSpacer.hidden = show || showEdit;   /* 수정·삭제 버튼이 없을 땐 오른쪽 44px 자리 지킴(제목 가운데 유지) */
  if (!show && delConfirmEl && !delConfirmEl.hidden) closeDelConfirm();
}

/* ---------- v4.23g: 운영자 게시글 수정 시트 ---------- */
function setEditErr(msg) {
  editErr = msg || '';
  if (editErrEl) { editErrEl.textContent = editErr; editErrEl.hidden = !editErr; }
}

function editTagsFor(p) {
  const cur = String((p && p.tag) || '').trim();
  const list = EDIT_TAGS.slice();
  if (cur && list.indexOf(cur) < 0) list.push(cur);   /* 목록에 없는 옛 태그도 그대로 보존 */
  return list;
}

function renderEditTags() {
  if (!editTagsEl || !post) return;
  const tags = editTagsFor(post);
  editTagsEl.innerHTML = tags.map(function (t) {
    const on = t === editTag;
    return '<button type="button" class="v4-pe-tag' + (t === '공지' ? ' is-notice' : '') + (on ? ' is-active' : '') + '" data-pe-tag="' + esc(t) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(t) + '</button>';
  }).join('');
}

function selectEditTag(t) {
  if (!post) return;
  const tags = editTagsFor(post);
  editTag = tags.indexOf(t) >= 0 ? t : String(post.tag || '자유글');
  renderEditTags();
  if (editErr) setEditErr('');
}

function openEditSheet() {
  if (!post || !editEl || !currentEditAllowed() || editBusy) return;
  editTag = String(post.tag || '자유글').trim() || '자유글';
  editBusy = false;
  setEditErr('');
  if (editTitleEl) editTitleEl.value = String(post.title || '');
  if (editBodyEl) editBodyEl.value = String(post.body || '');
  const noteEl = editEl.querySelector('#v4pe-note');
  if (noteEl) noteEl.textContent = media.images.length ? ('첨부 사진 ' + media.images.length + '장은 그대로 유지돼요') : '첨부 사진은 그대로 유지돼요';
  if (editSaveEl) { editSaveEl.disabled = false; editSaveEl.textContent = '저장'; }
  if (editCancelEl) editCancelEl.disabled = false;
  renderEditTags();
  editEl.hidden = false;
  editEl.setAttribute('aria-hidden', 'false');
  if (editTitleEl) {
    setTimeout(function () {
      try {
        if (!editEl || editEl.hidden) return;
        editTitleEl.focus({ preventScroll: true });
        const n = editTitleEl.value.length;
        editTitleEl.setSelectionRange(n, n);
      } catch (e) { /* 무시 */ }
    }, 30);
  }
}

function closeEditSheet() {
  if (editBusy) return;
  if (!editEl || editEl.hidden) return;
  editEl.hidden = true;
  editEl.setAttribute('aria-hidden', 'true');
  editErr = '';
  setEditErr('');
}

async function saveEdit() {
  if (!editEl || editBusy) return;
  if (!post || !currentEditAllowed()) { closeEditSheet(); return; }
  const targetId = String(post.id);
  const title = String(editTitleEl ? editTitleEl.value : '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const body = String(editBodyEl ? editBodyEl.value : '').replace(/\r\n/g, '\n').trim().slice(0, 5000);
  const tag = editTag || String(post.tag || '자유글');
  if (!title) { setEditErr('제목을 적어 주세요.'); try { editTitleEl.focus(); } catch (e) { /* 무시 */ } return; }
  if (!body) { setEditErr('본문을 적어 주세요.'); try { editBodyEl.focus(); } catch (e) { /* 무시 */ } return; }
  editBusy = true; setEditErr('');
  if (editSaveEl) { editSaveEl.disabled = true; editSaveEl.textContent = '저장 중…'; }
  if (editCancelEl) editCancelEl.disabled = true;
  try {
    /* image_url 은 보내지 않는다 — 첨부 사진은 그대로 유지된다.
       return=representation: 실제로 바뀐 행이 0개면(RLS 차단) 권한 없음으로 판단한다 */
    const res = await sbPatch('board_posts?id=eq.' + encodeURIComponent(targetId), { title: title, body: body, tag: tag });
    if (Array.isArray(res) && !res.length) {
      const err = new Error('patch_denied'); err.code = 'denied'; throw err;
    }
    const row = (Array.isArray(res) && res[0]) ? res[0] : null;
    const next = Object.assign({}, post, {
      title: row && row.title !== undefined ? row.title : title,
      body: row && row.body !== undefined ? row.body : body,
      tag: row && row.tag !== undefined ? row.tag : tag,
    });
    post = next;
    media = getPostMedia(post);
    detailCache.set(targetId, { post: post, ts: Date.now() });
    editBusy = false;
    if (editEl) { editEl.hidden = true; editEl.setAttribute('aria-hidden', 'true'); }
    editErr = '';
    if (currentId === targetId) renderAll();
    try { store.invalidatePosts(); } catch (e0) { /* 무시 */ }
    try { window.dispatchEvent(new CustomEvent('v4:post-edited', { detail: { id: targetId, post: post } })); } catch (e1) { /* 무시 */ }
    showToast('게시글을 수정했어요.');
  } catch (e) {
    editBusy = false;
    if (editSaveEl) { editSaveEl.disabled = false; editSaveEl.textContent = '저장'; }
    if (editCancelEl) editCancelEl.disabled = false;
    const st = (e && e.status) || 0;
    const code = (e && e.code) || '';
    setEditErr((code === 'denied' || st === 401 || st === 403 || code === 'not_logged_in')
      ? '수정 권한이 없거나 로그인이 만료됐어요. 운영자만 고칠 수 있어요.'
      : '게시글을 수정하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

function openDelConfirm() {
  if (!currentDeleteAllowed() || deleting) return;
  delErr = '';
  if (!delConfirmEl) return;
  const errEl = delConfirmEl.querySelector('#v4-del-err');
  if (errEl) { errEl.textContent = ''; errEl.hidden = true; }
  const confirmBtn = delConfirmEl.querySelector('[data-del="confirm"]');
  if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = '삭제'; }
  const cancelBtn = delConfirmEl.querySelector('[data-del="cancel"]');
  if (cancelBtn) cancelBtn.disabled = false;
  delConfirmEl.hidden = false;
  delConfirmEl.setAttribute('aria-hidden', 'false');
  if (cancelBtn) { try { cancelBtn.focus({ preventScroll: true }); } catch (e0) { /* 무시 */ } }
}

function closeDelConfirm() {
  if (!delConfirmEl || delConfirmEl.hidden) return;
  delConfirmEl.hidden = true;
  delConfirmEl.setAttribute('aria-hidden', 'true');
}

async function performDelete() {
  if (deleting) return;
  if (!post || !currentDeleteAllowed()) { closeDelConfirm(); return; }
  const id = String(post.id);
  deleting = true; delErr = '';
  syncDeleteButton();
  const confirmBtn = delConfirmEl ? delConfirmEl.querySelector('[data-del="confirm"]') : null;
  const cancelBtn = delConfirmEl ? delConfirmEl.querySelector('[data-del="cancel"]') : null;
  if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.textContent = '삭제 중…'; }
  if (cancelBtn) cancelBtn.disabled = true;
  try {
    /* return=representation: 실제로 지워진 행이 0개면(RLS 차단) 권한 없음으로 판단한다 */
    const res = await sbDelete('board_posts?id=eq.' + encodeURIComponent(id), { prefer: 'return=representation' });
    if (!Array.isArray(res) || !res.length) {
      const err = new Error('delete_denied'); err.code = 'denied'; throw err;
    }
    detailCache.delete(id);
    /* 댓글 정리(본인·운영자 댓글만 지워질 수 있음) — 실패해도 글 삭제는 끝난 것 */
    try { await sbDelete('board_comments?post_id=eq.' + encodeURIComponent(id)); } catch (e0) { /* 무시 */ }
    store.invalidatePosts();
    deleting = false;
    closeDelConfirm();
    /* 상세 닫기 → 셸의 history 스택도 한 겹 걷어 낸다(overlayManager 변경 리스너 → syncNavHistory) */
    overlayManager.closeOverlay('post', 'deleted');
    try { window.dispatchEvent(new CustomEvent('v4:post-deleted', { detail: { id: id } })); } catch (e1) { /* 무시 */ }
    showToast('게시글을 삭제했어요.');
  } catch (e) {
    deleting = false;
    syncDeleteButton();
    if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = '삭제'; }
    if (cancelBtn) cancelBtn.disabled = false;
    delErr = (e && e.code === 'denied')
      ? '삭제 권한이 없어요. 작성자나 운영자만 지울 수 있어요.'
      : '게시글을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.';
    const errEl = delConfirmEl ? delConfirmEl.querySelector('#v4-del-err') : null;
    if (errEl) { errEl.textContent = delErr; errEl.hidden = false; }
  }
}

function showToast(msg) {
  let t = document.getElementById('v4-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'v4-toast'; t.className = 'v4-toast'; t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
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
  hydrateTtThumbs();
  syncDeleteButton();
}

/* ---------- 영상 카드 (유튜브 · 쇼츠 · 인스타 릴스 · 틱톡) — 글 맨 위에 썸네일로 ---------- */
function kindLabelOf(v) {
  if (v.kind === 'yt') return v.vertical ? '쇼츠' : '유튜브';
  if (v.kind === 'ig') return '릴스';
  if (v.kind === 'tt') return '틱톡';
  return '영상';
}

function videoCardsHtml() {
  const list = media.videos;
  if (!list.length) return '';
  const cards = list.map(function (v, i) {
    const label = kindLabelOf(v);
    const cap = v.caption || (label + ' ' + (i + 1));
    let th = '';
    if (v.thumb) {
      th = '<img src="' + esc(v.thumb) + '" alt="" loading="lazy" decoding="async" data-vthumb="1" data-vkind="' + esc(v.kind) + '" data-vid="' + esc(v.id || '') + '" data-vert="' + (v.vertical ? '1' : '0') + '">';
    } else if (v.kind === 'tt' && v.url) {
      th = '<img alt="" loading="lazy" decoding="async" data-ttkey="' + esc(v.url) + '" hidden>';
    }
    return '<button type="button" class="v4-vcard" data-video-idx="' + i + '" aria-label="' + esc((i + 1) + '번 ' + label + ' 재생 — ' + cap) + '">' +
      '<span class="v4-vcard-th' + (v.vertical ? ' is-v' : '') + '">' + th +
        '<span class="v4-vcard-play" aria-hidden="true">' + PLAY_SVG + '</span>' +
        '<span class="v4-vcard-kind">' + esc(label) + '</span>' +
      '</span>' +
      '<span class="v4-vcard-cap">' + esc(cap) + '</span>' +
    '</button>';
  }).join('');
  const cols = Math.min(3, Math.max(2, list.length));
  return '<section class="v4-vmedia" aria-label="영상 ' + list.length + '개">' +
    '<p class="v4-vmedia-note">영상 ' + list.length + '개 · 누르면 바로 재생, 아래 버튼으로 이어 보기</p>' +
    '<div class="v4-vgrid" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' + cards + '</div>' +
  '</section>';
}

function hydrateTtThumbs() {
  if (!bodyEl) return;
  const imgs = bodyEl.querySelectorAll('img[data-ttkey]');
  Array.prototype.forEach.call(imgs, function (im) {
    const url = im.getAttribute('data-ttkey');
    resolveTikTokThumb(url).then(function (t) {
      if (!t || !im.isConnected) return;
      im.hidden = false;
      im.src = t;
    });
  });
}

/* ---------- 사진 목록 (지금 모양 그대로) — 누르면 전체화면 라이트박스 ---------- */
function galleryHtml() {
  const list = media.images;
  if (!list.length && !media.links.length) return '';
  const parts = list.map(function (it, i) {
    const cap = it.caption ? '<figcaption class="v2-gallery-cap">' + esc(it.caption) + '</figcaption>' : '';
    const alt = it.alt || ('사진 ' + (i + 1));
    if (it.instagram) {
      /* v4 수정: 외부로 나가는 링크를 없애고 주소는 일반 글자(길게 눌러 복사)로만 보여 준다 */
      const igUrl = it.href || '';
      return '<figure class="v2-gallery-item v2-gallery-ig"><button type="button" class="v4-gallery-btn" data-img-idx="' + i + '" aria-label="' + esc(alt) + ' 크게 보기">' +
          '<img src="' + esc(it.src) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async" data-fallback="' + esc(it.fallback || '') + '"></button>' + cap +
        (igUrl ? '<figcaption class="v2-gallery-cap v2-gallery-go"><span class="v4-plain-url">' + esc(igUrl) + '</span></figcaption>' : '') + '</figure>';
    }
    return '<figure class="v2-gallery-item"><button type="button" class="v4-gallery-btn" data-img-idx="' + i + '" aria-label="' + esc(alt) + ' 크게 보기">' +
        '<img src="' + esc(it.src) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async" data-fallback="' + esc(it.fallback || '') + '"></button>' + cap + '</figure>';
  }).join('');
  /* v4 수정: 링크 카드는 누를 수 없는 카드로 바꾸고 주소는 선택 가능한 일반 글자로만 적는다(복사 버튼 없음) */
  const linkCards = media.links.map(function (l) {
    return '<div class="v2-gallery-item v2-gallery-linkcard">' +
      '<span class="v2-gallery-link-title">' + esc(l.caption || l.url) + '</span>' +
      '<span class="v2-gallery-link-url v4-plain-url">' + esc(l.href || l.url) + '</span>' +
    '</div>';
  }).join('');
  return '<div class="v2-gallery" id="v2-post-gallery" aria-label="사진 ' + list.length + '장">' + parts + linkCards + '</div>';
}

/* ---------- 게시글 ♥ · 댓글 ♥ (v4.14) ----------
   - 게시글 ♥: board_post_likes (v4.14 신설 · 모든 게시글 — 자유글·공지·사진·영상 쓰임 없음)
   - 댓글 ♥: comment_likes (comment_type = 'board') — 기존 라이브 공용 테이블
   - 테이블이 아직 없으면(404) 화면은 그대로이고 누를 때만 안내한다. */
function postLikeRowHtml(p) {
  const pl = feed.postLikeOf(p.id);
  return '<div class="v4-post-actions">' +
    '<button type="button" class="v4-like-btn v4-like-post' + (pl.me ? ' is-on' : '') + '" data-action="post-like" aria-pressed="' + (pl.me ? 'true' : 'false') + '" aria-label="이 게시글 좋아요">' +
      likeHeartSvg(16) + '<span>좋아요</span><b data-post-like-n>' + pl.n + '</b></button>' +
    '<span class="v4-post-actions-spacer"></span>' +
    share.shareButtonHtml({ cls: 'is-gold v4-post-share', attrs: 'data-action="post-share"', label: '공유', size: 16, aria: '이 게시글 공유' }) +
  '</div>';
}

function syncPostLikeBtn() {
  if (!post || !bodyEl) return;
  const pl = feed.postLikeOf(post.id);
  const btn = bodyEl.querySelector('[data-action="post-like"]');
  if (!btn) return;
  btn.classList.toggle('is-on', pl.me);
  btn.setAttribute('aria-pressed', pl.me ? 'true' : 'false');
  const n = btn.querySelector('[data-post-like-n]');
  if (n) n.textContent = String(pl.n);
}

async function onPostLikeClick() {
  if (!post || likeBusy) return;
  if (authMachine.getState() !== 'LOGGED_IN') {
    link.requestLogin({ type: 'post', id: currentId, notice: '로그인하면 게시글에 하트를 누를 수 있어요.' });
    return;
  }
  likeBusy = true;
  const id = String(post.id);
  let res = null;
  try { res = await feed.togglePostLike(id); } catch (e) { res = { ok: false, code: 'error' }; }
  likeBusy = false;
  if (!post || String(post.id) !== id) return;
  syncPostLikeBtn();
  if (res && res.ok) return;
  showToast(res && res.code === 'unavailable' ? '게시글 좋아요를 준비 중이에요. 잠시 후 다시 시도해 주세요.' : '하트를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

async function onCommentLikeClick(cid) {
  if (!cid) return;
  if (authMachine.getState() !== 'LOGGED_IN') {
    link.requestLogin({ type: 'post', id: currentId, notice: '로그인하면 댓글에 하트를 누를 수 있어요.' });
    return;
  }
  const res = await feed.toggleCommentLike('board', cid);
  if (res && res.ok) { renderComments(); return; }
  showToast(res && res.code === 'unavailable' ? '댓글 좋아요를 준비 중이에요. 잠시 후 다시 시도해 주세요.' : '하트를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

/* v4.18(58번): 사진을 올리면 함께 만들어진 자동 글의 중복 본문 — 화면에서 숨긴다.
   (제목 '사진 · OO 새 사진이 올라왔어요' 와 사진만 보여 주고, 본문 '아이 피드에 새 사진이 올라왔어요!' 는 감춘다) */
const AUTO_PHOTO_BODY = '아이 피드에 새 사진이 올라왔어요!';
export function visiblePostBody(body) {
  const raw = String(body === undefined || body === null ? '' : body);
  const lines = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return !!s && s !== AUTO_PHOTO_BODY; });
  return lines.join('\n');
}

function articleHtml(p) {
  const tc = tagClass(p.tag);
  const count = media.images.length;
  const countNote = count > 1 ? '<p class="v2-post-count">사진 ' + count + '장</p>' : '';
  const bodyText = visiblePostBody(p.body);
  return '<article class="v2-post-article">' +
    '<span class="v2-tag v2-tag-' + tc + '">' + esc(p.tag || '소식') + '</span>' +
    '<h2 class="v2-post-heading" id="v2-post-title">' + esc(p.title || '') + '</h2>' +
    '<p class="v2-post-byline">' + esc(p.author || '내사바') + ' · ' + esc(fmtFull(p.created_at)) + '</p>' +
    postLikeRowHtml(p) +
    videoCardsHtml() + galleryHtml() + countNote +
    (bodyText ? '<div class="v2-post-body">' + linkify(bodyText) + '</div>' : '') +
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
      const cl = c.id ? feed.commentLikeOf('board', c.id) : { n: 0, me: false };
      return '<li class="v2-comment">' +
        '<div class="v2-comment-head"><strong class="v2-comment-author">' + esc(c.author || '익명') + '</strong><span class="v2-comment-time">' + esc(relTime(c.created_at)) + '</span>' +
          (c.id ? '<button type="button" class="v4-like-btn v4-like-sm' + (cl.me ? ' is-on' : '') + '" data-action="comment-like" data-cmt-id="' + esc(c.id) + '" aria-pressed="' + (cl.me ? 'true' : 'false') + '" aria-label="댓글 좋아요">' + likeHeartSvg(16) + '<b>' + cl.n + '</b></button>' : '') +
        '</div>' +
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
  if (!sec) return;
  /* 다시 그려도 쓰던 댓글·포커스는 그대로 */
  const oldInp = sec.querySelector('#v2-post-comment-input');
  const typed = oldInp ? oldInp.value : '';
  const hadFocus = !!(oldInp && document.activeElement === oldInp);
  sec.outerHTML = commentsSectionHtml();
  const newInp = bodyEl.querySelector('#v2-post-comment-input');
  if (newInp && typed) newInp.value = typed;
  if (newInp && hadFocus) { try { newInp.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }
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
    media = getPostMedia(p);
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
    try { exp.award('comment', 'postc:' + post.id + ':' + String(row.id || Date.now())); } catch (eE) { /* 무시 */ }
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
  return { id: currentId, open: isOpen(), hasPost: !!post, author: post ? post.author : '', items: media.images.length, images: media.images.length, videos: media.videos.length, links: media.links.length, comments: comments.length, commentsState: commentsState, posting: posting, canDelete: currentDeleteAllowed(), hasDeleteBtn: !!(delBtn && !delBtn.hidden), deleting: deleting, confirmOpen: !!(delConfirmEl && !delConfirmEl.hidden),
    canEdit: currentEditAllowed(), hasEditBtn: !!(editBtn && !editBtn.hidden), editOpen: !!(editEl && !editEl.hidden), editBusy: editBusy, editTag: editTag, editErr: editErr, postLike: post ? feed.postLikeOf(post.id) : null, likeBusy: likeBusy, hasShare: !!(bodyEl && bodyEl.querySelector('[data-action="post-share"]')) };
}
