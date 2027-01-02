/* 내사바 v4 · m-v3 · 유저용 알림 종 (v4.19 · 90번)
   - 폴링 0회: 앱을 열 때 1회 + 앱으로 돌아올 때(30초 쿨다운) 1회만 가볍게 조회한다.
   - 내 글(게시판) · 내 사진(내가 올린 사진이 있는 아이) · 내 댓글(아이·게시판)에 달린
     새 댓글 · 좋아요를 모아 보여 주고, 탭하면 그 글/아이로 직행한다.
   - 같은 조회에서 public_profiles(level, exp) 도 한 줄 읽어 산책 화면 ↔ 커뮤니티 레벨을 맞춘다(exp.applyServerRow).
   - 벨 빨간 점 = 마지막으로 알림을 연 시각(seen)보다 새 알림이 있을 때. 시트를 열면 모두 읽음 처리.
   - v4.23c(0원 · DB 스키마 변경 0): '내 댓글 뒤에 새 댓글' — 이미 읽는 내 댓글(myBoardC · myDogC)에 created_at 을 함께 받아
     내가 마지막으로 댓글 단 시각을 기억하고, 그 글·아이의 최근 댓글 중 내 댓글보다 뒤에 다른 사람이 단 댓글을
     '내 댓글 뒤에 새 댓글' 로 알림에 더한다(누르면 그 글이나 아이로 직행). '내 글에 댓글' · '내 사진에 댓글' 과
     같은 댓글은 한 번만 나온다.
   - v4.23(0원 · DB 스키마 변경 0): 종 시트 맨 위에 '업데이트 소식' 추가 — 정적 파일 v4/updates.json(최신이 맨 앞)을
     읽어 최신 버전 소식을 보여 준다. 마지막으로 본 버전(naesaba_v4_seen_update)과 다르면 종에 빨간 점,
     종을 열면 본 것으로 기록해 점을 지운다. 폴링 0회(앱 열 때 1회 · 종 열 때 5분 쿨다운 1회) · 로그인 전에도 동작. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import { sbGet } from '../api.js';
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import * as exp from '../data/exp.js';
import * as autoPhoto from '../data/autoPhoto.js';
import { esc, nicknameOf, relTime } from '../data/format.js';
import * as link from './link.js';

const SYNC_COOLDOWN = 30000;
const SEEN_PREFIX = 'naesaba_v4_notif_seen:';
const LIST_PREFIX = 'naesaba_v4_notif_list:';
const SEEN_UPDATE_KEY = 'naesaba_v4_seen_update';   /* v4.23: 마지막으로 본 업데이트 id */
const UPDATES_URL = './updates.json';
const UPDATES_TTL = 5 * 60 * 1000;

const HEART_ICO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="#42C4A4" aria-hidden="true"><path d="M12 20.4s-7.4-4.5-9.3-8.6C1.3 8.6 3.5 5 6.9 5c2 0 3.7 1.1 5.1 2.8C13.4 6.1 15.1 5 17.1 5c3.4 0 5.6 3.6 4.2 6.8-1.9 4.1-9.3 8.6-9.3 8.6Z"/></svg>';
const CMT_ICO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#0e8577" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5c0 3.6-3.6 6.5-8 6.5-1 0-2-.15-2.9-.42L4.5 19.5l1.1-3.3C4.6 15 4 13.3 4 11.5 4 7.9 7.6 5 12 5s8 2.9 8 6.5Z"/></svg>';

let el = null, listEl = null, subEl = null, noteEl = null, updatesEl = null;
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
/* v4.23: 업데이트 소식 (정적 updates.json) */
let updates = [];
let updatesLoaded = false;
let updatesLoading = null;
let updatesFetchedAt = 0;
let updateUnseen = false;

function emit() {
  recountUnread();
  const bellUnread = unread + (updateUnseen ? 1 : 0);
  try { window.dispatchEvent(new CustomEvent('v4:notif', { detail: { unread: unread, updateUnseen: updateUnseen, bellUnread: bellUnread, count: items.length, seenAt: seenAt } })); } catch (e) { /* 무시 */ }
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
/* 2027-01-02: 사진 하트도 누가 눌렀는지 닉네임을 보여 준다 · 로그인 안 한 손님·예전 하트는 '손님'
   아직 nickname 칸이 없는 DB 에서도 알림이 깨지지 않게, 실패하면 예전 조회로 한 번 더 읽는다 */
function getDogLikes(ids) {
  if (!ids.length) return Promise.resolve([]);
  const q = 'dog_likes?select=dog_id,user_key,nickname,created_at&dog_id=' + inList(ids) + '&order=created_at.desc&limit=40';
  return sbGet(q, { timeoutMs: 8000 }).then(arrOf).catch(function () {
    return getArr('dog_likes?select=dog_id,user_key,created_at&dog_id=' + inList(ids) + '&order=created_at.desc&limit=40').then(function (r) { return r || []; });
  });
}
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

/* ---------- v4.23: 업데이트 소식 (v4/updates.json · 정적 파일 · DB 쓰기 0) ---------- */
function seenUpdateId() {
  try { return String(localStorage.getItem(SEEN_UPDATE_KEY) || ''); } catch (e) { return ''; }
}
function latestUpdateId() {
  return (updates.length && updates[0]) ? String(updates[0].id || updates[0].version || '') : '';
}
function recountUpdateUnseen() {
  const id = latestUpdateId();
  updateUnseen = !!id && seenUpdateId() !== id;
}
function ensureUpdates(force) {
  if (updatesLoading && !force) return updatesLoading;
  if (!force && updatesLoaded && (Date.now() - updatesFetchedAt) < UPDATES_TTL) return Promise.resolve(updates);
  updatesLoading = fetch(UPDATES_URL, { cache: 'no-cache' })
    .then(function (res) { if (!res.ok) throw new Error('http_' + res.status); return res.json(); })
    .then(function (arr) {
      updates = Array.isArray(arr) ? arr.filter(function (u) { return u && typeof u === 'object' && (u.id || u.version); }) : [];
      updatesLoaded = true; updatesFetchedAt = Date.now();
      recountUpdateUnseen();
      emit();
      if (isOpen()) render();
      return updates;
    })
    .catch(function () { recountUpdateUnseen(); return updates; })
    .then(function (v) { updatesLoading = null; return v; });
  return updatesLoading;
}
/* 종을 열면 최신 업데이트 id 를 '본 것'으로 기록 → 빨간 점 지움 */
function markUpdatesSeen() {
  const id = latestUpdateId();
  if (!id) return;
  if (seenUpdateId() === id) { recountUpdateUnseen(); return; }
  try { localStorage.setItem(SEEN_UPDATE_KEY, id); } catch (e) { /* 무시 */ }
  recountUpdateUnseen();
  emit();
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
    /* 1단계 — 내 글 · 내 댓글 · 내가 사진 올린 아이 · (같은 김에) 3D 레벨 공용 읽기
       v4.23c: 내 댓글의 created_at 도 함께 읽어 '내 댓글 뒤에 새 댓글'을 가린다 (DB 변경 0) */
    const first = await Promise.all([
      getArr('board_posts?select=id,title&author=eq.' + encNick + '&limit=60'),
      getArr('dog_comments?select=id,dog_id,created_at&user_id=eq.' + encUid + '&order=created_at.desc&limit=60'),
      getArr('board_comments?select=id,post_id,created_at&author=eq.' + encNick + '&order=created_at.desc&limit=60'),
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
    /* v4.23f: 옛 자동 사진 글('사진 · OO 새 사진이 올라왔어요')은 누르면 게시글 상세가 아니라 그 아이 피드(openDog)로 직행한다.
       제목의 아이 이름으로 dogId 를 찾으므로, 그런 제목이 보이는데 아이 명부가 아직 없으면 한 번 받아 온다. */
    const hasAutoTitleIn = function (map) {
      let hit = false;
      map.forEach(function (t) { if (autoPhoto.isAutoPhotoTitle(t)) hit = true; });
      return hit;
    };
    const ensureDogsForPhotoNotif = async function () {
      const cur = store.peekDogsIndex();
      if (cur && cur.length) return;
      try { await store.loadDogsIndex(); } catch (e0) { /* 아이 명부 없이도 알림은 그대로 */ }
    };
    if (hasAutoTitleIn(postTitle)) await ensureDogsForPhotoNotif();
    const postDog = new Map();   /* post id → dog id (자동 사진 글일 때만) */
    const notePostDog = function (pid, title) {
      const id = String(pid || '');
      if (!id || postDog.has(id)) return;
      if (!autoPhoto.isAutoPhotoTitle(title)) return;
      const hit = autoPhoto.resolveAutoPhotoDog({ title: title }, store.peekDogsIndex() || []);
      if (hit && hit.dogId) postDog.set(id, String(hit.dogId));
    };
    postTitle.forEach(function (t, pid) { notePostDog(pid, t); });
    const targetOfPost = function (pid) {
      const did = postDog.get(String(pid));
      return did ? { kind: 'dog', id: did } : { kind: 'post', id: String(pid) };
    };
    const dogCdog = new Map();
    const myDogLatest = new Map();   /* dog_id → 내가 마지막으로 댓글 단 시각(ms) */
    myDogC.forEach(function (c) {
      if (!c || !c.id) return;
      const did = String(c.dog_id || '');
      dogCdog.set(String(c.id), did);
      const t = tsOf(c.created_at);
      if (did && t > (myDogLatest.get(did) || 0)) myDogLatest.set(did, t);
    });
    const dogCIds = Array.from(dogCdog.keys());
    const myDogCmtDogs = Array.from(myDogLatest.keys());
    const boardCpost = new Map();
    const myBoardLatest = new Map();   /* post_id → 내가 마지막으로 댓글 단 시각(ms) */
    myBoardC.forEach(function (c) {
      if (!c || !c.id) return;
      const pid = String(c.post_id || '');
      boardCpost.set(String(c.id), pid);
      const t = tsOf(c.created_at);
      if (pid && t > (myBoardLatest.get(pid) || 0)) myBoardLatest.set(pid, t);
    });
    const boardCIds = Array.from(boardCpost.keys());
    const myBoardCmtPosts = Array.from(myBoardLatest.keys());
    const needTitleIds = myBoardCmtPosts.filter(function (pid) { return !postTitle.has(pid); }).slice(0, 40);

    /* 2단계 — 그 글·댓글·아이에 달린 새 반응 + (v4.23c) 내 댓글 단 글·아이의 최근 댓글 (있는 것만) */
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
      jobs.push(getDogLikes(myDogs.slice(0, 40)));
    }
    if (myBoardCmtPosts.length) {
      jobs.push(getArr('board_comments?select=id,post_id,author,body,created_at&post_id=' + inList(myBoardCmtPosts.slice(0, 40)) + '&order=created_at.desc&limit=40'));
    }
    if (myDogCmtDogs.length) {
      jobs.push(getArr('dog_comments?select=id,dog_id,author_name,user_id,content,created_at&dog_id=' + inList(myDogCmtDogs.slice(0, 40)) + '&order=created_at.desc&limit=40'));
    }
    if (needTitleIds.length) {
      jobs.push(getArr('board_posts?select=id,title&id=' + inList(needTitleIds) + '&limit=40'));
    }
    const res = await Promise.all(jobs);
    let k = 0;
    const postComments = postIds.length ? (res[k++] || []) : [];
    const postLikes = postIds.length ? (res[k++] || []) : [];
    const dogCmLikes = dogCIds.length ? (res[k++] || []) : [];
    const boardCmLikes = boardCIds.length ? (res[k++] || []) : [];
    const myDogComments = myDogs.length ? (res[k++] || []) : [];
    const myDogLikes = myDogs.length ? (res[k++] || []) : [];
    const followBoardComments = myBoardCmtPosts.length ? (res[k++] || []) : [];
    const followDogComments = myDogCmtDogs.length ? (res[k++] || []) : [];
    const extraTitles = needTitleIds.length ? (res[k++] || []) : [];
    (extraTitles || []).forEach(function (p) { if (p && p.id && !postTitle.has(String(p.id))) postTitle.set(String(p.id), String(p.title || '')); });
    /* v4.23f: 내가 댓글 단 글 중에서도 옛 자동 사진 글을 찾으면 알림 목표를 그 아이 피드로 */
    const extraAutoTitles = (extraTitles || []).filter(function (p) { return p && p.id && autoPhoto.isAutoPhotoTitle(p.title) && !postDog.has(String(p.id)); });
    if (extraAutoTitles.length) {
      await ensureDogsForPhotoNotif();
      extraAutoTitles.forEach(function (p) { notePostDog(String(p.id), String(p.title || '')); });
    }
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
    const boardSeenComment = new Set();
    postComments.forEach(function (c) {
      if (!c || !c.id) return;
      boardSeenComment.add(String(c.id));
      const who = String(c.author || '손님');
      if (myNick && who === myNick) return;
      const pid = String(c.post_id || '');
      push({ id: 'bc:' + c.id, type: 'comment', label: '내 글에 댓글', who: who, text: String(c.body || ''), title: postTitle.get(pid) || '', iso: c.created_at, ts: tsOf(c.created_at), target: targetOfPost(pid) });
    });
    /* 내 글에 달린 하트 */
    postLikes.forEach(function (l) {
      if (!l) return;
      const lu = String(l.user_id || '');
      if (!lu || lu === u) return;
      const pid = String(l.post_id || '');
      push({ id: 'bpl:' + pid + ':' + lu + ':' + String(l.created_at || ''), type: 'like', label: '내 글에 하트', who: nickByUid.get(lu) || '손님', text: '', title: postTitle.get(pid) || '', iso: l.created_at, ts: tsOf(l.created_at), target: targetOfPost(pid) });
    });
    /* 내 댓글(아이)에 달린 하트 */
    dogCmLikes.forEach(function (l) {
      if (!l) return;
      const lu = String(l.user_id || '');
      if (!lu || lu === u) return;
      const cid = String(l.comment_id || '');
      const did = dogCdog.get(cid) || '';
      if (!did) return;
      push({ id: 'cld:' + cid + ':' + lu + ':' + String(l.created_at || ''), type: 'like', label: '내 댓글에 하트', who: nickByUid.get(lu) || '손님', text: '', title: dogNameOf(did), iso: l.created_at, ts: tsOf(l.created_at), target: { kind: 'dog', id: did } });
    });
    /* 내 댓글(게시판)에 달린 하트 */
    boardCmLikes.forEach(function (l) {
      if (!l) return;
      const lu = String(l.user_id || '');
      if (!lu || lu === u) return;
      const cid = String(l.comment_id || '');
      const pid = boardCpost.get(cid) || '';
      if (!pid) return;
      push({ id: 'clb:' + cid + ':' + lu + ':' + String(l.created_at || ''), type: 'like', label: '내 댓글에 하트', who: nickByUid.get(lu) || '손님', text: '', title: postTitle.get(pid) || '게시판 글', iso: l.created_at, ts: tsOf(l.created_at), target: targetOfPost(pid) });
    });
    /* 내 사진이 있는 아이에 달린 새 댓글 */
    const dogSeenComment = new Set();
    myDogComments.forEach(function (c) {
      if (!c || !c.id) return;
      dogSeenComment.add(String(c.id));
      if ((c.user_id && String(c.user_id) === u) || (myNick && String(c.author_name || '') === myNick)) return;
      const did = String(c.dog_id || '');
      push({ id: 'dc:' + c.id, type: 'comment', label: '내 사진에 댓글', who: String(c.author_name || '손님'), text: String(c.content || ''), title: dogNameOf(did), iso: c.created_at, ts: tsOf(c.created_at), target: { kind: 'dog', id: did } });
    });
    /* v4.23c: 내 댓글 뒤에 다른 사람이 새 댓글 — 내가 마지막으로 댓글 단 시각보다 뒤에 달린 댓글만
       · '내 글에 댓글' · '내 사진에 댓글' 로 이미 올라간 같은 댓글은 다시 넣지 않는다 */
    followBoardComments.forEach(function (c) {
      if (!c || !c.id) return;
      const cid = String(c.id);
      if (boardSeenComment.has(cid)) return;
      const pid = String(c.post_id || '');
      const myLast = myBoardLatest.get(pid) || 0;
      if (!pid || !myLast) return;
      const who = String(c.author || '손님');
      if (myNick && who === myNick) return;
      if (tsOf(c.created_at) <= myLast) return;
      push({ id: 'bcf:' + cid, type: 'comment', label: '내 댓글 뒤에 새 댓글', who: who, text: String(c.body || ''), title: postTitle.get(pid) || '게시판 글', iso: c.created_at, ts: tsOf(c.created_at), target: targetOfPost(pid) });
    });
    followDogComments.forEach(function (c) {
      if (!c || !c.id) return;
      const cid = String(c.id);
      if (dogSeenComment.has(cid)) return;
      const did = String(c.dog_id || '');
      const myLast = myDogLatest.get(did) || 0;
      if (!did || !myLast) return;
      if ((c.user_id && String(c.user_id) === u) || (myNick && String(c.author_name || '') === myNick)) return;
      if (tsOf(c.created_at) <= myLast) return;
      push({ id: 'dcf:' + cid, type: 'comment', label: '내 댓글 뒤에 새 댓글', who: String(c.author_name || '손님'), text: String(c.content || ''), title: dogNameOf(did), iso: c.created_at, ts: tsOf(c.created_at), target: { kind: 'dog', id: did } });
    });
    /* 내 사진이 있는 아이에 달린 하트 */
    myDogLikes.forEach(function (l) {
      if (!l) return;
      if (String(l.user_key || '') === uk) return;   /* 내가 누른 하트 */
      const did = String(l.dog_id || '');
      const dWho = String(l.nickname || '').trim() || '손님';
      push({ id: 'dl:' + did + ':' + String(l.user_key || '') + ':' + String(l.created_at || ''), type: 'like', label: '내 사진에 하트', who: dWho, text: '', title: dogNameOf(did), iso: l.created_at, ts: tsOf(l.created_at), target: { kind: 'dog', id: did } });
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
    '    <h2 class="v4-sheet-title" id="v4nt-title">알림 · 새 소식</h2>',
    '    <button type="button" class="v4-overlay-close" data-close aria-label="닫기">×</button>',
    '  </header>',
    '  <section class="v4nt-updates" id="v4nt-updates" aria-label="업데이트 소식"></section>',
    '  <div class="v4nt-personal">',
    '    <h3 class="v4nt-sec-title">내 활동 알림</h3>',
    '    <p class="v4nt-sub" id="v4nt-sub">내 글 · 사진 · 댓글에 달린 반응을 모아 두었어요.</p>',
    '    <ul class="v4nt-list" id="v4nt-list"></ul>',
    '    <p class="v4nt-note" id="v4nt-note" role="status"></p>',
    '  </div>',
    '</div>',
  ].join('\n');
  document.body.appendChild(el);
  listEl = el.querySelector('#v4nt-list');
  subEl = el.querySelector('#v4nt-sub');
  noteEl = el.querySelector('#v4nt-note');
  updatesEl = el.querySelector('#v4nt-updates');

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
  renderUpdates();
  const logged = authMachine.getState() === 'LOGGED_IN';
  if (!logged) {
    listEl.innerHTML = '<li class="v4nt-empty">로그인하면 내 글 · 사진 · 댓글에 달린 반응을 여기에 모아 보여 드려요.</li>';
  } else if (!items.length) {
    listEl.innerHTML = '<li class="v4nt-empty">아직 새 알림이 없어요.<br>내 글 · 사진 · 댓글에 댓글이나 하트가 달리면 여기에 모아 보여 드려요.</li>';
  } else {
    listEl.innerHTML = items.map(itemHtml).join('');
  }
  if (noteEl) {
    noteEl.textContent = !logged ? '' : (busy ? '새 알림을 확인하는 중…' : '앱을 열거나 다시 돌아올 때만 새 알림을 확인해요 (폴링 없음).');
  }
  if (subEl) subEl.textContent = (logged && items.length) ? ('최근 반응 ' + items.length + '개 · 누르면 바로 이동해요') : '내 글 · 사진 · 댓글에 달린 반응을 모아 두었어요.';
}

/* ---------- v4.23: 업데이트 소식 카드 (시트 맨 위) ---------- */
function updateCardHtml(u, newest) {
  const id = String(u.id || u.version || '');
  const title = String(u.title || '새 소식');
  const date = String(u.date || '');
  if (!newest) {
    return '<li class="v4up-old-row"><span class="v4up-old-ver">' + esc(id) + '</span><span class="v4up-old-title">' + esc(title) + '</span><span class="v4up-old-date">' + esc(date) + '</span></li>';
  }
  const lines = Array.isArray(u.items) ? u.items : [];
  return '<article class="v4up-card" data-update-id="' + esc(id) + '">' +
    '<div class="v4up-top"><span class="v4up-badge">업데이트</span><span class="v4up-ver">' + esc(id) + '</span>' + (date ? '<span class="v4up-date">' + esc(date) + '</span>' : '') + '</div>' +
    '<h3 class="v4up-title">' + esc(title) + '</h3>' +
    (lines.length ? '<ul class="v4up-list">' + lines.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
  '</article>';
}

function renderUpdates() {
  if (!updatesEl) return;
  if (!updates.length) {
    updatesEl.innerHTML = updatesLoaded ? '' : '<p class="v4up-empty">새 소식을 불러오는 중…</p>';
    return;
  }
  const newest = updates[0];
  const older = updates.slice(1);
  updatesEl.innerHTML = updateCardHtml(newest, true) +
    (older.length ? '<details class="v4up-old"><summary>지난 소식 보기 (' + older.length + ')</summary><ul class="v4up-old-list">' + older.map(function (u) { return updateCardHtml(u, false); }).join('') + '</ul></details>' : '');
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
  ensureUpdates(false);
  render();
  overlayManager.openOverlay('notif');
  markSeen();
  markUpdatesSeen();           /* v4.23: 종을 열면 최신 업데이트를 본 것으로 → 빨간 점 지움 */
  if (isOpen()) render();      /* 읽음 표시(굵은 점) 반영 */
  maybeSync();                 /* 쿨다운(30초) 지났을 때만 조용히 한 번 */
}
export function close() { if (isOpen()) overlayManager.closeOverlay('notif', 'closed'); }
export function isOpen() { return !!(el && overlayManager.getStack().indexOf('notif') >= 0); }

export function onAuth(state) {
  ensureUpdates(false);
  if (state === 'LOGGED_IN') {
    const u = store.currentUid();
    if (!u) { emit(); return; }
    if (uid !== u) loadCached(u);
    if (syncedUid !== u) { syncedUid = u; syncNow(true); }   /* 앱 열 때 1회 */
  } else {
    uid = ''; items = []; unread = 0; seenAt = 0; syncedUid = '';
    emit();
  }
}

export function initNotif() {
  build();
  ensureUpdates(false);        /* v4.23: 앱을 열 때 updates.json 1회만 가볍게 확인 (폴링 0회) */
  document.addEventListener('visibilitychange', function () { if (!document.hidden) maybeSync(); });
  window.addEventListener('pageshow', function (e) { if (e && e.persisted) maybeSync(); });
  window.addEventListener('focus', function () { maybeSync(); });
}

export function debug() {
  return {
    uid: uid, count: items.length, unread: unread, seenAt: seenAt,
    lastRun: lastRun, busy: busy, lastOk: lastOk, lastSyncAt: lastSyncAt, lastError: lastError,
    open: isOpen(),
    followCount: items.filter(function (it) { return /^(bcf|dcf):/.test(String(it.id || '')); }).length,
    updates: { loaded: updatesLoaded, count: updates.length, latestId: latestUpdateId(), seenId: seenUpdateId(), unseen: updateUnseen },
    items: items.slice(0, 12).map(function (it) { return { id: it.id, type: it.type, label: it.label, who: it.who, text: it.text, title: it.title, target: it.target, ts: it.ts }; }),
  };
}
