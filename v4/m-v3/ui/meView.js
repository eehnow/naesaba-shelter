/* 내사바 v4 · m-v3 · 내 정보 탭
   - 바로가기(상점 · 도감 · 배치도) — v3 입체 버튼. 상점·도감은 3D 마당 안 v3 시트로, 배치도는 2단계 약탈자 지도 자리(지금은 2D 실측 도면 링크).
   - 1단계의 4상태 인증 UI: LOADING(부팅) / GUEST(로그인 버튼 1개) / LOGGED_IN / NEEDS_REAUTH(재로그인 배너는 셸 상단)
   - 담당 아이 · 내 기록(로컬, uid별) · 오프라인 큐(uid 태깅) · 홈 화면에 추가(PWA) 안내 */
import * as authService from '../../m-v1/auth/authService.js';
import * as cache from '../../m-v1/data/cache.js';
import * as syncQueue from '../../m-v1/data/syncQueue.js';
import * as loginView from '../../m-v1/ui/loginView.js';
import * as store from '../data/store.js';
import * as link from './link.js';
import * as pwaInstall from './pwaInstall.js';
import { esc, roomLabel, fmtDateTime, nicknameOf } from '../data/format.js';
import { dogThumb } from '../data/thumbMap.js';
import { dogPhoto } from '../data/photoMap.js';

let root = null;
let el = null;
let currentState = 'LOADING';
let currentCtx = {};
let lastLoadedUid = null;
let dataSeq = 0;
let dataSource = '';
let dataTs = 0;
let dataKeptNote = '';

const ICON_SHOP = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.1 11.2a1.5 1.5 0 0 1-1.5 1.3H7.6a1.5 1.5 0 0 1-1.5-1.3L5 8Z"/><path d="M8.5 8V6.6a3.5 3.5 0 0 1 7 0V8"/></svg>';
const ICON_PEDIA = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 5.5c2.6-.9 5.1-.9 7.5.6 2.4-1.5 4.9-1.5 7.5-.6v12.4c-2.6-.9-5.1-.9-7.5.6-2.4-1.5-4.9-1.5-7.5-.6V5.5Z"/><path d="M12 6.1v12.4"/></svg>';
const ICON_MAP = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5 9 4.5l6 2 5-2v13l-5 2-6-2-5 2v-13Z"/><path d="M9 4.5v13M15 6.5v13"/></svg>';

function panelHtml() {
  return [
    /* ---------- 바로가기 (v3 입체 버튼) ---------- */
    '<section class="v3-shortcuts" aria-label="빠른 메뉴">',
    '  <a class="v3-short v3-tone-peach" href="../world3d-v4/?open=shop" id="v3-shop-link">' + ICON_SHOP + '<span>상점</span></a>',
    '  <a class="v3-short v3-tone-gray" href="../world3d-v4/?open=pedia" id="v3-pedia-link">' + ICON_PEDIA + '<span>도감</span></a>',
    '  <a class="v3-short v3-tone-cream" href="../world3d-v4/?open=map2d" id="v3-map-link">' + ICON_MAP + '<span>배치도</span><em class="v3-soon">2단계</em></a>',
    '</section>',
    '<p class="v3-short-note">배치도는 2단계(실시간 약탈자 지도)에서 열려요. 지금은 2D 실측 도면을 보여 드려요.</p>',

    /* ---------- 계정 ---------- */
    '<section class="v3-card" id="v2-account-card" aria-labelledby="v2-account-title">',
    '  <div id="v2-me-guest" hidden>',
    '    <h2 class="v3-card-title" id="v2-account-title">로그인</h2>',
    '    <p class="v3-card-desc">로그인하면 댓글과 사진 올리기, 담당 아이와 내 기록을 이어서 볼 수 있어요.</p>',
    '    <button type="button" id="v4-login-open" class="v3-btn v3-tone-teal v3-btn-big v3-btn-wide">로그인</button>',
    '  </div>',
    '  <div id="v2-me-user" hidden>',
    '    <h2 class="v3-card-title" id="v2-account-title-u">내 계정</h2>',
    '    <p class="v3-kv"><span class="v3-k">닉네임</span><strong id="v4-nickname">—</strong></p>',
    '    <p class="v3-kv"><span class="v3-k">계정 ID</span><code id="v4-uid">—</code></p>',
    '    <p class="v3-kv"><span class="v3-k">상태</span><strong id="v4-auth-state">LOADING</strong></p>',
    '    <div class="v3-counts">',
    '      <div class="v3-count"><strong id="v4-dogs-count">—</strong><span>아이</span></div>',
    '      <div class="v3-count"><strong id="v4-posts-count">—</strong><span>게시글</span></div>',
    '    </div>',
    '    <p class="v3-src" id="v4-data-src">—</p>',
    '    <div class="v3-row-actions">',
    '      <button type="button" id="v4-refresh" class="v3-btn v3-tone-mint">새로고침</button>',
    '      <button type="button" id="v4-logout" class="v3-btn v3-tone-gray">로그아웃</button>',
    '    </div>',
    '  </div>',
    '</section>',

    /* ---------- 담당 아이 ---------- */
    '<section class="v3-card" id="v2-my-dog-card" aria-labelledby="v2-my-dog-title">',
    '  <h2 class="v3-card-title" id="v2-my-dog-title">담당 아이</h2>',
    '  <div id="v2-my-dog-body"></div>',
    '</section>',

    /* ---------- 내 기록 ---------- */
    '<section class="v3-card" id="v2-records-card" aria-labelledby="v2-records-title">',
    '  <h2 class="v3-card-title" id="v2-records-title">내 기록 <span id="v4-rec-count" class="v4-num">0</span>건</h2>',
    '  <ul class="v4-recs" id="v4-rec-list"></ul>',
    '  <p class="v4-empty" id="v4-rec-empty">아직 기록이 없어요.</p>',
    '  <form class="v4-rec-form" id="v4-rec-form" novalidate>',
    '    <label class="v2-sr-only" for="v4-rec-input">기록 남기기</label>',
    '    <input type="text" id="v4-rec-input" maxlength="80" placeholder="기록 남기기 (예: 산책 메모)" autocomplete="off">',
    '    <button type="submit" class="v3-btn v3-tone-teal" id="v4-rec-add">기록 추가</button>',
    '  </form>',
    '  <p class="v3-src" id="v4-rec-note" hidden>다시 로그인하면 기록을 이어서 남길 수 있어요.</p>',
    '</section>',

    /* ---------- 오프라인 큐 ---------- */
    '<section class="v3-card" id="v2-queue-card" aria-labelledby="v2-queue-title">',
    '  <h2 class="v3-card-title" id="v2-queue-title">오프라인 큐 <span id="v4-queue-count" class="v4-num">0</span>건</h2>',
    '  <p class="v3-src">내 계정 몫만 보내요. 로그인 상태와 계정 ID가 일치할 때만 전송합니다.</p>',
    '  <button type="button" id="v4-flush" class="v3-btn v3-tone-mint">지금 동기화</button>',
    '  <p class="v3-src" id="v4-flush-msg" role="status"></p>',
    '</section>',

    /* ---------- 홈 화면에 추가 ---------- */
    '<section class="v3-card" id="v2-pwa-card" aria-labelledby="v2-pwa-title">',
    '  <h2 class="v3-card-title" id="v2-pwa-title">홈 화면에 추가</h2>',
    '  <p class="v3-card-desc">내사바를 홈 화면에 추가하면 앱처럼 한 번에 열 수 있어요. 전체 화면으로 열립니다.</p>',
    '  <button type="button" class="v3-btn v3-tone-teal" id="v2-install-btn" hidden>지금 설치</button>',
    '  <div class="v3-pwa-guide">',
    '    <p><strong>안드로이드(크롬)</strong> 오른쪽 위 점 3개 메뉴 → 홈 화면에 추가</p>',
    '    <p><strong>아이폰(사파리)</strong> 아래 공유 버튼 → 홈 화면에 추가</p>',
    '  </div>',
    '  <p class="v3-src" id="v2-install-state"></p>',
    '</section>',
  ].join('\n');
}

export function init(panelEl) {
  root = panelEl;
  root.innerHTML = panelHtml();
  const q = function (id) { return root.querySelector('#' + id); };
  el = {
    guest: q('v2-me-guest'),
    user: q('v2-me-user'),
    loginOpen: q('v4-login-open'),
    authState: q('v4-auth-state'),
    nickname: q('v4-nickname'),
    uid: q('v4-uid'),
    dogsCount: q('v4-dogs-count'),
    postsCount: q('v4-posts-count'),
    dataSrc: q('v4-data-src'),
    refresh: q('v4-refresh'),
    logout: q('v4-logout'),
    myDogBody: q('v2-my-dog-body'),
    recCount: q('v4-rec-count'),
    recList: q('v4-rec-list'),
    recEmpty: q('v4-rec-empty'),
    recForm: q('v4-rec-form'),
    recInput: q('v4-rec-input'),
    recAdd: q('v4-rec-add'),
    recNote: q('v4-rec-note'),
    queueCount: q('v4-queue-count'),
    flush: q('v4-flush'),
    flushMsg: q('v4-flush-msg'),
    installBtn: q('v2-install-btn'),
    installState: q('v2-install-state'),
  };

  el.loginOpen.addEventListener('click', function () { loginView.open('login'); });
  el.logout.addEventListener('click', function () { authService.signOut(); });
  el.refresh.addEventListener('click', function () {
    const uid = store.currentUid();
    if (currentState === 'LOGGED_IN' && uid) loadServerData(uid, true);
  });
  el.recForm.addEventListener('submit', onAddRecord);
  el.flush.addEventListener('click', onFlushClick);
  el.myDogBody.addEventListener('click', function (e) {
    const goDogs = e.target.closest('[data-goto-dogs]');
    if (goDogs) { link.setTab('dogs'); return; }
    const card = e.target.closest('[data-dog-id]');
    if (card) link.openDog(card.dataset.dogId);
  });

  window.addEventListener('v4:sync', function (e) {
    renderDynamic();
    if (e && e.detail && e.detail.reason === 'online' && currentState === 'LOGGED_IN') {
      const uid = store.currentUid();
      if (uid) loadServerData(uid, true);
    }
  });
  window.addEventListener('v4:data', function (e) {
    const what = e && e.detail && e.detail.what;
    if (what === 'dogs' || what === 'posts') renderCounts();
    if (what === 'mydog') renderMyDog();
  });
  /* v4 수정: beforeinstallprompt 는 pwaInstall 한 곳에서만 잡는다(홈 배너와 같은 설치 창을 쓴다) */
  pwaInstall.onAvailable(function () { if (el && el.installBtn) el.installBtn.hidden = false; });
  pwaInstall.onInstalled(function () {
    if (el && el.installBtn) el.installBtn.hidden = true;
    if (el && el.installState) el.installState.textContent = '홈 화면에 추가됐어요.';
  });
  if (el.installBtn) {
    el.installBtn.addEventListener('click', function () {
      pwaInstall.promptInstall().then(function (res) {
        if (res === 'accepted' || res === 'dismissed' || res === 'error') { if (el.installBtn) el.installBtn.hidden = true; }
      });
    });
  }
  renderInstallState();
  renderDynamic();
}

function renderInstallState() {
  if (!el.installState) return;
  let standalone = false;
  try {
    standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  } catch (e) { standalone = false; }
  el.installState.textContent = standalone ? '지금 홈 화면(전체 화면) 모드로 열고 있어요.' : '';
}

export function activate() {
  renderDynamic();
  if (currentState === 'LOGGED_IN') {
    const uid = store.currentUid();
    if (uid && uid !== lastLoadedUid) loadServerData(uid, false);
  }
}

export function onAuth(state, ctx) {
  currentState = state;
  currentCtx = ctx || {};
  if (!el) return;
  const isGuest = state === 'GUEST';
  const isUser = state === 'LOGGED_IN' || state === 'NEEDS_REAUTH';
  el.guest.hidden = !isGuest;
  el.user.hidden = !isUser;
  if (state === 'GUEST') { lastLoadedUid = null; dataSource = ''; dataTs = 0; }
  if (state === 'NEEDS_REAUTH' || state === 'LOGGED_IN') {
    el.authState.textContent = state;
    el.nickname.textContent = nicknameOf(currentCtx);
    el.uid.textContent = store.currentUid() || '—';
  }
  renderDynamic();
  if (state === 'LOGGED_IN') {
    const uid = store.currentUid();
    if (uid && uid !== lastLoadedUid) loadServerData(uid, false);
  }
}

function renderDynamic() {
  if (!el) return;
  const state = currentState;
  const ctx = currentCtx || {};
  const uid = store.currentUid();
  if (state === 'LOGGED_IN' || state === 'NEEDS_REAUTH') {
    el.authState.textContent = state === 'LOGGED_IN' ? '로그인됨' : '다시 로그인 필요';
    el.nickname.textContent = nicknameOf(ctx);
    el.uid.textContent = uid || '—';
    el.recForm.hidden = state !== 'LOGGED_IN';
    el.recNote.hidden = state !== 'NEEDS_REAUTH';
    if (state === 'NEEDS_REAUTH') el.recNote.textContent = '다시 로그인하면 기록을 이어서 남길 수 있어요.';
    el.flush.disabled = state !== 'LOGGED_IN';
  } else {
    el.recForm.hidden = true;
    el.recNote.hidden = false;
    el.recNote.textContent = '로그인하면 나만의 기록을 남길 수 있어요.';
    el.flush.disabled = true;
  }

  const records = uid ? cache.loadRecords(uid) : [];
  el.recCount.textContent = String(records.length);
  el.recList.textContent = '';
  records.slice(0, 20).forEach(function (r) {
    const li = document.createElement('li');
    li.className = 'v4-rec' + (r && r.synced ? ' is-synced' : '');
    const txt = document.createElement('span');
    txt.className = 'v4-rec-text';
    txt.textContent = (r && r.text) ? String(r.text) : '';
    const meta = document.createElement('span');
    meta.className = 'v4-rec-meta';
    meta.textContent = ((r && r.at) ? fmtDateTime(r.at) : '') + ' · ' + ((r && r.synced) ? '전송됨' : '대기');
    li.appendChild(txt); li.appendChild(meta);
    el.recList.appendChild(li);
  });
  el.recEmpty.hidden = records.length > 0;

  const qCount = uid ? syncQueue.countForUid(uid) : 0;
  el.queueCount.textContent = String(qCount);

  renderMyDog();
  renderCounts();
}

function renderCounts() {
  if (!el || !el.dogsCount) return;
  const state = currentState;
  if (!(state === 'LOGGED_IN' || state === 'NEEDS_REAUTH')) return;
  const uid = store.currentUid();
  if (!uid) return;
  const cDogs = cache.loadList(uid, 'dogs');
  const cPosts = cache.loadList(uid, 'posts');
  const dogs = store.peekDogsIndex() || (cDogs ? cDogs.rows : []) || [];
  const posts = store.peekPostsMeta() || (cPosts ? cPosts.rows : []) || [];
  if (dogs.length) el.dogsCount.textContent = String(dogs.length);
  if (posts.length) el.postsCount.textContent = String(posts.length);
  if (dataSource === 'server') {
    el.dataSrc.textContent = '서버 최신 · ' + fmtDateTime(dataTs) + dataKeptNote;
  } else if (dataSource === 'cache') {
    el.dataSrc.textContent = '캐시 표시 · ' + fmtDateTime(cDogs ? cDogs.ts : Date.now()) + dataKeptNote;
  }
}

function renderMyDog() {
  if (!el) return;
  const owner = store.ownerKey();
  const mine = store.getMyDog(owner);
  if (!mine) {
    el.myDogBody.innerHTML =
      '<p class="v3-slim-empty">' + (owner === 'guest' ? '아직 담당 아이가 없어요. 로그인하면 계정에 담당 아이를 저장할 수 있어요.' : '아직 담당 아이가 없어요. 아이들 탭에서 마음에 드는 아이를 지정해 보세요.') + '</p>' +
      '<button type="button" class="v3-btn v3-tone-mint" data-goto-dogs>아이들 보러 가기</button>';
    return;
  }
  const t = dogThumb(mine.dogId) || dogPhoto(mine.dogId);
  const thumb = t
    ? '<span class="v3-mydog-thumb"><img src="' + esc(t) + '" alt="" width="96" height="96" loading="lazy" decoding="async"></span>'
    : '<span class="v3-mydog-thumb is-initial"><span aria-hidden="true">' + esc(String(mine.name || '?').slice(0, 1)) + '</span></span>';
  el.myDogBody.innerHTML =
    '<button type="button" class="v3-mydog-card" data-dog-id="' + esc(mine.dogId) + '">' +
      thumb +
      '<span class="v3-mydog-info">' +
        '<strong class="v3-mydog-name">' + esc(mine.name || mine.dogId) + '</strong>' +
        '<span class="v3-mydog-room">' + esc(roomLabel(mine.room)) + '</span>' +
        (owner === 'guest' ? '<span class="v3-mydog-note">이 기기에만 저장돼 있어요</span>' : '') +
      '</span>' +
      '<span class="v3-mydog-go" aria-hidden="true">›</span>' +
    '</button>';
}

async function loadServerData(uid, force) {
  if (!uid) return;
  lastLoadedUid = String(uid);
  const mySeq = ++dataSeq;
  if (el && el.dataSrc) el.dataSrc.textContent = '서버에서 불러오는 중…';
  let dRes = null, pRes = null;
  try { dRes = await store.loadDogsIndex({ force: !!force }); } catch (e) { dRes = null; }
  try { pRes = await store.loadPostsMeta({ force: !!force }); } catch (e) { pRes = null; }
  if (mySeq !== dataSeq || store.currentUid() !== String(uid)) return;

  const cDogs = cache.loadList(uid, 'dogs');
  const cPosts = cache.loadList(uid, 'posts');
  const dogs = (dRes && dRes.rows) || (cDogs ? cDogs.rows : []) || [];
  const posts = (pRes && pRes.rows) || (cPosts ? cPosts.rows : []) || [];
  if (dogs.length) cache.saveList(String(uid), 'dogs', dogs);
  if (posts.length) cache.saveList(String(uid), 'posts', posts);
  el.dogsCount.textContent = dogs.length ? String(dogs.length) : '—';
  el.postsCount.textContent = posts.length ? String(posts.length) : '—';

  let keptNote = '';
  if (dRes && dRes.emptyGuard) keptNote += ' 아이는 서버 빈 결과를 막고 캐시 유지.';
  if (pRes && pRes.emptyGuard) keptNote += ' 게시글은 서버 빈 결과를 막고 캐시 유지.';
  dataKeptNote = keptNote;

  const dOk = dRes && (dRes.source === 'server' || dRes.emptyGuard);
  const pOk = pRes && (pRes.source === 'server' || pRes.emptyGuard);
  if (dOk || pOk) {
    dataSource = 'server'; dataTs = Date.now();
    el.dataSrc.textContent = '서버 최신 · ' + fmtDateTime(dataTs) + keptNote;
  } else if (dogs.length || posts.length) {
    dataSource = 'cache'; dataTs = Date.now();
    el.dataSrc.textContent = '캐시 표시 · ' + fmtDateTime(Math.max(cDogs ? cDogs.ts : 0, cPosts ? cPosts.ts : 0)) + keptNote;
  } else {
    dataSource = 'cache';
    el.dataSrc.textContent = '서버에 연결하지 못해 캐시를 보여 주고 있어요.';
  }
  renderDynamic();
}

function markRecordSynced(item) {
  const uid = item && item.uid ? String(item.uid) : '';
  const p = (item && item.payload) || {};
  if (uid && p.recordId) cache.updateRecord(uid, p.recordId, { synced: true, syncedAt: new Date().toISOString() });
}
export function handleSent(item) { markRecordSynced(item); renderDynamic(); }
export function refreshDynamic() { renderDynamic(); }

function onAddRecord(e) {
  e.preventDefault();
  if (currentState !== 'LOGGED_IN') return;
  const uid = store.currentUid();
  if (!uid) return;
  const text = String(el.recInput.value || '').trim().slice(0, 80);
  if (!text) { try { el.recInput.focus(); } catch (err) {} return; }
  const rec = { id: 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8), text: text, at: new Date().toISOString(), synced: false };
  cache.addRecord(uid, rec);
  syncQueue.enqueue(uid, 'record', { recordId: rec.id, text: rec.text, at: rec.at });
  el.recInput.value = '';
  renderDynamic();
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    syncQueue.flush({ onSent: handleSent }).then(function () { renderDynamic(); });
  }
}

async function onFlushClick() {
  if (currentState !== 'LOGGED_IN') { el.flushMsg.textContent = '다시 로그인하면 동기화할 수 있어요.'; return; }
  el.flush.disabled = true;
  try {
    const res = await syncQueue.flush({ onSent: handleSent });
    renderDynamic();
    if (res && res.sent > 0) el.flushMsg.textContent = res.sent + '건 동기화했어요.';
    else if (res && res.reason === 'no_transport') el.flushMsg.textContent = '보낼 기록 ' + Math.max(0, res.left - (res.skippedOtherUid || 0)) + '건이 대기 중이에요. 기록은 이 기기에 안전하게 남아 있어요.';
    else if (res && res.reason === 'empty') el.flushMsg.textContent = '보낼 기록이 없어요.';
    else if (res && res.reason === 'not_logged_in') el.flushMsg.textContent = '로그인 상태가 아니라 보내지 않았어요.';
    else if (res && (res.reason === 'transport_failed' || res.reason === 'transport_error')) el.flushMsg.textContent = '전송하지 못했어요. 기록은 그대로 남아 있어요.';
    else el.flushMsg.textContent = '대기 중이에요.';
  } finally { el.flush.disabled = currentState !== 'LOGGED_IN'; }
}

export function debug() {
  return { state: currentState, lastLoadedUid: lastLoadedUid, dataSource: dataSource, owner: store.ownerKey(), myDog: store.getMyDog() };
}
