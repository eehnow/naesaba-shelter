/* 내사바 v4 · m-v3 · 유저용 알림 종 (v4.19 · 90번)
   - 폴링 0회: 앱을 열 때 1회 + 앱으로 돌아올 때(30초 쿨다운) 1회만 가볍게 조회한다.
   - 내 글(게시판) · 내 사진(내가 올린 사진이 있는 아이) · 내 댓글(아이·게시판)에 달린
     새 댓글 · 좋아요를 모아 보여 주고, 탭하면 그 글/아이로 직행한다.
   - 같은 조회에서 public_profiles(level, exp) 도 한 줄 읽어 3D 마당 ↔ 커뮤니티 레벨을 맞춘다(exp.applyServerRow).
   - 벨 빨간 점 = 마지막으로 알림을 연 시각(seen)보다 새 알림이 있을 때. 시트를 열면 모두 읽음 처리. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import { sbGet } from '../api.js';
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import * as exp from '../data/exp.js';
import { esc, nicknameOf, relTime } from '../data/format.js';
import * as link from './link.js';

const SYNC_COOLDOWN = 30000;
const SEEN_PREFIX = 'naesaba_v4_notif_seen:';
const LIST_PREFIX = 'naesaba_v4_notif_list:';

const HEART_ICO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="#42C4A4" aria-hidden="true"><path d="M12 20.4s-7.4-4.5-9.3-8.6C1.3 8.6 3.5 5 6.9 5c2 0 3.7 1.1 5.1 2.8C13.4 6.1 15.1 5 17.1 5c3.4 0 5.6 3.6 4.2 6.8-1.9 4.1-9.3 8.6-9.3 8.6Z"/></svg>';
const CMT_ICO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#0e8577" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5c0 3.6-3.6 6.5-8 6.5-1 0-2-.15-2.9-.42L4.5 19.5l1.1-3.3C4.6 15 4 13.3 4 11.5 4 7.9 7.6 5 12 5s8 2.9 8 6.5Z"/></svg>';

let el = null, listEl = null, subEl = null, noteEl = null;
let built = false;
let uid = '';
let items = [];
let seenAt = 0;
let unread = 0;
let lastRun = 0;
let busy = false;
let lastOk = false;
let syncedUid = '';
let lastSyncAt = 0;
let lastError = '';

function emit() {
  try { window.dispatchEvent(new CustomEvent('v4:notif', { detail: { unread: unread, count: items.length, seenAt: seenAt } })); } catch (e) { /* 무시 */ }
}
function emitSync() {
  try { window.dispatchEvent(new CustomEvent('v4:notif-sync', { detail: { at: lastSyncAt, ok: lastOk } })); } catch (e) { /* 무시 */ }
}

function arrOf(r) { return Array.isArray(r) ? r : []; }
function getArr(path) {
  return sbGet(path, { timeoutMs: 8000 }).then(arrOf).catch(function () { return null; });
}
function tsOf(iso) { const t = Date.parse(String(iso || '')); return isNaN(t) ? 0 : t; }
function inList(ids) { return 'in.(' + ids.map(encodeURIComponent).join(',') + ')'; }
function nickOfCtx() { return String(nicknameOf(authMachine.getContext()) || '').trim(); }
function dogNameOf(id) {
  const lite = store.peekDogLite(id);
  return lite && lite.name ? String(lite.name) : String(id || '아이');
}

/* ---------- 저장된 목록/읽음 시각 ---------- */
function readSeen(u) {
  try { const v = Number(localStorage.getItem(SEEN_PREFIX + u)); return isFinite(v) && v > 0 ? v : 0; } catch (e) { return 0; }
}
function writeSeen(u, ms) { try { localStorage.setItem(SEEN_PREFIX + u, String(ms)); } catch (e) { /* 무시 */ } }
function readList(u) {
  try {
    const raw = localStorage.getItem(LIST_PREFIX + u);
    const o = raw ? JSON.parse(raw) : null;
    return Array.isArray(o) ? o.filter(function (x) { return x && x.id && x.target && x.target.kind && x.target.id; }) : [];
  } catch (e) { return []; }
}
function writeList(u, list) { try { localStorage.setItem(LIST_PREFIX + u, JSON.stringify(list.slice(0, 40))); } catch (e) { /* 무시 */ } }

function recountUnread() {
  let n = 0;
  for (let i = 0; i < items.length; i++) if ((Number(items[i].ts) || 0) > seenAt) n++;
  unread = n;
}

function loadCached(u) {
  uid = String(u || '');
  seenAt = readSeen(uid);
  items = readList(uid);
  if (!seenAt) { seenAt = Date.now(); writeSeen(uid, seenAt); }   /* 첫 사용 — 지금부터 새 알림만 빨간 점 */
  recountUnread();
  emit();
}

/* ---------- 조회 (앱 열 때 1회 + 복귀 시 30초 쿨다운 1회) ---------- */
async function syncNow(force) {
  if (authMachine.getState() !== 'LOGGED_IN') return { ok: false, reason: 'guest' };
  const u = store.currentUid();
  if (!u) return { ok: false, reason: 'nouid' };
  const now = Date.now();
  if (!force && busy) return { ok: false, reason: 'busy' };
  if (!force && (now - lastRun) < SYNC_COOLDOWN) return { ok: false, reason: 'cooldown' };
  lastRun = now;
  busy = true;
  if (uid !== u) loadCached(u);
  const myNick = nickOfCtx();
  const encNick = encodeURIComponent(myNick);
  const encUid = encodeURIComponent(u);
  const myDogs = (typeof feed.myPhotoDogIds === 'function') ? feed.myPhotoDogIds() : [];
  lastError = '';

  try {
    /* 1단계 — 내 글 · 내 댓글 · 내가 사진 올린 아이 · (같은 김에) 3D 레벨 공용 읽기 */
    const first = await Promise.all([
      getArr('board_posts?select=id,title&author=eq.' + encNick + '&limit=60'),
      getArr('dog_comments?select=id,dog_id&user_id=eq.' + encUid + '&order=created_at.desc&limit=60'),
      getArr('board_comments?select=id,post_id&author=eq.' + encNick + '&order=created_at.desc&limit=60'),
      sbGet('public_profiles?select=id,level,exp&id=eq.' + encUid + '&limit=1', { timeoutMs: 8000 }).catch(function () { return null; }),
    ]);
    const myPosts = first[0] || [];
    const myDogC = first[1] || [];
    const myBoardC = first[2] || [];
    const pub = first[3];
    if (Array.isArray(pub) && pub[0]) exp.applyServerRow(pub[0]);

    const postTitle = new Map();
    myPosts.forEach(function (p) { if (p && p.id) postTitle.set(String(p.id), String(p.title || '')); });
    const postIds = Array.from(postTitle.keys());
    const dogCdog = new Map();
    myDogC.forEach(function (c) { if (c && c.id) dogCdog.set(String(c.id), String(c.dog_id || '')); });
    const dogCIds = Array.from(dogCdog.keys());
    const boardCpost = new Map();
    myBoardC.forEach(function (c) { if (c && c.id) boardCpost.set(String(c.id), String(c.post_id || '')); });
    const boardCIds = Array.from(boardCpost.keys());

    /* 2단계 — 그 글·댓글·아이에 달린 새 반응 (있는 것만) */
    const jobs = [];
    if (postIds.length) {
      jobs.push(getArr('board_comments?select=id,post_id,author,body,created_at&post_id=' + inList(postIds) + '&order=created_at.desc&limit=30'));
      jobs.push(getArr('board_post_likes?select=post_id,user_id,created_at&post_id=' + inList(postIds) + '&order=created_at.desc&limit=40'));
    }
    if (dogCIds.length) {
      jobs.push(getArr('comment_likes?select=comment_type,comment_id,user_id,created_at&comment_type=eq.dog&comment_id=' + inList(dogCIds) + '&order=created_at.desc&limit=40'));
    }
    if (boardCIds.length) {
      jobs.push(getArr('comment_likes?select=comment_type,comment_id,user_id,created_at&comment_type=eq.board&comment_id=' + inList(boardCIds) + '&order=created_at.desc&limit=40'));
    }
    if (myDogs.length) {
      jobs.push(getArr('dog_comments?select=id,dog_id,author_name,user_id,content,created_at&dog_id=' + inList(myDogs.slice(0, 40)) + '&order=created_at.desc&limit=30'));
      jobs.push(getArr('dog_likes?select=dog_id,user_key,created_at&dog_id=' + inList(myDogs.slice(0, 40)) + '&order=created_at.desc&limit=40'));
    }
    const res = await Promise.all(jobs);
    let k = 0;
    const postComments = postIds.length ? (res[k++] || []) : [];
    const postLikes = postIds.length ? (res[k++] || []) : [];
    const dogCmLikes = dogCIds.length ? (res[k++] || []) : [];
    const boardCmLikes = boardCIds.length ? (res[k++] || []) : [];
    const myDogComments = myDogs.length ? (res[k++] || []) : [];
    const myDogLikes = myDogs.length ? (res[k++] || []) : [];
    lastOk = !!(first[0] || first[1] || first[2]);
    lastSyncAt = Date.now();

    /* 좋아요 누른 사람 닉네임 — 새 좋아요가 있을 때만 한 번 (없으면 0회) */
    const wantUids = new Set();
    postLikes.forEach(function (l) { if (l && l.user_id && String(l.user_id) !== u) wantUids.add(String(l.user_id)); });
    dogCmLikes.concat(boardCmLikes).forEach(function (l) { if (l && l.user_id && String(l.user_id) !== u) wantUids.add(String(l.user_id)); });
    const nickByUid = new Map();
    if (wantUids.size) {
      const ids = Array.from(wantUids).slice(0, 40);
      const profs = await getArr('public_profiles?select=id,nickname&id=' + inList(ids) + '&limit=40');
      (profs || []).forEach(function (p) { if (p && p.id) nickByUid.set(String(p.id), String(p.nickname || '')); });
    }

    const uk = feed.userKey();
    const out = [];
    const push = function (o) { if (o && o.id && o.target && o.target.id) out.push(o); };

    /* 내 글에 달린 댓글 */
    postComments.forEach(function (c) {
      if (!c || !c.id) return;
      const who = String(c.author || '누군가');
      if (myNick && who === myNick) return;
      const pid = String(c.post_id || '');
      push({ id: 'bc:' + c.id, type: 'comment', label: '내 글에 댓글', who: who, text: String(c.body || ''), title: postTitle.get(pid) || '', iso: c.created_at, ts: tsOf(c.created_at), target: { kind: 'post', id: pid } });
    });
    /* 내 글에 달린 하트 */
    postLikes.forEach(function (l) {
      if (!l) return;
      const lu = String(l.user_id || '');
      if (!lu || lu === u) return;
      const pid = String(l.post_id || '');
      push({ id: 'bpl:' + pid + ':' + lu + ':' + String(l.created_at || ''), type: 'like', label: '내 글에 하트', who: nickByUid.get(lu) || '누군가', text: '', title: postTitle.get(pid) || '', iso: l.created_at, ts: tsOf(l.created_at), target: { kind: 'post', id: pid } });
    });
    /* 내 댓글(아이)에 달린 하트 */
    dogCmLikes.forEach(function (l) {
      if (!l) return;
      const lu = String(l.user_id || '');
      if (!lu || lu === u) return;
      const cid = String(l.comment_id || '');
      const did = dogCdog.get(cid) || '';
      if (!did) return;
      push({ id: 'cld:' + cid + ':' + lu + ':' + String(l.created_at || ''), type: 'like', label: '내 댓글에 하트', who: nickByUid.get(lu) || '누군가', text: '', title: dogNameOf(did), iso: l.created_at, ts: tsOf(l.created_at), target: { kind: 'dog', id: did } });
    });
    /* 내 댓글(게시판)에 달린 하트 */
    boardCmLikes.forEach(function (l) {
      if (!l) return;
      const lu = String(l.user_id || '');
      if (!lu || lu === u) return;
      const cid = String(l.comment_id || '');
      const pid = boardCpost.get(cid) || '';
      if (!pid) return;
      push({ id: 'clb:' + cid + ':' + lu + ':' + String(l.created_at || ''), type: 'like', label: '내 댓글에 하트', who: nickByUid.get(lu) || '누군가', text: '', title: postTitle.get(pid) || '게시판 글', iso: l.created_at, ts: tsOf(l.created_at), target: { kind: 'post', id: pid } });
    });
    /* 내 사진이 있는 아이에 달린 새 댓글 */
    myDogComments.forEach(function (c) {
      if (!c || !c.id) return;
      if ((c.user_id && String(c.user_id) === u) || (myNick && String(c.author_name || '') === myNick)) return;
      const did = String(c.dog_id || '');
      push({ id: 'dc:' + c.id, type: 'comment', label: '내 사진에 댓글', who: String(c.author_name || '누군가'), text: String(c.content || ''), title: dogNameOf(did), iso: c.created_at, ts: tsOf(c.created_at), target: { kind: 'dog', id: did } });
    });
    /* 내 사진이 있는 아이에 달린 하트 */
    myDogLikes.forEach(function (l) {
      if (!l) return;
      if (String(l.user_key || '') === uk) return;   /* 내가 누른 하트 */
      const did = String(l.dog_id || '');
      push({ id: 'dl:' + did + ':' + String(l.user_key || '') + ':' + String(l.created_at || ''), type: 'like', label: '내 사진에 하트', who: '누군가', text: '', title: dogNameOf(did), iso: l.created_at, ts: tsOf(l.created_at), target: { kind: 'dog', id: did } });
    });

    /* 중복 제거 + 최신순 40개 */
    const seenIds = new Set();
    items = out.sort(function (a, b) { return (b.ts - a.ts) || (String(b.iso) > String(a.iso) ? 1 : -1); })
      .filter(function (it) { if (seenIds.has(it.id)) return false; seenIds.add(it.id); return true; })
      .slice(0, 40);
    writeList(u, items);
    recountUnread();
    emit();
    emitSync();
    if (isOpen()) render();
    return { ok: true, count: items.length, unread: unread };
  } catch (e) {
    lastError = String((e && e.message) || e);
    return { ok: false, reason: 'error', error: lastError };
  } finally {
    busy = false;
  }
}

function maybeSync() {
  if (authMachine.getState() !== 'LOGGED_IN') return;
  if (busy) return;
  if (Date.now() - lastRun < SYNC_COOLDOWN) return;
  syncNow(false);
}

/* ---------- 시트 ---------- */
function build() {
  if (built) return;
  built = true;
  el = document.createElement('section');
  el.className = 'v4-overlay v4-nt-overlay';
  el.id = 'v4-notif-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'v4nt-title');
  el.innerHTML = [
    '<div class="v4-sheet v4nt-sheet" role="document">',
    '  <header class="v4nt-head">',
    '    <h2 class="v4-sheet-title" id="v4nt-title">새 알림</h2>',
    '    <button type="button" class="v4-overlay-close" data-close aria-label="닫기">×</button>',
    '  </header>',
    '  <p class="v4nt-sub" id="v4nt-sub">내 글 · 사진 · 댓글에 달린 반응을 모아 두었어요.</p>',
    '  <ul class="v4nt-list" id="v4nt-list"></ul>',
    '  <p class="v4nt-note" id="v4nt-note" role="status"></p>',
    '</div>',
  ].join('\n');
  document.body.appendChild(el);
  listEl = el.querySelector('#v4nt-list');
  subEl = el.querySelector('#v4nt-sub');
  noteEl = el.querySelector('#v4nt-note');

  overlayManager.registerOverlay({
    id: 'notif', el: el, dismissible: true, ttlMs: 5 * 60 * 1000,
    onClose: function () { /* 목록은 메모리에 그대로 둔다 */ },
  });
  el.addEventListener('click', function (e) {
    if (e.target === el) { overlayManager.closeOverlay('notif', 'backdrop'); return; }
    if (e.target.closest('[data-close]')) { overlayManager.closeOverlay('notif', 'close_button'); return; }
    const row = e.target.closest('[data-nt-kind]');
    if (!row) return;
    const kind = row.getAttribute('data-nt-kind');
    const id = row.getAttribute('data-nt-id') || '';
    overlayManager.closeOverlay('notif', 'picked');
    if (!id) return;
    if (kind === 'dog') link.openDog(id);
    else if (kind === 'post') link.openPost(id);
  });
}

function itemHtml(it) {
  const isLike = it.type === 'like';
  const who = it.who ? '<strong>' + esc(it.who) + '</strong> ' : '';
  const body = it.text ? who + esc(it.text) : (it.who ? who : '');
  const title = it.title ? '<span class="v4nt-title">' + esc(it.title) + '</span>' : '';
  const fresh = (Number(it.ts) || 0) > seenAt;
  return '<li class="v4nt-item' + (fresh ? ' is-new' : '') + '">' +
    '<button type="button" class="v4nt-row" data-nt-kind="' + esc(it.target.kind) + '" data-nt-id="' + esc(it.target.id) + '">' +
      '<span class="v4nt-ico ' + (isLike ? 'is-like' : 'is-comment') + '" aria-hidden="true">' + (isLike ? HEART_ICO : CMT_ICO) + '</span>' +
      '<span class="v4nt-main">' +
        '<span class="v4nt-label">' + esc(it.label || '새 반응') + title + '</span>' +
        (body ? '<span class="v4nt-text">' + body + '</span>' : '') +
        '<span class="v4nt-time">' + esc(relTime(it.iso)) + '</span>' +
      '</span>' +
      '<span class="v4nt-go" aria-hidden="true">›</span>' +
    '</button>' +
  '</li>';
}

function render() {
  if (!built || !listEl) return;
  if (!items.length) {
    listEl.innerHTML = '<li class="v4nt-empty">아직 새 알림이 없어요.<br>내 글 · 사진 · 댓글에 댓글이나 하트가 달리면 여기에 모아 보여 드려요.</li>';
  } else {
    listEl.innerHTML = items.map(itemHtml).join('');
  }
  if (noteEl) {
    noteEl.textContent = busy ? '새 알림을 확인하는 중…' : '앱을 열거나 다시 돌아올 때만 새 알림을 확인해요 (폴링 없음).';
  }
  if (subEl) subEl.textContent = items.length ? ('최근 반응 ' + items.length + '개 · 누르면 바로 이동해요') : '내 글 · 사진 · 댓글에 달린 반응을 모아 두었어요.';
}

function markSeen() {
  if (!uid) return;
  seenAt = Date.now();
  writeSeen(uid, seenAt);
  recountUnread();
  emit();
}

export function open() {
  build();
  if (!uid || uid !== store.currentUid()) loadCached(store.currentUid());
  render();
  overlayManager.openOverlay('notif');
  markSeen();
  if (isOpen()) render();      /* 읽음 표시(굵은 점) 반영 */
  maybeSync();                 /* 쿨다운(30초) 지났을 때만 조용히 한 번 */
}
export function close() { if (isOpen()) overlayManager.closeOverlay('notif', 'closed'); }
export function isOpen() { return !!(el && overlayManager.getStack().indexOf('notif') >= 0); }

export function onAuth(state) {
  if (state === 'LOGGED_IN') {
    const u = store.currentUid();
    if (!u) return;
    if (uid !== u) loadCached(u);
    if (syncedUid !== u) { syncedUid = u; syncNow(true); }   /* 앱 열 때 1회 */
  } else {
    uid = ''; items = []; unread = 0; seenAt = 0; syncedUid = '';
    emit();
  }
}

export function initNotif() {
  build();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) maybeSync(); });
  window.addEventListener('pageshow', function (e) { if (e && e.persisted) maybeSync(); });
  window.addEventListener('focus', function () { maybeSync(); });
}

export function debug() {
  return {
    uid: uid, count: items.length, unread: unread, seenAt: seenAt,
    lastRun: lastRun, busy: busy, lastOk: lastOk, lastSyncAt: lastSyncAt, lastError: lastError,
    open: isOpen(),
    items: items.slice(0, 12).map(function (it) { return { id: it.id, type: it.type, label: it.label, who: it.who, text: it.text, title: it.title, target: it.target, ts: it.ts }; }),
  };
}
