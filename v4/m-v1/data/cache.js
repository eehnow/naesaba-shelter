/* 내사바 v4 · m-v1 · uid별 로컬 캐시 (프로필 · 기록 · 조회 목록)
   - 모든 키는 'naesaba_v4_cache_v1:<uid>:<name>' — v4 전용이며 uid 별로 완전히 분리된다.
   - 서버가 빈 배열(0건)을 돌려줘도 기존 로컬 기록/목록을 빈 배열로 덮어쓰지 않는다. (데이터 보호 규칙)
   - localStorage 가 막혀 있어도 앱이 죽지 않도록 전부 try/catch 로 감싼다. */
import { V4_CACHE_PREFIX } from '../config/env.js';

function keyOf(uid, name) {
  return V4_CACHE_PREFIX + ':' + String(uid) + ':' + String(name);
}

function readEntry(uid, name) {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(keyOf(uid, name));
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || String(entry.uid) !== String(uid)) return null;
    return entry;
  } catch (e) {
    return null;
  }
}

function writeEntry(uid, name, data) {
  const entry = { uid: String(uid), ts: Date.now(), data: data };
  try { localStorage.setItem(keyOf(uid, name), JSON.stringify(entry)); } catch (e) { /* 저장소 꽉 참 등 — 조용히 넘어간다 */ }
  return entry;
}

/* ---------- 목록 캐시 (dogs · posts 등) ---------- */
export function loadList(uid, name) {
  const entry = readEntry(uid, name);
  if (!entry || !Array.isArray(entry.data)) return null;
  return { rows: entry.data, ts: Number(entry.ts) || 0 };
}

/* 반환: { saved, count, kept?, reason? } — 빈 배열로 기존 목록을 덮어쓰지 않는다. */
export function saveList(uid, name, rows) {
  if (!uid) return { saved: false, reason: 'no_uid' };
  if (!Array.isArray(rows)) return { saved: false, reason: 'not_array' };
  const prev = readEntry(uid, name);
  if (rows.length === 0 && prev && Array.isArray(prev.data) && prev.data.length > 0) {
    return { saved: false, kept: true, reason: 'empty_guard', count: prev.data.length };
  }
  const entry = writeEntry(uid, name, rows.slice());
  return { saved: true, count: entry.data.length };
}

/* ---------- 프로필 캐시 (uid별) ---------- */
export function loadProfile(uid) {
  const entry = readEntry(uid, 'profile');
  if (!entry || !entry.data || typeof entry.data !== 'object' || Array.isArray(entry.data)) return null;
  return entry.data;
}

/* 좋은 캐시를 빈 값으로 덮지 않는다. 닉네임이 사라진 응답이면 기존 닉네임을 지켜 준다. */
export function saveProfile(uid, profile) {
  if (!uid || !profile || typeof profile !== 'object' || Array.isArray(profile)) {
    return { saved: false, reason: 'invalid' };
  }
  const prev = loadProfile(uid);
  let merged = Object.assign({}, profile);
  if (prev) {
    if (!merged.nickname && prev.nickname) merged = Object.assign({}, merged, { nickname: prev.nickname });
    if ((merged.exp === undefined || merged.exp === null) && prev.exp !== undefined) merged.exp = prev.exp;
    if (!merged.created_at && prev.created_at) merged.created_at = prev.created_at;
  }
  if (String(merged.id === undefined || merged.id === null ? '' : merged.id) === '') {
    merged = Object.assign({}, merged, { id: String(uid) });
  }
  writeEntry(uid, 'profile', merged);
  return { saved: true };
}

/* ---------- 기록 캐시 (uid별, 최신이 앞) ---------- */
export function loadRecords(uid) {
  const entry = readEntry(uid, 'records');
  if (!entry || !Array.isArray(entry.data)) return [];
  return entry.data;
}

export function saveRecords(uid, rows) {
  if (!uid) return { saved: false, reason: 'no_uid' };
  if (!Array.isArray(rows)) return { saved: false, reason: 'not_array' };
  const prev = loadRecords(uid);
  if (rows.length === 0 && prev.length > 0) {
    return { saved: false, kept: true, reason: 'empty_guard', count: prev.length };
  }
  writeEntry(uid, 'records', rows.slice());
  return { saved: true, count: rows.length };
}

export function addRecord(uid, record) {
  if (!uid || !record || typeof record !== 'object') return null;
  const rows = loadRecords(uid).slice();
  rows.unshift(record);
  if (rows.length > 200) rows.length = 200;
  writeEntry(uid, 'records', rows);
  return record;
}

export function updateRecord(uid, recordId, patch) {
  if (!uid || !recordId) return false;
  const rows = loadRecords(uid).slice();
  let changed = false;
  const next = rows.map(function (r) {
    if (r && String(r.id) === String(recordId)) {
      changed = true;
      return Object.assign({}, r, patch || {});
    }
    return r;
  });
  if (changed) writeEntry(uid, 'records', next);
  return changed;
}

export function recordCount(uid) {
  return loadRecords(uid).length;
}
