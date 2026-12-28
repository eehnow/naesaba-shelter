/* 내사바 v4 · m-v2 · 공용 데이터 저장소 (읽기 전용 캐시 + 대부·대모 중인 아이 로컬 저장)
   - 아이 명부(dogs)는 목록에 필요한 좁은 컬럼만 받는다: id,name,room_id,absent,updated_at,zone(성별 판단용)
     (photos · zone · memo 같은 무거운 컬럼은 상세를 열 때 그 아이 1명만 받는다)
   - 게시글 목록에도 image_url · body 는 절대 넣지 않는다(원본 이미지는 상세에서만).
   - LOGGED_IN 이면 1단계 cache.js 에도 좁은 목록을 저장한다(빈 결과로 기존 캐시를 덮지 않는 규칙 그대로).
   - 저장소 키는 naesaba_v4_* 만 쓴다: 대부·대모 중인 아이 = 'naesaba_v4_my_dog:<uid|guest>' (키 이름은 그대로 유지)
   - v4.23: 대부·대모 다중 지정 — 같은 키에 배열 [ {uid, dogId, name, room, sex, at}, … ] 로 저장(맨 앞 = 가장 최근/대표).
     예전 단일 객체 {uid, dogId, …} 가 남아 있으면 읽는 순간 배열로 자동 이전해 준다(지정한 아이 유실 0). */
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as authService from '../../m-v1/auth/authService.js';
import * as cache from '../../m-v1/data/cache.js';
import { sbGet, sbGetPage } from '../api.js';

const MY_DOG_PREFIX = 'naesaba_v4_my_dog:';
const DOGS_TTL = 45 * 1000;
const NOTICES_TTL = 5 * 60 * 1000;

export const DOGS_INDEX_PATH = 'dogs?select=id,name,room_id,absent,updated_at,zone&order=id.asc';
export const POSTS_META_PATH = 'board_posts?select=id,title,author,tag,created_at&order=created_at.desc,id.desc';

const S = {
  dogs: null, dogsTs: 0, dogsSource: '', dogsPromise: null,
  notices: null, noticesTs: 0, noticesPromise: null,
  posts: null, postsTs: 0, postsSource: '', postsTotal: null, postsPromise: null,
  latestPostTs: '',
};

function emit(what) {
  try { window.dispatchEvent(new CustomEvent('v4:data', { detail: { what: what } })); } catch (e) { /* 무시 */ }
}

export function currentUid() {
  const s = authService.getSession();
  return (s && s.user && s.user.id) ? String(s.user.id) : '';
}

export function isLoggedIn() { return authMachine.getState() === 'LOGGED_IN'; }

/* 대부·대모 중인 아이를 저장할 주인 키: 로그인했으면 uid, 아니면 'guest' (서로 절대 섞이지 않는다) */
export function ownerKey() {
  return (isLoggedIn() && currentUid()) ? currentUid() : 'guest';
}

/* ---------- 아이 명부 (좁은 컬럼) ---------- */
export function peekDogsIndex() { return S.dogs; }
export function peekDogsSource() { return S.dogsSource; }

export async function loadDogsIndex(opts) {
  const force = !!(opts && opts.force);
  if (!force && S.dogs && Date.now() - S.dogsTs < DOGS_TTL) {
    return { rows: S.dogs, source: S.dogsSource || 'server', total: S.dogs.length };
  }
  if (S.dogsPromise && !force) return S.dogsPromise;
  const job = (async function () {
    try {
      const rows = await sbGet(DOGS_INDEX_PATH, { timeoutMs: 12000 });
      if (!Array.isArray(rows)) throw new Error('bad_response');
      if (rows.length === 0) {
        /* 서버가 빈 배열 → 기존 캐시를 유지한다(빈 결과로 덮지 않음) */
        const uid = currentUid();
        const kept = (isLoggedIn() && uid) ? cache.loadList(uid, 'dogs') : null;
        if (kept && kept.rows && kept.rows.length) {
          S.dogsSource = 'cache';
          return { rows: kept.rows, source: 'cache', total: kept.rows.length, emptyGuard: true };
        }
        return { rows: [], source: 'server', total: 0 };
      }
      S.dogs = rows; S.dogsTs = Date.now(); S.dogsSource = 'server';
      if (isLoggedIn()) {
        const uid = currentUid();
        if (uid) cache.saveList(uid, 'dogs', rows);
      }
      emit('dogs');
      return { rows: rows, source: 'server', total: rows.length };
    } catch (e) {
      if (S.dogs && S.dogs.length) return { rows: S.dogs, source: S.dogsSource || 'cache', total: S.dogs.length, error: e };
      const uid = currentUid();
      const kept = uid ? cache.loadList(uid, 'dogs') : null;
      if (kept && kept.rows && kept.rows.length) {
        S.dogsSource = 'cache';
        return { rows: kept.rows, source: 'cache', total: kept.rows.length, error: e };
      }
      throw e;
    } finally {
      if (S.dogsPromise === job) S.dogsPromise = null;
    }
  })();
  S.dogsPromise = job;
  return job;
}

/* 목록 캐시(인덱스)에서 아이 한 명의 최소 정보를 찾는다 (상세 로딩 중·실패 시 제목용) */
export function peekDogLite(id) {
  const k = String(id || '');
  const lists = [S.dogs];
  const uid = currentUid();
  if (uid) { const c = cache.loadList(uid, 'dogs'); if (c) lists.push(c.rows); }
  for (let i = 0; i < lists.length; i++) {
    const l = lists[i];
    if (!l) continue;
    for (let j = 0; j < l.length; j++) if (String(l[j].id) === k) return l[j];
  }
  return null;
}

/* ---------- 고정 공지 (티커 · 게시판 상단) ---------- */
export function peekNotices() { return S.notices; }

export async function loadNotices(opts) {
  const force = !!(opts && opts.force);
  if (!force && S.notices && Date.now() - S.noticesTs < NOTICES_TTL) return S.notices;
  if (S.noticesPromise && !force) return S.noticesPromise;
  const job = (async function () {
    try {
      const path = 'board_posts?select=id,title,tag,created_at&tag=eq.' + encodeURIComponent('공지') + '&order=created_at.desc,id.desc&limit=3';
      const rows = await sbGet(path, { timeoutMs: 10000 });
      const arr = Array.isArray(rows) ? rows : [];
      if (arr.length) { S.notices = arr; S.noticesTs = Date.now(); }
      return S.notices || arr;
    } catch (e) {
      return S.notices || [];
    } finally {
      if (S.noticesPromise === job) S.noticesPromise = null;
    }
  })();
  S.noticesPromise = job;
  return job;
}

/* ---------- 게시글 머리말(57개 전부 · 좁은 컬럼) — 내 정보 카운터·캐시용 ---------- */
export function peekPostsMeta() { return S.posts; }
export function peekPostsSource() { return S.postsSource; }

export async function loadPostsMeta(opts) {
  const force = !!(opts && opts.force);
  if (!force && S.posts && S.postsTs && Date.now() - S.postsTs < DOGS_TTL) return { rows: S.posts, total: S.postsTotal, source: S.postsSource || 'server' };
  if (S.postsPromise && !force) return S.postsPromise;
  const job = (async function () {
    try {
      const res = await sbGetPage(POSTS_META_PATH + '&limit=1000', { timeoutMs: 12000 });
      const rows = res.rows || [];
      if (rows.length === 0) {
        const uid = currentUid();
        const kept = (isLoggedIn() && uid) ? cache.loadList(uid, 'posts') : null;
        if (kept && kept.rows && kept.rows.length) {
          S.postsSource = 'cache';
          return { rows: kept.rows, total: kept.rows.length, source: 'cache', emptyGuard: true };
        }
        return { rows: [], total: res.total || 0, source: 'server' };
      }
      S.posts = rows; S.postsTs = Date.now(); S.postsSource = 'server'; S.postsTotal = res.total === null ? rows.length : res.total;
      if (rows.length && rows[0].created_at) noteLatestPost(rows[0].created_at);
      if (isLoggedIn()) {
        const uid = currentUid();
        if (uid) cache.saveList(uid, 'posts', rows);
      }
      emit('posts');
      return { rows: rows, total: S.postsTotal, source: 'server' };
    } catch (e) {
      if (S.posts && S.posts.length) return { rows: S.posts, total: S.postsTotal, source: S.postsSource || 'cache', error: e };
      const uid = currentUid();
      const kept = uid ? cache.loadList(uid, 'posts') : null;
      if (kept && kept.rows && kept.rows.length) {
        S.postsSource = 'cache';
        return { rows: kept.rows, total: kept.rows.length, source: 'cache', error: e };
      }
      throw e;
    } finally {
      if (S.postsPromise === job) S.postsPromise = null;
    }
  })();
  S.postsPromise = job;
  return job;
}

/* ---------- 최근 활동 시각 (실시간 생명감) ---------- */
export function noteLatestPost(iso) {
  if (iso && String(iso) > String(S.latestPostTs || '')) S.latestPostTs = String(iso);
}

/* v4.12: 게시글을 지웠을 때 머리말 · 공지 캐시를 오래된 것으로 표시한다(다음 조회에서 서버 최신으로 다시 받음) */
export function invalidatePosts() {
  S.postsTs = 0;
  S.noticesTs = 0;
  emit('posts');
}

export function getActivityTs() {
  let best = S.latestPostTs || '';
  const dogs = S.dogs;
  if (dogs && dogs.length) {
    for (let i = 0; i < dogs.length; i++) {
      const u = dogs[i] && dogs[i].updated_at;
      if (u && String(u) > best) best = String(u);
    }
  }
  return best;
}

/* ---------- 대부·대모 중인 아이 (naesaba_v4_my_dog:<uid|guest>) · v4.23 다중 지정 ----------
   저장 값: 배열(맨 앞 = 대표/가장 최근) · 예전 단일 객체는 읽을 때 배열로 자동 이전한다.
   owner(uid | guest) 가 다르면 절대 섞지 않는다. */
const MY_DOG_MAX = 30;

function ownerOf(owner) { return owner === undefined ? ownerKey() : String(owner || 'guest'); }

function normMyDogEntry(e, o) {
  if (!e || typeof e !== 'object') return null;
  if (e.uid !== undefined && String(e.uid) !== o) return null;
  const id = String(e.dogId || '').trim();
  if (!id) return null;
  return {
    uid: o,
    dogId: id,
    name: String(e.name || ''),
    room: String(e.room || e.room_id || ''),
    sex: String(e.sex || ''),
    at: String(e.at || ''),
  };
}

function writeMyDogs(o, list) {
  try { localStorage.setItem(MY_DOG_PREFIX + o, JSON.stringify((list || []).slice(0, MY_DOG_MAX))); } catch (e) { /* 저장소 오류는 조용히 */ }
}

/* 대부·대모 중인 아이 전부 — 맨 앞이 대표(가장 최근 지정) */
export function getMyDogs(owner) {
  const o = ownerOf(owner);
  let raw = null;
  try { raw = localStorage.getItem(MY_DOG_PREFIX + o); } catch (e) { return []; }
  if (!raw) return [];
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch (e) { return []; }
  let legacySingle = false;
  let arr = [];
  if (Array.isArray(parsed)) arr = parsed;
  else if (parsed && typeof parsed === 'object' && parsed.dogId) { arr = [parsed]; legacySingle = true; }
  const out = [];
  const seen = new Set();
  arr.forEach(function (e) {
    const n = normMyDogEntry(e, o);
    if (!n || seen.has(n.dogId)) return;
    seen.add(n.dogId);
    out.push(n);
  });
  /* v4.23: 예전 단일 객체 {uid, dogId, …} → 배열로 자동 이전 (지정한 아이 유실 0) */
  if (legacySingle && out.length) writeMyDogs(o, out);
  return out;
}

/* 대표(가장 최근) 대부·대모 아이 한 마리 — 예전 단일 API 와 호환 */
export function getMyDog(owner) {
  return getMyDogs(owner)[0] || null;
}

export function isMyDog(dogId, owner) {
  const id = String(dogId || '');
  if (!id) return false;
  return getMyDogs(owner).some(function (e) { return e.dogId === id; });
}

/* 대부·대모 추가(이미 있으면 맨 앞으로 올린다) */
export function addMyDog(dog, owner) {
  const o = ownerOf(owner);
  if (!dog || !dog.id) return null;
  const entry = {
    uid: o,
    dogId: String(dog.id),
    name: String(dog.name || ''),
    room: String(dog.room_id || dog.room || ''),
    sex: String(dog.sex || ''),
    at: new Date().toISOString(),
  };
  const rest = getMyDogs(o).filter(function (e) { return e.dogId !== entry.dogId; });
  writeMyDogs(o, [entry].concat(rest).slice(0, MY_DOG_MAX));
  emit('mydog');
  return entry;
}

/* 대부·대모 해제(한 마리만) */
export function removeMyDog(dogId, owner) {
  const o = ownerOf(owner);
  const id = String(dogId || '');
  if (!id) return false;
  const cur = getMyDogs(o);
  const next = cur.filter(function (e) { return e.dogId !== id; });
  if (next.length === cur.length) return false;
  if (next.length) writeMyDogs(o, next);
  else { try { localStorage.removeItem(MY_DOG_PREFIX + o); } catch (e) { /* 무시 */ } }
  emit('mydog');
  return true;
}

/* 예전 이름 호환 — 한 마리 추가와 같다(이제 여러 마리 가능) */
export function setMyDog(dog, owner) { return addMyDog(dog, owner); }

/* 전부 해제 */
export function clearMyDog(owner) {
  const o = ownerOf(owner);
  try { localStorage.removeItem(MY_DOG_PREFIX + o); } catch (e) { /* 무시 */ }
  emit('mydog');
}

export function myDogKeyOf(owner) { return MY_DOG_PREFIX + ownerOf(owner); }
