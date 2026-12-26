/* 내사바 v4 · m-v1 · 1단계 테스트 셸
   - Auth 상태에 따라 화면을 바꾼다: LOADING · GUEST(로그인 버튼 1개) · LOGGED_IN / NEEDS_REAUTH(셸).
   - 셸은 아이 164 · 게시글 57 조회 결과, 내 기록, 오프라인 큐, 네트워크 배지, Auth 상태를 보여 준다.
   - 상태 구독은 app.js 에서 딱 1번만 등록하며, 이 모듈은 render(state, ctx) 로만 불린다. */
import * as authMachine from '../auth/authMachine.js';
import * as authService from '../auth/authService.js';
import * as cache from '../data/cache.js';
import * as syncQueue from '../data/syncQueue.js';
import * as loginView from './loginView.js';

let appEl = null;
let refs = null;
let currentState = authMachine.getState();
let currentCtx = authMachine.getContext();
let prevState = currentState;
let loadedUid = null;
let dataRenderedUid = null;
let loadSeq = 0;

const SKELETON = [
  '<section id="v4-screen-loading" class="v4-screen v4-loading" role="status" aria-live="polite">',
  '  <div class="v4-spinner" aria-hidden="true"></div>',
  '  <p class="v4-loading-text">불러오는 중…</p>',
  '</section>',

  '<section id="v4-screen-guest" class="v4-screen v4-guest" hidden>',
  '  <div class="v4-brand">',
  '    <img class="v4-brand-icon" src="./icons/icon-192.png" alt="" width="72" height="72">',
  '    <h1 class="v4-brand-name">내사바</h1>',
  '    <p class="v4-brand-sub">내사랑바둑이 1보호소</p>',
  '  </div>',
  '  <button type="button" id="v4-login-open" class="v4-btn v4-btn-primary v4-btn-big v4-login-btn">로그인</button>',
  '</section>',

  '<section id="v4-screen-shell" class="v4-screen v4-shell" hidden>',
  '  <header class="v4-top">',
  '    <div class="v4-top-title">내사바 v4 <span class="v4-stage">1단계</span></div>',
  '    <div class="v4-top-actions">',
  '      <span id="v4-net" class="v4-badge v4-badge-online">온라인</span>',
  '      <button type="button" id="v4-logout" class="v4-btn v4-btn-ghost">로그아웃</button>',
  '    </div>',
  '  </header>',

  '  <div id="v4-reauth" class="v4-reauth" hidden>',
  '    <p class="v4-reauth-text">로그인이 만료됐어요. 다시 로그인하면 기록이 그대로 이어져요.</p>',
  '    <button type="button" id="v4-reauth-btn" class="v4-btn v4-btn-primary v4-btn-big">다시 로그인</button>',
  '  </div>',

  '  <main class="v4-main">',
  '    <section class="v4-card">',
  '      <h2 class="v4-card-title">계정</h2>',
  '      <p class="v4-row"><span class="v4-k">Auth 상태</span><strong id="v4-auth-state">LOADING</strong></p>',
  '      <p class="v4-row"><span class="v4-k">닉네임</span><strong id="v4-nickname">—</strong></p>',
  '      <p class="v4-row"><span class="v4-k">계정 ID</span><code id="v4-uid">—</code></p>',
  '    </section>',

  '    <section class="v4-card">',
  '      <div class="v4-card-head">',
  '        <h2 class="v4-card-title">보호소 데이터</h2>',
  '        <button type="button" id="v4-refresh" class="v4-btn v4-btn-small">새로고침</button>',
  '      </div>',
  '      <div class="v4-stats">',
  '        <div class="v4-stat"><strong id="v4-dogs-count">—</strong><span>아이</span></div>',
  '        <div class="v4-stat"><strong id="v4-posts-count">—</strong><span>게시글</span></div>',
  '      </div>',
  '      <p class="v4-src" id="v4-data-src">—</p>',
  '    </section>',

  '    <section class="v4-card">',
  '      <h2 class="v4-card-title">내 기록 <span id="v4-rec-count" class="v4-num">0</span>건</h2>',
  '      <ul class="v4-recs" id="v4-rec-list"></ul>',
  '      <p class="v4-empty" id="v4-rec-empty">아직 기록이 없어요.</p>',
  '      <form class="v4-rec-form" id="v4-rec-form" novalidate>',
  '        <input type="text" id="v4-rec-input" maxlength="80" placeholder="기록 남기기 (예: 산책 메모)" autocomplete="off">',
  '        <button type="submit" class="v4-btn v4-btn-primary" id="v4-rec-add">기록 추가</button>',
  '      </form>',
  '      <p class="v4-src" id="v4-rec-note" hidden>다시 로그인하면 기록을 이어서 남길 수 있어요.</p>',
  '    </section>',

  '    <section class="v4-card">',
  '      <h2 class="v4-card-title">오프라인 큐 <span id="v4-queue-count" class="v4-num">0</span>건</h2>',
  '      <p class="v4-src">내 계정 몫만 보내요. 로그인 상태와 계정 ID가 일치할 때만 전송합니다.</p>',
  '      <button type="button" id="v4-flush" class="v4-btn">지금 동기화</button>',
  '      <p class="v4-src" id="v4-flush-msg" role="status"></p>',
  '    </section>',
  '  </main>',
  '</section>',
].join('\n');

function uidOf(ctx) {
  const s = ctx && ctx.session;
  return (s && s.user && s.user.id) ? String(s.user.id) : '';
}

function fmtTime(ms) {
  try {
    const d = new Date(ms);
    const hh = ('0' + d.getHours()).slice(-2);
    const mm = ('0' + d.getMinutes()).slice(-2);
    return hh + ':' + mm;
  } catch (e) { return ''; }
}

function nicknameOf(ctx) {
  const p = ctx && ctx.profile;
  if (p && p.nickname) return String(p.nickname);
  const u = ctx && ctx.user;
  const meta = (u && u.user_metadata) || {};
  if (meta.nickname) return String(meta.nickname);
  if (meta.login_id) return String(meta.login_id);
  const email = String((u && u.email) || '');
  if (email) {
    const local = email.split('@')[0];
    if (local.indexOf('id_') === 0) return local.slice(3);
    if (local.indexOf('h_') === 0) return '한글 아이디';
    return local;
  }
  return '닉네임 없음';
}

export function initAppShell() {
  appEl = document.getElementById('app');
  if (!appEl) return;
  appEl.innerHTML = SKELETON;
  const $ = function (id) { return document.getElementById(id); };
  refs = {
    loading: $('v4-screen-loading'),
    guest: $('v4-screen-guest'),
    shell: $('v4-screen-shell'),
    loginOpen: $('v4-login-open'),
    net: $('v4-net'),
    logout: $('v4-logout'),
    reauth: $('v4-reauth'),
    reauthBtn: $('v4-reauth-btn'),
    authState: $('v4-auth-state'),
    nickname: $('v4-nickname'),
    uid: $('v4-uid'),
    refresh: $('v4-refresh'),
    dogsCount: $('v4-dogs-count'),
    postsCount: $('v4-posts-count'),
    dataSrc: $('v4-data-src'),
    recCount: $('v4-rec-count'),
    recList: $('v4-rec-list'),
    recEmpty: $('v4-rec-empty'),
    recForm: $('v4-rec-form'),
    recInput: $('v4-rec-input'),
    recAdd: $('v4-rec-add'),
    recNote: $('v4-rec-note'),
    queueCount: $('v4-queue-count'),
    flush: $('v4-flush'),
    flushMsg: $('v4-flush-msg'),
  };

  refs.loginOpen.addEventListener('click', function () { loginView.open('login'); });
  refs.reauthBtn.addEventListener('click', function () { loginView.open('login', { notice: '다시 로그인해 주세요.' }); });
  refs.logout.addEventListener('click', function () { authService.signOut(); });
  refs.refresh.addEventListener('click', function () {
    const uid = uidOf(currentCtx);
    if (currentState === 'LOGGED_IN' && uid) startDataLoad(uid);
  });
  refs.recForm.addEventListener('submit', onAddRecord);
  refs.flush.addEventListener('click', onFlushClick);

  window.addEventListener('v4:sync', function (e) {
    renderDynamic();
    /* 온라인으로 돌아오면 서버 데이터를 다시 받아 온다 */
    if (e && e.detail && e.detail.reason === 'online' && currentState === 'LOGGED_IN') {
      const uid = uidOf(currentCtx);
      if (uid) startDataLoad(uid);
    }
  });
  render(currentState, currentCtx);
}

export function render(state, ctx) {
  const from = prevState;
  currentState = state;
  currentCtx = ctx;
  prevState = state;
  if (!appEl || !refs) return;
  appEl.dataset.authState = state;

  refs.loading.hidden = state !== 'LOADING';
  refs.guest.hidden = state !== 'GUEST';
  const inShell = state === 'LOGGED_IN' || state === 'NEEDS_REAUTH';
  refs.shell.hidden = !inShell;

  if (state === 'GUEST') {
    loadedUid = null;
    dataRenderedUid = null;
    return;
  }
  if (!inShell) return;

  refs.reauth.hidden = state !== 'NEEDS_REAUTH';
  refs.recForm.hidden = state !== 'LOGGED_IN';
  refs.recNote.hidden = state !== 'NEEDS_REAUTH';
  refs.flush.disabled = state !== 'LOGGED_IN';

  const uid = uidOf(ctx);
  if (state === 'LOGGED_IN' && uid) {
    if (from !== 'LOGGED_IN' || uid !== dataRenderedUid) renderDataFromCache(uid);
    if (from !== 'LOGGED_IN' || uid !== loadedUid) startDataLoad(uid);
  } else if (state === 'NEEDS_REAUTH' && uid && uid !== dataRenderedUid) {
    renderDataFromCache(uid);
  }
  renderDynamic();
}

function renderDynamic() {
  if (!refs) return;
  const state = currentState;
  const ctx = currentCtx || {};
  const uid = uidOf(ctx);

  refs.authState.textContent = state;
  refs.nickname.textContent = nicknameOf(ctx);
  refs.uid.textContent = uid || '—';

  const online = ctx.online !== false && (typeof navigator === 'undefined' || navigator.onLine !== false);
  refs.net.textContent = online ? '온라인' : '오프라인';
  refs.net.classList.toggle('v4-badge-online', online);
  refs.net.classList.toggle('v4-badge-offline', !online);

  // 내 기록
  const records = uid ? cache.loadRecords(uid) : [];
  refs.recCount.textContent = String(records.length);
  refs.recList.textContent = '';
  records.slice(0, 20).forEach(function (r) {
    const li = document.createElement('li');
    li.className = 'v4-rec' + (r && r.synced ? ' is-synced' : '');
    const txt = document.createElement('span');
    txt.className = 'v4-rec-text';
    txt.textContent = (r && r.text) ? String(r.text) : '';
    const meta = document.createElement('span');
    meta.className = 'v4-rec-meta';
    meta.textContent = ((r && r.at) ? fmtTime(new Date(r.at).getTime()) : '') + ' · ' + ((r && r.synced) ? '전송됨' : '대기');
    li.appendChild(txt);
    li.appendChild(meta);
    refs.recList.appendChild(li);
  });
  refs.recEmpty.hidden = records.length > 0;

  // 오프라인 큐 (내 uid 몫)
  const qCount = uid ? syncQueue.countForUid(uid) : 0;
  refs.queueCount.textContent = String(qCount);

  // 데이터가 아직 없으면 빈 상태 유지
  if (!dataRenderedUid && uid) renderDataFromCache(uid);
}

function renderDataFromCache(uid) {
  if (!refs || !uid) return;
  dataRenderedUid = String(uid);
  const d = cache.loadList(uid, 'dogs');
  const p = cache.loadList(uid, 'posts');
  refs.dogsCount.textContent = d ? String(d.rows.length) : '—';
  refs.postsCount.textContent = p ? String(p.rows.length) : '—';
  if (d || p) {
    const ts = Math.max(d ? d.ts : 0, p ? p.ts : 0);
    refs.dataSrc.textContent = '캐시 표시 · ' + fmtTime(ts);
  } else {
    refs.dataSrc.textContent = '데이터를 불러오는 중…';
  }
}

async function startDataLoad(uid) {
  if (!uid) return;
  loadedUid = String(uid);
  renderDataFromCache(uid);
  if (refs) refs.dataSrc.textContent = '서버에서 불러오는 중…';
  await loadServerData(String(uid));
}

async function loadServerData(uid) {
  const seq = ++loadSeq;
  let okCount = 0;
  let failCount = 0;
  let keptNote = '';

  /* 아이 목록 */
  try {
    const rows = await authService.sbGet('dogs?select=id,name&limit=1000', { timeoutMs: 10000 });
    if (seq !== loadSeq || loadedUid !== uid || currentState !== 'LOGGED_IN') return;
    const r = cache.saveList(uid, 'dogs', rows);
    if (r.saved) refs.dogsCount.textContent = String(r.count);
    else if (r.kept) { refs.dogsCount.textContent = String(r.count); keptNote += ' 아이는 서버 빈 결과를 막고 캐시 유지.'; }
    else if (Array.isArray(rows)) refs.dogsCount.textContent = String(rows.length);
    okCount++;
  } catch (e) { failCount++; }

  /* 게시글 목록 */
  try {
    const rows = await authService.sbGet('board_posts?select=id,title,created_at&order=created_at.desc&limit=1000', { timeoutMs: 10000 });
    if (seq !== loadSeq || loadedUid !== uid || currentState !== 'LOGGED_IN') return;
    const r = cache.saveList(uid, 'posts', rows);
    if (r.saved) refs.postsCount.textContent = String(r.count);
    else if (r.kept) { refs.postsCount.textContent = String(r.count); keptNote += ' 게시글은 서버 빈 결과를 막고 캐시 유지.'; }
    else if (Array.isArray(rows)) refs.postsCount.textContent = String(rows.length);
    okCount++;
  } catch (e) { failCount++; }

  if (seq !== loadSeq || loadedUid !== uid) return;
  if (okCount > 0) {
    refs.dataSrc.textContent = '서버 최신 · ' + fmtTime(Date.now()) + keptNote;
  } else if (failCount > 0) {
    refs.dataSrc.textContent = '서버에 연결하지 못해 캐시를 보여 주고 있어요.';
  }
}

function markRecordSynced(item) {
  const uid = item && item.uid ? String(item.uid) : '';
  const p = (item && item.payload) || {};
  if (uid && p.recordId) cache.updateRecord(uid, p.recordId, { synced: true, syncedAt: new Date().toISOString() });
}

/* app.js 의 자동 플러시에서 성공 항목을 받아 기록 표시를 갱신한다 */
export function handleSent(item) {
  markRecordSynced(item);
  renderDynamic();
}

export function refreshDynamic() { renderDynamic(); }

function onAddRecord(e) {
  e.preventDefault();
  if (currentState !== 'LOGGED_IN') return;
  const uid = uidOf(currentCtx);
  if (!uid) return;
  const text = String(refs.recInput.value || '').trim().slice(0, 80);
  if (!text) { try { refs.recInput.focus(); } catch (err) {} return; }
  const rec = {
    id: 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
    text: text,
    at: new Date().toISOString(),
    synced: false,
  };
  cache.addRecord(uid, rec);
  syncQueue.enqueue(uid, 'record', { recordId: rec.id, text: rec.text, at: rec.at });
  refs.recInput.value = '';
  renderDynamic();
  /* 온라인이고 전송 경로가 준비돼 있으면 바로 시도한다 (기본은 2단계 연결 전이라 대기) */
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    syncQueue.flush({ onSent: handleSent }).then(function () { renderDynamic(); });
  }
}

async function onFlushClick() {
  if (currentState !== 'LOGGED_IN') {
    refs.flushMsg.textContent = '다시 로그인하면 동기화할 수 있어요.';
    return;
  }
  refs.flush.disabled = true;
  try {
    const res = await syncQueue.flush({ onSent: handleSent });
    renderDynamic();
    if (res && res.sent > 0) {
      refs.flushMsg.textContent = res.sent + '건 동기화했어요.';
    } else if (res && res.reason === 'no_transport') {
      const mine = Math.max(0, res.left - (res.skippedOtherUid || 0));
      refs.flushMsg.textContent = '보낼 기록 ' + mine + '건이 대기 중이에요. (전송 경로는 2단계에서 연결)';
    } else if (res && res.reason === 'empty') {
      refs.flushMsg.textContent = '보낼 기록이 없어요.';
    } else if (res && res.reason === 'not_logged_in') {
      refs.flushMsg.textContent = '로그인 상태가 아니라 보내지 않았어요.';
    } else if (res && (res.reason === 'transport_failed' || res.reason === 'transport_error')) {
      refs.flushMsg.textContent = '전송하지 못했어요. 기록은 그대로 남아 있어요.';
    } else {
      refs.flushMsg.textContent = '대기 중이에요.';
    }
  } finally {
    refs.flush.disabled = currentState !== 'LOGGED_IN';
  }
}
