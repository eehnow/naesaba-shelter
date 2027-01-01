/* 내사바 v4 · m-v3 · 홈 탭 (승인 시안 v3 스타일)
   구성: 공지 바 → 내사바 3D 보호소 미리보기 카드(가벼운 WebP 루프, Three.js 없음) → 최근 소식 4줄(같은 태그 1개씩 · 카드마다 최신 댓글 1줄)
         → 공식 보호소 안내 슬림 링크(보호소 안내 시트) → 내사바 친구들 세로 인스타 무한 스크롤 피드
   - v4.23d: '게시판 최근 글' → '최근 소식' 4개 · 같은 게시판(태그) 최대 1개 · 별도 '최근 댓글' 섹션 삭제 · 카드 안에 최신 댓글 1줄
   - v4.23f: 사진 소식은 게시글이 아니라 아이 피드로 직행 — 옛 자동 사진 글(body === '아이 피드에 새 사진이 올라왔어요!')과
              dog_photos(dogs.updated_at) 기반 새 사진을 '사진' 배지 · '사진 · OO 새 사진이 올라왔어요' 로 보여 주고
              누르면 openDog(dogId) 로 그 아이 자세히를 연다(dogId 를 못 찾은 예외 글만 게시글 상세로 폴백).
   - v4.15(31번): '내사바 친구들' = 세로 인스타 무한 스크롤 피드
       · 정렬: 최근 48시간 새 사진 · 새 댓글 · 좋아요가 있는 아이를 맨 위 최신순 → 나머지(사진 없는 아이 포함)는 오늘 날짜 시드 랜덤 셔플
       · Egress 보호: 첫 화면엔 2장만 → IntersectionObserver + loading="lazy" 로 3장씩 추가 렌더링 (추가 DB 조회 0회!)
       · 이미 메모리에 있는 아이 명부(18KB) · 좋아요·댓글(6KB) · 최근 48시간 좋아요(수 KB 이하) 만 쓴다. */
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import * as autoPhoto from '../data/autoPhoto.js';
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
  '    <h2 class="v3-sec-title"><button type="button" class="v3-sec-title-btn" id="v3-recent-title">최근 소식</button></h2>',
  '    <button type="button" class="v3-btn v3-tone-teal v3-btn-sm" id="v3-home-board-all">전체 보기 →</button>',
  '  </div>',
  '  <div class="v3-recent-list" id="v3-recent-list">',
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
  /* v4.23d: '최근 소식' 제목을 눌러도 '전체 보기 →' 와 같이 게시판 탭으로 이동 */
  if (el.recentTitle) el.recentTitle.addEventListener('click', function () { link.setTab('board'); });
  /* v4 수정: '내사바 친구들' 제목을 눌러도 아이들 탭으로 이동 */
  if (el.friendsTitle) el.friendsTitle.addEventListener('click', function () { link.setTab('dogs'); });
  el.dogsAll.addEventListener('click', function () { link.setTab('dogs'); });
  if (el.officialLink) el.officialLink.addEventListener('click', function () { shelterInfo.open(); });
  el.recent.addEventListener('click', function (e) {
    const row = e.target.closest('[data-post-id]');
    if (!row) return;
    /* v4.23f: 사진 소식(옛 자동 사진 글 · dog_photos 기반)은 게시글 상세가 아니라 그 아이 피드로 직행 */
    const dogId = row.getAttribute('data-dog-id') || '';
    if (dogId) link.openDog(dogId); else link.openPost(row.dataset.postId);
  });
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
  /* v4.12: 상세에서 게시글을 지우면 홈 '최근 소식'과 공지 바를 바로 다시 받는다
     v4.23g: 상세에서 게시글을 고쳐도 홈 '최근 소식'과 공지 바를 바로 다시 받는다 */
  const refreshAfterPostChange = function () {
    if (!el) return;
    loadRecent();
    store.loadNotices({ force: true }).then(function (arr) { notices = arr || []; renderNotice(); }).catch(function () {});
  };
  window.addEventListener('v4:post-deleted', refreshAfterPostChange);
  window.addEventListener('v4:post-edited', refreshAfterPostChange);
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

/* v4.23d: 최근 소식 4줄 — 홈 첫 로딩·재탭·게시글 삭제 뒤 가볍게 다시 부른다.
   - 'max(작성 시각, 새 댓글 시각)' 기준 최신순.
   - ① 같은 게시판(태그)에서는 최대 1개씩만 뽑아 최신순으로 4개를 채운다(태그 중복 0).
     ② 전체 태그 종류가 4개 미만이면 남은 자리만 최신 글로 채운다.
   - 카드 안에는 그 글의 가장 최근 댓글 1개만 1줄로 붙인다(댓글 없는 글은 줄 자체가 없다 — 빈 여백 0).
   - 댓글 수·최신 댓글은 뽑힌 4건만 작게 한 번 더 조회한다(폴링 0회).
   - v4.23: 별도 '최근 댓글' 섹션은 v4.23d 에서 삭제(카드 안 1줄로 흡수). */
const RECENT_N = 4;
const RECENT_POST_POOL = 24;
const RECENT_CMT_POOL = 80;
const PHOTO_NEWS_TAG = autoPhoto.AUTO_PHOTO_TAG;        /* v4.23f: 사진 소식 전용 배지 */
const PHOTO_NEWS_WINDOW = 15 * 60 * 1000;               /* 자동 사진 글과 dogs.updated_at 이 같은 사진인지 보는 간격 */

function tsOf(iso) { const t = Date.parse(String(iso || '')); return isNaN(t) ? 0 : t; }
function oneLine(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }

function loadRecent() {
  const job = (async function () {
    const res = await Promise.all([
      sbGet('board_posts?select=id,title,author,tag,created_at&order=created_at.desc,id.desc&limit=' + RECENT_POST_POOL, { timeoutMs: 12000 }),
      sbGet('board_comments?select=id,post_id,author,body,created_at&order=created_at.desc&limit=' + RECENT_CMT_POOL, { timeoutMs: 12000 }).catch(function () { return []; }),
      /* v4.23f: 사진 소식(아이 이름 해석 · dog_photos 최신 사진)에 필요 — 이미 부른 적 있으면 그 약속을 그대로 쓴다 */
      store.loadDogsIndex().catch(function () { return null; }),
      feed.loadDbPhotos().catch(function () {}),
    ]);
    const pool = Array.isArray(res[0]) ? res[0].slice() : [];
    const cmts = Array.isArray(res[1]) ? res[1] : [];
    const dogs = store.peekDogsIndex() || [];
    const latest = new Map();   /* post_id → { ts, author, body, iso } 가장 최근 댓글 */
    cmts.forEach(function (c) {
      const pid = String((c && c.post_id) || '');
      const t = tsOf(c && c.created_at);
      const txt = oneLine(c && c.body);
      if (!pid || !t || !txt) return;
      const prev = latest.get(pid);
      if (!prev || t > prev.ts) latest.set(pid, { ts: t, author: oneLine(c.author) || '누군가', body: txt, iso: c.created_at });
    });
    const have = new Set(pool.map(function (p) { return String(p.id); }));
    const missing = [];
    latest.forEach(function (lc, pid) { if (lc.ts > 0 && !have.has(pid) && missing.length < 12) missing.push(pid); });
    if (missing.length) {
      try {
        const extra = await sbGet('board_posts?select=id,title,author,tag,created_at&id=in.(' + missing.map(encodeURIComponent).join(',') + ')&limit=' + missing.length, { timeoutMs: 12000 });
        (Array.isArray(extra) ? extra : []).forEach(function (p) { if (p && p.id && !have.has(String(p.id))) { pool.push(p); have.add(String(p.id)); } });
      } catch (e0) { /* 댓글 달린 옛 글을 못 가져와도 최근 글만으로 고른다 */ }
    }
    /* v4.23f: 옛 자동 사진 글 판별 — body 는 무거워서 select 하지 않고, 제목 패턴이 맞는 후보만 id·body 로 소량 확인한다 */
    const titleCands = pool.filter(function (p) { return p && p.id && autoPhoto.isAutoPhotoTitle(p.title); });
    let autoIds = null;
    if (titleCands.length) {
      try {
        const arows = await sbGet('board_posts?select=id&id=in.(' + titleCands.map(function (p) { return encodeURIComponent(String(p.id)); }).join(',') + ')&body=eq.' + encodeURIComponent(autoPhoto.AUTO_PHOTO_BODY) + '&limit=' + titleCands.length, { timeoutMs: 10000 });
        autoIds = new Set((Array.isArray(arows) ? arows : []).map(function (r) { return String(r && r.id); }));
      } catch (eA) { autoIds = null; }
    }
    const lookupDog = autoPhoto.makeDogNameIndex(dogs);
    const dogNameById = new Map();
    dogs.forEach(function (d) { if (d && d.id) dogNameById.set(String(d.id), String(d.name || '')); });
    const isPoolAuto = function (p) {
      if (!p) return false;
      if (autoIds) return autoIds.has(String(p.id));
      return autoPhoto.isAutoPhotoTitle(p.title);
    };
    const rows = pool.map(function (p) {
      const ct = tsOf(p.created_at);
      const lc = latest.get(String(p.id)) || null;
      const lt = lc ? lc.ts : 0;
      const base = { post: p, createdTs: ct, latestCmtTs: lt, effTs: Math.max(ct, lt), photoNews: false, dogId: '' };
      if (isPoolAuto(p)) {
        const r = autoPhoto.resolveAutoPhotoDog(p, lookupDog);
        const nm = (r.dogId && dogNameById.get(String(r.dogId))) || r.name || '아이';
        base.post = Object.assign({}, p, { _photoNews: true, _dogId: r.dogId, _title: autoPhoto.autoPhotoTitle(nm), _tag: PHOTO_NEWS_TAG });
        base.photoNews = true;
        base.dogId = r.dogId;
      }
      return base;
    });
    /* v4.23f: 새 사진은 이제 게시판 자동 글이 없으므로 dogs(dog_photos · updated_at) 에서 직접 사진 소식을 만든다.
       같은 아이의 같은 사진을 자동 사진 글이 이미 덮고 있으면(±15분) 그 글만 쓴다. */
    const dbLoaded = !!(feed.dbPhotosDebug && feed.dbPhotosDebug().loaded);
    const since = Date.parse(feed.DB_PHOTO_SINCE) || 0;
    dogs.forEach(function (d) {
      if (!d || !d.id) return;
      const did = String(d.id);
      const ts = Math.max(tsOf(d.updated_at), feed.uploadTsOf(did) || 0);
      if (!ts || (since && ts < since)) return;
      const hasPhoto = feed.dbPhotosOf(did).length > 0 || feed.uploadsOf(did).length > 0 || (!dbLoaded && feed.hasPhoto(did));
      if (!hasPhoto) return;
      const covered = rows.some(function (r) { return r.photoNews && r.dogId === did && Math.abs(r.createdTs - ts) <= PHOTO_NEWS_WINDOW; });
      if (covered) return;
      const title = autoPhoto.autoPhotoTitle(d.name || '아이');
      const pseudo = { id: 'photo:' + did, title: title, author: '내사바', tag: PHOTO_NEWS_TAG, created_at: d.updated_at || new Date(ts).toISOString(), _photoNews: true, _dogId: did, _title: title, _tag: PHOTO_NEWS_TAG };
      rows.push({ post: pseudo, createdTs: ts, latestCmtTs: 0, effTs: ts, photoNews: true, dogId: did });
    });
    rows.sort(function (a, b) {
      if (b.effTs !== a.effTs) return b.effTs - a.effTs;
      if (a.createdTs !== b.createdTs) return b.createdTs - a.createdTs;
      return String(a.post.id) < String(b.post.id) ? -1 : (String(a.post.id) > String(b.post.id) ? 1 : 0);
    });
    const picked = [];
    const usedTags = new Set();
    const usedIds = new Set();
    /* 1) 같은 게시판(태그) 최대 1개씩 — 서로 다른 태그로 최대 4개 (사진 소식은 '사진' 태그로 따로 센다) */
    rows.forEach(function (r) {
      if (picked.length >= RECENT_N) return;
      const tag = r.photoNews ? PHOTO_NEWS_TAG : String(r.post.tag || '소식');
      if (usedTags.has(tag)) return;
      usedTags.add(tag); usedIds.add(String(r.post.id)); picked.push(r);
    });
    /* 2) 서로 다른 태그가 4개가 안 될 때만 남은 자리를 최신 글로 */
    if (picked.length < RECENT_N) {
      rows.forEach(function (r) {
        if (picked.length >= RECENT_N) return;
        const id = String(r.post.id);
        if (usedIds.has(id)) return;
        usedIds.add(id); picked.push(r);
      });
    }
    picked.sort(function (a, b) { return (b.effTs - a.effTs) || (b.createdTs - a.createdTs); });
    /* 댓글 수 + 그 글의 가장 최근 댓글 1개 — 뽑힌 4건만 (표시용 · 한 번) */
    const counts = new Map();
    const latestOf = new Map();
    const ids = picked.map(function (r) { return String(r.post.id); });
    if (ids.length && picked.some(function (r) { return r.latestCmtTs > 0; })) {
      try {
        const crows = await sbGet('board_comments?select=post_id,author,body,created_at&post_id=in.(' + ids.map(encodeURIComponent).join(',') + ')&order=created_at.desc&limit=1000', { timeoutMs: 8000 });
        (Array.isArray(crows) ? crows : []).forEach(function (c) {
          const k = String((c && c.post_id) || '');
          if (!k) return;
          counts.set(k, (counts.get(k) || 0) + 1);
          const txt = oneLine(c.body);
          const t = tsOf(c.created_at);
          if (!txt || !t) return;
          const prev = latestOf.get(k);
          if (!prev || t > prev.ts) latestOf.set(k, { ts: t, author: oneLine(c.author) || '누군가', body: txt, iso: c.created_at });
        });
      } catch (e1) { /* 댓글 수·최신 댓글은 없어도 고른 목록은 보여 준다 */ }
    }
    recentPosts = picked.map(function (r) {
      const id = String(r.post.id);
      const lc = latestOf.get(id) || latest.get(id) || null;
      const tag = r.photoNews ? PHOTO_NEWS_TAG : String(r.post.tag || '소식');
      return Object.assign({}, r.post, {
        _eff: r.effTs, _cmtAt: lc ? lc.ts : r.latestCmtTs, _cmtN: counts.get(id) || 0,
        _newCmt: r.latestCmtTs > r.createdTs,
        _cmtAuthor: lc ? lc.author : '', _cmtBody: lc ? lc.body : '', _cmtIso: lc ? lc.iso : '',
        _photoNews: !!r.photoNews, _dogId: r.dogId || r.post._dogId || '',
        _title: r.post._title || r.post.title, _tag: tag,
      });
    });
    recentInfo = {
      pool: rows.length,
      picked: recentPosts.map(function (p) { return { id: String(p.id), tag: String(p._tag || ''), dogId: p._dogId || '', photoNews: !!p._photoNews, eff: p._eff, created: tsOf(p.created_at), cmtAt: p._cmtAt, cmtN: p._cmtN, newCmt: p._newCmt, cmtAuthor: p._cmtAuthor, cmtBody: p._cmtBody }; }),
    };
    if (pool[0]) { store.noteLatestPost(pool[0].created_at); activityTs = pool[0].created_at; }
    renderRecent();
    renderStamp();
    return recentPosts;
  })();
  return job.catch(function () {
    if (!recentPosts.length) renderRecent(true);
    return recentPosts;
  });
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
    /* 홈을 보는 중에는 줄을 바꾸지 않고 그 카드만 다시 그린다(보던 아이가 갑자기 위로 올라가지 않게).
       다른 탭에 있을 때만 48시간 최신순으로 다시 줄 세운다. */
    const box = el.feed && el.feed.parentElement;
    const showing = !!box && !(box.closest && box.closest('[hidden]'));
    if (showing) feedCard.refreshCard(el.feed, what.slice(what.indexOf(':') + 1));
    else buildFeed(homeRendered);
    loadRecent();   /* v4.23f: 새 사진 소식이 홈 '최근 소식' 에도 바로 반영 */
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

/* ---------- 최근 소식 4줄 (같은 태그 1개씩 · 카드 안 최신 댓글 1줄) ---------- */
function renderRecent(failed) {
  if (!el) return;
  if (failed && !recentPosts.length) {
    el.recent.innerHTML = '<p class="v3-slim-empty">최근 소식을 불러오지 못했어요.</p>';
    return;
  }
  if (!recentPosts.length) {
    el.recent.innerHTML = '<p class="v3-slim-empty">아직 게시판에 글이 없어요.</p>';
    return;
  }
  el.recent.innerHTML = recentPosts.slice(0, RECENT_N).map(function (p) {
    const tag = String(p._tag || p.tag || '소식');
    const tc = tagClass(tag);
    const when = p._eff || p.created_at;
    const title = String(p._title || p.title || '');
    const newChip = p._newCmt ? '<em class="v3-recent-new">새 댓글</em>' : '';
    const cmtChip = p._cmtN > 0 ? '<span class="v3-recent-cmt">댓글 ' + p._cmtN + '</span>' : '';
    /* v4.23d: 그 글의 가장 최근 댓글 1개만 한 줄로 — 댓글이 없는 글은 이 줄을 아예 그리지 않는다(빈 여백 0) */
    const cmtLine = p._cmtBody
      ? '<span class="v3-recent-cmtline" data-recent-cmtline><b>' + esc(p._cmtAuthor || '누군가') + '</b> · ' + esc(p._cmtBody) + '</span>'
      : '';
    const dogAttr = p._dogId ? ' data-dog-id="' + esc(p._dogId) + '"' : '';
    return '<button type="button" class="v3-recent-row' + (p._photoNews ? ' is-photo-news' : '') + '" data-post-id="' + esc(p.id) + '" data-post-tag="' + esc(tag) + '"' + dogAttr + '>' +
      '<span class="v3-tagpill v3-tag-' + tc + '">' + esc(tagShort(tag)) + '</span>' +
      '<span class="v3-recent-main">' +
        '<span class="v3-recent-title">' + esc(title) + '</span>' +
        '<span class="v3-recent-meta">' + esc(p.author || '내사바') + ' · ' + esc(relTime(when)) + newChip + cmtChip + '</span>' +
        cmtLine +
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
    recentPosts: recentPosts.map(function (p) { return { id: String(p.id), tag: String(p._tag || p.tag || ''), title: String(p._title || p.title || ''), dogId: p._dogId || '', photoNews: !!p._photoNews, cmtAuthor: p._cmtAuthor || '', cmtBody: p._cmtBody || '', cmtN: p._cmtN || 0 }; }),
    feed: feed.debug(),
  };
}
