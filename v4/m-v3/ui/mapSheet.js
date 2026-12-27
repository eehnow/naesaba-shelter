/* 내사바 v4 · m-v3 · 2D 배치도 시트 (v4.18 · 85번)
   - 방/견사 배지([data-map-room])를 '정확히' 눌렀을 때만 열린다(문서 캡처 단계에서 가로채 stopPropagation —
     이름·아바타·카드 배경을 누르면 그대로 아이 상세가 열린다).
   - 지도: ./assets/map2d/naesaba_2d_map.svg (내사바 1보호소 실측 2D 도면 · viewBox 0 0 584 442.5 · 실측 layout.json)
   - 해당 칸(견사(우) 17번 · 쪼꼬미방 · 고양이방 · 꼬물이방 · 운동장 · 사무실 …)을 그 칸 크기에 맞춰 확대하고
     반짝이는 초록 테두리(폴리곤)로 강조한다. '전체 보기' 로 전체 도면을 볼 수 있다.
   - 닫기: 헤더 뒤로가기 버튼 · 바깥 탭 · ESC · 브라우저/제스처 뒤로가기(popstate → overlayManager) →
     셸의 history 가 한 겹만 걷어 내므로 보던 탭·스크롤 자리 그대로 돌아간다. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import { esc, roomLabel, dogMatchesStatus } from '../data/format.js';
import * as store from '../data/store.js';
import * as link from './link.js';
import { searchAll } from '../data/search.js';
import { BACK_SVG } from './cards.js';

const SEARCH_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4"/><path d="M15.6 15.6 20.5 20.5"/></svg>';

export const MAP_W = 584;
export const MAP_H = 442.5;
const MAP_SVG = './assets/map2d/naesaba_2d_map.svg?v=18';
const ZOOM_MIN = 1.35;
const ZOOM_MAX = 8;
const G_ZOOM_MIN = 1;       /* v4.19: 핀치 줌아웃은 전체 도면(맞춤)까지 */
const G_ZOOM_MAX = 10;      /* v4.19: 핀치 줌인은 칸 하나가 화면을 채울 때까지 */

/* layout.json cells (실측) — [id, 이름, 폴리곤 꼭짓점(0~584 × 0~442.5)] */
const MAP_CELLS = [
  ['L-T1', '견사(좌) 1번', [[138.0,166.1],[148.1,165.5],[149.1,180.6],[139.0,181.3]]],
  ['L-T2', '견사(좌) 2번', [[148.1,165.5],[158.3,164.8],[159.2,180.0],[149.1,180.6]]],
  ['L-T3', '견사(좌) 3번', [[158.3,164.8],[168.4,164.2],[169.4,179.3],[159.2,180.0]]],
  ['L-T4', '견사(좌) 4번', [[168.4,164.2],[178.5,163.5],[179.5,178.7],[169.4,179.3]]],
  ['L-T5', '견사(좌) 5번', [[178.5,163.5],[188.7,162.9],[189.7,178.0],[179.5,178.7]]],
  ['L-T6', '견사(좌) 6번', [[188.7,162.9],[198.8,162.2],[199.8,177.3],[189.7,178.0]]],
  ['L-T7', '견사(좌) 7번', [[198.8,162.2],[209.0,161.6],[209.9,176.7],[199.8,177.3]]],
  ['L-T8', '견사(좌) 8번', [[209.0,161.6],[219.1,160.9],[220.1,176.1],[209.9,176.7]]],
  ['L-T9', '견사(좌) 9번', [[219.1,160.9],[229.2,160.3],[230.2,175.4],[220.1,176.1]]],
  ['L-T10', '견사(좌) 10번', [[229.2,160.3],[239.4,159.6],[240.3,174.7],[230.2,175.4]]],
  ['L-T11', '견사(좌) 11번', [[239.4,159.6],[249.5,159.0],[250.5,174.1],[240.3,174.7]]],
  ['L-T12', '견사(좌) 12번', [[249.5,159.0],[259.6,158.3],[260.6,173.4],[250.5,174.1]]],
  ['L-T13', '견사(좌) 13번', [[259.6,158.3],[269.8,157.7],[270.8,172.8],[260.6,173.4]]],
  ['L-C', '견사(좌) 복도', [[139.0,181.3],[283.7,171.9],[284.2,179.0],[139.4,188.3]]],
  ['L-W', '견사(좌) 창고 통로', [[127.1,182.0],[139.0,181.3],[139.4,188.3],[127.5,189.1]]],
  ['L-B1', '견사(좌) 14번', [[139.4,188.3],[148.6,187.7],[149.6,203.4],[140.4,203.9]]],
  ['L-B2', '견사(좌) 15번', [[148.6,187.7],[157.8,187.1],[158.8,202.8],[149.6,203.4]]],
  ['L-B3', '견사(좌) 16번', [[157.8,187.1],[167.0,186.5],[168.0,202.2],[158.8,202.8]]],
  ['L-B4', '견사(좌) 17번', [[167.0,186.5],[176.1,185.9],[177.2,201.6],[168.0,202.2]]],
  ['L-B5', '견사(좌) 18번', [[176.1,185.9],[185.3,185.3],[186.3,201.0],[177.2,201.6]]],
  ['L-B6', '견사(좌) 19번', [[185.3,185.3],[194.5,184.7],[195.5,200.4],[186.3,201.0]]],
  ['L-B7', '견사(좌) 20번', [[194.5,184.7],[203.7,184.2],[204.7,199.8],[195.5,200.4]]],
  ['L-B8', '견사(좌) 21번', [[203.7,184.2],[212.9,183.6],[213.9,199.2],[204.7,199.8]]],
  ['L-B9', '견사(좌) 22번', [[212.9,183.6],[222.1,183.0],[223.1,198.6],[213.9,199.2]]],
  ['L-B10', '견사(좌) 23번', [[222.1,183.0],[231.2,182.4],[232.2,198.0],[223.1,198.6]]],
  ['L-B11', '견사(좌) 24번', [[231.2,182.4],[240.4,181.8],[241.4,197.4],[232.2,198.0]]],
  ['L-B12', '견사(좌) 25번', [[240.4,181.8],[249.6,181.2],[250.6,196.9],[241.4,197.4]]],
  ['L-B13', '견사(좌) 26번', [[249.6,181.2],[258.8,180.6],[259.8,196.3],[250.6,196.9]]],
  ['L-B14', '견사(좌) 보라 외 2', [[258.8,180.6],[271.2,179.8],[272.2,195.5],[259.8,196.3]]],
  ['R-T1', '견사(우) 1번', [[292.2,156.2],[302.6,155.6],[303.6,170.7],[293.2,171.3]]],
  ['R-T2', '견사(우) 2번', [[302.6,155.6],[313.0,154.9],[314.0,170.0],[303.6,170.7]]],
  ['R-T3', '견사(우) 3번', [[313.0,154.9],[323.4,154.2],[324.4,169.3],[314.0,170.0]]],
  ['R-T4', '견사(우) 4번', [[323.4,154.2],[333.8,153.5],[334.8,168.7],[324.4,169.3]]],
  ['R-T5', '견사(우) 5번', [[333.8,153.5],[344.2,152.9],[345.2,168.0],[334.8,168.7]]],
  ['R-T6', '견사(우) 6번', [[344.2,152.9],[354.6,152.2],[355.6,167.3],[345.2,168.0]]],
  ['R-T7', '견사(우) 7번', [[354.6,152.2],[365.0,151.5],[365.9,166.7],[355.6,167.3]]],
  ['R-T8', '견사(우) 8번', [[365.0,151.5],[375.4,150.9],[376.4,166.0],[365.9,166.7]]],
  ['R-T9', '견사(우) 9번', [[375.4,150.9],[385.8,150.2],[386.8,165.3],[376.4,166.0]]],
  ['R-T10', '견사(우) 10번', [[385.8,150.2],[396.2,149.5],[397.1,164.7],[386.8,165.3]]],
  ['R-T11', '견사(우) 11번', [[396.2,149.5],[406.6,148.9],[407.5,164.0],[397.1,164.7]]],
  ['R-T12', '견사(우) 12번', [[406.6,148.9],[417.0,148.2],[417.9,163.3],[407.5,164.0]]],
  ['R-C', '견사(우) 복도', [[293.2,171.3],[418.5,163.3],[418.9,170.3],[293.6,178.4]]],
  ['R-W', '견사(우) 문앞', [[418.5,163.3],[432.0,162.4],[432.4,169.4],[418.9,170.3]]],
  ['R-B1', '견사(우) 13번', [[293.6,178.4],[304.9,177.6],[305.9,193.3],[294.6,194.0]]],
  ['R-B2', '견사(우) 14번', [[304.9,177.6],[316.2,176.9],[317.2,192.6],[305.9,193.3]]],
  ['R-B3', '견사(우) 15번', [[316.2,176.9],[327.5,176.2],[328.5,191.8],[317.2,192.6]]],
  ['R-B4', '견사(우) 16번', [[327.5,176.2],[338.8,175.5],[339.8,191.1],[328.5,191.8]]],
  ['R-B5', '견사(우) 17번', [[338.8,175.5],[350.1,174.7],[351.1,190.4],[339.8,191.1]]],
  ['R-B6', '견사(우) 18번', [[350.1,174.7],[361.4,174.0],[362.4,189.7],[351.1,190.4]]],
  ['R-B7', '견사(우) 19번', [[361.4,174.0],[372.6,173.3],[373.6,188.9],[362.4,189.7]]],
  ['R-B8', '견사(우) 20번', [[372.6,173.3],[383.9,172.6],[384.9,188.2],[373.6,188.9]]],
  ['R-B9', '견사(우) 21번', [[383.9,172.6],[395.2,171.8],[396.2,187.5],[384.9,188.2]]],
  ['R-B10', '견사(우) 22번', [[395.2,171.8],[406.5,171.1],[407.5,186.8],[396.2,187.5]]],
  ['R-B11', '견사(우) 봄이 외 5', [[406.5,171.1],[419.5,170.3],[420.5,185.9],[407.5,186.8]]],
  ['R-B12', '견사(우) 대형방', [[419.5,170.3],[432.4,169.4],[433.4,185.1],[420.5,185.9]]],
  ['kkomul', '꼬물이방', [[225.4,227.1],[248.2,241.2],[241.1,252.7],[218.3,238.6]]],
  ['jjokomi', '쪼꼬미방', [[213.2,246.9],[236.0,261.0],[228.9,272.5],[206.1,258.4]]],
  ['cat', '고양이방', [[256.1,246.1],[276.4,258.6],[257.1,289.9],[236.8,277.4]]],
  ['office', '사무실', [[276.4,258.6],[310.4,279.5],[291.1,310.9],[257.1,289.9]]],
  ['gani', '간이견사 1', [[170.4,216.8],[182.3,224.1],[172.9,239.3],[161.1,232.0]]],
  ['gani2', '간이견사 2', [[182.3,224.1],[194.2,231.4],[184.8,246.6],[172.9,239.3]]],
  ['yard', '운동장', [[62.8,174.5],[108.2,163.7],[481.4,139.7],[418.5,241.9],[391.2,286.1],[350.1,352.8]]],
  ['mungkeu', '뭉크방', [[326.9,327.3],[331.7,330.3],[327.6,337.0],[322.8,334.0]]],
  ['2-1', '2-1', [[320.5,285.8],[339.9,297.7],[331.5,311.3],[312.2,299.4]]],
  ['2-2', '2-2', [[312.2,299.4],[331.5,311.3],[323.1,324.9],[303.8,312.9]]],
  ['3-1', '3-1', [[363.7,289.5],[382.1,300.9],[371.9,317.4],[353.5,306.1]]],
  ['3-2', '3-2', [[353.5,306.1],[371.9,317.4],[361.7,334.0],[343.3,322.7]]],
  ['3-3', '3-3', [[343.3,322.7],[361.7,334.0],[351.5,350.6],[333.0,339.2]]],
];

const CELLS = MAP_CELLS.map(function (row) {
  const pts = row[2];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i][0] < minX) minX = pts[i][0];
    if (pts[i][0] > maxX) maxX = pts[i][0];
    if (pts[i][1] < minY) minY = pts[i][1];
    if (pts[i][1] > maxY) maxY = pts[i][1];
  }
  return {
    id: row[0], label: row[1], pts: pts,
    ptsStr: pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' '),
    x0: minX, x1: maxX, y0: minY, y1: maxY,
    w: maxX - minX, h: maxY - minY,
    cx: (minX + maxX) / 2, cy: (minY + maxY) / 2,
  };
});
const CELL_BY_ID = new Map();
CELLS.forEach(function (c) { CELL_BY_ID.set(c.id, c); });
/* v4.20: 칸을 탭했을 때 — 넓은 폴리곤(운동장)보다 작은 칸을 우선 골라 낸다 */
const CELLS_BY_AREA = CELLS.slice().sort(function (a, b) { return (a.w * a.h) - (b.w * b.h); });
const FULL_CELL_PX = 24;   /* 화면에서 칸 너비가 이만큼 커지면 칸 안에 모든 아이 이름을 세로로 보여 준다 */

function shortRoomLabel(c) {
  const s = String((c && c.label) || (c && c.id) || '');
  if (s.indexOf('견사(좌) ') === 0) return '좌 ' + s.slice(6);
  if (s.indexOf('견사(우) ') === 0) return '우 ' + s.slice(6);
  return s;
}

/* 배치도에 칸이 있는 방인가 (입양·별이 된 아이·병원·학원 등은 칸이 없다) */
export function hasCell(roomId) {
  const k = String(roomId === undefined || roomId === null ? '' : roomId).trim();
  return !!k && CELL_BY_ID.has(k);
}

let el = null;
let built = false;
let docBound = false;
let viewEl = null;
let worldEl = null;
let polyEl = null;
let haloEl = null;
let tagEl = null;
let nowEl = null;
let allBtn = null;
let labelsEl = null;
let dogsEl = null;
let qEl = null;          /* v4.22: 배치도 안 검색 입력 */
let qClearEl = null;
let hitsEl = null;
let mapQuery = '';
let mapHits = [];        /* [{ id, name, roomId, roomLabel, cellOk }] */
let mapHitIdx = -1;
let labelTimer = 0;
let lastLabelKey = '';
let currentRoom = '';
let showAll = false;
/* v4.20: 검색으로 찾은 아이 — 배치도를 열 때 그 아이의 방(칸)을 초록색으로 자동 선택·강조 */
let lastSearchedDogId = '';
export function noteDog(dogId) { lastSearchedDogId = String(dogId || ''); }
export function lastSearched() { return lastSearchedDogId; }
let zoom = 1, tx = 0, ty = 0;
let layoutTimers = [];
/* v4.19 추가 지시: 손가락 핀치 줌 + 확대 후 자유 드래그 패닝 (+ 작은 − / + 버튼 · 휠 줌) */
const pointers = new Map();
let gesture = null;
let zinBtn = null, zoutBtn = null;

function build() {
  if (built) return;
  built = true;
  el = document.createElement('section');
  el.className = 'v4-overlay v2-detail-overlay';
  el.id = 'v4-map-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'v4-map-title');
  el.innerHTML =
    '<div class="v2-detail-sheet v4map-sheet" role="document">' +
      '<header class="v2-detail-bar">' +
        '<button type="button" class="v2-icon-btn" data-close aria-label="닫기">' + BACK_SVG + '</button>' +
        '<span class="v2-detail-bar-title" id="v4-map-title">배치도</span>' +
        '<span class="v2-icon-spacer" aria-hidden="true"></span>' +
      '</header>' +
      '<div class="v2-detail-body v4map-body">' +
        '<div class="v4map-top">' +
          '<div class="v4map-search" role="search">' +
            '<span class="v4map-search-ico" aria-hidden="true">' + SEARCH_SVG + '</span>' +
            '<input type="search" id="v4map-q" class="v4map-q" placeholder="아이 이름 검색 (초성 ㅅㅁ)" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="배치도에서 아이 이름 검색">' +
            '<button type="button" class="v4map-qclear" id="v4map-q-clear" hidden aria-label="검색어 지우기">×</button>' +
          '</div>' +
          '<button type="button" class="v3-btn v3-tone-gray v3-btn-sm" id="v4map-all">전체 보기</button>' +
        '</div>' +
        '<div class="v4map-bar">' +
          '<span class="v3-room-badge v4map-now" id="v4map-now">방</span>' +
          '<div class="v4map-hits" id="v4map-hits" aria-live="polite" aria-label="검색된 아이" hidden></div>' +
        '</div>' +
        '<div class="v4map-view" id="v4map-view" aria-label="배치도 — 확대·강조된 칸을 보여 줍니다">' +
          '<div class="v4map-world" id="v4map-world">' +
            '<img class="v4map-img" id="v4map-img" src="' + MAP_SVG + '" alt="내사바 1보호소 2D 실측 배치도" draggable="false" decoding="async">' +
            '<svg class="v4map-hl" id="v4map-hl" viewBox="0 0 ' + MAP_W + ' ' + MAP_H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
              '<polygon id="v4map-halo" points=""></polygon>' +
              '<polygon id="v4map-poly" points=""></polygon>' +
            '</svg>' +
            /* v4.20: 견사 칸 아이 이름 라벨 충 */
            '<div class="v4map-labels" id="v4map-labels" aria-hidden="true"></div>' +
          '</div>' +
          '<div class="v4map-tag" id="v4map-tag" hidden></div>' +
          '<div class="v4map-zoombtns" aria-label="배치도 확대·축소">' +
            '<button type="button" class="v4map-zbtn" id="v4map-zin" aria-label="확대">+</button>' +
            '<button type="button" class="v4map-zbtn" id="v4map-zout" aria-label="축소">−</button>' +
          '</div>' +
        '</div>' +
        /* v4.20: 고른 칸 아이 이름 칩 — 탭하면 아이 자세히로 */
        '<div class="v4map-dogs" id="v4map-dogs" hidden></div>' +
        '<p class="v4map-note" id="v4map-note">돗보기로 아이 이름을 찾으면 그 방이 초록색으로 강조돼요 · 이름 칩을 누르면 아이 자세히로 가요.</p>' +
      '</div>' +
    '</div>';

  viewEl = el.querySelector('#v4map-view');
  worldEl = el.querySelector('#v4map-world');
  polyEl = el.querySelector('#v4map-poly');
  haloEl = el.querySelector('#v4map-halo');
  tagEl = el.querySelector('#v4map-tag');
  nowEl = el.querySelector('#v4map-now');
  allBtn = el.querySelector('#v4map-all');
  labelsEl = el.querySelector('#v4map-labels');
  dogsEl = el.querySelector('#v4map-dogs');
  zinBtn = el.querySelector('#v4map-zin');
  zoutBtn = el.querySelector('#v4map-zout');
  qEl = el.querySelector('#v4map-q');
  qClearEl = el.querySelector('#v4map-q-clear');
  hitsEl = el.querySelector('#v4map-hits');
  bindSearch();
  bindGestures();

  if (dogsEl) dogsEl.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('[data-map-dog]') : null;
    if (!b) return;
    const id = b.getAttribute('data-map-dog');
    if (!id) return;
    close();
    link.openDog(id);
  });

  overlayManager.registerOverlay({
    id: 'map',
    el: el,
    dismissible: true,
    ttlMs: 15 * 60 * 1000,
    onClose: function () {
      clearTimers(); currentRoom = ''; showAll = false; pointers.clear(); gesture = null;
      if (dogsEl) { dogsEl.hidden = true; dogsEl.innerHTML = ''; }
      if (labelsEl) labelsEl.innerHTML = '';
      resetSearchState();
      lastLabelKey = '';
    },
  });

  el.addEventListener('click', function (e) {
    if (e.target === el) { overlayManager.closeOverlay('map', 'backdrop'); return; }
    if (e.target.closest('[data-close]')) { overlayManager.closeOverlay('map', 'close_button'); return; }
    if (e.target.closest('#v4map-all')) {
      showAll = !showAll;
      allBtn.textContent = showAll ? '고른 칸 보기' : '전체 보기';
      layout(showAll);
    }
  });
  el.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('#v4map-zin')) { zoomStep(1.5); e.preventDefault(); }
    else if (e.target.closest('#v4map-zout')) { zoomStep(1 / 1.5); e.preventDefault(); }
  });
  window.addEventListener('resize', function () { if (isOpen()) layout(showAll); });
  window.addEventListener('orientationchange', function () { if (isOpen()) setTimeout(function () { layout(showAll); }, 120); });
}

/* ---------- v4.22: 배치도 안 검색 돋보기 — 아이 이름(초성 가능)을 찾으면 그 방(칸)을 초록색으로 강조하고 바로 확대 ---------- */
function bindSearch() {
  if (qEl && !qEl.__bound) {
    qEl.__bound = true;
    qEl.addEventListener('input', onMapQueryInput);
    qEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); try { qEl.blur(); } catch (er) { /* 무시 */ } }
    });
  }
  if (qClearEl && !qClearEl.__bound) {
    qClearEl.__bound = true;
    qClearEl.addEventListener('click', function () {
      clearMapSearch();
      try { qEl.focus({ preventScroll: true }); } catch (er) { /* 무시 */ }
    });
  }
  if (hitsEl && !hitsEl.__bound) {
    hitsEl.__bound = true;
    hitsEl.addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('[data-hit-idx]') : null;
      if (!b) return;
      const idx = Number(b.getAttribute('data-hit-idx'));
      if (idx >= 0) focusHit(idx, true);
    });
  }
}

function resetSearchState() {
  mapQuery = ''; mapHits = []; mapHitIdx = -1;
  if (qEl) qEl.value = '';
  if (qClearEl) qClearEl.hidden = true;
  if (hitsEl) { hitsEl.hidden = true; hitsEl.innerHTML = ''; }
}

function onMapQueryInput() {
  if (!qEl) return;
  const raw = String(qEl.value || '');
  const q = raw.trim();
  if (qClearEl) qClearEl.hidden = !raw;
  mapQuery = q;
  if (!q) { mapHits = []; mapHitIdx = -1; renderHits(); clearSearchSelection(); return; }
  let rows = store.peekDogsIndex();
  if (!rows || !rows.length) {
    /* 아이 명부가 아직 없으면 한 번 받아 다시 검색(읽기 1회) */
    store.loadDogsIndex().then(function () {
      if (!isOpen() || !qEl) return;
      if (String(qEl.value || '').trim() !== q) return;
      onMapQueryInput();
    }).catch(function () { /* 명부가 없으면 검색 결과 없음으로 둔다 */ });
    rows = rows || [];
  }
  const res = searchAll(q, { dogs: rows }).dogs || [];
  mapHits = res.map(function (d) {
    const rid = String(d.room_id || '').trim();
    return {
      id: String(d.id || ''), name: String(d.name || '아이'), roomId: rid,
      roomLabel: rid ? roomLabel(rid) : '방 없음', cellOk: !!rid && CELL_BY_ID.has(rid),
    };
  });
  let idx = -1;
  for (let i = 0; i < mapHits.length; i++) { if (mapHits[i].cellOk) { idx = i; break; } }
  mapHitIdx = idx;
  if (idx >= 0) focusHit(idx, false);
  else renderHits();
}

function renderHits() {
  if (!hitsEl) return;
  if (!mapQuery) { hitsEl.hidden = true; hitsEl.innerHTML = ''; return; }
  hitsEl.hidden = false;
  if (!mapHits.length) {
    hitsEl.innerHTML = '<span class="v4map-hitmsg">‘' + esc(mapQuery) + '’에 맞는 아이가 없어요</span>';
    return;
  }
  hitsEl.innerHTML = mapHits.map(function (h, i) {
    if (!h.cellOk) {
      return '<span class="v4map-hit is-off">' + esc(h.name) + '<small>' + esc(h.roomLabel) + ' · 배치도에 방 없음</small></span>';
    }
    const on = i === mapHitIdx;
    const c = CELL_BY_ID.get(h.roomId);
    return '<button type="button" class="v4map-hit' + (on ? ' is-on' : '') + '" data-hit-idx="' + i + '"' + (on ? ' aria-current="true"' : '') + '>' +
      esc(h.name) + '<small>' + esc(shortRoomLabel(c)) + '</small></button>';
  }).join('');
}

function focusHit(idx, fromTap) {
  const h = mapHits[idx];
  if (!h || !h.cellOk) return;
  mapHitIdx = idx;
  lastSearchedDogId = h.id;
  showAll = false;                     /* 검색한 아이의 방으로 바로 확대 — 초록 강조가 화면에 바로 들어온다 */
  if (allBtn) { allBtn.hidden = false; allBtn.textContent = '전체 보기'; }
  selectRoom(h.roomId);
  if (viewEl && worldEl) layout(false);
  renderHits();
  renderDogChips();
  if (fromTap && hitsEl) {
    try {
      const on = hitsEl.querySelector('.v4map-hit.is-on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } catch (eS) { /* 무시 */ }
  }
}

/* 검색어를 지우면 초록 강조·방 선택을 거두고 전체 배치도로 돌아간다 */
function clearSearchSelection() {
  lastSearchedDogId = '';
  showAll = true;
  if (allBtn) { allBtn.hidden = true; allBtn.textContent = '전체 보기'; }
  currentRoom = '';
  if (nowEl) nowEl.textContent = '1보호소 전체 배치도';
  paintHighlight();
  renderDogChips();
  renderLabels();
  if (viewEl && worldEl) layout(true);
}

function clearMapSearch() {
  mapQuery = ''; mapHits = []; mapHitIdx = -1;
  if (qEl) qEl.value = '';
  if (qClearEl) qClearEl.hidden = true;
  renderHits();
  clearSearchSelection();
}

function clearTimers() {
  layoutTimers.forEach(function (t) { clearTimeout(t); });
  layoutTimers = [];
}

/* 보기 영역 안에 지도를 맞추고, 고른 칸이 보이도록 확대·이동한다 */
function metrics() {
  const vw = viewEl.clientWidth, vh = viewEl.clientHeight;
  const base = Math.min(vw / MAP_W, vh / MAP_H);
  return { vw: vw, vh: vh, base: base };
}

/* 현재 zoom·tx·ty 를 화면에 반영한다(확대·핀치·패닝·버튼 모두 이 함수 하나로) */
function applyView(z, nx, ny) {
  if (!viewEl || !worldEl) return;
  const m = metrics();
  if (m.vw < 10 || m.vh < 10) return;
  const b = m.base;
  z = Math.max(G_ZOOM_MIN, Math.min(G_ZOOM_MAX, z));
  const sw = MAP_W * b * z, sh = MAP_H * b * z;
  if (sw > m.vw) nx = Math.max(m.vw - sw, Math.min(0, nx)); else nx = (m.vw - sw) / 2;
  if (sh > m.vh) ny = Math.max(m.vh - sh, Math.min(0, ny)); else ny = (m.vh - sh) / 2;
  zoom = z; tx = nx; ty = ny;
  worldEl.style.width = sw.toFixed(2) + 'px';
  worldEl.style.height = sh.toFixed(2) + 'px';
  worldEl.style.transform = 'translate3d(' + nx.toFixed(2) + 'px,' + ny.toFixed(2) + 'px,0)';
  /* 테두리 두께를 화면 픽셀 기준으로 유지 (SVG 좌표 = 지도 단위 1개 → base*z px) */
  const pxPerUnit = b * z;
  if (polyEl) polyEl.style.strokeWidth = (4 / pxPerUnit).toFixed(3) + 'px';
  if (haloEl) haloEl.style.strokeWidth = (9 / pxPerUnit).toFixed(3) + 'px';

  const c = CELL_BY_ID.get(currentRoom);
  if (c && tagEl) {
    let lx = c.cx * pxPerUnit + nx;
    const cellTop = c.y0 * pxPerUnit + ny;
    let ly = cellTop - 8;
    if (ly < 54) ly = c.y1 * pxPerUnit + ny + 26;
    lx = Math.max(64, Math.min(m.vw - 64, lx));
    ly = Math.max(54, Math.min(m.vh - 14, ly));
    paintTagInner(c);
    tagEl.hidden = false;
    tagEl.style.left = lx.toFixed(1) + 'px';
    tagEl.style.top = ly.toFixed(1) + 'px';
  } else if (tagEl) {
    tagEl.hidden = true;
  }
  if (zinBtn) zinBtn.disabled = zoom >= G_ZOOM_MAX - 0.001;
  if (zoutBtn) zoutBtn.disabled = zoom <= G_ZOOM_MIN + 0.001;
  queueLabels();
}

function layout(overview) {
  if (!viewEl || !worldEl) return;
  const m = metrics();
  if (m.vw < 10 || m.vh < 10) return;
  const c = CELL_BY_ID.get(currentRoom);
  let z = 1;
  if (c && !overview) {
    const maxDim = Math.max(6, c.w, c.h);
    const targetPx = Math.min(m.vw * 0.56, m.vh * 0.36);
    z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, targetPx / (maxDim * m.base)));
  }
  let nx, ny;
  if (c && !overview) {
    nx = m.vw / 2 - c.cx * m.base * z;
    ny = m.vh / 2 - c.cy * m.base * z;
  } else {
    nx = (m.vw - MAP_W * m.base * z) / 2;
    ny = (m.vh - MAP_H * m.base * z) / 2;
  }
  applyView(z, nx, ny);
}

/* v4.19(추가 지시): 확대·축소 — 화면 가운데(또는 지정한 점)를 중심으로 비율만큼 */
function zoomStep(factor, cx, cy) {
  if (!viewEl) return;
  const m = metrics();
  const px = (cx === undefined || cx === null) ? m.vw / 2 : cx;
  const py = (cy === undefined || cy === null) ? m.vh / 2 : cy;
  const nz = Math.max(G_ZOOM_MIN, Math.min(G_ZOOM_MAX, zoom * factor));
  if (Math.abs(nz - zoom) < 0.0001) return;
  /* 화면의 그 점 아래에 있던 지도 좌표를 그대로 붙잡는다 */
  const mapX = (px - tx) / (m.base * zoom);
  const mapY = (py - ty) / (m.base * zoom);
  applyView(nz, px - mapX * m.base * nz, py - mapY * m.base * nz);
  if (showAll && zoom > 1.02) { /* 전체 보기를 누른 상태에서도 자유롭게 확대 */ }
}

function dist2(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function mid2(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

/* 손가락 1개 = 확대 후 드래그 패닝 · 손가락 2개 = 핀치 줌인/줌아웃 · 마우스 휠 = 줌 */
function bindGestures() {
  if (!viewEl || viewEl.__bound) return;
  viewEl.__bound = true;
  const local = function (e) { const r = viewEl.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  let lastTap = 0;            /* 더블탭 판정 — 핀치·드래그·멀티터치가 끼면 초기화 */
  let skipTap = false;

  viewEl.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('.v4map-zbtn')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = local(e);
    pointers.set(e.pointerId, p);
    try { viewEl.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
    if (pointers.size === 1) {
      gesture = { mode: 'pan', pid: e.pointerId, sx: p.x, sy: p.y, tx0: tx, ty0: ty, moved: false, lx: p.x, ly: p.y };
    } else if (pointers.size === 2) {
      lastTap = 0;            /* 두 손가락 = 핀치 — 더블탭 아님 */
      const pts = Array.from(pointers.values());
      gesture = { mode: 'pinch', d0: Math.max(1, dist2(pts[0], pts[1])), z0: zoom, tx0: tx, ty0: ty, mid0: mid2(pts[0], pts[1]) };
    }
  });

  viewEl.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (!gesture) return;
    const m = metrics();
    if (gesture.mode === 'pan' && gesture.pid === e.pointerId) {
      const dx = p.x - gesture.sx, dy = p.y - gesture.sy;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) { gesture.moved = true; lastTap = 0; }
      /* 도면이 화면보다 넓거나 높을 때만 자유 이동 (양 끝은 applyView 가 막아 준다) */
      applyView(zoom, gesture.tx0 + dx, gesture.ty0 + dy);
    } else if (gesture.mode === 'pinch' && pointers.size >= 2) {
      const pts = Array.from(pointers.values()).slice(0, 2);
      const d = Math.max(1, dist2(pts[0], pts[1]));
      const mid = mid2(pts[0], pts[1]);
      const nz = Math.max(G_ZOOM_MIN, Math.min(G_ZOOM_MAX, gesture.z0 * (d / gesture.d0)));
      /* 핀치 시작 때 가운데 아래에 있던 지도 좌표를 지금 가운데에 붙잡는다 */
      const mapX = (gesture.mid0.x - gesture.tx0) / (m.base * gesture.z0);
      const mapY = (gesture.mid0.y - gesture.ty0) / (m.base * gesture.z0);
      applyView(nz, mid.x - mapX * m.base * nz, mid.y - mapY * m.base * nz);
    }
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  const endPointer = function (e) {
    if (!pointers.has(e.pointerId)) return;
    const multi = pointers.size >= 2 || (gesture && gesture.mode === 'pinch');
    const moved = !!(gesture && gesture.moved);
    const wasPan = !!(gesture && gesture.mode === 'pan' && gesture.pid === e.pointerId);
    const tapLocal = wasPan ? { x: gesture.lx, y: gesture.ly } : null;
    pointers.delete(e.pointerId);
    if (multi) { lastTap = 0; skipTap = true; }
    else if (moved) { skipTap = true; }
    if (pointers.size === 0) {
      const isTap = wasPan && !moved && !multi;
      gesture = null;
      if (isTap && tapLocal) handleMapTap(tapLocal.x, tapLocal.y);
      return;
    }
    if (pointers.size === 1) {
      /* 두 손가락 중 하나만 남으면 남은 손가락으로 이어서 패닝 — 핀치에서 이어진 포인터는 탭이 아니다 */
      const rest = Array.from(pointers.entries())[0];
      gesture = { mode: 'pan', pid: rest[0], sx: rest[1].x, sy: rest[1].y, tx0: tx, ty0: ty, moved: !!multi, lx: rest[1].x, ly: rest[1].y };
    }
  };
  viewEl.addEventListener('pointerup', endPointer);
  viewEl.addEventListener('pointercancel', endPointer);

  /* 마우스 휠(트랙패드 포함) — 커서 자리를 중심으로 확대·축소 */
  viewEl.addEventListener('wheel', function (e) {
    e.preventDefault();
    const p = local(e);
    const factor = Math.exp(-e.deltaY * 0.0016);
    zoomStep(factor, p.x, p.y);
  }, { passive: false });

  /* 더블탭 → 그 자리를 중심으로 한 단계 확대 (핀치·드래그 뒤에는 판정하지 않는다) */
  viewEl.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'mouse') return;
    if (skipTap) { skipTap = false; lastTap = 0; return; }
    if (pointers.size > 0) return;
    const now = Date.now();
    if (now - lastTap < 320) {
      const p = local(e);
      zoomStep(zoom < 2.4 ? 2 : 1.6, p.x, p.y);
      lastTap = 0;
    } else lastTap = now;
  });
}

/* 강조 폴리곤 — 칸 테두리(지도 자체의 진한 초록 선)와 겹쳐도 눈에 띄게 살짝 바깥으로 부풀려 + 흰 테두리 후광 */
const HIGHLIGHT_GROW = 1.16;
function growPoints(c) {
  return c.pts.map(function (p) {
    const x = c.cx + (p[0] - c.cx) * HIGHLIGHT_GROW;
    const y = c.cy + (p[1] - c.cy) * HIGHLIGHT_GROW;
    return x.toFixed(2) + ',' + y.toFixed(2);
  }).join(' ');
}

function paintHighlight() {
  const c = CELL_BY_ID.get(currentRoom);
  if (!polyEl) return;
  if (!c) { polyEl.setAttribute('points', ''); if (haloEl) haloEl.setAttribute('points', ''); return; }
  const pts = growPoints(c);
  polyEl.setAttribute('points', pts);
  if (haloEl) haloEl.setAttribute('points', pts);
}

/* ---------- v4.20: 견사 칸 아이 이름 라벨 · 칸 탭 → 아이 이름 칩 · 이름 탭 → 아이 자세히 ---------- */
let roomCacheRows = null, roomCacheLen = -1, roomCacheMap = null;

function roomDogsMap() {
  const rows = store.peekDogsIndex() || [];
  if (roomCacheMap && roomCacheRows === rows && roomCacheLen === rows.length) return roomCacheMap;
  const by = new Map();
  rows.forEach(function (d) {
    if (!d || !dogMatchesStatus(d, 'all')) return;
    const rid = String(d.room_id || '').trim();
    if (!rid || !CELL_BY_ID.has(rid)) return;
    let arr = by.get(rid);
    if (!arr) { arr = []; by.set(rid, arr); }
    arr.push({ id: String(d.id || ''), name: String(d.name || '아이') });
  });
  roomCacheRows = rows; roomCacheLen = rows.length; roomCacheMap = by;
  return by;
}

function paintTagInner(c) {
  if (!tagEl || !c) return;
  const ds = roomDogsMap().get(c.id) || [];
  tagEl.innerHTML = '<span class="v4map-tag-room">' + esc(c.label) + '</span>' +
    (ds.length ? '<span class="v4map-tag-dogs">' + esc(ds.map(function (d) { return d.name; }).join(' · ')) + '</span>' : '');
}

function labelKey() {
  const rows = store.peekDogsIndex() || [];
  const m = viewEl ? metrics() : { base: 0 };
  return zoom.toFixed(3) + '|' + m.base.toFixed(3) + '|' + currentRoom + '|' + rows.length;
}

function queueLabels() {
  if (!labelsEl) return;
  if (labelKey() === lastLabelKey) return;
  if (labelTimer) return;
  labelTimer = setTimeout(function () {
    labelTimer = 0;
    if (!labelsEl) return;
    if (labelKey() !== lastLabelKey) renderLabels();
  }, 20);
}

function renderLabels() {
  if (!labelsEl || !viewEl) return;
  const m = metrics();
  const by = roomDogsMap();
  const list = [];
  CELLS.forEach(function (c) {
    const ds = by.get(c.id) || [];
    const cellPx = c.w * m.base * zoom;
    const selected = c.id === currentRoom;
    /* 줌 2× 이상 + 칸이 충분히 클 때만 칸 안 전체 이름 — 줌아웃에선 대표 방 이름·수만 */
    const full = zoom >= 2.0 && cellPx >= FULL_CELL_PX;
    const many = ds.length > 8;
    if (!full && !ds.length) return;
    const xp = (c.cx / MAP_W * 100).toFixed(3);
    const yp = (c.cy / MAP_H * 100).toFixed(3);
    let inner;
    if (full) {
      inner = '<span class="v4map-lb-room">' + esc(shortRoomLabel(c)) + '</span>';
      if (ds.length) inner += '<span class="v4map-lb-names">' + ds.map(function (d) {
        return '<span class="v4map-lb-name">' + esc(d.name) + '</span>';
      }).join('') + '</span>';
    } else {
      inner = '<span class="v4map-lb-room">' + esc(shortRoomLabel(c)) + '</span><span class="v4map-lb-count"> · ' + ds.length + '</span>';
    }
    const cls = 'v4map-lb ' + (full ? 'is-full' : 'is-compact') + (many ? ' is-many' : '') + (ds.length ? ' has-dogs' : ' is-empty') + (selected ? ' is-selected' : '');
    list.push({ c: c, n: ds.length, cls: cls, xp: xp, yp: yp, inner: inner });
  });
  labelsEl.innerHTML = list.map(function (it) {
    return '<div class="' + it.cls + '" data-lb-room="' + esc(it.c.id) + '" data-n="' + it.n + '" style="left:' + it.xp + '%;top:' + it.yp + '%">' + it.inner + '</div>';
  }).join('');
  lastLabelKey = labelKey();
  crowdLabels();
  requestAnimationFrame(function () { if (labelsEl) crowdLabels(); });
}

/* 줌아웃(작은 칸)에선 겹치지 않게 — 아이 많은 칸(·고른 칸) 우선으로 빈 자리에만 남긴다 */
function crowdLabels() {
  if (!labelsEl) return;
  const els = Array.prototype.slice.call(labelsEl.querySelectorAll('.v4map-lb.is-compact'));
  if (!els.length) return;
  els.sort(function (a, b) {
    const sa = a.classList.contains('is-selected') ? 1000 : 0;
    const sb = b.classList.contains('is-selected') ? 1000 : 0;
    return (sb + (+b.getAttribute('data-n') || 0)) - (sa + (+a.getAttribute('data-n') || 0));
  });
  const placed = [];
  els.forEach(function (e) {
    e.style.visibility = 'visible';
    const r = e.getBoundingClientRect();
    if (r.width < 1) return;
    let hit = false;
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      if (r.left < p.r + 2 && r.right > p.l - 2 && r.top < p.b + 2 && r.bottom > p.t - 2) { hit = true; break; }
    }
    if (hit && !e.classList.contains('is-selected')) e.style.visibility = 'hidden';
    else placed.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
  });
}

function pointInPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function handleMapTap(lx, ly) {
  const m = metrics();
  if (m.base <= 0) return;
  const mx = (lx - tx) / (m.base * zoom);
  const my = (ly - ty) / (m.base * zoom);
  let hit = null;
  for (let i = 0; i < CELLS_BY_AREA.length; i++) {
    if (pointInPoly(CELLS_BY_AREA[i].pts, mx, my)) { hit = CELLS_BY_AREA[i]; break; }
  }
  selectRoom(hit ? hit.id : '');
}

function selectRoom(rid) {
  const k = String(rid || '').trim();
  if (k && !CELL_BY_ID.has(k)) return;
  if (k === currentRoom) return;
  currentRoom = k;
  const c = k ? CELL_BY_ID.get(k) : null;
  if (nowEl) nowEl.textContent = k ? roomLabel(k) : '1보호소 전체 배치도';
  if (allBtn) { allBtn.hidden = !k; allBtn.textContent = showAll ? '고른 칸 보기' : '전체 보기'; }
  paintHighlight();
  renderDogChips();
  renderLabels();
  if (viewEl && worldEl) applyView(zoom, tx, ty);
}

function renderDogChips() {
  if (!dogsEl) return;
  const c = currentRoom ? CELL_BY_ID.get(currentRoom) : null;
  if (!c) { dogsEl.hidden = true; dogsEl.innerHTML = ''; return; }
  const ds = roomDogsMap().get(c.id) || [];
  dogsEl.hidden = false;
  if (!ds.length) {
    dogsEl.innerHTML = '<span class="v4map-dogs-title">' + esc(shortRoomLabel(c)) + '</span><span class="v4map-dogs-empty">이 칸에는 아직 아이가 없어요</span>';
    return;
  }
  dogsEl.innerHTML = '<span class="v4map-dogs-title">' + esc(shortRoomLabel(c)) + ' · ' + ds.length + '명</span>' +
    ds.map(function (d) {
      const focus = d.id && d.id === lastSearchedDogId ? ' is-focus' : '';
      return '<button type="button" class="v4map-dogchip' + focus + '" data-map-dog="' + esc(d.id) + '">' + esc(d.name) + '</button>';
    }).join('');
}

export function open(roomId) {
  let rid = String(roomId === undefined || roomId === null ? '' : roomId).trim();
  /* v4.20: 방을 지정하지 않고 열 때 — 검색으로 선택/발견한 아이의 방(칸)이 있으면 초록 선택·강조 */
  if (!rid && lastSearchedDogId) {
    try {
      const rows = store.peekDogsIndex() || [];
      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i].id) === lastSearchedDogId) {
          const rr = String(rows[i].room_id || '').trim();
          if (rr && CELL_BY_ID.has(rr)) rid = rr;
          break;
        }
      }
    } catch (e0) { /* 무시 */ }
  }
  if (rid && !CELL_BY_ID.has(rid)) return false;   /* 방을 안 주면(견사·방 전체) 전체 배치도만 연다 */
  build();
  clearTimers();
  pointers.clear(); gesture = null;
  currentRoom = rid;
  resetSearchState();
  /* v4.19 보충 지시: '2D 줌아웃' 스타일 — 처음엔 전체 배치도가 한눈에 보이게(강조된 견사 표시),
     거기서 핀치/더블탭으로 줌인·줌아웃 + 드래그 이동. '고른 칸 보기' 로 그 칸에 바로 확대도 가능. */
  showAll = true;
  nowEl.textContent = rid ? roomLabel(rid) : '1보호소 전체 배치도';
  allBtn.hidden = !rid;
  allBtn.textContent = '고른 칸 보기';
  paintHighlight();
  renderDogChips();
  overlayManager.openOverlay('map');
  /* 시트가 화면에 붙는 순간 바로 한 번 재고, 레이아웃이 늦게 잡히는 기기까지 2번 더 보정 */
  try { layout(showAll); } catch (e) {}
  try { renderLabels(); } catch (eL) {}
  requestAnimationFrame(function () { try { layout(showAll); } catch (e) {} });
  layoutTimers.push(setTimeout(function () { try { layout(showAll); } catch (e) {} }, 60));
  layoutTimers.push(setTimeout(function () { try { layout(showAll); } catch (e) {} }, 220));
  /* 아이 명부가 아직 없으면 한 번 받아 라벨·이름 칩을 채운다(읽기 1회) */
  try {
    const peek = store.peekDogsIndex();
    if (!peek || !peek.length) {
      store.loadDogsIndex().then(function () {
        if (!isOpen()) return;
        renderLabels(); renderDogChips();
        if (viewEl && worldEl) applyView(zoom, tx, ty);
      }).catch(function () {});
    }
  } catch (eDogs) { /* 무시 */ }
  return true;
}

export function close() { overlayManager.closeOverlay('map', 'closed'); }
export function isOpen() { return overlayManager.getStack().indexOf('map') >= 0; }

function onDocClick(e) {
  const t = e.target;
  if (!t || !t.closest) return;
  const b = t.closest('[data-map-room]');
  if (!b) return;
  /* 방 배지 자체를 눌렀을 때만 — 카드·이름 클릭(아이 상세)으로 번지지 않게 캡처 단계에서 멈춘다 */
  e.preventDefault();
  e.stopPropagation();
  open(b.getAttribute('data-map-room'));
}

export function initMapSheet() {
  if (docBound) return;
  docBound = true;
  document.addEventListener('click', onDocClick, true);
  window.addEventListener('v4:data', function (e) {
    if (!isOpen()) return;
    if (e && e.detail && e.detail.what === 'dogs') {
      renderLabels(); renderDogChips();
      if (viewEl && worldEl) applyView(zoom, tx, ty);
    }
  });
}

export function debug() {
  const v = viewEl ? viewEl.getBoundingClientRect() : null;
  const c = CELL_BY_ID.get(currentRoom);
  const lbs = labelsEl ? labelsEl.querySelectorAll('.v4map-lb') : [];
  return {
    open: isOpen(), roomId: currentRoom, label: c ? c.label : '',
    zoom: Math.round(zoom * 100) / 100, tx: Math.round(tx), ty: Math.round(ty),
    zMin: G_ZOOM_MIN, zMax: G_ZOOM_MAX, pointers: pointers.size,
    canPanX: !!(viewEl && worldEl && worldEl.getBoundingClientRect().width > viewEl.clientWidth + 1),
    canPanY: !!(viewEl && worldEl && worldEl.getBoundingClientRect().height > viewEl.clientHeight + 1),
    showAll: showAll,
    polygon: polyEl ? (polyEl.getAttribute('points') || '') : '',
    tag: c ? c.label : '',
    tagDogs: tagEl && tagEl.querySelector('.v4map-tag-dogs') ? tagEl.querySelector('.v4map-tag-dogs').textContent : '',
    now: nowEl ? nowEl.textContent : '',
    view: v ? { w: Math.round(v.width), h: Math.round(v.height) } : null,
    world: worldEl ? { w: Math.round(worldEl.getBoundingClientRect().width), h: Math.round(worldEl.getBoundingClientRect().height) } : null,
    imgLoaded: (function () { const im = el && el.querySelector('#v4map-img'); return !!(im && im.complete && im.naturalWidth > 0); })(),
    labels: lbs.length,
    labelsVisible: Array.prototype.filter.call(lbs, function (e) { return e.style.visibility !== 'hidden'; }).length,
    fullLabels: labelsEl ? labelsEl.querySelectorAll('.v4map-lb.is-full').length : 0,
    labelTexts: Array.prototype.map.call(lbs, function (e) { return e.textContent.trim(); }),
    visibleLabelRooms: Array.prototype.filter.call(lbs, function (e) { return e.style.visibility !== 'hidden'; }).map(function (e) { return e.getAttribute('data-lb-room'); }),
    dogsBarHidden: dogsEl ? dogsEl.hidden : true,
    dogChips: dogsEl ? Array.prototype.map.call(dogsEl.querySelectorAll('.v4map-dogchip'), function (b) { return { id: b.getAttribute('data-map-dog'), name: b.textContent.trim() }; }) : [],
    dogsBarText: dogsEl ? dogsEl.textContent.trim() : '',
    fullCellPx: FULL_CELL_PX,
    lastSearched: lastSearchedDogId,
    focusChip: dogsEl && dogsEl.querySelector('.v4map-dogchip.is-focus') ? dogsEl.querySelector('.v4map-dogchip.is-focus').textContent.trim() : '',
    search: {
      hasInput: !!qEl, query: mapQuery, hits: mapHits.length, hitIdx: mapHitIdx,
      hitNames: mapHits.map(function (h) { return h.name; }),
      hitRooms: mapHits.map(function (h) { return h.roomId; }),
      activeHit: (mapHitIdx >= 0 && mapHits[mapHitIdx]) ? (mapHits[mapHitIdx].name + '@' + mapHits[mapHitIdx].roomId) : '',
      hitsHidden: hitsEl ? hitsEl.hidden : null,
      allBtnText: allBtn ? allBtn.textContent : '',
    },
    cells: CELLS.length,
  };
}
