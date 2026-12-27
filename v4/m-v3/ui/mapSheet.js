/* 내사바 v4 · m-v3 · 2D 배치도 시트 (v4.18 · 85번)
   - 방/견사 배지([data-map-room])를 '정확히' 눌렀을 때만 열린다(문서 캡처 단계에서 가로채 stopPropagation —
     이름·아바타·카드 배경을 누르면 그대로 아이 상세가 열린다).
   - 지도: ./assets/map2d/naesaba_2d_map.svg (내사바 1보호소 실측 2D 도면 · viewBox 0 0 584 442.5 · 실측 layout.json)
   - 해당 칸(견사(우) 17번 · 쪼꼬미방 · 고양이방 · 꼬물이방 · 운동장 · 사무실 …)을 그 칸 크기에 맞춰 확대하고
     반짝이는 초록 테두리(폴리곤)로 강조한다. '전체 보기' 로 전체 도면을 볼 수 있다.
   - 닫기: 헤더 뒤로가기 버튼 · 바깥 탭 · ESC · 브라우저/제스처 뒤로가기(popstate → overlayManager) →
     셸의 history 가 한 겹만 걷어 내므로 보던 탭·스크롤 자리 그대로 돌아간다. */
import * as overlayManager from '../../m-v1/ui/overlayManager.js';
import { esc, roomLabel } from '../data/format.js';
import { BACK_SVG } from './cards.js';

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
let currentRoom = '';
let showAll = false;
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
          '<span class="v3-room-badge v4map-now" id="v4map-now">방</span>' +
          '<button type="button" class="v3-btn v3-tone-gray v3-btn-sm" id="v4map-all">전체 보기</button>' +
        '</div>' +
        '<div class="v4map-view" id="v4map-view" aria-label="배치도 — 확대·강조된 칸을 보여 줍니다">' +
          '<div class="v4map-world" id="v4map-world">' +
            '<img class="v4map-img" id="v4map-img" src="' + MAP_SVG + '" alt="내사바 1보호소 2D 실측 배치도" draggable="false" decoding="async">' +
            '<svg class="v4map-hl" id="v4map-hl" viewBox="0 0 ' + MAP_W + ' ' + MAP_H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
              '<polygon id="v4map-halo" points=""></polygon>' +
              '<polygon id="v4map-poly" points=""></polygon>' +
            '</svg>' +
          '</div>' +
          '<div class="v4map-tag" id="v4map-tag" hidden></div>' +
          '<div class="v4map-zoombtns" aria-label="배치도 확대·축소">' +
            '<button type="button" class="v4map-zbtn" id="v4map-zin" aria-label="확대">+</button>' +
            '<button type="button" class="v4map-zbtn" id="v4map-zout" aria-label="축소">−</button>' +
          '</div>' +
        '</div>' +
        '<p class="v4map-note" id="v4map-note">반짝이는 칸이 지금 고른 방이에요. 뒤로 가기를 누르면 보던 자리로 그대로 돌아가요.</p>' +
      '</div>' +
    '</div>';

  viewEl = el.querySelector('#v4map-view');
  worldEl = el.querySelector('#v4map-world');
  polyEl = el.querySelector('#v4map-poly');
  haloEl = el.querySelector('#v4map-halo');
  tagEl = el.querySelector('#v4map-tag');
  nowEl = el.querySelector('#v4map-now');
  allBtn = el.querySelector('#v4map-all');
  zinBtn = el.querySelector('#v4map-zin');
  zoutBtn = el.querySelector('#v4map-zout');
  bindGestures();

  overlayManager.registerOverlay({
    id: 'map',
    el: el,
    dismissible: true,
    ttlMs: 15 * 60 * 1000,
    onClose: function () { clearTimers(); currentRoom = ''; showAll = false; pointers.clear(); gesture = null; },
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
    if (ly < 30) ly = c.y1 * pxPerUnit + ny + 26;
    lx = Math.max(64, Math.min(m.vw - 64, lx));
    ly = Math.max(22, Math.min(m.vh - 14, ly));
    tagEl.textContent = c.label;
    tagEl.hidden = false;
    tagEl.style.left = lx.toFixed(1) + 'px';
    tagEl.style.top = ly.toFixed(1) + 'px';
  } else if (tagEl) {
    tagEl.hidden = true;
  }
  if (zinBtn) zinBtn.disabled = zoom >= G_ZOOM_MAX - 0.001;
  if (zoutBtn) zoutBtn.disabled = zoom <= G_ZOOM_MIN + 0.001;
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
      gesture = { mode: 'pan', pid: e.pointerId, sx: p.x, sy: p.y, tx0: tx, ty0: ty, moved: false };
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
    pointers.delete(e.pointerId);
    if (multi) { lastTap = 0; skipTap = true; }
    else if (moved) { skipTap = true; }
    if (pointers.size === 0) { gesture = null; return; }
    if (pointers.size === 1) {
      /* 두 손가락 중 하나만 남으면 남은 손가락으로 이어서 패닝 */
      const rest = Array.from(pointers.entries())[0];
      gesture = { mode: 'pan', pid: rest[0], sx: rest[1].x, sy: rest[1].y, tx0: tx, ty0: ty, moved: false };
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

export function open(roomId) {
  const rid = String(roomId === undefined || roomId === null ? '' : roomId).trim();
  if (rid && !CELL_BY_ID.has(rid)) return false;   /* 방을 안 주면(견사·방 전체) 전체 배치도만 연다 */
  build();
  clearTimers();
  pointers.clear(); gesture = null;
  currentRoom = rid;
  /* v4.19 보충 지시: '2D 줌아웃' 스타일 — 처음엔 전체 배치도가 한눈에 보이게(강조된 견사 표시),
     거기서 핀치/더블탭으로 줌인·줌아웃 + 드래그 이동. '고른 칸 보기' 로 그 칸에 바로 확대도 가능. */
  showAll = true;
  nowEl.textContent = rid ? roomLabel(rid) : '1보호소 전체 배치도';
  allBtn.hidden = !rid;
  allBtn.textContent = '고른 칸 보기';
  paintHighlight();
  overlayManager.openOverlay('map');
  /* 시트가 화면에 붙는 순간 바로 한 번 재고, 레이아웃이 늦게 잡히는 기기까지 2번 더 보정 */
  try { layout(showAll); } catch (e) {}
  requestAnimationFrame(function () { try { layout(showAll); } catch (e) {} });
  layoutTimers.push(setTimeout(function () { try { layout(showAll); } catch (e) {} }, 60));
  layoutTimers.push(setTimeout(function () { try { layout(showAll); } catch (e) {} }, 220));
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
}

export function debug() {
  const v = viewEl ? viewEl.getBoundingClientRect() : null;
  const c = CELL_BY_ID.get(currentRoom);
  return {
    open: isOpen(), roomId: currentRoom, label: c ? c.label : '',
    zoom: Math.round(zoom * 100) / 100, tx: Math.round(tx), ty: Math.round(ty),
    zMin: G_ZOOM_MIN, zMax: G_ZOOM_MAX, pointers: pointers.size,
    canPanX: !!(viewEl && worldEl && worldEl.getBoundingClientRect().width > viewEl.clientWidth + 1),
    canPanY: !!(viewEl && worldEl && worldEl.getBoundingClientRect().height > viewEl.clientHeight + 1),
    showAll: showAll,
    polygon: polyEl ? (polyEl.getAttribute('points') || '') : '',
    tag: tagEl && !tagEl.hidden ? tagEl.textContent : '',
    now: nowEl ? nowEl.textContent : '',
    view: v ? { w: Math.round(v.width), h: Math.round(v.height) } : null,
    world: worldEl ? { w: Math.round(worldEl.getBoundingClientRect().width), h: Math.round(worldEl.getBoundingClientRect().height) } : null,
    imgLoaded: (function () { const im = el && el.querySelector('#v4map-img'); return !!(im && im.complete && im.naturalWidth > 0); })(),
    cells: CELLS.length,
  };
}
