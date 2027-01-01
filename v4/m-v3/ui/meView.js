/* 내사바 v4 · m-v3 · 내 정보 탭 — 2D 미니룸 총괄 허브 (v4.18 · 81번)
   위→아래: ① 직사각형 2D 미니룸 자랑 액자(내 2D 아바타 + 내 강아지 · 닉네임 · Lv · 칭호 · 강아지 이름)
            ② 가벼운 내 활동 요약 4칸(작성 글 · 댓글 · 받은 하트 · 산책·희귀) — 한 번만 조회, 폴링 0회
            ③ 2×3 원본 v3.css 버튼 바로가기(산책시키기 · 상점 · 옷장 / 텃밭 · 희귀 도감 · 배치도)
            ④ 대부·대모 중인 아이 카드 + 심플 새로고침 / 로그아웃
   - v4.20: 금지 단어 사용자 노출 전면 삭제 · [여 | 남] 성별 토글 · 산책시키기 합병 + 배치도 바로 열기
   - v4.21: 미니룸 사진 위 ✥ 버튼 제거(깔끔한 아치 사진) — 사진 위치 맞추기는 '아이 자세히'로 이동.
             저장된 공유 크롭(dogCrop.js · naesaba_v4_dog_crop_v1)은 피드 카드 · 아이 자세히에 그대로 적용된다.
   - v4.22: MY MINIROOM 강아지 사진(아치 크롭) → 2D 시안 스티커로 교체!
             해당 아이에 매칭되는 2D 강아지 시안(v4/assets/pets2d · map2d_a_assets 동물 스티커 19종)이 있으면
             아바타 옆 같은 바닥선에 나란히 표시하고, 없으면(대부·대모 없음 · 시안 없음 · 로드 실패) 빈 자리로 비워 둔다.
             매칭 규칙은 world3d-v4 의 v35PetTypeFor 와 같다(3D 보호소에서 그 아이 옆에 서는 동물 체형 그대로 + 이름|방 해시).
             ※ 아이들 탭 · 아이 자세히의 사진 위치 맞추기 크롭 기능은 그대로 둔다.
   - v4.23: 대부·대모 다중 지정 — 미니룸 옆에는 대표(가장 최근) 한 마리만, 아래 '대부·대모 중인 아이' 카드에는
             지정한 모든 아이를 각각 누를 수 있는 카드로 나열한다(저장은 naesaba_v4_my_dog:<uid|guest> 배열).
   - 뺀 것: 긴 UUID(계정 ID) · 보호소 전체 통계 · 낡은 '배치도 2단계' 문구 · 어색한 상단 상점/도감/배치도 칩 · 로컬 기록 카드
   - '내사바' 글씨 탭(보호소 안내 시트)은 그대로 둔다(shell.js).
   - 아바타: world3d-v4 가 저장한 아바타(gender/outfit · 로컬 + world3d_state) → 같은 그림체의 2D 스티커(assets/stickers2d).
   - 강아지: 대부·대모 아이의 대표 사진(정적 사진/dogs.photos · 깨끗한 2D 사진). 없으면 부드러운 발바닥 자리(스티커가 생기면 그대로 교체). */
import { createNickBox, nickLock } from './nickBox.js';
import * as authService from '../../m-v1/auth/authService.js';
import * as authMachine from '../../m-v1/auth/authMachine.js';
import * as cache from '../../m-v1/data/cache.js';
import * as syncQueue from '../../m-v1/data/syncQueue.js';
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import * as loginView from '../../m-v1/ui/loginView.js';
import * as store from '../data/store.js';
import * as feed from '../data/feed.js';
import { sbGet, sbPatch } from '../api.js';
import { esc, roomLabel, fmtDateTime, nicknameOf, todayLabel, sponsorWordOf } from '../data/format.js';
import { dogThumb } from '../data/thumbMap.js';
import { dogPhoto } from '../data/photoMap.js';
import * as link from './link.js';
import * as feedCard from './feedCard.js';
import * as exp from '../data/exp.js';
import * as mapSheet from './mapSheet.js';
import * as dogCrop from '../data/dogCrop.js';

const WORLD_ST_KEY = 'naesaba-v4-world-state';
const AVATAR_OUTFITS = {
  f: ['hoodie_skyblue', 'coverall', 'volunteer_vest'],
  m: ['hoodie_skyblue', 'coverall', 'overalls_tee', 'shorts_tee'],
};
const STICKER_SRC = {
  f: {
    hoodie_skyblue: './assets/stickers2d/f_hoodie_skyblue.webp',
    coverall: './assets/stickers2d/f_coverall.webp',
    volunteer_vest: './assets/stickers2d/f_volunteer_vest.webp',
  },
  m: {
    hoodie_skyblue: './assets/stickers2d/m_hoodie_skyblue.webp',
    coverall: './assets/stickers2d/m_coverall.webp',
    overalls_tee: './assets/stickers2d/m_overalls_tee.webp',
    shorts_tee: './assets/stickers2d/m_shorts_tee.webp',
  },
};
const OUTFIT_NAMES = {
  hoodie_skyblue: '하늘색 후드티', coverall: '다크 방진복', volunteer_vest: '봉사조끼',
  overalls_tee: '멜빵바지+반팔티', shorts_tee: '반팔 티·반바지',
};

/* v4.22: MY MINIROOM 강아지 2D 시안 스티커 — v4/assets/pets2d (downloads/map2d_a_assets/stickers 동물 19종 → 200px WebP)
   매칭은 world3d-v4 의 v35PetTypeFor(name, room_id) 와 1:1 같은 규칙(이름 키워드 → 없으면 name|room FNV-1a 해시). */
const PET16_TYPES = ['mix_small', 'mix_small_prick', 'mix_med_floppy', 'mix_med_semiprick', 'mix_med_prick', 'mix_large_floppy',
  'maltese', 'poodle', 'pome_spitz', 'papillon', 'welsh_corgi', 'dachshund', 'golden_retriever', 'husky_malamute', 'pyrenees_chow', 'cat_chubby'];
const PET_STICKERS = {
  cat_chubby: { file: 'pet_01_cat_chubby', size: 'cat' },
  mix_small: { file: 'pet_02_mix_small', size: 'small' },
  mix_med_floppy: { file: 'pet_03_mix_med_floppy', size: 'medium' },
  mix_med_semiprick: { file: 'pet_04_mix_med_semiprick', size: 'medium' },
  mix_large_floppy: { file: 'pet_05_mix_large_floppy', size: 'large' },
  maltese: { file: 'pet_06_maltese', size: 'small' },
  poodle: { file: 'pet_07_poodle', size: 'small_medium' },
  pome_spitz: { file: 'pet_08_pome_spitz', size: 'small' },
  papillon: { file: 'pet_09_papillon', size: 'small' },
  welsh_corgi: { file: 'pet_10_welsh_corgi', size: 'small_medium' },
  dachshund: { file: 'pet_11_dachshund', size: 'small_medium' },
  golden_retriever: { file: 'pet_12_golden_retriever', size: 'large' },
  husky_malamute: { file: 'pet_13_husky_malamute', size: 'large' },
  pyrenees_chow: { file: 'pet_14_pyrenees_chow', size: 'large' },
  mix_small_prick: { file: 'pet_15_mix_small_prick', size: 'small' },
  mix_med_prick: { file: 'pet_16_mix_med_prick', size: 'medium' },
  baekgu: { file: 'pet_17_baekgu', size: 'medium' },
  cat_cheese: { file: 'pet_18_cat_cheese', size: 'cat' },
  bichon: { file: 'pet_19_bichon', size: 'small' },
};

function petHash(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* world3d-v4 v35PetTypeFor 와 같은 순서·같은 해시 — 3D 보호소에서 그 아이 옆에 서는 동물 체형과 같은 2D 시안을 고른다 */
export function petTypeFor(name, room) {
  const nm = String(name || '');
  const key = String(room || '');
  if (key === 'cat') return 'cat_chubby';
  if (nm.indexOf('세모') >= 0) return 'golden_retriever';
  if (nm.indexOf('비숑') >= 0) return 'bichon';
  if (nm.indexOf('푸들') >= 0) return 'poodle';
  if (nm.indexOf('포메') >= 0) return 'pome_spitz';
  if (nm.indexOf('코기') >= 0) return 'welsh_corgi';
  if (nm.indexOf('말티') >= 0) return 'maltese';
  if (nm.indexOf('닥스') >= 0) return 'dachshund';
  if (nm.indexOf('허스키') >= 0) return 'husky_malamute';
  if (nm.indexOf('백구') >= 0) return 'baekgu';
  if (nm.indexOf('뭉크') >= 0) return 'pyrenees_chow';
  if (nm.indexOf('냥') >= 0 || nm.indexOf('고등어') >= 0 || nm.indexOf('치즈') >= 0 || nm.indexOf('삼색') >= 0) return 'cat_chubby';
  return PET16_TYPES[petHash(nm + '|' + key) % PET16_TYPES.length];
}

/* 매칭되는 2D 시안이 있으면 { type, size, src }, 없으면 null → 미니룸 강아지 자리를 비운다 */
export function petStickerFor(dog) {
  const d = dog || {};
  const name = String(d.name === undefined || d.name === null ? '' : d.name).trim();
  if (!name) return null;
  const room = String(d.room || d.room_id || '').trim();
  const type = petTypeFor(name, room);
  const st = PET_STICKERS[type];
  if (!st) return null;
  return { type: type, size: st.size, src: './assets/pets2d/' + st.file + '.webp' };
}

/* 2×3 바로가기 — v3.css 원본 입체 버튼(.v3-short + .v3-tone-*).
   world3d-v4 가 주소(?open=)로 열어 주는 시트는 바로 이동, 아직 연결이 없는 시트는 친절한 안내 시트를 띄운다. */
/* 희귀 세계관은 잠시 숨김(2027-01). true 로 바꾸면 '희귀 N' 과 희귀 도감 버튼이 다시 나옵니다. */
const SHOW_RARE = false;
const SHORTCUTS = [
  { key: 'walk', label: '산책시키기', tone: 'teal', href: '../world3d-v4/', direct: true },
  { key: 'shop', label: '상점', tone: 'peach', href: '../world3d-v4/?open=shop', direct: true },
  { key: 'wardrobe', label: '옷장', tone: 'gray', href: '../world3d-v4/?open=closet', direct: true },
  { key: 'garden', label: '텃밭', tone: 'mint', href: '../world3d-v4/?open=garden', direct: true },
  { key: 'codex', label: '희귀 도감', tone: 'gold', href: '../world3d-v4/?open=collection', direct: true },
  { key: 'map', label: '배치도', tone: 'cream', action: 'map' },
].filter(function (s) { return SHOW_RARE || s.key !== 'codex'; });

const MAP_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5 9 4.5l6 2 5-2v13l-5 2-6-2-5 2v-13Z"/><path d="M9 4.5v13M15 6.5v13"/></svg>';

let root = null;
let el = null;
let nickBox = null;
let guideEl = null;
let guideBuilt = false;
let currentState = 'LOADING';
let currentCtx = {};
let actSeq = 0;
let actLoadedUid = '';

/* 활동 요약(한 번만 조회 · 폴링 0회) */
const act = {
  loading: false,
  feedReady: false,
  postsReady: false,
  boardComments: null,   /* 내가 쓴 게시판 댓글 */
  titles: null,          /* user_titles */
  world: null,           /* world3d_state.data (서버 보관분) */
  posts: null, comments: null, hearts: null, walks: 0, legend: 0,
  title: '',
};

function panelHtml() {
  const shorts = SHORTCUTS.map(function (s) {
    const cls = 'v3-short v3-tone-' + s.tone;
    if (s.direct) return '<a class="' + cls + '" href="' + esc(s.href) + '" data-short="' + esc(s.key) + '"><span>' + esc(s.label) + '</span></a>';
    if (s.action === 'map') return '<button type="button" class="' + cls + '" data-short="' + esc(s.key) + '"><span>' + esc(s.label) + '</span></button>';
    return '<button type="button" class="' + cls + '" data-short="' + esc(s.key) + '" data-short-guide="' + esc(s.key) + '"><span>' + esc(s.label) + '</span></button>';
  }).join('\n');
  return [
    /* ① 2D 미니룸 자랑 액자 */
    '<section class="v4mr-card" aria-label="내 2D 미니룸">',
    '  <div class="v4mr-frame" id="v4mr-frame">',
    '    <div class="v4mr-frame-top"><span class="v4mr-frame-tag">MY MINIROOM</span><span class="v4mr-frame-day" id="v4mr-today">' + esc(todayLabel()) + '</span></div>',
    '    <div class="v4mr-stage">',
    '      <span class="v4mr-floor" aria-hidden="true"></span>',
    '      <span class="v4mr-cloud a" aria-hidden="true"></span><span class="v4mr-cloud b" aria-hidden="true"></span>',
    '      <img class="v4mr-avatar" id="v4mr-avatar" src="' + STICKER_SRC.f.hoodie_skyblue + '" alt="내 2D 아바타" width="118" height="250" decoding="async">',
    '      <div class="v4mr-dog" id="v4mr-dog"></div>',
    '    </div>',
    /* v4.20: 아바타 바로 아래 [여 | 남] 성별 토글 */
    '    <div class="v4mr-gender" id="v4mr-gender" role="radiogroup" aria-label="캐릭터 성별">',
    '      <button type="button" class="v4mr-gen-btn" data-gender="f" role="radio" aria-checked="true">여</button>',
    '      <span class="v4mr-gen-sep" aria-hidden="true"></span>',
    '      <button type="button" class="v4mr-gen-btn" data-gender="m" role="radio" aria-checked="false">남</button>',
    '    </div>',
    '    <div class="v4mr-who">',
    '      <span class="v4mr-nick" id="v4mr-nick">로그인 전</span>',
    '      <span class="v4mr-lv" id="v4mr-lv" hidden>Lv.1</span>',
    '      <span class="v4mr-title" id="v4mr-title" hidden></span>',
    '    </div>',
    /* v4.19(90번 + 추가 지시): 리니지식 가로 EXP 게이지 — 다음 레벨까지 민트/에메랄드 막대기 */
    '    <div class="v4mr-exp" id="v4mr-exp" hidden>',
    '      <div class="v4mr-exp-track" role="progressbar" aria-label="다음 레벨까지 경험치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="v4mr-exp-track"><span class="v4mr-exp-fill" id="v4mr-exp-fill"></span></div>',
    '      <div class="v4mr-exp-meta"><span id="v4mr-exp-next">다음 레벨까지</span><span id="v4mr-exp-pct">0%</span></div>',
    '    </div>',
    '    <div class="v4mr-dogline" id="v4mr-dogline" hidden></div>',
    '  </div>',
    '</section>',

    /* 닉네임 (로그인했을 때만) */
    '<section class="v3-card" id="v4mr-nick-card" hidden aria-labelledby="v4mr-nick-title">',
    '  <h2 class="v3-card-title" id="v4mr-nick-title">닉네임</h2>',
    '</section>',

    /* ② 내 활동 요약 4칸 */
    '<section class="v4mr-stats" aria-label="내 활동 요약">',
    '  <div class="v4mr-stat"><strong id="v4mr-posts">—</strong><span>작성 글</span></div>',
    '  <div class="v4mr-stat"><strong id="v4mr-comments">—</strong><span>댓글</span></div>',
    '  <div class="v4mr-stat"><strong id="v4mr-hearts">—</strong><span>받은 하트</span></div>',
    '  <div class="v4mr-stat"><strong id="v4mr-walks">0</strong><span>산책</span>' + (SHOW_RARE ? '<em class="v4mr-stat-sub" id="v4mr-legend">희귀 0</em>' : '') + '</div>',
    '</section>',

    /* ③ 2×3 원본 v3.css 버튼 바로가기 */
    '<section class="v3-shortcuts v4mr-shorts" aria-label="바로가기">',
    shorts,
    '</section>',

    /* 로그인 안내 (게스트 · 재로그인 필요) */
    '<section class="v3-card v4mr-login" id="v4mr-login-card" hidden aria-labelledby="v4mr-login-title">',
    '  <h2 class="v3-card-title" id="v4mr-login-title">내 미니룸 채우기</h2>',
    '  <p class="v3-card-desc" id="v4mr-login-desc">로그인하면 내 2D 아바타와 대부·대모 아이, 활동 기록이 이 미니룸에 담겨요.</p>',
    '  <button type="button" id="v4-login-open" class="v3-btn v3-tone-teal v3-btn-big v3-btn-wide">로그인</button>',
    '</section>',

    /* ④ 대부·대모 중인 아이 */
    '<section class="v3-card" id="v2-my-dog-card" aria-labelledby="v2-my-dog-title">',
    '  <h2 class="v3-card-title" id="v2-my-dog-title">대부·대모 중인 아이</h2>',
    '  <div id="v2-my-dog-body"></div>',
    '</section>',

    /* 심플 새로고침 / 로그아웃 */
    '<div class="v4mr-actions" id="v4mr-actions" hidden>',
    '  <button type="button" id="v4-refresh" class="v3-btn v3-tone-mint v4mr-act">새로고침</button>',
    '  <button type="button" id="v4-logout" class="v3-btn v3-tone-gray v4mr-act">로그아웃</button>',
    '</div>',

    /* 전송 대기 중인 기록 (0건이면 숨김) */
    '<section class="v3-card" id="v2-queue-card" hidden aria-labelledby="v2-queue-title">',
    '  <h2 class="v3-card-title" id="v2-queue-title">전송 대기 중인 기록 <span id="v4-queue-count" class="v4-num">0</span>건</h2>',
    '  <p class="v3-src">인터넷이 연결되면 자동으로 보내요.</p>',
    '  <button type="button" id="v4-flush" class="v3-btn v3-tone-mint">다시 보내기</button>',
    '  <p class="v3-src" id="v4-flush-msg" role="status"></p>',
    '</section>',
  ].join('\n');
}

export function init(panelEl) {
  root = panelEl;
  root.innerHTML = panelHtml();
  const q = function (id) { return root.querySelector('#' + id); };
  el = {
    frame: q('v4mr-frame'),
    today: q('v4mr-today'),
    avatar: q('v4mr-avatar'),
    dog: q('v4mr-dog'),
    dogLine: q('v4mr-dogline'),
    nick: q('v4mr-nick'),
    lv: q('v4mr-lv'),
    title: q('v4mr-title'),
    expBox: q('v4mr-exp'),
    expTrack: q('v4mr-exp-track'),
    expFill: q('v4mr-exp-fill'),
    expNext: q('v4mr-exp-next'),
    expPct: q('v4mr-exp-pct'),
    stPosts: q('v4mr-posts'),
    stComments: q('v4mr-comments'),
    stHearts: q('v4mr-hearts'),
    stWalks: q('v4mr-walks'),
    stLegend: q('v4mr-legend'),
    loginCard: q('v4mr-login-card'),
    loginDesc: q('v4mr-login-desc'),
    loginOpen: q('v4-login-open'),
    myDogBody: q('v2-my-dog-body'),
    myDogTitle: q('v2-my-dog-title'),
    actions: q('v4mr-actions'),
    refresh: q('v4-refresh'),
    logout: q('v4-logout'),
    queueCard: q('v2-queue-card'),
    queueCount: q('v4-queue-count'),
    flush: q('v4-flush'),
    flushMsg: q('v4-flush-msg'),
    gender: q('v4mr-gender'),
    nickCard: q('v4mr-nick-card'),
  };
  nickBox = createNickBox(el.nickCard, { who: nickWho, save: saveNick, reserved: authService.isReservedName });

  el.avatar.addEventListener('error', function () {
    /* 스티커를 못 읽으면 같은 톤의 기본 스티커로 한 번 바꾼다 */
    if (el.avatar.getAttribute('src') !== STICKER_SRC.f.hoodie_skyblue) el.avatar.setAttribute('src', STICKER_SRC.f.hoodie_skyblue);
  });

  el.loginOpen.addEventListener('click', function () {
    if (currentState === 'NEEDS_REAUTH') loginView.open('login', { notice: '다시 로그인해 주세요.' });
    else loginView.open('login');
  });
  el.logout.addEventListener('click', function () { authService.signOut(); });
  el.refresh.addEventListener('click', function () {
    const uid = store.currentUid();
    refreshAvatar();
    if (currentState === 'LOGGED_IN' && uid) loadActivity(uid, true).then(function () { showToast('최신으로 새로고침했어요'); });
    else showToast('최신으로 새로고침했어요');
  });
  el.flush.addEventListener('click', onFlushClick);

  /* v4.20: [여 | 남] 성별 토글 — 탭 즉시 2D 아바타가 바뀌고 world3d-v4 와 같은 localStorage 키에 저장 */
  if (el.gender) el.gender.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('[data-gender]') : null;
    if (!b) return;
    setGender(b.getAttribute('data-gender'));
  });
  /* 바로가기 — 아직 연결이 없는 시트는 친절한 안내 시트 (v4.20: 모든 2×3 버튼은 바로 이동) */
  root.addEventListener('click', function (e) {
    const mapBtn = e.target.closest ? e.target.closest('[data-short="map"]') : null;
    if (mapBtn) { mapSheet.open(''); return; }
    const b = e.target.closest ? e.target.closest('[data-short-guide]') : null;
    if (!b) return;
    const key = b.getAttribute('data-short-guide');
    const item = SHORTCUTS.filter(function (s) { return s.key === key; })[0];
    if (item) openShortGuide(item);
  });

  /* 대부·대모 카드: 카드(사진·이름) → 아이 상세 / 방 배지는 mapSheet(전역 캡처)가 먼저 받는다 */
  el.myDogBody.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-map-room]')) return;
    const goDogs = e.target.closest('[data-goto-dogs]');
    if (goDogs) { link.setTab('dogs'); return; }
    const card = e.target.closest('[data-dog-id]');
    if (card) link.openDog(card.getAttribute('data-dog-id'));
  });
  /* 미니룸 속 강아지 사진·이름도 같은 아이 상세 (v4.21: 사진 위 버튼 없이 사진 자체를 누르면 바로 상세) */
  el.frame.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-map-room]')) return;
    const t = e.target.closest('[data-mini-dog-id]');
    if (t) link.openDog(t.getAttribute('data-mini-dog-id'));
  });

  window.addEventListener('v4:sync', function () { renderDynamic(); });
  window.addEventListener('v4:data', function (e) {
    const what = e && e.detail && e.detail.what;
    if (what === 'posts' || what === 'dogs') { computeActivity(); renderActivity(); }
    if (what === 'dogs') renderMiniDog();
    if (what === 'mydog') { renderMyDog(); renderMiniDog(); }
  });
  window.addEventListener('storage', function (e) { if (!e || e.key === WORLD_ST_KEY || e.key === null) { refreshAvatar(); refreshWorldStats(); } });
  window.addEventListener('focus', function () { refreshAvatar(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshAvatar(); });
  window.addEventListener('v4:feed', function () { if (el) { computeActivity(); renderActivity(); } });
  window.addEventListener('v4:exp', function () { if (el) { renderWho(); } });

  renderDynamic();
}

/* ---------- 아바타 (2D 스티커) ---------- */
function readLocalWorld() {
  try {
    const raw = localStorage.getItem(WORLD_ST_KEY);
    const o = raw ? JSON.parse(raw) : null;
    return (o && typeof o === 'object') ? o : null;
  } catch (e) { return null; }
}

function avatarInfo() {
  const prof = currentCtx && currentCtx.profile;
  let gender = '', outfit = '';
  const local = readLocalWorld();
  const srv = (act.world && typeof act.world === 'object') ? act.world : null;
  const av = (local && local.avatar) || (srv && srv.avatar) || null;
  if (av && (av.gender === 'm' || av.gender === 'f')) {
    gender = av.gender;
    if (av.outfit) outfit = String(av.outfit);
  }
  if (!gender) {
    const base = String((prof && prof.avatar_base) || '').toLowerCase();
    gender = base === 'boy' ? 'm' : 'f';
  }
  const list = AVATAR_OUTFITS[gender] || AVATAR_OUTFITS.f;
  if (list.indexOf(outfit) < 0) outfit = 'hoodie_skyblue';
  return { gender: gender, outfit: outfit, src: STICKER_SRC[gender][outfit], name: OUTFIT_NAMES[outfit] || outfit };
}

function refreshAvatar() {
  if (!el) return;
  const logged = currentState === 'LOGGED_IN' || currentState === 'NEEDS_REAUTH';
  const info = avatarInfo();
  const src = info.src;
  if (el.avatar.getAttribute('src') !== src) el.avatar.setAttribute('src', src);
  el.avatar.setAttribute('alt', '내 2D 아바타 · ' + info.name);
  el.frame.classList.toggle('is-guest', !logged);
  syncGenderToggle(info.gender);
}

/* ---------- v4.20: [여 | 남] 성별 토글 (world3d-v4 · 헤더 아바타와 localStorage 공유) ---------- */
function syncGenderToggle(gender) {
  if (!el || !el.gender) return;
  const g = gender === 'm' ? 'm' : 'f';
  const btns = el.gender.querySelectorAll('[data-gender]');
  Array.prototype.forEach.call(btns, function (b) {
    const on = b.getAttribute('data-gender') === g;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  });
}

function writeLocalWorldAvatar(gender, outfit) {
  let cur = readLocalWorld();
  if (!cur || typeof cur !== 'object' || cur.v !== 1) {
    const srv = (act.world && typeof act.world === 'object' && act.world.v === 1) ? act.world : null;
    cur = srv ? JSON.parse(JSON.stringify(srv)) : { v: 1 };
  }
  const prev = (cur.avatar && typeof cur.avatar === 'object') ? cur.avatar : {};
  cur.avatar = Object.assign({}, prev, { gender: gender, outfit: outfit });
  try { localStorage.setItem(WORLD_ST_KEY, JSON.stringify(cur)); } catch (e) { /* 무시 */ }
  return cur.avatar;
}

function setGender(gender) {
  if (gender !== 'f' && gender !== 'm') return;
  const info = avatarInfo();
  const list = AVATAR_OUTFITS[gender] || AVATAR_OUTFITS.f;
  const outfit = list.indexOf(info.outfit) >= 0 ? info.outfit : 'hoodie_skyblue';
  writeLocalWorldAvatar(gender, outfit);
  refreshAvatar();
  try { window.dispatchEvent(new CustomEvent('v4:avatar', { detail: { gender: gender, outfit: outfit } })); } catch (e) { /* 무시 */ }
  if (info.gender !== gender) showToast(gender === 'm' ? '남자 캐릭터로 바꿨어요' : '여자 캐릭터로 바꿨어요');
}

/* ---------- v4.22: MY MINIROOM 강아지 — 실제 사진 아치 크롭 대신 2D 시안 스티커를 아바타 옆 같은 바닥선에 나란히
   매칭되는 2D 시안이 없으면 빈 자리(깔끔한 미니룸 배경)로 비워 둔다.
   ※ 아이 자세히의 사진 위치 맞추기 크롭(dogCrop.js)은 여기서 손대지 않는다. ---------- */

/* ---------- 레벨 · 칭호 ---------- */
const EXP_TABLE = (function () {
  const t = [0, 0]; let need = 30, acc = 0;
  for (let lv = 1; lv < 90; lv++) { acc += Math.round(need); t[lv + 1] = acc; if (lv >= 10) need *= 1.22; }
  return t;
})();
function levelFromExp(exp) {
  exp = Math.max(0, Number(exp) || 0);
  let lv = 1;
  while (lv < EXP_TABLE.length - 1 && EXP_TABLE[lv + 1] <= exp) lv++;
  return Math.min(50, lv);
}
function levelOf() {
  const p = currentCtx && currentCtx.profile;
  const lvN = p ? Number(p.level) : 0;
  if (lvN > 0) return lvN;
  const ex = p ? Number(p.exp) : 0;
  return levelFromExp(ex);
}
function titleOf() {
  const p = currentCtx && currentCtx.profile;
  if (Array.isArray(act.titles) && act.titles[0] && act.titles[0].title) return String(act.titles[0].title);
  if (p && p.active_title) return String(p.active_title);
  const local = readLocalWorld();
  const srv = (act.world && typeof act.world === 'object') ? act.world : null;
  const w = local || srv;
  if (w && Number(w.legend) >= 1) return '심마니';
  return '';
}

/* ---------- 강아지(대부·대모) ---------- */
function miniDogPhoto(dogId) {
  const id = String(dogId || '');
  if (!id) return '';
  const cover = feed.coverPhoto(id);
  return cover || dogThumb(id) || dogPhoto(id) || '';
}

function renderMiniDog() {
  if (!el) return;
  const owner = store.ownerKey();
  const mine = store.getMyDog(owner);
  if (!mine) {
    /* 대부·대모 중인 아이가 없으면 강아지 자리를 통째로 비운다(점선 발바닥 자리도 두지 않음) */
    el.dog.innerHTML = '';
    el.dog.hidden = true;
    el.dogLine.hidden = true;
    el.dogLine.innerHTML = '';
    renderWho();
    return;
  }
  const nm = String(mine.name || mine.dogId || '아이');
  const lite = store.peekDogLite(mine.dogId);
  const room = String((lite && lite.room_id) || mine.room || '');
  const st = petStickerFor({ name: nm, room: room });
  if (st) {
    el.dog.hidden = false;
    el.dog.innerHTML =
      '<button type="button" class="v4mr-dog is-pet" data-size="' + esc(st.size) + '" data-pet-type="' + esc(st.type) + '" data-mini-dog-id="' + esc(mine.dogId) + '" aria-label="' + esc(nm) + ' 2D 시안 · 자세히 보기">' +
        '<img src="' + esc(st.src) + '" alt="' + esc(nm) + ' 2D 강아지 시안" decoding="async" draggable="false">' +
      '</button>';
    const img = el.dog.querySelector('img');
    if (img) img.addEventListener('error', function () {
      /* 2D 시안을 불러오지 못하면 빈 자리로 비운다 */
      if (el && el.dog) { el.dog.hidden = true; el.dog.innerHTML = ''; }
    });
  } else {
    /* 매칭되는 2D 시안이 없으면 빈 자리로 비워 둔다 */
    el.dog.innerHTML = '';
    el.dog.hidden = true;
  }
  /* 강아지 이름 + 방 배지(누르면 배치도 그 칸으로) */
  const dObj = { id: mine.dogId, name: nm, room_id: room };
  el.dogLine.hidden = false;
  el.dogLine.innerHTML =
    '<button type="button" class="v4mr-dogname" id="v4mr-dogname" data-mini-dog-id="' + esc(mine.dogId) + '">' + esc(nm) + '</button>' +
    (room ? '<span class="v4mr-dogroom">' + feedCard.roomBadge(dObj) + '</span>' : '');
  renderWho();
}

/* 미니룸 아래 이름줄: 닉네임 · Lv · 칭호 (+ 강아지 이름은 dogLine) */
function renderWho() {
  if (!el) return;
  const logged = currentState === 'LOGGED_IN' || currentState === 'NEEDS_REAUTH';
  if (!logged) {
    el.nick.textContent = currentState === 'NEEDS_REAUTH' ? '다시 로그인 필요' : '로그인 전';
    el.lv.hidden = true;
    el.title.hidden = true;
    if (el.expBox) el.expBox.hidden = true;
    return;
  }
  el.nick.textContent = nicknameOf(currentCtx);
  const cur = exp.current();
  el.lv.hidden = false;
  el.lv.textContent = 'Lv.' + (cur.level || levelOf());
  const t = titleOf();
  if (t) { el.title.hidden = false; el.title.textContent = '칭호 · ' + t; }
  else { el.title.hidden = true; el.title.textContent = ''; }
  syncExpBar();
}

/* v4.19(90번): 리니지식 가로 EXP 게이지 — 다음 레벨까지 남은 양을 민트/에메랄드 막대로 한눈에 */
function syncExpBar() {
  if (!el || !el.expBox) return;
  const logged = currentState === 'LOGGED_IN';
  if (!logged) { el.expBox.hidden = true; return; }
  const p = exp.progress();
  el.expBox.hidden = false;
  if (el.expFill) el.expFill.style.width = Math.max(0, Math.min(100, p.pct)) + '%';
  if (el.expTrack) el.expTrack.setAttribute('aria-valuenow', String(p.pct));
  if (el.expNext) el.expNext.textContent = p.nextAt === null ? '최고 레벨' : ('다음 레벨까지 ' + p.remain + ' EXP');
  if (el.expPct) el.expPct.textContent = p.nextAt === null ? '' : (p.into + ' / ' + p.need + ' · ' + p.pct + '%');
}

/* ---------- 활동 요약 (경량 1회 조회 · 폴링 0회) ---------- */
function normAuthor(v) {
  let s = String(v === undefined || v === null ? '' : v);
  try { if (s.normalize) s = s.normalize('NFC'); } catch (e) { /* 무시 */ }
  return s.replace(/\s+/g, ' ').trim();
}

function worldStats() {
  const local = readLocalWorld();
  const srv = (act.world && typeof act.world === 'object') ? act.world : null;
  /* 로컬(방금 산책 화면에서 쌓인 것) 우선 — 없으면 서버 보관분 */
  const w = local || srv || null;
  const walks = Math.max(Number(local && local.care && local.care.walks) || 0, Number(srv && srv.care && srv.care.walks) || 0);
  const legend = Math.max(Number(local && local.legend) || 0, Number(srv && srv.legend) || 0);
  return { walks: walks, legend: legend, has: !!w };
}

function computeActivity() {
  const uid = store.currentUid();
  const nick = normAuthor(nicknameOf(currentCtx));
  const logged = currentState === 'LOGGED_IN' || currentState === 'NEEDS_REAUTH';
  if (!logged || !uid) {
    act.posts = null; act.comments = null; act.hearts = null;
    const ws = worldStats(); act.walks = ws.walks; act.legend = ws.legend;
    return;
  }
  const postsMeta = store.peekPostsMeta();
  const myPosts = Array.isArray(postsMeta) ? postsMeta.filter(function (p) { return normAuthor(p.author) === nick; }) : [];
  act.posts = Array.isArray(postsMeta) ? myPosts.length : null;

  const myDogC = feed.allComments().filter(function (c) {
    return (uid && c.user_id && String(c.user_id) === String(uid)) || (nick && normAuthor(c.author_name) === nick);
  });
  const boardC = Array.isArray(act.boardComments) ? act.boardComments : null;
  if (feed.isLoaded() && boardC) act.comments = myDogC.length + boardC.length;
  else if (feed.isLoaded()) act.comments = myDogC.length;   /* 게시판 댓글 조회 실패 시 개인 댓글만 */
  else act.comments = null;

  if (feed.isLoaded()) {
    let hearts = 0;
    myPosts.forEach(function (p) { hearts += (feed.postLikeOf(p.id) || { n: 0 }).n || 0; });
    myDogC.forEach(function (c) { if (c.id) hearts += (feed.commentLikeOf('dog', c.id) || { n: 0 }).n || 0; });
    if (boardC) boardC.forEach(function (c) { if (c.id) hearts += (feed.commentLikeOf('board', c.id) || { n: 0 }).n || 0; });
    act.hearts = hearts;
  } else {
    act.hearts = null;
  }
  const ws = worldStats(); act.walks = ws.walks; act.legend = ws.legend;
}

function setStat(node, v) { if (node) node.textContent = (v === null || v === undefined) ? '—' : String(v); }

function refreshWorldStats() {
  const ws = worldStats();
  act.walks = ws.walks; act.legend = ws.legend;
  if (!el) return;
  setStat(el.stWalks, act.walks);
  if (el.stLegend) el.stLegend.textContent = '희귀 ' + act.legend;
  renderWho();
}

function renderActivity() {
  if (!el) return;
  const logged = currentState === 'LOGGED_IN' || currentState === 'NEEDS_REAUTH';
  if (!logged) {
    setStat(el.stPosts, null); setStat(el.stComments, null); setStat(el.stHearts, null);
  } else {
    setStat(el.stPosts, act.posts); setStat(el.stComments, act.comments); setStat(el.stHearts, act.hearts);
  }
  setStat(el.stWalks, act.walks);
  if (el.stLegend) el.stLegend.textContent = '희귀 ' + (act.legend || 0);
  renderWho();
}

function loadActivity(uid, force) {
  if (!uid) return Promise.resolve();
  const mySeq = ++actSeq;
  actLoadedUid = String(uid);
  act.loading = true;
  const nick = nicknameOf(currentCtx);
  const encNick = encodeURIComponent(nick);
  const encUid = encodeURIComponent(String(uid));
  const jobs = [
    feed.load(!!force).then(function () { act.feedReady = true; }).catch(function () {}),
    store.loadPostsMeta({ force: !!force }).then(function (r) { act.postsReady = !!(r && r.rows); }).catch(function () {}),
    sbGet('board_comments?select=id,post_id,author,body,created_at&author=eq.' + encNick + '&limit=300', { timeoutMs: 10000 })
      .then(function (rows) { act.boardComments = Array.isArray(rows) ? rows : []; }).catch(function () { act.boardComments = null; }),
    sbGet('user_titles?select=title,earned_at&user_id=eq.' + encUid + '&order=earned_at.desc&limit=3', { timeoutMs: 8000 })
      .then(function (rows) { act.titles = Array.isArray(rows) ? rows : null; }).catch(function () { act.titles = null; }),
    sbGet('world3d_state?select=data,updated_at&user_id=eq.' + encUid + '&limit=1', { timeoutMs: 8000 })
      .then(function (rows) { act.world = (Array.isArray(rows) && rows[0] && rows[0].data) ? rows[0].data : null; }).catch(function () { /* 테이블이 없으면 로컬만 */ }),
  ];
  return Promise.allSettled(jobs).then(function () {
    if (mySeq !== actSeq || store.currentUid() !== String(uid)) return;
    act.loading = false;
    /* v4.20: 로컬 아바타가 없으면 서버 보관 아바타(world3d_state)를 localStorage 캐시에 미러링 —
       헤더 2D 프사 · 미니룸 · world3d-v4 가 같은 성별/옷을 보게 (DB 쓰기 0) */
    const srvAv = (act.world && typeof act.world === 'object' && act.world.avatar) ? act.world.avatar : null;
    const loc0 = readLocalWorld();
    const locAv = (loc0 && loc0.avatar) || null;
    if (srvAv && (srvAv.gender === 'm' || srvAv.gender === 'f') && !(locAv && (locAv.gender === 'm' || locAv.gender === 'f'))) {
      writeLocalWorldAvatar(srvAv.gender, srvAv.outfit || 'hoodie_skyblue');
    }
    computeActivity();
    renderActivity();
    refreshAvatar();
    renderMiniDog();
    /* v4.20: 서버 보관 아바타(world3d_state)를 받으면 헤더 프사도 같이 맞춘다 */
    try { window.dispatchEvent(new CustomEvent('v4:avatar')); } catch (eAv) { /* 무시 */ }
  });
}

/* ---------- 대부·대모 중인 아이 카드 ---------- */
function findDogRecord(dogId) {
  const k = String(dogId || '');
  const rows = store.peekDogsIndex();
  if (Array.isArray(rows)) {
    for (let i = 0; i < rows.length; i++) if (rows[i] && String(rows[i].id) === k) return rows[i];
  }
  return null;
}

function renderMyDog() {
  if (!el) return;
  const owner = store.ownerKey();
  /* v4.23: 대부·대모 다중 지정 — 지정한 모든 아이를 각각 누를 수 있는 카드로 보여 준다 */
  const list = store.getMyDogs(owner);
  if (!list.length) {
    if (el.myDogTitle) el.myDogTitle.textContent = '대부·대모 중인 아이';
    el.myDogBody.innerHTML =
      '<p class="v3-slim-empty">' + (owner === 'guest' ? '아직 대부·대모 중인 아이가 없어요. 로그인하면 계정에 이어서 볼 수 있어요.' : '아직 대부·대모 중인 아이가 없어요. 아이들 탭에서 마음에 드는 아이를 대부·대모로 지정해 보세요.') + '</p>' +
      '<button type="button" class="v3-btn v3-tone-mint" data-goto-dogs>아이들 보러 가기</button>';
    return;
  }
  const first = list[0];
  const word = sponsorWordOf(findDogRecord(first.dogId) || { sex: first.sex });
  if (el.myDogTitle) el.myDogTitle.textContent = (list.length > 1 ? '대부·대모 중인 아이' : (word + ' 중인 아이')) + (list.length > 1 ? ' (' + list.length + '마리)' : '');
  const cards = list.map(function (m) {
    const t = miniDogPhoto(m.dogId);
    const thumb = t
      ? '<span class="v3-mydog-thumb"><img src="' + esc(t) + '" alt="" width="96" height="96" loading="lazy" decoding="async"></span>'
      : '<span class="v3-mydog-thumb is-initial"><span aria-hidden="true">' + esc(String(m.name || '?').slice(0, 1)) + '</span></span>';
    const dObj = { id: m.dogId, name: m.name || m.dogId, room_id: m.room || '' };
    return '<div class="v3-mydog-card">' +
      '<button type="button" class="v3-mydog-open" data-dog-id="' + esc(m.dogId) + '" aria-label="' + esc(m.name || m.dogId) + ' 자세히 보기">' +
        thumb +
        '<span class="v3-mydog-info">' +
          '<strong class="v3-mydog-name">' + esc(m.name || m.dogId) + '</strong>' +
          '<span class="v3-mydog-roomline">' + feedCard.roomBadge(dObj) + '</span>' +
        '</span>' +
      '</button>' +
      '<span class="v3-mydog-go" aria-hidden="true">›</span>' +
    '</div>';
  }).join('');
  el.myDogBody.innerHTML =
    '<div class="v3-mydog-list">' + cards + '</div>' +
    (owner === 'guest' ? '<p class="v3-mydog-note v3-mydog-list-note">이 기기에만 저장돼 있어요</p>' : '');
}

/* ---------- 상태 반영 ---------- */
/* ---------- 닉네임 바꾸기 ---------- */
function nickWho() {
  const p = currentCtx && currentCtx.profile;
  const uid = store.currentUid();
  if (currentState !== 'LOGGED_IN' || !uid || !p || !p.nickname) return null;
  return { uid: String(uid), profile: p, admin: p.role === 'admin' };
}

async function saveNick(nick) {
  const uid = String(store.currentUid() || '');
  const me = 'id=eq.' + encodeURIComponent(uid);
  /* 다른 기기에서 이미 바꿨을 수 있으니 서버 값을 다시 읽고, 겹치는 이름인지 봅니다 */
  const rows = await authService.sbGet('profiles?select=*&limit=1&' + me);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return 'fail';
  if (nickLock(row, uid).locked) { await authService.refreshProfile(uid); return 'locked'; }
  const like = nick.replace(/[%_*\\]/g, '_');
  const list = await authService.sbGet('public_profiles?select=id,nickname&limit=50&nickname=ilike.' + encodeURIComponent(like));
  if (!Array.isArray(list)) return 'fail';
  if (list.some(function (r) { return String(r.id) !== uid && String(r.nickname || '').trim().toLowerCase() === nick.toLowerCase(); })) return 'taken';
  const now = new Date().toISOString();
  const saved = await sbPatch('profiles?' + me, { nickname: nick, nickname_changed_at: now, updated_at: now });
  if (!Array.isArray(saved) || !saved[0]) return 'fail';
  try { localStorage.setItem('naesaba_nick_chg_' + uid, String(Date.parse(now))); } catch (e) { /* 무시 */ }
  await authService.refreshProfile(uid);
  return 'ok';
}

function renderDynamic() {
  if (!el) return;
  const state = currentState;
  const logged = state === 'LOGGED_IN' || state === 'NEEDS_REAUTH';
  const uid = store.currentUid();

  el.loginCard.hidden = state === 'LOGGED_IN';
  el.nickCard.hidden = !nickWho();
  nickBox.render();
  el.actions.hidden = state !== 'LOGGED_IN';
  if (state === 'NEEDS_REAUTH') {
    el.loginOpen.textContent = '다시 로그인';
    el.loginDesc.textContent = '로그인이 만료됐어요. 다시 로그인하면 내 미니룸과 기록이 그대로 이어져요.';
  } else if (state === 'GUEST') {
    el.loginOpen.textContent = '로그인';
    el.loginDesc.textContent = '로그인하면 내 2D 아바타와 대부·대모 아이, 활동 기록이 이 미니룸에 담겨요.';
  }

  refreshAvatar();
  renderMiniDog();
  computeActivity();
  renderActivity();

  const qCount = uid ? syncQueue.countForUid(uid) : 0;
  if (el.queueCard) {
    el.queueCard.hidden = qCount <= 0;
    if (el.queueCount) el.queueCount.textContent = String(qCount);
  }
  el.flush.disabled = state !== 'LOGGED_IN';
  renderMyDog();
}

export function activate() {
  if (el && el.today) el.today.textContent = todayLabel();
  renderDynamic();
  if (currentState === 'LOGGED_IN') {
    const uid = store.currentUid();
    if (uid && uid !== actLoadedUid) loadActivity(uid, false);
  }
}

export function onAuth(state, ctx) {
  currentState = state;
  currentCtx = ctx || {};
  if (!el) return;
  if (state === 'GUEST') { actLoadedUid = ''; act.boardComments = null; act.titles = null; act.world = null; act.posts = null; act.comments = null; act.hearts = null; }
  renderDynamic();
  if (state === 'LOGGED_IN') {
    const uid = store.currentUid();
    if (uid && uid !== actLoadedUid) loadActivity(uid, false);
  }
}

export function refreshDynamic() { if (el) renderDynamic(); }
export function handleSent(item) {
  const uid = item && item.uid ? String(item.uid) : '';
  const p = (item && item.payload) || {};
  if (uid && p.recordId) cache.updateRecord(uid, p.recordId, { synced: true, syncedAt: new Date().toISOString() });
  renderDynamic();
}

/* 같은 탭 재탭 · 새로고침 버튼 — 활동 숫자만 최신으로 다시 (경량) */
export function refresh() {
  refreshAvatar();
  if (currentState === 'LOGGED_IN') {
    const uid = store.currentUid();
    if (uid) return loadActivity(uid, true);
  }
  renderDynamic();
  return Promise.resolve();
}

async function onFlushClick() {
  if (currentState !== 'LOGGED_IN') { el.flushMsg.textContent = '다시 로그인하면 보낼 수 있어요.'; return; }
  el.flush.disabled = true;
  try {
    const res = await syncQueue.flush({ onSent: handleSent });
    renderDynamic();
    if (res && res.sent > 0) el.flushMsg.textContent = res.sent + '건 보냈어요.';
    else if (res && res.reason === 'no_transport') el.flushMsg.textContent = '아직 ' + Math.max(0, res.left - (res.skippedOtherUid || 0)) + '건이 남아 있어요.';
    else if (res && res.reason === 'empty') el.flushMsg.textContent = '보낼 기록이 없어요.';
    else if (res && res.reason === 'not_logged_in') el.flushMsg.textContent = '로그인 상태가 아니라 보내지 않았어요.';
    else el.flushMsg.textContent = '잠시 후 다시 시도해 주세요.';
  } finally { el.flush.disabled = currentState !== 'LOGGED_IN'; }
}

/* ---------- 바로가기 안내 시트 (아직 world3d-v4 주소로 바로 안 열리는 시트) ---------- */
function buildGuide() {
  if (guideBuilt) return;
  guideBuilt = true;
  guideEl = document.createElement('section');
  guideEl.className = 'v4-overlay v4-short-guide-overlay';
  guideEl.id = 'v4-short-guide';
  guideEl.setAttribute('role', 'dialog');
  guideEl.setAttribute('aria-modal', 'true');
  guideEl.setAttribute('aria-labelledby', 'v4mr-guide-title');
  guideEl.innerHTML = [
    '<div class="v4-sheet v4mr-guide" role="document">',
    '  <button type="button" class="v4-overlay-close" data-close aria-label="닫기">×</button>',
    '  <p class="v4mr-guide-badge">내사바 3D</p>',
    '  <h2 class="v4-sheet-title" id="v4mr-guide-title">산책 화면에서 열려요</h2>',
    '  <p class="v4mr-guide-desc" id="v4mr-guide-desc"></p>',
    '  <div class="v4mr-guide-actions">',
    '    <a class="v3-btn v3-tone-teal v3-btn-big v3-btn-wide" id="v4mr-guide-go" href="../world3d-v4/">보호소 가기</a>',
    '    <button type="button" class="v3-btn v3-tone-gray v3-btn-big v3-btn-wide" data-close>닫기</button>',
    '  </div>',
    '</div>',
  ].join('\n');
  overlayManager.registerOverlay({ id: 'shortGuide', el: guideEl, dismissible: true, ttlMs: 5 * 60 * 1000 });
  guideEl.addEventListener('click', function (e) {
    if (e.target === guideEl) { overlayManager.closeOverlay('shortGuide', 'backdrop'); return; }
    if (e.target.closest('[data-close]')) overlayManager.closeOverlay('shortGuide', 'close_button');
  });
}

function openShortGuide(item) {
  buildGuide();
  const t = guideEl.querySelector('#v4mr-guide-title');
  const d = guideEl.querySelector('#v4mr-guide-desc');
  const go = guideEl.querySelector('#v4mr-guide-go');
  if (t) t.textContent = item.title || '산책 화면에서 열려요';
  if (d) d.textContent = item.desc || '';
  if (go) go.setAttribute('href', item.href || '../world3d-v4/');
  overlayManager.openOverlay('shortGuide');
}

/* ---------- 토스트 ---------- */
function showToast(msg) {
  let t = document.getElementById('v4-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'v4-toast'; t.className = 'v4-toast'; t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(function () { t.classList.remove('on'); }, 1800);
}

export function debug() {
  const av = avatarInfo();
  return {
    state: currentState, loadedUid: actLoadedUid, pending: act.loading,
    owner: store.ownerKey(), myDog: store.getMyDog(), myDogs: store.getMyDogs(store.ownerKey()).map(function (m) { return m.dogId; }),
    avatar: av, lv: exp.current().level || levelOf(), title: titleOf(),
    exp: exp.current().progress,
    expBar: el && el.expBox ? { hidden: el.expBox.hidden, width: el.expFill ? el.expFill.style.width : '', next: el.expNext ? el.expNext.textContent : '', pct: el.expPct ? el.expPct.textContent : '' } : null,
    miniDog: el && el.dog ? { hidden: el.dog.hidden, cls: el.dog.firstElementChild ? el.dog.firstElementChild.className : '', petType: el.dog.firstElementChild ? (el.dog.firstElementChild.getAttribute('data-pet-type') || '') : '', src: el.dog.querySelector('img') ? el.dog.querySelector('img').getAttribute('src') : '', imgLoaded: (function () { const im = el.dog.querySelector('img'); return !!(im && im.complete && im.naturalWidth > 0); })(), rect: el.dog.firstElementChild ? (function () { const r = el.dog.firstElementChild.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; })() : null } : null,
    petSticker: (function () { const mineDog = store.getMyDog(store.ownerKey()); if (!mineDog) return null; const lite = store.peekDogLite(mineDog.dogId); return petStickerFor({ name: mineDog.name || mineDog.dogId, room: (lite && lite.room_id) || mineDog.room || '' }); })(),
    avatarRect: el && el.avatar ? (function () { const r = el.avatar.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; })() : null,
    shorts: el ? Array.prototype.map.call(root.querySelectorAll('.v4mr-shorts .v3-short'), function (b) { return b.textContent.trim(); }) : [],
    gender: el && el.gender ? { active: (function () { const b = el.gender.querySelector('[data-gender].is-on'); return b ? b.getAttribute('data-gender') : ''; })(), avatar: avatarInfo() } : null,
    crop: (function () {
      const mineDog = store.getMyDog(store.ownerKey());
      const c = dogCrop.getCrop(mineDog ? mineDog.dogId : '');
      return { dogId: mineDog ? String(mineDog.dogId || '') : '', x: c.x, y: c.y, z: c.z, editBtnCount: root ? root.querySelectorAll('.v4mr-dog-edit').length : 0 };
    })(),
    stats: { posts: act.posts, comments: act.comments, hearts: act.hearts, walks: act.walks, legend: act.legend },
    boardComments: act.boardComments ? act.boardComments.length : null,
    titles: act.titles,
    hasWorld: !!act.world,
  };
}
