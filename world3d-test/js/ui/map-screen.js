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
  function v4MapLabels(){
    var box = v4Dom('v42d-labels'); if (!box) return;
    if (!L || !L.cells){ box.innerHTML = ''; return; }
    var rows = V4DOGS.rows || [];
    var byRoom = {};
    rows.forEach(function(d){ var r = String(d.room || ''); if (!r) return; (byRoom[r] = byRoom[r] || []).push(d); });
    /* v4.16 (42번): 야외 NPC(럭키·세모 등)도 운동장 칸에 이름 표시 */
    try {
      var yl = byRoom['yard'];
      (ROSTER.npcs || []).forEach(function(n){
        if (!n || !n.name) return;
        var all = (V4DOGS.rows || []).some(function(d){ return d.name === n.name; }) || (yl || []).some(function(d){ return d.name === n.name; });
        if (!all){ (byRoom['yard'] = byRoom['yard'] || []).push({ name: n.name, id: 'npc_' + n.key }); }
      });
    } catch (eNp) {}
    var s = V4MAP.scale || 1, full = s >= V4MAP_FULL_AT, mode = V4MAP.mode || 'both';
    var near = (mode === 'both') ? v4MapNear(byRoom) : [];
    V4MAP.near = near;
    var sw = (V4MAP.w0 || 300) * s;
    var h = '';
    L.cells.forEach(function(c){
      var ds = byRoom[c.id] || [];
      var has = ds.length > 0;
      /* 5차 패치: 기본은 방 숫자만 — 이름은 '이름' 칩이거나, 톡 한 방(pick) · 내 아바타와 가까운 1~2곳(near)만 */
      var pick = mode === 'both' && c.id === V4MAP.pick;
      var showNum = (mode === 'num' || mode === 'both') && c.kind !== 'corridor';
      var showNm = has && (mode === 'name' || pick || near.indexOf(c.id) >= 0);
      if (!showNum && !showNm) return;
      if (!has && mode === 'name') return;
      var numTxt = c.kind === 'kennel' ? (v4KennelSub(c.id) || c.label || c.id) : (c.label || c.id);
      if (!full && !showNm && c.kind === 'kennel') numTxt = numTxt.replace(/번$/, '');   // 견사 칸은 좁다 — 숫자만
      var namesTxt = '';
      if (showNm){
        if (pick || full){
          namesTxt = ds.map(function(d){ return d.name || '아이'; }).join(', ');   // 끝까지 확대하면 모든 이름
        } else {
          namesTxt = (ds[0].name || '아이') + (ds.length > 1 ? ' 외 ' + (ds.length - 1) + '명' : '');
        }
      }
      var xp = (c.center[0] / 584 * 100).toFixed(3), yp = (c.center[1] / 442.5 * 100).toFixed(3);
      var wp = ((Number(c.w) || 10) / 584 * 100).toFixed(3), hp = ((Number(c.d) || 10) / 442.5 * 100).toFixed(3);
      var ang = Number(c.axisU_deg || 0); if (ang > 90) ang -= 180; else if (ang < -90) ang += 180;
      var cwPx = (Number(c.w) || 10) / 584 * sw, chPx = (Number(c.d) || 10) / 442.5 * sw;
      var fs = 7;
      if (showNm){
        if (full){ var ml = Math.max.apply(null, ds.map(function(d){ return String(d.name || '아이').length; })); fs = Math.max(2.4, Math.min(8, cwPx / Math.max(1, ml * 0.62), chPx / Math.max(1, ds.length * 1.15))); }
        else { fs = Math.max(2.2, Math.min(6.5, cwPx / Math.max(1, namesTxt.length * 0.62), chPx * 0.62)); }
      } else if (showNum){ fs = Math.max(2.4, Math.min(6.5, cwPx / Math.max(1, numTxt.length * 0.62))); }
      h += '<div class="v42d-lb' + (has ? ' has-dogs' : ' n-only') + (showNm ? '' : ' num') + (pick && showNm ? ' pick' : '') + (full ? ' full' : ' compact') + '" data-mroom="' + escAttr(c.id) + '" data-n="' + ds.length + '" data-pri="' + (pick ? 2 : showNm && mode === 'both' ? 1 : 0) + '" style="left:' + xp + '%;top:' + yp + '%;width:' + wp + '%;height:' + hp + '%;--rot:' + ang.toFixed(2) + 'deg;--fs:' + fs.toFixed(2) + 'px">' +
           (showNum ? '<span class="v42d-n">' + escAttr(numTxt) + '</span>' : '') +
           (showNm ? '<span class="v42d-nm">' + escAttr(namesTxt) + '</span>' : '') + '</div>';
    });
    box.innerHTML = h;
    V4MAP.total = box.children.length;
    try { v4MapCrowd(); } catch (eC0) {}   // v4.16: 즉시 한 번 계산(레이아웃 강제) — rAF 지연으로 라벨이 겹쳐 보이는 순간 제거
    v4MapCrowdSoon();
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
    var els = box.children; if (!els || !els.length) return;
    var s = V4MAP.scale || 1, full = s >= V4MAP_FULL_AT;
    var pri = [];
    for (var i = 0; i < els.length; i++){
      var e = els[i];
      pri.push({ el: e, p: +e.getAttribute('data-pri') || 0, n: +e.getAttribute('data-n') || 0, i: i, has: e.classList.contains('has-dogs') });
    }
    pri.sort(function(a, b){ return (b.p - a.p) || (b.n - a.n) || (a.i - b.i); });   // 톡 한 방 → 가까운 방 → 아이 많은 방 순서로 자리를 잡는다
    var placed = [];
    function hit(r){
      for (var k = 0; k < placed.length; k++){
        var p = placed[k];
        if (r.left < p.r + 1 && r.right > p.l - 1 && r.top < p.b + 1 && r.bottom > p.t - 1) return true;
      }
      return false;
    }
    var shownN = 0;
    var OFF = full ? [[0, 0], [0, -15], [0, 15], [-12, 0], [12, 0], [0, -30], [0, 30], [-12, -15], [12, 15]] : [[0, 0], [0, -10], [0, 10]];
    for (var j = 0; j < pri.length; j++){
      var it = pri[j], el = it.el;
      el.style.visibility = 'visible';
      el.style.marginTop = '0px'; el.style.marginLeft = '0px';
      el.classList.remove('tiny');
      var r = el.getBoundingClientRect();
      if (r.width < 1) continue;
      if (!hit(r)){ placed.push({ l: r.left, r: r.right, t: r.top, b: r.bottom }); shownN++; continue; }
      var mustShow = full;   // v4.16: 확대(>=2.4배)에서만 전부 고정 표시 · 줌아웃(compact)에서는 겹치면 숨겨 깔끔하게
      // 1) 밀어서 비켜 보기
      var ok = false;
      for (var o = 1; o < OFF.length && !ok; o++){
        el.style.marginTop = OFF[o][1] + 'px'; el.style.marginLeft = OFF[o][0] + 'px';
        var r2 = el.getBoundingClientRect();
        if (!hit(r2)){ placed.push({ l: r2.left, r: r2.right, t: r2.top, b: r2.bottom }); ok = true; }
      }
      if (ok){ shownN++; continue; }
      // 2) 글씨 한 단계 작게
      el.style.marginTop = '0px'; el.style.marginLeft = '0px';
      el.classList.add('tiny');
      var r3 = el.getBoundingClientRect();
      if (!hit(r3)){ placed.push({ l: r3.left, r: r3.right, t: r3.top, b: r3.bottom }); shownN++; continue; }
      ok = false;
      for (var o2 = 1; o2 < OFF.length && !ok; o2++){
        el.style.marginTop = OFF[o2][1] + 'px'; el.style.marginLeft = OFF[o2][0] + 'px';
        var r4 = el.getBoundingClientRect();
        if (!hit(r4)){ placed.push({ l: r4.left, r: r4.right, t: r4.top, b: r4.bottom }); ok = true; }
      }
      if (ok){ shownN++; continue; }
      if (mustShow){
        // 3) 그래도 겹치면 — 숨기지 않고 보이게 두되, 덜 겹치는 자리로
        el.classList.remove('tiny');
        el.style.marginTop = '0px'; el.style.marginLeft = '0px';
        var r5 = el.getBoundingClientRect();
        placed.push({ l: r5.left, r: r5.right, t: r5.top, b: r5.bottom }); shownN++;
      } else {
        el.classList.remove('tiny'); el.style.marginTop = '0px'; el.style.marginLeft = '0px';
        el.style.visibility = 'hidden';
      }
    }
    V4MAP.shown = shownN;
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
    if (lbs) lbs.style.setProperty('--inv', '1');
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
  function v4MapMode(m){
    V4MAP.mode = (m === 'name' || m === 'num' || m === 'both') ? m : 'both';
    V4MAP.lastFull = null;
    var el = v4Dom('v42d'); if (el){
      var bs = el.querySelectorAll('[data-maptog]');
      for (var i = 0; i < bs.length; i++){ var on = bs[i].getAttribute('data-maptog') === V4MAP.mode; bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-selected', on ? 'true' : 'false'); }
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
    try { v4MapEnsureSvg(); } catch (eSvg) {}
    try { v4MapMode(V4MAP.mode || 'both'); } catch (e1) {}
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
