/* 내사바 v4 · m-v3 · 홈 탭 (승인 시안 v3 스타일)
   구성: 공지 바 → 3D 마당 미리보기 카드(가벼운 WebP 루프, Three.js 없음) → 게시판 최근 글 3줄
         → 내사바 친구들 큰 인스타 피드 1장(좋아요·댓글·사진 올리기) → 공식 보호소 안내
   - 가벼운 조회만: dogs 좁은 인덱스(18KB) · board_posts 제목만 3줄(0.9KB) · 공지 3줄(0.6KB)
     · dog_likes(0.1KB) · dog_comments(6KB) · 첫 사진 WebP 1장. body·image_url 은 절대 여기서 부르지 않는다. */
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import { sbGet } from '../api.js';
import { esc, relTime, todayLabel, fmtDateTime, stripTitlePrefix, tagClass, tagShort } from '../data/format.js';
import * as link from './link.js';
import * as feedCard from './feedCard.js';

let root = null;
let el = null;
let notices = [];
let noticeIdx = 0;
let noticeTimer = null;
let recentPosts = [];
let activityTs = '';
let heroDog = null;
let loadedOnce = false;
let loading = false;

const HOME_HTML = [
  '<button type="button" class="v3-notice" id="v3-notice" hidden aria-label="보호소 공지 보기">',
  '  <span class="v3-notice-badge">공지</span>',
  '  <span class="v3-notice-text" id="v3-notice-text"></span>',
  '  <span class="v3-notice-go" aria-hidden="true">›</span>',
  '</button>',

  '<a class="v3-yard" id="v3-yard" href="../world3d-v4/" aria-label="실제 보호소 아이들과 산책을 해 보세요 — 3D 마당 들어가기">',
  '  <img class="v3-yard-img a" src="./assets/yard-preview-a.webp" alt="내사바 3D 마당 미리보기" width="720" height="480" decoding="async">',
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

  '<section class="v3-sec" aria-labelledby="v3-friends-title">',
  '  <div class="v3-sec-head">',
  '    <h2 class="v3-sec-title"><button type="button" class="v3-sec-title-btn" id="v3-friends-title" aria-label="내사바 친구들 · 아이들 탭으로 이동">내사바 친구들</button></h2>',
  '    <button type="button" class="v3-btn v3-tone-teal v3-btn-sm" id="v3-home-dogs-all">전체 피드 보기 →</button>',
  '  </div>',
  '  <div class="v3-home-feed" id="v3-home-feed"><p class="v3-slim-empty">아이 소식을 불러오는 중…</p></div>',
  '</section>',

  '<section class="v3-official" id="v3-official" aria-labelledby="v3-official-title">',
  '  <h2 class="v3-official-title" id="v3-official-title">공식 보호소 안내 · 입양과 후원</h2>',
  '  <p class="v3-official-lead">실제 입양과 후원은 보호소 공식 창구로 안내해요. 앱 안의 가상 아이템(황금 동전 등)은 실제 후원·입양과 무관한 <strong>비금전·비환불</strong> 게임 요소입니다.</p>',
  '  <dl class="v3-official-list">',
  '    <div><dt>보호소</dt><dd>내사랑바둑이 1보호소 · 경기도 김포시 양촌읍</dd></div>',
  '    <div><dt>전화</dt><dd><span class="v4-plain-url">02-2644-2545</span></dd></div>',
  '    <div><dt>공식 카페</dt><dd><span class="v4-plain-url">cafe.naver.com/ilovedogbob</span></dd></div>',
  '    <div><dt>후원 계좌</dt><dd><span class="v4-plain-url">신한은행 100-025-864908 내사랑바둑이(정경순)</span></dd></div>',
  '  </dl>',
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
    boardAll: root.querySelector('#v3-home-board-all'),
    dogsAll: root.querySelector('#v3-home-dogs-all'),
  };
  el.notice.addEventListener('click', function () {
    const id = el.notice.dataset.postId;
    if (id) link.openPost(id);
  });
  el.boardAll.addEventListener('click', function () { link.setTab('board'); });
  /* v4 수정: '게시판 최근 글' 제목을 눌러도 '전체 보기 →' 와 같이 게시판 탭으로 이동 */
  if (el.recentTitle) el.recentTitle.addEventListener('click', function () { link.setTab('board'); });
  /* v4 수정: '내사바 친구들' 제목을 눌러도 '전체 피드 보기 →' 와 같이 아이들 탭으로 이동 */
  if (el.friendsTitle) el.friendsTitle.addEventListener('click', function () { link.setTab('dogs'); });
  el.dogsAll.addEventListener('click', function () { link.setTab('dogs'); });
  el.recent.addEventListener('click', function (e) {
    const row = e.target.closest('[data-post-id]');
    if (row) link.openPost(row.dataset.postId);
  });
  feedCard.bindFeed(el.feed, {
    openDog: link.openDog,
    requestLogin: link.requestLogin,
    toast: showToast,
  });
  window.addEventListener('v4:feed', onFeedEvent);
  window.addEventListener('v4:data', function (e) {
    if (e && e.detail && e.detail.what === 'dogs') renderHero();
  });
  /* v4.12: 상세에서 게시글을 지우면 홈 '게시판 최근 글'과 공지 바를 바로 다시 받는다 */
  window.addEventListener('v4:post-deleted', function () {
    if (!el) return;
    loadRecent();
    store.loadNotices({ force: true }).then(function (arr) { notices = arr || []; renderNotice(); }).catch(function () {});
  });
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
    store.loadDogsIndex().then(function (r) { heroDog = pickHero(r.rows); renderHero(); }).catch(function () {}),
    store.loadNotices().then(function (arr) { notices = arr || []; renderNotice(); }).catch(function () {}),
    loadRecent(),
    feed.load().then(function () { loadedOnce = true; renderHero(); }).catch(function () {}),
  ];
  await Promise.allSettled(jobs);
  loading = false;
  renderStamp();
  if (recentPosts[0]) activityTs = recentPosts[0].created_at;
}

function pickHero(rows) {
  const ordered = feed.orderPhotoFirst(rows || []);
  return ordered.length ? ordered[0] : null;
}

/* v4.12: 게시판 최근 글 3줄 — 홈 첫 로딩·재탭·게시글 삭제 뒤 가볍게 다시 부른다(약 0.9KB) */
function loadRecent() {
  return sbGet('board_posts?select=id,title,author,tag,created_at&order=created_at.desc,id.desc&limit=3', { timeoutMs: 12000 })
    .then(function (rows) {
      recentPosts = Array.isArray(rows) ? rows : [];
      if (recentPosts[0]) { store.noteLatestPost(recentPosts[0].created_at); activityTs = recentPosts[0].created_at; }
      renderRecent();
      renderStamp();
      return recentPosts;
    })
    .catch(function () {
      if (!recentPosts.length) renderRecent(true);
      return recentPosts;
    });
}

function renderHero() {
  if (!el) return;
  if (!heroDog) { el.feed.innerHTML = '<p class="v3-slim-empty">아이 소식을 불러오는 중…</p>'; return; }
  el.feed.innerHTML = feedCard.feedCardHtml(heroDog, { eager: true });
  feedCard.setCardDog(el.feed, heroDog.id, heroDog);
}

function onFeedEvent(e) {
  if (!el) return;
  const what = e && e.detail && e.detail.what;
  if (!heroDog || !loadedOnce) return;
  if (what === 'all') {
    feedCard.refreshCard(el.feed, heroDog.id);
    renderHero();   /* 사진·문구 최신 반영 */
  } else if (what && what.indexOf('photo:') === 0) {
    /* v4.10: 사진을 올린 아이가 맨 위로 — 홈 '내사바 친구들' 카드도 최신 사진 아이로 바꾼다 */
    const rows = store.peekDogsIndex();
    const next = (rows && rows.length) ? pickHero(rows) : null;
    if (next && String(next.id) !== String(heroDog.id)) { heroDog = next; renderHero(); }
    else feedCard.refreshCard(el.feed, heroDog.id);
  } else if (what === 'like:' + heroDog.id || what === 'comment:' + heroDog.id) {
    feedCard.refreshCard(el.feed, heroDog.id);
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
  el.recent.innerHTML = recentPosts.slice(0, 3).map(function (p) {
    const tag = String(p.tag || '소식');
    const tc = tagClass(tag);
    return '<button type="button" class="v3-recent-row" data-post-id="' + esc(p.id) + '">' +
      '<span class="v3-tagpill v3-tag-' + tc + '">' + esc(tagShort(tag)) + '</span>' +
      '<span class="v3-recent-main">' +
        '<span class="v3-recent-title">' + esc(p.title) + '</span>' +
        '<span class="v3-recent-meta">' + esc(p.author || '내사바') + ' · ' + esc(relTime(p.created_at)) + '</span>' +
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
  return { notices: notices.length, recent: recentPosts.length, hero: heroDog ? heroDog.id : null, favorite: feed.likeOf(heroDog ? heroDog.id : ''), feed: feed.debug() };
}
