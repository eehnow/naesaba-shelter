/* 내사바 v4 · m-v3 · 모바일 소프트 키보드 가림 방지 (v4.14 · 28번)
   - 대상: 게시글 댓글 · 아이 댓글 · 피드 인라인 댓글 · 검색창 (화면의 모든 글자 입력칸)
   - visualViewport 의 resize · scroll 때마다
       · --v4-vvh = 지금 보이는 화면 높이(px), --v4-kb-h = 키보드가 가린 높이(px)
       · body.v4-kb-open — 키보드가 올라온 상태 (CSS 가 오버레이 시트 높이를 보이는 화면에 맞춤)
       · 입력칸이 키보드 위로 가려지면 scrollIntoView({ block: 'nearest' }) 로 바로 위까지 올린다
   - Android(interactive-widget=resizes-content)는 레이아웃 높이가 줄어 자연스럽게 올라가고,
     iOS 처럼 visualViewport 만 줄어드는 경우를 CSS 변수로 보정한다.
   - 포커스가 들어오면 즉시 한 번, 키보드가 올라온 뒤(약 0.3초) 한 번 더 맞춘다. */

let inited = false;
let vvBound = false;

function isTextField(t) {
  if (!t || !t.tagName) return false;
  if (t.tagName === 'TEXTAREA') return true;
  if (t.tagName === 'INPUT') {
    const ty = String(t.type || 'text').toLowerCase();
    return ['text', 'search', 'email', 'number', 'password', 'tel', 'url', ''].indexOf(ty) >= 0;
  }
  return false;
}

function getVv() {
  try { return window.visualViewport || null; } catch (e) { return null; }
}

/* 지금 보이는 영역(키보드 제외) 기준으로 입력칸을 올린다 */
function keepVisible(field, viewH, viewTop) {
  try {
    const r = field.getBoundingClientRect();
    const bottomLimit = viewTop + viewH - 12;   /* 키보드 바로 위 */
    const topLimit = viewTop + 8;
    if (r.bottom > bottomLimit) {
      const dy = r.bottom - bottomLimit;
      try { window.scrollBy(0, dy); } catch (e0) { /* 무시 */ }
      try { field.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e1) { /* 무시 */ }
    } else if (r.top < topLimit) {
      try { field.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e2) { /* 무시 */ }
    }
  } catch (e) { /* 무시 */ }
}

export function adjust() {
  const v = getVv();
  const active = document.activeElement;
  const field = isTextField(active) ? active : null;
  const layoutH = window.innerHeight || document.documentElement.clientHeight || 0;
  const viewH = v && v.height ? v.height : layoutH;
  const viewTop = v ? (v.offsetTop || 0) : 0;
  const kb = Math.max(0, Math.round(layoutH - viewH - viewTop));
  const open = !!(field && kb > 60);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty('--v4-vvh', Math.round(viewH) + 'px');
  rootStyle.setProperty('--v4-vv-top', Math.round(viewTop) + 'px');
  rootStyle.setProperty('--v4-kb-h', kb + 'px');
  if (open) document.body.classList.add('v4-kb-open');
  else document.body.classList.remove('v4-kb-open');
  if (field) keepVisible(field, viewH, viewTop);
  return { kb: kb, viewH: Math.round(viewH), viewTop: Math.round(viewTop), field: !!field, open: open };
}

function onFocusIn(e) {
  const t = e.target;
  if (!isTextField(t)) return;
  /* 1) 포커스 직후 — 키보드가 오르기 전에 한 번 가까이 */
  requestAnimationFrame(function () {
    try { t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (er) { /* 무시 */ }
  });
  /* 2) 키보드가 올라온 뒤 — 실제 가려진 높이로 다시 맞춘다 */
  setTimeout(function () {
    if (document.activeElement !== t) return;
    adjust();
    try { t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (er) { /* 무시 */ }
  }, 320);
}

function onFocusOut(e) {
  if (!isTextField(e.target)) return;
  setTimeout(function () {
    if (isTextField(document.activeElement)) return;
    document.body.classList.remove('v4-kb-open');
    document.documentElement.style.setProperty('--v4-kb-h', '0px');
  }, 80);
}

function bindViewport() {
  const v = getVv();
  if (!v || vvBound) return;
  vvBound = true;
  v.addEventListener('resize', function () { adjust(); });
  v.addEventListener('scroll', function () { if (isTextField(document.activeElement)) adjust(); });
}

export function initKeyboardFix() {
  if (inited) return;
  inited = true;
  document.addEventListener('focusin', onFocusIn, true);
  document.addEventListener('focusout', onFocusOut, true);
  bindViewport();
  window.addEventListener('resize', function () { adjust(); });
  window.addEventListener('orientationchange', function () { setTimeout(adjust, 220); });
  adjust();
}

export function state() {
  const v = getVv();
  const a = document.activeElement;
  return {
    inited: inited,
    kb: parseInt(getComputedStyle(document.documentElement).getPropertyValue('--v4-kb-h'), 10) || 0,
    vvh: getComputedStyle(document.documentElement).getPropertyValue('--v4-vvh').trim(),
    kbOpen: document.body.classList.contains('v4-kb-open'),
    viewportH: v && v.height ? Math.round(v.height) : null,
    active: a && a.id ? a.id : (a && a.tagName ? a.tagName.toLowerCase() : ''),
    activeIsField: isTextField(a),
  };
}
