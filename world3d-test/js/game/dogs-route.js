/* world3d · js/game/dogs-route.js — 복도·경로 계산 (dogs.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v49CorrZ(x){ return V49CORR.z0 + (x - V49CORR.x0) * V49CORR.m; }
  function v49InCorridor(x, z){
    return x >= V49CORR.xMin && x <= 7.32 && Math.abs(z - v49CorrZ(x)) <= 0.34;
  }
  function v49CollR(x, z, R){
    var base = R || COLL.R;
    if (typeof v52Narrow === 'function' && v52Narrow(x, z)) return Math.min(base, V52_NARROW_R);   // v52: 사무실동 실내·문 통로는 좁은 반지름
    if (V4PK.k && v4InKennelNarrow(V4PK.k, x, z)) return Math.min(base, V49CORR.rIn);   // 6차 패치: 똥 치우러 들어간 그 견사 안
    if ((V4KW.k && v4InKennelNarrow(V4KW.k, x, z)) || (V4KW.from && v4InKennelNarrow(V4KW.from, x, z))) return Math.min(base, V49CORR.rIn);   // 11차 ⑥: 바닥을 톡 해서 들어간(나오는) 그 견사 안
    return v49InCorridor(x, z) ? Math.min(base, V49CORR.rIn) : base;
  }
  function v49KennelStand(k){ return k.room52 ? { x: V52.rooms[k.room52].inSpot.x, z: V52.rooms[k.room52].inSpot.z } : { x: k.cx, z: v49CorrZ(k.cx) }; }   // 12차 ①: 실내 방은 방 안 도착 자리
  function v49MouthOut(){   // 복도 동쪽 출구 바깥 — 실제로 걸어 다닐 수 있는(도달 가능) 첫 자리
    for (var x = 6.95; x <= 8.4; x += 0.05){
      var z = v49CorrZ(x);
      if (NAV.ready ? navReachable(x, z) : navFree(x, z)) return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
    }
    var np = (NAV.ready && typeof navNearestFree === 'function') ? navNearestFree(7.4, v49CorrZ(7.4), 30, true) : -1;
    if (np >= 0){ var c = navCellXZ(np); return { x: c.x, z: c.z }; }
    return { x: 7.4, z: v49CorrZ(7.4) };
  }
  function v49CorridorLeg(fromX, toX){
    var a = Math.max(V49CORR.xMin, Math.min(V49CORR.xMax, fromX));
    var b = Math.max(V49CORR.xMin, Math.min(V49CORR.xMax, toX));
    var out = [], n = Math.max(1, Math.ceil(Math.abs(b - a) / 1.0)), i;
    for (i = 0; i <= n; i++){
      var x = a + (b - a) * (i / n);
      out.push({ x: Math.round(x * 1000) / 1000, z: Math.round(v49CorrZ(x) * 1000) / 1000 });
    }
    return out;
  }
  function v49WestOut(){ return { x: -8.72, z: Math.round(v49CorrZ(-8.72) * 100) / 100 }; }
  function v49MidOut(){ return { x: V49_MID_X, z: Math.round(v49CorrZ(V49_MID_X) * 100) / 100 }; }
  function v49SideOf(k){
    var cx = (k && isFinite(k.cx)) ? Number(k.cx) : 0;
    var dMid = Math.abs(cx - V49_MID_X);
    var dW = Math.abs(cx - V49CORR.xMin), dE = Math.abs(cx - V49CORR.xMouth);
    if (dW + V49_END_MARGIN < dMid && dW <= dE){              // 왼쪽 끝이 충분히 가깝다
      if (!MOVE_ON) return 'w';
      var _wa = v49ApproachOf('w');                          // 3차 모션: 서쪽 틈은 담으로 막힌 자리(가장 가까운 길이 담 밖) → 중앙 입구로 (담 모서리에 끼임 0)
      return (FENCE_POLY && pipW(_wa.x, _wa.z, FENCE_POLY)) ? 'w' : 'm';
    }
    if (dE + V49_END_MARGIN < dMid && dE < dW) return 'e';    // 오른쪽 끝이 충분히 가깝다
    return 'm';                                                // 기본 = 중앙 메인 입구
  }
  function v49ApproachOf(side){
    var wo = (side === 'w') ? v49WestOut() : (side === 'm') ? v49MidOut() : v49MouthOut();
    if (!NAV.ready) return wo;
    var idx = navNearestFree(wo.x, wo.z, 80, true);
    if (idx < 0) return wo;
    var c = navCellXZ(idx);
    return { x: c.x, z: c.z };
  }
  function v49PathLen(pts){ var L = 0; for (var i = 0; i < (pts || []).length - 1; i++) L += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z); return L; }
  function v49YardStart(){ return { x: 5.35, z: 0.15 }; }   // 산책 출발/도착 — 코스 북동쪽(출구 가깝고 넓은 운동장)
  function v49PlanToMouth(fx, fz){
    var mo = v49MouthOut();
    var r = NAV.ready ? planRoute(fx, fz, mo.x, mo.z) : null;
    if (!r || !r.length) r = [{ x: mo.x, z: mo.z }];
    return { route: r, mouth: mo };
  }
  // 현재 위치 → (운동장 A*) → 입구 → 통로 중심선 → 견사 앞
  function v49BuildRouteTo(k, fx, fz, side){
    if (side === 'e'){
      var pm = v49PlanToMouth(fx, fz);
      return pm.route.concat(v49CorridorLeg(V49CORR.xMouth, k.cx));
    }
    var wo = (side === 'w') ? v49WestOut() : v49MidOut(), ap = v49ApproachOf(side);
    var r = NAV.ready ? planRoute(fx, fz, ap.x, ap.z) : null;
    if (!r || !r.length) r = [{ x: ap.x, z: ap.z }];
    var lastP = r[r.length - 1];
    if (Math.hypot(lastP.x - wo.x, lastP.z - wo.z) > 0.05) r = r.concat([wo]);
    return r.concat(v49CorridorLeg(side === 'w' ? V49CORR.xMin : V49_MID_X, k.cx));
  }
  function v49RouteToKennelFrom(k, fx, fz, forceSide){
    if (v49InCorridor(fx, fz)) return v49CorridorLeg(fx, k.cx);
    if (forceSide) return v49BuildRouteTo(k, fx, fz, forceSide);
    var rm = v49BuildRouteTo(k, fx, fz, 'm'), lm = v49PathLen(rm);
    var s0 = v49SideOf(k);
    if (s0 === 'm') return rm;
    var re = v49BuildRouteTo(k, fx, fz, s0), le = v49PathLen(re);
    return (le + V49_END_WIN < lm) ? re : rm;   // 양끝은 실제 경로가 확실히 짧을 때만
  }
  function v49RouteToKennel(k){
    var H0 = S.human ? S.human.root.position : { x: 0, z: 0 };
    return v49RouteToKennelFrom(k, H0.x, H0.z);
  }
  // 견사 앞 → 통로 중심선 → 입구 → (운동장 A*) → 산책 시작 자리
  function v49BuildRouteFrom(k, side, ys){
    if (side === 'e'){
      var mo = v49MouthOut();
      var leg = v49CorridorLeg(k.cx, V49CORR.xMouth);
      var yard = NAV.ready ? planRoute(mo.x, mo.z, ys.x, ys.z) : null;
      if (!yard || !yard.length) yard = [{ x: ys.x, z: ys.z }];
      return leg.concat([mo], yard);   // 통로 출구(mo)를 꼭 지나야 한다 · 빼면 벽을 가로지른다
    }
    var legM = v49CorridorLeg(k.cx, side === 'w' ? V49CORR.xMin : V49_MID_X);
    var woM = (side === 'w') ? v49WestOut() : v49MidOut(), apM = v49ApproachOf(side);
    var yardM = NAV.ready ? planRoute(apM.x, apM.z, ys.x, ys.z) : null;
    if (!yardM || !yardM.length) yardM = [{ x: ys.x, z: ys.z }];
    return legM.concat([woM, apM], yardM);   // apM 을 빼면 통로에서 곧장 가로질러 견사 벽을 뚫는다
  }
  /* 3차 모션: 구역 동선이 정해졌으면 통로 출구 바로 앞까지만 '나가기'로 걷고, 거기서부터 천천히 함께 산책한다 */
  function v4KenDoorStep(k){   // 문 중심에서 문 밖으로 한 걸음 (문 두께·벽 모서리로 옆으로 새지 않게)
    try {
      var dx = k.doorX - k.inX, dz = k.doorZ - k.inZ, l = Math.hypot(dx, dz) || 1;
      return { x: k.doorX + dx / l * 0.22, z: k.doorZ + dz / l * 0.22 };
    } catch (e) { return { x: k.doorX, z: k.doorZ }; }
  }
  function v4RouteOutTo(k){
    if (k.room52) return v52EscOut(k);   // 12차 ①
    if (!V4ROUTE.on) return v49RouteFromKennel(k);
    var side = 'm', s0 = v49SideOf(k), g = V49_LOOP.pts[0];
    if (s0 !== 'm' && v49PathLen(v49BuildRouteFrom(k, s0, g)) + V49_END_WIN < v49PathLen(v49BuildRouteFrom(k, 'm', g))) side = s0;
    return v49BuildRouteFrom(k, side, v49ApproachOf(side));
  }
  function v49RouteFromKennel(k, forceSide){
    var ys = v49YardStart();
    if (k.room52) return v52EscLeg(S.human.root.position, ys);   // 12차 ①: 방에서 사람이 걸어 나오는 길
    if (forceSide) return v49BuildRouteFrom(k, forceSide, ys);
    var rm = v49BuildRouteFrom(k, 'm', ys), lm = v49PathLen(rm);
    var s0 = v49SideOf(k);
    if (s0 === 'm') return rm;
    var re = v49BuildRouteFrom(k, s0, ys), le = v49PathLen(re);
    return (le + V49_END_WIN < lm) ? re : rm;
  }
  // 사람: 경유점 배열로 바로 걷기 (startTapWalk 의 커스텀 경로 판)
  function v49StartRoute(pts, noMode){
    if (!S.human || !pts || !pts.length) return null;
    if (S.strolling) stopStroll(true);
    if (MOVE_ON) v4WorkCancel();
    S.tapRoute = pts; S.tapRi = 0;
    S.tapGoal = pts[pts.length - 1];
    S.tapTarget = pts[0];
    S.tapActive = true; S.tapHumanSpd = 0; S.tapDogSpd = 0;
    S.stuck = null; S.bypass = false; S.blockT = 0; S.unstuck = null;
    if (!noMode){ S.mode = 'Walk'; updateUI(); }
    return pts;
  }
  function v49WalkToKennel(k){   // 견사 탭 → 통로 코스로 걸어간다 (산책 시작 아님)
    if (!k || v4EscortCatOut()) return null; v4EscortCancelEarly('visit'); if (v52EscWaiting()) v52EscCancel(); v49StartRoute(v49RouteToKennel(k), true); return v49KennelStand(k);
  }
  function v4WalkRewardFinish(k, guestName, walkId){   // 산책 완료 보상 — 완료 1회당 +2 코인/+2 경험치 · 50/100/200/300회 마일스톤 (쿨타임 없음)
    var C0 = w3dCareExt(); if (C0) return C0.walkReward(k, guestName, walkId);
    try {
      if (!ST.data) stLoadLocal();
      var nm = guestName || ((k && k.names && k.names[0]) ? k.names[0] : '아이');
      var c = ST.data.care;
      c.walkUsed = (c.walkUsed || 0) + 1; c.walkLast = Date.now(); c.walks = (c.walks || 0) + 1;
      try { stSave(); } catch (e1) {}
      try { netAward(2, 2); } catch (e2) {}
      V4WALK.rewarded++;
      V4WALK.lastReward = { granted: true, coin: 2, exp: 2, walks: c.walks, at: Date.now() };
      toast('산책 완료! ' + nm + '랑 산책 · ' + v4WonTx(2) + ' · 경험치 +2' + v4WalkSeedTx());
      var n = c.walks;
      if (CARE.milestones.indexOf(n) >= 0 && (c.shared || []).indexOf(n) < 0){ c.shared = (c.shared || []).concat([n]); stSave(); openShareCard(n, true); }
      return V4WALK.lastReward;
    } catch (eW) { return null; }
  }
