/* world3d · js/game/rooms.js — 실내 방·견사 안
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v4SoftBuild(){
    V4SOFT.list = [];
    try {
      Object.keys(OP.props).forEach(function(k){
        var pr = OP.props[k], r = V4_SOFT_R[v4PropBase(k)];
        if (!r || !pr || pr.stored || pr.deleted || !pr.mesh || !pr.mesh.visible) return;
        V4SOFT.list.push({ key: k, x: pr.x, z: pr.z, r: r });
      });
    } catch (e) {}
    V4SOFT.dirty = false; V4SOFT.lastBuild = Date.now();
  }
  function v4SoftEnsure(){
    var hasProps = false; try { hasProps = !!(typeof OP !== 'undefined' && OP.props && Object.keys(OP.props).length); } catch (e) {}
    if (V4SOFT.dirty || (!V4SOFT.list.length && hasProps)) v4SoftBuild();
    return V4SOFT.list;
  }
  function v4DoorOnRoute(d){
    try {
      if (!S.human) return false;
      var pts = [], H = S.human.root.position;
      if (S.tapActive && (S.tapRoute && S.tapRoute.length)){
        pts.push({ x: H.x, z: H.z });
        if (S.tapTarget) pts.push({ x: S.tapTarget.x, z: S.tapTarget.z });
        for (var i = (S.tapRi || 0) + 1; i < S.tapRoute.length; i++) pts.push(S.tapRoute[i]);
      } else if (S.tapTarget){ pts.push({ x: H.x, z: H.z }, { x: S.tapTarget.x, z: S.tapTarget.z }); }
      else return false;
      for (var p = 0; p < pts.length - 1; p++){
        if (segPtDist(d.hx, d.hz, pts[p].x, pts[p].z, pts[p + 1].x, pts[p + 1].z) < 0.26) return true;
      }
    } catch (e) {}
    return false;
  }
  function v4DoorForced(d){
    var f = V4DOORF.force;
    return !!(f && d && d.tag && d.tag === f.tag && performance.now() < f.until);
  }
  function v4DoorAllowed(d){
    if (!V4DOORF.on) return true;
    if (!d || d.gate) return true;
    if (v4DoorForced(d)) return true;                  // 5차 패치: 직접 탭해서 들어가 본 그 견사 문 1개
    var esc = (typeof ESCORT !== 'undefined') && ESCORT && ESCORT.phase && ESCORT.phase !== 'idle';
    var st = !!(S && S.strolling);
    var tag = d.tag || '';
    var cell = tag.indexOf('kennel:') === 0 || tag.indexOf('room:') === 0;
    var corr = tag.indexOf('corr:') === 0, ow = V4DOORF.out;
    if (!esc && !st && corr && ow && ow.side && S.tapActive && S.tapRoute === ow.route && tag !== 'corr:' + ow.side) return false;   // 9차 ⑧: 데려다주고 혼자 걸어 나오는 길
    if (!esc && !st) return !cell;                     // 5차 패치: 견사·방 문은 평소에도 닫힘 · 이름 없는 통로 문만 근접 자동문
    var wantSide = (typeof ESCORT !== 'undefined' && ESCORT) ? v4SideOf(ESCORT.k) : '';
    if (wantSide && corr && tag !== 'corr:' + wantSide) return false;   // 9차 ⑧: 반대쪽 통로 문은 경로·손님 위치와 무관하게 닫힘
    if (tag === 'wh') return false;                    // 창고 문은 산책·에스코트 때 절대 안 열림
    var want = (typeof ESCORT !== 'undefined' && ESCORT && ESCORT.k && ESCORT.k.id) ? String(ESCORT.k.id) : '';
    var isTarget = !!(want && tag && (tag === 'kennel:' + want || tag === 'room:' + want || tag === 'room:' + want.replace(/^R-B11.*/, 'R-B11')));
    if (isTarget) return true;                         // 데려갈 그 아이의 견사·방 문만
    /* v4 QA Q11(12-28): 다른 견사 문·다른 방 문은 경로가 스쳐도 절대 열지 않는다 (복도 통과 때 전부 열리던 원인 제거) */
    if (cell) return false;
    /* 같은 쪽 통로 문(corr:)과 이름 없는 문만 실제 이동 경로 근처일 때만 열림 */
    if (v4DoorOnRoute(d)) return true;
    try { var g = ESCORT && ESCORT.guest; if (g && g.root && Math.hypot(g.root.position.x - d.hx, g.root.position.z - d.hz) < 0.85) return true; } catch (e) {}
    return false;
  }
  function v4WalkPoopPlan(){
    var W = V4_WALKPOOP, n = W.left == null ? (Math.random() < 0.5 ? 1 : 2) : W.left, t0 = V4WALKT.ms, len = Math.max(0, V4WALKT.MS - t0);
    W.left = null;
    W.due = (n > 1 ? [0.12 + Math.random() * 0.2, 0.5 + Math.random() * 0.2] : n === 1 ? [0.2 + Math.random() * 0.4] : []).map(function(f){ return t0 + len * f; });
  }
  function v4SpawnPoopAt(x, z, owner){
    if (!v4PoopSpotOk(x, z)) return null;
    var st = poopState();
    if (st.live.length >= POOP3.MAX){ var old = st.live[0].id; P2.poops.forEach(function(p){ if (p.alive && p.id === old) poopRemove(p); }); }
    return poopAddLive(x * CO.ws + CO.cx, z * CO.ws + CO.cy, owner || { key: 'guest', name: '아이' }, Date.now());
  }
  function v4WalkPoopSpot(g){   // 아이 엉덩이 뒤 → 거기가 안 되면 아이 자리
    var p = g.root.position, y = g.root.rotation.y, b = (g.height || DOG_H) * 0.5, x = p.x - Math.sin(y) * b, z = p.z - Math.cos(y) * b;
    return v4PoopSpotOk(x, z) ? { x: x, z: z } : v4PoopSpotOk(p.x, p.z) ? { x: p.x, z: p.z } : null;
  }
  function v4WalkPoopTick(dt, now){
    var W = V4_WALKPOOP;
    if (!S.strolling){ W.pending = null; W.due = null; W.left = null; return; }
    var g = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest : null; if (!g || !g.root || !g.ready) return;
    if (!W.due) v4WalkPoopPlan();
    if (W.pending){
      if (MOVE_ON && !V4STR.act){ W.pending = null; return; }   // 앉다가 다른 곳을 톡 → 산책을 이어 갈 때 다시
      W.pending.t += dt;
      if (W.pending.t < (MOVE_ON ? 1.9 : 0.95)) return;
      W.pending = null;
      var sp = v4WalkPoopSpot(g), nm = v4NameSay(g.name) || '아이', po = sp && v4SpawnPoopAt(sp.x, sp.z, { key: 'guest', name: g.name || '아이' });
      if (!po) return;
      W.due.shift();
      v4Toast(nm + (v4HasBatchim(nm) ? '이가' : '가') + ' 응가를 했어요 — 치워 주면 ' + v4WonTx(3) + ' ›', function(){ v4TapPoop(po); }, 4000, 'walkpoop');
      return;
    }
    if (!W.due.length || V4WALKT.ms < W.due[0] || now < W.next || S.strollPaused || v4WalkHeld() || !v4WalkPoopSpot(g)) return;
    if (!MOVE_ON) v4ReactPlay(g, 'squat', 1.5);
    else if (!v4StrollAct('squat')) return;   // 다른 동작 중이면 끝나고 · 사람은 함께 멈춰서 기다려 준다
    W.pending = { t: 0 };
  }
  function v4LocalPt(cx, cy){
    try {
      var b = document.body;
      if (b && b.classList.contains('v4-land')) return { x: cy, y: (window.innerWidth || 0) - cx };
      if (b && b.classList.contains('v4-port')) return { x: (window.innerHeight || 0) - cy, y: cx };
    } catch (e) {}
    return { x: cx, y: cy };
  }
  function v4EscortActive(){ try { return !!(typeof ESCORT !== 'undefined' && ESCORT && ESCORT.phase && ESCORT.phase !== 'idle'); } catch (e) { return false; } }
  function v4StrollDetourGo(kind, data, tx, tz){
    if (!S.human) return null;
    if (MOVE_ON) v4StrollActEnd();   // 3차 모션: 개성 동작 중이면 접고 함께 이동
    V4STR.join = null;
    if (!V4DETOUR.active || MOVE_ON) V4DETOUR.startedAt = performance.now();
    V4DETOUR.active = true; V4DETOUR.kind = kind || 'walk'; V4DETOUR.data = data || null; V4DETOUR.phase = 'go';
    S.strollPaused = true;
    S.tapRoute = null; S.tapTarget = null; S.tapActive = false; S.unstuck = null; S.blockT = 0;
    S._v4NoDetour = true;
    if (data && (kind === 'poop' || kind === 'mouse' || (kind === 'weed' && !data.at))){ var sp = v4WorkSpot(data); tx = sp.x; tz = sp.z; }
    var r = null;
    try { r = startTapWalk(tx, tz, true); } catch (e) {} finally { S._v4NoDetour = false; }
    /* 1단계 코어: 작업/이전 탭 위를 바로 tap 작업으로 바꿔 끼운다 (다음 프레임 기다리지 않음) */
    var go = S.escape || (S.tapTarget ? { tx: S.tapTarget.x, tz: S.tapTarget.z } : null);   // 막힌 칸에서 출발하면 빠져나올 자리부터
    if (MOVE_ON && go && window.Movement){ try { Movement.setTap({ tx: go.tx, tz: go.tz, want: TAPPACE.brisk, free: !!S.escape, R: COLL.R, underStroll: !!S.strolling }); } catch (eMvDg) {} }   // 첫 프레임만 — 다음 프레임부터 v4TapPace 가 걸음을 정한다
    return r || { x: tx, z: tz };
  }
  function v4DetourArrive(){
    if (!V4DETOUR.active) return;
    var k = V4DETOUR.kind, data = V4DETOUR.data, now = performance.now();
    /* 5차 패치: 단순 이동(할 일 없음)은 작업 잠금·대기 0 — 도착한 프레임에 바로 산책으로 */
    if ((k === 'walk' || !data) && !S.pendingPropAct){ v4DetourResume(); return; }
    if (k === 'gift'){ V4DETOUR.phase = 'work'; V4DETOUR.workAt = now + 2600; V4DETOUR.workUntil = now + 3200; if (MOVE_ON){ try { Movement.pushWork(); } catch (eMvG) {} } if (v4GiftDist() < 1.35) v4GiftTapNow(); return; }   // 산책 중에 들러 선물 열기
    V4DETOUR.phase = 'work'; V4DETOUR.workAt = now + 240; V4DETOUR.workUntil = now + 2200;
    if (MOVE_ON){ try { Movement.pushWork(); } catch (eMvW) {} }   // 1단계 코어: 사람 스택 top = 작업 잠금(lockYaw · 작업 응시만)
    try {
      if (k === 'poop'){ if (data && data.alive && S.human && Math.hypot(S.human.root.position.x - data.x, S.human.root.position.z - data.z) < 0.9) v36StartPoopClean(data); V4DETOUR.workUntil = now + 5000; }
      else if (k === 'plot'){
        if (data && data.slot){
          if (data.act === 'water'){ v37DoPlotAct(data.slot, 'water'); V4DETOUR.workUntil = now + 1500; }
          else { v37DoPlotAct(data.slot, data.act); V4DETOUR.workUntil = now + 1600; }
        }
      }
      else if (k === 'pet') v4PetArrive();   // 12-30: 산책 중 쓰다듬기 · 간식 — 끝나면 v4PetEnd 가 산책을 잇는다
      else if (k === 'weed'){ if (data && !data.pulled) v37PullWeed(data, true); V4DETOUR.workUntil = now + 3800; }
      else if (k === 'mouse'){ if (data && data.alive) v37CatchMouse(data, true); V4DETOUR.workUntil = now + 3600; }
      else { V4DETOUR.workUntil = now + 200; }
      if (S.pendingPropAct){ try { v4PropActOnArrive(); } catch (ePa) {} }
    } catch (e) {}
  }
  function v4DetourResume(){
    if (!V4DETOUR.active) return;
    var quiet = V4DETOUR.kind === 'pet';   // 쓰다듬은 뒤에는 '간식 주기' 안내만
    V4DETOUR.active = false; V4DETOUR.kind = ''; V4DETOUR.data = null; V4DETOUR.phase = '';
    S.tapActive = false; S.tapRoute = null; S.tapTarget = null; S.tapHumanSpd = 0;
    S.strollPaused = false;   // 12차 보완: 산책을 이미 그만둔 뒤 detour 가 풀려도 '들르는 중' 표시가 남지 않게
    if (S.strolling){
      var H = S.human.root.position;
      try { S.strollDist = v49LoopNearestS(H.x, H.z); } catch (e0) {}
      if (MOVE_ON){
        /* 1단계 코어(2026-12-29): strollBlend=0 리셋·blendFrom 덮어쓰기 삭제 →
           스택에서 작업/탭만 내리면 Movement 가 지금 자리에서 부드럽게 경로로 합류한다(복귀 순간 튕김 0) */
        S.strollBlend = 1;
        try { Movement.popToStroll(); } catch (eMvP) {}
        var gdM = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest : null;
        if (gdM && gdM.root){ try { Movement.heel(gdM); } catch (eMvH) {} }
        try { S.mode = 'Walk'; applyMode(); updateUI(); } catch (e1) {}
        try { if (!quiet) v4Toast('다시 산책을 이어가요', null, 1500, 'detourback'); } catch (e2) {}
        return;
      }
      S.strollBlend = 0;
      var gd = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest : null;
      S.human.blendFrom = { x: H.x, z: H.z, yaw: S.human.root.rotation.y };
      if (gd && gd.root) gd.blendFrom = { x: gd.root.position.x, z: gd.root.position.z, yaw: gd.root.rotation.y };
      try { S.mode = 'Walk'; applyMode(); updateUI(); } catch (e1) {}
      try { v4Toast('다시 산책을 이어가요', null, 1500, 'detourback'); } catch (e2) {}
    }
  }
  /* 1단계 코어(2026-12-29): 작업 중 맵 탭 = 작업을 보상 없이 취소 (확정 규칙)
     · 대기 중인 보상 타이머(똥 치우기 _loveT) 취소 · 도구/원샷 모션 정리 · phase 를 go 로 되돌린다 */
  function v4DetourCancelWork(){
    if (!V4DETOUR.active) return false;
    v4WorkCancel();   // 3차 모션: 장부에서 지움 → 지급 0
    try {
      if (V4DETOUR.kind === 'poop' && V4DETOUR.data && V4DETOUR.data._loveT){ clearTimeout(V4DETOUR.data._loveT); V4DETOUR.data._loveT = 0; }
    } catch (e0) {}
    try { if (typeof V36_TOOL !== 'undefined' && V36_TOOL.anim){ V36_TOOL.anim = null; try { v36HideTools(); } catch (eT0) {} } } catch (e1) {}
    try { if (typeof V4ANIM !== 'undefined' && V4ANIM.oneshot) v4AnimEndOneShot(false); } catch (e2) {}
    try { if (S.human && S.human.model) S.human.model.rotation.x = 0; } catch (e3) {}
    V4DETOUR.phase = 'go'; V4DETOUR.startedAt = performance.now(); V4DETOUR.workAt = 0; V4DETOUR.workUntil = 0;
    try { S.mode = 'Walk'; } catch (e4) {}
    return true;
  }
  function v4DetourTick(dt, now){
    if (!V4DETOUR.active) return;
    if (!MOVE_ON){
      try {
        var gd = (typeof ESCORT !== 'undefined' && ESCORT.guest && ESCORT.guest.root) ? ESCORT.guest : null;
        if (gd && S.human && gd.root){
          var H = S.human.root.position, gx = gd.root.position.x, gz = gd.root.position.z;
          var dx = gx - H.x, dz = gz - H.z, dd = Math.hypot(dx, dz) || 0.0001;
          var back = 0.30;
          if (dd > back + 0.05){
            var tx = H.x + (dx / dd) * back, tz = H.z + (dz / dd) * back;
            stepToward(gd, tx, tz, Math.min(1.15, 0.55 + dd * 1.5), dt, 10, 0.16);
          }
          gd.root.position.y = 0;
          try { v35GuestAnim(gd, dd > back + 0.07, dt); } catch (eA) {}
        }
      } catch (e) {}
    }
    /* 1단계 코어(2026-12-29): MOVE_ON 이면 이 함수는 게스트를 건드리지 않는다 —
       updateStrollMv 의 Movement.heel 한 곳만 기록(같은 프레임에 두 곳이 게스트를 덮어쓰던 1프레임 이중 쓰기 제거). */
    if (V4DETOUR.phase === 'work'){
      var anim = (typeof V36_TOOL !== 'undefined') ? V36_TOOL.anim : null;
      if (V4PET.cur && V4DETOUR.data === V4PET.cur) return;
      if (v4WorkBusy()) return;                                                  // 3차 모션: 보상 지급까지 끝난 뒤에 산책 재개
      if (MOVE_ON && V4ANIM.oneshot && now <= V4DETOUR.workUntil + 1200) return;  // 심기 모션도 끝까지
      if ((!anim && now >= V4DETOUR.workAt) || now > V4DETOUR.workUntil) v4DetourResume();
    } else if (V4DETOUR.phase === 'go' && now > V4DETOUR.startedAt + (MOVE_ON ? 90000 : 32000)){
      v4DetourResume();
    }
  }
  function v52L2W(u, v){
    var gx = wx(GW.cx), gz = wz(GW.cy);
    return { x: gx + u * GW.ux + v * GW.vx, z: gz + u * GW.uy + v * GW.vy };
  }
  function v52W2L(x, z){
    var gx = wx(GW.cx), gz = wz(GW.cy), dx = x - gx, dz = z - gz;
    return { u: dx * GW.ux + dz * GW.uy, v: dx * GW.vx + dz * GW.vy };
  }
  function v52CutMaterial(baseMat, rooms, followPanel){
    var c = baseMat.clone();
    var en = { mat: c, baseOp: baseMat.opacity, baseOpaque: !baseMat.transparent && baseMat.opacity >= 0.999,
      rooms: (typeof rooms === 'string') ? [rooms] : rooms.slice(), meshes: [], cur: 1 };
    if (followPanel){ en.followPanel = true; try { regEmis(c, 'roomWall'); } catch (e) {} }
    V52CUT.mats.push(en);
    return en;
  }
  function v52CutBind(mesh, en){
    if (!mesh || !mesh.isMesh || !en) return;
    mesh.material = en.mat; en.meshes.push(mesh);
    V52CUT.meshes.push({ mesh: mesh, en: en });
  }
  function v52CutObject(rooms, obj){
    if (!obj) return obj;
    var map = {};
    obj.traverse(function(o){
      if (!o.isMesh || !o.material) return;
      var m = o.material, en = map[m.uuid];
      if (!en){
        en = v52CutMaterial(m, rooms, false);
        map[m.uuid] = en;
        try { if (typeof winGlassMat === 'function' && (m === winGlassMat() || m === winDoorGlassMat())) regEmis(en.mat, 'win'); } catch (e) {}
      }
      o.material = en.mat; en.meshes.push(o);
      V52CUT.meshes.push({ mesh: o, en: en });
    });
    return obj;
  }
  function v52ApplyCut(en){
    var m = en.mat, c = en.cur;
    if (en.baseOpaque){ if (c >= 0.999){ if (m.transparent) m.transparent = false; } else if (!m.transparent) m.transparent = true; }
    m.opacity = en.baseOp * c;
    var vis = c > 0.02;
    for (var i = 0; i < en.meshes.length; i++) if (en.meshes[i].visible !== vis) en.meshes[i].visible = vis;
  }
  function v52Narrow(x, z){
    if (!GW) return false;
    var l = v52W2L(x, z), HU = GW.halfU;
    if (Math.abs(l.u) <= HU - 0.005 && Math.abs(l.v) <= 0.92) return true;
    if (l.u >= -3.05 && l.u <= -HU && Math.abs(l.v) <= 0.30) return true;
    if (l.u >= HU && l.u <= 3.05 && Math.abs(l.v) <= 0.30) return true;
    return false;
  }
  function v52NavCarve(blk){
    if (!CO || !GW || !NAV.nx || !COLL.segs.length) return 0;
    var nx = NAV.nx, nz = NAV.nz, cell = NAV.cell, x0 = NAV.x0, z0 = NAV.z0;
    var HU = GW.halfU;
    var bb = [[-3.05, -0.95], [3.05, -0.95], [3.05, 0.95], [-3.05, 0.95]].map(function(p){ return v52L2W(p[0], p[1]); });
    var minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    bb.forEach(function(p){ if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x; if (p.z < minz) minz = p.z; if (p.z > maxz) maxz = p.z; });
    var i0 = Math.max(0, Math.floor((minx - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((maxx - x0) / cell));
    var j0 = Math.max(0, Math.floor((minz - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((maxz - z0) / cell));
    var segs = [];
    for (var s = 0; s < COLL.segs.length; s++){
      var sg = COLL.segs[s];
      if (Math.min(sg.ax, sg.bx) > maxx + 0.15 || Math.max(sg.ax, sg.bx) < minx - 0.15 || Math.min(sg.az, sg.bz) > maxz + 0.15 || Math.max(sg.az, sg.bz) < minz - 0.15) continue;
      segs.push(sg);
    }
    var R = 0.12, R2 = R * R, n = 0;
    for (var j = j0; j <= j1; j++){
      var cz = z0 + (j + 0.5) * cell;
      for (var i = i0; i <= i1; i++){
        var k = j * nx + i;
        if (!blk[k]) continue;
        var cx = x0 + (i + 0.5) * cell;
        var l = v52W2L(cx, cz);
        var inArea = (Math.abs(l.u) <= HU - 0.005 && Math.abs(l.v) <= 0.92) ||
          (l.u >= -3.05 && l.u <= -HU && Math.abs(l.v) <= 0.30) ||
          (l.u >= HU && l.u <= 3.05 && Math.abs(l.v) <= 0.30);
        if (!inArea) continue;
        var ok = true;
        for (var q = 0; q < segs.length; q++){
          var s2 = segs[q], dx = s2.bx - s2.ax, dz = s2.bz - s2.az, L2 = dx * dx + dz * dz || 1e-9;
          var t = ((cx - s2.ax) * dx + (cz - s2.az) * dz) / L2; if (t < 0) t = 0; else if (t > 1) t = 1;
          var ex = cx - (s2.ax + t * dx), ez = cz - (s2.az + t * dz);
          if (ex * ex + ez * ez < R2){ ok = false; break; }
        }
        if (ok){ blk[k] = 0; n++; }
      }
    }
    return n;
  }
  function v52SmoothRoute(pts){
    if (!pts || pts.length < 3) return pts;
    var any = false;
    for (var i = 0; i < pts.length; i++){ if (v52Narrow(pts[i].x, pts[i].z)){ any = true; break; } }
    if (!any) return pts;
    var minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (var j = 0; j < pts.length; j++){ if (pts[j].x < minx) minx = pts[j].x; if (pts[j].x > maxx) maxx = pts[j].x; if (pts[j].z < minz) minz = pts[j].z; if (pts[j].z > maxz) maxz = pts[j].z; }
    var segs = [];
    for (var q = 0; q < COLL.segs.length; q++){
      var sg = COLL.segs[q];
      if (Math.min(sg.ax, sg.bx) > maxx + 0.1 || Math.max(sg.ax, sg.bx) < minx - 0.1 || Math.min(sg.az, sg.bz) > maxz + 0.1 || Math.max(sg.az, sg.bz) < minz - 0.1) continue;
      segs.push(sg);
    }
    function lineOk(a, b){
      var R = 0.125;
      for (var i = 0; i < segs.length; i++){
        var s = segs[i];
        if (segCross(a.x, a.z, b.x, b.z, s.ax, s.az, s.bx, s.bz)) return false;
        if (segPtDist(a.x, a.z, s.ax, s.az, s.bx, s.bz) < R) return false;
        if (segPtDist(b.x, b.z, s.ax, s.az, s.bx, s.bz) < R) return false;
        if (segPtDist(s.ax, s.az, a.x, a.z, b.x, b.z) < R) return false;
        if (segPtDist(s.bx, s.bz, a.x, a.z, b.x, b.z) < R) return false;
      }
      return true;
    }
    var out = [pts[0]], cur = 0;
    while (cur < pts.length - 1){
      var far = cur + 1;
      for (var k = pts.length - 1; k > cur + 1; k--){ if (lineOk(pts[cur], pts[k])){ far = k; break; } }
      out.push(pts[far]); cur = far;
    }
    return out;
  }
  function v52InitRooms(){
    var byId = {}; (L.cells || []).forEach(function(c){ byId[c.id] = c; });
    var dv = function(mapU){ return mapU / CO.ws; };
    function fromCell(id, name, doorSide, doorW, spots){
      var c = byId[id], uv = gUV(c.center[0], c.center[1]);
      return { id: id, name: name, u: uv[0], v: uv[1], w: wl(c.w), d: wl(c.d), doorSide: doorSide, doorPos: 0, doorW: doorW, spots: spots };
    }
    V52.rooms.jjokomi = fromCell('jjokomi', '쪼꼬미방', 'n', 0.34, [[-2.16, 0.48], [-1.98, 0.60], [-1.78, 0.46], [-1.58, 0.58], [-1.42, 0.46]]);
    V52.rooms.kkomul = fromCell('kkomul', '꼬물이방', 's', 0.34, [[-2.16, -0.48], [-1.98, -0.60], [-1.78, -0.46], [-1.58, -0.58], [-1.42, -0.46]]);
    V52.rooms.cat = fromCell('cat', '고양이방', 'w', 0.44, null);
    V52.rooms.jjokomi.camPhi = V52.rooms.kkomul.camPhi = V52.rooms.cat.camPhi = 48;   // 12차 ④: 네 방·견사 모두 48°
    V52.rooms.jjokomi.doorPos = V52.rooms.jjokomi.u;
    V52.rooms.kkomul.doorPos = V52.rooms.kkomul.u;
    V52.rooms.cat.doorPos = V52.rooms.cat.v;
    // 사무실: layout 'office' 셀(39.95)은 화장실 칸까지 포함 — 실제 판넬 방 치수(26.3 × 36.8 · u 23.15)와 같게
    V52.rooms.office = { id: 'office', name: '사무실', u: dv(23.15), v: 0, w: dv(26.3), d: dv(36.8), doorSide: 'e', doorPos: 0, doorW: 0.34, camPhi: 48,
      spots: [[1.02, -0.42], [1.40, -0.44]] };
    V52.order.forEach(function(id){
      var rm = V52.rooms[id]; if (!rm) return;
      var hu = rm.w / 2, hv = rm.d / 2, dOut = 0.20, dIn = 0.17;
      var o = { u: rm.u, v: rm.v }, i = { u: rm.u, v: rm.v };
      if (rm.doorSide === 'n'){ o.u = i.u = rm.doorPos; o.v = rm.v - hv - dOut; i.v = rm.v - hv + dIn; }
      if (rm.doorSide === 's'){ o.u = i.u = rm.doorPos; o.v = rm.v + hv + dOut; i.v = rm.v + hv - dIn; }
      if (rm.doorSide === 'w'){ o.v = i.v = rm.doorPos; o.u = rm.u - hu - dOut; i.u = rm.u - hu + dIn; }
      if (rm.doorSide === 'e'){ o.v = i.v = rm.doorPos; o.u = rm.u + hu + dOut; i.u = rm.u + hu - dIn; }
      rm.doorOut = v52L2W(o.u, o.v); rm.doorIn = v52L2W(i.u, i.v);
      var cW = v52L2W(rm.u, rm.v); rm.c = [cW.x, cW.z];
      rm.inSpot = v52L2W(rm.u, rm.v);
      rm.exitSpot = (id === 'office') ? v52L2W(2.80, 0) : v52L2W(-3.05, 0);
      if (id === 'office'){
        rm.prompts = [v52L2W(2.485 + 0.22, 0), v52L2W(2.15, 0)];   // 동쪽 개구부 바깥 · 화장실 칸 안
      } else {
        rm.prompts = [rm.doorOut];
      }
    });
  }
  function v52FitDist(rm, theta, phi, pad){
    var cam = S.camera;
    var tv = Math.tan(deg(cam.fov) / 2);
    var aspect = (cam.aspect && cam.aspect > 0) ? cam.aspect : ((window.innerWidth || 1) / (window.innerHeight || 1));
    var th = tv * aspect;
    var dir = new THREE.Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
    var fwd = dir.clone().multiplyScalar(-1);
    var r = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
    var up = new THREE.Vector3().crossVectors(r, fwd).normalize();
    var tgt = new THREE.Vector3(rm.c[0], V52.tgtY, rm.c[1]);
    var pts = [];
    [-1, 1].forEach(function(su){ [-1, 1].forEach(function(sv){ pts.push([rm.u + su * rm.w / 2, rm.v + sv * rm.d / 2, 0.04]); }); });
    [-1, 1].forEach(function(su){ pts.push([rm.u + su * rm.w / 2, rm.v - rm.d / 2, rm.h || 1.24]); });   // 뒤(북쪽) 벽 상단
    var l2w = rm.l2w || v52L2W;   // 견사는 칸마다 자기 좌표축을 쓴다
    var dmax = 4, q = new THREE.Vector3();
    pts.forEach(function(p){
      var wp = l2w(p[0], p[1]);
      q.set(wp.x - tgt.x, p[2] - tgt.y, wp.z - tgt.z);
      var qf = q.dot(fwd);
      var need = Math.max(Math.abs(q.dot(r)) / th, Math.abs(q.dot(up)) / tv) - qf;
      if (need > dmax) dmax = need;
    });
    return dmax * (pad || 1.04);
  }
  function v52CamTo(tgt, th, ph, dist, dur){
    if (!S.camera || !S.controls) return;
    var toPos = new THREE.Vector3(tgt.x + dist * Math.sin(ph) * Math.sin(th), tgt.y + dist * Math.cos(ph), tgt.z + dist * Math.sin(ph) * Math.cos(th));
    S.cameraTween = null;
    if (!dur || dur <= 0){ S.camera.position.copy(toPos); S.controls.target.copy(tgt); V52.camT = null; return; }
    V52.camT = { t: 0, dur: dur, fromPos: S.camera.position.clone(), toPos: toPos, fromTgt: S.controls.target.clone(), toTgt: tgt.clone() };
  }
  function v52CamStep(dt){
    var tw = V52.camT; if (!tw) return;
    tw.t = Math.min(1, tw.t + dt / tw.dur);
    var e = 1 - Math.pow(1 - tw.t, 3);
    S.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
    S.controls.target.lerpVectors(tw.fromTgt, tw.toTgt, e);
    if (tw.t >= 1){ V52.camT = null; var f = V52.camDone; V52.camDone = null; if (f){ try { f(); } catch (e0) {} } }
  }
  function v52CamSnap(){
    if (V52.camSave || !S.camera || !S.controls) return;
    var tw = S.cameraTween;
    V52.camSave = { pos: (tw ? tw.toPos : S.camera.position).clone(), tgt: (tw ? tw.toTarget : S.controls.target).clone(),
      delta: CAMROT.delta, dphi: CAMROT.dphi, fit: S.fitRef, view: fitDist(S.viewKey), min: S.controls.minDistance, max: S.controls.maxDistance };
  }
  function v52OnResize(){
    if (!V52.inited || !(V52.active || V52.kennel)) return false;
    var rm = V52.active ? V52.rooms[V52.active] : V52.kennel.rm; if (!rm || !S.camera || !S.controls) return false;
    V52.camPhi = rm.camPhi || 48;
    var th = V52.camTheta + CAMROT.delta, ph = deg(V52.camPhi) + (CAMROT.dphi || 0);
    var d = v52FitDist(rm, V52.camTheta, deg(V52.camPhi), rm.pad || 1.04);
    var tgt = new THREE.Vector3(rm.c[0], V52.tgtY, rm.c[1]);
    S.camera.position.set(tgt.x + d * Math.sin(ph) * Math.sin(th), tgt.y + d * Math.cos(ph), tgt.z + d * Math.sin(ph) * Math.cos(th));
    S.controls.target.copy(tgt);
    S.controls.minDistance = 1.2; S.controls.maxDistance = Math.max(60, d * 2);
    V52.camT = null;
    return true;
  }
  function v52Count(id){
    try {
      if (typeof V4DOGS !== 'undefined' && V4DOGS && V4DOGS.rows) return V4DOGS.rows.filter(function(d){ return String(d.room || '') === id; }).length;
    } catch (e) {}
    return (V52.dogs[id] || []).length;
  }
  function v52ShowBar(id){
    var el = document.getElementById('v52room'); var rm = V52.rooms[id]; if (!el || !rm) return;
    var nm = document.getElementById('v52room-name'), ct = document.getElementById('v52room-cnt');
    if (nm) nm.textContent = rm.name;
    var n = v52Count(id);
    if (ct) ct.textContent = n > 0 ? (n + '마리') : '';
    el.hidden = false; el.classList.add('on');
  }
  function v52HideBar(){ var el = document.getElementById('v52room'); if (!el) return; el.classList.remove('on'); el.hidden = true; }
  function v52RoomAt(x, z){
    if (!V52.inited || !GW) return '';
    var l = v52W2L(x, z);
    for (var i = 0; i < V52.order.length; i++){
      var rm = V52.rooms[V52.order[i]]; if (!rm) continue;
      if (Math.abs(l.u - rm.u) < rm.w / 2 - 0.02 && Math.abs(l.v - rm.v) < rm.d / 2 - 0.02) return rm.id;
    }
    return '';
  }
  function v52Enter(id){
    var rm = V52.rooms[id]; if (!rm) return false;
    if (V52.active === id) return true;
    if (V52.kennel) v52KennelExit(true);
    V52.active = id; V52.exiting = false;
    if (S.controls && S.camera){
      v52CamSnap();
      S.followActive = false; V52.camDone = null;
      CAMROT.delta = 0; CAMROT.dphi = 0;
      V52.camPhi = rm.camPhi || 48;
      var th = V52.camTheta, ph = deg(V52.camPhi);
      var d = v52FitDist(rm, th, ph, 1.04);
      S.controls.minDistance = 1.2; S.controls.maxDistance = Math.max(60, d * 2);
      var tgt = new THREE.Vector3(rm.c[0], V52.tgtY, rm.c[1]);
      v52CamTo(tgt, th, ph, d, V52_CAM_DUR);
    }
    try { v4OvlAdd('room'); } catch (e0) {}
    v52ShowBar(id);
    try { v52BuildRoomDogs(); } catch (e1) {}
    try { v52SilFront(id); } catch (e1b) {}
    try { v52ShowBar(id); } catch (e2) {}
    try { v4Toast(rm.name + ' — 아이를 누르면 피드가 열려요 · 나가기는 위 버튼', null, 2400, 'v52in:' + id); } catch (e3) {}
    try { V4.lastNear = ''; } catch (e4) {}
    return true;
  }
  function v52LeaveRoom(){
    if (!V52.active) return;
    V52.active = ''; V52.exiting = false;
    v52CamHome();
    v52HideBar();
    try { v4OvlDrop('room'); } catch (e) {}
    try { V4.lastNear = ''; } catch (e2) {}
  }
  function v52CamHome(){   // 방·견사 시점 → 들어가기 전 카메라로 돌아온 뒤 캐릭터를 다시 따라간다 (13차 ①)
    var sv = V52.camSave; if (!sv || !S.controls || !S.camera) return;
    var off = sv.pos.clone().sub(sv.tgt), fit = fitDist(S.viewKey);
    CAMROT.delta = sv.delta; CAMROT.dphi = sv.dphi; S.followActive = true;
    if (sv.view > 0 && Math.abs(fit - sv.view) > 1e-3){   // 방 안에서 화면 크기가 바뀌었으면 onResize 와 같은 비율로 거리만 맞춘다
      off.multiplyScalar(fit / sv.view); S.fitRef = sv.fit * fit / sv.view; updateCameraLimits(S.fitRef);
    } else { S.fitRef = sv.fit; S.controls.minDistance = sv.min; S.controls.maxDistance = sv.max; }
    var r = off.length();
    v52CamTo(sv.tgt.clone(), Math.atan2(off.x, off.z), Math.acos(Math.max(-1, Math.min(1, off.y / r))), r, V52_CAM_DUR);
    V52.camDone = function(){ V52.camSave = null; };
  }
  function v52KenLabel(kk){ return v4KennelSub(kk.id) || (kk.cell && kk.cell.label) || kk.id; }
  function v52KenRoom(kk){
    var c = kk.cell, a = deg(c.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a);
    return { u: 0, v: 0, w: wl(c.w), d: wl(c.d), h: KEN_H, c: [kk.cx, kk.cz], camPhi: V52KEN.phi, pad: V52KEN.pad,
      l2w: function(u, v){ return { x: kk.cx + u * ca - v * sa, z: kk.cz + u * sa + v * ca }; } };
  }
  function v52KenDoorTag(id){
    for (var i = 0; i < DOORS.length; i++) if (DOORS[i].tag === 'kennel:' + id || DOORS[i].tag === 'room:' + id) return DOORS[i].tag;
    return '';
  }
  function v52KenNearName(kk){   // 톡 한 화면 자리(_ndc)에서 가장 가까운 아이
    var best = '', bd = 1e9;
    (kk.items || []).forEach(function(it){
      _hitV.set(it.root.position.x, 0.03 + (it.height || 0.4) * 0.5, it.root.position.z).project(S.camera);
      var d = Math.hypot((_hitV.x - _ndc.x) * (S.camera.aspect || 1), _hitV.y - _ndc.y);
      if (d < bd){ bd = d; best = it.name; }
    });
    return best;
  }
  function v4BatchStill(){
    var no = [S.objects.blueShed, S.objects.mungkeu];
    DOORS.forEach(function(d){ no.push(d.leaf); });
    Object.keys(OP.props || {}).forEach(function(k){ var p = OP.props[k]; if (p && p.mesh) no.push(p.mesh); });
    V52CUT.meshes.forEach(function(e){ no.push(e.mesh); });
    return window.V4BATCH.build(S.scene, S.stillRoots || [], function(o){ return no.indexOf(o) >= 0; });
  }
  function v52KenCutClear(){   // 원래 공용 재질로 되돌리고 복제본은 버린다
    window.V4BATCH.close();
    V52KEN.cut.forEach(function(o){ o.mesh.material = o.base; o.mat.dispose(); });
    V52KEN.cut = []; V52KEN.cur = 1;
  }
  function v52KenCutMake(id){
    v52KenCutClear();
    var g = null; S.scene.children.forEach(function(o){ if (o.userData.ken && o.userData.ken.id === id) g = o; });
    if (!g) return;
    window.V4BATCH.open(g);   // 이 견사만 낱개로 그려야 앞 펜스를 흐리게 할 수 있다
    var K = g.userData.ken;
    g.children.forEach(function(o){   // 문(Group)은 그대로 — 문 쪽 펜스와 카메라 쪽(남쪽) 면만
      if (!o.isMesh || !(Math.abs(o.position.z - K.front) < 0.05 || o.position.z > K.d / 2 - 0.08)) return;
      var m = o.material.clone(); m.transparent = true;
      V52KEN.cut.push({ mesh: o, base: o.material, mat: m });
      o.material = m;
    });
  }
  function v52KennelEnter(kk){
    if (!V52.inited || !kk || !kk.cell || !S.camera || !S.controls || !S.human) return false;
    if (V52.active || v4HardBusy()) return false;
    if (V52.kennel && V52.kennel.id === kk.id) return true;
    var rm = v52KenRoom(kk), tag = v52KenDoorTag(kk.id), nms = (kk.names || []).filter(Boolean);
    V52.kennel = { id: kk.id, rm: rm, goal: S.tapActive ? S.tapGoal : null };
    V4DOORF.force = tag ? { tag: tag, until: Infinity } : null;
    v52KenCutMake(kk.id);
    v52CamSnap(); S.followActive = false; CAMROT.delta = 0; CAMROT.dphi = 0; V52.camPhi = rm.camPhi; V52.camDone = null;
    var d = v52FitDist(rm, V52.camTheta, deg(rm.camPhi), rm.pad);
    S.controls.minDistance = 1.2; S.controls.maxDistance = Math.max(60, d * 2);
    v52CamTo(new THREE.Vector3(kk.cx, V52.tgtY, kk.cz), V52.camTheta, deg(rm.camPhi), d, V52_CAM_DUR);
    var el = v4Dom('v52room');
    v4Dom('v52room-name').textContent = v52KenLabel(kk);
    v4Dom('v52room-cnt').textContent = nms.join(', ');
    el.hidden = false; el.classList.add('on');
    v4OvlAdd('kennel');
    if (V4MAP.open){ var i = V4OVL.list.indexOf('2d'); if (i >= 0) V4OVL.list.push(V4OVL.list.splice(i, 1)[0]); }   // 뒤로가기는 보이는 2D 부터 닫는다
    V4.lastNear = '';
    return true;
  }
  function v52KennelExit(keepCam){
    if (!V52.kennel) return false;
    V52.kennel = null; V4DOORF.force = null;   // 문은 다시 닫힘 (펜스는 틱에서 되돌아온다)
    if (!keepCam) v52CamHome();
    v52HideBar(); v4OvlDrop('kennel'); V4.lastNear = '';
    return true;
  }
  function v52KennelTick(dt){
    var k = V52.kennel, g = S.tapActive ? S.tapGoal : null;
    if (k){
      if (S.strolling || v4EscortActive() || (g && (!k.goal || Math.hypot(g.x - k.goal.x, g.z - k.goal.z) > 0.3))) v52KennelExit();   // 새로 걷기 시작 = 시점도 따라간다
    }
    if (!V52KEN.cut.length) return;
    var want = V52.kennel ? 0 : 1;
    if (V52KEN.cur !== want){
      V52KEN.cur = want ? Math.min(1, V52KEN.cur + dt / 0.2) : Math.max(0, V52KEN.cur - dt / 0.2);
      var op = V52KEN.op + (1 - V52KEN.op) * V52KEN.cur;
      V52KEN.cut.forEach(function(o){ o.mat.opacity = o.base.opacity * op; o.mat.alphaTest = o.base.alphaTest * op; });
    } else if (want) v52KenCutClear();
  }
  function v4InFence(x, z){ return !!(FENCE_POLY && pipW(x, z, FENCE_POLY)); }
  function v4FenceNav(fn){   // 울타리 밖 칸을 막은 격자로 fn 실행 (끝나면 원래 격자로)
    var b0 = NAV.blk, r0 = NAV.reach;
    try {
      if (V4FNAV.src !== b0){
        var b = new Uint8Array(b0), i, c;
        for (i = 0; i < b.length; i++) if (!b[i]){ c = navCellXZ(i); if (!v4InFence(c.x, c.z)) b[i] = 1; }
        NAV.blk = b; navFlood();
        V4FNAV.blk = b; V4FNAV.reach = NAV.reach; V4FNAV.src = b0;
      }
      NAV.blk = V4FNAV.blk; NAV.reach = V4FNAV.reach;
      return fn();
    } finally { NAV.blk = b0; NAV.reach = r0; }
  }
  function v4FenceReach(x, z){ return v4FenceNav(function(){ return navReachable(x, z); }); }
  function v4FenceNearest(x, z, maxR){
    return v4FenceNav(function(){ if (navReachable(x, z)) return { x: x, z: z }; var i = navNearestFree(x, z, maxR, true); return i >= 0 ? navCellXZ(i) : null; });
  }
  /* 경로를 0.05 간격으로 훑는다 → out: 안쪽에 들어온 뒤 다시 밖으로 나간 점 수(+ 정문이 아닌 울타리를 가로지른 횟수) · ei/ex/ez: 처음 들어온 구간·자리 */
  function v4RouteScan(fx, fz, pts){
    var r = { n: 0, out: 0, ei: -1, ex: fx, ez: fz }, ax = fx, az = fz;
    if (v4InFence(fx, fz)) r.ei = 0;
    for (var i = 0; i < pts.length; i++){
      var dx = pts[i].x - ax, dz = pts[i].z - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05));
      for (var j = 1; j <= n; j++){
        var x = ax + dx * j / n, z = az + dz * j / n, inF = v4InFence(x, z);
        r.n++;
        if (r.ei >= 0){ if (!inF) r.out++; }
        else if (inF && v4FenceReach(x, z)){ r.ei = i; r.ex = x; r.ez = z; }
      }
      if (fenceBlocked(ax, az, pts[i].x, pts[i].z)) r.out++;
      ax = pts[i].x; az = pts[i].z;
    }
    return r;
  }
  function v4InKennelNarrow(k, x, z, pad){   // 그 견사 칸 안인가 (좁은 몸 반지름 구역과 같은 판정)
    var c = k && k.cell; if (!c) return false;
    var a = deg(c.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a), dx = x - k.cx, dz = z - k.cz;
    pad = pad == null ? 0.02 : pad;
    return Math.abs(dx * ca + dz * sa) <= wl(c.w) / 2 + pad && Math.abs(-dx * sa + dz * ca) <= wl(c.d) / 2 + pad;
  }
  function v4KenAt(x, z, pad){
    var ks = (typeof ROSTER !== 'undefined' && ROSTER.kennels) || {};
    for (var id in ks) if (v4InKennelNarrow(ks[id], x, z, pad)) return ks[id];
    return null;
  }
  function v4KenHasDoor(k){ var s = v49KennelStand(k); return !v4InKennelNarrow(k, s.x, s.z, 0); }   // R-W 는 복도 위에 있는 칸이라 문이 없다
  function v4KenOut(k){ return (v4KenHasDoor(k) ? [{ x: k.cx, z: k.cz }, { x: k.doorX, z: k.doorZ }] : []).concat([v49KennelStand(k)]); }
  function v4PoopCleanOk(po){   // 똥과 같은 쪽에 서 있을 때만 치운다
    var H = S.human && S.human.root.position; if (!H) return false;
    if (v4InFence(po.x, po.z) && !v4InFence(H.x, H.z)) return false;
    var k = v4KenAt(po.x, po.z, 0);
    if (k) return v4InKennelNarrow(k, H.x, H.z);
    return !COLL.segs.some(function(s){ return segCross(H.x, H.z, po.x, po.z, s.ax, s.az, s.bx, s.bz); });
  }
  function v4PoopRouteCheck(po){   // 운동장 똥: 그래도 울타리 밖을 지나는 길뿐이면 가지 않는다
    var H = S.human.root.position;
    if (!S.tapActive || !S.tapRoute || !v4InFence(po.x, po.z) || !v4RouteScan(H.x, H.z, S.tapRoute).out) return;
    S.pendingPoop = null; v4WalkStop(); v4Toast('지금은 갈 수 없는 자리예요', null, 1800, 'poopno', true);
  }
  function v4WalkStop(){
    S.tapActive = false; S.tapRoute = null; S.tapTarget = null; S.tapGoal = null; S.escape = null; S.unstuck = null; S.tapHumanSpd = 0;
    if (MOVE_ON) Movement.endTap();
    S.mode = 'Idle'; applyMode(); updateUI();
  }
  function v4PkEscape(){   // 벽·울타리에 바짝 붙어 서 있으면 먼저 빠져나올 안쪽 빈 자리 (견사·복도 안이면 필요 없음)
    var H = S.human.root.position;
    if (!NAV.ready || !v4InFence(H.x, H.z) || navReachable(H.x, H.z) || v49InCorridor(H.x, H.z) || v4KenAt(H.x, H.z)) return null;
    var e = v4FenceNearest(H.x, H.z, 90);
    return e && Math.hypot(e.x - H.x, e.z - H.z) > 0.07 ? e : null;   // 0.07 안이면 이미 빠져나온 것 (updateTapWalk 도착 판정과 같은 값)
  }
  function v4PkRoute(){   // 지금 자리 → 복도 → 문 → 칸 안 → 똥 (밖으로 새는 길이면 null)
    var k = V4PK.k, po = V4PK.po, H = v4PkEscape() || S.human.root.position, end = [{ x: po.x, z: po.z }];
    if (v4InKennelNarrow(k, H.x, H.z)) return end;
    if (v4KenHasDoor(k)) end = [{ x: k.doorX, z: k.doorZ }, { x: k.inX, z: k.inZ }, { x: k.cx, z: k.cz }].concat(end);
    var pts = v49RouteToKennelFrom(k, H.x, H.z).concat(end);
    if (v4RouteScan(H.x, H.z, pts).out) pts = v49RouteToKennelFrom(k, H.x, H.z, 'm').concat(end);
    return v4RouteScan(H.x, H.z, pts).out ? null : pts;
  }
  function v4PkWalk(pts){
    var e = v4PkEscape();
    S.escape = null; v49StartRoute(pts, true);
    if (e){ S.escape = { tx: e.x, tz: e.z }; S.escapeGoal = S.tapGoal; S.escapeNoMode = true; }
  }
  function v4PkDoor(){   // 이 견사 문 1개만 — 멀리서 다른 견사를 들여다보는 동안에는 그 문을 그대로 둔다
    var k = V4PK.k, v = V52.kennel, H = S.human.root.position, f = V4DOORF.force;
    if (v && v.id !== k.id && Math.hypot(H.x - k.doorX, H.z - k.doorZ) > 0.9) return;
    var tag = v52KenDoorTag(k.id);
    if (tag ? !(f && f.tag === tag) : f) V4DOORF.force = tag ? { tag: tag, until: Infinity } : null;
  }
  function v4PkGo(po, k){
    v4EscortCancelEarly('poop');   // 14차 ①
    if (v4HardBusy()) return false;
    if (V4PK.po === po && (V4PK.phase === 'clean' || (V4PK.phase === 'go' && S.tapActive))) return true;   // 같은 똥 연타 = 하던 일 계속
    v4PkEnd();
    V4PK.phase = 'go'; V4PK.po = po; V4PK.k = k;
    var pts = v4PkRoute();
    if (!pts){ v4PkEnd(); v4Toast('지금은 갈 수 없는 자리예요', null, 1800, 'poopno', true); return false; }
    v4PkWalk(pts); S.pendingPoop = po; v4PkDoor();
    v4Toast(v52KenLabel(k) + ' 견사로 들어가서 치워요 ›', null, 2500, 'poopgo', true);
    return true;
  }
  function v4PkOut(){   // 다 치웠다 → 문 → 복도 자리
    V4PK.phase = 'out'; V4PK.po = null; V4PK.wait = 0;
    if (V4PK.zoom && V52.kennel && V52.kennel.id === V4PK.k.id) v52KennelExit();
    v4PkWalk(v4KenOut(V4PK.k));
  }
  function v4PkEnd(){   // 문은 원래대로 (들여다보는 견사가 있으면 그 문)
    if (!V4PK.phase) return;
    if (S.pendingPoop && S.pendingPoop === V4PK.po) S.pendingPoop = null;
    V4PK.phase = ''; V4PK.po = null; V4PK.k = null; V4PK.zoom = false; V4PK.wait = 0;
    var tag = V52.kennel ? v52KenDoorTag(V52.kennel.id) : '';
    V4DOORF.force = tag ? { tag: tag, until: Infinity } : null;
  }
  function v4PkTick(dt){
    var H = S.human.root.position, k = V4PK.k;
    /* 견사·복도에서 끼임 탈출이 켜지면 벽 너머(울타리 밖일 수 있음) 대신 지금 경로의 다음 점으로 */
    if (S.escape && !S.escape.v6 && S.tapTarget && !S.strolling && !v4EscortActive() && !navReachable(H.x, H.z) && (v49InCorridor(H.x, H.z) || v4KenAt(H.x, H.z))){
      S.escape = { tx: S.tapTarget.x, tz: S.tapTarget.z, v6: true }; S.escapeGoal = S.tapGoal; S.escapeNoMode = true;
    }
    if (!V4PK.phase) return;
    if (S.strolling || v4EscortActive()){ v4PkEnd(); return; }
    v4PkDoor();
    var inK = v4InKennelNarrow(k, H.x, H.z);
    if (V4PK.phase === 'out'){
      if (!inK || (!S.tapActive && !v4KenHasDoor(k))) v4PkEnd();
      else if (!S.tapActive && (V4PK.wait += dt) > 0.4) v4PkOut();
      return;
    }
    var po = V4PK.po, busy = v4WorkBusy() || !!po._loveT;
    if (V4PK.phase === 'go'){
      var st = v49KennelStand(k);
      if (!V4PK.zoom && !V52.kennel && S.tapActive && Math.hypot(H.x - st.x, H.z - st.z) < 0.5) V4PK.zoom = v52KennelEnter(k);   // 문 앞에 오면 견사 시점(앞 펜스 옅게) — 걷기는 그대로
      if (S.tapActive){ V4PK.wait = 0; return; }
      if (busy || !po.alive){ V4PK.phase = 'clean'; V4PK.wait = 0; }
      else if ((V4PK.wait += dt) > 0.4){ if (inK) v4PkOut(); else v4PkEnd(); }
      return;
    }
    if (busy || S.tapActive) return;
    V4PK.wait += dt;
    if (!V4ANIM.oneshot || V4PK.wait > 1.5) v4PkOut();
  }
  function v4KwClamp(k, x, z){   // 칸 벽에서 0.1 안쪽
    var c = k.cell, a = deg(c.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a), dx = x - k.cx, dz = z - k.cz;
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca, mu = Math.max(0, wl(c.w) / 2 - 0.1), mv = Math.max(0, wl(c.d) / 2 - 0.1);
    u = Math.max(-mu, Math.min(mu, u)); v = Math.max(-mv, Math.min(mv, v));
    return { x: k.cx + u * ca - v * sa, z: k.cz + u * sa + v * ca };
  }
  function v4KwRoute(){   // 지금 자리 → (있던 칸 문) → 복도 → 문 → 칸 안 → 목표 · 밖으로 새는 길뿐이면 null
    var k = V4KW.k, g = V4KW.goal, H = v4PkEscape() || S.human.root.position, end = [{ x: g.x, z: g.z }];
    if (k && v4InKennelNarrow(k, H.x, H.z)) return end;
    if (k && v4KenHasDoor(k)) end = [{ x: k.doorX, z: k.doorZ }, { x: k.inX, z: k.inZ }, { x: k.cx, z: k.cz }].concat(end);
    var to = k || { cx: g.x }, pts = v49RouteToKennelFrom(to, H.x, H.z).concat(end);
    if (v4RouteScan(H.x, H.z, pts).out) pts = v49RouteToKennelFrom(to, H.x, H.z, 'm').concat(end);
    return v4RouteScan(H.x, H.z, pts).out ? null : pts;
  }
  function v4KwGo(x, z){   // 목표가 견사 칸·복도 안이면 걷기 시작 → 목표 자리 · 아니면 null · 갈 수 없으면 false
    if (!S.human || !NAV.ready || S._arriving || S._v4NoDetour || S.strolling || v4EscortActive() || v4HardBusy()) return null;
    var k = v4KenAt(x, z, 0), cor = !k && v49InCorridor(x, z);
    if (!k && !cor) return null;
    if (V4PK.phase) v4PkEnd();
    if (MOVE_ON && v4WorkCancel()) toast('하던 일을 멈췄어요');
    var H = S.human.root.position, k0 = v4KenAt(H.x, H.z);
    V4KW.k = k; V4KW.from = (k0 && k0 !== k) ? k0 : null;
    V4KW.goal = k ? v4KwClamp(k, x, z) : { x: x, z: v49CorrZ(x) + Math.max(-0.2, Math.min(0.2, z - v49CorrZ(x))) };
    var pts = v4KwRoute();
    V4KW.last = { tx: +V4KW.goal.x.toFixed(3), tz: +V4KW.goal.z.toFixed(3), kennelId: k ? k.id : '', corridor: !!cor, doorTag: (k && v4KenHasDoor(k)) ? v52KenDoorTag(k.id) : '', routePoints: pts ? pts.length : 0, arrived: false, dist: null };
    if (!pts){ V4KW.on = false; V4KW.k = null; v4Toast('지금은 갈 수 없는 자리예요', null, 1800, 'kwno'); return false; }
    v4PkWalk(pts); V4KW.goal = S.tapGoal; V4KW.on = true;
    var side = v4SideOf(k); if (side) V4DOORF.out = { side: side, route: S.tapRoute };   // 9차 ⑧ 규칙 그대로: 반대쪽 통로 문은 닫힌 채
    v4KwDoor();
    return V4KW.goal;
  }
  function v4KwDoor(){   // 지금 지나야 하는 견사 문 1개만 — 나오는 칸 문 → 들어갈 칸 문
    var H = S.human.root.position, inFrom = V4KW.from && v4InKennelNarrow(V4KW.from, H.x, H.z), k = inFrom ? V4KW.from : V4KW.k;
    if (!inFrom && k && v4InKennelNarrow(k, H.x, H.z) && !V4KW.tag) k = null;   // 처음부터 그 칸 안이면 문을 열 일이 없다
    var tag = (k && v4KenHasDoor(k)) ? v52KenDoorTag(k.id) : '', f = V4DOORF.force;
    if (tag){ if (!(f && f.tag === tag)) V4DOORF.force = { tag: tag, until: Infinity }; V4KW.tag = tag; }
    else if (f && V4KW.tag && f.tag === V4KW.tag) V4DOORF.force = null;
  }
  function v4KwEnd(){   // 도착·취소: 내가 연 문만 원래대로 (들여다보는 견사가 있으면 그 문)
    V4KW.on = false; V4KW.from = null;
    var f = V4DOORF.force;
    if (!V4PK.phase && f && V4KW.tag && f.tag === V4KW.tag && !(V52.kennel && v52KenDoorTag(V52.kennel.id) === f.tag)) V4DOORF.force = null;
    V4KW.tag = '';
  }
  function v4KwTick(){
    if (!V4KW.k && !V4KW.on) return;
    var H = S.human.root.position;
    if (V4KW.on){
      if (S.strolling || v4EscortActive() || V4PK.phase){ v4KwEnd(); V4KW.k = null; return; }
      if (S.tapActive && S.tapGoal === V4KW.goal){ v4KwDoor(); return; }
      if (S.tapActive){ v4KwEnd(); }   // 다른 곳으로 가기 시작
      else { var d = Math.hypot(H.x - V4KW.goal.x, H.z - V4KW.goal.z); V4KW.last.dist = +d.toFixed(3); V4KW.last.arrived = d < 0.25; v4KwEnd(); }
    }
    if (V4KW.k && !v4InKennelNarrow(V4KW.k, H.x, H.z)) V4KW.k = null;   // 칸에서 나왔다
  }
  function v4KwTap(gp){   // 견사 히트를 톡 했을 때 — 바닥이 칸·복도 안이면 걷기 (들여다보는 중인 견사는 기존처럼 피드)
    if (V4MAP.open) return false;
    var k = v4KenAt(gp.x, gp.z, 0);
    if (k && V52.kennel && V52.kennel.id === k.id) return false;
    if (k || v49InCorridor(gp.x, gp.z)) v4EscortCancelEarly('tap');   // 14차 ①: 견사 칸·복도 바닥 톡도 바닥 탭 이동
    var g = v4KwGo(gp.x, gp.z);
    if (g === null) return false;
    if (g){
      try { v4TapFxAt(g.x, g.z); } catch (eFx) {}
      if (k){
        var nms = (k.names || []).filter(Boolean);
        v4Toast(v52KenLabel(k) + (nms.length ? ' · ' + nms.slice(0, 3).join(', ') + (nms.length > 3 ? ' 외' : '') : '') + ' ›', nms[0] ? function(){ v4GoFeedByName(nms[0]); } : null, 2600, 'k:' + k.id);
      }
    }
    return true;
  }
  function v52Exit(){
    if (V52.kennel) return v52KennelExit();
    if (!V52.active) return false;
    var rm = V52.rooms[V52.active]; if (!rm || !S.human) return false;
    if (V52.exiting) return true;
    if (v52EscWaiting() && ESCORT.phase === 'out') return true;   // 12차 ①: 아이와 이미 나가는 중
    v4EscortCancelEarly('exit');   // 14차 ①: 데리러 가던 중에 [나가기] → 산책 접고 나간다
    V52.exiting = true;
    var ok = null;
    try { ok = startTapWalk(rm.exitSpot.x, rm.exitSpot.z); } catch (e) {}
    if (!ok || !S.tapActive){
      S.human.root.position.x = rm.exitSpot.x; S.human.root.position.z = rm.exitSpot.z;
      V52.exiting = false;
    }
    try { v4Toast('밖으로 나가요', null, 1200, 'v52out'); } catch (e2) {}
    return true;
  }
  function v52GoEnter(id){
    var rm = V52.rooms[id]; if (!rm || !S.human) return false;
    if (V52.active) return V52.active === id;
    v4EscortCancelEarly('room');   // 14차 ①
    if (typeof v4HardBusy === 'function' && v4HardBusy()) return false;
    if (S.strolling) stopStroll(true);
    var r = startTapWalk(rm.inSpot.x, rm.inSpot.z);
    if (!r) return false;
    V52.wantRoom = id;
    try { v4Toast(rm.name + ' 들어가요', null, 1300, 'v52go:' + id); } catch (e) {}
    return true;
  }
  function v52EscK(id, name){
    var rm = V52.rooms[id], it = null; if (!rm) return null;
    try { if (!V52.dogsBuilt) v52BuildRoomDogs(); } catch (e) {}
    (V52.dogs[id] || []).forEach(function(d){ if (d.name === name) it = d; });
    if (!it) return null;
    return V52ESC.last = { id: id, room52: id, full: rm.name, names: [it.name], items: [it], guestOut: false, cx: it.home.x, cz: it.home.z,
      inX: rm.doorIn.x, inZ: rm.doorIn.z, doorX: rm.doorOut.x, doorZ: rm.doorOut.z };
  }
  function v52EscLeg(a, b){ var r = planRoute(a.x, a.z, b.x, b.z); return (r && r.length) ? r : [{ x: b.x, z: b.z }]; }
  function v52EscOut(k){   // 문 밖 → 사무실동 출구 → 산책 시작 자리
    var ex = V52.rooms[k.room52].exitSpot;
    return v52EscLeg({ x: k.doorX, z: k.doorZ }, ex).concat(v52EscLeg(ex, v49YardStart()));
  }
  function v52EscWalkIn(k){   // 방 안 도착 자리까지 걷기 (견사 안에서 출발해도 문으로 나오는 기존 탭 이동 그대로)
    var s = V52.rooms[k.room52].inSpot;
    if (v4FeedIsOpen()) v4FeedClose();
    if (!startTapWalk(s.x, s.z, true) || !S.tapActive) return false;
    V52ESC.goal = { x: s.x, z: s.z };
    return true;
  }
  function v52EscWaiting(){ return !!(ESCORT.k && ESCORT.k.room52 && (ESCORT.phase === 'go' || ESCORT.phase === 'out')); }   // 아직 산책 시작 전
  function v52EscSame(x, z){   // 끼임에서 빠져나온 뒤 같은 목적지로 이어 걷는 것은 새 탭이 아니다
    var g = V52ESC.goal; return !!(g && Math.hypot(g.x - x, g.z - z) < 0.02);
  }
  function v52EscCancel(){   // 손님 제거 · 원본 다시 보임 · 이번에 넣은 대기열만 삭제 · 보상 0
    var k = ESCORT.k, g = ESCORT.guest, wid = ESCORT.walkId; if (!k || !k.room52) return false;
    if (g){ g.dead = true; if (g.root && g.root.parent) g.root.parent.remove(g.root); v4AORemove(g.root); }
    k.items.forEach(function(it){ it.root.visible = true; }); k.guestOut = false;
    ESCORT.phase = 'idle'; ESCORT.k = null; ESCORT.guest = null; ESCORT.greet = null; ROSTER.guest = null; ESCORT.path = null; ESCORT.guestName = null; ESCORT.walkId = '';
    ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0; V52ESC.goal = null;
    if (MOVE_ON){ Movement.unbindDog(); v4RouteBase(); }
    S.edgeDog = null; S.strollGuest = null;
    if (wid && !V52ESC.queued){
      var q = v4CareQueue();
      for (var i = q.length - 1; i >= 0; i--) if (q[i] && (q[i].walkId === wid || q[i].id === wid)) q.splice(i, 1);
      v4CareSave();
    }
    v4Toast('산책은 다음에 가요', null, 1600, 'esc52no');
    return true;
  }
  function v52EscInfo(){   // 검수용
    var k = ESCORT.k && ESCORT.k.room52 ? ESCORT.k : null, g = k && ESCORT.guest, l = k || V52ESC.last, H = S.human.root.position;
    return { active: !!k, room: l ? l.room52 : '', name: l ? l.names[0] : '', phase: ESCORT.phase, human: [+H.x.toFixed(3), +H.z.toFixed(3)],
      guest: g ? { name: g.name, pos: [+g.root.position.x.toFixed(3), +g.root.position.z.toFixed(3)], ready: !!g.ready, leashOK: v4GuestLeashReady(g) } : null,
      originalVisible: l ? !!l.items[0].root.visible : true };
  }
  function v52DoorTap(id){
    if (!V52.rooms[id]) return;
    if (V52.active === id){ v52Exit(); return; }
    if (V52.active) return;
    v52GoEnter(id);
  }
  function v52TapRoomDog(d){
    if (!d || !d.name) return;
    if (V52.active !== d.room52) return;
    try { showBubble(d.key, d.name, 1600, 'happy'); } catch (e) {}
    try { v4GoFeedByName(d.name); } catch (e2) {}
  }
  function v52NearBest(hx, hz, bd){
    if (!V52.inited) return null;
    var best = null, d = 1e9;
    if (!V52.active){
      for (var i = 0; i < V52.order.length; i++){
        var rm = V52.rooms[V52.order[i]]; if (!rm || !rm.prompts) continue;
        for (var p = 0; p < rm.prompts.length; p++){
          var dd = Math.hypot(hx - rm.prompts[p].x, hz - rm.prompts[p].z);
          if (dd < 0.55 && dd < bd && dd < d){
            d = dd;
            best = { key: 'r52:' + rm.id, text: rm.name + ' 들어가기 ›', fn: (function(id){ return function(){ v52GoEnter(id); }; })(rm.id) };
          }
        }
      }
    } else {
      var arr = V52.dogs[V52.active] || [];
      for (var j = 0; j < arr.length; j++){
        var dg = arr[j]; if (!dg || !dg.root) continue;
        var dj = Math.hypot(hx - dg.root.position.x, hz - dg.root.position.z);
        if (dj < 0.30 && dj < bd && dj < d){
          d = dj;
          best = { key: 'r52d:' + dg.key, text: (dg.name || '아이') + ' · 피드 보기 ›', fn: (function(nm){ return function(){ v4GoFeedByName(nm); }; })(dg.name) };
        }
      }
    }
    return best ? { d: d, best: best } : null;
  }
  function v52Tick(dt, now){
    if (!V52.inited || !S.human || !S.camera) return;
    dt = dt || 0.016; if (dt > 0.1) dt = 0.1;
    var hp = S.human.root.position;
    // 1) 위치로 방 진입 · 이탈 판정 (문 통로로만 들어오고 나간다)
    if (!V52.active){
      if (!V52.exiting){
        var inId = v52RoomAt(hp.x, hp.z);
        if (inId) v52Enter(inId);
      }
    } else {
      var rm = V52.rooms[V52.active], l = v52W2L(hp.x, hp.z);
      if (Math.abs(l.u - rm.u) > rm.w / 2 + 0.03 || Math.abs(l.v - rm.v) > rm.d / 2 + 0.03) v52LeaveRoom();
    }
    // 2) 앞벽 페이드 (0.2초에 0↔1)
    for (var i = 0; i < V52CUT.mats.length; i++){
      var en = V52CUT.mats[i];
      var want = (V52.active && en.rooms.indexOf(V52.active) >= 0) ? 0 : 1;
      if (en.cur !== want){
        var step = dt / 0.2;
        en.cur = (en.cur < want) ? Math.min(want, en.cur + step) : Math.max(want, en.cur - step);
        v52ApplyCut(en);
      }
    }
    // 3) 카메라 트윈 · 견사 시점
    v52KennelTick(dt);
    v52CamStep(dt);
  }
  function v52CatSpots(n){
    var cols = [-0.46, -0.22, 0.02, 0.24], rows = [-0.56, -0.28, 0.0, 0.28, 0.56], out = [];
    for (var i = 0; i < n; i++){
      var r = Math.floor(i / cols.length) % rows.length, c = i % cols.length;
      out.push({ u: cols[c] + ((i * 37 % 5) - 2) * 0.012, v: rows[r] + ((i * 13 % 5) - 2) * 0.012 });
    }
    return out;
  }
  function v52SilFront(id){
    if (!ROSTER || !ROSTER.silQueue || !ROSTER.silQueue.length) return;
    var arr = V52.dogs[id] || []; if (!arr.length) return;
    var mine = [];
    for (var i = ROSTER.silQueue.length - 1; i >= 0; i--){ if (arr.indexOf(ROSTER.silQueue[i]) >= 0) mine.unshift(ROSTER.silQueue.splice(i, 1)[0]); }
    for (var j = 0; j < mine.length; j++) ROSTER.silQueue.unshift(mine[mine.length - 1 - j]);
  }
  function v52BuildRoomDogs(){
    if (V52.dogsBuilt || !V52.inited || !ROSTER) return false;
    if (typeof V4DOGS === 'undefined' || !V4DOGS || !V4DOGS.rows || !V4DOGS.rows.length) return false;
    var rows = V4DOGS.rows, total = 0;
    V52.order.forEach(function(id){
      var rm = V52.rooms[id]; if (!rm) return;
      var arr = rows.filter(function(d){ return String(d.room || '') === id; });
      var spots = (id === 'cat') ? v52CatSpots(arr.length) : (rm.spots || []);
      var items = [];
      arr.forEach(function(d, i){
        var sp = spots[i] || { u: rm.u + ((i % 3) - 1) * 0.14, v: rm.v };
        var spU = Array.isArray(sp) ? sp[0] : sp.u, spV = Array.isArray(sp) ? sp[1] : sp.v;
        var type = (id === 'cat') ? 'cat_chubby' : v35PetTypeFor(d.name, id);
        var h = v37DogH(type);
        var w = v52L2W(spU, spV);
        var yaw = ((v35Hash(d.name || ('n' + i)) % 100) / 100 - 0.5) * 1.3;
        var item = { key: 'r52:' + id + ':' + i, name: d.name, id: d.id || '', room52: id, room: id, kind: (id === 'cat' ? 'cat' : 'dog'),
          root: new THREE.Group(), home: { x: w.x, z: w.z }, tgt: null, waitU: 0, model: null, mixer: null, actions: null, cur: null,
          static: true, height: h, scaleK: 1, type: type, variant: null, bob: Math.random() * 10, idx: i,
          lod: false, sil: null, sharp: null, sharpT: 0, hasSil: false, inside: true };
        item.root.position.set(w.x, 0.03, w.z); item.root.rotation.y = yaw;
        S.scene.add(item.root);
        if (P2.hitMat){
          var nh = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.16, item.height * 0.60), 10, 8), P2.hitMat);
          nh.position.set(0, item.height * 0.55, 0);
          nh.userData.pick = { type: 'dog', ref: item };
          item.root.add(nh); P2.pick.push(nh); item.hit = nh;
        }
        items.push(item); ROSTER.dogs.push(item); ROSTER.silQueue.push(item);
        try { v35EnsureType(type, function(){}); } catch (eT) {}
        total++;
      });
      V52.dogs[id] = items;
    });
    if (total){ V52.dogsBuilt = true; try { if (V52.active) v52ShowBar(V52.active); } catch (eB) {} }
    return total > 0;
  }
  function v52BuildFurniture(){
    if (V52.furnBuilt || !GW || !S.scene) return;
    var g = groupAt(S.scene, wx(GW.cx), wz(GW.cy), -GW.ang);
    g.name = 'v52rooms';
    S.scene.add(g);
    var wood = M('#c89a6a', { roughness: 0.85 }), woodD = M('#a87a4f', { roughness: 0.85 }), woodL = M('#d8b184', { roughness: 0.85 });
    var cream = M('#f6e4c8', { roughness: 0.95 }), pinkM = M('#f3c3c0', { roughness: 0.95 }), mint = M('#bfe0cf', { roughness: 0.95 });
    var sky = M('#cddff0', { roughness: 0.95 }), slate = M('#5f6b78', { roughness: 0.6 }), white = M('#fffdf8', { roughness: 0.7 });
    var rose = M('#e79a94', { roughness: 0.9 }), warm = M('#f2cf98', { roughness: 0.95 }), leaf = M('#8fc58c', { roughness: 0.9 });
    var F0 = 0.034;
    function P(geo, mat, u, y, v, ry, cast){ return put(g, geo, mat, u, F0 + y, v, ry || 0, cast === true, true); }
    function cyl(rt, rb, h, seg){ return new THREE.CylinderGeometry(rt, rb, h, seg || 10); }
    function bedCushion(u, v, w, d, mat, ry){
      P(rboxGeo(w, 0.04, d, Math.min(w, d) * 0.34), mat, u, 0, v, ry || 0);
      P(rboxGeo(w * 0.82, 0.03, d * 0.34, 0.015), white, u, 0.016, v + d * 0.16, ry || 0);
    }
    function catTower(u, v, h1, h2, matA, matB){
      P(rboxGeo(0.22, 0.035, 0.22, 0.02), cream, u, 0, v);
      P(cyl(0.022, 0.026, h1, 8), woodD, u, 0.035 + h1 / 2, v);
      P(rboxGeo(0.20, 0.028, 0.20, 0.02), matA, u, 0.035 + h1, v);
      P(cyl(0.02, 0.022, h2, 8), woodD, u + 0.05, 0.063 + h1 + h2 / 2, v - 0.03);
      P(rboxGeo(0.15, 0.026, 0.15, 0.02), matB, u + 0.05, 0.063 + h1 + h2, v - 0.03);
    }
    // ── 고양이방 (u -0.69..0.50, v -0.92..0.92 · 문 = 서벽 v0) ──
    catTower(-0.55, -0.74, 0.34, 0.20, warm, pinkM);
    catTower(0.37, 0.74, 0.22, 0.16, mint, sky);
    bedCushion(-0.46, 0.68, 0.17, 0.15, pinkM, 0.15);
    bedCushion(0.38, -0.58, 0.16, 0.15, sky, -0.12);
    P(rboxGeo(0.12, 0.008, 0.24, 0.02), mint, 0.40, 0, 0.02);
    P(cyl(0.036, 0.03, 0.022, 12), white, 0.40, 0.008 + 0.011, -0.05);
    P(cyl(0.036, 0.03, 0.022, 12), white, 0.40, 0.008 + 0.011, 0.09);
    P(cyl(0.02, 0.024, 0.22, 8), woodD, 0.30, 0.11, 0.30);
    P(rboxGeo(0.12, 0.022, 0.12, 0.02), warm, 0.30, 0.222, 0.30);
    // ── 쪼꼬미방 (u -2.50..-1.16, v 0.24..0.92 · 문 = 북벽) ──
    P(rboxGeo(0.96, 0.008, 0.34, 0.04), mint, -1.83, 0.001, 0.52);
    bedCushion(-2.36, 0.66, 0.20, 0.13, pinkM, 0.1);
    bedCushion(-1.30, 0.66, 0.20, 0.13, sky, -0.1);
    P(rboxGeo(0.09, 0.26, 0.26, 0.015), woodL, -1.22, 0, 0.50);
    P(rboxGeo(0.095, 0.02, 0.27, 0.008), woodD, -1.22, 0.26, 0.50);
    P(rboxGeo(0.05, 0.06, 0.04, 0.01), rose, -1.22, 0.28, 0.45);
    P(rboxGeo(0.05, 0.05, 0.04, 0.01), warm, -1.22, 0.28, 0.53);
    P(cyl(0.055, 0.045, 0.09, 10), wood, -2.42, 0.045, 0.38);
    P(new THREE.SphereGeometry(0.026, 10, 8), rose, -2.42, 0.115, 0.38);
    // ── 꼬물이방 (위·아래 거울) ──
    P(rboxGeo(0.96, 0.008, 0.34, 0.04), sky, -1.83, 0.001, -0.52);
    bedCushion(-2.36, -0.66, 0.20, 0.13, sky, -0.1);
    bedCushion(-1.30, -0.66, 0.20, 0.13, pinkM, 0.1);
    P(rboxGeo(0.09, 0.26, 0.26, 0.015), woodL, -1.22, 0, -0.50);
    P(rboxGeo(0.095, 0.02, 0.27, 0.008), woodD, -1.22, 0.26, -0.50);
    P(rboxGeo(0.05, 0.06, 0.04, 0.01), mint, -1.22, 0.28, -0.45);
    P(rboxGeo(0.05, 0.05, 0.04, 0.01), rose, -1.22, 0.28, -0.53);
    P(cyl(0.055, 0.045, 0.09, 10), wood, -2.42, 0.045, -0.38);
    P(new THREE.SphereGeometry(0.026, 10, 8), mint, -2.42, 0.115, -0.38);
    // ── 사무실 (u 0.50..1.815, v -0.92..0.92 · 문 = 동벽 v0 · 남서 변기칸 주의) ──
    P(rboxGeo(0.66, 0.008, 0.44, 0.03), cream, 1.26, 0.001, 0.08);
    var dkU = 1.24, dkV = -0.70;
    P(rboxGeo(0.74, 0.032, 0.30, 0.012), woodL, dkU, 0.21, dkV);
    [[-0.33, -0.11], [0.33, -0.11], [-0.33, 0.11], [0.33, 0.11]].forEach(function(o){
      P(rboxGeo(0.03, 0.21, 0.03, 0.008), woodD, dkU + o[0], 0, dkV + o[1]);
    });
    P(rboxGeo(0.24, 0.15, 0.022, 0.008), slate, dkU, 0.242, dkV - 0.10);            // 모니터
    P(rboxGeo(0.05, 0.04, 0.03, 0.008), slate, dkU, 0.242, dkV - 0.075);            // 모니터 받침
    P(rboxGeo(0.18, 0.012, 0.055, 0.006), white, dkU, 0.242, dkV + 0.05);           // 키보드
    P(cyl(0.02, 0.018, 0.04, 10), rose, dkU + 0.29, 0.262, dkV + 0.04);             // 머그컵
    P(rboxGeo(0.07, 0.008, 0.09, 0.004), white, dkU - 0.29, 0.242, dkV + 0.04);     // 서류
    // 의자
    P(rboxGeo(0.15, 0.03, 0.15, 0.02), slate, dkU, 0.115, -0.40);
    P(cyl(0.02, 0.02, 0.115, 8), slate, dkU, 0.0575, -0.40);
    P(rboxGeo(0.14, 0.02, 0.14, 0.02), slate, dkU, 0, -0.40);
    P(rboxGeo(0.15, 0.14, 0.025, 0.01), slate, dkU, 0.14, -0.335);
    // 서벽 책장
    P(rboxGeo(0.13, 0.42, 0.46, 0.015), wood, 0.60, 0, -0.52);
    P(rboxGeo(0.135, 0.02, 0.47, 0.008), woodD, 0.60, 0.14, -0.52);
    P(rboxGeo(0.135, 0.02, 0.47, 0.008), woodD, 0.60, 0.28, -0.52);
    P(rboxGeo(0.05, 0.12, 0.03, 0.008), rose, 0.60, 0.30, -0.66);
    P(rboxGeo(0.05, 0.10, 0.03, 0.008), mint, 0.60, 0.30, -0.60);
    P(rboxGeo(0.05, 0.12, 0.03, 0.008), sky, 0.60, 0.30, -0.54);
    P(rboxGeo(0.05, 0.09, 0.03, 0.008), warm, 0.60, 0.30, -0.48);
    // 화분
    P(cyl(0.06, 0.048, 0.09, 10), wood, 0.63, 0.045, -0.84);
    P(new THREE.SphereGeometry(0.062, 10, 8), leaf, 0.63, 0.15, -0.84);
    P(new THREE.SphereGeometry(0.045, 10, 8), leaf, 0.59, 0.22, -0.82);
    P(new THREE.SphereGeometry(0.04, 10, 8), leaf, 0.67, 0.20, -0.86);
    // 남쪽 창 아래 긴 의자
    P(rboxGeo(0.46, 0.10, 0.18, 0.03), woodL, 1.30, 0, 0.62);
    P(rboxGeo(0.44, 0.05, 0.17, 0.025), mint, 1.30, 0.10, 0.62);
    P(rboxGeo(0.44, 0.16, 0.045, 0.02), mint, 1.30, 0.14, 0.71);
    V52.furnBuilt = true;
  }
  function v52AddDoorPicks(){
    if (!P2.hitMat) return;
    function add(id, u, v, r){
      var w = v52L2W(u, v);
      var m = new THREE.Mesh(new THREE.SphereGeometry(r || 0.24, 10, 8), P2.hitMat);
      m.position.set(w.x, 0.42, w.z);
      m.userData.pick = { type: 'roomdoor', ref: id };
      S.scene.add(m); P2.pick.push(m);
    }
    var rm = V52.rooms.jjokomi; if (rm) add('jjokomi', rm.doorPos, rm.v - rm.d / 2, 0.24);
    rm = V52.rooms.kkomul; if (rm) add('kkomul', rm.doorPos, rm.v + rm.d / 2, 0.24);
    rm = V52.rooms.cat; if (rm) add('cat', rm.u - rm.w / 2, rm.doorPos, 0.26);
    rm = V52.rooms.office; if (rm){ add('office', rm.u + rm.w / 2, rm.doorPos, 0.24); add('office', 2.485, 0, 0.28); }
  }
  function v52Api(){
    return {
      state: function(){
        var bar = document.getElementById('v52room');
        return { inited: V52.inited, active: V52.active, kennel: V52.kennel ? V52.kennel.id : '', kennelCut: { n: V52KEN.cut.length, cur: +V52KEN.cur.toFixed(2) }, force: V4DOORF.force ? V4DOORF.force.tag : '', exiting: !!V52.exiting, dogsBuilt: !!V52.dogsBuilt, camPhi: V52.camPhi,
          camT: V52.camT ? { t: +V52.camT.t.toFixed(2), dur: V52.camT.dur } : null,
          cut: V52CUT.mats.map(function(en){ return { rooms: en.rooms.slice(), cur: +en.cur.toFixed(3), op: +en.mat.opacity.toFixed(3), tr: !!en.mat.transparent, n: en.meshes.length }; }),
          bar: bar ? { hidden: !!bar.hidden, on: bar.classList.contains('on'), name: (document.getElementById('v52room-name') || {}).textContent || '', cnt: (document.getElementById('v52room-cnt') || {}).textContent || '' } : null,
          camDist: S.camera ? +S.camera.position.distanceTo(S.controls.target).toFixed(2) : null,
          tgt: S.controls ? [+S.controls.target.x.toFixed(2), +S.controls.target.y.toFixed(2), +S.controls.target.z.toFixed(2)] : null,
          followActive: !!S.followActive,
          lim: S.controls ? [S.controls.minDistance, S.controls.maxDistance] : null,
          ovl: (typeof V4OVL !== 'undefined') ? V4OVL.list.slice() : null,
          pushed: (typeof V4OVL !== 'undefined') ? !!V4OVL.pushed : null,
          silQueue: (typeof ROSTER !== 'undefined' && ROSTER.silQueue) ? ROSTER.silQueue.length : -1, silReady: (typeof ROSTER !== 'undefined') ? ROSTER.silReady : -1,
          sharpN: (typeof ROSTER !== 'undefined') ? ROSTER.sharpN : -1, silN: (typeof ROSTER !== 'undefined') ? (ROSTER.dogs || []).filter(function(d){ return d.hasSil; }).length : -1 };
      },
      rooms: function(){
        var o = {};
        V52.order.forEach(function(id){
          var r = V52.rooms[id]; if (!r) return;
          o[id] = { id: r.id, name: r.name, u: +r.u.toFixed(4), v: +r.v.toFixed(4), w: +r.w.toFixed(4), d: +r.d.toFixed(4),
            doorSide: r.doorSide, doorPos: r.doorPos, doorW: r.doorW, camPhi: r.camPhi || 48,
            c: r.c.map(function(x){ return +x.toFixed(3); }),
            doorOut: [+r.doorOut.x.toFixed(3), +r.doorOut.z.toFixed(3)], doorIn: [+r.doorIn.x.toFixed(3), +r.doorIn.z.toFixed(3)],
            inSpot: [+r.inSpot.x.toFixed(3), +r.inSpot.z.toFixed(3)], exitSpot: [+r.exitSpot.x.toFixed(3), +r.exitSpot.z.toFixed(3)],
            prompts: (r.prompts || []).map(function(p){ return [+p.x.toFixed(3), +p.z.toFixed(3)]; }), count: v52Count(id) };
        });
        return o;
      },
      dogs: function(id){
        return (V52.dogs[id] || []).map(function(it){ return { key: it.key, name: it.name, x: +it.root.position.x.toFixed(3), z: +it.root.position.z.toFixed(3), h: +it.height.toFixed(2), hasSil: !!it.hasSil, sharp: !!it.sharp, lod: !!it.lod, type: it.type, hit: !!it.hit }; });
      },
      enter: function(id){ return v52GoEnter(id); },
      buildDogs: function(){ try { return v52BuildRoomDogs(); } catch (e) { return 'ERR ' + (e && e.stack || e); } },
      exit: function(){ return v52Exit(); },
      enterKennel: function(id){ return v52KennelEnter(ROSTER.kennels[id]); },
      tapKennel: function(id){ v4TapKennel(ROSTER.kennels[id]); return V52.kennel ? V52.kennel.id : ''; },
      doorTap: v52DoorTap,
      roomAt: function(x, z){ return v52RoomAt(x, z); },
      local: function(x, z){ var l = v52W2L(x, z); return { u: +l.u.toFixed(3), v: +l.v.toFixed(3) }; },
      narrow: function(x, z){ return v52Narrow(x, z); },
      l2w: function(u, v){ var p = v52L2W(u, v); return [p.x, p.z]; },
      tick: function(dt){ v52Tick(dt || 0.05, performance.now()); return window.__world.v52.state(); },
      tapDog: function(name){
        var d = null; V52.order.forEach(function(id){ (V52.dogs[id] || []).forEach(function(it){ if (it.name === name) d = it; }); });
        if (d) v52TapRoomDog(d); return !!d;
      },
      near: function(x, z, bd){ var r = v52NearBest(x, z, bd || 99); return r ? { d: +r.d.toFixed(3), key: r.best.key, text: r.best.text } : null; },
      furn: function(){ return V52_FURN.map(function(f){ return { u: f[0], v: f[1], w: f[2], d: f[3], tag: f[4] }; }); },
      furnSegs: function(){ return COLL.segs.filter(function(s){ return String(s.tag || '').indexOf('furn ') === 0; }).length; }
    };
  }
  function v52Init(){
    if (V52.inited || !GW || !L || !S.scene || !S.human) return false;
    try { v52InitRooms(); } catch (e0) { return false; }
    V52.inited = true;   // 방 정보가 준비되면 바로 (아래 방 안 아이들 생성이 inited 를 확인한다)
    // 페이드 재질: 밤 실내등(roomWall) 발광색을 공용 판넬 벽과 맞춘다
    V52CUT.mats.forEach(function(en){
      if (en.followPanel && en.mat && en.mat.emissive && panelMat().emissive){ en.mat.emissive.copy(panelMat().emissive); en.mat.emissiveIntensity = 0; }
      v52ApplyCut(en);
    });
    // 방 안을 지나는 아치 파이프 — 방과 같은 페이드 세트에 묶는다 (꼬물이방·쪼꼬미방은 같은 u 구간이라 공유)
    try {
      var wingG = S.objects.rooms[1];
      V52ARCH.forEach(function(a){
        if (a.parent !== wingG) return;
        if (a.mesh.userData.v52cut) return;
        var owners = [];
        V52.order.forEach(function(id){
          var rm = V52.rooms[id]; if (!rm) return;
          if (a.x > rm.u - rm.w / 2 - 0.35 && a.x < rm.u + rm.w / 2 + 0.35) owners.push(id);
        });
        if (owners.length){ a.mesh.userData.v52cut = 1; v52CutObject(owners, a.mesh); }
      });
    } catch (e1) {}
    try { v52AddDoorPicks(); } catch (e2) {}
    try { v52BuildFurniture(); } catch (e3) {}
    try { if (!V4DOGS.rows) v4DogsCacheLoad(); } catch (e4) {}
    try { v52BuildRoomDogs(); } catch (e5) {}
    try { v4DogsLoad(false); } catch (e6) {}
    var ex = document.getElementById('v52room-exit');
    if (ex && !ex.__v52){ ex.__v52 = true; ex.addEventListener('click', function(ev){ ev.preventDefault(); ev.stopPropagation(); v52Exit(); }); }
    V52.inited = true;
    try { if (window.__world) window.__world.v52 = v52Api(); } catch (e7) {}
    return true;
  }
  function mvFaceTo(x, z){
    if (MOVE_ON && window.Movement){ try { if (Movement.faceTo('human', x, z)) return; } catch (e) {} }
    if (S.human) S.human.root.rotation.y = Math.atan2(x - S.human.root.position.x, z - S.human.root.position.z);
  }
  function mvInit(){
    if (!MOVE_ON || !window.Movement) return false;
    Movement.init({
      collide: function(px, pz, nx, nz, R){ return collideMove(px, pz, nx, nz, R); },
      collR: function(px, pz, R){ return v49CollR(px, pz, R); },
      hasColl: function(){ return !!(COLL && COLL.segs && COLL.segs.length); },
      riverHit: function(x, z){ return v36InRiver(x, z); },
      loopSample: function(s){
        v49LoopPos(s, _mvP1); v49LoopPos(s + 0.06, _mvP2);
        var tx = _mvP2.x - _mvP1.x, tz = _mvP2.z - _mvP1.z, l = Math.hypot(tx, tz) || 1;
        return { x: _mvP1.x, z: _mvP1.z, tx: tx / l, tz: tz / l };
      },
      groundY: function(kind){ return kind === 'human' ? 0.03 : 0; },
      guestAnim: function(g, moving, dt, fast){
        try { if (moving && !fast && v4WrGuest(g, dt)) return; } catch (eWg) {}   // 7차: type별 실측 배속
        try { v35GuestAnim(g, moving, dt, fast); } catch (eG) {}
        try {
          /* 산책·heel 걷기 재생속도를 실제 변위에 맞춘다(발 미끄럼 0) — 기존 updateStroll 규칙과 같은 값 */
          if (g && g.actions && g.actions['Walk'] && g.cur === g.actions['Walk'] && !fast){
            var a = Movement.get('dog');
            var sp = a ? (a.frameSpd || 0) : 0;
            g.actions['Walk'].setEffectiveTimeScale(Math.max(0.75, Math.min(2.4, sp / 0.44)));
          }
        } catch (eTs) {}
      },
      inCorridor: function(x, z){ return v49InCorridor(x, z); },
      corrZ: function(x){ return v49CorrZ(x); },
      dogRoute: function(px, pz, tx, tz){   // 14차 ②: 강아지가 울타리에 막혔을 때 쓸 경유점 — 기존 길찾기(A*) 그대로, 실패하면 정문 가운데
        var r = null; try { r = planRoute(px, pz, tx, tz); } catch (eDr) { r = null; }
        return (r && r.length) ? r.map(function(q){ return { x: q.x, z: q.z }; }) : (GATE_MID ? [{ x: GATE_MID.x, z: GATE_MID.z }, { x: tx, z: tz }] : null);
      }
    });
    if (S.human && S.human.root) Movement.bindHuman(S.human.root);
    return true;
  }
  function animate(){
    if (!S.ready) return;
    if (S.ctxLost){ V36LOOP.running = false; V36LOOP.raf = 0; return; }   // v3.8 (#107): 컨텍스트 복구 대기 — restored 에서 재시작
    if (document.hidden){ V36LOOP.running = false; V36LOOP.raf = 0; return; }   // v3.7 (#46): 비활성 탭에서는 animate 정지 (v4.9: rAF 도 완전히 끊는다)
    V36LOOP.running = true;
    V36LOOP.raf = requestAnimationFrame(animate);
    var _nm = performance.now();
    if (V36LOOP.last && _nm - V36LOOP.last < V36LOOP.ms) return;   // v3.7 (#46): 40fps 프레임 페이싱
    v4QWatch(V36LOOP.last ? _nm - V36LOOP.last : 0);
    V36LOOP.last = _nm;
    var dt = Math.min(S.clock.getDelta(), 0.05);
    var now = _nm;
    if (S.human) S.human.mixer.update(dt);
    if (S.dogs && S.dogs.length){
      for (var di = 0; di < S.dogs.length; di++){
        var dg = S.dogs[di];
        if (dg.trick && now >= dg.trick.until) endDogTrick(dg);
        if (dg.mixer) dg.mixer.update(dt);
      }
    } else if (S.dog) S.dog.mixer.update(dt);
    if (S.strolling) updateStroll(dt);
    updateTapWalk(dt);   // v3.0(item7): 바닥 탭 이동 + 백구 따라오기 (v3.1: 충돌·경유·조깅)
    updateDogs(dt, now);
    updateDoors(dt);   // 2026-12-25: 동숲식 자동문 (문짝 rotation.y 보간)
    updateFx(dt);
    updateSnow(dt);   // v3.4 (#9) 겨울 눈 입자
    updateRain(dt);   // v3.5: 비 입자
    window.V4SEASON.tick(dt, S.controls.target.x, S.controls.target.z);   // 꽃잎·낙엽
    window.V4TODAY.tick(dt);   // 오늘의 볼거리·발견
    window.V4PLOD.tick(dt);   // 작물: 화면 안만 · 멀리는 단순하게
    if (typeof v35Update === 'function') v35Update(dt, now);   // v3.5: 로스터 LOD · 목줄 · 동행 · 자연물 · 이름표 · 새 옷
    if (MOVE_ON){ try { Movement.work.tick(dt); Movement.tick(dt, v4WalkHeld()); } catch (eMvT) {} }   // 1단계 코어: 사람 → 동행견 순서로 이번 프레임 transform 단일 기록
    if (window.V4BOND){ try { V4BOND.tick(dt, now); } catch (eBo) { window.__bondErr = String(eBo && eBo.stack || eBo); } }   // 12-30: 뛰어오는 아이
    try { v4PetTick(dt); } catch (ePt) { V4PET.cur = null; }   // 12-30: 손이 머리에 닿게 (자리가 정해진 뒤)
    updateTimers(now);
    updateCamRubber(dt);   // v3.4 (#10): 좌우 회전 고무줄 복귀
    var tw = S.cameraTween;
    if (tw) {
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      var e = 1 - Math.pow(1 - tw.t, 3);
      S.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
      S.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
      if (tw.t >= 1) S.cameraTween = null;
    } else if (S.followOn !== false) {
      updateCamFollow(dt);   // v3.1: 캐릭터 이동 추적 (target + 카메라 같은 델타 lerp — 각도·거리 유지)
    }
    S.controls.update();
    updateBubbles(now);
    if (typeof updateNet === 'function') updateNet(dt);   // v3.3: 다른 접속자 아바타·펫·이름표
    V36LOOP.frame++;
    if (V4Q.shadowEvery > 0 && (V36LOOP.frame % V4Q.shadowEvery) === 0){ S.renderer.shadowMap.needsUpdate = true; V4Q.shadowUpdates++; }   // 8차: 기기 등급별 그림자 갱신 주기
    S.renderer.render(S.scene, S.camera);
  }
  function boot(){
    var loadingEl = document.getElementById('loading');
    var setStep = function(msg){ var dt = document.getElementById('loading-detail'); if (dt) dt.textContent = msg; };
    try {
      if (!window.THREE) throw new Error('THREE 로드 실패');
      if (!THREE.GLTFLoader) throw new Error('GLTFLoader 로드 실패');
      if (!THREE.OrbitControls) throw new Error('OrbitControls 로드 실패');
      setStep('실측 도면 준비 중...');
      if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
      initRenderer();
      S.tex.pool = makePoolTexture();
    } catch (e) {
      window.__worldShowErr(String(e && e.message || e));
      return;
    }

    v49Retry(function(){
      return fetch('layout.json?v=' + ASSET_V, { cache: 'no-store' }).then(function(r){
        if (!r.ok) throw new Error('layout.json ' + r.status);
        return r.json();
      });
    }, 2).then(function(layout){
      L = layout;
      initCoord(layout);
      if (Q.get('ui') === '0') document.body.classList.add('no-ui');
      S.tex.skyDay = makeSkyTexture('day');
      S.tex.skyNight = makeSkyTexture('night');
      S.scene.background = S.tex.skyDay;

      setStep('실측 1:1 지형 그리는 중...');
      buildBase(layout);
      buildRiver(layout);
      buildHorizon();   // 바깥 들판 · 먼 산 (js/land.js)
      var still0 = S.scene.children.length;
      buildFence(layout);
      buildKennels(layout);
      buildGreenhouseWing(layout);
      buildSmallStructures(layout);
      buildPlanters(layout);
      S.stillRoots = S.scene.children.slice(still0);   // 움직이지 않는 건물들 → v4BatchStill 이 묶는다
      buildGreens(layout);
      buildWinterSnow(layout);   // v3.4 (#9) 겨울 눈 — 나무·울타리·지붕 눈 + 눈 패치 + 눈 입자
      buildLights(layout);

      initControls();
      buildColliders();    // v3.1: layout.json 실측 충돌 경계 (펜스·건물 벽·창고·화단 / 문·통로는 통과)
      initFenceRoute();
      navBuild();          // v3.2: 경량 A* 그리드(0.12 wu 셀) + 도달 가능 영역 flood
      initTapWalk();   // v3.0(item7) → v3.1: 탭 레이캐스팅 (밭·똥·강아지 상호작용 / 바닥 이동)
      initStrollPath();
      initBubbles();
      initBgm();
      // v3.4 (06:21): 백그라운드 BGM 정지는 로그인 여부와 무관하게 항상 등록 (startRealtime 은 로그인 시에만 불려서 게스트는 꺼지지 않았음)
      try {
        document.addEventListener('visibilitychange', bgmVisibilitySync);
        window.addEventListener('pagehide', bgmPauseForBg);
        window.addEventListener('pageshow', bgmVisibilitySync);
      } catch (eB) {}
      initWardrobe();
      loadGame();
      if (typeof initNetUI === 'function') initNetUI();   // v3.3: 온라인 UI · 로그인 시트 · 상점 · 채팅
      if (typeof netInit === 'function') netInit();       // v3.3: 세션 복원 · 프로필 · 출석 (비동기 — 로딩 막지 않음)
      setStep('친구들을 불러오는 중...');

      return Promise.all([
        v37LoadHero(V37.gender, V37.outfit),
        loadGLB('assets/pets_fix/baekgu_rigged_v5_seamfix.glb')
      ]).then(function(res){
        // v3.5: 테스트용 야외 고정 백구·황구·흑구 제거 — 사람 + 동행 백구 1마리만 로드, 나머지 실제 보호소 아이들은 로스터(v35SetupRoster)
        var hc = { x: wx(350), z: wz(262), rotY: deg(22), brighten: true };
        S.human = setupChar(res[0], hc, HUMAN_H, false);   // v3.8 (#89/#102): 확정 히어로 2.70등신(1.80 → HUMAN_H 0.80 wu · posed 실측 정규화)
        try { mvInit(); } catch (eMvI) {}   // 1단계 코어: movement.js 훅 연결 + 사람 액터 바인딩 (?move=0 이면 미사용)
        try { v4AnimOnHuman(S.human, res[0]); } catch (eAn1) {}   /* 최종: anim_pack 준비되면 재리타겟 */
        if (typeof V35_BAEKGU !== 'undefined') V35_BAEKGU = res[1];   // 백구 GLB 는 야외 NPC 럭키 모델로만 사용 (v4.11)
        /* v4.11: 내 아바타를 따라다니는 고정 백구(펫 기능) 인게임 완전 삭제 */
        S.dog = null; S.dogs = [];
        setStep('소품·옷장 불러오는 중...');
        return loadPhase2Assets();
      }).then(function(){
        setupPhase2();
        if (typeof v35AfterSetup === 'function') v35AfterSetup();   // v3.5: 로스터·목줄·자연물·옷·실시간 날씨
        if (typeof netAfterSetup === 'function') netAfterSetup();   // v3.3: 저장 상태(밭·똥·옷장) 반영
        S.mode = 'Idle';
        applyMode(); updateUI();

        var startMode = (Q.get('mode') === 'night') ? 'night' : (Q.get('mode') === 'dusk' ? 'dusk' : 'day');
        if (Q.get('mode')){ WX.realtime = false; WX.override = startMode; }
        applyTime(startMode);
        syncTimeBtn();
        var startView = CAMS[Q.get('cam')] ? Q.get('cam') : 'home';
        setCamera(startView, true);
        updateCameraLimits(S.fitRef);
        S.camerasReady = true;
        try { applyFreeCam(false, true); } catch (eFree) {}   // v4.11: 자유 카메라 OFF · v3.4 마그네틱(고무줄) 회전 관성 기본 ON
        if (Q.get('stroll') === '1') startStroll();

        S.ready = true;
        setTimeout(function(){ try { v4AnimPackKick(); } catch (eAp0) {} }, 1400);   /* 최종: anim_pack.glb lazy load 1회 — 초기 로딩 차단 0 */
        setTimeout(function(){ try { v4WrKick(); } catch (eWk) {} }, 1800);   /* 7차: walkrun_pack.glb */
        S.clock.start();
        requestAnimationFrame(animate);
        S.renderer.render(S.scene, S.camera);
        loadingEl.classList.add('done');

        window.__world = {
          ready: true,
          layout: L,
          state: S,
          /* 2026-12-28 최종 합류 검수 API — anim_pack · 자동 품질 · ?open · stPull 성별 보호 */
          v4anim: function(){ return { state: V4ANIM.state, loadedAt: V4ANIM.loadedAt, errors: V4ANIM.errors.slice(), active: V4ANIM.oneshot ? V4ANIM.oneshot.name : null, runOn: !!V4ANIM.runOn, outfit: v4AnimOutfitInfo(), current: (S.human && S.human.current && S.human.current._clip) ? S.human.current._clip.name : null, actions: Object.keys((S.human && S.human.actions) || {}), pack: (S.human && S.human.__animPack) || null, meta: Object.keys(V4ANIM_CLIPS) }; },
          v4animPool: function(){ return { pool: [], excluded: Object.keys(V4ANIM_CLIPS), autoOff: true }; },   // 10차 ①
          v4taprun: function(){ return (S.tapActive && S.tapRun) || { remain: 0, want: 0, canRun: v4AnimCheck('Run').ok, phase: null }; },   // 10차 ③ (이동 중이 아니면 phase null)
          v4animCheck: function(name){ return v4AnimCheck(name); },
          v4animPlay: function(name, ms, opts){ return v4AnimPlayOnce(name, ms, opts); },
          v4animEnd: function(){ v4AnimEndOneShot(true); return !V4ANIM.oneshot; },
          v4animLoad: function(){ return v4AnimPackKick(); },
          v4wr: v4WrInfo,
          v4quality: function(){ return { tier: V4Q.tier, manual: V4Q.manual, src: V4Q.src, mem: V4Q.mem, cores: V4Q.cores, rawDpr: V4Q.rawDpr, dpr: V4Q.dpr, applied: V4Q.applied, shadow: V4Q.shadow, shadowEvery: V4Q.shadowEvery, shadowUpdates: V4Q.shadowUpdates, particle: V4Q.particle, rendererPR: S.renderer ? S.renderer.getPixelRatio() : null, shadowEnabled: S.renderer ? !!S.renderer.shadowMap.enabled : null, key: V4Q_KEY }; },
          v4qualitySet: function(tier){ return v4QualityApply(tier); },
          v4open: function(){ return { last: V4Q_OPEN.last, at: V4Q_OPEN.at, search: location.search, href: location.href, sheetOpen: !!V4.sheetOpen, sheetKind: V4.sheetKind, shop: !!(v4Dom('shop') && v4Dom('shop').classList.contains('open')), wardrobe: !!(v4Dom('wardrobe') && v4Dom('wardrobe').classList.contains('open')), codex: !!(v4Dom('codex') && v4Dom('codex').classList.contains('open')) }; },
          v4state: function(){ return { avatar: (ST.data && ST.data.avatar) || null, gender: V37.gender, outfit: V37.outfit, v: ST.data ? ST.data.v : null }; },
          /* 1단계 모듈 분리(2026-12-28) 검수용 — 새 엔진(store/care) 위임 여부와 legacy 폴백 상태 */
          v4engine: function(){ return { mode: w3dCareEngineLegacy() ? 'legacy' : 'new', store: !!w3dStoreExt(), care: !!w3dCareExt(), careReady: (typeof W3DCareAdapter !== 'undefined' && W3DCareAdapter && typeof W3DCareAdapter.ready === 'function') ? W3DCareAdapter.ready() : false, scripts: { store: !!(typeof W3DStore !== 'undefined' && W3DStore), machine: !!(typeof W3DCareMachine !== 'undefined' && W3DCareMachine), adapter: !!(typeof W3DCareAdapter !== 'undefined' && W3DCareAdapter) }, careKeys: Object.keys(ST.data && ST.data.care || {}) }; },
          v4statePatch: function(p){ try { if (ST.data && p) Object.assign(ST.data, p); return { avatar: (ST.data && ST.data.avatar) || null }; } catch (eSP) { return null; } },
          v4stPull: function(){ return stPull().then(function(){ return { avatar: (ST.data && ST.data.avatar) || null, gender: V37.gender, outfit: V37.outfit, hasSex: !!(ST.data && (ST.data.sex || ST.data.gender)) }; }); },
          ctxState: function(){ return { ctxLost: !!S.ctxLost, loopRunning: !!V36LOOP.running, frame: V36LOOP.frame }; },   // v3.8 (#107): 컨텍스트 상실·복구 검수용
          setTimeOfDay: applyTime,
          toggleTime: function(){ applyTime(S.time === 'day' ? 'night' : 'day'); },
          setMode: setMode,
          toggleStroll: toggleStroll,
          startStroll: startStroll,
          stopStroll: stopStroll,
          walkTo: function(x, z){ return startTapWalk(x, z); },   // v3.0(item7): 월드 좌표로 탭 이동(테스트·검수용)
          resetView: function(){ setCamera('home', false); },
          setCamera: function(key, instant){ setCamera(key, instant !== false); S.fitRef = fitDist(key); updateCameraLimits(S.fitRef); },
          placeCamera: function(thetaDeg, phiDeg, target, pad, instant){
            S.followActive = false; S.followOn = false;
            var t = new THREE.Vector3((target && target[0]) || 0, (target && target[1]) || 0.3, (target && target[2]) || 0.3);
            var th = THREE.MathUtils.degToRad(thetaDeg), ph = THREE.MathUtils.degToRad(phiDeg);
            var d = fitDistRaw(t, th, ph, pad || 1.012);
            S.fitRef = d; updateCameraLimits(d);
            setCameraRaw(t, th, ph, d, instant !== false);
            if (S.controls) { S.controls.target.copy(t); S.controls.update(); }
            S.renderer.render(S.scene, S.camera);
            return d;
          },
          fitDist: fitDist,
          toggleFreeCam: toggleFreeCam,
          freeCam: function(on){ return applyFreeCam(on !== false, true); },
          camTick: function(dt){ updateCamRubber(dt || 0.05); return { delta: CAMROT.delta, dphi: CAMROT.dphi, vel: CAMROT.vel || 0, tSince: CAMROT.tSince || 0 }; },
          camRot: function(){ return { delta: CAMROT.delta, dphi: CAMROT.dphi, vel: CAMROT.vel || 0, tSince: CAMROT.tSince || 0, dragging: CAMROT.dragging, pid: CAMROT.pid, pts: CAMROT.pts, axis: CAMROT.axis, baseDelta: CAMROT.baseDelta }; },
          camDragTest: function(delta, vel){ CAMROT.delta = delta; CAMROT.vel = vel || 0; CAMROT.tSince = 0; applyCamRot(CAMROT.delta, CAMROT.dphi); return { delta: CAMROT.delta, vel: CAMROT.vel || 0, tSince: CAMROT.tSince || 0 }; },
          freeCamState: function(){ return { free: FREE.on, delta: CAMROT.delta, dphi: CAMROT.dphi, vel: CAMROT.vel || 0, tSince: CAMROT.tSince || 0, rotLock: ROTLOCK.on, limit: CAM_ROT_LIM, dragging: CAMROT.dragging, autoRet: V37_AUTORET.on, min: S.controls ? S.controls.minDistance : null, max: S.controls ? S.controls.maxDistance : null, pos: S.camera ? [S.camera.position.x, S.camera.position.y, S.camera.position.z] : null, target: S.controls ? [S.controls.target.x, S.controls.target.y, S.controls.target.z] : null }; },
          renderNow: function(){ S.controls.update(); S.renderer.render(S.scene, S.camera); },
          // ---- v3.1 (2단계) 체험판 API (검수·테스트용) ----
          followOn: function(on){ S.followOn = on !== false; S.followActive = on !== false; },
          tapSlotById: function(id){ for (var i = 0; i < P2.slots.length; i++) if (P2.slots[i].id === id){ tapSlot(P2.slots[i]); return true; } return false; },
          slotStates: function(){ return P2.slots.map(function(s){ return { id: s.id, stage: s.stage, day: s.day || 0, species: s.species || null, watered: !!(s.rec && s.rec.w && s.rec.w.indexOf(dayKey()) >= 0) }; }); },
          plantTick: function(){ v36PlantTick(); return P2.slots.filter(function(s){ return s.rec; }).length; },
          slotDebug: function(id){ for (var i = 0; i < P2.slots.length; i++) if (P2.slots[i].id === id){ var s = P2.slots[i]; return { id: s.id, bed: s.bed.id, kind: s.bed.kind, stage: s.stage, day: s.day, species: s.species, rec: s.rec ? JSON.parse(JSON.stringify(s.rec)) : null, hasMesh: !!s.mesh, inst: (s.mesh && s.mesh.children[0] && s.mesh.children[0].isInstancedMesh) ? s.mesh.children[0].count : 0 }; } return null; },
          alivePoops: function(){ return P2.poops.filter(function(p){ return p.alive; }).map(function(p){ return { x: p.x, z: p.z, id: p.id, owner: p.owner }; }); },
          poopState: function(){ var st = poopState(); return { live: st.live.map(function(r){ return { id: r.id, owner: r.owner, mx: r.mx, my: r.my }; }), cleanedCount: Object.keys(st.cleaned).length, nextInMs: Math.max(0, st.nextAt - Date.now()), max: POOP3.MAX, inited: !!st.inited }; },
          poopForceNext: function(ms){ var st = poopState(); st.nextAt = Date.now() + (ms == null ? 0 : ms); poopSave(); return st.nextAt; },
          poopTick: function(){ poopTick(Date.now()); return P2.poops.filter(function(p){ return p.alive; }).length; },
          cleanPoopAt: function(i){ var ps = P2.poops.filter(function(p){ return p.alive; }); if (ps[i]) cleanPoop(ps[i]); return ps.length - 1; },
          petDog: function(i){ if (S.dogs && S.dogs[i]) petDog(S.dogs[i]); },
          forceDogTrick: function(i, name){ if (S.dogs && S.dogs[i]) return playDogTrick(S.dogs[i], name || DOG_TRICKS[0]); },
          dogStates: function(){ return (S.dogs || []).map(function(d){ return { key: d.key, trick: d.trick ? d.trick.name : null, pos: [d.root.position.x, d.root.position.z], anims: Object.keys(d.actions) }; }); },
          toggleWardrobe: toggleWardrobe,
          equipHuman: function(id){ var hp = null; HUMAN_PARTS.forEach(function(h){ if (h.id === id) hp = h; }); if (hp) toggleHumanPart(hp); return !!hp; },
          equipPet: function(id){ var it = null; PET_ITEMS.forEach(function(h){ if (h.id === id) it = h; }); if (it) togglePetItem(it); return !!it; },
          worn: function(){ return { human: Object.keys(WARD.wornH), pet: Object.keys(WARD.wornP), state: { human: WARD.human, pet: WARD.pet } }; },
          setBgm: setBgm, setBgmVol: setBgmVol, gotoDog: gotoKennelDog,
          applyWard: w3dApplyWard, reloadProfile: w3dReloadProfile, reauth: w3dAuthChanged, chatSendText: w3dChatSend, embed: EMBED,
          bgmState: function(){ var a = P2.bgm.audio; return a ? { on: P2.bgm.on, paused: a.paused, currentTime: a.currentTime, duration: a.duration, volume: a.volume, muted: a.muted, src: a.src, readyState: a.readyState, error: a.error ? a.error.code : null } : null; },
          /* v4 수정(2026-12-27) 검수용 — BGM 알약 · 토스트 가로 숨김 · 회전 상태 */
          v4BgmPill: function(){ var w = document.getElementById('v4-bgm-pill'), r = document.getElementById('v4-bgm-range'); return w ? { off: w.classList.contains('is-off'), value: r ? r.value : null, on: !!(P2 && P2.bgm && P2.bgm.on), vol: P2 && P2.bgm ? P2.bgm.vol : null } : null; },
          v4BgmUi: function(){ var p = v4Dom('v4-bgm-pop'), t = v4Dom('v4-bgm-toggle'); var pr = p ? p.getBoundingClientRect() : null; var tr = t ? t.getBoundingClientRect() : null;
            return { on: !!(P2 && P2.bgm && P2.bgm.on), vol: P2 && P2.bgm ? P2.bgm.vol : null, pct: v4BgmPct(), open: !!V4.bgmOpen, popHidden: p ? !!p.hidden : null, popOn: p ? p.classList.contains('on') : null,
              popRect: pr ? { x: Math.round(pr.left), y: Math.round(pr.top), w: Math.round(pr.width), h: Math.round(pr.height), b: Math.round(pr.bottom) } : null,
              icoRect: tr ? { x: Math.round(tr.left), y: Math.round(tr.top), w: Math.round(tr.width), h: Math.round(tr.height), b: Math.round(tr.bottom) } : null,
              pctText: (v4Dom('v4-bgm-pct') || {}).textContent || '', dragging: !!V4BGM.id, moved: !!V4BGM.moved, hasRange: !!v4Dom('v4-bgm-range'), hasMute: !!v4Dom('v4-bgm-mute'),
              offCls: !!(v4Dom('v4-bgm-pill') && v4Dom('v4-bgm-pill').classList.contains('is-off')),
              offSvgShown: (function(){ var o = document.querySelector('#v4-bgm-toggle .v4-bgm-off'); return o ? getComputedStyle(o).display !== 'none' : null; })(),
              onSvgShown: (function(){ var o = document.querySelector('#v4-bgm-toggle .v4-bgm-on'); return o ? getComputedStyle(o).display !== 'none' : null; })() }; },
          v4ToastState: function(){ var t = document.getElementById('v4toast'); if (!t) return null; var cs = window.getComputedStyle ? getComputedStyle(t) : null; return { cls: t.className, text: t.textContent, display: cs ? cs.display : null, visibility: cs ? cs.visibility : null, t0: t.__t0 || 0, ng: !!t.__ng, ms: V4TQ.ms, shownAt: V4TQ.shownAt, queue: V4TQ.list.map(function(q){ return { text: q.text, key: q.key, ms: q.ms }; }), guardMs: V4TOAST_GUARD_MS }; },
          ao: v4AOInfo,   // 9차 ⑦
          v4natBelt: function(){ var n = 0, sh = false; var ks = V4NATB.map(function(b){ n += b.mesh.count; if (b.mesh.castShadow || b.mesh.receiveShadow) sh = true; return { key: b.key, count: b.mesh.count, instanced: b.mesh.isInstancedMesh === true, wind: !!b.mesh.userData.__windDone }; }); return { kinds: ks, total: n, shadow: sh, listed: V4NATBELT.length }; },   // 9차 ⑥
          v4SitState: function(){ return { active: V4_SIT.active, humanY: S.human ? S.human.root.position.y : null, seatTopY: V4_SIT.seatTopY, rotY: S.human ? S.human.root.rotation.y : null, y0: V4_SIT.y0 }; },   // 9차 ⑨
          get v4TapFx(){ return { count: V4TFX.count, active: V4TFX.active, x: V4TFX.x, z: V4TFX.z, t: V4TFX.t, ring: !!V4TFX.ring, puffs: V4TFX.puffs ? V4TFX.N : 0 }; },
          v4ToastInvoke: function(txt){ v4Toast(txt || '테스트', null, 4000, 'qa'); return true; },
          v4ToastDo: function(txt, fn, ms, key, noGuard){ v4Toast(txt || '테스트', fn || null, ms || 4000, key || 'qa', !!noGuard); return window.__world.v4ToastState(); },
          npcOutfits: function(){ return (ROSTER.npcs || []).map(function(n){ var o = n.npcOutfits || {}; return { key: n.key, name: n.name, outfits: Object.keys(o), items: Object.keys(o).map(function(k){ var m = o[k]; return { id: k, vis: !!(m && m.visible), parent: !!(m && m.parent), verts: m && m.geometry && m.geometry.attributes && m.geometry.attributes.position ? m.geometry.attributes.position.count : 0 }; }) }; }); },
          npcPosOf: function(key){ for (var i = 0; i < (ROSTER.npcs || []).length; i++){ var n = ROSTER.npcs[i]; if (n.key === key) return { x: +n.root.position.x.toFixed(2), z: +n.root.position.z.toFixed(2), h: +n.height.toFixed(2) }; } return null; },
          dogExists: function(){ return { hasDog: !!S.dog, dogs: (S.dogs || []).length, dogKey: S.dog ? S.dog.key : null }; },
          v4RotateState: function(){ return { busy: !!V4.rot.busy, land: document.body.classList.contains('v4-land'), port: document.body.classList.contains('v4-port'), full: !!document.fullscreenElement, w: window.innerWidth, h: window.innerHeight, fsCalls: V4.fsCalls }; },
          v4Rotate: v4Rotate,
          v420: {
            itemHidden: v4ItemHidden,
            care: function(){ return { queue: v4CareQueue().map(function(e){ return { id: e.id, kind: e.kind, name: e.name, dogId: e.dogId, room: e.room, start_at: e.start_at, ready_at: e.ready_at, rem: Math.max(0, e.ready_at - Date.now()) }; }), walkActive: v4WalkActive(), walking: v4CareWalkingName(), sheetKind: V4.sheetKind, sheetOpen: !!V4.sheetOpen }; },
            add: function(kind, name, dogId, room){ var e = v4CareAdd(kind, { name: name, dogId: dogId || name, room: room || '' }); var b = v4Dom('v4s-body'); if (V4.sheetOpen && V4.sheetKind === 'walkcare' && b) b.innerHTML = v4CareSheetHtml(); return e; },
            harvest: function(id){ return v4CareHarvest(id); },
            eval: function(t){ return v4CareEval(!!t); },
            openSheet: v4OpenWalkSheet,
            fastForward: function(id, ms){ var e = v4CareById(id); if (!e) return null; e.ready_at = Date.now() - (ms || 0) - 10; e.start_at = e.ready_at - (e.kind === 'nap' ? V4_CARE_NAP_MS : V4_CARE_WALK_MS); e.notified = false; try { if (ST.data) stSave(); } catch (e0) {} var b = v4Dom('v4s-body'); if (V4.sheetOpen && V4.sheetKind === 'walkcare' && b) b.innerHTML = v4CareSheetHtml(); return e; },
            remove: function(id){ var e = v4CareById(id); if (!e) return false; var q = v4CareQueue(); q.splice(q.indexOf(e), 1); try { if (ST.data) stSave(); } catch (e0) {} return true; },
            sheetHtml: v4CareSheetHtml,
            napPool: v4NapDropPool,
            catalog: function(){ return (NET.catalog || []).map(function(it){ return { id: it.id, kind: it.kind, name: it.name, price: it.price }; }); },
            walkPoopSpawn: function(x, z, name){ return v4SpawnPoopAt(x, z, { key: 'guest', name: name || '아이' }); },
            walkPoopState: function(){ return { next: V4_WALKPOOP.next, pending: !!V4_WALKPOOP.pending, pendingT: V4_WALKPOOP.pending ? V4_WALKPOOP.pending.t : 0, due: V4_WALKPOOP.due ? V4_WALKPOOP.due.slice() : null }; },
            poopGo: function(){ return v4PoopGo(); },
            walkPoopSetNext: function(ms){ V4_WALKPOOP.due = [V4WALKT.ms + (ms || 0)]; return V4_WALKPOOP.due[0]; },
            sitState: function(){ return { active: V4_SIT.active, y: S.human ? S.human.root.position.y : null }; },
            tickCore: function(dt, now){ try { v4ReactTick(dt || 0.05, now || performance.now()); } catch (e1) {} try { v4SitTick(); } catch (e2) {} try { v4WalkPoopTick(dt || 0.05, now || performance.now()); } catch (e3) {} },
            detourGo: function(kind, data, tx, tz){ return v4StrollDetourGo(kind, data, tx, tz); },
            detourState: function(){ return { active: V4DETOUR.active, kind: V4DETOUR.kind, phase: V4DETOUR.phase, paused: !!S.strollPaused, workUntil: V4DETOUR.workUntil, now: performance.now() }; },
            forceDetourTick: function(now){ try { v4DetourTick(0.05, now || performance.now()); } catch (e) {} return { active: V4DETOUR.active, phase: V4DETOUR.phase }; },
            toolState: function(){ return { anim: (typeof V36_TOOL !== 'undefined' && V36_TOOL.anim) ? V36_TOOL.anim.kind : null }; },
            humanY: function(){ return S.human ? +S.human.root.position.y.toFixed(3) : null; }
          },
          v4react: { play: function(key, name, dur){ var d = (typeof key === 'object') ? key : v4FindAnimal(key) || (ROSTER.npcs || [])[0]; var k = v4ReactPlay(d, name || 'wag', dur || 1.5); return { play: !!k, name: d && d.name, bones: k ? k.bones.length : 0 }; }, active: function(){ return V4_REACT.act.map(function(k){ return { name: k.name, dog: k.d && k.d.name }; }); }, list: function(){ return Object.keys(V4REACTS); } },
          v4propact: { keys: Object.keys(V4_PROP_ACT), interact: function(k){ return v4PropInteract(k); }, tapTest: function(k){ return v4PropTap(k); }, sitting: function(){ return V4_SIT.active; }, nearest: function(x, z){ var d = v4NearestAnimal(x, z, false, 3.4); return d ? d.name : null; } },
          /* 13차 ⑧: v4gift() = 복귀 선물상자 상태 · 기존 v4gift.list/give/of/active3d 도 그대로 */
          v4gift: Object.assign(function(){ var gd = v4GiftDist(); return { shown: !!V4GIFT.shown, pending: !!v4GiftPending(), walking: !!S.pendingGift, dist: (gd === null ? null : +gd.toFixed(2)), anim: !!V4GIFT.anim }; }, { list: function(){ return v4GiftList().map(function(g){ return { id: g.id, name: g.name }; }); }, give: v4GiftAssign, of: v4GiftOf, active3d: function(){ return Object.keys(V4GIFT3D); } }),
          v4sound: { master: v4Master, rain: function(){ try { return WX && WX.rainGain ? WX.rainGain.gain.value : null; } catch (e) { return null; } }, duck: function(){ return V4SOUND.duck; }, sfx: v4Sfx, rainState: function(){ try { return WX && WX.audio ? WX.audio.state : null; } catch (e) { return null; } }, bgmVol: function(){ try { return P2.bgm.audio ? P2.bgm.audio.volume : null; } catch (e) { return null; } }, applyMaster: v4ApplyMaster },
          v4doorfilter: { doors: function(){ return DOORS.map(function(d){ return { tag: d.tag || '', x: +(d.hx || 0).toFixed(2), z: +(d.hz || 0).toFixed(2), target: d.target, cur: +(d.cur || 0).toFixed(2), gate: !!d.gate }; }); }, allowed: function(i){ return v4DoorAllowed(DOORS[i]); } },
          v4soft: { list: function(){ return v4SoftEnsure().map(function(s){ return { key: s.key, x: +s.x.toFixed(2), z: +s.z.toFixed(2), r: s.r }; }); }, route: function(fx, fz, tx, tz){ return planRoute(fx, fz, tx, tz); }, navLine: function(ax, az, bx, bz){ return navLine({ x: ax, z: az }, { x: bx, z: bz }); } },
          v4localpt: v4LocalPt,
          v4detour: { state: function(){ return { active: V4DETOUR.active, kind: V4DETOUR.kind, phase: V4DETOUR.phase, paused: !!S.strollPaused }; } },
          v4legendSeed: { give: v4GiveLegendSeed, count: function(){ return (ST.data && ST.data.legendSeeds) || 0; } },
          /* v4.9 검수용 — 상단 1줄 HUD · ♪ 세로 슬라이더 · v3 화면 연결 · 통로 코스 · 산책 보상 · 백그라운드 복귀 */
          v4Hud: function(){
            var mid = ['v4-2d-btn', 'v4-rot', 'v4-bgm-toggle', 'v4-menu-btn'];   // 11차 ①: 같은 크기 4개
            var top = ['v4-who', 'v4-coin-btn'].concat(mid, ['v4-exit']);
            var bot = ['v4-chat-input', 'v4-garden-btn', 'v4-walk-btn', 'v4-mic-btn'];   // 11차 ②: 바 하나 안
            var ids = top.concat(bot);
            var r = {};
            ids.forEach(function(id){ var el = document.getElementById(id); if (!el) return; var b = el.getBoundingClientRect(); r[id] = { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), r: Math.round(b.right), b: Math.round(b.bottom) }; });
            function ov(a, b){ if (!r[a] || !r[b]) return false; return !(r[a].r <= r[b].x || r[b].r <= r[a].x || r[a].b <= r[b].y || r[b].b <= r[a].y); }
            var over = [];
            top.forEach(function(a, i){ top.forEach(function(c, j){ if (j > i && ov(a, c)) over.push(a + 'x' + c); }); });
            bot.forEach(function(a, i){ bot.forEach(function(c, j){ if (j > i && ov(a, c)) over.push(a + 'x' + c); }); });
            var rot = document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port');
            var tops = top.map(function(id){ return r[id] ? (rot ? Math.round(r[id].x + r[id].w / 2) : Math.round(r[id].y + r[id].h / 2)) : 0; });
            var oneRow = (Math.max.apply(null, tops) - Math.min.apply(null, tops)) <= 2;
            var bots = bot.map(function(id){ return r[id] ? r[id].b : 0; });
            var botMid = bot.map(function(id){ return r[id] ? Math.round(rot ? r[id].x + r[id].w / 2 : r[id].y + r[id].h / 2) : 0; });
            var botBottomAligned = (Math.max.apply(null, botMid) - Math.min.apply(null, botMid)) <= 2;
            var tw = window.innerWidth, th = window.innerHeight;
            var bb = document.getElementById('v4botbar');
            var bcs = bb ? getComputedStyle(bb) : null;
            var pop = document.getElementById('v4-bgm-pop');
            var pr = (pop && !pop.hidden) ? pop.getBoundingClientRect() : null;
            var rg = document.getElementById('v4-bgm-range');
            var rr = rg ? rg.getBoundingClientRect() : null;
            var toast = document.getElementById('v4toast');
            var tr = toast ? toast.getBoundingClientRect() : null;
            var sameSize = mid.every(function(id){ return r[id] && Math.abs(r[id].w - r[mid[0]].w) <= 1 && Math.abs(r[id].h - r[mid[0]].h) <= 1; });
            var midGaps = mid.slice(1).map(function(id, i){ var p = r[mid[i]], q = r[id]; return p && q ? (rot ? Math.abs(q.y - p.b) : q.x - p.r) : null; });
            return { rects: r, overlaps: over, oneRow: oneRow, sameSize: sameSize, midGaps: midGaps, botBottomAligned: botBottomAligned, botRow: bots,
              botbarVisible: bcs ? (bcs.visibility !== 'hidden' && bcs.display !== 'none' && +bcs.opacity > 0.05) : null,
              walkRightEnd: r['v4-walk-btn'] ? (r['v4-walk-btn'].r >= (tw - 30)) : null,
              walkBottom: r['v4-walk-btn'] ? (th - r['v4-walk-btn'].b) : null,
              toastBottomGap: (tr && r['v4-walk-btn']) ? Math.round(r['v4-walk-btn'].y - tr.b) : null,
              bgmOpen: !!V4.bgmOpen,
              bgmPop: pr ? { x: Math.round(pr.left), y: Math.round(pr.top), w: Math.round(pr.width), h: Math.round(pr.height), r: Math.round(pr.right), b: Math.round(pr.bottom) } : null,
              bgmRange: rr ? { x: Math.round(rr.left), y: Math.round(rr.top), w: Math.round(rr.width), h: Math.round(rr.height) } : null,
              bgmIco: r['v4-bgm-toggle'] || null };
          },
          /* 11차 ②③ 검수용 — 하단 통합 바 상태·자리 */
          v4bar: function(){
            var f = v4Dom('v4bar'), i = v4Dom('v4-chat-input');
            function rc(id){ var el = v4Dom(id); if (!el) return null; var b = el.getBoundingClientRect(); return (b.width > 0 && b.height > 0) ? { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) } : null; }
            return { mode: V4BAR.mode, placeholder: i ? i.placeholder : '', value: i ? i.value : '', draft: V4BAR.draft, kb: V4BAR.kb,
              hint: { text: V4HINT.text, visible: !!(v4Dom('v4hint') && !v4Dom('v4hint').hidden && v4Dom('v4hint').classList.contains('on')), rect: rc('v4hint') }, hintLog: V4HINT.log.slice(), micFallback: v4MicFallback(), supported: v4MicEnv().supported,
              rects: { bar: rc('v4bar'), close: rc('v4-bar-close'), send: rc('v4-bar-send'), mic: rc('v4-mic-btn'), sprout: rc('v4-garden-btn'), paw: rc('v4-walk-btn'), stop: rc('v4-bar-stop'), input: rc('v4-chat-input') } };
          },
          v4voice: {   // 11차 ④ 검수용 — 파서 · 실행 · 듣기 화면 시뮬레이션
            parse: function(t){ var r = v4VoiceParse(t); return { ok: r.ok, kind: r.kind, dogId: r.dogId, name: r.name, sim: r.sim, via: r.via || '', place: r.place || '', heard: r.heard || '' }; }, run: v4VoiceRun,
            simulateListening: function(t){ v4MicDrop(true); v4MicOpen(); V4MIC.sim = true; V4MIC.interim = String(t || ''); v4MicLive(); return window.__world.v4voice.state(); },
            simulateInterim: function(t){ V4MIC.interim = String(t || ''); v4MicLive(); return window.__world.v4voice.state(); },
            simulateFinal: function(t){ v4MicFinal(t); return window.__world.v4voice.state(); },
            stopSim: function(){ v4BarClose(false); return window.__world.v4voice.state(); },
            state: function(){ return { listening: V4BAR.mode === 'listening', mode: V4BAR.mode, interim: V4MIC.interim, final: V4MIC.final, supported: v4MicEnv().supported, fallback: v4MicFallback(), denied: V4MIC.denied, sim: V4MIC.sim }; }
          },
          v4roomEscort: function(){ return v52EscInfo(); },   // 12차 ① 검수용 — 실내 방 아이 산책
          v4PetItemImg: function(id){   // 12차 ⑦ 검수용 — 화면의 그림을 먼저 · 없으면 한 번 불러 둔다(다 받은 뒤 다시 부르면 크기가 나온다)
            var src = v4PetItemSrc(String(id)); if (!src) return null;
            var im = Array.prototype.filter.call(document.images, function(x){ return x.getAttribute('src') === src && x.naturalWidth; })[0], c = V4PETITEM2D.probe || (V4PETITEM2D.probe = {});
            if (!im){ im = c[id]; if (!im){ im = c[id] = new Image(); im.src = src; } }
            return { src: src, naturalWidth: im.naturalWidth, naturalHeight: im.naturalHeight };
          },
          v4gardenNearest: function(act){   // 12차 ⑥ 검수용
            var sl = v4GardenNearest(act || 'plant'), H = S.human && S.human.root.position; if (!sl || !H) return null;
            return { id: sl.id, bed: sl.bed ? sl.bed.id : '', garden: sl.bed ? sl.bed.garden : '', x: +sl.x.toFixed(3), z: +sl.z.toFixed(3), d: +Math.hypot(sl.x - H.x, sl.z - H.z).toFixed(3) };
          },
          v4cam: function(){   // 12차 ④ 검수용 — phiDeg·thetaDeg 는 실제 카메라 위치·타깃에서 잰 값
            var o = S.camera.position.clone().sub(S.controls.target), r = o.length() || 1, tw = V52.camT || S.cameraTween;
            return { phiDeg: +(Math.acos(o.y / r) * 180 / Math.PI).toFixed(2), thetaDeg: +(Math.atan2(o.x, o.z) * 180 / Math.PI).toFixed(2), dist: +r.toFixed(3),
              followActive: !!S.followActive, autoRet: V37_AUTORET.on, rotLock: ROTLOCK.on, tween: tw ? { active: true, dur: tw.dur } : null, saved: !!V52.camSave,
              inRoom: V52.active || '', inKennel: V52.kennel ? V52.kennel.id : '', camPhi: V52.camPhi,
              free: !!FREE.on, dragging: !!CAMROT.dragging, tSince: +(CAMROT.tSince || 0).toFixed(2), vel: +(CAMROT.vel || 0).toFixed(3),   // 13차 ②
              target: [+S.controls.target.x.toFixed(3), +S.controls.target.z.toFixed(3)], human: S.human ? [+S.human.root.position.x.toFixed(3), +S.human.root.position.z.toFixed(3)] : null,
              freeBtn: (v4Dom('v4dFreeCam') || {}).textContent };
          },
          v4horizon: function(){   // 11차 ⑤ 검수용 — near/far = 지금 화면에 쓰는 카메라 거리 · base = 판 끝 기준 원래 값
            var f = S.scene.fog; return { fog: !!f, fogColor: f ? '#' + f.color.getHexString() : '', near: f ? +f.near.toFixed(1) : 0, far: f ? +f.far.toFixed(1) : 0, base: { near: V4HZ.near, far: V4HZ.far }, skirt: !!(V4HZ.skirt && V4HZ.skirt.visible), hills: !!(V4HZ.hills && V4HZ.hills.visible), hillsN: V4HZ.hillsN };
          },
          v4kennelTap: function(){   // 11차 ⑥ 검수용 — 마지막 견사·복도 바닥 톡
            var l = V4KW.last, H = S.human && S.human.root.position;
            return { last: l ? { tx: l.tx, tz: l.tz, kennelId: l.kennelId, corridor: l.corridor, doorTag: l.doorTag, routePoints: l.routePoints, arrived: l.arrived, dist: V4KW.on && H ? +Math.hypot(H.x - l.tx, H.z - l.tz).toFixed(3) : l.dist } : null, walking: V4KW.on, force: V4DOORF.force ? V4DOORF.force.tag : '' };
          },
          v4BgmPopState: function(){ return { open: !!V4.bgmOpen, on: !!(P2 && P2.bgm && P2.bgm.on), vol: P2 && P2.bgm ? P2.bgm.vol : null }; },
          v4OpenMe: v4OpenMe, v4OpenShop: v4OpenShop, v4OpenCodex: v4OpenCodex, v4OpenGardenMini: v4OpenGardenMini, v4OpenWardrobe: v4OpenWardrobe, v4Open2D: v4Open2D,
          v4MapState: function(){ var w = v4Dom('v42d-world'), v = v4Dom('v42d-view'); if (!w || !v) return null; var wr = w.getBoundingClientRect(), vr = v.getBoundingClientRect();
            return { scale: +V4MAP.scale.toFixed(4), tx: Math.round(V4MAP.tx * 100) / 100, ty: Math.round(V4MAP.ty * 100) / 100, w0: Math.round(V4MAP.w0), h0: Math.round(V4MAP.h0), vw: V4MAP.vw, vh: V4MAP.vh, min: V4MAP.min, max: V4MAP.max, full: V4MAP.scale >= V4MAP_FULL_AT,
              world: { l: Math.round(wr.left), t: Math.round(wr.top), r: Math.round(wr.right), b: Math.round(wr.bottom), w: Math.round(wr.width), h: Math.round(wr.height) },
              view: { l: Math.round(vr.left), t: Math.round(vr.top), r: Math.round(vr.right), b: Math.round(vr.bottom), w: Math.round(vr.width), h: Math.round(vr.height) },
              open: !!V4MAP.open, shown: V4MAP.shown, total: V4MAP.total }; },
          v4MapSet: function(sc, tx, ty){ if (sc != null) V4MAP.scale = Math.max(V4MAP.min, Math.min(V4MAP.max, sc)); if (tx != null) V4MAP.tx = tx; if (ty != null) V4MAP.ty = ty; v4MapApply(); return window.__world.v4MapState(); },
          v4GardenState: function(){ var c = v4GardenCounts(); c.open = !!V4.sheetOpen && V4.sheetKind === 'gdmini'; c.kind = V4.sheetKind; c.run = V4GDRUN.act; c.auto = V4GDRUN.auto; c.go = V4GDRUN.go ? V4GDRUN.go.id : ''; return c; }, v4GardenGo: v4GardenGo,
          v4PickFind: function(q){ return v4PickFind(q).map(function(d){ return d.name + (d.near ? '~' : ''); }); }, v4PickNext: function(){ return V4PICK.next ? V4PICK.next.d.name : ''; },
          v4WalkTimer: function(ms){ if (ms > 0) V4WALKT.MS = ms; return { MS: V4WALKT.MS, ms: Math.round(V4WALKT.ms) }; },
          v4SheetState: function(){
            var ids = ['shop', 'acct', 'codex', 'wardrobe', 'v4sheet', 'v4lottery']; var o = {};
            ids.forEach(function(id){ var el = document.getElementById(id); if (!el) return; var r = el.getBoundingClientRect(); var card = el.querySelector('.cy-card'); var cr = card ? card.getBoundingClientRect() : null;
              var sb = el.querySelector('.v4s-body');
              o[id] = { open: el.classList.contains('open') || (id === 'v4sheet' && V4.sheetOpen), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight, cardH: cr ? Math.round(cr.height) : null, scrollH: sb ? sb.scrollHeight : (card ? card.scrollHeight : el.scrollHeight), clientH: sb ? sb.clientHeight : (card ? card.clientHeight : el.clientHeight), bodyScrollH: sb ? sb.scrollHeight : null, bodyClientH: sb ? sb.clientHeight : null,
                bg: getComputedStyle(el).backgroundColor, border: getComputedStyle(el).borderTopColor, borderW: getComputedStyle(el).borderTopWidth, titleFont: card && card.querySelector('.w-title, .v4s-head b') ? getComputedStyle(card.querySelector('.w-title, .v4s-head b')).fontFamily : null,
                hasDash: !!el.querySelector('.cy-dash'), hasCard: !!el.querySelector('.cy-card') }; });
            o.sheetKind = V4.sheetKind; return o; },
          v4OpenRoster: v4OpenRoster, v4LotteryOpen: v4LotteryOpen, v4LotteryClose: v4LotteryClose,
          v4RosterState: function(){ var o = {}; (V4DOGS.rows || []).forEach(function(d){ var g = v4RoomGroup(d.room).g; o[g] = (o[g] || 0) + 1; }); return { n: (V4DOGS.rows || []).length, status: V4DOGS.status, room: V4DOGS.room, filter: V4DOGS.filter, groups: o }; },
          v4FeedState: function(){ return { open: !!(v4Dom('v4feed') && v4Dom('v4feed').classList.contains('open')), id: V4FEED.id, photos: V4FEED.photos.length, idx: V4FEED.idx, name: (v4Dom('v4f-name') || {}).textContent, room: (v4Dom('v4f-room') || {}).textContent }; },
          v4SeedState: function(){ return { seeds: v4Seeds(), coins: P2.coin }; },
          v4GiveSeedTest: function(n){ return v4GiveSeed(n); },
          v4LotState: function(){ return { open: !!(v4Dom('v4lottery') && v4Dom('v4lottery').classList.contains('open')), tab: V4LOT.tab, daily: v4LotDaily(), pocket: v4LotPocket(), attDays: v4AttDays().length, ms: v4LotMs().claimed, sc: V4LOT.sc ? { grade: V4LOT.sc.grade, done: V4LOT.sc.done, prize: V4LOT.sc.prize } : null, title: (v4Dom('v4l-title') || {}).textContent, bodyText: ((v4Dom('v4l-body') || {}).textContent || '').slice(0, 200) }; },
          v4LotFinish: function(){ try { v4LotComplete(); return true; } catch (e) { return String(e); } },
          v4LotMaybeDaily: function(silent){ return v4MaybeDaily(!!silent); },
          v4OvlState: function(){ return { list: V4OVL.list.slice(), pushed: V4OVL.pushed, skip: V4OVL.skip, sheetBody: document.body.classList.contains('v4-sheet-open'), hist: history.length }; },
          v4ForceTool: function(kind, dur){ try { v36PlayTool(kind || 'weed', null, dur || 1.2); return true; } catch (e) { return String(e); } },
          v4ToolState: function(){ return { anim: V36_TOOL.anim ? { kind: V36_TOOL.anim.kind, t: +V36_TOOL.anim.t.toFixed(2), dur: V36_TOOL.anim.dur } : null, visible: Object.keys(V36_TOOL.tpl).filter(function(k){ return V36_TOOL.tpl[k].visible; }) }; },
          v4PropDonor: function(k){ return v4PropDonorOf(k); },
          v4RiverPt: function(){ try { var rp = L.river.polygon; var cx = 0, cy = 0; rp.forEach(function(p){ cx += p[0]; cy += p[1]; }); cx /= rp.length; cy /= rp.length; return [wx(cx), wz(cy)]; } catch (e) { return null; } },
          v4DogsLoad: v4DogsLoad,
          v4FeedOpen: v4FeedOpen, v4FeedClose: v4FeedClose, v4FeedOpenByName: v4FeedOpenByName, v4RosterPickNpc: v4RosterPickNpc,
          v42d: {
            open: v4Open2D, close: v4Close2D, mode: v4MapMode, reset: v4MapReset,
            state: function(){ var v = v4Dom('v42d-view'), w = v4Dom('v42d-world'); var vr = v ? v.getBoundingClientRect() : null, wr = w ? w.getBoundingClientRect() : null; return { open: !!V4MAP.open, hidden: !!(v4Dom('v42d') && v4Dom('v42d').hidden), title: (v4Dom('v42d-title') || {}).textContent, mode: V4MAP.mode, scale: V4MAP.scale, tx: V4MAP.tx, ty: V4MAP.ty, w0: V4MAP.w0, h0: V4MAP.h0, view: vr ? { x: vr.x, y: vr.y, w: vr.width, h: vr.height } : null, world: wr ? { x: wr.x, y: wr.y, w: wr.width, h: wr.height } : null, labels: document.querySelectorAll('#v42d-labels .v42d-lb').length, labelsShown: V4MAP.shown || 0, crowdErr: V4MAP.crowdErr || null, crowdT: V4MAP.crowdT || 0, labelsWithDogs: document.querySelectorAll('#v42d-labels .v42d-nm').length, roomsWithDogs: document.querySelectorAll('#v42d-labels .v42d-lb.has-dogs').length, pick: V4MAP.pick || '', near: (V4MAP.near || []).slice(), labelSample: [].slice.call(document.querySelectorAll('#v42d-labels .v42d-lb.has-dogs')).slice(0, 3).map(function(x){ return x.textContent; }) }; },
            labels: function(){ return [].slice.call(document.querySelectorAll('#v42d-labels .v42d-lb.has-dogs')).map(function(x){ return { room: x.getAttribute('data-mroom'), text: x.textContent, named: !!x.querySelector('.v42d-nm') }; }); },
            pick: v4MapPick
          },
          v4LotOpenScratch: v4LotOpenScratch, v4LotRoll: function(n){ var o = { coin: 0, seed: 0, item: 0 }; for (var i = 0; i < n; i++){ o[v4RollPrize('normal').kind]++; } return o; }, v4LotRollGold: function(n){ var o = { coin: 0, item: 0 }; for (var i = 0; i < n; i++){ o[v4RollPrize('gold').kind]++; } return o; }, v4LotClaimMs: v4LotClaimMs,
          v4DbgRiver: function(){ var rr = COLL.segs.filter(function(s){ return s.tag === 'river'; }); return { segs: COLL.segs.length, river: rr.length, sample: rr.slice(0,2), R: COLL.R }; },
          v4PoopCleanTest: function(i){ var ps = P2.poops.filter(function(p){ return p.alive; }); var po = ps[i || 0]; if (!po) return null; if (S.human){ S.human.root.position.x = po.x; S.human.root.position.z = po.z; if (MOVE_ON) try { Movement.teleport('human', po.x, po.z, S.human.root.rotation.y); } catch (eMvT1) {} } v36StartPoopClean(po); return window.__world.v4ToolState(); },
          v4RiverInfo: function(x, z){ var RIV = null; try { RIV = L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }); } catch (e) {} return RIV ? { inside: pipW(x, z, RIV), poly: RIV } : null; },
          v4Collide: function(x, z, nx, nz){ return collideMove(x, z, nx, nz, COLL.R); },
          /* v4 QA(12-28) 검수용 읽기 훅 — 동작 변경 0 */
          v4qa: {
            tapWalk: function(x, z, noMode){ return startTapWalk(x, z, !!noMode); },
            escape: function(){ return S.escape ? { tx: S.escape.tx, tz: S.escape.tz, goal: S.escapeGoal || null } : null; },
            gateUnder: function(cx, cy, key){ return v37GateUnder(cx, cy, key || null); },
            sideOf: function(cx){ return v49SideOf({ cx: cx }); },
            routeTo: function(cx, fx, fz){ return v49RouteToKennelFrom({ cx: cx, cz: 0 }, fx, fz).map(function(p){ return [+p.x.toFixed(2), +p.z.toFixed(2)]; }); },
            routeFrom: function(cx){ return v49RouteFromKennel({ cx: cx, cz: 0 }).map(function(p){ return [+p.x.toFixed(2), +p.z.toFixed(2)]; }); },
            walkedAt: function(){ return JSON.parse(JSON.stringify(v4CareWalkedMap())); },
            careMsg: function(){ return { msg: V4CARE.msg, at: V4CARE.msgAt }; },
            markedWalked: function(name, dogId){ v4CareMarkWalked({ name: name, dogId: dogId }); return window.__world.v4qa.walkedAt(); },
            bubConst: function(){ return { MIN: V4_BUB_GAP.MIN, MAX: V4_BUB_GAP.MAX, DUR_MIN: V4_BUB_GAP.DUR_MIN, DUR_MAX: V4_BUB_GAP.DUR_MAX, curGap: S._bubGap || null, curT: S._bubT || 0 }; },
            randPick: function(){ var d = v4CareRandPick(); return d ? { name: d.name, id: d.id, room: d.room } : null; },
            randWalk: function(){ return v4CareRandomWalk(); },
            kennelOf: function(id){ var k = ROSTER.kennels[id]; return k ? { id: k.id, cx: k.cx, cz: k.cz, names: (k.names || []).slice(), items: (k.items || []).length } : null; },
            kennelList: function(){ return Object.keys(ROSTER.kennels).map(function(id){ var k = ROSTER.kennels[id]; return { id: id, cx: +k.cx.toFixed(2), names: (k.names || []).slice(), items: (k.items || []).length }; }); }
          },
          v4SlotList: function(){ return P2.slots.slice(0, 4).map(function(sl){ return { id: sl.id, x: sl.x, z: sl.z }; }); },
          v4GoToSlot: function(id){ for (var i = 0; i < P2.slots.length; i++) if (P2.slots[i].id === id){ var sp = plotStandPoint(P2.slots[i]); if (S.human){ S.human.root.position.x = sp.x; S.human.root.position.z = sp.z; if (MOVE_ON) try { Movement.teleport('human', sp.x, sp.z, S.human.root.rotation.y); } catch (eMvT2) {} } return sp; } return null; },
          v4PropsAt: function(){ try { return { bench: OP.props['prop_wood_bench'] ? { x: OP.props['prop_wood_bench'].x, z: OP.props['prop_wood_bench'].z } : null, keys: Object.keys(OP.props).slice(0, 6) }; } catch (e) { return null; } },
          v4CodexState: function(){
            var el = document.getElementById('codex'); var body = document.getElementById('codex-body');
            return { open: !!(el && el.classList.contains('open')), items: body ? body.querySelectorAll('[data-codex]').length : 0, text: body ? body.textContent.slice(0, 200) : '', tab: V4CODEX.tab, hit: V4CODEX.hit || '' };
          },
          /* v4.16 (48/49번) 검수용 — 동행견 상태 · 목줄 유효성 · 상태 가드 */
          /* v4.16 검수용: 게임 루프를 렌더 없이 고정 dt 로 진행 (소프트웨어 GL 환경에서 걷기·동행 검증용) */
          /* 3차 모션 진단 — hybridGallop(21종) */
          v4route: {
            force: function(z){ V4ROUTE.force = V4ROUTE.ways[z] ? z : ''; return V4ROUTE.force; },
            state: function(){ return { on: V4ROUTE.on, zone: V4ROUTE.zone, name: V4ROUTE.name, len: +V49_LOOP.len.toFixed(2), hist: V4ROUTE.hist, fail: V4ROUTE.fail, join: !!V4STR.join, joins: V4STR.joins, fails: V4STR.fails, act: V4STR.act, actIn: +(V4STR.actIn || 0).toFixed(1), greets: V4STR.greets, timer: V4WALKT.ms, timerMax: V4WALKT.MS }; },
            build: function(){ var o = []; Object.keys(V4ROUTE.ways).forEach(function(z){ V4ROUTE.ways[z].forEach(function(v){ var b = v4RouteBuild(v.p); o.push({ zone: z, name: v.n, ok: !!b, len: b ? +b.len.toFixed(1) : 0, pts: b ? b.pts.map(function(p){ return [+p.x.toFixed(2), +p.z.toFixed(2)]; }) : [] }); }); }); return o; },
            histogram: function(n){ var h = {}; for (var i = 0; i < n; i++){ var z = Movement.pickZone(); h[z] = (h[z] || 0) + 1; } return h; },
            act: v4StrollAct
          },
          v4stroll: { info: function(){ var P = S.strolling && V4STR.pace; return { active: !!S.strolling, pace: P ? P.name : null, paceLeft: P ? +P.left.toFixed(2) : 0, paceLog: V4STR.paceLog.slice(), actLog: V4STR.actLog.slice(), oneshotLog: V4STR.oneshotLog.slice() }; } },   // 10차 ② (t = Movement 경과 초)
          v4work: {
            state: function(){ return Movement.work.state(); }, cancel: v4WorkCancel,
            coin: function(){ return { coin: P2.coin, exp: P2.exp }; },
            slot: function(id, day){   // 확인용: 그 칸을 day 일차 식물로(메모리) — day 0 = 빈 칸
              var sl = null; P2.slots.forEach(function(q){ if (q.id === id || (!id && !sl)) sl = q; }); if (!sl) return null;
              if (day != null){ sl.rec = day ? { p: Date.now() - (day - 1) * 86400000 - 1000, w: [], sp: null, nb: 1 } : null; if (ST.data){ if (sl.rec) ST.data.slots[sl.id] = sl.rec; else delete ST.data.slots[sl.id]; } setSlotStage(sl, v36VisualOf(day)); }
              return { id: sl.id, x: sl.x, z: sl.z, day: v36DayOf(v36RecOf(sl)), w: sl.rec && sl.rec.w ? sl.rec.w.length : 0 };
            },
            plot: function(id, act){ var sl = null; P2.slots.forEach(function(q){ if (q.id === id) sl = q; }); if (sl) v4PlotAct(sl, act); return !!sl; },
            stand: function(x, z, ry){ if (!S.human) return null; var R = S.human.root; R.position.x = x; R.position.z = z; if (ry != null) R.rotation.y = ry; if (MOVE_ON) try { Movement.teleport('human', x, z, R.rotation.y); } catch (eMvT3) {} return { x: x, z: z }; },   // 확인용: 사람 위치 옮기기(물주기 손 연출 점검)
            water: function(){ var w = P2.water, H = S.human; if (!w) return null; var c = w.can, p = new THREE.Vector3(); c.getWorldPosition(p); var h = new THREE.Vector3(); var B = v4PourBones(); if (B && B.hand) B.hand.getWorldPosition(h); var R = H.root.position; return { t: +w.t.toFixed(2), pour: +(w.pour || 0).toFixed(2), held: c.parent === H.root, can: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)], hand: [+h.x.toFixed(3), +h.y.toFixed(3), +h.z.toFixed(3)], human: [+R.x.toFixed(3), +R.z.toFixed(3)], ry: +H.root.rotation.y.toFixed(3), slot: [+w.slot.x.toFixed(3), +w.slot.z.toFixed(3)], bones: B ? [!!B.arm, !!B.fore, !!B.hand, !!B.mid] : null, drops: (P2.drops || []).filter(function(d){ return d.visible; }).length }; },
            poops: function(){ return P2.poops.filter(function(p){ return p.alive; }).map(function(p){ return { id: p.id, x: p.x, z: p.z }; }); },
            tapPoop: function(id){ var po = null; P2.poops.forEach(function(p){ if (p.alive && (!id || p.id === id)) po = po || p; }); if (po) v4TapPoop(po); return po ? po.id : null; }
          },
          v4pet: {   // 12-30 확인용: 쓰다듬기 · 간식
            go: function(key, kind){ var d = key === 'guest' ? ESCORT.guest : null; ROSTER.npcs.forEach(function(n){ if (n.key === key) d = n; }); return kind === 'tap' ? (v4TapDog(d), !!V4PET.cur) : v4PetGo(d, kind || 'pet'); },
            state: function(){ var c = V4PET.cur; return c ? { key: c.d.key, kind: c.kind, phase: c.phase, t: +c.t.toFixed(2), low: c.p.low, lean: +c.lean.toFixed(3), miss: +(c.miss || 0).toFixed(4), gap: c.palm && c.T ? +c.palm.distanceTo(c.T).toFixed(4) : null, w: +c.w.toFixed(2), tries: c.tries } : null; },
            stop: function(){ v4PetEnd(true); }, npcs: function(){ return ROSTER.npcs; }
          },
          v4hyb: {
            info: v4HybInfo,
            guest: function(){ var g = ESCORT.guest; return g ? { type: g.type, hybrid: g.hybrid, clip: g.cur ? g.cur.getClip().name : null, ts: g.cur ? +g.cur.getEffectiveTimeScale().toFixed(3) : 0, actions: Object.keys(g.actions || {}) } : null; },
            mixers: function(){ return ROSTER.npcs.concat(ESCORT.guest ? [ESCORT.guest] : []).map(function(n){ return { key: n.key, type: n.type, hybrid: n.hybrid, has: !!(n.actions && n.actions['GallopHybrid']) }; }); },
            bakeUrls: function(list){   // [{type,url}] 전부 읽어 구워 본다(24종 점검) → 게임과 같은 v4HybRec 사용
              v4HybLoad();
              return new Promise(function(done){
                var i = 0, out = [];
                (function next(){
                  if (V4HYB.state === 'loading'){ setTimeout(next, 50); return; }
                  if (i >= list.length){ done(out); return; }
                  var it = list[i++];
                  loadGLB(it.url).then(function(g){ var r = v4HybRec(g, it.type); out.push({ type: it.type, status: r ? r.status : 'not_ready', reason: r ? r.reason : V4HYB.err, warns: r ? r.warns : [], ms: r ? r.ms : 0, lift: r ? r.lift : 0 }); setTimeout(next, 0); },
                    function(e){ out.push({ type: it.type, status: 'load_error', reason: String(e && e.message || e), warns: [] }); setTimeout(next, 0); });
                })();
              });
            },
            pose: function(type, url, x, z, yaw, clip, phase){   // 확인·촬영용: 임의 품종 1마리를 세우고 클립 한 자세로 멈춘다
              return new Promise(function(done){ loadGLB(url).then(function(g){
                var ch = setupChar(g, { x: x, z: z, rotY: yaw || 0 }, v37DogH(type), false); v4HybAttach(ch, g, type, true);
                (function wait(){ if (ch.hybrid === 'pending'){ setTimeout(wait, 60); return; }
                  var nm = clip || v4FastClipName(ch), a = ch.actions[nm]; a.reset().play(); a.time = (phase || 0) * a.getClip().duration; ch.mixer.update(0);
                  window.__world.__posed = { set: function(p){ a.time = p * a.getClip().duration; ch.mixer.update(0); }, remove: function(){ S.scene.remove(ch.root); } };
                  done({ clip: nm, hybrid: ch.hybrid, h: ch.height }); })();
              }); });
            }
          },
          v4Sim: function(sec, step){
            step = step || 0.05; var n = Math.max(1, Math.ceil((sec || 1) / step)), i, dt, now;
            for (i = 0; i < n; i++){
              dt = step; now = performance.now();
              if (S.strolling) updateStroll(dt);
              updateTapWalk(dt);
              try { updateDogs(dt, now); } catch (e1) {}
              try { updateDoors(dt); } catch (e2) {}
              try { updateFx(dt); } catch (e3) {}
              try { if (typeof v35Update === 'function') v35Update(dt, now); } catch (e4) {}
              try { if (MOVE_ON){ Movement.work.tick(dt); Movement.tick(dt, v4WalkHeld()); } } catch (e8) {}   // 1단계 코어: 고정 dt 시뮬도 같은 단일 기록자
              if (window.V4BOND){ try { V4BOND.tick(dt, now); } catch (e10) { window.__bondErr = String(e10 && e10.stack || e10); } }
              try { v4PetTick(dt); } catch (e9) { V4PET.cur = null; window.__petErr = String(e9 && e9.stack || e9); }
              try { updateTimers(now); } catch (e5) {}
              try { updateBubbles(now); } catch (e6) {}
              try { if (typeof updateNet === 'function') updateNet(dt); } catch (e7) {}
            }
            var _H = S.human.root.position, _md = MOVE_ON ? Movement.get('dog') : null, _gr = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest.root : null, _D = _gr ? _gr.position : null;   // 14차 ②: 동행견 자리·속도·사람과 거리·걸음
            return { esc: (typeof ESCORT !== 'undefined') ? ESCORT.phase : null, stroll: !!S.strolling, tap: !!S.tapActive, h: [+_H.x.toFixed(2), +_H.z.toFixed(2)],
              dog: _D ? [+_D.x.toFixed(2), +_D.z.toFixed(2)] : null, dogSpd: _md ? +_md.frameSpd.toFixed(3) : null, dogDist: _D ? +Math.hypot(_D.x - _H.x, _D.z - _H.z).toFixed(3) : null, dogGait: _md ? _md.gait : null, dogStall: (_md && _md.stall && _md.stall.via) ? _md.stall.via.kind : null };
          },
          v4ground: v4GroundInfo, v4groundHeal: function(){ return v4GroundHeal('qa'); },   // 14차 ⑤
          v4Peers: function(){
            var out = []; try { Object.keys(NET.peers).forEach(function(id){ var p = NET.peers[id]; if (!p || !p.ch || !p.root) return; var v = new THREE.Vector3(p.x, 0.03, p.z).project(S.camera); var ls = v4LayoutSize(); out.push({ uid: id, nick: p.nickname, x: p.x, z: p.z, sx: (v.x * 0.5 + 0.5) * ls.w, sy: (-v.y * 0.5 + 0.5) * ls.h }); }); } catch (e) {}
            return out;
          },
          v4Nav: function(x, z){ var k = navIdx(x, z); return { k: k, free: k >= 0 ? !NAV.blk[k] : false, reach: (k >= 0 && NAV.reach) ? !!NAV.reach[k] : null, cell: k >= 0 ? navCellXZ(k) : null, hw: NAV.hw, hd: NAV.hd }; },
          v4Beds: function(){ return (typeof P2 !== 'undefined' && P2.beds) ? P2.beds.map(function(b){ return { id: b.id, center: b.center, rot: b.rot, w: b.w, d: b.d, slots: (b.slots || []).map(function(s){ return s.id; }) }; }) : []; },
          v4esc: {
            cancelCount: function(){ return { n: V4ESC_C.n, last: V4ESC_C.last, at: V4ESC_C.at }; },   // 14차 ①
            cancelEarly: function(){ return v4EscortCancelEarly('qa'); },
            guest: function(){
              var g = (typeof ESCORT !== 'undefined') ? ESCORT.guest : null;
              if (!g) return null;
              var op = null, meshVis = 0, meshN = 0;
              try { if (g.model) g.model.traverse(function(o){ if (o.isMesh){ meshN++; if (o.visible) meshVis++; if (o.material && o.material.opacity != null) op = o.material.opacity; } }); } catch (e) {}
              return { name: g.name, ready: !!g.ready, dead: !!g.dead, static: !!g.static, hasModel: !!g.model, mixer: !!g.mixer,
                actions: g.actions ? Object.keys(g.actions) : [], cur: g.cur ? (g.cur._clip ? g.cur._clip.name : null) : null,
                rootVisible: !!(g.root && g.root.visible), rootParent: !!(g.root && g.root.parent), opacity: op, meshVis: meshVis, meshN: meshN,
                y: g.root ? +g.root.position.y.toFixed(3) : null, pos: g.root ? [+g.root.position.x.toFixed(2), +g.root.position.z.toFixed(2)] : null,
                leashOK: v4GuestLeashReady(g) };
            },
            leashReady: function(){ var g = (typeof ESCORT !== 'undefined') ? ESCORT.guest : null; return v4GuestLeashReady(g || S.strollGuest || S.edgeDog); },
            anim: function(){
              var g = (typeof ESCORT !== 'undefined') ? ESCORT.guest : null; if (!g) return null;
              var a = g.actions || {}, o = { cur: g.cur ? (g.cur._clip ? g.cur._clip.name : null) : null };
              ['Walk', 'Idle', 'Trot', 'Gallop'].forEach(function(k){ var ac = a[k]; if (ac) o[k] = { run: ac.isRunning(), t: +ac.time.toFixed(3), w: +ac.getEffectiveWeight().toFixed(2), ts: +ac.getEffectiveTimeScale().toFixed(2) }; });
              return o;
            },
            busy: function(){ return { hard: v4HardBusy(), action: v4ActionBusy() }; }
          },
          v49: {
            corrZ: function(x){ return v49CorrZ(x); },
            inCorridor: function(x, z){ return v49InCorridor(x, z); },
            stand: function(k){ var kk = (k && k.cx != null) ? k : ROSTER.kennels[k]; return kk ? v49KennelStand(kk) : null; },
            mouthOut: v49MouthOut,
            yardStart: v49YardStart,
            routeToKennel: function(k){ var kk = (k && k.cx != null) ? k : ROSTER.kennels[k]; return kk ? v49RouteToKennel(kk) : null; },
            routeFromKennel: function(k){ var kk = (k && k.cx != null) ? k : ROSTER.kennels[k]; return kk ? v49RouteFromKennel(kk) : null; },
            walkToKennel: function(k){ var kk = (k && k.cx != null) ? k : ROSTER.kennels[k]; return v49WalkToKennel(kk); },
            loop: function(){ return { n: V49_LOOP.pts.length, len: +V49_LOOP.len.toFixed(2), pts: V49_LOOP.pts, dist: +(S.strollDist || 0).toFixed(2), lane: V49_LOOP.lane, speed: V49_LOOP.speed }; },
            loopNearestS: v49LoopNearestS,
            rewardFinish: function(id){ var kk = ROSTER.kennels[id || 'R-B5']; return v4WalkRewardFinish(kk); },
            walkReward: function(){ return { lastReward: V4WALK.lastReward, rewarded: V4WALK.rewarded }; }
          },
          v4res: {
            save: v4SaveState, clear: v4ClearState, restore: v4RestoreState, ttl: V4RES.ttl,
            saved: function(){ return V4RES.lastSaved; },
            restored: function(){ return V4RES.lastRestored; },
            raw: function(){ try { return sessionStorage.getItem(V4RES.key); } catch (e) { return null; } },
            loop: function(){ return { running: !!V36LOOP.running, raf: !!V36LOOP.raf, frame: V36LOOP.frame }; }
          },
          showBubble: showBubble,
          bubbles: function(){
            return P2.bubbles.map(function(b){
              var r = b.el.getBoundingClientRect();
              return { key: b.key, text: b.el.textContent, cls: b.el.className, rect: { x: r.left, y: r.top, w: r.width, h: r.height, bottom: r.bottom } };
            });
          },
          project: function(x, y, z){
            var v = new THREE.Vector3(x, y, z).project(S.camera);
            var ls = v4LayoutSize();
            return { x: (v.x * 0.5 + 0.5) * ls.w, y: (-v.y * 0.5 + 0.5) * ls.h, z: v.z };
          },
          headWorld: function(key){
            var v = bubbleAnchor(key); return v ? [v.x, v.y, v.z] : null;
          },
          routeTo: function(x, z){ return planRoute(S.human.root.position.x, S.human.root.position.z, x, z); },
          rawWalkTo: function(x, z){ if (S.strolling) stopStroll(); S.tapRoute = [{ x: x, z: z }]; S.tapRi = 0; S.tapTarget = { x: x, z: z }; S.tapActive = true; S.tapHumanSpd = 0; S.tapDogSpd = 0; S.mode = 'Walk'; return { x: x, z: z }; },
          slotPos: function(id){ for (var i = 0; i < P2.slots.length; i++) if (P2.slots[i].id === id){ var s = P2.slots[i]; return [s.x, 0.14, s.z]; } return null; },
          setHuman: function(x, z){ if (S.human){ S.human.root.position.x = x; S.human.root.position.z = z; if (MOVE_ON) try { Movement.teleport('human', x, z, S.human.root.rotation.y); } catch (eMvT3) {} } return S.human ? [S.human.root.position.x, S.human.root.position.z] : null; },
          insideFence: function(x, z){ return FENCE_POLY ? pipW(x, z, FENCE_POLY) : null; },
          gateMid: function(){ return GATE_MID ? [GATE_MID.x, GATE_MID.z] : null; },
          collCount: function(){ return COLL.segs.length; },
          colliders: function(){ return { segs: COLL.segs.length, circs: COLL.circs.slice(), R: COLL.R, Rdog: COLL.Rdog }; },
          collideMove: function(x, z, nx, nz, R){ return collideMove(x, z, nx, nz, R || COLL.R); },
          mungkeu: function(){ var m = S.objects.mungkeu; return m && m.userData ? m.userData.mungkeu : null; },
          opDebug: function(){ var o = {}; OP_PROPS.forEach(function(k){ var pr = OP.props[k]; if (!pr) return; var hp = pr.hit && pr.hit.geometry ? (pr.hit.geometry.parameters || {}) : {}; o[k] = { x: pr.x, z: pr.z, rot: pr.rotDeg, adminOnly: !!pr.adminOnly, scale: pr.mesh.scale.x, hit: pr.hit ? [+pr.hit.position.x.toFixed(3), +pr.hit.position.y.toFixed(3), +pr.hit.position.z.toFixed(3)] : null, box: [hp.width, hp.height, hp.depth], hitRotY: pr.hit && pr.hit.parent ? +pr.hit.parent.rotation.y.toFixed(3) : null }; }); return o; },
          opInfo: function(){ return { n: OP_PROPS.length, adminOnly: OP_PROPS.filter(function(k){ return OP.props[k] && OP.props[k].adminOnly; }).length, nature: OP_PROPS.filter(function(k){ return k.indexOf('nat3_') === 0; }).length, legends: OP_PROPS.filter(function(k){ return k.indexOf('lg_') === 0; }).length, drag: OP.drag ? OP.drag.key : null }; },
          opRotate: function(k){ var pr = OP.props[k]; if (!pr) return null; V36ROT.pr = pr; v36RotBtnTap(); return pr.rotDeg; },
          opHitAt: function(x, y){ return opHit(x, y); },
          snowInfo: function(){ var w = S.objects.winterSnow; return w ? { children: w.children.length, flakes: !!_snowFlakes } : null; },
          // ---- v3.2 (2026-12-24) API: 운영자 소품 편집 · 회전 잠금 · A* 길찾기 · 합류 ----
          operator: function(on){ if (on === undefined) return OP.on; setOperator(on); return OP.on; },
          propCoords: function(){ return opCoords(); },
          moveProp: function(key, x, z, rot){ var r = opApply(key, x, z, rot); if (r) opSave(); return r; },
          copyCoords: copyCoords,
          opReset: opResetDefaults,
          rotLock: function(on){ if (on === undefined) return ROTLOCK.on; setRotLock(on, true); return ROTLOCK.on; },
          // ---- v3.5 API: 실시간 시간/날씨 · 로스터 · 이름표 · 산책 목줄/동행 · 식물/전설 · 새 옷 ----
          weather: function(){ return { kind: WX.kind, code: WX.code, temp: WX.temp, sunrise: WX.sunrise, sunset: WX.sunset, realtime: WX.realtime, override: WX.override, time: S.time, raincoat: DOGOUT.cur, rainSound: !!(WX.audio && WX.rainGain && WX.rainGain.gain.value > 0.001), rainVisible: !!(_rainPts && _rainPts.visible), snowVisible: !!(_snowFlakes && _snowFlakes.visible), chips: (document.getElementById('hud-wx') || {}).textContent || '' }; },
          setWeather: function(kind, silent){ applyWeather(kind, silent !== false); return WX.kind; },
          setRealtime: function(on){ WX.realtime = !!on; if (on){ applyTime(wxRealMode()); } syncTimeBtn(); return WX.realtime; },
          cycleTime: cycleTime,
          rosterInfo: function(){ return { kennels: Object.keys(ROSTER.kennels).length, kennelDogs: ROSTER.dogs.filter(function(d){ return !d.npc; }).length, npcs: ROSTER.npcs.map(function(n){ return n.name; }), tagCount: ROSTER.tagCount, tagKey: ROSTER.tagKey, cardOn: !!(document.getElementById('roomBar') && document.getElementById('roomBar').classList.contains('on')), animCount: ROSTER.animCount, guests: ROSTER.guest ? ROSTER.guest.name : null }; },
          npcPos: function(){ return ROSTER.npcs.map(function(n){ return { name: n.name, x: +n.root.position.x.toFixed(2), z: +n.root.position.z.toFixed(2), h: n.height, key: n.key }; }); },
          kennelNames: function(id){ var k = ROSTER.kennels[id]; return k ? k.names.slice() : null; },
          kennelDoor: function(id){ var k = ROSTER.kennels[id]; return k ? { door: [k.doorX, k.doorZ], out: [k.outX, k.outZ], cx: k.cx, cz: k.cz } : null; },
          tapKennel: function(id){ var k = ROSTER.kennels[id]; if (!k) return false; v35PickKennel(k); return true; },
          closeKennelCard: function(){ ROSTER.pinKey = null; ROSTER.pinUntil = 0; ROSTER.muteUntil = performance.now() + 3000; },
          startEscortWalk: function(id){ return v35EscortStart(id || null); },
          leashTestGo: function(id){
            // 검수용: 데리러 걷는 길·나오는 길을 건너뛰고 곧바로 산책(목줄) 상태로
            var ok = v35EscortStart(id || null); if (!ok) return { ok: false, phase: ESCORT.phase };
            if (ESCORT.phase === 'go') v35EscortBringOut();
            var path = ESCORT.path || []; var total = 0; for (var i = 0; i < path.length - 1; i++) total += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
            ESCORT.greet = null; ESCORT.t = total + 0.01; ESCORT.waitOut = 0; try { S.tapActive = false; S.tapTarget = null; } catch (e0) {}
            try { v35UpdateEscort(0.001); } catch (e1) {}
            if (MOVE_ON && ESCORT.guest && path.length){ try { var ge = path[path.length - 1]; Movement.heel(ESCORT.guest); Movement.teleport('dog', ge.x, ge.z, ESCORT.guest.root.rotation.y); } catch (eMvLg) {} }   // 1단계 코어: 건너뛰는 테스트 지름길도 같은 끝 자리로
            return { ok: true, phase: ESCORT.phase, guest: ESCORT.guest ? (ESCORT.guest.name || ESCORT.guest.key) : null, guestKey: ESCORT.guest ? ESCORT.guest.key : null, pathLen: path.length, total: +total.toFixed(2), height: ESCORT.guest ? ESCORT.guest.height : null };
          },
          stopEscortWalk: function(){ return v35EscortReturn(); },
          escortState: function(){ var _pm = v4EscortPreMeet(); return { phase: ESCORT.phase, preMeet: _pm, canCancel: _pm, queued: !!ESCORT.queued,   /* 14차 ① */ kennel: ESCORT.k ? ESCORT.k.id : null, guest: ESCORT.guest ? ESCORT.guest.name : null, strolling: !!S.strolling, pathLen: ESCORT.path ? ESCORT.path.length : 0, t: ESCORT.t || 0, waitOut: ESCORT.waitOut || 0, stand: ESCORT.k ? v49KennelStand(ESCORT.k) : null, guestPos: ESCORT.guest && ESCORT.guest.root ? [+ESCORT.guest.root.position.x.toFixed(2), +ESCORT.guest.root.position.z.toFixed(2)] : null,
            dogState: (function(){ var a = MOVE_ON ? Movement.get('dog') : null, t = a && a.stack.length ? a.stack[a.stack.length - 1] : null; return a ? { state: t ? t.id : 'idle', gait: a.gait, frameSpd: +a.frameSpd.toFixed(3), speed: +a.speed.toFixed(3), stall: (a.stall && a.stall.via) ? a.stall.via.kind : null } : null; })() }; },
          leashState: function(){ return { visible: !!LEASH.visible, meshVisible: !!(LEASH.mesh && LEASH.mesh.visible), frames: LEASH.visibleFrames, points: LEASH.mesh ? LEASH.mesh.geometry.attributes.position.count : 0 }; },
          legendList: function(){ return PLANTS.legends.map(function(r){ return { key: r.key, x: r.x, z: r.z, rot: r.rotDeg, label: v35PlantLabel(r.key) }; }); },
          addLegend: function(key, x, z){ return v35AddLegend(key || 'ult_phoenix_peony', x || 1.2, z || 1.2, 0, true); },
          legendDesc: LEGEND_DESC,
          setCompanionOutfit: setCompanionOutfit,
          toggleV2: v35ToggleV2,
          v2State: function(){ return { outfit: V2W.outfit, hair: V2W.hair, hat: V2W.hat, cape: V2W.cape, dogout: DOGOUT.cur, pet: JSON.parse(JSON.stringify(WARD.pet)) }; },
          v2Debug: function(){ var o = {}; ['outfit', 'hair', 'hat', 'cape'].forEach(function(c){ var w = V2W.worn[c]; if (!w) return; var b = new THREE.Box3().setFromObject(w.obj); var mats = []; w.inner.traverse(function(n){ if (n.isMesh && n.material) mats.push({ vis: n.visible, side: n.material.side, tr: n.material.transparent, op: n.material.opacity, dt: n.material.depthTest, dw: n.material.depthWrite, col: n.material.color ? n.material.color.getHexString() : null, map: !!n.material.map, ro: n.renderOrder, fc: n.frustumCulled }); }); o[c] = { id: w.id, min: [b.min.x, b.min.y, b.min.z].map(function(v){ return +v.toFixed(3); }), max: [b.max.x, b.max.y, b.max.z].map(function(v){ return +v.toFixed(3); }), scale: +w.obj.scale.x.toFixed(3), vis: w.obj.visible, pos: [w.obj.position.x, w.obj.position.y, w.obj.position.z].map(function(v){ return +v.toFixed(3); }), mats: mats }; }); return o; },
          snowInfoRoofs: function(){ var out = { vinylRoofSnow: 0 }; return out; },
          roofSnowCount: function(){
            var n = 0; S.scene.traverse(function(o){ if (o.isMesh && o.geometry && o.geometry.type === 'BufferGeometry' && o.material && o.material.color && o.material.color.getHexString() === 'f4f9ff') n++; });
            return n;
          },
          resetPropsAndCheck: function(){ opResetDefaults(); return window.__world.opDebug(); },
          zoomBy: zoomBy,   // 2026-12-25: +/− 버튼
          camState: function(){
            var c = S.camera, t = S.controls.target, off = c.position.clone().sub(t);
            var th = Math.atan2(off.x, off.z), ph = Math.acos(Math.max(-1, Math.min(1, off.y / (off.length() || 1))));
            return { theta: th * 180 / Math.PI, phi: ph * 180 / Math.PI, dist: off.length(), delta: CAMROT.delta, dphi: CAMROT.dphi, dragging: CAMROT.dragging, axis: CAMROT.axis, rotLock: ROTLOCK.on,
              min: S.controls.minDistance, max: S.controls.maxDistance, full: S.fullFit || fullFitDist(),
              target: [t.x, t.y, t.z], homeTheta: camHomeTheta() * 180 / Math.PI };
          },
          setCamDelta: function(rad){ CAMROT.delta = rad; applyCamRot(rad, CAMROT.dphi); return CAMROT.delta; },
          setCamTilt: function(rad){ CAMROT.dphi = rad; applyCamRot(CAMROT.delta, rad); return CAMROT.dphi; },
          v37: function(){
            return { gender: V37.gender, outfit: V37.outfit, heroLabel: v37HeroLabel(V37.outfit, V37.gender), heroBusy: V37.busy,
              dogH: { semo: +v37DogH('golden_retriever').toFixed(3), baekgu: +v37DogH('baekgu').toFixed(3), cat: +v37DogH('cat_chubby').toFixed(3), mungkeu: +v37DogH('pyrenees_chow').toFixed(3) },
              compDogH: S.dog ? S.dog.height : null,
              bar: V37BAR.open ? { k: V37BAR.k ? V37BAR.k.id : null, dog: V37BAR.dog ? V37BAR.dog.name : null, text: (document.getElementById('roomBar') || {}).textContent || '' } : null,
              plot: V37PLOT.slot ? V37PLOT.slot.id : null,
              weeds: v4WeedAuto().length, weedsPulled: (v37WeedStore() && v37WeedStore().pulled) ? v37WeedStore().pulled.length : 0,
              mice: V37CRIT.mice.filter(function(m){ return m && m.alive; }).length, sparrows: V37CRIT.sparrows.length,
              testBar: { open: !!V36TEST.open, toggle: !!document.getElementById('v36TestToggle') },
                            gear: !!(document.getElementById('gearBtn') || (EMBED && window.parent && window.parent !== window && window.parent.document && window.parent.document.getElementById('w3dGearBtn'))), gearOpen: !!(document.getElementById('gearPanel') && document.getElementById('gearPanel').classList.contains('on')),
              autoRet: V37_AUTORET.on, txt: V37_TXT.size, time: S.time, realtime: WX.realtime, override: WX.override, vol: P2.bgm.vol, bgmOn: P2.bgm.on,
              gate: (typeof GATE !== 'undefined' && GATE.doors) ? GATE.doors.map(function(d){ return { cur: +d.cur.toFixed(2), target: d.target, dir: d.dir, hold: !!d.hold }; }) : null,
              gatePass: !!(typeof GATE !== 'undefined' && GATE.pass), gateSegs: COLL.segs.filter(function(s){ return !!s.gate; }).length,
              gateInfo: (typeof GATE !== 'undefined' && GATE.doors) ? GATE.doors.map(function(d){
                var angW = d.root.rotation.y + d.base + d.dir * d.ang, len = d.gateLen || 0.8;
                var tx = d.hx + len * Math.cos(angW), tz = d.hz - len * Math.sin(angW);
                return { deg: +(d.ang * 180 / Math.PI).toFixed(1), dir: d.dir, hx: +d.hx.toFixed(2), hz: +d.hz.toFixed(2), tx: +tx.toFixed(2), tz: +tz.toFixed(2), tipInside: !!(FENCE_POLY && pipW(tx, tz, FENCE_POLY)) };
              }) : null,
              bulbs4: (typeof S.glow !== 'undefined') ? { emis: S.glow.emis.filter(function(e){ return e.kind === 'bulb4'; }).length, pools: S.glow.pools.filter(function(p){ return p.key === 'bulb4'; }).length } : null,
              heroCount: v37HeroList('f').length + '/' + v37HeroList('m').length,
              opMini: { rot: !!document.getElementById('opRotBtn').classList.contains('on'), dup: !!document.getElementById('opDupBtn').classList.contains('on'), del: !!document.getElementById('opDelBtn').classList.contains('on'), deg: (document.getElementById('opRotDeg') || {}).textContent || '' },
              npcs: ROSTER.npcs.map(function(n){ return { key: n.key, name: n.name, h: +((n.height || 0)).toFixed(3), type: n.type, x: +n.root.position.x.toFixed(2), z: +n.root.position.z.toFixed(2) }; }),
              bubbleAnchors: (function(){ var o = {}; var keys = ['human', 'guest']; ROSTER.dogs.slice(0, 12).forEach(function(d){ keys.push(d.key); }); keys.forEach(function(k){ var a = bubbleAnchor(k); o[k] = a ? [+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2)] : null; }); return o; })(),
              leash: { visible: LEASH.visible, meshVisible: LEASH.mesh ? LEASH.mesh.visible : false, d: +V37LEASH.d.toFixed(3), max: +V37LEASH.max.toFixed(3), info: V37LEASH.info || null, target: V37LEASH.target || null, bpos: V37LEASH.bpos || null, hpos: V37LEASH.hpos || null, bone: V37LEASH.bone || null },
              props: OP_PROPS.length, gearDefaults: { autoRet: V37_AUTORET.on, txt: V37_TXT.size }
            };
          },
          /* v4 (2026-12-27) 오브제 3종 검수용 API */
          /* 1단계 대개편 · 방치 3축 자동 정산 + 복귀 선물 바구니 검수 훅 */
          v4idle: {
            settle: function(talk){ return v4AutoSettle(!!talk); },
            pending: function(){ return v4GiftPending(); },
            claim: function(){ return v4GiftTap(); },
            gift: function(){ return { shown: V4GIFT.shown, ready: V4GIFT.ready, x: V4GIFT.x, z: V4GIFT.z, inPick: P2.pick.indexOf(V4GIFT.hit) >= 0, label: (function(){ var l = v4Dom('v4giftlbl'); return l ? { hidden: l.hidden, text: l.textContent, transform: l.style.transform } : null; })(), hitR: V4GIFT.HIT_R, anim: V4GIFT.anim ? { t: V4GIFT.anim.t, seeds: V4GIFT.anim.seeds } : null, rect: v4GiftRect(), pill: (function(){ var c = v4Dom('v4giftpill'); return c ? { hidden: c.hidden, text: c.textContent } : null; })() }; },
            sfxLog: function(){ return { last: V4SFX.last, lastAt: V4SFX.lastAt, thunderAlt: V4SFX.thunderAlt, thunderAt: V4SFX.thunderAt, log: V4SFX.log.slice(-6), files: V4SFX.fileLog.slice(-8) }; },
            thunder: function(f){ return v4ThunderPlay(f !== false); },
            state: function(){ try { return { auto: (ST.data && ST.data.care && ST.data.care.auto) || null, bundle: (ST.data && ST.data.care && ST.data.care.bundle) || null, rewardedN: Object.keys((ST.data && ST.data.care && ST.data.care.rewarded) || {}).length, queue: (ST.data && ST.data.care && ST.data.care.queue || []).length }; } catch (e) { return null; } },
            ao: v4AOInfo,
            rooms: function(){ try { return Object.keys(ROSTER.kennels || {}); } catch (e) { return []; } },
            rewind: function(hours){ try { var c = ST.data && ST.data.care; if (!c) return false; c.auto = c.auto || { last: 0 }; c.auto.last = Date.now() - (hours || 1) * 3600000; if (typeof stSave === 'function') stSave(); return true; } catch (e) { return false; } },
            coins: function(){ try { return { coin: P2.coin, exp: P2.exp, level: P2.level }; } catch (e) { return null; } },
            clockTest: function(futureH){ try { var c = ST.data && ST.data.care; var f = Date.now() + (futureH || 25) * 3600000; c.walkLast = f; c.napLast = f; c.auto = c.auto || { last: 0 }; c.auto.last = f; if (c.walkedAt) c.walkedAt['d-001'] = f; var r = v4AutoSettle(false); var left = null; try { left = W3DCareMachine.careLeft(ST.data, 'walk', Date.now()); } catch (e1) {} return { walkLast: c.walkLast, now: Date.now(), clamped: c.walkLast <= Date.now() + 50, napLast: c.napLast, autoLast: c.auto.last, walkedAt: (c.walkedAt || {})['d-001'], careLeftWalk: left, res: r ? { coin: r.coin, exp: r.exp, hours: r.hours } : null }; } catch (e) { return { err: String(e && e.message || e) }; } }
          },
          v4prop: {
            gridBase: function(){ return v4GridBase(); },
            rel: function(k){ var pr = OP.props[k]; return pr ? v4RelDegOf(pr.rotDeg) : null; },
            relDisp: function(k){ var pr = OP.props[k]; return pr ? v4RelDisp(pr.rotDeg) : null; },
            degText: function(){ var e = document.getElementById('opRotDeg'); return e ? e.textContent : ''; },
            rotate: function(k, dir){ return v4PropRot(k, dir); },
            store: function(k){ return v4PropStore(k); },
            out: function(k){ return v4PropOut(k); },
            stored: function(){ return v4StoredList(); },
            findSpot: function(k){ return v4FindOutSpot(k); },
            entry: function(k){ var pr = OP.props[k]; return pr ? v4PropEntry(pr) : null; },
            localMap: function(){ return v4PropsLocalMap(); },
            shared: function(){ return V4PS.shared; },
            syncState: function(){ return { loaded: !!V4PS.loaded, sharedKeys: V4PS.shared ? Object.keys(V4PS.shared).length : 0, dirty: !!V4PS.dirty, pushBusy: !!V4PS.pushBusy, pullBusy: !!V4PS.pullBusy, lastPull: V4PS.lastPull, lastPush: V4PS.lastPush, timer: !!V4PS.timer }; },
            pull: function(force){ v4PropsPull(force !== false); return true; },
            push: function(){ if (V4PS.pushT){ clearTimeout(V4PS.pushT); V4PS.pushT = null; } v4PropsPush(); return true; },
            bar: function(){ var b = document.getElementById('v4propbar'); return b ? { on: b.classList.contains('on') && !b.hidden, hidden: !!b.hidden, name: (document.getElementById('v4propbar-name') || {}).textContent || '', sel: V4PROP.sel ? V4PROP.sel.key : null } : null; },
            drag: function(){ return OP.drag ? { key: OP.drag.key, id: OP.drag.id, sx: OP.drag.sx, sz: OP.drag.sz, valid: !!OP.drag.valid } : null; },
            press: function(){ return OP.pressKey ? { key: OP.pressKey, id: OP.pressId } : null; },
            shedHit: function(){ return !!V4SHED.hit; },
            shedInfo: function(){ return v4ShedInfo(); },
            flash: function(){ return { prop: V4FL.prop ? V4FL.prop.uuid : null, ring: !!(V4FL.ring && V4FL.ring.visible), raf: !!V4FL.raf }; },
            cancelDrag: function(){ return v4CancelDrag(); },
            openWarehouse: function(){ v4OpenWarehouse(); return true; },
            del: function(k){ return v4PropDelete(k); },
            deleted: function(){ var o = {}; for (var i = 0; i < OP_PROPS.length; i++){ var p = OP.props[OP_PROPS[i]]; if (p && p.deleted) o[p.key] = 1; } return o; },
            log: function(){ return V4PS.log; },
            outAnchor: function(){ return V4OUTSPOT.anchor; },
            outBase: function(){ return v4FixedOutBase(); },
            isAdmin: function(){ try { return !!(typeof adminAllowed === 'function' && adminAllowed()); } catch (e) { return false; } },
            donorText: function(k){ return v4PropDonorOf(k); },
            dropBad: function(k, x, z){ return v36DropBad(k, x, z); },
            tap: function(k){ return v4PropTap(k); },
            rot45: function(k){ var pr = OP.props[k]; return pr ? v4PropRot45(pr) : null; },
            editSel: function(){ return V4PROP.sel ? V4PROP.sel.key : null; },
            rotDragState: function(){ return { id: V37ROTDRAG.id, y0: V37ROTDRAG.y0, rot0: V37ROTDRAG.rot0, moved: !!V37ROTDRAG.moved }; }
          },
          v37TestBar: function(on){ return v37TestBarSetOpen(on === undefined ? !V36TEST.open : on); },
          v37PropInfo: function(key){ v37ShowPropInfo(key); return (document.getElementById('roomBar')||{}).innerText||''; },
          v37Pose: function(name){ v36BarPose(name || 'Idle'); return window.__v36barPose || null; },
          v37Anim: function(){ var h = S.human; var a = (h && h.actions) || {}; var cur = h && h.current; var nm = null; try { nm = cur ? (cur.getClip ? cur.getClip().name : (cur._clip && cur._clip.name)) : null; } catch (eA) {} return { pose: window.__v36barPose || null, current: nm, clips: Object.keys(a) }; },
          v37Gear: function(force){ var q = document.getElementById('gearPanel'); var on = (force === undefined) ? !(q && q.classList.contains('on')) : !!force; return v37SetGearPanel(on); },
          v37SetTime: v37SetTimeMode,
          v37ApplyHero: v37ApplyHero,
          vOutfits24: function(){ return v4Outfits24().map(function(o){ return { id: o.id, g: o.g, oid: o.oid, name: o.name, img: o.img }; }); },
          vCapeState: function(){ var e = null; if (VCAPE.group) VCAPE.group.traverse(function(o){ if (o.name === 'capeSheet' && o.material) e = { i: o.material.emissiveIntensity, hex: o.material.emissive.getHexString() }; }); var sp = VCAPE.spark; var nm = 0; if (VCAPE.group) VCAPE.group.traverse(function(o){ if (o.isMesh) nm++; }); return { on: VCAPE.on, attached: !!(VCAPE.group && VCAPE.group.parent), meshes: nm, spark: sp ? sp.n : 0, emissive: e, outfit: V37.outfit, gender: V37.gender }; },
          vCapeSet: function(on){ vCapeSet(on); return VCAPE.on; },
          vFlowers: { counts: v4FlowerCounts, add: function(sp){ return v4FlowerAdd(sp); }, place: function(sp){ return v4FlowerPlace(sp); }, clear: v4FlowerClear, restore: v4FlowersRestore, state: function(){ return { bag: v4FlowerBag(), placed: v4FlowerPlaced().map(function(r){ return { sp: r.sp, x: r.x, z: r.z, rot: r.rot }; }), max: V4FLW.MAX, rt: V4FLW.rt.length }; } },
          v37Vol: v37SetVol,
          v37TapWeed: function(i){ var ws = V37CRIT.weeds.filter(function(w){ return !w.pulled; }); if (ws[i || 0]) v37PullWeed(ws[i || 0], true); return ws.length; },
          v4weed: { list: function(){ return V37CRIT.weeds; }, at: v4WeedAt, go: v4WeedGo, props: function(){ return OP.props; }, regrow: v4WeedRegrow },
          v37CatchMouse: function(i){ var ms = V37CRIT.mice.filter(function(m){ return m && m.alive; }); if (ms[i || 0]){ v37CatchMouse(ms[i || 0], true); return true; } return false; },
          v37PlotAct: function(id, act){ for (var i = 0; i < P2.slots.length; i++) if (P2.slots[i].id === id){ v37DoPlotAct(P2.slots[i], act); return true; } return false; },
          v37ShowPlot: function(id){ for (var i = 0; i < P2.slots.length; i++) if (P2.slots[i].id === id){ v37ShowPlotPop(P2.slots[i]); return true; } return false; },
          v37GateToggle: v37GateToggle,
          v37OpDup: function(k){ return v37OpDup(OP.props[k]); },
          v37OpDel: function(k){ return v37OpDel(OP.props[k]); },
          v37RotShow: function(k, ms){ if (OP.props[k]) v36RotBtnShow(OP.props[k], ms || 2200); return !!OP.props[k]; },
          v37RotHide: function(){ try { v37RotHide(); } catch (e) {} return true; },
          v37RotTap: v36RotBtnTap,
          v37RotDrag: function(degT){ if (!V36ROT.pr) return null; V36ROT.pr.rotDeg = ((degT % 360) + 360) % 360; V36ROT.pr.mesh.rotation.y = deg(V36ROT.pr.rotDeg); v36SyncHit(V36ROT.pr); v36RotBtnPlace(V36ROT.pr); return V36ROT.pr.rotDeg; },
          v37Bark: function(kind){ return v37PlayBark(kind || 'dog_medium', true); },
          v37PetOutfit: v37PetOutfit,
          v37PetCycle: v37PetCycle,
          v37PetList: function(){ return { types: V37PETO.types, outfits: V37PETO.outfits, cur: V37PETO.cur }; },
          v37TapDogKey: function(key){ var d = null; ROSTER.npcs.forEach(function(n){ if (n.key === key) d = n; }); if (!d) ROSTER.dogs.forEach(function(x){ if (x.key === key) d = x; }); if (d) v37TapDog(d); return !!d; },
          v37SetAutoRet: function(on){ V37_AUTORET.on = on !== false; v37SyncGearUI(); return V37_AUTORET.on; },
          v37TapKennelId: function(id){ var k = ROSTER.kennels[id]; if (!k) return null; v35PickKennel(k); v37ShowBar(k, null); v49WalkToKennel(k); return (document.getElementById('roomBar') || {}).textContent || ''; },
          v37CloseTransient: v37CloseTransient,
          v36: function(){ return { windPatched: V36WIND.patched, labels: V36LBL.list.length, silReady: ROSTER.silReady, sharpReady: ROSTER.sharpReady, sharpN: ROSTER.sharpN, irochi: ROSTER.irochi, kennelDogs: ROSTER.dogs.filter(function(d){ return !d.npc; }).length, slots: P2.slots.length, beds: P2.beds.length, props: V36PROPS.length, layers: V36LBL.list.length, pos: v36PosPayload(), types: Object.keys(ROSTER.types).length }; },
          fullFitDist: fullFitDist,
          doors: function(){ return DOORS.map(function(d){ return { x: d.hx, z: d.hz, cur: +d.cur.toFixed(2), target: d.target, r: d.r, ang: Math.round(d.ang * 180 / Math.PI), dir: d.dir }; }); },
          navInfo: function(){ return { ready: NAV.ready, nx: NAV.nx, nz: NAV.nz, cell: NAV.cell, segs: COLL.segs.length }; },
          planRoute: function(fx, fz, tx, tz){ return planRoute(fx, fz, tx, tz); },
          navFree: function(x, z){ return navFree(x, z); },
          navReachable: function(x, z){ return navReachable(x, z); },
          dogCatchUp: dogCatchUp,
          // ---- v3.3 (2026-12-24 · 3단계) 온라인 API (검수·테스트용) ----
          net: {
            state: NET, st: ST,
            info: function(){
              return { authReady: NET.authReady, loggedIn: NET.loggedIn, user: NET.user, profile: NET.profile, isAdmin: NET.isAdmin, adminAllowed: adminAllowed(), attDays: NET.attDays,
                owned: NET.owned, catalog: NET.catalog.length, peers: Object.keys(NET.peers).length, msgs: NET.msgs.length, table3d: NET.table3d,
                level: P2.level, exp: P2.exp, coin: P2.coin };
            },
            login: netLogin, logout: netLogout, simulate: netSimulate,
            shopClick: shopClick, shopRender: shopRender, chatSend: chatSend, chatPoll: chatPoll,
            doWalk: doWalk, doNap: doNap, openAcct: openAcct, toggleShop: toggleShop, openShareCard: openShareCard,
            presSend: presSend, presPoll: presPoll, attMark: attMark,
            renderChat: renderChat, peerApply: peerApply, peers: peerInfo, dayKey: dayKey, stApplyAll: stApplyAll, renderAcct: renderAcct, renderMe: renderMe,
            syncSession: netSyncSession, refresh: netRefresh
          },
          phase2: P2, ward: WARD, coll: COLL,
          get info(){
            return {
              humanH: S.human.height, dogH: S.dog ? S.dog.height : 0,
              humanRawH: S.human.rawH, dogRawH: S.dog ? S.dog.rawH : 0, dogRawLen: S.dog ? S.dog.rawLen : 0,
              dogVisH: S.dog ? S.dog.height : 0, dogLen: S.dog ? S.dog.rawLen * S.dog.root.scale.x : 0, dogScale: S.dog ? S.dog.root.scale.x : 0,
              humanScale: S.human.root.scale.x, doorH: DOOR_H, m2w: M2W,
              humanAnims: Object.keys(S.human.actions), dogAnims: S.dog ? Object.keys(S.dog.actions) : [],
              rooms: S.objects.rooms.length, cages: S.objects.cages.length,
              sheds: S.objects.sheds.length, lamps: S.objects.lamps.length, windows: S.objects.windows.length,
              pools: S.glow.pools.length, emis: S.glow.emis.length, points: S.glow.points.length,
              coord: CO, time: S.time, view: S.viewKey, fit: S.fitRef,
              dogRatio: S.dog ? (S.dog.height / S.human.height) : 0,
              tapTarget: S.tapTarget, tapActive: !!S.tapActive,
              humanPos: S.human ? [S.human.root.position.x, S.human.root.position.z] : null,
              dogPos: S.dog ? [S.dog.root.position.x, S.dog.root.position.z] : null,
              humanYaw: S.human ? S.human.root.rotation.y : null,
              coins: P2.coin, exp: P2.exp,
              slots: P2.slots.length,
              slotStages: P2.slots.reduce(function(a, s){ a[s.stage] = (a[s.stage] || 0) + 1; return a; }, {}),
              alivePoops: P2.poops.filter(function(p){ return p.alive; }).length,
              dogKeys: S.dogs ? S.dogs.map(function(d){ return d.key; }) : [],
              dogTricks: S.dogs ? S.dogs.map(function(d){ return d.trick ? d.trick.name : null; }) : [],
              collSegs: COLL.segs.length,
              bubbles: P2.bubbles.length,
              followActive: !!S.followActive,
              mouthY: HUMAN_MOUTH_Y, rotLock: ROTLOCK.on, operator: OP.on, bypass: !!S.bypass,
              crumbs: S.crumbs ? S.crumbs.length : 0, dogCatchUp: !!(S.dog && S.dog.catchUp),
              humanR: COLL.R, dogR: COLL.Rdog, winPlan: S.objects.windowPlan ? 1 : 0,
              target: S.controls ? [S.controls.target.x, S.controls.target.y, S.controls.target.z] : null
            };
          }
        };
        try { v52Init(); } catch (eV52) {}   // v52: 실내 출입 (사무실 · 쪼꼬미방 · 꼬물이방 · 고양이방)
        try { window.V4SEASON.particles(S.scene, V4Q.tier === 'low', 1 / Math.tan(S.camera.fov * Math.PI / 360)); window.V4SEASON.on(v4SeasonApply); } catch (eSea) {}
        try { window.V4PLOD.init({ scene: S.scene, slots: function(){ return P2.slots; }, camera: function(){ return S.camera; }, target: function(){ return S.controls.target; }, low: function(){ return V4Q.tier === 'low'; }, height: function(){ return v4LayoutSize().h || window.innerHeight; } }); } catch (ePo) {}   // 작물 가볍게 (js/plants-lod.js)
        try { v4OutInit(); } catch (eOt) {}   // 판 바깥 걷기 (js/outside.js)
        try { v4TodayInit(); } catch (eTd) {}   // 오늘의 볼거리 (js/today.js)
        try { v4BatchStill(); } catch (eBt) {}   // 12-30: 문·유리·흐려지는 벽을 뺀 건물을 재질별로 묶는다
        window.__ready = true;
        try { v4TrialReady(); } catch (eTr) {}   // v4Trial
        postReady();   // 2026-12-25: embed 부모에게 준비 완료 알림
        try { v4RestoreState(); } catch (eRes) {}   // v4.11: 백그라운드 복귀(숨김 중 탭 재시작) 때만 복원 · 콜드 스타트는 저장본이 없어 기본 뷰(setCamera home)로 시작
      });
    }).catch(function(err){
      console.error('3D world failed', err);
      loadingEl.classList.add('error');
      document.getElementById('loading-label').textContent = '디오라마를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.';
      setStep(String(err && err.message || err));
      window.__world = { ready: false, error: String(err && err.message || err) };
      window.__ready = true;
      postReady();
    });

    // 2026-12-26: 회전·리사이즈·전체화면 진입/해제·주소창 변화 때 캔버스·카메라 aspect·하단 바 위치 재계산(지연 재시도 포함)
    window.addEventListener('resize', function(){ v37ResizeSoon(); });
    window.addEventListener('orientationchange', function(){ v37ResizeSoon(); setTimeout(v37ResizeSoon, 140); });
    window.addEventListener('fullscreenchange', function(){ v37ResizeSoon(); });
    document.addEventListener('webkitfullscreenchange', function(){ v37ResizeSoon(); });
    window.addEventListener('pageshow', function(){ setTimeout(v37ResizeSoon, 60); });
    try { if (window.visualViewport) window.visualViewport.addEventListener('resize', function(){ v37ResizeSoon(); }); } catch (eVV) {}

    document.getElementById('btn-time').addEventListener('click', function(){
      if (typeof cycleTime === 'function') cycleTime();   // v3.5: 실시간 → 낮 고정 → 밤 고정 → 실시간
      else if (window.__world && window.__world.toggleTime) window.__world.toggleTime();
    });
    document.getElementById('btn-walk').addEventListener('click', function(){ setMode('Walk'); });
    document.getElementById('btn-idle').addEventListener('click', function(){ setMode('Idle'); });
    document.getElementById('btn-stroll').addEventListener('click', toggleStroll);
    initOperator();   // v3.2: 운영자 길게 누르기·두 번 탭
    document.getElementById('btn-rotlock').addEventListener('click', toggleRotLock);
    document.getElementById('btn-operator').addEventListener('click', function(){ setOperator(!OP.on); });
    try { document.getElementById('btn-freecam').addEventListener('click', function(){ toggleFreeCam(); }); } catch (eFc) {}
    try { var rb0 = document.getElementById('opRotBtn'); if (rb0){ rb0.addEventListener('pointerdown', function(e){ e.stopPropagation(); }); rb0.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V37ROTDRAG && (performance.now() - (V37ROTDRAG.suppressT || 0)) < 400) return; v36RotBtnTap(); }); } } catch (eRb0) {}
    document.getElementById('btn-copy-coords').addEventListener('click', function(){ copyCoords(); });
    document.getElementById('btn-op-reset').addEventListener('click', function(){ opResetDefaults(); });

    // 2026-12-25: embed 브릿지 — 부모 홈페이지(같은 출처)에서 오는 명령
    if (EMBED){
      window.addEventListener('message', function(ev){
        try {
          if (ev.origin !== location.origin) return;
          if (window.parent !== window && ev.source !== window.parent) return;
          var d = ev.data || {}, t = d.t;
          if (t === 'w3d:ping'){ postReady(); return; }
          if (t === 'w3d:resize'){ try { v37ResizeSoon(); } catch (eRz) {} return; }   // 2026-12-26: 부모 전체화면(가로 회전)·크기 변경 즉시 반영
          if (t === 'w3d:getPos'){ try { parentPost(v36PosPayload()); } catch (eG) {} return; }
          if (!window.__world || !window.__world.ready) return;
          if (t === 'w3d:zoom') zoomBy(d.dir > 0 ? 0.80 : 1.25);
          else if (t === 'w3d:vol') setBgmVol(d.v);   // v3.4 (#16): OST 알약 볼륨 %
          else if (t === 'w3d:gotoDog') gotoKennelDog(d);   // v3.4: 산책 기다리는 아이 칩 → 견사 앞으로 이동
          else if (t === 'w3d:bgm') setBgm(!!d.on);
          else if (t === 'w3d:time') window.__world.toggleTime();
          else if (t === 'w3d:walk') doWalk();
          else if (t === 'w3d:nap') doNap();
          else if (t === 'w3d:stroll') toggleStroll();
          else if (t === 'w3d:resetView') window.__world.resetView();
          else if (t === 'w3d:rotlock') setRotLock(!!d.on);
          else if (t === 'w3d:ward') w3dApplyWard(d.ward);
          else if (t === 'w3d:profile') w3dReloadProfile();
          else if (t === 'w3d:auth') w3dAuthChanged();
          else if (t === 'w3d:operator') setOperator(!!d.on);
          else if (t === 'w3d:chatSend') w3dChatSend(d.text);
          else if (t === 'w3d:gearToggle'){ var gp0 = document.getElementById('gearPanel'); v37SetGearPanel(!(gp0 && gp0.classList.contains('on'))); }
          else if (t === 'w3d:gear') v37SetGearPanel(!!d.on);
        } catch (e) {}
      });
    }
  }
