/* world3d · js/ui/map-screen.js — 배치도(2D 지도) 화면
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 2단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다 (본문의 값이 아직 없습니다).
   · 함수 이름은 본문과 화면이 부르므로 바꾸지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다. */
'use strict';
  /* v4.16 (42번): 배치도 벡터 선명화 — <img> 래스터 확대(뭉개짐) 대신 인라인 SVG 로 주입 */
  function v4MapEnsureSvg(){
    if (V4MAP.svg || V4MAP.svgLoading) return;
    var w = v4Dom('v42d-world'); if (!w) return;
    var img = v4Dom('v42d-img');
    if (!img || typeof fetch !== 'function') return;
    V4MAP.svgLoading = true;
    fetch('assets/naesaba_2d_map_labeled.svg?v=' + (typeof ASSET_V !== 'undefined' ? ASSET_V : '1')).then(function(r){
      if (!r || !r.ok) throw new Error('svg ' + (r && r.status));
      return r.text();
    }).then(function(txt){
      V4MAP.svgLoading = false;
      try {
        var doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
        var svg = doc && doc.documentElement;
        if (!svg || String(svg.nodeName).toLowerCase() !== 'svg') return;
        var cur = v4Dom('v42d-img');
        if (!cur || cur.parentNode !== w) return;
        svg.setAttribute('class', 'v42d-img');
        svg.setAttribute('aria-label', '내사바 1보호소 2D 실측 배치도');
        svg.setAttribute('draggable', 'false');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.removeAttribute('width'); svg.removeAttribute('height');
        var node = document.importNode(svg, true);
        w.replaceChild(node, cur);
        V4MAP.svg = true;
      } catch (e0) {}
    }, function(){ V4MAP.svgLoading = false; });
  }
  function v4MapFitFs(txt, aw, ah, maxFs){
    var len = Math.max(1, String(txt || '').length), fs = Math.min(maxFs || 20, aw / (len * 0.70), ah / 1.16);
    return Math.max(4, Math.min(maxFs || 20, fs));
  }
  function v4MapFitNames(names, aw, ah){
    var fs = Math.min(20, ah / 1.14, aw / 0.70);
    for (var it = 0; it < 30; it++){
      var cpl = Math.max(1, Math.floor(aw / (fs * 0.70))), lines = 0;
      for (var i = 0; i < names.length; i++) lines += Math.max(1, Math.ceil(String(names[i] || '아이').length / cpl));
      if (lines * fs * 1.16 <= ah) break;
      fs *= 0.93;
    }
    return Math.max(4, fs);
  }
  function v4MapLabels(){
    var box = v4Dom('v42d-labels'); if (!box) return;
    if (!L || !L.cells){ box.innerHTML = ''; return; }
    var rows = V4DOGS.rows || [], byRoom = {};
    rows.forEach(function(d){ var r = String(d.room || ''); if (!r) return; (byRoom[r] = byRoom[r] || []).push(d); });
    var s = V4MAP.scale || 1, sw = (V4MAP.w0 || 300);
    var showName = !!V4MAP.showName, showNum = !!V4MAP.showNum;
    var items = [], fits = [];
    L.cells.forEach(function(c){
      if (c.id === 'yard') return;   // 운동장 야외 아이들 라벨은 표시 안 함
      var ds = byRoom[c.id] || [], has = ds.length > 0;
      var wantName = showName && has, wantNum = showNum && c.kind !== 'corridor';
      if (!wantName && !wantNum) return;
      var numTxt = c.kind === 'kennel' ? (v4KennelSub(c.id) || c.label || c.id) : (c.label || c.id);
      var names = ds.map(function(d){ return d.name || '아이'; });
      var cwPx = (Number(c.w) || 10) / 584 * sw, chPx = (Number(c.d) || 10) / 442.5 * sw;
      var aw = Math.max(2, cwPx * 0.80 - 2), ah = Math.max(2, chPx * 0.80 - 2);
      var fsN = 10, fsM = 8, fit = 20;
      if (wantName && wantNum){
        fsN = v4MapFitFs(numTxt, aw, ah * 0.34, 16);
        fsM = v4MapFitNames(names, aw, Math.max(3, ah - fsN * 1.28));
        fit = fsM;
      } else if (wantName){ fsM = v4MapFitNames(names, aw, ah); fit = fsM; }
      else { fsN = v4MapFitFs(numTxt, aw, ah, 18); fit = fsN; }
      items.push({ c: c, ds: ds, has: has, numTxt: numTxt, names: names, wantName: wantName, wantNum: wantNum, fsN: fsN, fsM: fsM, fit: fit });
      fits.push(fit);
    });
    fits.sort(function(a, b){ return a - b; });
    var med = fits.length ? fits[Math.floor(fits.length / 2)] : 8;
    var cap = Math.max(5, Math.min(14, med));   // 평균값 기준으로 전체 크기 통일 (너무 큰 칸만 튀지 않게)
    var h = '';
    items.forEach(function(it){
      var c = it.c, ds = it.ds;
      var xp = (c.center[0] / 584 * 100).toFixed(3), yp = (c.center[1] / 442.5 * 100).toFixed(3);
      var wp = ((Number(c.w) || 10) * 0.80 / 584 * 100).toFixed(3), hp = ((Number(c.d) || 10) * 0.80 / 442.5 * 100).toFixed(3);
      var ang = Number(c.axisU_deg || 0); if (ang > 90) ang -= 180; else if (ang < -90) ang += 180;
      var fsN = Math.min(it.fsN, cap), fsM = Math.min(it.fsM, cap);
      h += '<div class="v42d-lb' + (it.has ? ' has-dogs' : ' n-only') + '" data-mroom="' + escAttr(c.id) + '" data-n="' + ds.length + '" style="left:' + xp + '%;top:' + yp + '%;width:' + wp + '%;height:' + hp + '%;--rot:' + ang.toFixed(2) + 'deg;--fs:' + fsM.toFixed(2) + 'px;--fsn:' + fsN.toFixed(2) + 'px">' +
           (it.wantNum ? '<span class="v42d-n">' + escAttr(it.numTxt) + '</span>' : '') +
           (it.wantName ? '<span class="v42d-nm">' + escAttr(it.names.join(', ')) + '</span>' : '') + '</div>';
    });
    box.innerHTML = h;
    V4MAP.total = box.children.length; V4MAP.shown = box.children.length;
  }
  function v4MapNear(byRoom){
    if (!S.human || !L || !L.cells) return [];
    var H = S.human.root.position, a = [];
    L.cells.forEach(function(c){
      if (c.id === 'yard' || !(byRoom[c.id] || []).length) return;
      var g = deg(c.axisU_deg || 0), dx = H.x - wx(c.center[0]), dz = H.z - wz(c.center[1]);
      var u = Math.abs(dx * Math.cos(g) + dz * Math.sin(g)) - wl(c.w) / 2, v = Math.abs(dz * Math.cos(g) - dx * Math.sin(g)) - wl(c.d) / 2;
      var d = Math.hypot(Math.max(0, u), Math.max(0, v));
      if (d <= V4MAP_NEAR) a.push({ id: c.id, d: d });
    });
    a.sort(function(p, q){ return p.d - q.d; });
    return a.slice(0, 2).map(function(o){ return o.id; });
  }
  function v4MapNearTick(){   // 2D 가 열려 걷는 동안 map2d-live 가 300ms 마다 부른다 — 가까운 방이 바뀔 때만 다시 그림
    if (!V4MAP.open || (V4MAP.mode || 'both') !== 'both') return;
    var by = {}; (V4DOGS.rows || []).forEach(function(d){ if (d.room) (by[d.room] = by[d.room] || []).push(d); });
    if (v4MapNear(by).join() !== (V4MAP.near || []).join()) v4MapLabels();
  }
  function v4MapPick(id){   // 방을 톡 → 그 방 아이들 이름만 (빈 곳을 톡 하면 지움)
    id = id || '';
    if (V4MAP.pick === id) return;
    V4MAP.pick = id;
    if (V4MAP.open) v4MapLabels();
  }
  function v4MapCellAt(mx, my){   // 배치도 좌표 → 방 id (운동장·통로 제외)
    var hit = '';
    (L && L.cells || []).forEach(function(c){ if (!hit && c.kind !== 'yard' && c.kind !== 'corridor' && c.pts && pipW(mx, my, c.pts)) hit = c.id; });
    return hit;
  }
  /* v4.16 (42번): 라벨 겹침 정리 — 확대(>=2.4배)에서는 모든 이름을 밀어내거나 줄여서 '전부' 표시,
     줌아웃(compact)에서는 아이 많은 칸 우선으로 빈 곳에만 보이게 해서 깔끔하게 */
  function v4MapCrowd(){
    var box = v4Dom('v42d-labels'); if (!box) return;
    var els = box.children; if (!els) return;
    for (var i = 0; i < els.length; i++){
      var el = els[i];
      el.style.visibility = 'visible'; el.style.marginTop = '0px'; el.style.marginLeft = '0px'; el.classList.remove('tiny');
    }
    V4MAP.shown = els.length;
  }
  function v4MapCrowdSoon(){ if (V4MAP.crowdT) return; V4MAP.crowdT = requestAnimationFrame(function(){ V4MAP.crowdT = 0; try { v4MapCrowd(); } catch (e) { V4MAP.crowdErr = String(e && e.stack || e); } }); }
  function v4MapApply(){
    var w = v4Dom('v42d-world'), view = v4Dom('v42d-view'), lbs = v4Dom('v42d-labels');
    if (!w || !view) return;
    var vw = view.clientWidth, vh = view.clientHeight; if (vw < 10 || vh < 10) return;
    var w0 = Math.min(vw, vh * V4MAP_ASPECT), h0 = w0 / V4MAP_ASPECT;
    if (!V4MAP.w0 || Math.abs(V4MAP.w0 - w0) > 0.5 || Math.abs(V4MAP.vw - vw) > 0.5 || Math.abs(V4MAP.vh - vh) > 0.5){
      V4MAP.w0 = w0; V4MAP.h0 = h0; V4MAP.vw = vw; V4MAP.vh = vh;
      if (V4MAP.scale <= 1.001){ V4MAP.tx = 0; V4MAP.ty = 0; }
    }
    var s = V4MAP.scale, sw = V4MAP.w0 * s, sh = V4MAP.h0 * s;
    var maxTx = Math.max(0, (sw - vw) / 2), maxTy = Math.max(0, (sh - vh) / 2);
    V4MAP.tx = Math.max(-maxTx, Math.min(maxTx, V4MAP.tx));
    V4MAP.ty = Math.max(-maxTy, Math.min(maxTy, V4MAP.ty));
    var ox = (vw - sw) / 2 + V4MAP.tx, oy = (vh - sh) / 2 + V4MAP.ty;   // v4.19 (66번): 확대한 실제 크기(sw/sh) 기준 — 8배에서도 네 구석 전부 패닝 도달
    /* v4.16 (42번): CSS scale 대신 실제 크기(width/height)를 키워 SVG 를 화면 픽셀에 맞춰 다시 래스터화 → 확대해도 선명 */
    w.style.width = sw.toFixed(2) + 'px'; w.style.height = sh.toFixed(2) + 'px';
    w.style.transform = 'translate3d(' + ox.toFixed(2) + 'px,' + oy.toFixed(2) + 'px,0)';
    if (lbs){ lbs.style.setProperty('--inv', '1'); lbs.style.setProperty('--zs', String(s)); }
    var full = s >= V4MAP_FULL_AT;
    if (full !== V4MAP.lastFull){ V4MAP.lastFull = full; v4MapLabels(); }
    else v4MapCrowdSoon();
  }
  function v4MapRender(){
    try { v4MapLabels(); } catch (e0) {}
    if (!V4DOGS.rows || !V4DOGS.rows.length || Date.now() - V4DOGS.ts > 120000){
      try { v4DogsLoad(true).then(function(){ if (V4MAP.open) try { v4MapLabels(); } catch (e1) {} }); } catch (e2) {}
    }
  }
  function v4MapBind(){
    var view = v4Dom('v42d-view'); if (!view || view.__mb) return; view.__mb = true;
    function pos(e){ var r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    view.addEventListener('pointerdown', function(e){
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { view.setPointerCapture(e.pointerId); } catch (er) {}
      V4MAP.ptrs[e.pointerId] = pos(e);
      var ids = Object.keys(V4MAP.ptrs);
      if (ids.length === 1){
        var p = V4MAP.ptrs[ids[0]];
        V4MAP.drag = { id: +ids[0], x: p.x, y: p.y, tx: V4MAP.tx, ty: V4MAP.ty, moved: false };
        V4MAP.pinch = null;
      } else if (ids.length >= 2){
        var a = V4MAP.ptrs[ids[0]], b = V4MAP.ptrs[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        var vw = view.clientWidth, vh = view.clientHeight;
        var s0p = V4MAP.scale;
        var cx = (mx - (vw - V4MAP.w0 * s0p) / 2 - V4MAP.tx) / s0p;   // v4.19 (66번): sw/sh 기준 중심점으로 통일
        var cy = (my - (vh - V4MAP.h0 * s0p) / 2 - V4MAP.ty) / s0p;
        V4MAP.pinch = { d: d, s: s0p, cx: cx, cy: cy };
        V4MAP.drag = null;
      }
      view.classList.add('drag');
      try { e.preventDefault(); } catch (er2) {}
    });
    view.addEventListener('pointermove', function(e){
      if (!V4MAP.ptrs[e.pointerId]) return;
      V4MAP.ptrs[e.pointerId] = pos(e);
      var ids = Object.keys(V4MAP.ptrs);
      if (ids.length >= 2 && V4MAP.pinch){
        var a = V4MAP.ptrs[ids[0]], b = V4MAP.ptrs[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        var vw = view.clientWidth, vh = view.clientHeight;
        var s1 = Math.max(V4MAP.min, Math.min(V4MAP.max, V4MAP.pinch.s * d / V4MAP.pinch.d));
        V4MAP.scale = s1;
        V4MAP.tx = mx - (vw - V4MAP.w0 * s1) / 2 - s1 * V4MAP.pinch.cx;
        V4MAP.ty = my - (vh - V4MAP.h0 * s1) / 2 - s1 * V4MAP.pinch.cy;
        v4MapApply();
      } else if (V4MAP.drag && V4MAP.drag.id === e.pointerId){
        var p = V4MAP.ptrs[e.pointerId];
        var ddx = p.x - V4MAP.drag.x, ddy = p.y - V4MAP.drag.y;
        if (Math.hypot(ddx, ddy) > 4) V4MAP.drag.moved = true;
        V4MAP.tx = V4MAP.drag.tx + ddx; V4MAP.ty = V4MAP.drag.ty + ddy;
        v4MapApply();
      }
    });
    function up(e){
      if (!V4MAP.ptrs[e.pointerId]) return;
      V4MAP.moved = !V4MAP.drag || V4MAP.drag.moved;   // 끌기·핀치 뒤의 click 은 탭이 아니다
      delete V4MAP.ptrs[e.pointerId];
      var ids = Object.keys(V4MAP.ptrs);
      if (ids.length === 1){
        var p = V4MAP.ptrs[ids[0]];
        V4MAP.drag = { id: +ids[0], x: p.x, y: p.y, tx: V4MAP.tx, ty: V4MAP.ty, moved: true };
        V4MAP.pinch = null;
      } else if (!ids.length){ V4MAP.drag = null; V4MAP.pinch = null; view.classList.remove('drag'); }
    }
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('lostpointercapture', up);
    view.addEventListener('wheel', function(e){
      try { e.preventDefault(); } catch (er) {}
      var p = pos(e);
      var next = V4MAP.scale * (e.deltaY < 0 ? 1.18 : 1 / 1.18);
      var vw = view.clientWidth, vh = view.clientHeight;
      var s0w = V4MAP.scale;
      var cx = (p.x - (vw - V4MAP.w0 * s0w) / 2 - V4MAP.tx) / s0w;
      var cy = (p.y - (vh - V4MAP.h0 * s0w) / 2 - V4MAP.ty) / s0w;
      var s1 = Math.max(V4MAP.min, Math.min(V4MAP.max, next));
      V4MAP.scale = s1;
      V4MAP.tx = p.x - (vw - V4MAP.w0 * s1) / 2 - s1 * cx;
      V4MAP.ty = p.y - (vh - V4MAP.h0 * s1) / 2 - s1 * cy;
      v4MapApply();
    }, { passive: false });
    window.addEventListener('resize', function(){ if (V4MAP.open) setTimeout(function(){ try { v4MapApply(); } catch (e) {} }, 60); });
  }
  function v4MapMode(tog){
    if (tog === 'name') V4MAP.showName = !V4MAP.showName;
    else if (tog === 'num') V4MAP.showNum = !V4MAP.showNum;
    else if (tog === 'both'){ V4MAP.showName = true; V4MAP.showNum = true; }
    V4MAP.mode = (V4MAP.showName && V4MAP.showNum) ? 'both' : (V4MAP.showName ? 'name' : (V4MAP.showNum ? 'num' : 'none'));
    V4MAP.lastFull = null;
    var el = v4Dom('v42d'); if (el){
      var bs = el.querySelectorAll('[data-maptog]');
      for (var i = 0; i < bs.length; i++){
        var k = bs[i].getAttribute('data-maptog'), on = k === 'name' ? !!V4MAP.showName : (k === 'num' ? !!V4MAP.showNum : false);
        bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-pressed', on ? 'true' : 'false'); bs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      }
    }
    v4MapLabels();
  }
  function v4MapReset(){ V4MAP.scale = 1; V4MAP.tx = 0; V4MAP.ty = 0; V4MAP.lastFull = null; v4MapApply(); }
  function v4Open2D(){
    var el = v4Dom('v42d'); if (!el) return;
    V4MAP.open = true; V4MAP.pick = ''; V4MAP.w0 = 0; V4MAP.vw = 0; V4MAP.ptrs = {}; V4MAP.drag = null; V4MAP.pinch = null;
    var ti = v4Dom('v42d-title'); if (ti) ti.textContent = '배치도';
    el.hidden = false;
    v4ToastClear();   // 3D 에서 떠 있던 안내는 접는다 (2D 안내와 겹치지 않게)
    v4OvlAdd('2d'); v4SyncSheetBody();
    try { v4MapBind(); } catch (e0) {}
    try { v4TblBind(); v4TblView('map'); } catch (eT) {}   // 열면 늘 지도부터
    try { v4MapEnsureSvg(); } catch (eSvg) {}
    try { v4MapMode(''); } catch (e1) {}
    V4MAP.scale = 1; V4MAP.tx = 0; V4MAP.ty = 0; V4MAP.lastFull = null;
    try { v4MapApply(); } catch (e2) {}
    requestAnimationFrame(function(){ try { v4MapApply(); } catch (e) {} });
    setTimeout(function(){ try { v4MapApply(); } catch (e) {} }, 80);
    try { v4MapRender(); } catch (e3) {}
    try { if (window.Map2dLive) Map2dLive.open(); } catch (e4) {}   // 4차: 라이브 스티커·탭 이동 시작 (?map2d=0 이면 아무 일 없음)
  }
  function v4Close2D(){
    try { if (window.Map2dLive) Map2dLive.close(); } catch (e0) {}   // 4차: rAF 완전 정지
    var el = v4Dom('v42d'); if (el) el.hidden = true;
    V4MAP.open = false; V4MAP.ptrs = {}; V4MAP.drag = null; V4MAP.pinch = null;
    v4OvlDrop('2d'); v4SyncSheetBody();
  }
