/* 내사바 v4 · m-v3 · 전체화면 미디어 보기 (사진 라이트박스 · 영상 보기)
   - 사진: 글 안의 사진 전체를 좌우 스와이프 · 이전/다음 버튼 · Esc/←→ 키로 넘긴다 (v3.5 bpLight 와 같은 경험)
   - 영상(유튜브·쇼츠·인스타 릴스·틱톡): 누른 영상부터 바로 재생, 이전/다음 버튼으로 이어 본다 (v3.5 ytModal)
   - overlayManager 의 단일 오버레이 스택과 별도로 body 맨 위(z-index 1100)에 뜬다 — 글 상세를 닫지 않고 그 위에 겹쳐 열린다.
   - 열고 닫을 때마다 onChange(셸의 뒤로가기 history 가드) 를 부른다. */
import { esc } from '../data/format.js';
import { resolveTikTokThumb } from '../data/media.js';
import * as share from './share.js';

let root = null;
let titleEl = null;
let imgStage = null, imgTrack = null;
let vidStage = null, vidCapEl = null;
let posEl = null, prevBtn = null, nextBtn = null;
let mode = null;          /* 'images' | 'videos' | null */
let list = [];
let idx = 0;
let onChange = null;
let drag = null;
let built = false;
let ttUnmutePending = false;   /* 틱톡 플레이어는 자동재생하며 스스로 음소거(onMute)한다 → onPlayerReady 때 unMute 메시지 */
/* v4.15(40번): 전체화면 사진 보기에서 삭제 (운영자 전체 · 본인 업로드 사진만 — deletable=true 인 사진에만 버튼) */
let delBtn = null;
let shareBtn = null;
let shareInfo = null;   /* v4.19(88번): 사진 전체화면 공유 — { type:'dog'|'post', id, name?, roomId?, title? } */
let msgEl = null;
let imgDeleteHandler = null;
let delArmed = false;      /* 두 번 눌러야 삭제('삭제' → '정말 삭제?') */
let delBusy = false;
let delTimer = null;
let msgTimer = null;

function sendTtUnmute(win) {
  if (!win) return;
  try { win.postMessage({ type: 'unMute', value: null, 'x-tiktok-player': true }, '*'); } catch (e) { /* 무시 */ }
}

export function setOnChange(fn) { onChange = fn; }
function notify() { if (onChange) { try { onChange(); } catch (e) {} } }
function clamp(i) { return Math.max(0, Math.min(list.length - 1, i)); }

export function initMediaViewer() {
  if (built) return;
  built = true;
  root = document.createElement('div');
  root.id = 'v4-media-viewer';
  root.className = 'v4-mv';
  root.hidden = true;
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '미디어 크게 보기');
  root.innerHTML = [
    '<div class="v4-mv-top">',
    '  <span class="v4-mv-title" id="v4-mv-title"></span>',
    '  <span class="v4-mv-msg" id="v4-mv-msg" role="status" hidden></span>',
    '  <button type="button" class="v4-share-btn is-gold is-small v4-mv-share" id="v4-mv-share" hidden>' + share.sparkleSvg(14) + '<span>공유</span></button>',
    '  <button type="button" class="v4-mv-del" id="v4-mv-del" hidden aria-label="이 사진 삭제">삭제</button>',
    '  <button type="button" class="v4-mv-close" data-mv-close aria-label="닫기">닫기</button>',
    '</div>',
    '<div class="v4-mv-stage" id="v4-mv-img-stage"><div class="v4-mv-track" id="v4-mv-img-track"></div></div>',
    '<div class="v4-mv-vstage" id="v4-mv-vid-stage"></div>',
    '<div class="v4-mv-bar">',
    '  <button type="button" class="v4-mv-nav" id="v4-mv-prev" aria-label="이전">‹ 이전</button>',
    '  <span class="v4-mv-pos" id="v4-mv-pos" aria-live="polite">1 / 1</span>',
    '  <button type="button" class="v4-mv-nav" id="v4-mv-next" aria-label="다음">다음 ›</button>',
    '</div>',
  ].join('\n');
  document.body.appendChild(root);

  titleEl = root.querySelector('#v4-mv-title');
  imgStage = root.querySelector('#v4-mv-img-stage');
  imgTrack = root.querySelector('#v4-mv-img-track');
  vidStage = root.querySelector('#v4-mv-vid-stage');
  posEl = root.querySelector('#v4-mv-pos');
  prevBtn = root.querySelector('#v4-mv-prev');
  nextBtn = root.querySelector('#v4-mv-next');
  delBtn = root.querySelector('#v4-mv-del');
  shareBtn = root.querySelector('#v4-mv-share');
  msgEl = root.querySelector('#v4-mv-msg');

  root.addEventListener('click', function (e) {
    if (e.target.closest('[data-mv-close]')) { close(); return; }
    if (e.target.closest('#v4-mv-share')) { doShareTap(); return; }
    if (e.target.closest('#v4-mv-del')) { onDeleteTap(); return; }
    if (e.target.closest('#v4-mv-prev')) { step(-1); return; }
    if (e.target.closest('#v4-mv-next')) { step(1); return; }
  });

  imgTrack.addEventListener('error', function (e) {
    const img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    const fb = img.getAttribute('data-fb');
    if (fb && img.getAttribute('data-fbu') !== '1') { img.setAttribute('data-fbu', '1'); img.src = fb; }
  }, true);

  /* 좌우 스와이프 (사진) */
  imgStage.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (list.length < 2) return;
    drag = { sx: e.clientX, sy: e.clientY, dx: 0, pid: e.pointerId, axis: '' };
    try { imgStage.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  });
  imgStage.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (drag.axis !== 'x') return;
    drag.dx = dx;
    imgTrack.style.transition = 'none';
    imgTrack.style.transform = 'translateX(calc(' + (-idx * 100) + '% + ' + dx + 'px))';
  });
  function dragEnd(e) {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    const dx = drag.dx || 0;
    drag = null;
    imgTrack.style.transition = '';
    if (Math.abs(dx) > 40) imgGo(idx + (dx < 0 ? 1 : -1));
    else imgGo(idx);
  }
  imgStage.addEventListener('pointerup', dragEnd);
  imgStage.addEventListener('pointercancel', dragEnd);

  /* 틱톡 Embed Player(player/v1) 는 자동재생을 시작하면 스스로 음소거 상태가 된다.
     플레이어가 보내는 onPlayerReady 메시지를 받은 뒤 unMute 를 보내 소리를 되살린다(사용자가 누른 탭 제스처 뒤). */
  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://www.tiktok.com') return;
    if (!isOpen() || mode !== 'videos') return;
    const fr = vidStage.querySelector('iframe');
    if (!fr || e.source !== fr.contentWindow) return;
    let d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (err) { return; } }
    if (!d || d['x-tiktok-player'] !== true) return;
    if (d.type === 'onPlayerReady' && ttUnmutePending) {
      ttUnmutePending = false;
      sendTtUnmute(fr.contentWindow);
      setTimeout(function () { sendTtUnmute(fr.contentWindow); }, 400);
      setTimeout(function () { sendTtUnmute(fr.contentWindow); }, 900);
    }
  });

  /* 키보드: Esc 닫기 · ←/→ 이전/다음 (아래 글 상세의 Esc 까지 함께 닫히지 않게 capture 에서 멈춘다) */
  document.addEventListener('keydown', function (e) {
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); step(-1); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); step(1); return; }
  }, true);
}

export function isOpen() { return !!(root && !root.hidden); }

export function close() {
  if (!root || root.hidden) return;
  mode = null; list = []; idx = 0; drag = null;
  imgDeleteHandler = null; delArmed = false; delBusy = false;
  shareInfo = null;
  clearTimeout(delTimer); delTimer = null; clearTimeout(msgTimer); msgTimer = null;
  if (shareBtn) shareBtn.hidden = true;
  if (delBtn) { delBtn.hidden = true; delBtn.disabled = false; delBtn.textContent = '삭제'; delBtn.classList.remove('is-arm'); }
  if (msgEl) { msgEl.hidden = true; msgEl.textContent = ''; }
  root.hidden = true;
  root.setAttribute('aria-hidden', 'true');
  root.removeAttribute('data-mode');
  imgTrack.textContent = '';
  vidStage.textContent = '';   /* iframe 은 src 를 건드리지 않고 요소째 떼어 낸다 */
  notify();
}

export function step(dir) {
  if (!list.length) return;
  if (mode === 'images') imgGo(idx + dir);
  else if (mode === 'videos') vidGo(idx + dir);
}

/* ---------- 사진 라이트박스 ---------- */
/* opts.onDelete(item, idx) → Promise<{ ok, mode?, note?, code? }> 를 넘기면 그 사진(deletable=true)에만 삭제 버튼이 보인다 */
export function openImages(items, startIdx, opts) {
  initMediaViewer();
  const arr = (items || []).filter(Boolean);
  if (!arr.length) return;
  list = arr.slice();
  idx = clamp(startIdx || 0);
  mode = 'images';
  imgDeleteHandler = (opts && typeof opts.onDelete === 'function') ? opts.onDelete : null;
  shareInfo = (opts && opts.share && opts.share.id) ? opts.share : null;
  delArmed = false; delBusy = false; clearTimeout(delTimer);
  root.setAttribute('data-mode', 'images');
  vidStage.innerHTML = '';
  renderImgSlides();
  root.hidden = false;
  root.setAttribute('aria-hidden', 'false');
  imgGo(idx);
  notify();
}

function renderImgSlides() {
  imgTrack.innerHTML = list.map(function (it, i) {
    const alt = it.alt || it.caption || ('사진 ' + (i + 1));
    return '<div class="v4-mv-slide"><img src="' + esc(it.src) + '" alt="' + esc(alt) + '" data-fb="' + esc(it.fallback || '') + '" draggable="false" decoding="async"></div>';
  }).join('');
}

function imgGo(i) {
  idx = clamp(i);
  delArmed = false; clearTimeout(delTimer);
  if (msgEl) { msgEl.hidden = true; msgEl.textContent = ''; }
  imgTrack.style.transition = '';
  imgTrack.style.transform = 'translateX(' + (-idx * 100) + '%)';
  const cur = list[idx] || {};
  posEl.textContent = (idx + 1) + ' / ' + list.length;
  prevBtn.disabled = idx <= 0;
  nextBtn.disabled = idx >= list.length - 1;
  titleEl.textContent = cur.caption || ('사진 ' + (idx + 1));
  syncDelBtn();
  syncShareBtn();
}

/* v4.19(88번): 사진 전체화면 — 황금 반짝이 '공유' */
function syncShareBtn() {
  if (!shareBtn) return;
  const show = mode === 'images' && !root.hidden && !!(shareInfo && shareInfo.id);
  shareBtn.hidden = !show;
  if (show) {
    const isDog = shareInfo.type === 'dog';
    shareBtn.setAttribute('aria-label', (isDog ? '입양 홍보 ' : '이 글 ') + '공유');
  }
}
function doShareTap() {
  if (!shareInfo || !shareInfo.id) return;
  if (shareInfo.type === 'dog') share.shareDog(shareInfo.id, shareInfo.name || '아이', shareInfo.roomId || '');
  else share.sharePost({ id: shareInfo.id, title: shareInfo.title || '내사바 소식' });
}

function syncDelBtn() {
  if (!delBtn) return;
  const cur = (mode === 'images') ? (list[idx] || {}) : {};
  const show = mode === 'images' && !root.hidden && typeof imgDeleteHandler === 'function' && cur.deletable === true && !delBusy;
  delBtn.hidden = !show;
  delBtn.disabled = !!delBusy;
  delBtn.classList.toggle('is-arm', delArmed);
  delBtn.textContent = delBusy ? '삭제 중…' : (delArmed ? '정말 삭제?' : '삭제');
}

function showMvMsg(text) {
  if (!msgEl) return;
  msgEl.textContent = text || '';
  msgEl.hidden = !text;
  clearTimeout(msgTimer);
  if (text) msgTimer = setTimeout(function () { if (msgEl) { msgEl.hidden = true; msgEl.textContent = ''; } }, 3200);
}

/* '삭제' 한 번 → '정말 삭제?' → 한 번 더 누르면 실제 삭제 (실수 방지) */
async function onDeleteTap() {
  if (!delBtn || delBtn.hidden || delBusy || mode !== 'images') return;
  const cur = list[idx];
  if (!cur || cur.deletable !== true || typeof imgDeleteHandler !== 'function') return;
  if (!delArmed) {
    delArmed = true; syncDelBtn();
    clearTimeout(delTimer);
    delTimer = setTimeout(function () { if (delArmed) { delArmed = false; syncDelBtn(); } }, 2800);
    return;
  }
  delArmed = false; clearTimeout(delTimer);
  delBusy = true; syncDelBtn();
  let r = null;
  try { r = await imgDeleteHandler(cur, idx); } catch (e) { r = { ok: false, code: 'error' }; }
  delBusy = false;
  if (r && r.ok) {
    list.splice(idx, 1);
    if (!list.length) { close(); return; }
    renderImgSlides();
    idx = clamp(idx);
    imgGo(idx);
    showMvMsg(r.note === 'fallback' ? '사진을 화면에서 숨겼어요' : (r.note === 'local' ? '이 기기에서만 숨겼어요' : (r.mode === 'hidden' ? '사진을 숨겼어요' : '사진을 삭제했어요')));
  } else {
    syncDelBtn();
    showMvMsg(r && r.code === 'denied' ? '삭제 권한이 없어요' : '사진을 삭제하지 못했어요');
  }
}

/* ---------- 영상 보기 ---------- */
export function openVideos(items, startIdx) {
  initMediaViewer();
  const arr = (items || []).filter(Boolean);
  if (!arr.length) return;
  list = arr.slice();
  idx = clamp(startIdx || 0);
  mode = 'videos';
  root.setAttribute('data-mode', 'videos');
  imgTrack.innerHTML = '';
  root.hidden = false;
  root.setAttribute('aria-hidden', 'false');
  vidGo(idx);
  notify();
}

function kindLabel(v) {
  if (v.kind === 'yt') return v.vertical ? '쇼츠' : '유튜브';
  if (v.kind === 'ig') return '인스타 릴스';
  if (v.kind === 'tt') return '틱톡';
  return '영상';
}

/* v4.11: 영상은 새 iframe·video 요소를 만들어 통째로 갈아 끼운다.
   - 이미 붙어 있는 iframe 의 src 를 바꾸면 브라우저가 그 변경을 히스토리에 섞거나(뒤로가기가 영상 안으로 먼저 먹힘)
     플레이어를 다시 띄우지 않는다. 그래서 항상 새 요소를 만들어 이전 요소와 교체하고, 닫을 때도 src 를 건드리지 않고 떼어 낸다.
   - 클릭 핸들러 안에서 동기로 만들어야 사용자 제스처가 살아 남아 소리와 함께 자동재생된다. */
function buildIframeFrame(cls, opts, src) {
  const wrap = document.createElement('div');
  wrap.className = 'v4-mv-frame ' + cls;
  const fr = document.createElement('iframe');
  fr.setAttribute('title', opts.title);
  if (opts.sandbox) fr.setAttribute('sandbox', opts.sandbox);
  fr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
  fr.setAttribute('allowfullscreen', '');
  fr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  fr.setAttribute('src', src);
  wrap.appendChild(fr);
  return wrap;
}

function buildVideoSlide(v) {
  if (v.kind === 'yt') {
    return buildIframeFrame(v.vertical ? 'is-v' : 'is-h', { title: kindLabel(v) + ' 영상 재생' }, v.embed);
  }
  if (v.kind === 'ig') {
    /* 인스타 /reel/{code}/embed/ — ?autoplay=1 을 붙여 보지만, 인스타 임베드가 재생 버튼을 요구할 수 있다(플랫폼 제약) */
    const igSrc = v.embed + (v.embed.indexOf('?') >= 0 ? '&' : '?') + 'autoplay=1';
    return buildIframeFrame('is-v', {
      title: kindLabel(v) + ' 영상 재생',
      sandbox: 'allow-scripts allow-same-origin allow-presentation',
    }, igSrc);
  }
  if (v.kind === 'file') {
    const wrap = document.createElement('div');
    wrap.className = 'v4-mv-frame is-h';
    const video = document.createElement('video');
    video.setAttribute('src', v.src);
    video.setAttribute('controls', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('autoplay', '');
    video.setAttribute('preload', 'metadata');
    wrap.appendChild(video);
    return wrap;
  }
  /* 틱톡: 숫자 영상 ID 가 있으면 공식 Embed Player(player/v1 · autoplay=1) iframe 으로 앱 안에서 바로 재생,
     없으면(짧은 링크) 미리보기 카드 + 주소는 클릭 불가 일반 글자로 */
  if (v.kind === 'tt' && v.embed) {
    return buildIframeFrame('is-v', {
      title: kindLabel(v) + ' 영상 재생',
      sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-forms',
    }, v.embed);
  }
  const wrap = document.createElement('div');
  wrap.className = 'v4-mv-tt';
  if (v.thumb) {
    const th = document.createElement('img');
    th.className = 'v4-mv-tt-th';
    th.setAttribute('src', v.thumb);
    th.setAttribute('alt', '틱톡 영상 미리보기');
    th.setAttribute('draggable', 'false');
    wrap.appendChild(th);
  }
  const cap = document.createElement('p');
  cap.className = 'v4-mv-tt-cap';
  cap.textContent = v.caption || '틱톡 영상';
  wrap.appendChild(cap);
  const url = document.createElement('p');
  url.className = 'v4-mv-tt-url v4-plain-url';
  url.textContent = v.url || '';
  wrap.appendChild(url);
  return wrap;
}

function vidGo(i) {
  idx = clamp(i);
  const v = list[idx] || {};
  ttUnmutePending = (v.kind === 'tt' && !!v.embed);
  /* 이전 iframe 은 통째로 떼어 내고 새로 만든 요소로 갈아 끼운다 (src 변경 없음) */
  const next = buildVideoSlide(v);
  const olds = Array.prototype.slice.call(vidStage.children);
  if (olds.length === 1) {
    vidStage.replaceChild(next, olds[0]);
  } else {
    for (let k = 0; k < olds.length; k++) { try { olds[k].remove(); } catch (e0) { /* 무시 */ } }
    vidStage.appendChild(next);
  }
  posEl.textContent = (idx + 1) + ' / ' + list.length;
  prevBtn.disabled = idx <= 0;
  nextBtn.disabled = idx >= list.length - 1;
  titleEl.textContent = v.caption || (kindLabel(v) + ' ' + (idx + 1));
  /* 매핑에 없는 틱톡은 oEmbed 썸네일을 한 번 시도한다(임베드 영상은 다시 그리지 않는다 — 자동재생 제스처 유지) */
  if (v.kind === 'tt' && !v.thumb && !v.embed && v.url) {
    const token = idx;
    resolveTikTokThumb(v.url).then(function (t) {
      if (!t) return;
      v.thumb = t;
      if (isOpen() && mode === 'videos' && idx === token && list[idx] === v && !v.embed) vidGo(idx);
    });
  }
}

/* ---------- 셸(뒤로가기)에서 쓰는 상태 ---------- */
export function debug() {
  return { open: isOpen(), mode: mode, idx: idx, count: list.length };
}
