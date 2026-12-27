/* 내사바 v4 · m-v3 · 아이들 인스타 피드 데이터 (좋아요 · 댓글 · 사진 올리기 · 사진 순서)
   - 좋아요: dog_likes (dog_id, user_key) — v3(main) 와 같은 공용 테이블(yugidogtv-v2).
     v4 는 자기 방문자 키(naesaba_v4_uk)를 쓴다. 로그인 전에도 방문자 키로 좋아요 가능(v3 와 동일).
   - 댓글: dog_comments (id, dog_id, author_name, user_id, content, created_at) — 로그인한 사람만 남긴다.
   - 사진 올리기: RPC naesaba_append_dog_photo(p_dog_id, p_photo) 로 dogs.photos 에 추가(공용 DB).
     올린 사진은 이번 화면에서는 바로 보이고, 게시판에도 '사진 새 소식' 글을 best-effort 로 남긴다.
   - 목록·피드 사진은 정적 WebP 썸네일(photoMap)만 부른다 → 첫 화면 페이로드를 작게 유지.
   - 사진이 있는 아이가 항상 먼저(최근 갱신 순), 사진 없는 아이는 맨 아래(방 필터에서도 동일).
   - v4.10 최신 사진순 자동 정렬:
       · DB dogs.photos 는 오래된 것→새 것(끝에 append) 순서다 → 화면에는 뒤집어 최신 사진을 먼저 보여 준다.
       · 정적 photoMap 목록도 같은 순서(오래된→최신)라 뒤집어 쓴다. 이번 화면에서 올린 사진(OVERRIDES)은 맨 앞.
       · 이번 화면(또는 이 기기)에서 사진을 올린 아이는 updated_at 보다 우선해 피드 맨 위로 올린다. */
import * as authMachine from '../../m-v1/auth/authMachine.js';
import { getSession } from '../../m-v1/auth/authService.js';
import { sbGet, sbInsert, sbPost, sbDelete, sbRpc } from '../api.js';
import { esc, nicknameOf, kstDateKey, hashStr, seededRandom, seededShuffle } from './format.js';
import { dogPhotos, dogPhoto, dogHasPhoto } from './photoMap.js';

const UK_KEY = 'naesaba_v4_uk';
const UPLOAD_TS_KEY = 'naesaba_v4_photo_ts';   /* dogId → 사진을 올린 시각(ms). 이 기기에서 새로 올린 사진 순서를 기억 */
const OVERRIDES = new Map();   /* dogId → [새로 올린 사진 dataURL …] (이번 화면에서 바로 보기 — 최신이 [0]) */
const UPLOAD_TS = new Map();   /* dogId → 이 기기에서 마지막으로 사진을 올린 시각(ms) */

/* photoMap 정적 목록을 만들었을 때(2026-12-27) 이미 dogs.photos 에 들어 있던 사진 수.
   이 수를 넘는 DB 사진은 목록 생성 뒤에 새로 올라온 사진이라 가장 최신으로 본다. (나머지 아이는 0장) */
const DB_COUNT_AT_MAP = { d009: 2, d128: 1, d131: 1, x05: 1, x06: 1, x07: 1 };

let uploadTsLoaded = false;
function loadUploadTs() {
  if (uploadTsLoaded) return;
  uploadTsLoaded = true;
  try {
    const raw = localStorage.getItem(UPLOAD_TS_KEY);
    const o = raw ? JSON.parse(raw) : null;
    if (o && typeof o === 'object') {
      Object.keys(o).forEach(function (k) { const t = Number(o[k]); if (t > 0) UPLOAD_TS.set(String(k), t); });
    }
  } catch (e) { /* 무시 */ }
}
function saveUploadTs() {
  try {
    const o = {};
    const keys = Array.from(UPLOAD_TS.keys()).sort(function (a, b) { return UPLOAD_TS.get(b) - UPLOAD_TS.get(a); }).slice(0, 80);
    keys.forEach(function (k) { o[k] = UPLOAD_TS.get(k); });
    localStorage.setItem(UPLOAD_TS_KEY, JSON.stringify(o));
  } catch (e) { /* 무시 */ }
}
export function uploadTsOf(dogId) { loadUploadTs(); return UPLOAD_TS.get(String(dogId || '')) || 0; }
export function markPhotoUploaded(dogId, ts) {
  const id = String(dogId || '');
  if (!id) return 0;
  const t = ts || Date.now();
  UPLOAD_TS.set(id, t); saveUploadTs();
  return t;
}

const F = {
  likes: new Map(),        /* dogId → { n, me } */
  comments: new Map(),     /* dogId → [{id, author_name, user_id, content, created_at}] */
  loaded: false,
  loading: null,
  ts: 0,
  error: '',
};

function emit(what) {
  try { window.dispatchEvent(new CustomEvent('v4:feed', { detail: { what: what || 'all' } })); } catch (e) { /* 무시 */ }
}

/* 방문자 키 (v4 전용) — main 의 naesaba_uk 와 섞지 않는다 */
export function userKey() {
  try {
    let k = localStorage.getItem(UK_KEY);
    if (!k) { k = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); localStorage.setItem(UK_KEY, k); }
    return k;
  } catch (e) { return 'u_local'; }
}

export function currentUid() {
  const s = getSession();
  return (s && s.user && s.user.id) ? String(s.user.id) : '';
}
export function isLoggedIn() { return authMachine.getState() === 'LOGGED_IN'; }

/* ---------- 좋아요 ---------- */
export function likeOf(dogId) {
  const l = F.likes.get(String(dogId));
  return l ? { n: l.n || 0, me: !!l.me } : { n: 0, me: false };
}

export async function toggleLike(dogId) {
  const id = String(dogId || '');
  if (!id) return null;
  const cur = likeOf(id);
  const next = cur.me ? { n: Math.max(0, cur.n - 1), me: false } : { n: cur.n + 1, me: true };
  F.likes.set(id, next);
  emit('like:' + id);
  try {
    if (next.me) {
      try {
        await sbPost('dog_likes', { dog_id: id, user_key: userKey() }, { allowPublic: true, prefer: 'return=minimal' });
      } catch (e) {
        if (!e || e.status !== 409) throw e;
      }
    } else {
      await sbDelete('dog_likes?dog_id=eq.' + encodeURIComponent(id) + '&user_key=eq.' + encodeURIComponent(userKey()), { allowPublic: true });
    }
    return next;
  } catch (e) {
    F.likes.set(id, cur);
    emit('like:' + id);
    throw e;
  }
}

/* ---------- 댓글 ---------- */
export function commentsOf(dogId) {
  const a = F.comments.get(String(dogId));
  return Array.isArray(a) ? a : [];
}
export function commentCount(dogId) { return commentsOf(dogId).length; }

export function canModifyComment(c) {
  const uid = currentUid();
  return !!(uid && c && c.user_id && String(c.user_id) === uid);
}

export async function addComment(dogId, text) {
  const id = String(dogId || '');
  const body = String(text || '').trim().slice(0, 200);
  if (!id || !body) return { ok: false, code: 'empty' };
  if (!isLoggedIn()) return { ok: false, code: 'login' };
  const ctx = authMachine.getContext();
  const who = nicknameOf(ctx);
  const uid = currentUid();
  const list = commentsOf(id);
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i] || {};
    const mine = (uid && c.user_id && String(c.user_id) === uid) || (who && c.author_name === who);
    if (mine) {
      if (String(c.content || '').trim() === body) return { ok: false, code: 'dup' };
      const t = Date.parse(c.created_at || '');
      if (t && (Date.now() - t) < 10000) return { ok: false, code: 'fast' };
      break;
    }
  }
  const created = await sbInsert('dog_comments', { dog_id: id, author_name: who, user_id: uid || null, content: body });
  const row = (created && created.id) ? created : { id: 'local_' + Date.now(), dog_id: id, author_name: who, user_id: uid, content: body, created_at: new Date().toISOString() };
  const arr = commentsOf(id).slice();
  arr.push({ id: row.id, dog_id: row.dog_id || id, author_name: row.author_name || who, user_id: row.user_id || uid, content: row.content || body, created_at: row.created_at || new Date().toISOString() });
  F.comments.set(id, arr);
  emit('comment:' + id);
  return { ok: true, row: arr[arr.length - 1] };
}

export async function deleteComment(dogId, commentId) {
  const id = String(dogId || ''), cid = String(commentId || '');
  if (!id || !cid || !isLoggedIn()) return false;
  await sbDelete('dog_comments?id=eq.' + encodeURIComponent(cid));
  F.comments.set(id, commentsOf(id).filter(function (c) { return String(c.id) !== cid; }));
  emit('comment:' + id);
  return true;
}

/* ---------- 사진 (최신 사진이 항상 [0]) ---------- */
/* 이번 화면에서 올린 사진 — 최신이 [0] */
export function uploadsOf(dogId) {
  const a = OVERRIDES.get(String(dogId || ''));
  return Array.isArray(a) ? a.slice() : [];
}
/* 정적 photoMap 목록은 오래된→최신 순이라 뒤집어 최신 사진을 [0] 으로 */
export function staticPhotosNewestFirst(dogId) {
  return dogPhotos(String(dogId || '')).slice().reverse();
}
export function photosOf(dogId) {
  const id = String(dogId || '');
  return uploadsOf(id).concat(staticPhotosNewestFirst(id));
}
export function photoCountOf(dogId) { return photosOf(dogId).length; }
export function hasPhoto(dogId) { return photosOf(dogId).length > 0; }
export function coverPhoto(dogId) { return photosOf(dogId)[0] || dogPhoto(dogId) || ''; }

/* 상세 화면용 사진 목록 — 최신순.
   · 이번 화면에서 올린 사진(최신 먼저) → 정적 목록 생성 뒤에 올라온 DB 사진(최신 먼저) → 정적 목록(최신 먼저)
   · DB dogs.photos 는 RPC 가 끝에 append 하므로 오래된 것→새 것 순서다. */
export function orderedPhotosForDetail(dogId, dbPhotos) {
  const id = String(dogId || '');
  const stat = staticPhotosNewestFirst(id);
  const db = (Array.isArray(dbPhotos) ? dbPhotos : []).filter(function (u) { return typeof u === 'string' && u; });
  const known = DB_COUNT_AT_MAP[id] || 0;
  const extra = (db.length > known ? db.slice(known) : []).reverse();   /* 목록 생성 뒤 새로 올라온 사진 — 최신이 먼저 */
  const out = [];
  const seen = Object.create(null);
  function push(u) { if (!u || seen[u]) return; seen[u] = 1; out.push(u); }
  uploadsOf(id).forEach(push);
  extra.forEach(push);
  stat.forEach(push);
  return out;
}

/* 정렬 기준 시각: 이 기기에서 사진을 올린 시각 우선, 없으면 updated_at */
function photoOrderTs(dogId, updatedAt) {
  const up = uploadTsOf(dogId);
  const u = Date.parse(String(updatedAt || '')) || 0;
  return up > u ? up : u;
}

/* 사진 우선 정렬: 사진 있는 아이(최근 사진 순) → 사진 없는 아이(id 순) */
export function orderPhotoFirst(rows) {
  return (Array.isArray(rows) ? rows.slice() : []).sort(function (a, b) {
    const pa = hasPhoto(a.id) ? 1 : 0, pb = hasPhoto(b.id) ? 1 : 0;
    if (pa !== pb) return pb - pa;
    if (pa) {
      const ta = photoOrderTs(a.id, a.updated_at), tb = photoOrderTs(b.id, b.updated_at);
      if (ta !== tb) return tb - ta;
    }
    const ia = String(a.id || ''), ib = String(b.id || '');
    return ia < ib ? -1 : (ia > ib ? 1 : 0);
  });
}

/* 오늘의 아이 — 날짜 씨앗으로 사진 있는 아이 중 6마리를 결정적으로 고른다 */
export function pickTodayDogs(rows, dateKey, n) {
  const want = n || 6;
  const photoDogs = (Array.isArray(rows) ? rows : []).filter(function (d) { return hasPhoto(d.id); });
  if (!photoDogs.length) return [];
  const rnd = seededRandom(hashStr('v4today:' + (dateKey || kstDateKey())));
  return seededShuffle(photoDogs, rnd).slice(0, Math.min(want, photoDogs.length));
}

/* 사진 파일 → JPEG dataURL (긴 변 maxSide, 품질 q) */
function resizeToDataUrl(file, maxSide, q) {
  return new Promise(function (resolve, reject) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      try {
        URL.revokeObjectURL(url);
        let w = img.naturalWidth, h = img.naturalHeight;
        const sc = Math.min(1, maxSide / Math.max(w, h));
        w = Math.max(1, Math.round(w * sc)); h = Math.max(1, Math.round(h * sc));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(cv.toDataURL('image/jpeg', q));
      } catch (e) { reject(e); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

/* 사진 올리기: 로그인 필요. RPC 로 dogs.photos 에 추가하고, 이번 화면에 바로 반영한다. */
export async function uploadPhoto(dog, file) {
  if (!isLoggedIn()) return { ok: false, code: 'login' };
  if (!dog || !dog.id) return { ok: false, code: 'nodog' };
  if (!file || !file.type || file.type.indexOf('image/') !== 0) return { ok: false, code: 'notimage' };
  const dataUrl = await resizeToDataUrl(file, 520, 0.62);
  if (!dataUrl) return { ok: false, code: 'resize' };
  const res = await sbRpc('naesaba_append_dog_photo', { p_dog_id: String(dog.id), p_photo: dataUrl });
  if (!Array.isArray(res)) {
    /* RPC 가 배열을 안 돌려줘도 요청이 200 이면 성공으로 본다 */
    const arr = OVERRIDES.get(String(dog.id)) || [];
    arr.unshift(dataUrl); OVERRIDES.set(String(dog.id), arr);
    markPhotoUploaded(dog.id);
    emit('photo:' + dog.id);
    return { ok: true, dataUrl: dataUrl, photos: null };
  }
  const arr = OVERRIDES.get(String(dog.id)) || [];
  arr.unshift(dataUrl); OVERRIDES.set(String(dog.id), arr);
  markPhotoUploaded(dog.id);
  emit('photo:' + dog.id);
  /* 게시판에도 새 사진 소식 (best-effort — 실패해도 사진은 이미 올라갔다) */
  try {
    const who = nicknameOf(authMachine.getContext());
    await sbInsert('board_posts', {
      title: '사진 · ' + (dog.name || '아이') + ' 새 사진이 올라왔어요',
      body: '아이 피드에 새 사진이 올라왔어요!',
      author: who, tag: '자유글', image_url: dataUrl,
    });
  } catch (e) { /* 선택 사항 */ }
  return { ok: true, dataUrl: dataUrl, photos: res };
}

/* ---------- 서버에서 좋아요 · 댓글 한 번에 (가벼움: ~6 KB) ---------- */
export function isLoading() { return !!F.loading; }
export function isLoaded() { return !!F.loaded; }
export function feedError() { return F.error; }

export function load(force) {
  if (!force && F.loaded && Date.now() - F.ts < 30 * 1000) return Promise.resolve(F);
  if (F.loading && !force) return F.loading;
  F.loading = (async function () {
    try {
      const [lrows, crows] = await Promise.all([
        sbGet('dog_likes?select=dog_id,user_key&limit=5000', { timeoutMs: 12000 }),
        sbGet('dog_comments?select=id,dog_id,author_name,user_id,content,created_at&order=created_at.asc&limit=1000', { timeoutMs: 12000 }),
      ]);
      const uk = userKey();
      const likes = new Map();
      (Array.isArray(lrows) ? lrows : []).forEach(function (r) {
        const k = String(r.dog_id || '');
        if (!k) return;
        const o = likes.get(k) || { n: 0, me: false };
        o.n++; if (r.user_key === uk) o.me = true;
        likes.set(k, o);
      });
      const comments = new Map();
      (Array.isArray(crows) ? crows : []).forEach(function (r) {
        const k = String(r.dog_id || '');
        if (!k) return;
        const a = comments.get(k) || [];
        a.push({ id: r.id, dog_id: r.dog_id, author_name: r.author_name, user_id: r.user_id, content: r.content, created_at: r.created_at });
        comments.set(k, a);
      });
      F.likes = likes; F.comments = comments;
      F.loaded = true; F.ts = Date.now(); F.error = '';
    } catch (e) {
      F.error = '좋아요·댓글을 불러오지 못했어요.';
    } finally {
      F.loading = null;
      emit('all');
    }
    return F;
  })();
  return F.loading;
}

export function debug() {
  return { loaded: F.loaded, likes: F.likes.size, comments: F.comments.size, error: F.error, overrides: OVERRIDES.size, uploadTs: UPLOAD_TS.size };
}

export { esc };
