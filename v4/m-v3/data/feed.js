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
import { SB_URL, SB_KEY } from '../../m-v1/config/env.js';
import { sbGet, sbInsert, sbPost, sbDelete, sbRpc } from '../api.js';
import { esc, nicknameOf, kstDateKey, hashStr, seededRandom, seededShuffle } from './format.js';
import { dogPhotos, dogPhoto, dogHasPhoto, DB_PHOTO_SIGS } from './photoMap.js';

const UK_KEY = 'naesaba_v4_uk';
const UPLOAD_TS_KEY = 'naesaba_v4_photo_ts';   /* dogId → 사진을 올린 시각(ms). 이 기기에서 새로 올린 사진 순서를 기억 */
const OVERRIDES = new Map();   /* dogId → [새로 올린 사진 URL/dataURL …] (이번 화면에서 바로 보기 — 최신이 [0]) */
const UPLOAD_TS = new Map();   /* dogId → 이 기기에서 마지막으로 사진을 올린 시각(ms) */

/* ---------- v4.14 사진 업로드: Supabase Storage 공개 버킷 'dog-photos' ----------
   - 유저 업로드 사진: 긴 변 1080px · WebP 0.80 (미지원 브라우저는 JPEG 0.82) → toBlob()
   - 경로: dog-photos/<dogId>/<ts>_<rand>.webp  (Cache-Control: public, max-age=31536000, immutable)
   - 업로드 성공 → 공개 URL 을 naesaba_append_dog_photo(p_dog_id, p_photo) 로 dogs.photos 맨 앞에 추가
   - 아직 버킷/RLS SQL 전이라 404·400·403 이면 즉시 기존 base64(긴 변 840px · WebP 0.75) → RPC 로 안전 폴백 */
const STORAGE_BUCKET = 'dog-photos';
const STORAGE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const PHOTO_EDGE = 1080;          /* 긴 변 1080px */
const PHOTO_WEBP_Q = 0.80;        /* WebP 0.80 */
const PHOTO_JPEG_Q = 0.82;        /* WebP 미지원 브라우저 */
const FALLBACK_EDGE = 840;        /* Storage 실패 시 base64 폴백 — 840px WebP 0.75 */
const FALLBACK_WEBP_Q = 0.75;
const FALLBACK_JPEG_Q = 0.82;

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

/* 사진 하나의 중복 판정 키 — URL 은 주소 그대로, data URL 은 내용 지문(FNV 해시)으로 본다 */
function photoKey(u) {
  const s = String(u || '');
  return s.indexOf('data:') === 0 ? ('h' + hashStr(s)) : s;
}

/* 상세 화면용 사진 목록 — 최신순.
   v4.14 수리: 정적 목록(photoMap)과 DB 목록의 '개수·위치' 가정을 버리고 실제 URL·해시로 중복을 지운다.
   · DB dogs.photos 는 RPC(naesaba_append_dog_photo)가 맨 앞에 넣는다 → DB 순서가 곧 최신순이다.
     (예전에는 끝에 append 된다고 보고 slice(DB_COUNT_AT_MAP) 뒤집기를 했는데, 새 사진이 [0] 에 들어오면 가려졌다.)
   · 정적 목록에 이미 들어 있는 사진(같은 URL · 미리 만들어 둔 base64 지문 DB_PHOTO_SIGS)은 건너뛰고,
     목록 생성 뒤에 새로 들어온 사진을 DB 순서 그대로(최신이 [0]) 맨 앞에 둔다. */
export function orderedPhotosForDetail(dogId, dbPhotos) {
  const id = String(dogId || '');
  const stat = staticPhotosNewestFirst(id);
  const db = (Array.isArray(dbPhotos) ? dbPhotos : []).filter(function (u) { return typeof u === 'string' && u; });
  const out = [];
  const seen = Object.create(null);
  function push(u) { const k = photoKey(u); if (!u || seen[k]) return; seen[k] = 1; out.push(u); }

  /* 1) 이번 화면에서 올린 사진 (최신이 [0]) */
  uploadsOf(id).forEach(push);

  /* 2) DB 사진 중 '정적 목록에 없는 새 사진' — 최신순(DB 순서 그대로) */
  const statKeys = Object.create(null);
  stat.forEach(function (u) { statKeys[photoKey(u)] = 1; });
  const knownSigs = DB_PHOTO_SIGS[id] || [];
  db.forEach(function (u) {
    const k = photoKey(u);
    if (statKeys[k]) return;
    if (u.indexOf('data:') === 0 && knownSigs.indexOf(k) >= 0) return;
    push(u);
  });

  /* 3) 정적 목록(최신 먼저) */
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

/* ---------- 사진 변환 도우미 ---------- */
let webpSupport = null;
function supportsWebp() {
  if (webpSupport !== null) return webpSupport;
  try {
    const c = document.createElement('canvas'); c.width = 1; c.height = 1;
    webpSupport = c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
  } catch (e) { webpSupport = false; }
  return webpSupport;
}

function loadPhotoImage(file) {
  return new Promise(function (resolve, reject) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () { resolve({ img: img, url: url }); };
    img.onerror = function () { try { URL.revokeObjectURL(url); } catch (e) {} reject(new Error('image')); };
    img.src = url;
  });
}

/* 긴 변 maxSide 로 줄여 canvas 로 (흰 배경 합성 — 투명 PNG 도 깨지지 않게) */
function drawScaled(img, maxSide) {
  let w = img.naturalWidth || img.width || 1, h = img.naturalHeight || img.height || 1;
  const sc = Math.min(1, maxSide / Math.max(w, h));
  w = Math.max(1, Math.round(w * sc)); h = Math.max(1, Math.round(h * sc));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return cv;
}

/* 1080px WebP 0.80 (미지원 시 JPEG 0.82) — Storage 업로드용 Blob */
function encodePhotoBlob(file) {
  return loadPhotoImage(file).then(function (o) {
    const cv = drawScaled(o.img, PHOTO_EDGE);
    try { URL.revokeObjectURL(o.url); } catch (e) { /* 무시 */ }
    const webp = supportsWebp();
    const type = webp ? 'image/webp' : 'image/jpeg';
    const q = webp ? PHOTO_WEBP_Q : PHOTO_JPEG_Q;
    return new Promise(function (resolve, reject) {
      cv.toBlob(function (blob) {
        if (!blob) { reject(new Error('blob')); return; }
        resolve({ blob: blob, type: blob.type || type, ext: webp ? 'webp' : 'jpg', width: cv.width, height: cv.height });
      }, type, q);
    });
  });
}

/* 폴백: 840px WebP 0.75 dataURL (미지원 시 JPEG 0.82) */
function encodePhotoDataUrl(file) {
  return loadPhotoImage(file).then(function (o) {
    const cv = drawScaled(o.img, FALLBACK_EDGE);
    try { URL.revokeObjectURL(o.url); } catch (e) { /* 무시 */ }
    const webp = supportsWebp();
    return cv.toDataURL(webp ? 'image/webp' : 'image/jpeg', webp ? FALLBACK_WEBP_Q : FALLBACK_JPEG_Q);
  });
}

function fetchWithTimeout(url, opts, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs);
  return fetch(url, Object.assign({}, opts, { signal: ctrl.signal })).finally(function () { clearTimeout(timer); });
}

/* Supabase Storage 공개 버킷에 업로드 → 공개 URL 반환. 실패(404/400/403/네트워크)는 던져서 폴백하게 한다. */
async function uploadPhotoToStorage(dogId, enc) {
  const s = getSession();
  const token = s && s.access_token;
  if (!token) { const e = new Error('no_token'); e.code = 'no_token'; e.status = 401; throw e; }
  const safeDog = String(dogId).replace(/[^A-Za-z0-9_-]/g, '') || 'dog';
  const path = safeDog + '/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + enc.ext;
  let res;
  try {
    res = await fetchWithTimeout(SB_URL + '/storage/v1/object/' + STORAGE_BUCKET + '/' + path, {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + token,
        'Content-Type': enc.type,
        'Cache-Control': STORAGE_CACHE_CONTROL,
        'x-upsert': 'false',
      },
      body: enc.blob,
    }, 30000);
  } catch (e) {
    const err = new Error('storage_network'); err.code = 'storage'; err.status = 0; throw err;
  }
  if (!res.ok) {
    const err = new Error('storage_' + res.status); err.code = 'storage'; err.status = res.status; throw err;
  }
  return SB_URL + '/storage/v1/object/public/' + STORAGE_BUCKET + '/' + path;
}

/* 사진 올리기: 로그인 필요.
   1) 1080px WebP 0.80 Blob → Supabase Storage 업로드(성공 시 공개 URL)
   2) Storage 가 아직 없으면(버킷/정책 SQL 전 404·400·403) base64 840px WebP 0.75 폴백
   3) RPC naesaba_append_dog_photo 로 dogs.photos 맨 앞에 추가하고, 이번 화면에 바로 반영한다. */
export async function uploadPhoto(dog, file) {
  if (!isLoggedIn()) return { ok: false, code: 'login' };
  if (!dog || !dog.id) return { ok: false, code: 'nodog' };
  if (!file || !file.type || file.type.indexOf('image/') !== 0) return { ok: false, code: 'notimage' };
  const id = String(dog.id);
  let photoUrl = '';
  let mode = '';
  let storageStatus = 0;
  /* 1) Storage */
  try {
    const enc = await encodePhotoBlob(file);
    try {
      photoUrl = await uploadPhotoToStorage(id, enc);
      mode = 'storage';
    } catch (e1) { storageStatus = (e1 && e1.status) || -1; }
  } catch (e2) { /* 이미지 디코드 실패 → 아래에서 한 번 더 시도 */ }
  /* 2) 안전 폴백: base64 840px WebP 0.75 */
  if (!photoUrl) {
    try {
      photoUrl = await encodePhotoDataUrl(file);
      mode = 'base64';
    } catch (e3) { return { ok: false, code: 'resize' }; }
  }
  if (!photoUrl) return { ok: false, code: 'resize' };
  /* 3) dogs.photos 맨 앞에 추가 (RPC — 새 사진이 항상 [0]) */
  const res = await sbRpc('naesaba_append_dog_photo', { p_dog_id: id, p_photo: photoUrl });
  const arr = OVERRIDES.get(id) || [];
  arr.unshift(photoUrl); OVERRIDES.set(id, arr);
  markPhotoUploaded(id);
  emit('photo:' + id);
  /* 게시판에도 새 사진 소식 (best-effort — 실패해도 사진은 이미 올라갔다) */
  try {
    const who = nicknameOf(authMachine.getContext());
    await sbInsert('board_posts', {
      title: '사진 · ' + (dog.name || '아이') + ' 새 사진이 올라왔어요',
      body: '아이 피드에 새 사진이 올라왔어요!',
      author: who, tag: '자유글', image_url: photoUrl,
    });
  } catch (e) { /* 선택 사항 */ }
  return { ok: true, dataUrl: photoUrl, url: photoUrl, mode: mode, storageStatus: storageStatus, photos: Array.isArray(res) ? res : null };
}

/* ---------- 댓글 ♥(comment_likes) · 게시글 ♥(board_post_likes) ----------
   - comment_likes 는 이미 라이브 DB 에 있는 공용 테이블(comment_type: 'dog' | 'board', comment_id, user_id).
   - board_post_likes 는 v4.14 에서 새로 만드는 테이블(downloads/supabase_storage_dog_photos.sql).
     아직 SQL 을 실행하지 않았으면 404 가 오지만 화면은 절대 깨지지 않는다(카운트 0 · 누르면 안내). */
const CMT_LIKES = new Map();   /* 'type:commentId' → { n, uids: Set<userId> } — me 는 지금 로그인 uid 로 계산 */
const POST_LIKES = new Map();  /* postId → { n, uids: Set<userId> } */

function likeView(map, key, uid) {
  const o = map.get(key);
  if (!o) return { n: 0, me: false };
  return { n: o.n || 0, me: !!(uid && o.uids && o.uids.has(uid)) };
}
function likeAdd(map, key, uid) {
  const o = map.get(key) || { n: 0, uids: new Set() };
  if (o.uids.has(uid)) return o;
  o.uids.add(uid); o.n = (o.n || 0) + 1; map.set(key, o); return o;
}
function likeRemove(map, key, uid) {
  const o = map.get(key);
  if (!o || !o.uids.has(uid)) return o;
  o.uids.delete(uid); o.n = Math.max(0, (o.n || 1) - 1); map.set(key, o); return o;
}

export function commentLikeOf(type, commentId) {
  const key = String(type || '') + ':' + String(commentId || '');
  return likeView(CMT_LIKES, key, currentUid());
}

export function postLikeOf(postId) {
  return likeView(POST_LIKES, String(postId || ''), currentUid());
}

export async function toggleCommentLike(type, commentId) {
  if (!isLoggedIn()) return { ok: false, code: 'login' };
  const uid = currentUid();
  const t = String(type || ''), cid = String(commentId || '');
  if (!uid || !cid) return { ok: false, code: 'login' };
  const key = t + ':' + cid;
  const was = commentLikeOf(t, cid);
  const next = was.me ? likeRemove(CMT_LIKES, key, uid) : likeAdd(CMT_LIKES, key, uid);
  try {
    if (!was.me) {
      try {
        await sbPost('comment_likes', { comment_type: t, comment_id: cid, user_id: uid }, { prefer: 'return=minimal' });
      } catch (e) {
        if (!e || e.status !== 409) throw e;
      }
    } else {
      await sbDelete('comment_likes?comment_type=eq.' + encodeURIComponent(t) + '&comment_id=eq.' + encodeURIComponent(cid) + '&user_id=eq.' + encodeURIComponent(uid), { prefer: 'return=minimal' });
    }
    const v = commentLikeOf(t, cid);
    return { ok: true, n: v.n, me: v.me };
  } catch (e) {
    if (was.me) likeAdd(CMT_LIKES, key, uid); else likeRemove(CMT_LIKES, key, uid);
    return { ok: false, code: (e && (e.status === 404 || e.status === 400)) ? 'unavailable' : 'error', error: e };
  }
}

export async function togglePostLike(postId) {
  if (!isLoggedIn()) return { ok: false, code: 'login' };
  const uid = currentUid();
  const pid = String(postId || '');
  if (!uid || !pid) return { ok: false, code: 'login' };
  const was = postLikeOf(pid);
  if (was.me) likeRemove(POST_LIKES, pid, uid); else likeAdd(POST_LIKES, pid, uid);
  try {
    if (!was.me) {
      try {
        await sbPost('board_post_likes', { post_id: pid, user_id: uid }, { prefer: 'return=minimal' });
      } catch (e) {
        if (!e || e.status !== 409) throw e;
      }
    } else {
      await sbDelete('board_post_likes?post_id=eq.' + encodeURIComponent(pid) + '&user_id=eq.' + encodeURIComponent(uid), { prefer: 'return=minimal' });
    }
    const v = postLikeOf(pid);
    return { ok: true, n: v.n, me: v.me };
  } catch (e) {
    if (was.me) likeAdd(POST_LIKES, pid, uid); else likeRemove(POST_LIKES, pid, uid);
    return { ok: false, code: (e && (e.status === 404 || e.status === 400)) ? 'unavailable' : 'error', error: e };
  }
}

/* 검색용 — 이미 불러온 아이 댓글 목록(메모리) */
export function allComments() {
  const out = [];
  F.comments.forEach(function (arr, dogId) {
    (arr || []).forEach(function (c) {
      out.push({ id: c.id, dog_id: dogId || c.dog_id, author_name: c.author_name, content: c.content, created_at: c.created_at });
    });
  });
  return out;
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
      const [lrows, crows, clrows, plrows] = await Promise.all([
        sbGet('dog_likes?select=dog_id,user_key&limit=5000', { timeoutMs: 12000 }),
        sbGet('dog_comments?select=id,dog_id,author_name,user_id,content,created_at&order=created_at.asc&limit=1000', { timeoutMs: 12000 }),
        sbGet('comment_likes?select=comment_type,comment_id,user_id&limit=5000', { timeoutMs: 12000 }).catch(function () { return []; }),
        sbGet('board_post_likes?select=post_id,user_id&limit=5000', { timeoutMs: 12000 }).catch(function () { return []; }),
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
      const cmtLikes = new Map();
      (Array.isArray(clrows) ? clrows : []).forEach(function (r) {
        if (!r.comment_id) return;
        const k = String(r.comment_type || '') + ':' + String(r.comment_id || '');
        const o = cmtLikes.get(k) || { n: 0, uids: new Set() };
        o.n++; if (r.user_id) o.uids.add(String(r.user_id));
        cmtLikes.set(k, o);
      });
      const postLikes = new Map();
      (Array.isArray(plrows) ? plrows : []).forEach(function (r) {
        const k = String(r.post_id || '');
        if (!k) return;
        const o = postLikes.get(k) || { n: 0, uids: new Set() };
        o.n++; if (r.user_id) o.uids.add(String(r.user_id));
        postLikes.set(k, o);
      });
      F.likes = likes; F.comments = comments;
      CMT_LIKES.clear(); cmtLikes.forEach(function (o, k) { CMT_LIKES.set(k, o); });
      POST_LIKES.clear(); postLikes.forEach(function (o, k) { POST_LIKES.set(k, o); });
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
  return { loaded: F.loaded, likes: F.likes.size, comments: F.comments.size, error: F.error, overrides: OVERRIDES.size, uploadTs: UPLOAD_TS.size, commentLikes: CMT_LIKES.size, postLikes: POST_LIKES.size };
}

export function resetForTest() { /* 테스트에서 메모리 상태를 비울 때만 */ OVERRIDES.clear(); UPLOAD_TS.clear(); CMT_LIKES.clear(); POST_LIKES.clear(); F.loaded = false; F.ts = 0; }

export { esc };
