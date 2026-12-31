/* world3d · js/game/rooms-route.js — 울타리 길·견사 칸 이동 경로 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
