/* world3d · js/game/props-walk.js — 탭 이동·따라가기 (props.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4TapFxTex(ring){
    var c = cvs(64, 64), g = c.g, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    (ring ? [[0, 0], [0.62, 0.10], [0.82, 1], [0.90, 0.75], [1, 0]] : [[0, 0.95], [0.45, 0.6], [1, 0]]).forEach(function(s){ r.addColorStop(s[0], 'rgba(255,255,255,' + s[1] + ')'); });
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c.c);
  }
  function v4TapFxInit(){
    var ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: v4TapFxTex(true), color: '#fff3d2', transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2;
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V4TFX.N * 3), 3));
    var puffs = new THREE.Points(pg, new THREE.PointsMaterial({ map: v4TapFxTex(false), color: '#f6e8c8', size: 0.2, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false }));
    puffs.renderOrder = 3;
    [ring, puffs].forEach(function(o){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.visible = false; S.scene.add(o); });
    V4TFX.ring = ring; V4TFX.puffs = puffs;
  }
  function v4TapFxAt(x, z){
    if (!V4TFX.ring) v4TapFxInit();
    V4TFX.x = x; V4TFX.z = z; V4TFX.t = 0; V4TFX.active = true; V4TFX.count++;
    V4TFX.ring.position.set(x, 0.034, z); V4TFX.puffs.position.set(x, 0, z);
    V4TFX.ring.visible = V4TFX.puffs.visible = true;
    v4TapFxTick(0);
  }
  function v4TapFxTick(dt){
    if (!V4TFX.active) return;
    V4TFX.t += dt;
    var k = Math.min(1, V4TFX.t / V4TFX.dur), e = 1 - (1 - k) * (1 - k), p = V4TFX.puffs.geometry.attributes.position;
    V4TFX.ring.scale.setScalar(0.16 + 0.56 * e); V4TFX.ring.material.opacity = 0.62 * (1 - k * k);
    for (var i = 0; i < V4TFX.N; i++){
      var a = i / V4TFX.N * Math.PI * 2 + V4TFX.count * 0.7, r = (0.06 + 0.17 * e) * (i % 2 ? 1 : 0.78);
      p.setXYZ(i, Math.cos(a) * r, 0.05 + (i % 2 ? 0.08 : 0.12) * e, Math.sin(a) * r);
    }
    p.needsUpdate = true;
    /* Points 크기는 카메라 화각을 반영하지 않음 → 이 게임의 좁은 화각(9°)만큼 보정해야 월드 크기(0.13~0.25 wu)로 보인다 */
    V4TFX.puffs.material.size = (0.13 + 0.12 * e) / Math.tan(S.camera.fov * Math.PI / 360); V4TFX.puffs.material.opacity = 0.72 * (1 - k * k);
    if (k >= 1){ V4TFX.active = false; V4TFX.ring.visible = V4TFX.puffs.visible = false; }
  }
  function initTapWalk(){
    var el = S.renderer.domElement;
    el.addEventListener('pointerdown', function(e){
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (_tap.id !== null) { _tap.multi = true; return; }
      _tap.id = e.pointerId; _tap.x = e.clientX; _tap.y = e.clientY; _tap.t = performance.now(); _tap.moved = false; _tap.multi = false;
    });
    el.addEventListener('pointermove', function(e){
      if (_tap.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - _tap.x, e.clientY - _tap.y) > 8) _tap.moved = true;   // v4: 롱프레스 취소 기준(8px)과 통일
    });
    function endPointer(e){
      if (_tap.id !== e.pointerId) return;
      if (OP && OP.blockTapId === e.pointerId){ OP.blockTapId = null; _tap.id = null; _tap.moved = false; _tap.multi = false; return; }   // v3.2: 운영자 조작(길게 누르기·두 번 탭)은 바닥 탭 이동으로 넘기지 않는다
      var dtms = performance.now() - _tap.t;
      var isTap = !_tap.moved && !_tap.multi && dtms < 800;   // 길게 눌러도 9px 미만이면 탭 — 드래그(회전·이동·줌)만 제외
      _tap.id = null; _tap.moved = false; _tap.multi = false;
      if (!isTap || !S.ready || !S.human) return;
      if (v4ShareBusy()) return;   // 작물 먹이는 중에는 빈 곳·다른 아이 톡 무시
      try { v4GardenRunStop(); } catch (eGrs) {}   // 화면을 톡 하면 이어서 수확·심기 멈춤
      if (P2.ready && pickInteractive(e.clientX, e.clientY)) return;   // v3.1: 밭·똥·강아지 탭 상호작용
      try { v37CloseTransient(); } catch (eTr) {}   // v3.8 (#71/#70): 빈 땅 탭 → ↻·통합바·팝업 즉시 숨김
      var gp = screenToGround(e.clientX, e.clientY);
      if (gp){ var tw = startTapWalk(gp.x, gp.z); if (tw){ try { v4TapFxAt(isFinite(tw.x) ? tw.x : gp.x, isFinite(tw.z) ? tw.z : gp.z); } catch (eTfx) {} } }   // 9차 ⑤: 실제로 걸어가기 시작했을 때만
    }
    el.addEventListener('pointerup', endPointer);
    /* v4 (2026-12-27): 손가락·마우스를 DOM(미니 액션 바 버튼 등) 위에서 떼도 탭 상태가 끼지 않게 */
    try { window.addEventListener('pointerup', endPointer, true); } catch (eWUp) {}
    el.addEventListener('pointercancel', function(e){ if (_tap.id === e.pointerId) { _tap.id = null; _tap.moved = false; _tap.multi = false; } });
  }
  function v36InRiver(x, z){
    if (!RIV36 && L && L.river && L.river.polygon) RIV36 = L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; });
    return !!(RIV36 && pipW(x, z, RIV36));
  }
  function startTapWalk(x, z, noMode){
    if (!S.human || !CO) return null;
    // 새 목적지(다른 곳 톡)면 이전 목적지의 밭 도착 대기(안내·실행)를 버린다 — 같은 목적지 재경로(끼임 탈출·우회)는 유지
    var _pg = S.tapGoal, _sameDest = !!(_pg && Math.hypot(_pg.x - x, _pg.z - z) < 0.3);
    if (!_sameDest){ S.pendingPlot = null; S.pendingPlotLook = null; S.pendingMouse = null; }   // 2027-01-02: 다른 곳으로 가면 들쥐 추적 대기도 버림(얼음 방지)
    // v4.20 (101935): 산책 중 바닥 탭 = 먹통 0 — 산책을 끊지 않고 강아지와 같이 걸어갔다가 다시 산책으로 복귀
    if (S.strolling && !S._v4NoDetour && !(typeof V4DETOUR !== 'undefined' && V4DETOUR.active && S.strollPaused)){
      try { return v4StrollDetourGo('walk', null, x, z); } catch (eDt) {}
    }
    /* 1단계 코어(2026-12-29): detour 중 맵 탭 = 작업 중이면 보상 없이 취소한 뒤 탭 지점으로 다시 걷기 (확정 규칙) */
    if (typeof V4DETOUR !== 'undefined' && V4DETOUR.active && S.strollPaused && !S._v4NoDetour){   // 5차 패치: ?move=0 에서도 두 번째 탭 = 목적지 교체 (산책이 끊기지 않게)
      if (V4DETOUR.phase === 'work'){ try { v4DetourCancelWork(); } catch (eCw) {} }
      try { return v4StrollDetourGo('walk', null, x, z); } catch (eDt2) {}
    }
    if (typeof v4HardBusy === 'function' && !S._arriving && !S._v4NoDetour && v4HardBusy() && !v4EscortActive()) return null;   // 산책·에스코트 중에도 이동 허용 (에스코트는 끊지 않음)
    if (MOVE_ON && !S._arriving && v4WorkCancel()) toast('하던 일을 멈췄어요');   // 3차 모션: 작업 중 이동 = 보상 없이 취소
    if (S.strolling && !S._v4NoDetour) stopStroll(true);   // v3.5: 탭 이동은 산책 복귀 연출 없이 바로 전환
    if (window.V4OUT.is(x, z)){ var so = window.V4OUT.snap(x, z); if (so){ if (so.moved && Math.hypot(so.x - x, so.z - z) > 1.2) toast('거기는 갈 수 없어서 가까운 데까지 가요'); x = so.x; z = so.z; } }
    if (v36InRiver(x, z) && !v36InRiver(S.human.root.position.x, S.human.root.position.z)){   // v3.6 (#16): 봉성포천 진입 차단
      var ni = NAV.ready ? navNearestFree(x, z, 40, true) : -1;
      if (ni >= 0){ var nc = navCellXZ(ni); x = nc.x; z = nc.z; }
      toast('봉성포천에는 들어갈 수 없어요');
    }
    var pts = P2.ready ? planRoute(S.human.root.position.x, S.human.root.position.z, x, z) : [{ x: x, z: z }];
    S.tapRoute = pts; S.tapRi = 0;
    S.tapGoal = pts[pts.length - 1] || { x: x, z: z };   // v3.2: 최종 목적지 (워치독 재경로·유령통과 기준)
    S.tapTarget = pts[0] || { x: x, z: z };
    S.tapActive = true; S.tapHumanSpd = 0; S.tapDogSpd = 0;
    S.stuck = null; S.bypass = false; S.blockT = 0; S.unstuck = null;   // v3.4: 끼임 감쇠·탈출 상태 리셋
    S.trapN = 0;
    /* v4 QA Q10(12-28): 시작점이 막힌 칸(견사 울타리 안·오브제 사이)이면 먼저 가장 가까운 도달 가능 자유칸으로 빠져나온 뒤 목표로 간다 */
    S.escape = null;
    if (NAV.ready && !navReachable(S.human.root.position.x, S.human.root.position.z)){
      var ei = navNearestFree(S.human.root.position.x, S.human.root.position.z, 90, true);
      if (ei >= 0){
        var ec = navCellXZ(ei);
        if (Math.hypot(ec.x - S.human.root.position.x, ec.z - S.human.root.position.z) > 0.04){
          S.escape = { tx: ec.x, tz: ec.z };
          S.escapeGoal = { x: x, z: z }; S.escapeNoMode = !!noMode;
        }
      }
    }
    if (!noMode){ S.mode = 'Walk'; updateUI(); }
    return { x: x, z: z };
  }
  function stepToward(ch, tx, tz, speed, dt, turnRate, R){
    var px = ch.root.position.x, pz = ch.root.position.z;
    var dx = tx - px, dz = tz - pz;
    var d = Math.hypot(dx, dz);
    if (d < 1e-5) return false;
    var step = Math.min(d, speed * dt);
    var nx = px + dx / d * step, nz = pz + dz / d * step;
    if (COLL.segs.length){ var rr = collideMove(px, pz, nx, nz, v49CollR(px, pz, R || COLL.R)); nx = rr[0]; nz = rr[1]; }   // v4.9: 견사 통로(폭 0.35) 안에서는 좁은 반지름
    ch.root.position.x = nx; ch.root.position.z = nz; ch.root.position.y = 0.03;
    var mdx = nx - px, mdz = nz - pz;
    if (Math.hypot(mdx, mdz) > 1e-5){
      var yaw = Math.atan2(mdx, mdz);
      var diff = yaw - ch.root.rotation.y;
      diff = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ch.root.rotation.y += diff * Math.min(1, turnRate * dt);
    }
    return true;
  }
  // v3.2: 충돌 무시 직진 (유령 통과 탈출 전용 — 도착 즉시 해제)
  function stepTowardFree(ch, tx, tz, speed, dt, turnRate){
    var px = ch.root.position.x, pz = ch.root.position.z;
    var dx = tx - px, dz = tz - pz;
    var d = Math.hypot(dx, dz);
    if (d < 1e-5) return false;
    var step = Math.min(d, speed * dt);
    ch.root.position.x = px + dx / d * step; ch.root.position.z = pz + dz / d * step; ch.root.position.y = 0.03;
    var yaw = Math.atan2(dx, dz);
    var diff = yaw - ch.root.rotation.y;
    diff = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    ch.root.rotation.y += diff * Math.min(1, turnRate * dt);
    return true;
  }
  // v3.2: 1차 끼임 탈출 — A* 재경로 + 좌우 미끄러짐 웨이포인트
  function reRouteHuman(){
    var H = S.human; if (!H) return;
    var g = S.tapGoal || S.tapTarget; if (!g) return;
    var p = H.root.position;
    var pts = planRoute(p.x, p.z, g.x, g.z);
    if (!pts || !pts.length) return;
    // 좌우 미끄러짐: 목표 방향의 수직으로 0.14 wu 비켜서는 점이 자유 바닥이면 앞에 끼워 넣는다
    var dx = (pts[0].x - p.x), dz = (pts[0].z - p.z), dl = Math.hypot(dx, dz) || 1;
    var sx = p.x + (-dz / dl) * 0.14, sz = p.z + (dx / dl) * 0.14;
    var tx2 = p.x + (dz / dl) * 0.14, tz2 = p.z + (-dx / dl) * 0.14;
    if (navReachable(sx, sz) && navLine(p, { x: sx, z: sz })) pts.unshift({ x: sx, z: sz });
    else if (navReachable(tx2, tz2) && navLine(p, { x: tx2, z: tz2 })) pts.unshift({ x: tx2, z: tz2 });
    S.tapRoute = pts; S.tapRi = 0; S.tapTarget = pts[0];
  }
  // v3.2: 백구 합류 안전장치 — 사람 바로 뒤 열린 바닥으로 부드럽게 합류(짧은 포물선 트윈)
  function dogCatchUp(){
    var D = S.dog, H = S.human; if (!D || !H) return;
    var hx = Math.sin(H.root.rotation.y), hz = Math.cos(H.root.rotation.y);
    var base = { x: H.root.position.x - hx * 0.50, z: H.root.position.z - hz * 0.50 };
    var spot = base;
    if (NAV.ready && !navReachable(base.x, base.z)){
      var si = navNearestFree(base.x, base.z, 16, true);
      if (si >= 0) spot = navCellXZ(si);
    }
    D.catchUp = { t: 0, dur: 0.38, fx: D.root.position.x, fz: D.root.position.z, tx: spot.x, tz: spot.z };
    D.lostT = 0; D.stuck = null; D.navPath = null; D.navI = 0;
    if (S.crumbs) S.crumbs.length = 0;
  }
  // v3.4 (#18): 끼임 탈출 목적지 — 주변(0.10/0.16/0.24 wu)의 '도달 가능한 자유 셀' 중 목표 방향에 가장 가까운 한 칸
  function pickUnstuckSpot(x, z){
    if (!NAV.ready) return null;
    var goal = S.tapGoal || S.tapTarget;
    var gx = goal ? goal.x - x : 0, gz = goal ? goal.z - z : 0, gl = Math.hypot(gx, gz) || 1;
    var radii = [0.10, 0.16, 0.24, 0.34, 0.46];   // v4 QA Q10(12-28): 막힌 반경을 조금 더 넓게 탐색
    for (var r = 0; r < radii.length; r++){
      var best = null, bs = -1e9;
      for (var di = 0; di < 12; di++){
        var a = (di / 12) * Math.PI * 2;
        var cx = x + Math.cos(a) * radii[r], cz = z + Math.sin(a) * radii[r];
        if (!navReachable(cx, cz)) continue;
        // 중간 지점도 자유 셀이어야 한다 (벽 모서리로 꺾어 넘어가지 않게)
        if (!navFree((x + cx) / 2, (z + cz) / 2)) continue;
        var sc = (Math.cos(a) * gx + Math.sin(a) * gz) / gl - r * 0.8;
        if (sc > bs){ bs = sc; best = { x: cx, z: cz }; }
      }
      if (best) return best;
    }
    return null;
  }
  function updateTapWalk(dt){
    if (MOVE_ON) return updateTapWalkMv(dt);   // 1단계 코어: 탭 이동 컨트롤러 (transform 은 Movement.tick 만 기록)
    if (S.strolling && !S.strollPaused) return;
    if (!S.human || (!S.tapActive && !S.tapTarget)) return;
    var H = S.human, D = S.dog, T = TAPMOVE;
    var hx0 = H.root.position.x, hz0 = H.root.position.z;
    var moving = false, jogging = false;
    /* v4 QA Q10(12-28): 갇힘 탈출 폴백 — 주변에 탈출할 자유칸이 없을 때 가장 가까운 도달 가능 자유칸으로 유령 통과(충돌 무시) */
    if (S.escape && S.tapActive && S.tapTarget){
      var es = S.escape, ex0 = H.root.position.x, ez0 = H.root.position.z;
      var edx = es.tx - ex0, edz = es.tz - ez0, ed = Math.hypot(edx, edz);
      if (ed <= 0.07){
        S.escape = null; S.unstuck = null; S.blockT = 0; S.trapN = 0; S.stuck = null;
        var _ego = S.escapeGoal || S.tapGoal || S.tapTarget;
        if (_ego){ try { startTapWalk(_ego.x, _ego.z, S.escapeNoMode); } catch (eEs0) {} }
      } else {
        stepTowardFree(H, es.tx, es.tz, 0.95, dt, T.turn);
        S.tapHumanSpd = 0.95; moving = true;
        crossFadeTo(H, 'Walk', 0.15, false);
      }
    } else if (S.tapActive && S.tapTarget){
      var dx = S.tapTarget.x - H.root.position.x, dz = S.tapTarget.z - H.root.position.z;
      var dist = Math.hypot(dx, dz);
      var lastLeg = !S.tapRoute || S.tapRi >= S.tapRoute.length - 1;
      var arrive = lastLeg ? T.arrive : 0.11;
      if (dist <= arrive){
        S.tapRi = (S.tapRi || 0) + 1;
        if (S.tapRoute && S.tapRi < S.tapRoute.length){ S.tapTarget = S.tapRoute[S.tapRi]; S.tapHumanSpd *= 0.6; }
        else { S.tapTarget = null; S.tapHumanSpd = 0; S.bypass = false; S._arriving = true; try { v35OnHumanArrive(); } catch (e) {} S._arriving = false; }
        S.stuck = null;
        if (S.strolling && !S.strollPaused) return;   // 5차 패치: 도착 즉시 산책 재개 (?move=0)
      } else {
        var want = (lastLeg && dist > 2.2) ? T.jog : Math.min(T.jog, Math.max(0.16, dist * 3.0));
        // ── v3.4 (#18) Unstuck 감쇠: 막히면 속도를 부드럽게 줄이고(떨림 0) → 0.30초 멈춤 → 열린 방향 0.10~0.24 wu 조심조심 1칸 탈출 → A* 재경로 ──
        if (S.unstuck){
          var us = S.unstuck; us.t += dt;
          if (us.phase === 'pause'){
            S.tapHumanSpd *= Math.max(0, 1 - dt * 16);          // 브레이크 — 두두두 떨림 없이 자연 정지
            moving = false;
            if (us.t >= 0.30){ us.phase = 'slide'; us.t = 0; us.fx = H.root.position.x; us.fz = H.root.position.z; }
          } else {
            var uk = Math.min(1, us.t / 0.42), ue = uk * uk * (3 - 2 * uk);
            H.root.position.x = us.fx + (us.tx - us.fx) * ue;
            H.root.position.z = us.fz + (us.tz - us.fz) * ue;
            S.tapHumanSpd = 0.08 * (1 - ue);
            moving = true;
            if (uk >= 1){
              S.unstuck = null; S.blockT = 0; S.stuck = null;
              reRouteHuman();                                   // 새 자리에서 다시 A* — 같은 곳 반복 끼임 방지
            }
          }
        } else {
          var spdWant = S.tapHumanSpd + (want - S.tapHumanSpd) * Math.min(1, 7 * dt);
          var bx0 = H.root.position.x, bz0 = H.root.position.z;
          stepToward(H, S.tapTarget.x, S.tapTarget.z, spdWant, dt, T.turn, COLL.R);
          var movedNow = Math.hypot(H.root.position.x - bx0, H.root.position.z - bz0);
          var expectMv = spdWant * dt;
          if (expectMv > 1e-4 && movedNow < expectMv * 0.45){
            S.blockT = (S.blockT || 0) + dt;
            S.tapHumanSpd = spdWant * Math.max(0, 1 - dt * 9);  // 막힌 동안 속도 감쇠(벽 밀착 반동 제거)
          } else {
            S.blockT = Math.max(0, (S.blockT || 0) - dt * 1.5);
            S.tapHumanSpd = spdWant;
            S.trapN = 0;
          }
          moving = movedNow > 1e-4; jogging = S.tapHumanSpd > 0.95;
          if ((S.blockT || 0) > 0.24){
            var esc = pickUnstuckSpot(H.root.position.x, H.root.position.z);
            if (esc){
              S.unstuck = { phase: 'pause', t: 0, tx: esc.x, tz: esc.z };
              S.tapHumanSpd = 0; S.blockT = 0; S.bypass = false;
            } else {
              /* v4 QA Q10(12-28): 주변에 탈출 자유칸이 없다 = 갇힘 — 잠시 뒤 도달 가능 자유칸으로 유령 탈출 폴백 */
              S.blockT = 0;
              S.trapN = (S.trapN || 0) + 1;
              if (S.trapN >= 2 && NAV.ready){
                var ti = navNearestFree(H.root.position.x, H.root.position.z, 140, true);
                if (ti >= 0){
                  var tc = navCellXZ(ti);
                  S.escape = { tx: tc.x, tz: tc.z };
                  S.escapeGoal = S.tapGoal || S.tapTarget; S.escapeNoMode = true;
                  S.trapN = 0; S.unstuck = null; S.tapHumanSpd = 0;
                }
              }
            }
          }
        }
      }
    }
    // ── 사람 발자취(Breadcrumb) — 0.17 wu 간격으로 기록 (최근 90개) ──
    if (!S.crumbs) S.crumbs = [];
    var cr = S.crumbs;
    var hpx = H.root.position.x, hpz = H.root.position.z;
    var lastC = cr.length ? cr[cr.length - 1] : null;
    if (!lastC || Math.hypot(hpx - lastC.x, hpz - lastC.z) >= 0.17){
      cr.push({ x: hpx, z: hpz });
      if (cr.length > 90) cr.shift();
    }
    // ── v4.11: 따라다니는 백구 인게임 완전 삭제 — S.dog 가 없으면 사람만 걷는다 ──
    var hx = Math.sin(H.root.rotation.y), hz = Math.cos(H.root.rotation.y);
    var dogMoving = false, dogRun = false;
    if (D) {
    var followX = H.root.position.x - hx * T.dogFollow + hz * T.dogSide;
    var followZ = H.root.position.z - hz * T.dogFollow - hx * T.dogSide;
    var ddH = Math.hypot(H.root.position.x - D.root.position.x, H.root.position.z - D.root.position.z);
    if (D.catchUp){
      // 합류 트윈 진행
      var cp = D.catchUp; cp.t += dt;
      var kc = Math.min(1, cp.t / cp.dur), ec = kc * kc * (3 - 2 * kc);
      D.root.position.x = cp.fx + (cp.tx - cp.fx) * ec;
      D.root.position.z = cp.fz + (cp.tz - cp.fz) * ec;
      D.root.position.y = 0.03 + Math.sin(kc * Math.PI) * 0.12;
      if (Math.hypot(cp.tx - cp.fx, cp.tz - cp.fz) > 0.01) D.root.rotation.y = Math.atan2(cp.tx - cp.fx, cp.tz - cp.fz);
      if (kc >= 1){ D.root.position.y = 0.03; D.catchUp = null; D.stuck = null; D.lostT = 0; }
      dogMoving = true;
    } else if (!D.trick){
      // 목표점: 발자취 큐의 맨 앞 → 다 밟았으면 사람 뒤 직선 팔로우 포인트
      var tx = followX, tz = followZ, usingFollow = true;
      while (cr.length){
        var c0 = cr[0];
        var d0 = Math.hypot(c0.x - D.root.position.x, c0.z - D.root.position.z);
        if (d0 < 0.16){ cr.shift(); continue; }
        if (ddH < 0.9 && navLine({ x: D.root.position.x, z: D.root.position.z }, { x: followX, z: followZ })){ tx = followX; tz = followZ; usingFollow = true; }
        else { tx = c0.x; tz = c0.z; usingFollow = false; }
        break;
      }
      // 강아지가 끼었을 때를 위한 A* 경로(1차 stuck)
      if (D.navPath && D.navI < D.navPath.length){
        tx = D.navPath[D.navI].x; tz = D.navPath[D.navI].z; usingFollow = false;
        if (Math.hypot(tx - D.root.position.x, tz - D.root.position.z) < 0.14) D.navI++;
      }
      var ddx = tx - D.root.position.x, ddz = tz - D.root.position.z;
      var dd = Math.hypot(ddx, ddz);
      // 팔로우 포인트가 벽 안/구석이면 0.34 wu 안에서 충분히 따라온 것 → 멈춤 (무한 제자리걸음 방지)
      if (usingFollow && dd <= 0.34){ S.tapDogSpd = 0; D.lostT = 0; if (ddH < 1.0) D.navPath = null; }
      else if (dd > 0.07){
        var dwant = Math.min(dd > 1.1 ? T.dogRun : T.dogSpeed, Math.max(0.12, dd * 3.4));
        S.tapDogSpd += (dwant - S.tapDogSpd) * Math.min(1, 8 * dt);
        stepToward(D, tx, tz, S.tapDogSpd, dt, 10, COLL.Rdog);
        dogMoving = true; dogRun = S.tapDogSpd > 1.15;
        // ── 강아지 끼임 감지 · 합류 안전장치 ──
        if (!D.stuck) D.stuck = { t: 0, x: D.root.position.x, z: D.root.position.z, wd: 0 };
        D.stuck.t += dt * 1000;
        if (D.stuck.t >= 900){
          var dm = Math.hypot(D.root.position.x - D.stuck.x, D.root.position.z - D.stuck.z);
          D.stuck.t = 0; D.stuck.x = D.root.position.x; D.stuck.z = D.root.position.z;
          if (dm < 0.03){
            D.stuck.wd++; S.tapDogSpd *= 0.4;   // v3.4 (#18): 강아지도 막히면 속도 감쇠 — 제자리 떨림 방지
            if (D.stuck.wd === 1 && !D.navPath){
              var np = planRoute(D.root.position.x, D.root.position.z, H.root.position.x, H.root.position.z);
              if (np && np.length){ D.navPath = np; D.navI = 0; }
            }
          } else { D.stuck.wd = 0; if (D.navPath && ddH < 1.2) D.navPath = null; }
        }
        if (ddH > 2.5 || D.stuck.wd >= 3) D.lostT += dt; else D.lostT = 0;
      } else { S.tapDogSpd = 0; D.lostT = 0; if (ddH < 1.0) D.navPath = null; }
      // 2.5 wu 보다 멀거나 2.0초 이상 못 따라오면 → 사람 바로 뒤 열린 바닥으로 부드럽게 합류
      if (ddH > 2.5) D.lostT += (dogMoving ? 0 : dt);
      if (D.lostT > 2.0) dogCatchUp();
    }
    }   // if (D)
    var hMoved = Math.hypot(H.root.position.x - hx0, H.root.position.z - hz0) > 1e-4;
    if (!window.__v36barPose){
      var _runC = (jogging && hMoved && !V4ANIM.oneshot) ? v4AnimRunClipName() : null;   /* 2026-12-28 최종: 빠른 이동 → anim_pack Run 자동 (안전 태그 통과 시) */
      crossFadeTo(H, hMoved ? (_runC || ((jogging && H.actions['Jog']) ? 'Jog' : 'Walk')) : 'Idle', 0.2, false);
      V4ANIM.runOn = !!_runC;
    }
    // v3.6 (18:00): 새 아바타는 Jog 클립이 없으니 — 걷기 배속을 실제 이동 속도에 1:1 로 맞춘다 (발 미끄러짐 0)
    if (H.actions['Walk'] && !H.actions['Jog'] && !S.strolling && !V4ANIM.runOn){ var _ts = Math.max(0.85, Math.min(2.4, (S.tapHumanSpd || 0.64) / 0.50)); H.actions['Walk'].setEffectiveTimeScale(_ts); }
    if (H.actions['Jog']) H.actions['Jog'].setEffectiveTimeScale(1.0);
    if (V4ANIM.runOn && H.actions['Run']) H.actions['Run'].setEffectiveTimeScale(1.0);
    if (D && !D.trick && !D.catchUp){
      /* 3차 모션: 빠른 이동 = GallopHybrid → Gallop → Trot 1.25x → Walk */
      var _fastClip = dogRun ? (v4FastClipName(D) || 'Walk') : 'Walk';
      crossFadeTo(D, dogMoving ? _fastClip : 'Idle', 0.22, false);
      if (D.actions['Walk']) D.actions['Walk'].setEffectiveTimeScale(dogRun && _fastClip === 'Walk' ? 1.25 : 1.35);
      if (D.actions['Trot']) D.actions['Trot'].setEffectiveTimeScale(1.25);
      if (dogRun && D.actions[_fastClip] && /^Gallop/.test(_fastClip)) D.actions[_fastClip].setEffectiveTimeScale(v4FastTs(_fastClip, S.tapDogSpd));
    }
    if (!S.tapTarget){
      S.tapWait = (S.tapWait || 0) + dt;
      if (D && !D.trick && dogMoving && S.tapWait < 2.5){ /* 동행견이 아직 따라오는 중이면 잠시 tapActive 유지 (최대 2.5초) */ }
      else {
        S.tapActive = false; S.tapRoute = null; S.tapWait = 0;
        S.mode = 'Idle'; updateUI();
      }
    } else S.tapWait = 0;
  }
