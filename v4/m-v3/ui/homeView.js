/* 내사바 v4 · m-v3 · 홈 탭 (승인 시안 v3 스타일)
   구성: 공지 바 → 내사바 3D 보호소 미리보기 카드(가벼운 WebP 루프, Three.js 없음) → 게시판 최근 글 3줄
         → v4.23: 최근 댓글 3줄(아이·글에 새로 달린 댓글 — 누르면 그 글/아이로 이동) → 공식 보호소 안내 슬림 링크(보호소 안내 시트) → 내사바 친구들 세로 인스타 무한 스크롤 피드
   - v4.15(31번): '내사바 친구들' = 세로 인스타 무한 스크롤 피드
       · 정렬: 최근 48시간 새 사진 · 새 댓글 · 좋아요가 있는 아이를 맨 위 최신순 → 나머지(사진 없는 아이 포함)는 오늘 날짜 시드 랜덤 셔플
       · Egress 보호: 첫 화면엔 2장만 → IntersectionObserver + loading="lazy" 로 3장씩 추가 렌더링 (추가 DB 조회 0회!)
       · 이미 메모리에 있는 아이 명부(18KB) · 좋아요·댓글(6KB) · 최근 48시간 좋아요(수 KB 이하) 만 쓴다. */
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import { sbGet } from '../api.js';
import { esc, relTime, todayLabel, fmtDateTime, stripTitlePrefix, tagClass, tagShort, dogMatchesStatus, kstDateKey } from '../data/format.js';
import * as link from './link.js';
import * as feedCard from './feedCard.js';
import * as shelterInfo from './shelterInfo.js';

const HOME_FIRST = 2;    /* 첫 화면엔 1~2장만 */
const HOME_CHUNK = 3;    /* 아래로 스크롤할 때마다 3장씩 추가 */

let root = null;
let el = null;
let notices = [];
let noticeIdx = 0;
let noticeTimer = null;
let recentPosts = [];
let recentComments = [];   /* v4.23: 홈 '최근 댓글' 한 축 — [{kind:'post'|'dog', id, author, text, title, iso, ts}] 최신순 3개 */
let recentInfo = { pool: 0, picked: [] };
let activityTs = '';
let loadedOnce = false;
let loading = false;
let homeOrdered = [];
let homeRendered = 0;
let io = null;

const HOME_HTML = [
  '<button type="button" class="v3-notice" id="v3-notice" hidden aria-label="보호소 공지 보기">',
  '  <span class="v3-notice-badge">공지</span>',
  '  <span class="v3-notice-text" id="v3-notice-text"></span>',
  '  <span class="v3-notice-go" aria-hidden="true">›</span>',
  '</button>',

  '<a class="v3-yard" id="v3-yard" href="../world3d-v4/" aria-label="실제 보호소 아이들과 산책을 해 보세요 — 내사바 3D 보호소 들어가기">',
  '  <img class="v3-yard-img a" src="./assets/yard-preview-a.webp" alt="내사바 3D 보호소 미리보기" width="720" height="480" decoding="async">',
  '  <img class="v3-yard-img b" src="./assets/yard-preview-b.webp" alt="" aria-hidden="true" width="720" height="480" decoding="async">',
  '  <span class="v3-yard-shade" aria-hidden="true"></span>',
  '  <span class="v3-yard-line">실제 보호소 아이들과 산책을 해 보세요</span>',
  '  <span class="v3-btn v3-tone-gold v3-yard-go">들어가기</span>',
  '</a>',

  '<section class="v3-sec" aria-labelledby="v3-recent-title">',
  '  <div class="v3-sec-head">',
  '    <h2 class="v3-sec-title"><button type="button" class="v3-sec-title-btn" id="v3-recent-title">게시판 최근 글</button></h2>',
  '    <button type="button" class="v3-btn v3-tone-teal v3-btn-sm" id="v3-home-board-all">전체 보기 →</button>',
  '  </div>',
  '  <div class="v3-recent-list" id="v3-recent-list">',
  '    <p class="v3-slim-empty">불러오는 중…</p>',
  '  </div>',
  '</section>',

  /* v4.23: 홈 '최근 댓글' — 게시판 최근 글과 나란한 별도 한 축 (아이·글에 새로 달린 댓글) */
  '<section class="v3-sec" aria-labelledby="v3-recent-cmts-title">',
  '  <div class="v3-sec-head">',
  '    <h2 class="v3-sec-title"><button type="button" class="v3-sec-title-btn" id="v3-recent-cmts-title" aria-label="최근 댓글 · 게시판 탭으로 이동">최근 댓글</button></h2>',
  '    <span class="v3-rc-hint">아이 · 글에 새로 달린 댓글</span>',
  '  </div>',
  '  <div class="v3-recent-list" id="v3-recent-cmts-list">',
  '    <p class="v3-slim-empty">불러오는 중…</p>',
  '  </div>',
  '</section>',

  '<button type="button" class="v3-official-link" id="v3-official-link" aria-haspopup="dialog">',
  '  <span class="v3-official-link-main">',
  '    <span class="v3-official-link-t">공식 보호소 안내 · 입양과 후원</span>',
  '    <span class="v3-official-link-n">전화 · 공식 카페 · 후원 계좌 보기</span>',
  '  </span>',
  '  <span class="v3-official-link-go" aria-hidden="true">›</span>',
  '</button>',

  '<section class="v3-sec" aria-labelledby="v3-friends-title">',
  '  <div class="v3-sec-head">',
  '    <h2 class="v3-sec-title"><button type="button" class="v3-sec-title-btn" id="v3-friends-title" aria-label="내사바 친구들 · 아이들 탭으로 이동">내사바 친구들</button></h2>',
  '    <button type="button" class="v3-btn v3-tone-teal v3-btn-sm" id="v3-home-dogs-all">아이들 탭 →</button>',
  '  </div>',
  '  <div class="v3-home-feed" id="v3-home-feed"><p class="v3-slim-empty">아이 소식을 불러오는 중…</p></div>',
  '  <div class="v3-sentinel" id="v3-home-sentinel" aria-hidden="true"></div>',
  '  <button type="button" class="v3-more-btn" id="v3-home-more" hidden>더 보기</button>',
  '</section>',
].join('\n');

export function init(panelEl) {
  root = panelEl;
  root.innerHTML = HOME_HTML;
  el = {
    notice: root.querySelector('#v3-notice'),
    noticeText: root.querySelector('#v3-notice-text'),
    recent: root.querySelector('#v3-recent-list'),
    recentTitle: root.querySelector('#v3-recent-title'),
    recentCmts: root.querySelector('#v3-recent-cmts-list'),
    recentCmtsTitle: root.querySelector('#v3-recent-cmts-title'),
    friendsTitle: root.querySelector('#v3-friends-title'),
    feed: root.querySelector('#v3-home-feed'),
    sentinel: root.querySelector('#v3-home-sentinel'),
    more: root.querySelector('#v3-home-more'),
    boardAll: root.querySelector('#v3-home-board-all'),
    dogsAll: root.querySelector('#v3-home-dogs-all'),
    officialLink: root.querySelector('#v3-official-link'),
  };
  el.notice.addEventListener('click', function () {
    const id = el.notice.dataset.postId;
    if (id) link.openPost(id);
  });
  el.boardAll.addEventListener('click', function () { link.setTab('board'); });
  /* v4 수정: '게시판 최근 글' 제목을 눌러도 '전체 보기 →' 와 같이 게시판 탭으로 이동 */
  if (el.recentTitle) el.recentTitle.addEventListener('click', function () { link.setTab('board'); });
  /* v4 수정: '내사바 친구들' 제목을 눌러도 아이들 탭으로 이동 */
  if (el.friendsTitle) el.friendsTitle.addEventListener('click', function () { link.setTab('dogs'); });
  el.dogsAll.addEventListener('click', function () { link.setTab('dogs'); });
  if (el.officialLink) el.officialLink.addEventListener('click', function () { shelterInfo.open(); });
  el.recent.addEventListener('click', function (e) {
    const row = e.target.closest('[data-post-id]');
    if (row) link.openPost(row.dataset.postId);
  });
  /* v4.23: 홈 '최근 댓글' — 글 댓글이면 그 게시글로, 아이 댓글이면 그 아이 상세로 */
  if (el.recentCmts) el.recentCmts.addEventListener('click', function (e) {
    const row = e.target.closest('[data-rc-kind]');
    if (!row) return;
    const kind = row.getAttribute('data-rc-kind');
    const id = row.getAttribute('data-rc-id') || '';
    if (!id) return;
    if (kind === 'dog') link.openDog(id);
    else link.openPost(id);
  });
  if (el.recentCmtsTitle) el.recentCmtsTitle.addEventListener('click', function () { link.setTab('board'); });
  if (el.more) el.more.addEventListener('click', function () { renderMore(false); });
  feedCard.bindFeed(el.feed, {
    openDog: link.openDog,
    requestLogin: link.requestLogin,
    toast: showToast,
  });
  window.addEventListener('v4:feed', onFeedEvent);
  window.addEventListener('v4:data', function (e) {
    if (e && e.detail && e.detail.what === 'dogs' && loadedOnce && !loading) buildFeed(homeRendered);
  });
  /* v4.12: 상세에서 게시글을 지우면 홈 '게시판 최근 글'과 공지 바를 바로 다시 받는다 */
  window.addEventListener('v4:post-deleted', function () {
    if (!el) return;
    loadRecent();
    store.loadNotices({ force: true }).then(function (arr) { notices = arr || []; renderNotice(); }).catch(function () {});
  });
  /* v4.15(31번): 아래로 스크롤하면 3장씩 추가 렌더링 (추가 DB 조회 0회) */
  if (typeof IntersectionObserver !== 'undefined' && el.sentinel) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && homeRendered < homeOrdered.length) renderMore(false);
      });
    }, { rootMargin: '500px 0px' });
    io.observe(el.sentinel);
  }
}

let activatedOnce = false;
export function activate() {
  if (!activatedOnce) { activatedOnce = true; loadAll(); }
  renderStamp();
}
export function refresh() { return loadAll(); }

async function loadAll() {
  if (loading) return;
  loading = true;
  const jobs = [
    store.loadDogsIndex().catch(function () {}),
    store.loadNotices().then(function (arr) { notices = arr || []; renderNotice(); }).catch(function () {}),
    loadRecent(),
    feed.load().catch(function () {}),
    /* v4.16(56번): DB dogs.photos 최신 사진(새로 올라온 사진)을 받아 피드 카드 맨 앞에 바로 반영 */
    feed.loadDbPhotos().catch(function () {}),
  ];
  await Promise.allSettled(jobs);
  loading = false;
  loadedOnce = true;
  buildFeed(0);
  renderStamp();
  if (recentPosts[0]) activityTs = recentPosts[0].created_at;
}

/* ---------- v4.15(31번): 내사바 친구들 — 세로 인스타 무한 스크롤 피드 ----------
   보호 중 아이 전체를 '최근 48시간 새 사진·새 댓글·좋아요 최신순 → 오늘 날짜 시드 랜덤(사진 없는 아이 포함)'으로 줄 세운다.
   추가 서버 호출은 0회 — 이미 받아 둔 아이 명부와 피드 캐시만 쓴다. */
function buildFeed(keepRendered) {
  if (!el) return;
  const rows = store.peekDogsIndex() || [];
  const active = rows.filter(function (d) { return dogMatchesStatus(d, 'all'); });
  homeOrdered = feed.orderRecentThenToday(active, kstDateKey());
  const keep = Math.max(HOME_FIRST, Math.min(Number(keepRendered) || 0, homeOrdered.length));
  homeRendered = 0;
  el.feed.innerHTML = '';
  if (!homeOrdered.length) {
    el.feed.innerHTML = '<p class="v3-slim-empty">아직 아이 소식이 없어요.</p>';
    if (el.more) el.more.hidden = true;
    return;
  }
  renderHomeCards(keep);
}

function renderHomeCards(count) {
  if (!el) return;
  const end = Math.min(homeOrdered.length, homeRendered + Math.max(1, count));
  let html = '';
  for (let i = homeRendered; i < end; i++) html += feedCard.feedCardHtml(homeOrdered[i], { eager: i === 0 });
  el.feed.insertAdjacentHTML('beforeend', html);
  for (let i = homeRendered; i < end; i++) feedCard.setCardDog(el.feed, homeOrdered[i].id, homeOrdered[i]);
  homeRendered = end;
  if (el.more) el.more.hidden = homeRendered >= homeOrdered.length;
}

function renderMore(initial) {
  if (!el) return;
  if (homeRendered >= homeOrdered.length) { if (el.more) el.more.hidden = true; return; }
  renderHomeCards(initial ? HOME_FIRST : HOME_CHUNK);
}

function refreshCards() {
  if (!el) return;
  Array.prototype.forEach.call(el.feed.querySelectorAll('[data-card-id]'), function (card) {
    feedCard.refreshCard(el.feed, card.getAttribute('data-card-id'));
  });
}

/* v4.12: 게시판 최근 글 3줄 — 홈 첫 로딩·재탭·게시글 삭제 뒤 가볍게 다시 부른다(약 0.9KB)
   v4.18(59번 · 추가 지시): 'max(작성 시각, 새 댓글 시각)' 기준으로 고른다.
   ① 최근 글 24개 + 최근 댓글 80개(post_id·created_at 만)의 최신 시각을 받아
   ② 같은 게시판(tag)에서는 최신 1건만 — 서로 다른 태그 최대 3건, 남은 자리만 최신 글로 채운다.
   ③ 같은 태그에 새 글보다 더 최근에 새 댓글이 달린 글이 있으면 그 글이 대표 1건으로 올라온다.
   댓글 수는 뽑힌 3건만 작게 한 번 더 조회한다(폴링 0회). */
const RECENT_N = 3;
const RECENT_POST_POOL = 24;
const RECENT_CMT_POOL = 80;
const RECENT_DOG_CMT_POOL = 10;   /* v4.23: 홈 '최근 댓글'용 — 아이 댓글 최신 몇 줄만 가볍게 */

function tsOf(iso) { const t = Date.parse(String(iso || '')); return isNaN(t) ? 0 : t; }

function loadRecent() {
  const job = (async function () {
    const res = await Promise.all([
      sbGet('board_posts?select=id,title,author,tag,created_at&order=created_at.desc,id.desc&limit=' + RECENT_POST_POOL, { timeoutMs: 12000 }),
      /* v4.23: 같은 조회에 author · body 를 함께 받아 홈 '최근 댓글'에 그대로 쓴다 */
      sbGet('board_comments?select=id,post_id,author,body,created_at&order=created_at.desc&limit=' + RECENT_CMT_POOL, { timeoutMs: 12000 }).catch(function () { return []; }),
      sbGet('dog_comments?select=id,dog_id,author_name,content,created_at&order=created_at.desc&limit=' + RECENT_DOG_CMT_POOL, { timeoutMs: 12000 }).catch(function () { return []; }),
    ]);
    const pool = Array.isArray(res[0]) ? res[0].slice() : [];
    const cmts = Array.isArray(res[1]) ? res[1] : [];
    const dogCmts = Array.isArray(res[2]) ? res[2] : [];
    const latest = new Map();   /* post_id → 마지막 댓글 시각(ms) */
    cmts.forEach(function (c) {
      const pid = String((c && c.post_id) || '');
      const t = tsOf(c && c.created_at);
      if (!pid || !t) return;
      if (!((latest.get(pid) || 0) >= t)) latest.set(pid, t);
    });
    const have = new Set(pool.map(function (p) { return String(p.id); }));
    const missing = [];
    latest.forEach(function (t, pid) { if (t > 0 && !have.has(pid) && missing.length < 12) missing.push(pid); });
    if (missing.length) {
      try {
        const extra = await sbGet('board_posts?select=id,title,author,tag,created_at&id=in.(' + missing.map(encodeURIComponent).join(',') + ')&limit=' + missing.length, { timeoutMs: 12000 });
        (Array.isArray(extra) ? extra : []).forEach(function (p) { if (p && p.id && !have.has(String(p.id))) { pool.push(p); have.add(String(p.id)); } });
      } catch (e0) { /* 댓글 달린 옛 글을 못 가져와도 최근 글만으로 고른다 */ }
    }
    const rows = pool.map(function (p) {
      const ct = tsOf(p.created_at);
      const lt = latest.get(String(p.id)) || 0;
      return { post: p, createdTs: ct, latestCmtTs: lt, effTs: Math.max(ct, lt) };
    });
    rows.sort(function (a, b) {
      if (b.effTs !== a.effTs) return b.effTs - a.effTs;
      if (a.createdTs !== b.createdTs) return b.createdTs - a.createdTs;
      return String(a.post.id) < String(b.post.id) ? -1 : (String(a.post.id) > String(b.post.id) ? 1 : 0);
    });
    const picked = [];
    const usedTags = new Set();
    const usedIds = new Set();
    /* 1) 태그별 최대 1건 — 서로 다른 태그로 최대 3건 */
    rows.forEach(function (r) {
      if (picked.length >= RECENT_N) return;
      const tag = String(r.post.tag || '소식');
      if (usedTags.has(tag)) return;
      usedTags.add(tag); usedIds.add(String(r.post.id)); picked.push(r);
    });
    /* 2) 서로 다른 태그가 3개가 안 될 때만 남은 자리를 최신 글로 */
    if (picked.length < RECENT_N) {
      rows.forEach(function (r) {
        if (picked.length >= RECENT_N) return;
        const id = String(r.post.id);
        if (usedIds.has(id)) return;
        usedIds.add(id); picked.push(r);
      });
    }
    picked.sort(function (a, b) { return (b.effTs - a.effTs) || (b.createdTs - a.createdTs); });
    /* 댓글 수 — 뽑힌 3건만 (표시용 · 한 번) */
    const counts = new Map();
    const ids = picked.map(function (r) { return String(r.post.id); });
    if (ids.length && picked.some(function (r) { return r.latestCmtTs > 0; })) {
      try {
        const crows = await sbGet('board_comments?select=post_id&post_id=in.(' + ids.map(encodeURIComponent).join(',') + ')&limit=1000', { timeoutMs: 8000 });
        (Array.isArray(crows) ? crows : []).forEach(function (c) { const k = String(c.post_id || ''); counts.set(k, (counts.get(k) || 0) + 1); });
      } catch (e1) { /* 댓글 수는 없어도 고른 목록은 보여 준다 */ }
    }
    recentPosts = picked.map(function (r) {
      return Object.assign({}, r.post, {
        _eff: r.effTs, _cmtAt: r.latestCmtTs, _cmtN: counts.get(String(r.post.id)) || 0,
        _newCmt: r.latestCmtTs > r.createdTs,
      });
    });
    recentInfo = {
      pool: rows.length,
      picked: recentPosts.map(function (p) { return { id: String(p.id), tag: String(p.tag || ''), eff: p._eff, created: tsOf(p.created_at), cmtAt: p._cmtAt, cmtN: p._cmtN, newCmt: p._newCmt }; }),
    };
    if (pool[0]) { store.noteLatestPost(pool[0].created_at); activityTs = pool[0].created_at; }
    renderRecent();
    /* v4.23: 홈 '최근 댓글' — 게시판 댓글 + 아이 댓글을 최신순 3개 (별도 조회 1회 · 폴링 0회) */
    await buildRecentComments(pool, cmts, dogCmts);
    renderRecentComments();
    renderStamp();
    return recentPosts;
  })();
  return job.catch(function () {
    if (!recentPosts.length) renderRecent(true);
    if (!recentComments.length) renderRecentComments(true);
    return recentPosts;
  });
}

/* v4.23: 게시판 댓글(board_comments: author·body) + 아이 댓글(dog_comments: author_name·content) 합쳐 최신순 3개 */
async function buildRecentComments(pool, cmts, dogCmts) {
  const postById = new Map();
  pool.forEach(function (p) { if (p && p.id) postById.set(String(p.id), p); });
  const bc = cmts
    .filter(function (c) { return c && c.body && String(c.body).trim(); })
    .slice(0, RECENT_N * 2)
    .map(function (c) {
      const pid = String(c.post_id || '');
      const post = postById.get(pid);
      return { kind: 'post', id: pid, author: String(c.author || '누군가'), text: String(c.body || '').trim(), title: post ? String(post.title || '') : '게시판 글', iso: c.created_at, ts: tsOf(c.created_at) };
    });
  /* 댓글이 달린 글이 최근 글 24개 밖이면 제목만 한 번 더 가볍게 받아 온다 */
  const missIds = [];
  bc.forEach(function (c) { if (c.id && !postById.has(c.id) && missIds.indexOf(c.id) < 0 && missIds.length < RECENT_N) missIds.push(c.id); });
  if (missIds.length) {
    try {
      const extra = await sbGet('board_posts?select=id,title&id=in.(' + missIds.map(encodeURIComponent).join(',') + ')&limit=' + missIds.length, { timeoutMs: 8000 });
      (Array.isArray(extra) ? extra : []).forEach(function (p) {
        if (!p || !p.id || !p.title) return;
        bc.forEach(function (c) { if (c.id === String(p.id)) c.title = String(p.title); });
      });
    } catch (e0) { /* 제목을 못 가져와도 '게시판 글' 로 보여 준다 */ }
  }
  /* 아이 이름은 이미 불러온 아이 명부(같은 요청 공유)에서 찾는다 — 없으면 그 댓글은 뺀다 */
  try { await store.loadDogsIndex().catch(function () {}); } catch (e1) { /* 무시 */ }
  const dc = dogCmts
    .filter(function (c) { return c && c.content && String(c.content).trim() && c.dog_id; })
    .map(function (c) {
      const did = String(c.dog_id || '');
      const lite = store.peekDogLite(did);
      const dn = lite && lite.name ? String(lite.name) : '';
      return { kind: 'dog', id: did, author: String(c.author_name || '누군가'), text: String(c.content || '').trim(), title: dn, iso: c.created_at, ts: tsOf(c.created_at) };
    })
    .filter(function (c) { return !!c.title; });
  recentComments = bc.concat(dc)
    .sort(function (a, b) { return (b.ts - a.ts) || (String(b.iso) > String(a.iso) ? 1 : -1); })
    .slice(0, RECENT_N);
}

function renderRecentComments(failed) {
  if (!el || !el.recentCmts) return;
  if (failed && !recentComments.length) {
    el.recentCmts.innerHTML = '<p class="v3-slim-empty">최근 댓글을 불러오지 못했어요.</p>';
    return;
  }
  if (!recentComments.length) {
    el.recentCmts.innerHTML = '<p class="v3-slim-empty">아직 새 댓글이 없어요.</p>';
    return;
  }
  el.recentCmts.innerHTML = recentComments.map(function (c) {
    const isDog = c.kind === 'dog';
    return '<button type="button" class="v3-recent-row v3-rc-row" data-rc-kind="' + esc(c.kind) + '" data-rc-id="' + esc(c.id) + '">' +
      '<span class="v3-rc-pill ' + (isDog ? 'is-dog' : 'is-post') + '">' + (isDog ? '아이' : '글') + '</span>' +
      '<span class="v3-recent-main">' +
        '<span class="v3-rc-preview"><b>' + esc(c.author) + '</b>' + esc(c.text) + '</span>' +
        '<span class="v3-recent-meta">' + esc(c.title) + ' · ' + esc(relTime(c.iso)) + '</span>' +
      '</span>' +
      '<span class="v3-recent-go" aria-hidden="true">›</span>' +
    '</button>';
  }).join('');
}

function onFeedEvent(e) {
  if (!el || !loadedOnce) return;
  const what = e && e.detail && e.detail.what;
  if (!what) return;
  if (what === 'all') { refreshCards(); return; }
  if (what === 'db-photos') {
    /* v4.16(56번): DB 최신 사진 캐시가 도착하면 정렬·커버 사진·장수를 다시 맞춘다(보던 만큼은 유지) */
    buildFeed(Math.max(HOME_FIRST, homeRendered));
    return;
  }
  if (what.indexOf('like:') === 0 || what.indexOf('comment:') === 0) {
    feedCard.refreshCard(el.feed, what.slice(what.indexOf(':') + 1));
    return;
  }
  if (what.indexOf('photo:') === 0 || what.indexOf('photo-del:') === 0) {
    /* 새 사진·사진 삭제 → 48시간 최신순으로 다시 줄 세운다(보던 만큼은 그대로 그린다) */
    buildFeed(homeRendered);
  }
}

/* ---------- 공지 바 ---------- */
function renderNotice() {
  if (!el) return;
  if (!notices.length) { el.notice.hidden = true; return; }
  el.notice.hidden = false;
  noticeIdx = noticeIdx % notices.length;
  showNotice(noticeIdx);
  if (!noticeTimer) {
    noticeTimer = setInterval(function () {
      if (!notices.length || document.hidden) return;
      noticeIdx = (noticeIdx + 1) % notices.length;
      showNotice(noticeIdx);
    }, 5000);
  }
}
function showNotice(i) {
  const n = notices[i];
  if (!n) return;
  el.notice.dataset.postId = n.id;
  el.noticeText.textContent = stripTitlePrefix(n.title);
}

/* ---------- 게시판 최근 글 3줄 ---------- */
function renderRecent(failed) {
  if (!el) return;
  if (failed && !recentPosts.length) {
    el.recent.innerHTML = '<p class="v3-slim-empty">게시판 최근 글을 불러오지 못했어요.</p>';
    return;
  }
  if (!recentPosts.length) {
    el.recent.innerHTML = '<p class="v3-slim-empty">아직 게시판에 글이 없어요.</p>';
    return;
  }
  el.recent.innerHTML = recentPosts.slice(0, RECENT_N).map(function (p) {
    const tag = String(p.tag || '소식');
    const tc = tagClass(tag);
    const when = p._eff || p.created_at;
    const newChip = p._newCmt ? '<em class="v3-recent-new">새 댓글</em>' : '';
    const cmtChip = p._cmtN > 0 ? '<span class="v3-recent-cmt">댓글 ' + p._cmtN + '</span>' : '';
    return '<button type="button" class="v3-recent-row" data-post-id="' + esc(p.id) + '">' +
      '<span class="v3-tagpill v3-tag-' + tc + '">' + esc(tagShort(tag)) + '</span>' +
      '<span class="v3-recent-main">' +
        '<span class="v3-recent-title">' + esc(p.title) + '</span>' +
        '<span class="v3-recent-meta">' + esc(p.author || '내사바') + ' · ' + esc(relTime(when)) + newChip + cmtChip + '</span>' +
      '</span>' +
      '<span class="v3-recent-go" aria-hidden="true">›</span>' +
    '</button>';
  }).join('');
}

/* ---------- 헤더 1줄 스탬프: 오늘 날짜 · 최근 활동 ---------- */
function renderStamp() {
  const ts = activityTs || store.getActivityTs();
  let right = '최근 활동 확인 중…';
  if (ts) right = '최근 활동 ' + fmtDateTime(ts).split(' ')[0] + ' ' + (fmtDateTime(ts).split(' ')[1] || '') + ' · ' + relTime(ts);
  link.setSubline({ left: todayLabel(), right: right });
}

function showToast(msg) {
  let t = document.getElementById('v4-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'v4-toast'; t.className = 'v4-toast'; t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
}

export function debug() {
  const recent = homeOrdered.filter(function (d) { return feed.recentActivityTs(d) > 0; }).map(function (d) { return d.id; });
  return {
    total: homeOrdered.length,
    rendered: homeRendered,
    ids: homeOrdered.slice(0, 12).map(function (d) { return d.id; }),
    recent: recent.slice(0, 20),
    cardIds: el ? Array.prototype.map.call(el.feed.querySelectorAll('[data-card-id]'), function (c) { return c.getAttribute('data-card-id'); }) : [],
    eagerFirst: el ? !!el.feed.querySelector('.v3-ig-card img[loading="eager"]') : false,
    lazyRest: el ? Array.prototype.filter.call(el.feed.querySelectorAll('.v3-ig-photo img'), function (i) { return i.getAttribute('loading') === 'lazy'; }).length : 0,
    recentList: recentInfo,
    recentComments: recentComments.map(function (c) { return { kind: c.kind, id: c.id, author: c.author, title: c.title, text: c.text }; }),
    feed: feed.debug(),
  };
}
