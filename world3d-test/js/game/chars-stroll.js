/* world3d · js/game/characters.js → js/game/chars-stroll.js — 산책 경로·위치 (characters.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v49Chaikin(pts, iter){
    var p = pts.slice();
    for (var k = 0; k < iter; k++){
      var q = [];
      for (var i = 0; i < p.length; i++){
        var a = p[i], b = p[(i + 1) % p.length];
        q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      p = q;
    }
    return p;
  }
  function initStrollPath(){
    var sm = v49Chaikin(V49_LOOP_BASE, 1), pts = [], i;
    for (i = 0; i < sm.length; i++){
      if (NAV.ready && !navReachable(sm[i][0], sm[i][1])) continue;   // 지도·울타리 변화에도 막힌 자리는 코스에서 뺀다
      pts.push({ x: sm[i][0], z: sm[i][1] });
    }
    if (pts.length < 4){
      pts = [{ x: 1.2, z: -0.4 }, { x: 5.2, z: -0.4 }, { x: 5.4, z: 1.6 }, { x: 2.8, z: 2.4 }, { x: 1.2, z: 1.4 }];
    }
    var cum = [0], total = 0;
    for (i = 0; i < pts.length; i++){
      var a = pts[i], b = pts[(i + 1) % pts.length];
      total += Math.hypot(b.x - a.x, b.z - a.z);
      cum.push(total);
    }
    V49_LOOP.pts = pts; V49_LOOP.cum = cum; V49_LOOP.len = Math.max(0.5, total);
    PATH = V49_LOOP; PATH_LEN = V49_LOOP.len;
    S.strollDist = 0; S.strollBlend = 0; S.strollEver = false;
  }
  function v49LoopNearestS(x, z){
    var pts = V49_LOOP.pts, n = pts.length; if (!n) return 0;
    var best = 0, bd = 1e9;
    for (var i = 0; i < n; i++){
      var a = pts[i], b = pts[(i + 1) % n];
      var dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
      var t = ((x - a.x) * dx + (z - a.z) * dz) / L2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      var px = a.x + dx * t, pz = a.z + dz * t;
      var dd = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dd < bd){ bd = dd; best = V49_LOOP.cum[i] + Math.sqrt(L2) * t; }
    }
    return best;
  }
  function v49LoopPos(s, out){
    var pts = V49_LOOP.pts, n = pts.length, len = V49_LOOP.len || 1;
    s = ((s % len) + len) % len;
    var i = 0;
    while (i < n - 1 && V49_LOOP.cum[i + 1] <= s) i++;
    var a = pts[i], b = pts[(i + 1) % n];
    var segL = (V49_LOOP.cum[i + 1] - V49_LOOP.cum[i]) || 1e-6;
    var t = (s - V49_LOOP.cum[i]) / segL;
    out.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t);
  }
  function pathPos(s, out){ v49LoopPos(s, out); }
  function placeOnPath(ch, dist, lane, ahead, blend){
    pathPos(dist, _p1);
    pathPos(dist + 0.06, _p2);
    _tan.subVectors(_p2, _p1); _tan.y = 0;
    if (_tan.lengthSq() < 1e-10) _tan.set(1, 0, 0);
    _tan.normalize();
    var nx = _tan.z, nz = -_tan.x;
    var tx = _p1.x + nx * lane + _tan.x * ahead;
    var tz = _p1.z + nz * lane + _tan.z * ahead;
    var targetYaw = Math.atan2(_tan.x, _tan.z);
    if (blend < 1 && ch.blendFrom) {
      var bp = ch.blendFrom;
      var d = targetYaw - bp.yaw;
      d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ch.root.position.set(bp.x + (tx - bp.x) * blend, 0.03, bp.z + (tz - bp.z) * blend);
      ch.root.rotation.y = bp.yaw + d * blend;
    } else {
      ch.root.position.set(tx, 0.03, tz);
      ch.root.rotation.y = targetYaw;
    }
  }
  function updateStroll(dt){
    if (MOVE_ON) return updateStrollMv(dt);   // 1단계 코어: transform 쓰기는 Movement.tick 한 곳만
    var gd0 = (typeof ESCORT !== 'undefined' && ESCORT.phase === 'stroll' && ESCORT.guest) ? ESCORT.guest : null;
    if (S.strollPaused){   // v4 QA Q9(12-28): 공동 작업 detour 중에도 동행견이 사람을 따라 걷는다 (제자리 멈춤·끌림 0)
      if (gd0 && gd0.root && gd0.ready && S.human){
        var Hh0 = S.human.root;
        var fx0 = Hh0.position.x - Math.sin(Hh0.rotation.y) * 0.42 + Math.cos(Hh0.rotation.y) * 0.14;
        var fz0 = Hh0.position.z - Math.cos(Hh0.rotation.y) * 0.42 - Math.sin(Hh0.rotation.y) * 0.14;
        var ddx0 = fx0 - gd0.root.position.x, ddz0 = fz0 - gd0.root.position.z, dd0 = Math.hypot(ddx0, ddz0), mv0 = false;
        if (dd0 > 0.05){
          var st0 = Math.min(dd0, Math.max(0.55, dd0 * 3.4) * dt);
          gd0.root.position.x += ddx0 / dd0 * st0; gd0.root.position.z += ddz0 / dd0 * st0;
          gd0.root.rotation.y = Math.atan2(ddx0, ddz0); mv0 = st0 > 0.02 * dt;
        }
        gd0.root.position.y = 0;
        v35GuestAnim(gd0, mv0 || dd0 > 0.08, dt);
      }
      return;
    }
    S.strollDist += (V49_LOOP.speed || 0.55) * dt;
    S.strollBlend = Math.min(1, S.strollBlend + dt / 0.55);
    var k = S.strollBlend, e = k * k * (3 - 2 * k);
    var lane = V49_LOOP.lane || 0.20;
    placeOnPath(S.human, S.strollDist, lane, 0.0, e);
    // 동행 강아지(견사에서 데려온 아이) 또는 백구가 같은 길을 나란히 걷는다
    var gd = gd0;
    if (gd && gd.root){
      var _gx0 = gd.root.position.x, _gz0 = gd.root.position.z;
      gd.blendFrom = gd.blendFrom || { x: _gx0, z: _gz0, yaw: gd.root.rotation.y };
      placeOnPath(gd, S.strollDist, -lane, 0.22, e); gd.root.position.y = 0;   // v4.16 (48번): y=0 접지
      /* v4 QA Q9(12-28): 실제 이동 거리로 Walk/Idle 판정·재생 속도 동기화 — 가만히 서서 끌리거나 발이 미끄러지지 않게 */
      var _gspd = dt > 1e-4 ? Math.hypot(gd.root.position.x - _gx0, gd.root.position.z - _gz0) / dt : 0;
      v35GuestAnim(gd, _gspd > 0.08, dt);
      if (gd.actions && gd.actions['Walk']){
        try { gd.actions['Walk'].setEffectiveTimeScale(Math.max(0.75, Math.min(2.4, _gspd / 0.44))); } catch (eTs0) {}
      }
    }
    S.edgeDog = gd || null;
    // v4 QA Q14(12-28): 산책 말풍선 — v24.7/v24.8 원래 규칙 복원: 20~35초에 1회 · 표시 3.2~3.8초 (기존 5.4초마다 3초는 너무 잦음)
    if (gd && gd.ready && typeof showBubble === 'function'){
      if (S._bubT == null) S._bubT = 0;
      if (S._bubGap == null) S._bubGap = V4_BUB_GAP.next();
      S._bubT += dt;
      if (S._bubT >= S._bubGap){
        S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        var _len = V49_LOOP.len || 1, _sd = ((S.strollDist % _len) + _len) % _len;
        try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(_sd / _len), V4_BUB_GAP.dur(), 'happy'); } catch (eBubW) {}
      }
    }
  }
