/* 내사바 v4 · m-v2 · Supabase REST 읽기/쓰기 도우미
   - SB_URL/SB_KEY 는 m-v1/config/env.js 하나만 쓴다(1단계 보장 유지).
   - GET 은 1단계 authService.sbGet 재사용(401 이면 refreshSession('401') 후 1회 재시도).
   - 쓰기는 댓글(board_comments · dog_comments)뿐이며, LOGGED_IN 상태의 세션 토큰으로만 보낸다.
   - 응답의 Content-Range 로 전체 개수를 함께 받는 sbGetPage 를 제공한다. */
import { SB_URL, SB_KEY } from '../m-v1/config/env.js';
import { getSession, refreshSession, sbGet } from '../m-v1/auth/authService.js';
import { getState } from '../m-v1/auth/authMachine.js';

export { sbGet };

function token() {
  const s = getSession();
  return (s && s.access_token) || SB_KEY;
}

async function fetchWithTimeout(url, opts, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs);
  try {
    return await fetch(url, Object.assign({}, opts, { signal: ctrl.signal }));
  } finally {
    clearTimeout(timer);
  }
}

function parseTotal(res) {
  try {
    const cr = res.headers.get('content-range') || '';
    const m = /\/(\d+)\s*$/.exec(cr);
    return m ? Number(m[1]) : null;
  } catch (e) { return null; }
}

/* GET + 전체 개수(Prefer: count=exact) → { rows, total } */
export async function sbGetPage(path, opts) {
  const o = opts || {};
  const timeoutMs = o.timeoutMs || 12000;
  const doFetch = function () {
    return fetchWithTimeout(SB_URL + '/rest/v1/' + path, {
      method: 'GET',
      headers: {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + token(),
        Accept: 'application/json',
        Prefer: 'count=exact',
      },
    }, timeoutMs);
  };
  let res;
  try {
    res = await doFetch();
  } catch (e) {
    const err = new Error('network'); err.code = 'network'; throw err;
  }
  if (res.status === 401 && o.retryAuth !== false && getState() === 'LOGGED_IN') {
    const r = await refreshSession('401');
    if (r === 'ok') {
      try { res = await doFetch(); } catch (e) { const err = new Error('network'); err.code = 'network'; throw err; }
    }
  }
  if (!res.ok) {
    const err = new Error('http_' + res.status);
    err.status = res.status;
    err.code = (res.status === 429) ? 'rate' : 'http';
    throw err;
  }
  const total = parseTotal(res);
  let rows = null;
  try { rows = await res.json(); } catch (e) { rows = null; }
  return { rows: Array.isArray(rows) ? rows : [], total: total };
}

/* POST (댓글 전용). LOGGED_IN 이고 세션 토큰이 있을 때만 호출한다.
   성공하면 만들어진 행(return=representation)을 돌려준다. */
export async function sbInsert(table, row) {
  if (getState() !== 'LOGGED_IN') {
    const err = new Error('not_logged_in'); err.code = 'not_logged_in'; throw err;
  }
  const session = getSession();
  if (!session || !session.access_token) {
    const err = new Error('no_token'); err.code = 'no_token'; throw err;
  }
  const doPost = function () {
    return fetchWithTimeout(SB_URL + '/rest/v1/' + table, {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + session.access_token,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(row),
    }, 12000);
  };
  let res;
  try {
    res = await doPost();
  } catch (e) {
    const err = new Error('network'); err.code = 'network'; throw err;
  }
  if (res.status === 401) {
    const r = await refreshSession('401');
    if (r === 'ok') {
      const s2 = getSession();
      if (s2 && s2.access_token) {
        try {
          res = await fetchWithTimeout(SB_URL + '/rest/v1/' + table, {
            method: 'POST',
            headers: {
              apikey: SB_KEY,
              Authorization: 'Bearer ' + s2.access_token,
              'Content-Type': 'application/json',
              Prefer: 'return=representation',
            },
            body: JSON.stringify(row),
          }, 12000);
        } catch (e) { const err = new Error('network'); err.code = 'network'; throw err; }
      }
    }
  }
  if (!res.ok) {
    const err = new Error('http_' + res.status);
    err.status = res.status;
    err.code = (res.status === 429) ? 'rate' : 'http';
    throw err;
  }
  let j = null;
  try { j = await res.json(); } catch (e) { j = null; }
  return Array.isArray(j) ? (j[0] || null) : j;
}

/* 로그인(PUBLIC KEY 포함) 상태에서만 쓰는 범용 요청: RPC · PATCH · DELETE
   - 좋아요(dog_likes) 는 main 처럼 비로그인 방문자 키(user_key)도 허용하므로 publicKey 옵션을 둔다.
   - 실패 시 { status, code } 가 붙은 Error 를 던진다. */
async function authedFetch(method, path, opts) {
  const o = opts || {};
  const session = getSession();
  const token = (session && session.access_token) || (o.allowPublic ? SB_KEY : '');
  if (!token) { const err = new Error('not_logged_in'); err.code = 'not_logged_in'; throw err; }
  const headers = {
    apikey: SB_KEY,
    Authorization: 'Bearer ' + token,
    Accept: 'application/json',
  };
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  if (o.prefer) headers.Prefer = o.prefer;
  const doFetch = function () {
    return fetchWithTimeout(SB_URL + '/rest/v1/' + path, {
      method: method,
      headers: headers,
      body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
    }, o.timeoutMs || 12000);
  };
  let res;
  try { res = await doFetch(); } catch (e) { const err = new Error('network'); err.code = 'network'; throw err; }
  if (res.status === 401 && !o.allowPublic && getState() === 'LOGGED_IN') {
    const r = await refreshSession('401');
    if (r === 'ok') {
      const s2 = getSession();
      if (s2 && s2.access_token) {
        headers.Authorization = 'Bearer ' + s2.access_token;
        try { res = await fetchWithTimeout(SB_URL + '/rest/v1/' + path, { method: method, headers: headers, body: o.body !== undefined ? JSON.stringify(o.body) : undefined }, o.timeoutMs || 12000); }
        catch (e) { const err = new Error('network'); err.code = 'network'; throw err; }
      }
    }
  }
  if (!res.ok) {
    let data = null; try { data = await res.json(); } catch (e) {}
    const err = new Error('http_' + res.status);
    err.status = res.status;
    err.code = (res.status === 429) ? 'rate' : (res.status === 409 ? 'conflict' : 'http');
    err.data = data;
    throw err;
  }
  if (res.status === 204) return null;
  let j = null; try { j = await res.json(); } catch (e) { j = null; }
  return j;
}

/* RPC (naesaba_append_dog_photo 등) — 로그인 토큰으로만 */
export function sbRpc(name, args) {
  return authedFetch('POST', 'rpc/' + name, { body: args || {}, prefer: 'return=representation' });
}

/* PATCH — 로그인 토큰으로만 */
export function sbPatch(path, body) {
  return authedFetch('PATCH', path, { body: body, prefer: 'return=representation' });
}

/* DELETE — 로그인 토큰 또는 방문자 키(allowPublic)
   opts.prefer: 기본 'return=minimal' · 'return=representation' 이면 지워진 행 배열을 돌려준다(v4.12 게시글 삭제 확인용) */
export function sbDelete(path, opts) {
  return authedFetch('DELETE', path, { prefer: (opts && opts.prefer) || 'return=minimal', allowPublic: !!(opts && opts.allowPublic) });
}

/* POST — 로그인 토큰 또는 방문자 키(allowPublic: 좋아요) */
export function sbPost(path, body, opts) {
  return authedFetch('POST', path, { body: body, prefer: (opts && opts.prefer) || 'return=representation', allowPublic: !!(opts && opts.allowPublic) });
}
