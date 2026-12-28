/* 내사바 v4 · m-v2 · 아이 상세 오버레이
   - 사진(원본 사진 1장 + 나머지는 썸네일) · 정보 · 대부·대모 지정(성별에 맞춰 대부/대모/대부·대모) · 입양 문의 · 한마디(dog_comments)
   - v4.21: 사진 영역 아래 '사진 위치 맞추기' — 인라인 크롭(드래그 X/Y · 핀치/± 1~3× · 기본값 · 취소/완료),
     공유 저장소 naesaba_v4_dog_crop_v1[dog_id] 에 저장되어 피드 카드·MY MINIROOM 아치 사진에도 자동 적용된다.
   - 대부·대모 중인 아이는 DB 스키마 변경 없이 로컬에만 저장한다: naesaba_v4_my_dog:<uid|guest> (키 이름 그대로)
       · owner 가 다르면 절대 읽지 않는다(guest 지정은 로그인 계정으로 넘어가지 않음)
   - v4.23(0원 · DB 스키마 변경 0):
       · 사진 한꺼번에 최대 10장(multiple) — 1080px WebP 순차 압축·업로드 + '3 / 10장 업로드 중…' 진행 표시
       · 사진 아래 한 줄 아이 정보(dogs.memo 기존 컬럼 · PATCH) — 견사 이름 옆, '1 / 1' 앞.
         빈 칸 = 투명 리퀴드 알약 '+ 아이 정보 추가' + 연필✎(연필촉 ↙ · 지우개 ↗), 채워지면 배경 없이 흰 글씨
         연필 탭 또는 0.4초 길게 누르기 → 수정 시트(placeholder '+ 아이 정보 추가' · 빈 커서 · 전체 선택 없음)
       · 하단 버튼 좌우 교체 — 왼쪽 '대부·대모', 오른쪽 '사진 올리기 +'
       · 대부·대모 다중 지정 — '대부·대모 지정' ↔ '대부·대모 중 (해제)' (store.js 배열 저장 · 예전 단일 값 자동 이전)
   - 댓글은 LOGGED_IN 일 때만 보낸다. GUEST 에게는 깔끔한 로그인 안내를 보여 주고,
     로그인하면 보던 이 상세를 다시 열어 준다(shell.requestLogin). */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as store from '../data/store.js';
import { sbGet, sbInsert, sbPatch } from '../api.js';
import { esc, roomLabel, dogStatus, zoneLines, fmtFull, relTime, fmtDateTime, nicknameOf, sponsorWordOf, dogSexRaw } from '../data/format.js';
import { dogThumb } from '../data/thumbMap.js';
import { BACK_SVG } from './cards.js';
import * as link from './link.js';
import * as feed from '../data/feed.js';
import * as mediaViewer from './mediaViewer.js';
import * as mapSheet from './mapSheet.js';
import { likeHeartSvg } from './heart.js';
import * as share from './share.js';
import * as exp from '../data/exp.js';
import * as dogCrop from '../data/dogCrop.js';

const detailCache = new Map();
let el = null;
let bodyEl = null;
let sheetEl = null;
let currentId = null;
let dog = null;
let detailSeq = 0;
let comments = [];
let commentsState = 'idle';     /* idle | loading | ok | error */
let commentsError = '';
let commentsSeq = 0;
let posting = false;
let composeErr = '';
let myMsg = '';
let photoBusy = false;        /* 사진 올리는 중 */
let photoMsg = '';            /* 사진 올리기 한 줄 안내 */
let photoMsgTimer = null;
/* v4.23: 사진 여러 장 한꺼번에(최대 10장) · 아이 한 줄 정보 수정 시트 */
const MAX_PHOTO_BATCH = 10;
const MEMO_PLACEHOLDER = '+ 아이 정보 추가';
let memoSheetEl = null;
let memoBusy = false;
let memoErr = '';
let memoPressTimer = null;
let memoPressStart = null;
let memoBlockClickUntil = 0;
let memoSwallowClick = false;
let memoSwallowTimer = null;
/* v4.15(40번): 사진 삭제(교체 없음 — 삭제 + 사진 올리기 +만) */
let photoDelConfirmEl = null;
let photoDelUrl = '';
let photoDelIdx = 0;
let photoDelBusy = false;
let photoDelErr = '';
/* v4.19(89번): 풀폭 매거진형 — 상단 4:3 좌우 스와이프 사진 */
let heroList = [];
let heroIdx = 0;
let heroDrag = null;
let heroBlockClickUntil = 0;
let likeBusy = false;
/* v4.21: 사진 위치 맞추기 — 공유 크롭 저장소(naesaba_v4_dog_crop_v1)를 여기서 편집한다.
   평소에는 사진 영역 아래 보조 텍스트 버튼 '사진 위치 맞추기' 하나뿐(떠 있는 ✥ 아이콘 0개). */
let cropEdit = { on: false, dogId: '', idx: 0, x: dogCrop.CROP_DEFAULT.x, y: dogCrop.CROP_DEFAULT.y, z: dogCrop.CROP_DEFAULT.z, prev: null };
const cropPtrs = new Map();
let cropDrag = null;
let cropPinch = null;
const CMT_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5c0 3.6-3.6 6.5-8 6.5-1 0-2-.15-2.9-.42L4.5 19.5l1.1-3.3C4.6 15 4 13.3 4 11.5 4 7.9 7.6 5 12 5s8 2.9 8 6.5Z"/></svg>';
const PIN_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s6.2-5.4 6.2-10.4A6.2 6.2 0 0 0 5.8 10.6C5.8 15.6 12 21 12 21Z"/><circle cx="12" cy="10.6" r="2.1"/></svg>';
/* v4.23: 연필 아이콘 — 연필촉(뾰족한 끝)은 왼쪽 아래(↙), 지우개 끝은 오른쪽 위(↗) */
const PENCIL_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.15-4.05L16.6 4.5a1.9 1.9 0 0 1 2.69 0l.21.21a1.9 1.9 0 0 1 0 2.69L8.05 18.85 4 20Z"/><path d="M14.7 6.4l2.9 2.9"/></svg>';

export function initDogDetail() {
  el = document.createElement('section');
  el.className = 'v4-overlay v2-detail-overlay';
  el.id = 'v2-dog-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'v2-dog-title');
  el.innerHTML =
    '<div class="v2-detail-sheet" role="document">' +
      '<header class="v2-detail-bar">' +
        '<button type="button" class="v2-icon-btn" data-close aria-label="닫기">' + BACK_SVG + '</button>' +
        '<span class="v2-detail-bar-title">아이 자세히</span>' +
        '<span class="v2-mag-roomslot" id="v2-dog-roomslot"></span>' +
      '</header>' +
      '<div class="v2-detail-body" id="v2-dog-detail-body"></div>' +
    '</div>';
  sheetEl = el.querySelector('.v2-detail-sheet');
  bodyEl = el.querySelector('#v2-dog-detail-body');

  /* v4.15(40번): 사진 삭제 확인창 — 삭제 버튼은 운영자(모든 사진)·본인 업로드 사진에만 보인다 */
  photoDelConfirmEl = document.createElement('div');
  photoDelConfirmEl.id = 'v4-photo-del-confirm';
  photoDelConfirmEl.className = 'v4-exit v4-del';
  photoDelConfirmEl.hidden = true;
  photoDelConfirmEl.setAttribute('aria-hidden', 'true');
  photoDelConfirmEl.innerHTML = [
    '<div class="v4-exit-card" role="alertdialog" aria-modal="true" aria-labelledby="v4-photo-del-title" aria-describedby="v4-photo-del-desc">',
    '  <p class="v4-exit-badge">사진 삭제</p>',
    '  <h2 class="v4-exit-title" id="v4-photo-del-title">이 사진을 삭제하시겠습니까?</h2>',
    '  <p class="v4-exit-desc" id="v4-photo-del-desc">삭제한 사진은 되돌릴 수 없어요.</p>',
    '  <p class="v4-del-err" id="v4-photo-del-err" role="alert" hidden></p>',
    '  <div class="v4-exit-actions">',
    '    <button type="button" class="v3-btn v3-tone-gray v3-btn-big v4-exit-btn" data-photodel="cancel">취소</button>',
    '    <button type="button" class="v3-btn v3-tone-red v3-btn-big v4-exit-btn" data-photodel="confirm">삭제</button>',
    '  </div>',
    '</div>',
  ].join('\n');
  el.appendChild(photoDelConfirmEl);

  /* v4.23: 아이 한 줄 정보(dogs.memo) 수정 시트 — 견사 이름 옆 알약·글씨(연필 ✎ / 0.4초 길게 누르기)로 연다 */
  memoSheetEl = document.createElement('div');
  memoSheetEl.id = 'v4-memo-sheet';
  memoSheetEl.className = 'v4-exit v4-memo-edit';
  memoSheetEl.hidden = true;
  memoSheetEl.setAttribute('aria-hidden', 'true');
  memoSheetEl.innerHTML = [
    '<div class="v4-exit-card v4-memo-card" role="dialog" aria-modal="true" aria-labelledby="v4-memo-title">',
    '  <p class="v4-exit-badge">아이 정보</p>',
    '  <h2 class="v4-exit-title" id="v4-memo-title">아이 한 줄 소개</h2>',
    '  <p class="v4-exit-desc" id="v4-memo-desc">구조지 · 나이 · 특징처럼 아이를 소개하는 한 줄을 적어 주세요.</p>',
    '  <input type="text" id="v4-memo-input" class="v4-memo-input" maxlength="60" placeholder="+ 아이 정보 추가" autocomplete="off" enterkeyhint="done" aria-label="아이 정보 한 줄">',
    '  <p class="v4-del-err" id="v4-memo-err" role="alert" hidden></p>',
    '  <div class="v4-exit-actions">',
    '    <button type="button" class="v3-btn v3-tone-gray v3-btn-big v4-exit-btn" data-memo="cancel">취소</button>',
    '    <button type="button" class="v3-btn v3-tone-teal v3-btn-big v4-exit-btn" data-memo="save">저장</button>',
    '  </div>',
    '</div>',
  ].join('\n');
  el.appendChild(memoSheetEl);

  overlayManager.registerOverlay({
    id: 'dog',
    el: el,
    dismissible: true,
    ttlMs: 10 * 60 * 1000,
    onClose: function () { try { mediaViewer.close(); } catch (e0) { /* 무시 */ } currentId = null; dog = null; comments = []; commentsState = 'idle'; posting = false; composeErr = ''; photoBusy = false; photoMsg = ''; clearTimeout(photoMsgTimer); photoMsgTimer = null; closePhotoDelConfirm(); closeMemoEdit(); heroList = []; heroIdx = 0; heroDrag = null; likeBusy = false; resetCropEdit(); },
  });

  el.addEventListener('click', function (e) {
    /* v4.23: 0.4초 길게 누르기로 시트가 열린 직후 올라오는 click 이 시트·배경을 잘못 누르지 않게 한 번 삼킨다 */
    if (memoSwallowClick) {
      memoSwallowClick = false; clearTimeout(memoSwallowTimer); memoSwallowTimer = null;
      e.preventDefault(); e.stopPropagation();
      return;
    }
    if (e.target === el) { overlayManager.closeOverlay('dog', 'backdrop'); return; }
    const pdb = e.target.closest('[data-photodel]');
    if (pdb) {
      if (pdb.getAttribute('data-photodel') === 'confirm') performPhotoDelete();
      else closePhotoDelConfirm();
      return;
    }
    if (photoDelConfirmEl && !photoDelConfirmEl.hidden && e.target === photoDelConfirmEl) { closePhotoDelConfirm(); return; }
    /* v4.23: 아이 정보 수정 시트 (저장·취소·배경 탭) */
    const mbtn = e.target.closest('[data-memo]');
    if (mbtn) {
      if (mbtn.getAttribute('data-memo') === 'save') saveMemoEdit();
      else closeMemoEdit();
      return;
    }
    if (memoSheetEl && !memoSheetEl.hidden && e.target === memoSheetEl) { closeMemoEdit(); return; }
    if (e.target.closest('[data-close]')) { overlayManager.closeOverlay('dog', 'close_button'); return; }
    /* v4.19(89번): 풀폭 사진 탭 → 전체화면 확대 (스와이프 직후의 click · v4.21 사진 위치 맞추기 중에는 무시) */
    if (e.target.closest && e.target.closest('.v2-mag-hero') && !e.target.closest('button')) {
      if (cropEdit.on) return;
      if (e.target.closest('[data-memo-wrap]')) return;   /* v4.23: 한 줄 정보 칸은 사진 크게보기 아님(v4.23c: 알약 전체가 memo-edit 버튼) */
      if (Date.now() < heroBlockClickUntil || Date.now() < memoBlockClickUntil) return;
      openPhotoViewer(heroIdx);
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'mydog') { toggleMyDog(); }
    else if (act === 'share') { requestShare(); }
    else if (act === 'like') { toggleDogLike(); }
    else if (act === 'comments') { jumpToComments(); }
    else if (act === 'photo-prev') { stepHero(-1); }
    else if (act === 'photo-next') { stepHero(1); }
    else if (act === 'login') { link.requestLogin({ type: 'dog', id: currentId, notice: btn.dataset.notice || '' }); }
    else if (act === 'detail-retry') { dog = null; renderLoading(); loadDetail(); }
    else if (act === 'comments-retry') { loadComments(); }
    else if (act === 'comment-submit') { submitComment(); }
    else if (act === 'photo-add') { requestPhotoAdd(); }
    else if (act === 'photo-view') { openPhotoViewer(parseInt(btn.getAttribute('data-photo-idx'), 10) || 0); }
    else if (act === 'photo-del') { openPhotoDelConfirm(parseInt(btn.getAttribute('data-photo-idx'), 10) || 0); }
    else if (act === 'comment-like') { onCommentLike(btn.getAttribute('data-cmt-id') || ''); }
    /* v4.21: 아이 자세히 사진 위치 맞추기 (인라인 크롭) */
    else if (act === 'crop-open') { startCropEdit(); }
    else if (act === 'crop-zin') { cropZoomEdit(1.15); }
    else if (act === 'crop-zout') { cropZoomEdit(1 / 1.15); }
    else if (act === 'crop-reset') { cropResetDefault(); }
    else if (act === 'crop-cancel') { finishCropEdit(false); }
    else if (act === 'crop-done') { finishCropEdit(true); }
    /* v4.23: 한 줄 아이 정보 수정 (연필 ✎ 탭) */
    else if (act === 'memo-edit') { openMemoEdit(); }
  });
  el.addEventListener('change', function (e) {
    const inp = e.target;
    if (!inp || !inp.matches || !inp.matches('input[data-detail-photo]')) return;
    const files = Array.prototype.slice.call(inp.files || []);
    try { inp.value = ''; } catch (er) { /* 무시 */ }
    if (files.length) uploadDetailPhotos(files);
  });
  el.addEventListener('submit', function (e) {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    if (f.dataset.form === 'dog') submitComment();
  });
  el.addEventListener('keydown', function (e) {
    if (photoDelConfirmEl && !photoDelConfirmEl.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePhotoDelConfirm(); return; }
    }
    /* v4.23: 아이 정보 수정 시트 — Esc 닫기 · Enter 저장(한글 조합 중 Enter 는 무시) */
    if (memoSheetEl && !memoSheetEl.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMemoEdit(); return; }
      if (e.key === 'Enter' && e.target && e.target.id === 'v4-memo-input' && !e.isComposing) { e.preventDefault(); saveMemoEdit(); return; }
    }
    if (cropEdit.on && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finishCropEdit(false); return; }
    const inHero = e.target && e.target.closest && e.target.closest('[data-mag-hero]');
    if (inHero && !cropEdit.on) {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { e.preventDefault(); openPhotoViewer(heroIdx); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepHero(-1); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepHero(1); return; }
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target && e.target.id === 'v2-dog-comment-input') {
      e.preventDefault();
      submitComment();
    }
  });
  /* v4.19(89번): 상단 4:3 사진 좌우 터치 스와이프 */
  el.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (cropEdit.on) return;   /* v4.21: 사진 위치 맞추기 중에는 사진 넘기기 대신 크롭 드래그 */
    const hero = e.target && e.target.closest ? e.target.closest('[data-mag-hero]') : null;
    if (!hero) return;
    if (e.target.closest('button')) return;
    /* v4.23: 한 줄 아이 정보 — v4.23c부터 알약(+ · 글씨 · 연필 ✎) 전체가 한 버튼이라 화면에선 tap · 키보드 Enter/Space · 0.4초 길게 누르기 모두 열린다 */
    if (e.target.closest && e.target.closest('[data-memo-wrap]')) return;   /* 한 줄 정보 버튼 길게 누르기와 사진 넘기기 스와이프가 겹치지 않게 */
    if (!heroList || heroList.length < 2) return;
    heroDrag = { hero: hero, track: hero.querySelector('[data-mag-track]'), pid: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, axis: '', moved: false };
    try { hero.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
  });
  el.addEventListener('pointermove', function (e) {
    if (!heroDrag || e.pointerId !== heroDrag.pid) return;
    const dx = e.clientX - heroDrag.x, dy = e.clientY - heroDrag.y;
    if (!heroDrag.axis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      heroDrag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (heroDrag.axis !== 'x') return;
    heroDrag.dx = dx; heroDrag.moved = true;
    if (heroDrag.track) {
      heroDrag.track.style.transition = 'none';
      heroDrag.track.style.transform = 'translateX(calc(' + (-heroIdx * 100) + '% + ' + dx + 'px))';
    }
  });
  function heroDragEnd(e) {
    if (!heroDrag || (e && e.pointerId !== heroDrag.pid)) return;
    const s = heroDrag; heroDrag = null;
    if (s.track) s.track.style.transition = '';
    if (!s.moved) { applyHero(); return; }
    heroBlockClickUntil = Date.now() + 380;
    if (Math.abs(s.dx) >= 44) stepHero(s.dx < 0 ? 1 : -1);
    else applyHero();
  }
  el.addEventListener('pointerup', heroDragEnd);
  el.addEventListener('pointercancel', heroDragEnd);
  /* v4.21: 사진 위치 맞추기 — 사진 영역 위에서 한 손가락 드래그(X/Y) · 두 손가락 핀치(1~3×) */
  el.addEventListener('pointerdown', onCropPointerDown);
  el.addEventListener('pointermove', onCropPointerMove);
  el.addEventListener('pointerup', onCropPointerUp);
  el.addEventListener('pointercancel', onCropPointerUp);
  /* v4.23: 한 줄 아이 정보 — 연필(✎)은 click, 알약·글씨는 0.4초 길게 누르기로 수정 시트를 연다 */
  el.addEventListener('pointerdown', onMemoPointerDown);
  el.addEventListener('pointermove', onMemoPointerMove);
  el.addEventListener('pointerup', onMemoPointerEnd);
  el.addEventListener('pointercancel', onMemoPointerEnd);
  /* 모바일 길게 누르기(contextmenu)로 정보 칸이 막히지 않게 */
  el.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.closest && e.target.closest('[data-memo-wrap]')) e.preventDefault();
  });
  /* v4.15(40번): 피드 카드·전체화면 뷰어에서 사진이 지워지면 열려 있는 상세의 사진 목록도 바로 맞춘다 */
  window.addEventListener('v4:feed', function (e) {
    const what = e && e.detail && e.detail.what;
    if (!what || !currentId) return;
    if (what === 'like:' + currentId) { syncMagCounts(); return; }
    if (what === 'photo-del:' + currentId || what === 'photo:' + currentId) {
      if (photoBusy) return;   /* v4.23: 여러 장 올리는 중간에는 직접 반영 — 끝난 뒤 한 번만 다시 읽는다 */
      if (overlayManager.getStack().indexOf('dog') >= 0) loadDetail();
    }
  });
}

export function open(dogId) {
  const id = String(dogId || '');
  if (!id) return;
  resetCropEdit();
  closeMemoEdit();
  currentId = id;
  myMsg = ''; composeErr = ''; posting = false;
  photoBusy = false; photoMsg = ''; clearTimeout(photoMsgTimer); photoMsgTimer = null;
  comments = []; commentsState = 'loading'; commentsError = '';
  heroIdx = 0; heroList = []; heroDrag = null; likeBusy = false;
  const hit = detailCache.get(id);
  dog = (hit && (Date.now() - hit.ts < 60000)) ? hit.dog : null;
  if (dog) renderAll(); else renderLoading();
  overlayManager.openOverlay('dog');
  try { sheetEl.scrollTop = 0; } catch (e) { /* 무시 */ }
  loadComments();
  /* 댓글 ♥ 카운트(comment_likes)는 피드 캐시(feed.load) 에 있다 — 아직 없으면 한 번 불러온다 */
  if (!feed.isLoaded()) feed.load().then(function () { if (dog && commentsState === 'ok') renderComments(); }).catch(function () {});
  if (!dog) loadDetail();
}

export function close() { overlayManager.closeOverlay('dog', 'closed'); }
export function isOpen() { return overlayManager.getStack().indexOf('dog') >= 0; }

export function onAuthChange(state, ctx) {
  if (!currentId || !dog) return;
  if (overlayManager.getStack().indexOf('dog') < 0) return;
  renderComments();
}

function photosOf(d) {
  let p = d && d.photos;
  if (typeof p === 'string') {
    try { p = JSON.parse(p); } catch (e) { p = p ? [p] : []; }
  }
  if (!Array.isArray(p)) return [];
  return p.filter(function (u) { return typeof u === 'string' && u; });
}

function loadingHtml() {
  const lite = store.peekDogLite(currentId);
  const name = lite ? esc(lite.name) : '아이';
  return '<div class="v2-detail-loading"><div class="v4-spinner" aria-hidden="true"></div><p>' + name + ' 정보를 불러오는 중…</p></div>';
}

function renderLoading() { bodyEl.innerHTML = loadingHtml(); }

function renderAll() {
  if (!dog) return;
  const top = sheetEl ? sheetEl.scrollTop : 0;
  resetCropEdit();
  heroList = heroPhotosOf(dog);
  if (heroIdx >= heroList.length) heroIdx = 0; else if (heroIdx < 0) heroIdx = 0;
  bodyEl.innerHTML = profileHtml(dog) + commentsSectionHtml();
  syncRoomChip(dog);
  applyHeroCrops();
  if (sheetEl) { try { sheetEl.scrollTop = top; } catch (e) { /* 무시 */ } }
}

/* v4.18(85번): 방 배지 — 배치도에 칸이 있는 방이면 버튼(누르면 2D 배치도 그 칸으로 점프) */
function roomBadgeHtml(roomId) {
  const rid = String(roomId || '').trim();
  const r = roomLabel(rid);
  if (rid && mapSheet.hasCell(rid)) {
    return '<button type="button" class="v3-room-badge is-map v4-room-jump" data-map-room="' + esc(rid) + '" aria-label="' + esc(r) + ' · 2D 배치도에서 보기">' + esc(r) + '</button>';
  }
  return '<span class="v3-room-badge v4-room-jump">' + esc(r) + '</span>';
}

/* ---------- 프로필 (v4.19 · 89번 ② 풀폭 매거진형) ----------
   상단 여백 없는 풀폭 4:3 좌우 스와이프 사진(1/N 배지 · 탭=전체화면 · 우상단 황금 공유 · 좌하단 이름+방 위치)
   → 사진 바로 아래 좋아요(에메랄드 하트) · 댓글 · 입양 공유(황금) 1줄 → 댓글 섹션(첫 화면) → 하단 사진 올리기 + · 대부·대모.
   상태(보호 중) · 기록 갱신 · 등록 번호 표(4줄)는 통째로 뺐다. 방 위치 칩(상단 바 우측)만 2D 배치도로 점프한다. */
function heroPhotosOf(d) {
  return feed.orderedPhotosForDetail(d.id, photosOf(d));
}

function roomChipHtml(roomId, extraCls) {
  const rid = String(roomId || '').trim();
  const r = roomLabel(rid);
  const cls = 'v3-room-badge' + (extraCls ? ' ' + extraCls : '');
  if (rid && mapSheet.hasCell(rid)) {
    return '<button type="button" class="' + cls + ' is-map v4-room-jump" data-map-room="' + esc(rid) + '" aria-label="' + esc(r) + ' · 배치도에서 보기">' + PIN_SVG + '<span>' + esc(r) + '</span></button>';
  }
  return '<span class="' + cls + ' v4-room-jump">' + PIN_SVG + '<span>' + esc(r) + '</span></span>';
}

function syncRoomChip(d) {
  const slot = el ? el.querySelector('#v2-dog-roomslot') : null;
  if (!slot) return;
  const d0 = d || dog;
  slot.innerHTML = d0 ? roomChipHtml(d0.room_id, 'v2-mag-roomchip') : '';
}

/* v4.23: 사진 아래 견사 이름 옆 한 줄 아이 정보(dogs.memo) —
   비었을 땐 투명 리퀴드 알약 '+ 아이 정보 추가' + 연필 ✎, 채워지면 배경 없이 흰 글씨 + 연필 ✎
   v4.23c: 알약(+) · 글씨 · 패딩 · 연필 ✎ 전체가 하나의 <button> 터치 영역 — 한 번 탭이면 바로 수정 시트 */
function memoHtml(d) {
  const memo = String((d && d.memo) || '').trim();
  const empty = !memo;
  const label = empty ? '아이 정보 추가' : '아이 정보 수정';
  return '<button type="button" class="v2-mag-memo' + (empty ? ' is-empty' : ' is-filled') + '" data-memo-wrap="1" data-action="memo-edit" aria-label="' + esc(label) + '" title="' + esc(label) + '">' +
      '<span class="v2-mag-memo-text" data-memo-text="1">' + esc(empty ? MEMO_PLACEHOLDER : memo) + '</span>' +
      '<span class="v2-mag-memo-pen" aria-hidden="true">' + PENCIL_SVG + '</span>' +
    '</button>';
}

function heroHtml(d, name, photoList) {
  const room = roomLabel(d.room_id);
  /* v4.20: 사진 우상단 공유 버튼 제거 — 아래 줄 [좋아요] [댓글] [입양 공유] 1개만 남긴다 */
  if (!photoList.length) {
    return '<div class="v2-mag-hero is-initial" style="background:' + tintOfDog(d.id) + '" data-mag-hero role="button" tabindex="0" aria-label="' + esc(name) + ' · 아직 사진이 없어요">' +
      '<span class="v2-hero-initial" aria-hidden="true">' + esc(name.slice(0, 1)) + '</span>' +
      '<span class="v2-mag-shade" aria-hidden="true"></span>' +
      '<div class="v2-mag-who">' +
        '<strong class="v2-mag-name" id="v2-dog-title">' + esc(name) + '</strong>' +
        '<div class="v2-mag-strip">' +
          '<span class="v2-mag-room">' + esc(room) + '</span>' +
          memoHtml(d) +
        '</div>' +
      '</div>' +
    '</div>';
  }
  const slides = photoList.map(function (src, i) {
    return '<div class="v2-mag-slide" data-mag-slide="' + i + '">' +
      '<img src="' + esc(src) + '" alt="' + esc(name) + ' 사진 ' + (i + 1) + '" style="' + dogCrop.cropStyleAttr(d.id) + '" draggable="false" decoding="async" loading="' + (i === 0 ? 'eager' : 'lazy') + '">' +
    '</div>';
  }).join('');
  const dots = photoList.length > 1
    ? '<span class="v2-mag-dots" aria-hidden="true">' + photoList.map(function (_, i) { return '<i class="' + (i === heroIdx ? 'on' : '') + '"></i>'; }).join('') + '</span>'
    : '';
  const nav = photoList.length > 1
    ? '<button type="button" class="v2-mag-nav l" data-action="photo-prev" aria-label="이전 사진">‹</button>' +
      '<button type="button" class="v2-mag-nav r" data-action="photo-next" aria-label="다음 사진">›</button>'
    : '';
  /* v4.23: 사진 아래 한 줄 — [견사 이름] [한 줄 아이 정보 ✎] …… [1 / 1] 이 한 줄에 세로 가운데 정렬 */
  return '<div class="v2-mag-hero" data-mag-hero role="button" tabindex="0" aria-label="' + esc(name) + ' 사진 ' + (heroIdx + 1) + ' / ' + photoList.length + ' · 누르면 크게 보기 · 좌우로 넘겨 보세요">' +
    '<div class="v2-mag-track" data-mag-track style="transform:translateX(' + (-heroIdx * 100) + '%)">' + slides + '</div>' +
    '<span class="v2-mag-shade" aria-hidden="true"></span>' +
    '<div class="v2-mag-who">' +
      '<strong class="v2-mag-name" id="v2-dog-title">' + esc(name) + '</strong>' +
      '<div class="v2-mag-strip">' +
        '<span class="v2-mag-room">' + esc(room) + '</span>' +
        memoHtml(d) +
        '<span class="v2-mag-count" data-mag-count>' + (heroIdx + 1) + ' / ' + photoList.length + '</span>' +
      '</div>' +
    '</div>' +
    dots + nav +
  '</div>';
}

function actionRowHtml(d) {
  const like = feed.likeOf(d.id);
  const cmtN = (commentsState === 'ok') ? comments.length : feed.commentCount(d.id);
  return '<div class="v2-mag-actions">' +
    '<button type="button" class="v4-like-btn v4-like-post v2-mag-like' + (like.me ? ' is-on' : '') + '" data-action="like" aria-pressed="' + (like.me ? 'true' : 'false') + '" aria-label="' + esc(String(d.name || '아이')) + ' 좋아요">' +
      likeHeartSvg(18) + '<span>좋아요</span><b data-mag-like-n>' + like.n + '</b></button>' +
    '<button type="button" class="v3-pill v3-pill-cmt v2-mag-cmt" data-action="comments" aria-label="댓글 보기">' +
      CMT_ICON + '<span>댓글</span><b data-mag-cmt-n>' + cmtN + '</b></button>' +
    share.shareButtonHtml({ cls: 'is-gold is-big v2-mag-share2', attrs: 'data-action="share"', label: '입양 공유', size: 17, aria: String(d.name || '아이') + ' 입양 홍보 공유' }) +
  '</div>';
}

function profileHtml(d) {
  const name = String(d.name || '이름 없음');
  return '<div class="v2-dog-profile v2-mag">' +
    heroHtml(d, name, heroList) +
    (heroList.length ? photoToolsHtml(d) : '') +
    actionRowHtml(d) +
  '</div>';
}

/* v4.21: 사진 영역 바로 아래 — 깔끔한 보조 텍스트 버튼 '사진 위치 맞추기' + 인라인 크롭 바(평소 숨김) */
function photoToolsHtml(d) {
  const name = String(d.name || '아이');
  return '<div class="v2-mag-phototools" id="v2-dog-phototools">' +
    '<button type="button" class="v2-mag-crop-open" data-action="crop-open" aria-label="' + esc(name) + ' 사진 위치 맞추기">사진 위치 맞추기</button>' +
  '</div>' +
  '<div class="v2-mag-cropbar" id="v2-dog-cropbar" hidden>' +
    '<p class="v2-mag-crop-hint">사진을 끌어 얼굴을 가운데로 맞추고, 두 손가락이나 +/− 로 크기를 조절하세요.</p>' +
    '<div class="v2-mag-crop-ctrls">' +
      '<button type="button" class="v2-mag-crop-z" data-action="crop-zout" aria-label="사진 축소">−</button>' +
      '<span class="v2-mag-crop-zval" id="v2-dog-crop-zval">1×</span>' +
      '<button type="button" class="v2-mag-crop-z" data-action="crop-zin" aria-label="사진 확대">+</button>' +
      '<span class="v2-mag-crop-sp" aria-hidden="true"></span>' +
      '<button type="button" class="v3-btn v3-tone-gray v3-btn-sm v2-mag-crop-btn" data-action="crop-reset">기본값</button>' +
      '<button type="button" class="v3-btn v3-tone-gray v3-btn-sm v2-mag-crop-btn" data-action="crop-cancel">취소</button>' +
      '<button type="button" class="v3-btn v3-tone-teal v3-btn-sm v2-mag-crop-btn" data-action="crop-done">완료</button>' +
    '</div>' +
  '</div>';
}

/* v4.19(89번): 하단 — v4.23: 왼쪽 대부·대모(다중) · 오른쪽 사진 올리기 +(파스텔 피치 · 엄지 편한 오른쪽) */
function bottomActionsHtml(d) {
  const owner = store.ownerKey();
  const mineList = store.getMyDogs(owner);
  const isMine = mineList.some(function (m) { return String(m.dogId) === String(d.id); });
  const loggedIn = authMachine.getState() === 'LOGGED_IN';
  const word = sponsorWordOf(d);
  /* v4.23: 단일 '바꾸기' 없음 — 대부·대모 지정 ↔ 대부·대모 중 (해제), 여러 아이 함께 지정 가능 */
  const btnLabel = isMine ? '대부·대모 중 (해제)' : '대부·대모 지정';
  let mineHint;
  if (isMine) mineHint = '지금 내 ' + word + ' 중인 아이예요. 내 정보에서 빠르게 볼 수 있어요.';
  else if (mineList.length) mineHint = '지금 ' + mineList.length + '마리와 인연을 맺고 있어요. 이 아이도 함께 ' + word + '로 지정할 수 있어요.';
  else mineHint = '지정하면 내 정보에서 이 아이를 빠르게 볼 수 있어요.';
  if (!loggedIn) mineHint += ' 로그인 전에는 이 기기에만 저장돼요.';
  const msg = myMsg || '';
  return '<div class="v2-mag-bottom">' +
    '<button type="button" class="v3-btn v3-tone-teal v3-btn-big v2-mydog-btn" data-action="mydog" aria-pressed="' + (isMine ? 'true' : 'false') + '">' + esc(btnLabel) + '</button>' +
    '<button type="button" class="v3-btn v3-tone-peach v3-btn-big v2-photo-add" data-action="photo-add"' + (photoBusy ? ' disabled' : '') + '>' + (photoBusy ? '사진 올리는 중…' : '사진 올리기 +') + '</button>' +
    '<input type="file" accept="image/*" multiple class="v3-sr-input" data-detail-photo tabindex="-1" aria-hidden="true">' +
  '</div>' +
  '<p class="v2-photo-msg" data-detail-photo-msg role="status"' + (photoMsg ? '' : ' hidden') + '>' + esc(photoMsg) + '</p>' +
  '<p class="v2-mydog-hint">' + esc(mineHint) + '</p>' +
  (msg ? '<p class="v2-mydog-msg" role="status">' + esc(msg) + '</p>' : '');
}

function inquiryHtml(d) {
  const name = String(d.name || '이름 없음');
  return '<section class="v2-inquiry v2-mag-inquiry" aria-labelledby="v2-inquiry-title">' +
    '<h3 class="v2-sub-title" id="v2-inquiry-title">입양 문의</h3>' +
    '<p class="v2-inquiry-text">실제 입양은 보호소 공식 창구로 문의해 주세요. 아이 이름과 방을 함께 알려 주시면 빨라요.</p>' +
    '<p class="v2-inquiry-ctx">문의할 아이: <strong>' + esc(name) + '</strong> · ' + esc(roomLabel(d.room_id)) + '</p>' +
    '<div class="v2-inquiry-actions v2-inquiry-plain">' +
      '<p class="v2-inquiry-line"><span class="v2-inquiry-k">전화</span><span class="v4-plain-url">02-2644-2545</span></p>' +
      '<p class="v2-inquiry-line"><span class="v2-inquiry-k">공식 카페</span><span class="v4-plain-url">cafe.naver.com/ilovedogbob</span></p>' +
    '</div>' +
  '</section>';
}

/* 좋아요 · 댓글 숫자만 가볍게 맞춘다 */
function syncMagCounts() {
  if (!dog || !bodyEl) return;
  const like = feed.likeOf(dog.id);
  const btn = bodyEl.querySelector('[data-action="like"]');
  if (btn) {
    btn.classList.toggle('is-on', like.me);
    btn.setAttribute('aria-pressed', like.me ? 'true' : 'false');
    const n = btn.querySelector('[data-mag-like-n]');
    if (n) n.textContent = String(like.n);
  }
  const cn = bodyEl.querySelector('[data-mag-cmt-n]');
  if (cn) cn.textContent = String(commentsState === 'ok' ? comments.length : feed.commentCount(dog.id));
  const cc = bodyEl.querySelector('#v2-dog-comments-count');
  if (cc) cc.textContent = commentsState === 'ok' ? String(comments.length) : '';
}

function applyHero() {
  if (!el) return;
  const track = el.querySelector('[data-mag-track]');
  if (track) { track.style.transition = ''; track.style.transform = 'translateX(' + (-heroIdx * 100) + '%)'; }
  const c = el.querySelector('[data-mag-count]');
  if (c) c.textContent = (heroIdx + 1) + ' / ' + Math.max(1, heroList.length);
  const dots = el.querySelectorAll('.v2-mag-dots i');
  Array.prototype.forEach.call(dots, function (dot, i) { dot.classList.toggle('on', i === heroIdx); });
  const hero = el.querySelector('[data-mag-hero]');
  if (hero) hero.setAttribute('aria-label', (dog ? String(dog.name || '아이') : '아이') + ' 사진 ' + (heroIdx + 1) + ' / ' + Math.max(1, heroList.length) + ' · 누르면 크게 보기 · 좌우로 넘겨 보세요');
}

function stepHero(dir) {
  if (!heroList || heroList.length < 2) return false;
  heroIdx = (heroIdx + dir + heroList.length) % heroList.length;
  applyHero();
  return true;
}

function requestShare() {
  if (!dog) return;
  share.shareDog(dog.id, dog.name || '아이', dog.room_id || '');
}

async function toggleDogLike() {
  if (!dog || likeBusy) return;
  likeBusy = true;
  const id = String(dog.id);
  try { await feed.toggleLike(id); } catch (e) { /* feed 가 원래 상태로 되돌린다 */ }
  likeBusy = false;
  if (!dog || String(dog.id) !== id) return;
  syncMagCounts();
}

function jumpToComments() {
  if (!bodyEl) return;
  const sec = bodyEl.querySelector('#v2-dog-comments');
  if (sec) { try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { try { sec.scrollIntoView(); } catch (e2) {} } }
  setTimeout(function () {
    const inp = bodyEl.querySelector('#v2-dog-comment-input');
    if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) {} }
  }, 260);
}

function tintOfDog(id) {
  const tints = ['#e3f4ee', '#fdeedd', '#e7eefb', '#f6e7f4', '#fbf3d5', '#e6f2f7', '#eef0e2'];
  const s = String(id || '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return tints[h % tints.length];
}

/* ---------- 사진 크게 보기 (v4.14 · 29번) — 최신순 배열 그대로 mediaViewer 로 ----------
   v4.15(40번): deletable 이 true 인 사진(운영자 전체 · 본인 업로드)만 뷰어에 '삭제' 버튼이 보인다 */
function openPhotoViewer(startIdx) {
  if (!dog) return;
  const id = String(dog.id);
  const list = feed.orderedPhotosForDetail(id, photosOf(dog));
  if (!list.length) return;
  const nm = String(dog.name || '아이');
  const items = list.map(function (u) { return { src: u, alt: nm + ' 사진', caption: nm, deletable: feed.canDeletePhoto(id, u) }; });
  mediaViewer.openImages(items, Math.min(Math.max(0, startIdx || 0), items.length - 1), {
    onDelete: function (item) { return feed.deletePhoto(id, item.src); },
    share: { type: 'dog', id: id, name: nm, roomId: dog.room_id || '' },
  });
}

/* ---------- v4.15(40번): 사진 삭제 확인창 · 실행 ---------- */
function closePhotoDelConfirm() {
  if (!photoDelConfirmEl || photoDelConfirmEl.hidden) return;
  photoDelConfirmEl.hidden = true;
  photoDelConfirmEl.setAttribute('aria-hidden', 'true');
  photoDelUrl = ''; photoDelErr = ''; photoDelBusy = false;
}
function openPhotoDelConfirm(idx) {
  if (!dog || !photoDelConfirmEl) return;
  const list = feed.orderedPhotosForDetail(dog.id, photosOf(dog));
  const url = list[idx] || '';
  if (!url || !feed.canDeletePhoto(dog.id, url)) return;
  photoDelUrl = url; photoDelIdx = idx; photoDelErr = ''; photoDelBusy = false;
  const errEl = photoDelConfirmEl.querySelector('#v4-photo-del-err');
  if (errEl) { errEl.textContent = ''; errEl.hidden = true; }
  const cb = photoDelConfirmEl.querySelector('[data-photodel="confirm"]');
  if (cb) { cb.disabled = false; cb.textContent = '삭제'; }
  const can = photoDelConfirmEl.querySelector('[data-photodel="cancel"]');
  if (can) can.disabled = false;
  photoDelConfirmEl.hidden = false;
  photoDelConfirmEl.setAttribute('aria-hidden', 'false');
  if (can) { try { can.focus({ preventScroll: true }); } catch (e0) { /* 무시 */ } }
}
function setPhotoDelErr(msg) {
  photoDelErr = msg || '';
  const errEl = photoDelConfirmEl ? photoDelConfirmEl.querySelector('#v4-photo-del-err') : null;
  if (errEl) { errEl.textContent = photoDelErr; errEl.hidden = !photoDelErr; }
}
async function performPhotoDelete() {
  if (photoDelBusy || !dog || !photoDelUrl) return;
  const targetId = String(dog.id);
  const url = photoDelUrl;
  photoDelBusy = true; setPhotoDelErr('');
  const cb = photoDelConfirmEl ? photoDelConfirmEl.querySelector('[data-photodel="confirm"]') : null;
  const can = photoDelConfirmEl ? photoDelConfirmEl.querySelector('[data-photodel="cancel"]') : null;
  if (cb) { cb.disabled = true; cb.textContent = '삭제 중…'; }
  if (can) can.disabled = true;
  let res = null;
  try {
    res = await feed.deletePhoto(targetId, url);
  } catch (e) {
    res = { ok: false, code: 'error' };
  }
  photoDelBusy = false;
  if (res && res.ok) {
    const msg = res.note === 'fallback' ? '사진을 화면에서 숨겼어요' : (res.note === 'local' ? '이 기기에서만 숨겼어요' : (res.mode === 'hidden' ? '사진을 숨겼어요' : '사진을 삭제했어요'));
    closePhotoDelConfirm();
    /* loadDetail 은 'v4:feed'(photo-del:<id>) 리스너가 부른다 */
    if (currentId === targetId && dog) setPhotoMsg(msg, 3200);
  } else {
    if (cb) { cb.disabled = false; cb.textContent = '삭제'; }
    if (can) can.disabled = false;
    setPhotoDelErr(res && res.code === 'denied' ? '이 사진을 삭제할 권한이 없어요.' : '사진을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

/* ---------- 댓글 ♥ (v4.14 · comment_likes · comment_type 'dog') ---------- */
async function onCommentLike(cid) {
  if (!cid) return;
  if (authMachine.getState() !== 'LOGGED_IN') {
    link.requestLogin({ type: 'dog', id: currentId, notice: '로그인하면 댓글에 하트를 누를 수 있어요.' });
    return;
  }
  const res = await feed.toggleCommentLike('dog', cid);
  if (res && res.ok) { renderComments(); return; }
  showComposeErr(res && res.code === 'unavailable' ? '댓글 좋아요를 준비 중이에요. 잠시 후 다시 시도해 주세요.' : '하트를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

/* ---------- 사진 올리기 + (v4.10) ---------- */
function syncPhotoBar() {
  if (!bodyEl) return;
  const btn = bodyEl.querySelector('[data-action="photo-add"]');
  if (btn) {
    if (photoBusy) btn.setAttribute('disabled', ''); else btn.removeAttribute('disabled');
    btn.textContent = photoBusy ? '사진 올리는 중…' : '사진 올리기 +';
  }
  const m = bodyEl.querySelector('[data-detail-photo-msg]');
  if (m) { m.textContent = photoMsg || ''; m.hidden = !photoMsg; }
}

function setPhotoMsg(text, ms) {
  photoMsg = text || '';
  syncPhotoBar();
  clearTimeout(photoMsgTimer); photoMsgTimer = null;
  if (photoMsg && ms) photoMsgTimer = setTimeout(function () { photoMsg = ''; syncPhotoBar(); }, ms);
}

function requestPhotoAdd() {
  if (!dog) return;
  if (authMachine.getState() !== 'LOGGED_IN') {
    /* feedCard.js 와 같은 흐름: 한 줄 안내 + 로그인 창. 로그인하면 보던 이 상세를 다시 열어 준다 */
    setPhotoMsg('로그인하고 사진을 올려 주세요', 3200);
    link.requestLogin({ type: 'dog', id: currentId, notice: '사진을 올리려면 로그인해 주세요.' });
    return;
  }
  if (photoBusy) return;
  const inp = el.querySelector('input[data-detail-photo]');
  if (inp) { try { inp.value = ''; inp.click(); } catch (e) { /* 무시 */ } }
}

async function uploadDetailPhotos(fileList) {
  if (photoBusy || !dog) return;
  const targetId = String(dog.id);
  if (authMachine.getState() !== 'LOGGED_IN') {
    setPhotoMsg('로그인하고 사진을 올려 주세요', 3200);
    link.requestLogin({ type: 'dog', id: targetId, notice: '사진을 올리려면 로그인해 주세요.' });
    return;
  }
  const files = Array.prototype.slice.call(fileList || []).filter(function (f) { return f && f.type && f.type.indexOf('image/') === 0; });
  if (!files.length) { setPhotoMsg('사진 파일을 골라 주세요', 3200); return; }
  /* v4.23: 한 번에 최대 10장 — 넘으면 안내하고 올리지 않는다 */
  if (files.length > MAX_PHOTO_BATCH) { setPhotoMsg('사진은 한 번에 최대 10장까지 올릴 수 있어요', 4200); return; }
  const total = files.length;
  photoBusy = true;
  let okN = 0, failN = 0, needLogin = false;
  try {
    /* 한 장씩 순서대로 1080px WebP 압축 → Storage 업로드 → dogs.photos 맨 앞에 추가(순차라 겹침 없음) */
    for (let i = 0; i < total; i++) {
      setPhotoMsg(total > 1 ? ((i + 1) + ' / ' + total + '장 업로드 중…') : '사진을 올리는 중…');
      try {
        const res = await feed.uploadPhoto(dog, files[i], { skipEmit: true, skipBoardPost: i > 0 });
        if (res && res.ok) {
          okN++;
          if (currentId === targetId && dog && String(dog.id) === targetId) {
            /* DB dogs.photos 와 같이 맨 앞에 넣는다 (RPC 가 맨 앞에 추가 → 최신이 [0]) */
            const list = photosOf(dog);
            if (res.dataUrl && list.indexOf(res.dataUrl) === -1) list.unshift(res.dataUrl);
            dog.photos = list;
            detailCache.set(targetId, { dog: dog, ts: Date.now() });
          }
        } else if (res && res.code === 'login') {
          needLogin = true;
          break;
        } else {
          failN++;
        }
      } catch (e) { failN++; }
    }
  } finally {
    photoBusy = false;
  }
  if (okN > 0) {
    feed.notifyPhoto(targetId);   /* 피드 카드·홈·상세 목록을 한 번에 맞춘다 */
    if (currentId === targetId && dog) {
      let msg, ms = 3600;
      if (total === 1) msg = '사진을 올렸어요';
      else if (okN === total) msg = '사진 ' + okN + '장을 올렸어요';
      else { msg = '사진 ' + okN + '장을 올렸어요 · ' + (total - okN) + '장은 올리지 못했어요'; ms = 4600; }
      heroIdx = 0;   /* 새 사진이 맨 앞 — 첫 사진부터 바로 보이게 */
      photoMsg = msg;
      renderAll();
      clearTimeout(photoMsgTimer);
      photoMsgTimer = setTimeout(function () { photoMsg = ''; syncPhotoBar(); }, ms);
    }
    if (needLogin) link.requestLogin({ type: 'dog', id: targetId, notice: '사진을 올리려면 로그인해 주세요.' });
  } else if (needLogin) {
    setPhotoMsg('로그인하고 사진을 올려 주세요', 3200);
    link.requestLogin({ type: 'dog', id: targetId, notice: '사진을 올리려면 로그인해 주세요.' });
  } else {
    setPhotoMsg('사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.', 4200);
  }
}

/* ---------- 댓글 ---------- */
function commentsSectionHtml() {
  const count = comments.length;
  let listHtml = '';
  if (commentsState === 'loading') listHtml = '<p class="v2-comments-note">댓글을 불러오는 중…</p>';
  else if (commentsState === 'error') listHtml = '<div class="v2-comments-note"><p>' + esc(commentsError || '댓글을 불러오지 못했어요.') + '</p><button type="button" class="v4-btn v4-btn-small" data-action="comments-retry">다시 불러오기</button></div>';
  else if (!count) listHtml = '<p class="v2-comments-note v2-comments-empty">아직 댓글이 없어요. 첫 마음을 남겨 보세요.</p>';
  else {
    listHtml = '<ul class="v2-comments-list">' + comments.map(function (c) {
      const who = c.author_name || '익명';
      const cl = c.id ? feed.commentLikeOf('dog', c.id) : { n: 0, me: false };
      return '<li class="v2-comment">' +
        '<div class="v2-comment-head"><strong class="v2-comment-author">' + esc(who) + '</strong><span class="v2-comment-time">' + esc(relTime(c.created_at)) + '</span>' +
          (c.id ? '<button type="button" class="v4-like-btn v4-like-sm' + (cl.me ? ' is-on' : '') + '" data-action="comment-like" data-cmt-id="' + esc(c.id) + '" aria-pressed="' + (cl.me ? 'true' : 'false') + '" aria-label="댓글 좋아요">' + likeHeartSvg(16) + '<b>' + cl.n + '</b></button>' : '') +
        '</div>' +
        '<p class="v2-comment-body">' + esc(c.content || '') + '</p>' +
      '</li>';
    }).join('') + '</ul>';
  }

  const state = authMachine.getState();
  let composer;
  if (state === 'LOGGED_IN') {
    composer = '<form class="v2-comment-form" data-form="dog" novalidate>' +
      '<label class="v2-sr-only" for="v2-dog-comment-input">댓글 남기기</label>' +
      '<textarea id="v2-dog-comment-input" class="v2-comment-input" rows="2" maxlength="200" placeholder="' + esc((dog && dog.name) || '이 아이') + '에게 따뜻한 한마디 (200자)"></textarea>' +
      '<div class="v2-comment-row">' +
        '<span class="v2-comment-err" id="v2-dog-comment-err" role="alert"' + (composeErr ? '' : ' hidden') + '>' + esc(composeErr) + '</span>' +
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

  return '<section class="v2-comments v2-mag-comments" id="v2-dog-comments" aria-labelledby="v2-dog-comments-title">' +
    '<h3 class="v2-sub-title v2-mag-cmt-title" id="v2-dog-comments-title">댓글 <span class="v2-num" id="v2-dog-comments-count">' + (commentsState === 'ok' ? count : '') + '</span>개</h3>' +
    listHtml +
    bottomActionsHtml(dog) +
    composer +
    inquiryHtml(dog) +
  '</section>';
}

function renderComments() {
  if (!dog) return;
  const sec = bodyEl.querySelector('#v2-dog-comments');
  if (!sec) return;
  /* 다시 그려도 쓰던 댓글·포커스는 그대로 */
  const oldInp = sec.querySelector('#v2-dog-comment-input');
  const typed = oldInp ? oldInp.value : '';
  const hadFocus = !!(oldInp && document.activeElement === oldInp);
  sec.outerHTML = commentsSectionHtml();
  const newInp = bodyEl.querySelector('#v2-dog-comment-input');
  if (newInp && typed) newInp.value = typed;
  if (newInp && hadFocus) { try { newInp.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }
  syncMagCounts();
}

async function loadDetail() {
  const mySeq = ++detailSeq;
  const id = currentId;
  try {
    const rows = await sbGet('dogs?select=id,name,room_id,zone,memo,absent,absent_note,photos,updated_at&id=eq.' + encodeURIComponent(id) + '&limit=1', { timeoutMs: 12000 });
    if (mySeq !== detailSeq || currentId !== id) return;
    const d = Array.isArray(rows) && rows[0] ? rows[0] : null;
    if (!d) { bodyEl.innerHTML = '<div class="v2-error-box"><p>이 아이의 정보를 찾지 못했어요.</p></div>'; return; }
    dog = d;
    detailCache.set(id, { dog: d, ts: Date.now() });
    /* v4.16(56번): 상세에서 받은 dogs.photos 를 피드 카드 캐시에도 넣는다 — 상세·피드가 같은 최신순 목록을 쓴다 */
    feed.setDbPhotos(id, photosOf(d));
    renderAll();
  } catch (e) {
    if (mySeq !== detailSeq || currentId !== id) return;
    const lite = store.peekDogLite(id);
    if (lite) { dog = Object.assign({ photos: [] }, lite); renderAll(); }
    else bodyEl.innerHTML = '<div class="v2-error-box"><p>정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p><button type="button" class="v4-btn" data-action="detail-retry">다시 시도</button></div>';
  }
}

async function loadComments() {
  const mySeq = ++commentsSeq;
  const id = currentId;
  commentsState = 'loading'; commentsError = '';
  if (dog) renderComments();
  try {
    const rows = await sbGet('dog_comments?select=id,dog_id,author_name,user_id,content,created_at&dog_id=eq.' + encodeURIComponent(id) + '&order=created_at.asc&limit=200', { timeoutMs: 12000 });
    if (mySeq !== commentsSeq || currentId !== id) return;
    comments = Array.isArray(rows) ? rows : [];
    commentsState = 'ok';
  } catch (e) {
    if (mySeq !== commentsSeq || currentId !== id) return;
    commentsState = 'error'; commentsError = '댓글을 불러오지 못했어요.';
  }
  if (dog) renderComments();
}

function lastMine(rows, who, uid) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const c = rows[i] || {};
    const sameAuthor = who && c.author_name === who;
    const sameUid = uid && c.user_id && String(c.user_id) === String(uid);
    if (sameAuthor || sameUid) return c;
  }
  return null;
}

function showComposeErr(msg) {
  composeErr = msg || '';
  const node = bodyEl.querySelector('#v2-dog-comment-err');
  if (node) { node.textContent = composeErr; node.hidden = !composeErr; }
}

async function submitComment() {
  if (posting) return;
  if (authMachine.getState() !== 'LOGGED_IN') return;
  if (!dog) return;
  const input = bodyEl.querySelector('#v2-dog-comment-input');
  if (!input) return;
  const text = String(input.value || '').trim().slice(0, 200);
  if (!text) { try { input.focus(); } catch (e) {} return; }
  const ctx = authMachine.getContext();
  const who = nicknameOf(ctx);
  const uid = store.currentUid();
  const last = lastMine(comments, who, uid);
  if (last) {
    if (String(last.content || '').trim() === text) { showComposeErr('같은 아이에게 같은 댓글을 반복해서 남길 수 없어요.'); return; }
    const t = Date.parse(last.created_at || '');
    if (t && (Date.now() - t) < 10000) { showComposeErr('댓글을 너무 빨리 연달아 남겼어요. 잠시 후 다시 시도해 주세요.'); return; }
  }
  posting = true; composeErr = '';
  renderComments();
  const again = bodyEl.querySelector('#v2-dog-comment-input');
  if (again) again.value = text;
  try {
    const created = await sbInsert('dog_comments', { dog_id: dog.id, author_name: who, user_id: uid || null, content: text });
    const row = (created && created.id) ? created : { id: 'local_' + Date.now(), dog_id: dog.id, author_name: who, user_id: uid, content: text, created_at: new Date().toISOString() };
    comments.push({ id: row.id, dog_id: row.dog_id || dog.id, author_name: row.author_name || who, user_id: row.user_id || uid, content: row.content || text, created_at: row.created_at || new Date().toISOString() });
    commentsState = 'ok';
    posting = false; composeErr = '';
    try { exp.award('comment', 'dogc:' + dog.id + ':' + String(row.id || Date.now())); } catch (eE) { /* 무시 */ }
    renderComments();
    const fresh = bodyEl.querySelector('#v2-dog-comment-input');
    if (fresh) { fresh.value = ''; try { fresh.focus({ preventScroll: true }); } catch (e) {} }
  } catch (e) {
    posting = false;
    renderComments();
    const retryInput = bodyEl.querySelector('#v2-dog-comment-input');
    if (retryInput) retryInput.value = text;
    showComposeErr('댓글을 남기지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

function toggleMyDog() {
  if (!dog) return;
  const owner = store.ownerKey();
  const w = sponsorWordOf(dog);
  const had = store.isMyDog(dog.id, owner);
  if (had) {
    store.removeMyDog(dog.id, owner);
    myMsg = w + ' 중인 아이에서 빼 두었어요.';
  } else {
    store.addMyDog({ id: dog.id, name: dog.name, room_id: dog.room_id, sex: dogSexRaw(dog) }, owner);
    myMsg = dog.name + ' · ' + w + ' 지정했어요.';
  }
  renderAll();
}

/* ---------- v4.23: 한 줄 아이 정보(dogs.memo) — 수정 시트 · 저장(PATCH) · 0.4초 길게 누르기 ---------- */
function memoSheetOpen() { return !!(memoSheetEl && !memoSheetEl.hidden); }

function setMemoErr(msg) {
  memoErr = msg || '';
  const errEl = memoSheetEl ? memoSheetEl.querySelector('#v4-memo-err') : null;
  if (errEl) { errEl.textContent = memoErr; errEl.hidden = !memoErr; }
}

function openMemoEdit() {
  if (!dog || !memoSheetEl || cropEdit.on) return;
  if (authMachine.getState() !== 'LOGGED_IN') {
    link.requestLogin({ type: 'dog', id: currentId, notice: '로그인하면 아이 정보를 남길 수 있어요.' });
    return;
  }
  const name = String(dog.name || '아이');
  const titleEl = memoSheetEl.querySelector('#v4-memo-title');
  const descEl = memoSheetEl.querySelector('#v4-memo-desc');
  if (titleEl) titleEl.textContent = name + ' · 한 줄 소개';
  if (descEl) descEl.textContent = '구조지 · 나이 · 특징처럼 ' + name + '를 소개하는 한 줄을 적어 주세요.';
  const inp = memoSheetEl.querySelector('#v4-memo-input');
  if (inp) {
    inp.value = String(dog.memo || '').trim();
    inp.placeholder = MEMO_PLACEHOLDER;
  }
  memoBusy = false;
  setMemoErr('');
  const sb = memoSheetEl.querySelector('[data-memo="save"]');
  const cb = memoSheetEl.querySelector('[data-memo="cancel"]');
  if (sb) { sb.disabled = false; sb.textContent = '저장'; }
  if (cb) cb.disabled = false;
  memoSheetEl.hidden = false;
  memoSheetEl.setAttribute('aria-hidden', 'false');
  if (inp) {
    setTimeout(function () {
      try {
        inp.focus({ preventScroll: true });
        const n = inp.value.length;
        inp.setSelectionRange(n, n);   /* 전체 선택 없음 — 빈 커서(내용이 있으면 맨 끝에) */
      } catch (e) { /* 무시 */ }
    }, 30);
  }
}

function closeMemoEdit() {
  clearTimeout(memoPressTimer); memoPressTimer = null; memoPressStart = null;
  if (!memoSheetEl || memoSheetEl.hidden) return;
  memoSheetEl.hidden = true;
  memoSheetEl.setAttribute('aria-hidden', 'true');
  memoErr = ''; memoBusy = false;
}

async function saveMemoEdit() {
  if (!dog || memoBusy || !memoSheetEl) return;
  const targetId = String(dog.id);
  const inp = memoSheetEl.querySelector('#v4-memo-input');
  const raw = String(inp ? inp.value : '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (authMachine.getState() !== 'LOGGED_IN') {
    closeMemoEdit();
    link.requestLogin({ type: 'dog', id: targetId, notice: '로그인하면 아이 정보를 남길 수 있어요.' });
    return;
  }
  memoBusy = true; setMemoErr('');
  const sb = memoSheetEl.querySelector('[data-memo="save"]');
  const cb = memoSheetEl.querySelector('[data-memo="cancel"]');
  if (sb) { sb.disabled = true; sb.textContent = '저장 중…'; }
  if (cb) cb.disabled = true;
  try {
    /* 기존 dogs.memo 컬럼에 그대로 저장 — DB 스키마 변경 없음 */
    await sbPatch('dogs?id=eq.' + encodeURIComponent(targetId), { memo: raw ? raw : null });
    if (dog && String(dog.id) === targetId) {
      dog.memo = raw;
      detailCache.set(targetId, { dog: dog, ts: Date.now() });
    }
    memoBusy = false;
    closeMemoEdit();
    if (currentId === targetId && dog) {
      renderAll();
      setPhotoMsg(raw ? '아이 정보를 저장했어요' : '아이 정보를 지웠어요', 2400);
    }
  } catch (e) {
    memoBusy = false;
    if (sb) { sb.disabled = false; sb.textContent = '저장'; }
    if (cb) cb.disabled = false;
    setMemoErr(e && e.code === 'not_logged_in' ? '로그인하면 아이 정보를 남길 수 있어요.' : '아이 정보를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

/* 0.4초 길게 누르기 — 손가락이 8px 넘게 움직이면 취소(스크롤·사진 넘기기 방해 0) */
function onMemoPointerDown(e) {
  const wrap = e.target && e.target.closest ? e.target.closest('[data-memo-wrap]') : null;
  if (!wrap) return;
  if (e.target.closest('.v2-mag-memo-pen')) return;   /* 연필 ✎ 도 같은 버튼 — 한 번 탭이면 click 이 바로 연다 */
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  clearTimeout(memoPressTimer);
  memoPressStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
  memoPressTimer = setTimeout(function () {
    memoPressTimer = null; memoPressStart = null;
    memoBlockClickUntil = Date.now() + 600;
    /* 시트가 열린 뒤 손가락을 떼면 그 자리의 click 이 시트·배경을 눌러 버리므로 한 번 삼킨다 */
    memoSwallowClick = true;
    clearTimeout(memoSwallowTimer);
    memoSwallowTimer = setTimeout(function () { memoSwallowClick = false; memoSwallowTimer = null; }, 900);
    openMemoEdit();
  }, 400);
}
function onMemoPointerMove(e) {
  if (!memoPressStart || e.pointerId !== memoPressStart.id) return;
  if (Math.abs(e.clientX - memoPressStart.x) > 8 || Math.abs(e.clientY - memoPressStart.y) > 8) {
    clearTimeout(memoPressTimer); memoPressTimer = null; memoPressStart = null;
  }
}
function onMemoPointerEnd(e) {
  if (memoPressStart && e && e.pointerId !== memoPressStart.id) return;
  clearTimeout(memoPressTimer); memoPressTimer = null; memoPressStart = null;
}

/* ---------- v4.21: 사진 위치 맞추기 (아이 자세히 큰 사진 인라인 크롭) ----------
   공유 저장소 naesaba_v4_dog_crop_v1[dog_id] = { x, y, z } 를 읽고/저장한다.
   완료 시 dogCrop.saveCrop 이 'v4:dogcrop' 을 쏴 아이들 피드 카드 · MY MINIROOM 아치도 바로 맞춘다. */
function cropHeroEl() { return el ? el.querySelector('[data-mag-hero]') : null; }

function applyHeroCrops() {
  if (!el || !dog) return;
  const saved = dogCrop.getCrop(dog.id);
  const imgs = el.querySelectorAll('.v2-mag-slide img');
  Array.prototype.forEach.call(imgs, function (img) {
    dogCrop.applyCrop(img, cropEdit.on ? cropEdit : saved);
  });
  const zv = el.querySelector('#v2-dog-crop-zval');
  if (zv) zv.textContent = dogCrop.formatZoom(cropEdit.on ? cropEdit.z : saved.z);
}

function syncCropUi() {
  if (!el) return;
  const hero = cropHeroEl();
  if (hero) hero.classList.toggle('is-cropping', !!cropEdit.on);
  const tools = el.querySelector('#v2-dog-phototools');
  if (tools) tools.hidden = !!cropEdit.on;
  const bar = el.querySelector('#v2-dog-cropbar');
  if (bar) bar.hidden = !cropEdit.on;
}

function resetCropEdit() {
  cropEdit = { on: false, dogId: '', idx: 0, x: dogCrop.CROP_DEFAULT.x, y: dogCrop.CROP_DEFAULT.y, z: dogCrop.CROP_DEFAULT.z, prev: null };
  cropPtrs.clear(); cropDrag = null; cropPinch = null;
}

function startCropEdit() {
  if (!dog || cropEdit.on || !heroList.length) return;
  const hero = cropHeroEl();
  if (!hero) return;
  const c = dogCrop.getCrop(dog.id);
  cropEdit = { on: true, dogId: String(dog.id), idx: heroIdx, x: c.x, y: c.y, z: c.z, prev: { x: c.x, y: c.y, z: c.z } };
  cropPtrs.clear(); cropDrag = null; cropPinch = null;
  syncCropUi();
  applyHeroCrops();
  try { hero.scrollIntoView({ block: 'nearest' }); } catch (e) { /* 무시 */ }
}

function cropZoomEdit(factor) {
  if (!cropEdit.on) return;
  cropEdit.z = Math.max(1, Math.min(3, cropEdit.z * factor));
  applyHeroCrops();
}

function cropResetDefault() {
  if (!cropEdit.on) return;
  cropEdit.x = dogCrop.CROP_DEFAULT.x;
  cropEdit.y = dogCrop.CROP_DEFAULT.y;
  cropEdit.z = dogCrop.CROP_DEFAULT.z;
  applyHeroCrops();
}

function finishCropEdit(save) {
  if (!cropEdit.on) return;
  const id = cropEdit.dogId || (dog ? String(dog.id) : '');
  const result = { x: cropEdit.x, y: cropEdit.y, z: cropEdit.z };
  cropEdit.on = false;
  cropPtrs.clear(); cropDrag = null; cropPinch = null;
  if (save && id) dogCrop.saveCrop(id, result);
  syncCropUi();
  applyHeroCrops();
  if (save && dog && String(dog.id) === id) setPhotoMsg('사진 위치를 저장했어요', 2400);
}

function cropHeroBox() {
  const hero = cropHeroEl();
  if (!hero) return { w: 300, h: 225 };
  const r = hero.getBoundingClientRect();
  return { w: r.width, h: r.height };
}

function onCropPointerDown(e) {
  if (!cropEdit.on) return;
  const hero = e.target && e.target.closest ? e.target.closest('[data-mag-hero]') : null;
  if (!hero) return;
  if (e.target.closest('button')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  try { hero.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
  cropPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (cropPtrs.size === 1) {
    const p = cropPtrs.get(e.pointerId);
    cropDrag = { id: e.pointerId, sx: p.x, sy: p.y, x0: cropEdit.x, y0: cropEdit.y, box: cropHeroBox() };
    cropPinch = null;
  } else if (cropPtrs.size === 2) {
    const pts = Array.from(cropPtrs.values());
    cropPinch = { d0: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)), z0: cropEdit.z };
    cropDrag = null;
  }
}

function onCropPointerMove(e) {
  if (!cropEdit.on || !cropPtrs.has(e.pointerId)) return;
  e.preventDefault();
  cropPtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (cropPinch && cropPtrs.size >= 2) {
    const pts = Array.from(cropPtrs.values()).slice(0, 2);
    const d = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
    cropEdit.z = Math.max(1, Math.min(3, cropPinch.z0 * d / cropPinch.d0));
    applyHeroCrops();
  } else if (cropDrag && cropDrag.id === e.pointerId) {
    const p = cropPtrs.get(e.pointerId);
    const dx = p.x - cropDrag.sx, dy = p.y - cropDrag.sy;
    const bw = Math.max(40, cropDrag.box.w), bh = Math.max(40, cropDrag.box.h);
    cropEdit.x = Math.max(0, Math.min(100, cropDrag.x0 - dx / bw * 100));
    cropEdit.y = Math.max(0, Math.min(100, cropDrag.y0 - dy / bh * 100));
    applyHeroCrops();
  }
}

function onCropPointerUp(e) {
  if (!cropPtrs.has(e.pointerId)) return;
  cropPtrs.delete(e.pointerId);
  if (cropPtrs.size === 1) {
    const rest = Array.from(cropPtrs.entries())[0];
    cropDrag = { id: rest[0], sx: rest[1].x, sy: rest[1].y, x0: cropEdit.x, y0: cropEdit.y, box: cropHeroBox() };
    cropPinch = null;
  } else if (cropPtrs.size === 0) {
    cropDrag = null; cropPinch = null;
  }
}

export function debug() {
  return { id: currentId, open: isOpen(), dog: dog ? { id: dog.id, name: dog.name, roomId: dog.room_id, memo: dog.memo || '' } : null, comments: comments.length, commentsState: commentsState, posting: posting,
    photoDelOpen: !!(photoDelConfirmEl && !photoDelConfirmEl.hidden), photoDelUrl: photoDelUrl ? photoDelUrl.slice(0, 80) : '',
    heroIdx: heroIdx, heroCount: heroList.length, hasMagHero: !!(el && el.querySelector('[data-mag-hero]')), hasShare: !!(el && el.querySelector('[data-action="share"]')),
    hasLike: !!(el && el.querySelector('[data-action="like"]')), hasRoomChip: !!(el && el.querySelector('#v2-dog-roomslot [data-map-room], #v2-dog-roomslot .v4-room-jump')),
    hasDetailList: !!(el && el.querySelector('.v2-detail-list')), hasStrip: !!(el && el.querySelector('.v2-dog-strip')), like: dog ? feed.likeOf(dog.id) : null,
    hasCropOpen: !!(el && el.querySelector('[data-action="crop-open"]')),
    hasCropBar: !!(el && el.querySelector('#v2-dog-cropbar') && !el.querySelector('#v2-dog-cropbar').hidden),
    /* v4.23 검수용 */
    photoMultiple: !!(el && el.querySelector('input[data-detail-photo]') && el.querySelector('input[data-detail-photo]').hasAttribute('multiple')),
    photoBusy: photoBusy, photoMsg: photoMsg,
    memo: (function () {
      const wrap = el ? el.querySelector('[data-memo-wrap]') : null;
      const pen = el ? el.querySelector('.v2-mag-memo-pen') : null;
      return { has: !!wrap, empty: !!(wrap && wrap.classList.contains('is-empty')), filled: !!(wrap && wrap.classList.contains('is-filled')),
        text: wrap ? String(wrap.querySelector('[data-memo-text]') ? wrap.querySelector('[data-memo-text]').textContent : '') : '',
        hasPen: !!pen, penInWrap: !!(wrap && pen && wrap.contains(pen)), sheetOpen: memoSheetOpen(), busy: memoBusy,
        wrapTag: wrap ? String(wrap.tagName || '').toLowerCase() : '',
        wrapBtn: !!(wrap && wrap.tagName === 'BUTTON'),
        wrapAction: wrap ? String(wrap.getAttribute('data-action') || '') : '',
        wrapRect: wrap ? (function () { const r = wrap.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; })() : null,
        penRect: pen ? (function () { const r = pen.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; })() : null };
    })(),
    bottomOrder: el ? Array.prototype.map.call(el.querySelectorAll('.v2-mag-bottom [data-action]'), function (b) { return b.getAttribute('data-action') + ':' + b.textContent.trim(); }) : [],
    mydog: (function () { const owner = store.ownerKey(); return { list: store.getMyDogs(owner).map(function (m) { return m.dogId; }), isMine: dog ? store.isMyDog(dog.id, owner) : false }; })(),
    crop: { on: cropEdit.on, dogId: cropEdit.dogId, x: Math.round(cropEdit.x * 10) / 10, y: Math.round(cropEdit.y * 10) / 10, z: Math.round(cropEdit.z * 100) / 100 } };
}
