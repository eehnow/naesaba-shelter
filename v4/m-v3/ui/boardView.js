/* 내사바 v4 · m-v2 · 게시판 탭 (57개 글)
   - 태그 칩은 DB 에 실제로 있는 값(공지 · 멍냥 신문 · 카페 소식 · 인스타 · 유튜브 · 틱톡 · 자유글)으로 만든다.
   - 고정 공지 2~3개를 맨 위에 따로 보여 준다(공지 필터일 때는 목록과 겹치므로 숨김).
   - 목록은 커서 페이지네이션 10개씩 (created_at.desc, id.desc + or=(created_at.lt.X, and(created_at.eq.X, id.lt.Y))).
   - 목록 조회에는 body · image_url 을 절대 넣지 않는다 → 3.9MB 공지 원본은 이 목록에서 요청되지 않는다(상세에서만).
   - v4.23d: 목록 카드 썸네일 자동 표시 — 정적 thumbMap 우선, 없는 글만 postThumb.js 가 image_url(not.like.*data:image* 로 base64 차단)과
     영상 링크가 있는 글의 body 만 소량 보충 조회해 첫 http 사진·유튜브·틱톡 썸네일을 카드에 채운다. 실패(onerror)하면 조용히 태그 타일로 폴백. */
import * as store from '../data/store.js';
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import { sbGetPage, sbInsert } from '../api.js';
import { esc, stripTitlePrefix, nicknameOf, tagClass, tagShort } from '../data/format.js';
import { resolvePostThumbs } from '../data/postThumb.js';
import { AUTO_PHOTO_BODY, isAutoPhotoTitle } from '../data/autoPhoto.js';
import { postCardHtml } from './cards.js';
import * as link from './link.js';
import * as share from './share.js';

const PAGE = 10;
const KNOWN_TAGS = ['공지', '멍냥 신문', '카페 소식', '인스타', '유튜브', '틱톡', '자유글'];
/* v4.23c: 글쓰기 — 일반 로그인 사용자는 '공지' 빼고 모든 태그, 유기견TV·내사바만 '공지' 추가 */
const WRITE_TAGS = ['자유글', '카페 소식', '멍냥 신문', '인스타', '유튜브', '틱톡'];
const NOTICE_ALLOWED_NICKS = ['유기견TV', '내사바'];
const DEFAULT_WRITE_TAG = '자유글';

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
let hiddenInList = 0;   /* v4.23f: 목록에서 숨긴 옛 자동 사진 글 수(서버 필터를 못 쓴 경우의 개수 보정) */
let seq = 0;
let pinned = [];
let activatedOnce = false;
/* v4.23c: 하단 중앙 [+ 글쓰기] 알약 + 새 글 쓰기 시트 */
let composeEl = null;
let composeTagsEl = null;
let composeTitleEl = null;
let composeBodyEl = null;
let composeErrEl = null;
let composeSubmitEl = null;
let composeTag = DEFAULT_WRITE_TAG;
let composeBusy = false;
let composeErr = '';
let lastCompose = null;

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
    '<button type="button" class="v4-bw-fab" id="v4-board-write" aria-label="새 글 쓰기" aria-haspopup="dialog"><span class="v4-bw-plus" aria-hidden="true">+</span><span>글쓰기</span></button>',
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
  /* v4.23d: 썸네일 이미지 로드 실패(onerror — error 는 bubble 하지 않아 capture 로 받는다)
     → data-thumb-alts 의 다음 후보 URL 로 한 번씩 넘기고, 모두 실패하면 깔끔한 태그 타일로 조용히 바꿔 준다. */
  el.posts.addEventListener('error', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || !img.getAttribute || img.getAttribute('data-post-thumb') !== '1') return;
    let alts = [];
    try { alts = JSON.parse(img.getAttribute('data-thumb-alts') || '[]'); } catch (err) { alts = []; }
    if (Array.isArray(alts) && alts.length) {
      const next = alts.shift();
      if (alts.length) img.setAttribute('data-thumb-alts', JSON.stringify(alts)); else img.removeAttribute('data-thumb-alts');
      img.src = next;
      return;
    }
    const wrap = img.closest ? img.closest('.v2-post-thumb') : null;
    if (wrap) {
      const t = img.getAttribute('data-thumb-tag') || '소식';
      wrap.className = 'v2-post-thumb is-tile v2-tile-' + tagClass(t);
      wrap.innerHTML = '<span aria-hidden="true">' + esc(tagShort(t)) + '</span>';
    }
  }, true);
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
  const fab = root.querySelector('#v4-board-write');
  if (fab) fab.addEventListener('click', function () { openCompose(); });
  buildCompose();
  /* v4.12: 상세에서 게시글을 지우면 목록·고정 공지를 바로 다시 받아 온다
     v4.23g: 상세에서 게시글을 고쳐도(제목·본문·카테고리) 목록·고정 공지를 바로 다시 받아 온다 */
  const refreshAfterPostChange = function () {
    if (!activatedOnce) return;
    store.loadNotices({ force: true }).then(function (arr) {
      pinned = (arr || []).slice(0, 3);
      renderPinned();
    }).catch(function () { /* 고정 공지는 없어도 됨 */ });
    loadPage(true);
  };
  window.addEventListener('v4:post-deleted', refreshAfterPostChange);
  window.addEventListener('v4:post-edited', refreshAfterPostChange);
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
  /* v4.23f: 옛 자동 사진 글(body === '아이 피드에 새 사진이 올라왔어요!')은 DB 에서 지우지 않고
     목록에서만 숨긴다. body 는 select 하지 않으므로(무거운 공지 원본 차단) 서버 필터로 먼저 거르고,
     loadPage 에서 제목 패턴으로 한 번 더 거른다(모의·필터 미지원 대비). */
  let url = 'board_posts?select=id,title,author,tag,created_at&body=neq.' + encodeURIComponent(AUTO_PHOTO_BODY) + '&order=created_at.desc,id.desc&limit=' + (PAGE + 1);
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
  const prev = reset ? { posts: posts, seen: seen, cursor: cursor, hasMore: hasMore, loaded: loaded, total: total, hidden: hiddenInList } : null;
  setBusy(true);
  renderSubline();
  try {
    if (reset) { posts = []; seen = new Set(); cursor = null; hasMore = true; loaded = false; total = null; hiddenInList = 0; }
    let more = true;
    let rounds = 0;
    const fresh = [];
    let tagsAdded = false;
    while (more && rounds < 8) {
      rounds += 1;
      const res = await sbGetPage(buildUrl(cursor), { timeoutMs: 12000 });
      if (mySeq !== seq) return;
      const arr = res.rows || [];
      more = arr.length > PAGE;
      const rawPage = arr.slice(0, PAGE);
      /* v4.23f: 옛 자동 사진 글 숨김 — 서버 필터를 못 쓴 경우에도 제목 패턴으로 한 번 더 거른다 */
      const pageRows = rawPage.filter(function (p) { return !(p && isAutoPhotoTitle(p.title)); });
      hiddenInList += rawPage.length - pageRows.length;
      /* 전체 개수는 첫 페이지의 값만 쓴다 — 커서(더 보기) 페이지의 content-range 는 남은 개수라서 덮어쓰면 1개처럼 보인다 */
      if (reset && rounds === 1) total = res.total;
      /* v4.23d: 이 페이지 카드들의 썸네일을 해석해 붙인다(정적 thumbMap 0ms · 없는 글만 소량 보충 조회, 실패해도 목록은 그대로) */
      try {
        const resolved = await resolvePostThumbs(pageRows);
        pageRows.forEach(function (p) {
          if (!p || !p.id) return;
          const t = resolved.get(String(p.id));
          if (t) p._thumb = t;
        });
      } catch (eT) { /* 썸네일을 못 풀어도 태그 타일로 목록은 그대로 보인다 */ }
      if (mySeq !== seq) return;
      pageRows.forEach(function (p) {
        if (p && p.id && !seen.has(p.id)) { seen.add(p.id); posts.push(p); fresh.push(p); }
        if (p && p.tag && tags.indexOf(p.tag) < 0) { tags.push(p.tag); tagsAdded = true; }
      });
      if (tagsAdded) renderChips();
      if (rawPage.length) cursor = { created_at: rawPage[rawPage.length - 1].created_at, id: rawPage[rawPage.length - 1].id };
      hasMore = more;
      loaded = true;
      /* 숨긴 글만 있던 페이지면 다음 페이지를 이어서 받아 빈 목록을 막는다 */
      if (pageRows.length || !more) break;
    }
    if (reset && tag === 'all' && posts.length) store.noteLatestPost(posts[0].created_at);
    if (reset) el.posts.innerHTML = '';
    if (fresh.length) el.posts.insertAdjacentHTML('beforeend', fresh.map(postCardHtml).join(''));
    renderPinned();
    renderList();
  } catch (e) {
    if (mySeq !== seq) return;
    if (reset && prev) { posts = prev.posts; seen = prev.seen; cursor = prev.cursor; hasMore = prev.hasMore; loaded = prev.loaded; total = prev.total; hiddenInList = prev.hidden; }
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
    if (total !== null && total !== undefined) {
      const shownTotal = Math.max(0, total - hiddenInList);
      right = label + ' ' + shownTotal + '개' + (hasMore ? ' · 지금 ' + posts.length + '개' : '');
    }
    else right = label + ' · 지금 ' + posts.length + '개';
  }
  link.setSubline({ left: '게시판', right: right });
}

export function debug() {
  return { tag: tag, count: posts.length, hasMore: hasMore, total: total, hidden: hiddenInList, loading: loading, ids: posts.map(function (p) { return p.id; }),
    thumbs: posts.map(function (p) { const t = p._thumb; return { id: String(p.id), tag: p.tag, source: t ? t.source : '', url: t ? t.url : '', count: t ? t.count : 0 }; }) };
}

/* ======================================================================
   v4.23c — 게시판 글쓰기 (0원 · DB 스키마 변경 0)
   - 게시판 탭 아래 가운데 리퀴드 유리 [+ 글쓰기] 알약을 누르면 새 글 쓰기 시트
   - 시트: 태그 선택 · 제목 · 내용 · [올리기] → board_posts 에 그대로 INSERT (title, body, author, tag)
   - 공지 권한: 닉네임이 정확히 '유기견TV' 또는 '내사바'(앞뒤 공백 제거)만 '공지' 태그가 보인다. 일반은 '공지' 없음
   - 게스트가 누르면 로그인 안내 (link.requestLogin) */
function myNickTrim() {
  try { return String(nicknameOf(authMachine.getContext()) || '').trim(); } catch (e) { return ''; }
}

export function canWriteNotice() {
  return NOTICE_ALLOWED_NICKS.indexOf(myNickTrim()) >= 0;
}

export function composeTags() {
  return canWriteNotice() ? ['공지'].concat(WRITE_TAGS) : WRITE_TAGS.slice();
}

function buildCompose() {
  if (composeEl) return;
  composeEl = document.createElement('section');
  composeEl.className = 'v4-overlay v4bw-overlay';
  composeEl.id = 'v4-board-compose';
  composeEl.setAttribute('role', 'dialog');
  composeEl.setAttribute('aria-modal', 'true');
  composeEl.setAttribute('aria-labelledby', 'v4bw-title');
  composeEl.innerHTML = [
    '<div class="v4-sheet v4bw-sheet" role="document">',
    '  <header class="v4bw-head">',
    '    <h2 class="v4-sheet-title" id="v4bw-title">새 글 쓰기</h2>',
    '    <button type="button" class="v4-overlay-close" data-bw="close" aria-label="닫기">×</button>',
    '  </header>',
    '  <form class="v4bw-form" id="v4bw-form" novalidate>',
    '    <p class="v4bw-label" id="v4bw-tag-label">태그 선택</p>',
    '    <div class="v4bw-tags" id="v4bw-tags" role="group" aria-labelledby="v4bw-tag-label"></div>',
    '    <label class="v4bw-field"><span>제목</span><input type="text" id="v4bw-title-input" maxlength="80" placeholder="제목을 적어 주세요" autocomplete="off" enterkeyhint="next"></label>',
    '    <label class="v4bw-field"><span>내용</span><textarea id="v4bw-body" rows="6" maxlength="5000" placeholder="내용을 적어 주세요"></textarea></label>',
    '    <p class="v4bw-err" id="v4bw-err" role="alert" hidden></p>',
    '    <div class="v4bw-actions">',
    '      <button type="button" class="v3-btn v3-tone-gray v3-btn-big v4bw-btn" data-bw="cancel">취소</button>',
    '      <button type="submit" class="v3-btn v3-tone-teal v3-btn-big v4bw-btn" id="v4bw-submit">올리기</button>',
    '    </div>',
    '  </form>',
    '</div>',
  ].join('\n');
  document.body.appendChild(composeEl);
  composeTagsEl = composeEl.querySelector('#v4bw-tags');
  composeTitleEl = composeEl.querySelector('#v4bw-title-input');
  composeBodyEl = composeEl.querySelector('#v4bw-body');
  composeErrEl = composeEl.querySelector('#v4bw-err');
  composeSubmitEl = composeEl.querySelector('#v4bw-submit');

  overlayManager.registerOverlay({
    id: 'bw', el: composeEl, dismissible: true, ttlMs: 10 * 60 * 1000,
    onClose: function () { composeBusy = false; composeErr = ''; setComposeErr(''); },
  });
  composeEl.addEventListener('click', function (e) {
    if (e.target === composeEl) { overlayManager.closeOverlay('bw', 'backdrop'); return; }
    const cl = e.target.closest('[data-bw]');
    if (cl) {
      overlayManager.closeOverlay('bw', cl.getAttribute('data-bw') === 'cancel' ? 'cancel' : 'close_button');
      return;
    }
    const tb = e.target.closest('[data-bw-tag]');
    if (tb) { selectComposeTag(tb.getAttribute('data-bw-tag') || DEFAULT_WRITE_TAG); return; }
  });
  composeEl.addEventListener('submit', function (e) {
    e.preventDefault();
    submitCompose();
  });
}

function setComposeErr(msg) {
  composeErr = msg || '';
  if (composeErrEl) { composeErrEl.textContent = composeErr; composeErrEl.hidden = !composeErr; }
}

function renderComposeTags() {
  if (!composeTagsEl) return;
  const tags = composeTags();
  if (tags.indexOf(composeTag) < 0) composeTag = DEFAULT_WRITE_TAG;
  composeTagsEl.innerHTML = tags.map(function (t) {
    const on = t === composeTag;
    return '<button type="button" class="v4bw-tag' + (t === '공지' ? ' is-notice' : '') + (on ? ' is-active' : '') + '" data-bw-tag="' + esc(t) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(t) + '</button>';
  }).join('');
}

function selectComposeTag(t) {
  const tags = composeTags();
  composeTag = tags.indexOf(t) >= 0 ? t : DEFAULT_WRITE_TAG;
  renderComposeTags();
  setComposeErr('');
}

export function isComposeOpen() {
  return !!(composeEl && overlayManager.getStack().indexOf('bw') >= 0);
}

export function openCompose() {
  if (authMachine.getState() !== 'LOGGED_IN') {
    link.requestLogin({ notice: '로그인하면 글을 쓸 수 있어요.' });
    return false;
  }
  buildCompose();
  composeTag = DEFAULT_WRITE_TAG;
  composeBusy = false;
  composeTitleEl.value = '';
  composeBodyEl.value = '';
  composeSubmitEl.disabled = false;
  composeSubmitEl.textContent = '올리기';
  setComposeErr('');
  renderComposeTags();
  overlayManager.openOverlay('bw');
  setTimeout(function () {
    try { composeTitleEl.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
  }, 60);
  return true;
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

async function submitCompose() {
  if (!composeEl || composeBusy) return;
  if (authMachine.getState() !== 'LOGGED_IN') {
    overlayManager.closeOverlay('bw', 'need_login');
    link.requestLogin({ notice: '로그인하면 글을 쓸 수 있어요.' });
    return;
  }
  const title = String(composeTitleEl.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const body = String(composeBodyEl.value || '').replace(/\r\n/g, '\n').trim().slice(0, 5000);
  if (!title) { setComposeErr('제목을 적어 주세요.'); try { composeTitleEl.focus(); } catch (e) { /* 무시 */ } return; }
  if (!body) { setComposeErr('내용을 적어 주세요.'); try { composeBodyEl.focus(); } catch (e) { /* 무시 */ } return; }
  const tags = composeTags();
  let newTag = tags.indexOf(composeTag) >= 0 ? composeTag : DEFAULT_WRITE_TAG;
  if (newTag === '공지' && !canWriteNotice()) newTag = DEFAULT_WRITE_TAG;   /* 이중 가드: 공지는 유기견TV·내사바만 */
  const who = myNickTrim() || '내사바';
  composeBusy = true; setComposeErr('');
  composeSubmitEl.disabled = true;
  composeSubmitEl.textContent = '올리는 중…';
  try {
    const row = { title: title, body: body, author: who, tag: newTag };
    const created = await sbInsert('board_posts', row);
    lastCompose = { ok: true, row: row, created: created || null };
    composeBusy = false;
    overlayManager.closeOverlay('bw', 'submitted');
    showToast('글을 올렸어요');
    await refreshAfterCompose(newTag);
  } catch (e) {
    composeBusy = false;
    if (composeSubmitEl) { composeSubmitEl.disabled = false; composeSubmitEl.textContent = '올리기'; }
    const st = (e && e.status) || 0;
    const code = (e && e.code) || '';
    lastCompose = { ok: false, status: st, code: code, error: String((e && e.message) || e) };
    setComposeErr((st === 401 || st === 403 || code === 'not_logged_in') ? '글을 올릴 권한이 없거나 로그인이 만료됐어요. 다시 로그인해 주세요.' : '글을 올리지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

async function refreshAfterCompose(newTag) {
  try { store.invalidatePosts(); } catch (e) { /* 무시 */ }
  store.loadNotices({ force: true }).then(function (arr) {
    pinned = (arr || []).slice(0, 3);
    renderPinned();
  }).catch(function () { /* 고정 공지는 없어도 됨 */ });
  if (tag !== 'all' && tag !== newTag) { tag = 'all'; renderChips(); }
  await loadPage(true);
}

export function debugCompose() {
  return {
    open: isComposeOpen(), tag: composeTag, tags: composeTags(), noticeAllowed: canWriteNotice(),
    busy: composeBusy, error: composeErr, last: lastCompose,
    fab: (function () { const f = root ? root.querySelector('#v4-board-write') : null; if (!f) return null; const r = f.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), cx: +((r.left + r.right) / 2).toFixed(1), bottom: +r.bottom.toFixed(1), hidden: f.hidden || getComputedStyle(f).display === 'none' }; })(),
  };
}
