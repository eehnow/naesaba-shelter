/* 내사바 v4 · m-v3 · 아이들 인스타 피드 카드 (홈 '내사바 친구들' · 아이들 탭 공용)
   - 큰 사진 + 방 배지 + 이름 + [♡ 좋아요 N] [댓글 N] [사진 올리기 +] + 한 줄 캡션
   - 댓글은 카드 안에서 바로 펼친다(인라인). 좋아요·댓글·사진 올리기는 yugidogtv-v2 공용 테이블.
   - 사진은 정적 WebP 썸네일(photoMap)만 쓴다. lazy-loading, IntersectionObserver 는 부모 뷰가 담당. */
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as feed from '../data/feed.js';
import { esc, roomLabel } from '../data/format.js';
import * as mediaViewer from './mediaViewer.js';
import * as mapSheet from './mapSheet.js';
import { likeHeartSvg } from './heart.js';
import * as share from './share.js';
import * as dogCrop from '../data/dogCrop.js';

const OPEN_CMT = new Set();     /* 지금 펼쳐 둔 댓글 카드 */
const CMT_ERR = new Map();      /* dogId → 오류 문구 */
const POSTING = new Set();
const PHOTO_BUSY = new Set();
const PHOTO_IDX = new Map();    /* dogId → 현재 사진 번호 */
const TOASTS = new Map();       /* dogId → 한 줄 안내 */
const MAX_PHOTO_BATCH = 10;     /* v4.23: 한 번에 올릴 수 있는 사진 최대 장수 */
/* v4.23d: 아이 댓글 삭제 확인 시트 ([취소] / [삭제]) — delcmt 1탭 즉시 삭제를 막고 반드시 확인을 거친다.
   overlayManager 에 'cmtdel' 오버레이로 등록해 뒤로가기(popstate)·Esc 닫기를 그대로 지원한다. */
let cmtDelEl = null;
let cmtDelTarget = null;   /* { dogId, cmtId, author, text } */
let cmtDelBusy = false;
let cmtDelErr = '';
let cmtDelRoot = null;     /* 확인 시트를 연 피드 패널 root — 삭제 뒤 그 카드만 다시 그린다 */
const HEART = likeHeartSvg(16);
const HEART_ON = likeHeartSvg(16);
const CMT_ICO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5c0 3.6-3.6 6.5-8 6.5-1 0-2-.15-2.9-.42L4.5 19.5l1.1-3.3C4.6 15 4 13.3 4 11.5 4 7.9 7.6 5 12 5s8 2.9 8 6.5Z"/></svg>';
const PAW_BIG = '<svg viewBox="0 0 24 24" width="46" height="46" fill="currentColor" aria-hidden="true"><ellipse cx="6.2" cy="9.4" rx="2.1" ry="2.7" transform="rotate(-18 6.2 9.4)"/><ellipse cx="10.2" cy="5.9" rx="2.1" ry="2.8"/><ellipse cx="14.6" cy="6.1" rx="2.1" ry="2.8"/><ellipse cx="18.2" cy="9.9" rx="2.1" ry="2.7" transform="rotate(18 18.2 9.9)"/><path d="M12.3 11.2c-3.1 0-5.9 2.6-5.9 5.6 0 2 1.6 3.4 3.5 3.4 1.1 0 1.7-.5 2.4-.5s1.3.5 2.4.5c1.9 0 3.5-1.4 3.5-3.4 0-3-2.8-5.6-5.9-5.6Z"/></svg>';

function dogName(d) { return String((d && d.name) || '아이'); }
/* v4.18(85번): 방 배지 — 배치도에 칸이 있는 방(R-B5 '견사(우) 17번' 등)이면 버튼(누르면 2D 배치도 그 칸으로 점프).
   배지 자체만 눌렀을 때만 열리도록 이름·아바타·카드와 떼어 별도 버튼으로 둔다(중첩 버튼 금지 · stopPropagation). */
export function roomBadge(d) {
  const rid = String((d && d.room_id) || '').trim();
  const r = roomLabel(rid);
  const gone = rid === 'adopted' || rid === 'star';
  const cls = 'v3-room-badge' + (gone ? ' is-gone' : (d && d.absent ? ' is-away' : ''));
  if (rid && !gone && mapSheet.hasCell(rid)) {
    return '<button type="button" class="' + cls + ' is-map" data-map-room="' + esc(rid) + '" aria-label="' + esc(r) + ' · 2D 배치도에서 보기">' + esc(r) + '</button>';
  }
  return '<span class="' + cls + '">' + esc(r) + '</span>';
}

/* 카드 한 장 HTML */
export function feedCardHtml(d, opts) {
  const o = opts || {};
  const id = String(d.id || '');
  const name = dogName(d);
  const photos = feed.photosOf(id);
  const idx = Math.min(Math.max(0, PHOTO_IDX.get(id) || 0), Math.max(0, photos.length - 1));
  const like = feed.likeOf(id);
  const cCount = feed.commentCount(id);
  const open = OPEN_CMT.has(id);
  /* v4.14(29번): 사진(큰 사진)을 누르면 아이 상세가 아니라 전체화면 미디어 뷰어(최신순 좌우 슬라이드)
     — 이름·프로필(헤더)을 누르면 그대로 아이 상세가 열린다. */
  const photoHtml = photos.length
    ? '<div class="v3-ig-photo" data-feed-act="open-photo" data-dog-id="' + esc(id) + '" role="button" tabindex="0" aria-label="' + esc(name) + ' 자세히 보기">' +
        '<img src="' + esc(photos[idx]) + '" alt="' + esc(name) + ' 사진" style="' + dogCrop.cropStyleAttr(id) + '" loading="' + (o.eager ? 'eager' : 'lazy') + '" decoding="async" draggable="false">' +
        (photos.length > 1 ? '<span class="v3-ig-count">' + (idx + 1) + ' / ' + photos.length + '</span>' +
          '<button type="button" class="v3-ig-nav l" data-feed-act="prev" data-dog-id="' + esc(id) + '" aria-label="이전 사진">‹</button>' +
          '<button type="button" class="v3-ig-nav r" data-feed-act="next" data-dog-id="' + esc(id) + '" aria-label="다음 사진">›</button>' : '') +
      '</div>'
    : '<div class="v3-ig-photo is-empty" data-feed-act="photo" data-dog-id="' + esc(id) + '" role="button" tabindex="0" aria-label="' + esc(name) + ' 첫 사진 올리기 · 사진 올리기">' +
        '<span class="v3-ig-paw" aria-hidden="true">' + PAW_BIG + '</span>' +
        '<span class="v3-ig-empty-name">' + esc(name) + '</span>' +
        '<span class="v3-ig-empty-sub">아직 사진이 없어요 · 첫 사진을 올려 주세요</span>' +
      '</div>';

  const cap = '<p class="v3-ig-cap"><b>' + esc(name) + '</b> · ' + esc(roomLabel(d.room_id)) +
    (d.memo ? ' · ' + esc(String(d.memo)) : '') +
    ' <span class="v3-ig-tags">#내사바친구들 #오늘의산책</span></p>';

  const toastTxt = TOASTS.get(id) || '';
  const avatarHtml = photos.length
    ? '<span class="v3-ig-av"><img src="' + esc(photos[0]) + '" alt="" style="' + dogCrop.cropStyleAttr(id) + '" loading="lazy" decoding="async"></span>'
    : '<span class="v3-ig-av is-initial">' + esc(name.slice(0, 1)) + '</span>';
  return '<article class="v3-ig-card" id="feedcard-' + esc(id) + '" data-card-id="' + esc(id) + '">' +
    '<header class="v3-ig-head">' +
      '<div class="v3-ig-who">' +
        '<button type="button" class="v3-ig-av-btn" data-feed-act="open" data-dog-id="' + esc(id) + '" aria-label="' + esc(name) + ' 자세히 보기">' + avatarHtml + '</button>' +
        '<span class="v3-ig-names">' +
          '<button type="button" class="v3-ig-name-btn" data-feed-act="open" data-dog-id="' + esc(id) + '" aria-label="' + esc(name) + ' 자세히 보기">' + esc(name) + '</button>' +
          roomBadge(d) +
        '</span>' +
      '</div>' +
      '<span class="v3-ig-date">' + esc(d.updated_at ? relDay(d.updated_at) : '') + '</span>' +
    '</header>' +
    photoHtml +
    '<div class="v3-ig-actions">' +
      '<button type="button" class="v3-pill v3-pill-like' + (like.me ? ' is-on' : '') + '" data-feed-act="like" data-dog-id="' + esc(id) + '" aria-pressed="' + (like.me ? 'true' : 'false') + '" aria-label="좋아요">' +
        (like.me ? HEART_ON : HEART) + '<span>좋아요</span><b data-like-n>' + like.n + '</b></button>' +
      '<button type="button" class="v3-pill v3-pill-cmt' + (open ? ' is-on' : '') + '" data-feed-act="comments" data-dog-id="' + esc(id) + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-label="댓글 보기">' +
        CMT_ICO + '<span>댓글</span><b data-cmt-n>' + cCount + '</b></button>' +
      share.shareButtonHtml({ cls: 'is-gold is-small v3-ig-share', attrs: 'data-feed-act="share" data-dog-id="' + esc(id) + '"', label: '공유', size: 14 }) +
      '<span class="v3-ig-spacer"></span>' +
      /* v4.18(83번): 튀는 빨간 버튼 → 좋아요·댓글과 어울리는 부드러운 파스텔 피치(v3.css 원본 톤) */
      '<button type="button" class="v3-btn v3-tone-peach v3-btn-sm v3-ig-add" data-feed-act="photo" data-dog-id="' + esc(id) + '">사진 올리기 +</button>' +
    '</div>' +
    '<input type="file" accept="image/*" multiple class="v3-sr-input" data-feed-photo="' + esc(id) + '" tabindex="-1" aria-hidden="true">' +
    '<div class="v3-ig-toast" data-ig-toast="' + esc(id) + '"' + (toastTxt ? '' : ' hidden') + ' role="status">' + esc(toastTxt) + '</div>' +
    '<div class="v3-ig-comments" data-comments="' + esc(id) + '"' + (open ? '' : ' hidden') + '>' + commentsInnerHtml(id) + '</div>' +
    cap +
  '</article>';
}

function relDay(iso) {
  const d = new Date(String(iso || ''));
  if (isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1, dd = d.getDate();
  const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
  return m + '월 ' + dd + '일 (' + wd + ')';
}

/* 댓글 블록 (카드 안쪽) */
export function commentsInnerHtml(dogId) {
  const id = String(dogId || '');
  const list = feed.commentsOf(id);
  let listHtml;
  /* v4.10 수정: feed.js 가 내보내지 않던 feed.loaded 를 가리켜 댓글이 영원히 '불러오는 중…'으로만 보이던 문제 → isLoaded() */
  if (!feed.isLoaded()) listHtml = '<p class="v3-cmt-note">' + esc(feed.feedError() || '댓글을 불러오는 중…') + '</p>';
  else if (!list.length) listHtml = '<p class="v3-cmt-note">첫 댓글을 남겨 보세요.</p>';
  else {
    listHtml = '<ul class="v3-cmt-list">' + list.map(function (c) {
      const mine = feed.canModifyComment(c);
      const cl = c.id ? feed.commentLikeOf('dog', c.id) : { n: 0, me: false };
      return '<li class="v3-cmt-item">' +
        '<div class="v3-cmt-line"><b>' + esc(c.author_name || '익명') + '</b> <span>' + esc(c.content || '') + '</span></div>' +
        '<span class="v3-cmt-time">' + esc(shortTime(c.created_at)) + '</span>' +
        (c.id ? '<button type="button" class="v4-like-btn v4-like-sm' + (cl.me ? ' is-on' : '') + '" data-feed-act="clike" data-dog-id="' + esc(id) + '" data-cmt-id="' + esc(c.id) + '" aria-pressed="' + (cl.me ? 'true' : 'false') + '" aria-label="댓글 좋아요">' + HEART + '<b>' + cl.n + '</b></button>' : '') +
        (mine ? '<button type="button" class="v3-cmt-del" data-feed-act="delcmt" data-dog-id="' + esc(id) + '" data-cmt-id="' + esc(c.id) + '" aria-label="댓글 지우기">×</button>' : '') +
      '</li>';
    }).join('') + '</ul>';
  }
  const err = CMT_ERR.get(id) || '';
  const state = authMachine.getState();
  let form;
  if (state === 'LOGGED_IN') {
    const busy = POSTING.has(id);
    form = '<form class="v3-cmt-form" data-feed-form="' + esc(id) + '" novalidate>' +
      '<input type="text" class="v3-cmt-input" data-cmt-input="' + esc(id) + '" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="' + esc((TOASTS.get('name:' + id) || '한마디 남기기…')) + '" aria-label="댓글 남기기">' +
      '<button type="submit" class="v3-btn v3-tone-mint v3-btn-sm"' + (busy ? ' disabled' : '') + '>' + (busy ? '남기는 중' : '남기기') + '</button>' +
      '</form>';
  } else if (state === 'NEEDS_REAUTH') {
    form = '<div class="v3-cmt-login"><span>로그인이 만료됐어요.</span><button type="button" class="v3-btn v3-tone-teal v3-btn-sm" data-feed-act="login">다시 로그인</button></div>';
  } else {
    form = '<div class="v3-cmt-login"><span>댓글을 남기려면 로그인해 주세요.</span><button type="button" class="v3-btn v3-tone-teal v3-btn-sm" data-feed-act="login">로그인</button></div>';
  }
  const errHtml = '<p class="v3-cmt-err"' + (err ? '' : ' hidden') + ' role="alert">' + esc(err) + '</p>';
  return listHtml + errHtml + form;
}

/* ---------- v4.23d: 아이 댓글 삭제 확인 시트 ---------- */
function ensureCmtDel() {
  if (cmtDelEl) return cmtDelEl;
  cmtDelEl = document.createElement('div');
  cmtDelEl.id = 'v4-cmt-del-confirm';
  cmtDelEl.className = 'v4-exit v4-del';
  cmtDelEl.hidden = true;
  cmtDelEl.setAttribute('aria-hidden', 'true');
  cmtDelEl.innerHTML = [
    '<div class="v4-exit-card" role="alertdialog" aria-modal="true" aria-labelledby="v4-cmt-del-title" aria-describedby="v4-cmt-del-desc">',
    '  <p class="v4-exit-badge">댓글 삭제</p>',
    '  <h2 class="v4-exit-title" id="v4-cmt-del-title">이 댓글을 삭제하시겠습니까?</h2>',
    '  <p class="v4-exit-desc" id="v4-cmt-del-desc">삭제한 댓글은 되돌릴 수 없어요.</p>',
    '  <p class="v4-cmt-del-preview" id="v4-cmt-del-preview" hidden></p>',
    '  <p class="v4-del-err" id="v4-cmt-del-err" role="alert" hidden></p>',
    '  <div class="v4-exit-actions">',
    '    <button type="button" class="v3-btn v3-tone-gray v3-btn-big v4-exit-btn" data-cdel="cancel">취소</button>',
    '    <button type="button" class="v3-btn v3-tone-red v3-btn-big v4-exit-btn" data-cdel="confirm">삭제</button>',
    '  </div>',
    '</div>',
  ].join('\n');
  document.body.appendChild(cmtDelEl);
  overlayManager.registerOverlay({
    id: 'cmtdel', el: cmtDelEl, dismissible: true, ttlMs: 2 * 60 * 1000,
    onOpen: function () { cmtDelEl.hidden = false; },
    onClose: function () {
      cmtDelEl.hidden = true;
      cmtDelEl.setAttribute('aria-hidden', 'true');
      cmtDelTarget = null; cmtDelBusy = false; cmtDelErr = ''; cmtDelRoot = null;
      const elErr = cmtDelEl.querySelector('#v4-cmt-del-err'); if (elErr) { elErr.textContent = ''; elErr.hidden = true; }
      const cb = cmtDelEl.querySelector('[data-cdel="confirm"]'); if (cb) { cb.disabled = false; cb.textContent = '삭제'; }
      const can = cmtDelEl.querySelector('[data-cdel="cancel"]'); if (can) can.disabled = false;
    },
  });
  cmtDelEl.addEventListener('click', function (e) {
    if (e.target === cmtDelEl) { overlayManager.closeOverlay('cmtdel', 'backdrop'); return; }
    const b = e.target.closest('[data-cdel]');
    if (!b) return;
    if (b.getAttribute('data-cdel') === 'confirm') performCmtDelete();
    else overlayManager.closeOverlay('cmtdel', 'cancel');
  });
  return cmtDelEl;
}

function openCmtDelConfirm(rootEl, dogId, cmtId) {
  const id = String(dogId || '');
  const cid = String(cmtId || '');
  if (!id || !cid) return false;
  const list = feed.commentsOf(id);
  let hit = null;
  for (let i = 0; i < list.length; i++) if (String(list[i].id) === cid) { hit = list[i]; break; }
  if (!hit) return false;   /* 이미 사라진 댓글이면 확인창 없이 무시 */
  ensureCmtDel();
  cmtDelTarget = { dogId: id, cmtId: cid, author: String(hit.author_name || '익명'), text: String(hit.content || '').replace(/\s+/g, ' ').trim() };
  cmtDelRoot = rootEl || null;
  cmtDelBusy = false; cmtDelErr = '';
  const pv = cmtDelEl.querySelector('#v4-cmt-del-preview');
  if (pv) { pv.textContent = cmtDelTarget.author + ' · ' + cmtDelTarget.text; pv.hidden = !cmtDelTarget.text; }
  const elErr = cmtDelEl.querySelector('#v4-cmt-del-err'); if (elErr) { elErr.textContent = ''; elErr.hidden = true; }
  const cb = cmtDelEl.querySelector('[data-cdel="confirm"]'); if (cb) { cb.disabled = false; cb.textContent = '삭제'; }
  const can = cmtDelEl.querySelector('[data-cdel="cancel"]'); if (can) can.disabled = false;
  overlayManager.openOverlay('cmtdel');
  setTimeout(function () { try { if (can) can.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }, 40);
  return true;
}

async function performCmtDelete() {
  if (cmtDelBusy || !cmtDelTarget) return;
  const t = cmtDelTarget;
  cmtDelBusy = true; cmtDelErr = '';
  const cb = cmtDelEl.querySelector('[data-cdel="confirm"]');
  const can = cmtDelEl.querySelector('[data-cdel="cancel"]');
  if (cb) { cb.disabled = true; cb.textContent = '삭제 중…'; }
  if (can) can.disabled = true;
  try {
    const ok = await feed.deleteComment(t.dogId, t.cmtId);
    if (ok === false) { const er = new Error('delete_failed'); throw er; }
    CMT_ERR.delete(t.dogId);
    cmtDelBusy = false;
    const r = cmtDelRoot;
    overlayManager.closeOverlay('cmtdel', 'deleted');
    if (r) refreshCard(r, t.dogId);
  } catch (err) {
    cmtDelBusy = false;
    if (cb) { cb.disabled = false; cb.textContent = '삭제'; }
    if (can) can.disabled = false;
    cmtDelErr = '댓글을 지우지 못했어요. 잠시 후 다시 시도해 주세요.';
    const elErr = cmtDelEl.querySelector('#v4-cmt-del-err');
    if (elErr) { elErr.textContent = cmtDelErr; elErr.hidden = false; }
  }
}

function shortTime(iso) {
  const d = new Date(String(iso || ''));
  if (isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금';
  if (min < 60) return min + '분 전';
  const hr = Math.floor(min / 60);
  if (hr < 24) return hr + '시간 전';
  return (d.getMonth() + 1) + '/' + d.getDate();
}

/* 카드 하나만 다시 그리기 (상태 반영) */
export function refreshCard(root, dogId) {
  if (!root) return;
  const id = String(dogId || '');
  const card = root.querySelector('[data-card-id="' + cssEsc(id) + '"]');
  if (!card) return;
  const like = feed.likeOf(id);
  const likeBtn = card.querySelector('[data-feed-act="like"]');
  if (likeBtn) {
    likeBtn.classList.toggle('is-on', like.me);
    likeBtn.setAttribute('aria-pressed', like.me ? 'true' : 'false');
    likeBtn.innerHTML = (like.me ? HEART_ON : HEART) + '<span>좋아요</span><b data-like-n>' + like.n + '</b>';
  }
  const cmtBtn = card.querySelector('[data-feed-act="comments"]');
  const open = OPEN_CMT.has(id);
  if (cmtBtn) {
    cmtBtn.classList.toggle('is-on', open);
    cmtBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const n = cmtBtn.querySelector('[data-cmt-n]');
    if (n) n.textContent = String(feed.commentCount(id));
  }
  const box = card.querySelector('[data-comments="' + cssEsc(id) + '"]');
  if (box) {
    const hadFocus = document.activeElement && box.contains(document.activeElement);
    const inp = box.querySelector('[data-cmt-input]');
    const typed = inp ? inp.value : '';
    box.hidden = !open;
    if (open) {
      box.innerHTML = commentsInnerHtml(id);
      const inp2 = box.querySelector('[data-cmt-input]');
      if (inp2 && typed && !POSTING.has(id)) inp2.value = typed;
    }
  }
  const toastEl = card.querySelector('[data-ig-toast]');
  if (toastEl) {
    const t = TOASTS.get(id) || '';
    toastEl.textContent = t; toastEl.hidden = !t;
  }
  /* 사진 영역 (사진 추가·넘기기 반영) */
  const d = card.__dog;
  if (d && card.__photoSig !== photoSig(id)) {
    card.__photoSig = photoSig(id);
    const oldP = card.querySelector('.v3-ig-photo');
    if (oldP) {
      const oldImg = oldP.querySelector('img');
      const wasEager = !!(oldImg && oldImg.getAttribute('loading') === 'eager');
      const html = feedCardHtml(d, { showComments: false, eager: wasEager });
      const wrap = document.createElement('div'); wrap.innerHTML = html;
      const newP = wrap.querySelector('.v3-ig-photo');
      if (newP) oldP.replaceWith(newP);
      const newAv = wrap.querySelector('.v3-ig-av');
      const oldAv = card.querySelector('.v3-ig-av');
      if (newAv && oldAv) oldAv.replaceWith(newAv);
    }
  }
  const n = card.querySelector('[data-cmt-n]'); if (n) n.textContent = String(feed.commentCount(id));
  /* v4.21: 공유 크롭(사진 위치·확대)을 카드 사진·아바타에 항상 같이 맞춘다 */
  const pimg = card.querySelector('.v3-ig-photo img');
  if (pimg) dogCrop.applyCropForDog(pimg, id);
  const aimg = card.querySelector('.v3-ig-av img');
  if (aimg) dogCrop.applyCropForDog(aimg, id);
}

/* v4.16(56번): 카드 사진 넘기기 — 다음/이전 버튼과 좌우 스와이프가 같은 함수를 쓴다 */
function stepPhoto(root, dogId, dir) {
  const id = String(dogId || '');
  const n = feed.photoCountOf(id);
  if (n < 2) return false;
  const cur = Math.min(Math.max(0, PHOTO_IDX.get(id) || 0), n - 1);
  PHOTO_IDX.set(id, (cur + dir + n) % n);
  refreshCard(root, id);
  return true;
}
let SWIPE = null;                 /* 지금 손가락으로 끌고 있는 카드 사진 */
let SWIPE_BLOCK_CLICK_UNTIL = 0;  /* 스와이프 뒤 따라오는 click 으로 크게보기가 열리지 않게 */
const SWIPE_MIN = 42;             /* 이만큼 이상 끌면 다음/이전 사진 */

function photoSig(id) { return feed.photosOf(id).join('|') + '@' + (PHOTO_IDX.get(id) || 0); }
function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }

export function setCardDog(root, dogId, dog) {
  const card = root && root.querySelector('[data-card-id="' + cssEsc(String(dogId)) + '"]');
  if (card) { card.__dog = dog; card.__photoSig = photoSig(String(dogId)); TOASTS.set('name:' + dogId, '한마디 남기기…'); }
}

export function refreshAll(root) {
  if (!root) return;
  Array.prototype.forEach.call(root.querySelectorAll('[data-card-id]'), function (card) {
    refreshCard(root, card.getAttribute('data-card-id'));
  });
}

export function openComments(dogId, on) {
  const id = String(dogId || '');
  if (on === false) OPEN_CMT.delete(id); else OPEN_CMT.add(id);
}

export function isCommentsOpen(dogId) { return OPEN_CMT.has(String(dogId)); }

function setToast(root, dogId, text, ms) {
  const id = String(dogId || '');
  TOASTS.set(id, text || '');
  const el = root && root.querySelector('[data-ig-toast="' + cssEsc(id) + '"]');
  if (el) { el.textContent = text || ''; el.hidden = !text; }
  if (text) setTimeout(function () { if (TOASTS.get(id) === text) setToast(root, id, ''); }, ms || 3200);
}

/* 피드 위임 핸들러 — 패널 루트마다 한 번 바인딩한다. */
export function bindFeed(root, opts) {
  if (!root || root.__feedBound) return;
  root.__feedBound = true;
  const o = opts || {};

  root.addEventListener('click', async function (e) {
    const btn = e.target.closest ? e.target.closest('[data-feed-act]') : null;
    if (!btn) return;
    const act = btn.getAttribute('data-feed-act');
    const id = btn.getAttribute('data-dog-id') || '';
    if (act === 'open') {
      if (o.openDog) o.openDog(id);
      return;
    }
    if (act === 'share') {
      /* v4.19(88번): 입양 홍보 공유 — 네이티브 공유창 → 미지원이면 링크 복사 + 토스트 */
      e.preventDefault();
      const card = root.querySelector('[data-card-id="' + cssEsc(id) + '"]');
      const d = card && card.__dog ? card.__dog : null;
      share.shareDog(id, d && d.name ? d.name : '아이', d && d.room_id ? d.room_id : '');
      return;
    }
    if (act === 'open-photo') {
      /* v4.16(56번): 방금 스와이프로 넘긴 뒤의 click 이면 상세를 열지 않는다 */
      if (Date.now() < SWIPE_BLOCK_CLICK_UNTIL) { e.preventDefault(); return; }
      /* v4.19 추가 지시(2026-12-28 00:46): 피드에서 아이 사진을 누르면 전체화면 뷰어가 아니라
         '아이 자세히'(풀폭 매거진형 89번) 상세로 이동한다. 전체화면 확대는 상세 안의 큰 사진을 눌렀을 때만. */
      if (o.openDog) o.openDog(id);
      return;
    }
    if (act === 'clike') {
      /* v4.14: 댓글 ♥ (comment_likes · comment_type 'dog') */
      e.preventDefault();
      const cid = btn.getAttribute('data-cmt-id') || '';
      if (!cid) return;
      if (authMachine.getState() !== 'LOGGED_IN') {
        setToast(root, id, '로그인하고 댓글에 하트를 눌러 주세요');
        if (o.requestLogin) o.requestLogin({ type: null, notice: '로그인하면 댓글에 하트를 누를 수 있어요.' });
        return;
      }
      try {
        const res = await feed.toggleCommentLike('dog', cid);
        refreshCard(root, id);
        if (res && res.ok === false && res.code === 'unavailable') setToast(root, id, '댓글 좋아요를 준비 중이에요. 잠시 후 다시 시도해 주세요.');
        else if (res && res.ok === false) setToast(root, id, '하트를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      } catch (err) {
        refreshCard(root, id);
        setToast(root, id, '하트를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
      return;
    }
    if (act === 'prev' || act === 'next') {
      e.preventDefault();
      e.stopPropagation();
      stepPhoto(root, id, act === 'next' ? 1 : -1);
      return;
    }
    if (act === 'like') {
      e.preventDefault();
      try {
        const res = await feed.toggleLike(id);
        refreshCard(root, id);
        if (o.onPulse) o.onPulse(btn);
        if (res && res.me && o.toast) o.toast('좋아요를 눌렀어요');
      } catch (err) {
        refreshCard(root, id);
        setToast(root, id, '좋아요를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
      return;
    }
    if (act === 'comments') {
      e.preventDefault();
      const willOpen = !isCommentsOpen(id);
      if (willOpen) openComments(id, true); else openComments(id, false);
      refreshCard(root, id);
      if (willOpen) {
        const inp = root.querySelector('[data-comments="' + cssEsc(id) + '"] [data-cmt-input]');
        if (inp) { try { inp.focus({ preventScroll: true }); } catch (er) {} }
        const card = root.querySelector('[data-card-id="' + cssEsc(id) + '"]');
        if (card && o.onExpand) o.onExpand(card);
      }
      return;
    }
    if (act === 'photo') {
      e.preventDefault();
      if (authMachine.getState() !== 'LOGGED_IN') {
        setToast(root, id, '로그인하고 사진을 올려 주세요');
        if (o.requestLogin) o.requestLogin({ type: null, notice: '사진을 올리려면 로그인해 주세요.' });
        return;
      }
      const inp = root.querySelector('input[data-feed-photo="' + cssEsc(id) + '"]');
      if (inp) { try { inp.value = ''; inp.click(); } catch (er) {} }
      return;
    }
    if (act === 'login') {
      if (o.requestLogin) o.requestLogin({ type: null, notice: '댓글을 남기려면 로그인해 주세요.' });
      return;
    }
    if (act === 'delcmt') {
      /* v4.23d: 1탭 즉시 삭제 금지 — 확인 시트([취소]/[삭제])를 거친 뒤에만 지운다 */
      e.preventDefault();
      const cid = btn.getAttribute('data-cmt-id') || '';
      if (!cid) return;
      openCmtDelConfirm(root, id, cid);
      return;
    }
  });

  root.addEventListener('change', async function (e) {
    const inp = e.target;
    if (!inp || !inp.matches || !inp.matches('input[data-feed-photo]')) return;
    const id = inp.getAttribute('data-feed-photo');
    /* v4.23: 여러 장 한꺼번에(최대 10장) — 한 장씩 순서대로 압축(1080px WebP)·업로드하고 진행 상황을 알려 준다 */
    const files = Array.prototype.slice.call(inp.files || []).filter(function (f) { return f && f.type && f.type.indexOf('image/') === 0; });
    try { inp.value = ''; } catch (er) {}
    if (!files.length) { setToast(root, id, '사진 파일을 골라 주세요'); return; }
    if (files.length > MAX_PHOTO_BATCH) { setToast(root, id, '사진은 한 번에 최대 10장까지 올릴 수 있어요', 3600); return; }
    if (PHOTO_BUSY.has(id)) return;
    if (authMachine.getState() !== 'LOGGED_IN') {
      setToast(root, id, '로그인하고 사진을 올려 주세요');
      return;
    }
    const card = root.querySelector('[data-card-id="' + cssEsc(id) + '"]');
    const dog = card && card.__dog ? card.__dog : { id: id, name: '' };
    const total = files.length;
    PHOTO_BUSY.add(id);
    let okN = 0;
    let needLogin = false;
    for (let i = 0; i < total; i++) {
      setToast(root, id, total > 1 ? ((i + 1) + ' / ' + total + '장 업로드 중…') : '사진을 올리는 중…', 60000);
      try {
        const res = await feed.uploadPhoto(dog, files[i], { skipEmit: true, skipBoardPost: i > 0 });
        if (res && res.ok) { okN++; PHOTO_IDX.set(id, 0); }
        else if (res && res.code === 'login') { needLogin = true; break; }
      } catch (err) { /* 이 장은 실패 — 남은 사진은 계속 올린다 */ }
    }
    PHOTO_BUSY.delete(id);
    if (okN > 0) {
      feed.notifyPhoto(id);
      if (total === 1) setToast(root, id, '사진을 올렸어요');
      else if (okN === total) setToast(root, id, '사진 ' + okN + '장을 올렸어요', 3600);
      else setToast(root, id, '사진 ' + okN + '장을 올렸어요 · ' + (total - okN) + '장은 올리지 못했어요', 4200);
      refreshCard(root, id);
      if (o.onPhoto) o.onPhoto(id, dog);
    } else if (needLogin) {
      setToast(root, id, '로그인하고 사진을 올려 주세요');
    } else {
      setToast(root, id, '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  });

  root.addEventListener('submit', async function (e) {
    const f = e.target.closest ? e.target.closest('form[data-feed-form]') : null;
    if (!f) return;
    e.preventDefault();
    const id = f.getAttribute('data-feed-form');
    const inp = f.querySelector('[data-cmt-input]');
    const text = inp ? String(inp.value || '').trim() : '';
    if (!text) { if (inp) { try { inp.focus(); } catch (er) {} } return; }
    if (POSTING.has(id)) return;
    POSTING.add(id); CMT_ERR.delete(id);
    refreshCard(root, id);
    const inp2 = root.querySelector('[data-comments="' + cssEsc(id) + '"] [data-cmt-input]');
    if (inp2) inp2.value = text;
    try {
      const res = await feed.addComment(id, text);
      if (res && res.ok) {
        CMT_ERR.delete(id);
        POSTING.delete(id);
        const card = root.querySelector('[data-card-id="' + cssEsc(id) + '"]');
        if (card) { /* 입력칸 비우기 */ }
        refreshCard(root, id);
        const fresh = root.querySelector('[data-comments="' + cssEsc(id) + '"] [data-cmt-input]');
        if (fresh) { fresh.value = ''; try { fresh.focus({ preventScroll: true }); } catch (er) {} }
        if (o.onComment) o.onComment(id);
        return;
      }
      POSTING.delete(id);
      const code = res && res.code;
      CMT_ERR.set(id, code === 'dup' ? '같은 댓글을 반복해서 남길 수 없어요.' : code === 'fast' ? '댓글을 너무 빨리 연달아 남겼어요. 잠시 후 다시 시도해 주세요.' : code === 'login' ? '로그인이 필요해요.' : '댓글을 남기지 못했어요.');
      refreshCard(root, id);
    } catch (err) {
      POSTING.delete(id);
      CMT_ERR.set(id, '댓글을 남기지 못했어요. 잠시 후 다시 시도해 주세요.');
      refreshCard(root, id);
    }
  });

  root.addEventListener('keydown', function (e) {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-feed-act="open"]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (o.openDog) o.openDog(t.getAttribute('data-dog-id') || '');
    } else if (t.matches('[data-feed-act="photo"]') && (e.key === 'Enter' || e.key === ' ')) {
      /* v4.23: 빈 사진 박스(data-feed-act="photo")는 키보드 Enter·Space 로도 사진 올리기 */
      if (!t.classList || !t.classList.contains('v3-ig-photo')) return;   /* 버튼은 브라우저 기본 클릭 */
      e.preventDefault();
      t.click();
    } else if (t.matches('[data-feed-act="open-photo"]') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      t.click();
    } else if (t.matches('[data-feed-act="open-photo"]') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      /* v4.16(56번): 사진 영역에 포커스가 있으면 ←/→ 로도 넘긴다 */
      e.preventDefault();
      stepPhoto(root, t.getAttribute('data-dog-id') || '', e.key === 'ArrowRight' ? 1 : -1);
    }
  });

  /* v4.16(56번): 카드 사진 좌우 터치 스와이프 — 손가락으로 끌면 사진이 따라 움직이고,
     42px 넘게 넘기면 다음/이전 사진으로 바뀐다. 세로 스크롤(axis y)은 건드리지 않는다. */
  root.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('button')) return;
    const photo = t.closest('.v3-ig-photo');
    if (!photo || photo.classList.contains('is-empty')) return;
    const id = photo.getAttribute('data-dog-id') || '';
    if (feed.photoCountOf(id) < 2) return;
    SWIPE = { id: id, pid: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, axis: '', moved: false, photo: photo, img: photo.querySelector('img') };
    try { photo.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
  });
  root.addEventListener('pointermove', function (e) {
    if (!SWIPE || e.pointerId !== SWIPE.pid) return;
    const dx = e.clientX - SWIPE.x, dy = e.clientY - SWIPE.y;
    if (!SWIPE.axis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      SWIPE.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (SWIPE.axis !== 'x') return;
    }
    if (SWIPE.axis !== 'x') return;
    SWIPE.dx = dx; SWIPE.moved = true;
    if (SWIPE.img) {
      /* v4.21: 크롭 확대(z)를 유지한 채 옆으로만 밀어 보여 준다 */
      const sc = dogCrop.getCrop(SWIPE.id).z;
      const scStr = (sc && Math.abs(sc - 1) > 0.001) ? ' scale(' + sc.toFixed(3) + ')' : '';
      SWIPE.img.style.transition = 'none';
      SWIPE.img.style.transform = 'translateX(' + dx + 'px)' + scStr;
    }
  });
  function swipeEnd(e) {
    if (!SWIPE || (e && e.pointerId !== SWIPE.pid)) return;
    const s = SWIPE; SWIPE = null;
    if (s.img) { s.img.style.transition = ''; dogCrop.applyCropForDog(s.img, s.id); }
    if (!s.moved) return;                     /* 그냥 탭이면 사진 영역의 click 이 아이 상세를 연다 */
    SWIPE_BLOCK_CLICK_UNTIL = Date.now() + 400;
    if (Math.abs(s.dx) >= SWIPE_MIN) stepPhoto(root, s.id, s.dx < 0 ? 1 : -1);
  }
  root.addEventListener('pointerup', swipeEnd);
  root.addEventListener('pointercancel', swipeEnd);

  /* v4.21: 아이 자세히에서 '사진 위치 맞추기' 완료 → 그 아이의 피드 카드 사진도 바로 다시 맞춘다 */
  window.addEventListener('v4:dogcrop', function (e) {
    if (!root || !document.body.contains(root)) return;
    const id = e && e.detail ? String(e.detail.dogId || '') : '';
    if (!id) return;
    const card = root.querySelector('[data-card-id="' + cssEsc(id) + '"]');
    if (!card) return;
    const pimg = card.querySelector('.v3-ig-photo img');
    if (pimg) dogCrop.applyCropForDog(pimg, id);
    const aimg = card.querySelector('.v3-ig-av img');
    if (aimg) dogCrop.applyCropForDog(aimg, id);
  });
}
