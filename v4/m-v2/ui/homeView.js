/* 내사바 v4 · m-v2 · 홈 탭 (기본 착지 화면)
   구성: 공지 티커 → 오늘의 아이들(가로 카드 6) → 내사바 3D 보호소 놀러가기 → 보호소 소식 피드(8개씩 더 보기) → 공식 입양·후원 안내
   - 여기서는 WebP 썸네일만 부른다. 게시글 목록 조회에 body·image_url 은 싣지 않는다(3.9MB 공지 원본은 상세에서만).
   - Three.js 는 마운트하지 않는다: 내사바 3D 보호소는 ../world3d-v3/ 새 창 링크만 둔다. */
import * as store from '../data/store.js';
import { sbGet } from '../api.js';
import { esc, relTime, todayLabel, fmtDateTime, kstDateKey, seededRandom, seededShuffle, hashStr, stripTitlePrefix } from '../data/format.js';
import { dogThumb, DOG_THUMBS } from '../data/thumbMap.js';
import { dogCardHtml, postCardHtml } from './cards.js';
import * as link from './link.js';

const PAGE = 8;
const FEED_BASE = 'board_posts?select=id,title,author,tag,created_at&order=created_at.desc,id.desc&limit=' + PAGE;

let root = null;
let el = null;
let feed = [];
let feedSeen = null;
let feedCursor = null;
let feedHasMore = true;
let feedLoading = false;
let feedLoaded = false;
let feedError = '';
let notices = [];
let tickerIdx = 0;
let tickerTimer = null;
let dogsRows = null;
let todayKey = '';
let refreshSeq = 0;

const HOME_HTML = [
  '<button type="button" class="v2-ticker" id="v2-ticker" hidden aria-label="보호소 공지 보기">',
  '  <span class="v2-ticker-badge">공지</span>',
  '  <span class="v2-ticker-text" id="v2-ticker-text"></span>',
  '  <span class="v2-ticker-go" aria-hidden="true">›</span>',
  '</button>',

  '<section class="v2-sec" aria-labelledby="v2-today-title">',
  '  <div class="v2-sec-head">',
  '    <h2 class="v2-sec-title" id="v2-today-title">오늘의 아이들</h2>',
  '    <button type="button" class="v2-more-link" id="v2-home-all-dogs">전체 164마리 보기 →</button>',
  '  </div>',
  '  <div class="v2-rail" id="v2-today-dogs" role="list" aria-live="polite"></div>',
  '</section>',

  '<a class="v2-yard-card" id="v2-yard-link" href="../world3d-v3/" target="_blank" rel="noopener noreferrer">',
  '  <span class="v2-yard-kicker">내사바 3D</span>',
  '  <span class="v2-yard-title">내사바 3D 보호소에 놀러가기</span>',
  '  <span class="v2-yard-desc">보호소를 3D로 산책하고 아이들을 만나 보세요. 새 창에서 열려요.</span>',
  '  <span class="v2-yard-cta">열기 →</span>',
  '</a>',

  '<section class="v2-sec" aria-labelledby="v2-feed-title">',
  '  <div class="v2-sec-head">',
  '    <h2 class="v2-sec-title" id="v2-feed-title">보호소 소식</h2>',
  '    <span class="v2-sec-sub" id="v2-feed-sub"></span>',
  '  </div>',
  '  <div class="v2-post-list" id="v2-feed"></div>',
  '  <p class="v2-error" id="v2-feed-error" hidden></p>',
  '  <button type="button" class="v2-more-btn" id="v2-feed-more" hidden>더 보기</button>',
  '</section>',

  '<section class="v2-official" id="v2-official" aria-labelledby="v2-official-title">',
  '  <h2 class="v2-official-title" id="v2-official-title">공식 보호소 안내 · 입양과 후원</h2>',
  '  <p class="v2-official-lead">실제 입양과 후원은 보호소 공식 창구로 안내해요. 앱 안의 가상 아이템(황금 동전 등)은 실제 후원·입양과 무관한 <strong>비금전·비환불</strong> 게임 요소입니다.</p>',
  '  <dl class="v2-official-list">',
  '    <div><dt>보호소</dt><dd>내사랑바둑이 1보호소 · 김포시 양촌읍 누산리 1068-9</dd></div>',
  '    <div><dt>전화</dt><dd><a href="tel:0226442545">02-2644-2545</a></dd></div>',
  '    <div><dt>공식 카페</dt><dd><a href="https://cafe.naver.com/ilovedogbob" target="_blank" rel="noopener noreferrer">cafe.naver.com/ilovedogbob</a></dd></div>',
  '    <div><dt>후원 계좌</dt><dd>신한 140-013-176391 (예금주 내사랑바둑이)</dd></div>',
  '    <div><dt>단체</dt><dd>사업자번호 844-80-00834 · 서울시 비영리민간단체 등록 제2161호</dd></div>',
  '  </dl>',
  '  <div class="v2-official-actions">',
  '    <a class="v4-btn v4-btn-primary" href="tel:0226442545">전화로 입양 문의</a>',
  '    <a class="v4-btn" href="https://cafe.naver.com/ilovedogbob" target="_blank" rel="noopener noreferrer">공식 카페 열기</a>',
  '  </div>',
  '</section>',
].join('\n');

export function init(panelEl) {
  root = panelEl;
  root.innerHTML = HOME_HTML;
  el = {
    ticker: root.querySelector('#v2-ticker'),
    tickerText: root.querySelector('#v2-ticker-text'),
    allDogs: root.querySelector('#v2-home-all-dogs'),
    todayDogs: root.querySelector('#v2-today-dogs'),
    feed: root.querySelector('#v2-feed'),
    feedSub: root.querySelector('#v2-feed-sub'),
    feedMore: root.querySelector('#v2-feed-more'),
    feedError: root.querySelector('#v2-feed-error'),
  };

  el.ticker.addEventListener('click', function () {
    const id = el.ticker.dataset.postId;
    if (id) link.openPost(id);
  });
  el.allDogs.addEventListener('click', function () { link.setTab('dogs'); });
  el.feed.addEventListener('click', function (e) {
    const card = e.target.closest('[data-post-id]');
    if (card) link.openPost(card.dataset.postId);
  });
  el.feedMore.addEventListener('click', function () { loadFeedMore(); });
  el.todayDogs.addEventListener('click', function (e) {
    const card = e.target.closest('[data-dog-id]');
    if (card) link.openDog(card.dataset.dogId);
  });
  window.addEventListener('v4:data', function (e) {
    const what = e && e.detail && e.detail.what;
    if (what === 'dogs') { renderDogs(store.peekDogsIndex()); renderSubline(); }
    if (what === 'mydog') { /* 홈은 변하지 않음 */ }
  });
  renderSubline();
  renderFeed();
}

let activatedOnce = false;
export function activate() {
  if (!activatedOnce) { activatedOnce = true; loadAll(false); return; }
  renderSubline();
}

export function refresh() { return loadAll(true); }

async function loadAll(force) {
  const seq = ++refreshSeq;
  const jobs = [
    store.loadDogsIndex({ force: !!force }).then(function (r) { if (seq === refreshSeq) { dogsRows = r.rows; renderDogs(r.rows); } }).catch(function () { if (seq === refreshSeq && !dogsRows) renderDogsError(); }),
    store.loadNotices({ force: !!force }).then(function (arr) { if (seq === refreshSeq) { notices = arr || []; renderTicker(); } }),
    loadFeed(true).then(function () { if (seq === refreshSeq) renderSubline(); }),
  ];
  await Promise.allSettled(jobs);
  if (seq === refreshSeq) renderSubline();
}

/* ---------- 공지 티커 ---------- */
function renderTicker() {
  if (!el) return;
  if (!notices.length) { el.ticker.hidden = true; return; }
  el.ticker.hidden = false;
  tickerIdx = tickerIdx % notices.length;
  showTicker(tickerIdx);
  if (!tickerTimer) {
    tickerTimer = setInterval(function () {
      if (!notices.length) return;
      tickerIdx = (tickerIdx + 1) % notices.length;
      showTicker(tickerIdx);
    }, 5000);
  }
}

function showTicker(i) {
  const n = notices[i];
  if (!n) return;
  el.ticker.dataset.postId = n.id;
  el.tickerText.textContent = stripTitlePrefix(n.title);
}

/* ---------- 오늘의 아이들 (날짜 씨앗으로 결정적 선택) ---------- */
export function pickTodayDogs(rows, dateKey, n) {
  const want = n || 6;
  if (!Array.isArray(rows) || !rows.length) return [];
  const withThumb = rows.filter(function (d) { return !!dogThumb(d.id); });
  const rest = rows.filter(function (d) { return !dogThumb(d.id); });
  const rnd = seededRandom(hashStr('today:' + dateKey));
  const a = seededShuffle(withThumb, rnd).slice(0, Math.min(3, withThumb.length));
  const b = seededShuffle(rest, rnd).slice(0, Math.max(0, want - a.length));
  /* 사진이 있는 아이를 앞에, 나머지를 뒤에 (가로 레일 첫 화면에 실제 사진이 먼저 보이게) */
  return seededShuffle(a, rnd).concat(seededShuffle(b, rnd)).slice(0, want);
}

function renderDogs(rows) {
  if (!el) return;
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) { el.todayDogs.innerHTML = '<p class="v2-empty-slim">아이들을 불러오는 중…</p>'; return; }
  const key = kstDateKey();
  todayKey = key;
  const picks = pickTodayDogs(list, key, 6);
  el.todayDogs.innerHTML = picks.map(function (d) { return dogCardHtml(d, { rail: true }); }).join('');
  el.allDogs.textContent = '전체 ' + list.length + '마리 보기 →';
}

function renderDogsError() {
  if (!el) return;
  el.todayDogs.innerHTML = '<p class="v2-empty-slim">아이들 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>';
}

/* ---------- 보호소 소식 피드 ---------- */
function feedUrl(cursor) {
  let url = FEED_BASE;
  if (cursor && cursor.created_at && cursor.id) {
    url += '&or=(' + 'created_at.lt.' + encodeURIComponent(cursor.created_at) +
      ',and(created_at.eq.' + encodeURIComponent(cursor.created_at) + ',id.lt.' + encodeURIComponent(cursor.id) + '))';
  }
  return url;
}

async function loadFeed(reset) {
  if (!reset && (feedLoading || !feedHasMore)) return;
  feedLoading = true;
  if (reset) { feed = []; feedSeen = new Set(); feedCursor = null; feedHasMore = true; feedError = ''; feedLoaded = false; }
  renderFeed();
  try {
    const rows = await sbGet(feedUrl(reset ? null : feedCursor), { timeoutMs: 12000 });
    const arr = Array.isArray(rows) ? rows : [];
    arr.forEach(function (p) {
      if (p && p.id && !feedSeen.has(p.id)) { feedSeen.add(p.id); feed.push(p); }
    });
    feedHasMore = arr.length === PAGE;
    feedCursor = arr.length ? { created_at: arr[arr.length - 1].created_at, id: arr[arr.length - 1].id } : feedCursor;
    feedLoaded = true;
    if (reset && feed.length) store.noteLatestPost(feed[0].created_at);
  } catch (e) {
    if (!feed.length) feedError = '소식을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
  } finally {
    feedLoading = false;
    renderFeed();
    renderSubline();
  }
}

function loadFeedMore() {
  if (feedLoading || !feedHasMore) return;
  loadFeed(false);
}

function renderFeed() {
  if (!el) return;
  if (!feed.length) {
    el.feed.innerHTML = feedLoaded ? '<p class="v2-empty-slim">아직 올라온 소식이 없어요.</p>' : '<p class="v2-empty-slim">소식을 불러오는 중…</p>';
  } else {
    el.feed.innerHTML = feed.map(postCardHtml).join('');
  }
  el.feedError.hidden = !feedError;
  if (feedError) el.feedError.textContent = feedError;
  el.feedMore.hidden = !(feed.length && feedHasMore);
  el.feedMore.disabled = feedLoading;
  el.feedMore.textContent = feedLoading ? '불러오는 중…' : '더 보기';
  if (el.feedSub) el.feedSub.textContent = feed.length ? ('최신 ' + feed.length + '개') : '';
}

/* ---------- 헤더 아랫줄: 오늘 날짜 + 최근 활동 시각 ---------- */
function renderSubline() {
  const left = todayLabel();
  const ts = store.getActivityTs();
  let right = '최근 활동 확인 중…';
  if (ts) right = '최근 활동 ' + fmtDateTime(ts) + ' · ' + relTime(ts);
  else if (feedLoaded) right = '최근 활동 정보 없음';
  link.setSubline({ left: left, right: right });
}

export function debug() {
  return { feedCount: feed.length, feedHasMore: feedHasMore, feedLoaded: feedLoaded, notices: notices.length, todayDogs: dogsRows ? pickTodayDogs(dogsRows, kstDateKey(), 6).map(function (d) { return d.id; }) : [] };
}
