/* world3d · js/game/dogs.js — 아이 명단 배치·목줄·에스코트·이름표
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v35OnHumanArrive(){
    if (typeof V4DETOUR !== 'undefined' && V4DETOUR.active){ try { v4DetourArrive(); } catch (eDv) {} return; }
    if (ESCORT.phase === 'back' && S.pendingGift && v4GiftDist() < 1.35){ S.pendingGift = null; v4GiftTapNow(); }   // 데려다주는 길에 들러 연 선물
    if (S.pendingPoop){
      var po0 = S.pendingPoop; S.pendingPoop = null;
      if (po0.alive && S.human && Math.hypot(S.human.root.position.x - po0.x, S.human.root.position.z - po0.z) < 0.6) v36StartPoopClean(po0);
      if (ESCORT.phase === 'back' && v4WorkBusy()) return;   // 데려다주는 길: 다 치운 뒤 v35UpdateEscortMv 가 견사로 다시 걷게 한다
    }
    /* 3차 모션: 데리러 가거나 데려다주는 길에 다른 곳을 톡 했다면 — 그 자리에서 견사까지 걸어간 뒤 이어서 진행 (순간이동 0) */
    if (MOVE_ON && (ESCORT.phase === 'go' || ESCORT.phase === 'back') && ESCORT.k){
      var _st = v49KennelStand(ESCORT.k), _hp = S.human.root.position;
      if (Math.hypot(_hp.x - _st.x, _hp.z - _st.z) > 0.6){ v49StartRoute(v49RouteToKennel(ESCORT.k), true); return; }
    }
    if (ESCORT.phase === 'go'){ v35EscortBringOut(); return; }
    if (ESCORT.phase === 'back'){ v35EscortAtKennelOut(); return; }
    try { v37OnHumanArriveExtra(); } catch (e37) {}
  }
  function v35UpdateEscort(dt){
    if (MOVE_ON) return v35UpdateEscortMv(dt);   // 1단계 코어: transform 쓰기는 Movement.tick 만 기록
    if (ESCORT.phase === 'out' || ESCORT.phase === 'in'){
      var g = ESCORT.guest;
      if (!g){ if (ESCORT.phase === 'in'){ v35EscortFinishIn(); } return; }   // v3.8: 손님 없는 'in' 고착 자동 종료
      if (!ESCORT.path) return;
      var spd = (ESCORT.phase === 'out' ? 0.98 : 0.62) * dt;
      ESCORT.t += spd;
      var path = ESCORT.path, total = 0, segs = [];
      for (var i = 0; i < path.length - 1; i++){ var l = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z); segs.push(l); total += l; }
      var d = Math.min(ESCORT.t, total), acc = 0, pos = path[path.length - 1], dirx = 0, dirz = 1;
      for (var s = 0; s < segs.length; s++){
        if (d <= acc + segs[s] || s === segs.length - 1){
          var k2 = segs[s] > 1e-5 ? Math.min(1, (d - acc) / segs[s]) : 1;
          pos = { x: path[s].x + (path[s + 1].x - path[s].x) * k2, z: path[s].z + (path[s + 1].z - path[s].z) * k2 };
          dirx = path[s + 1].x - path[s].x; dirz = path[s + 1].z - path[s].z;
          break;
        }
        acc += segs[s];
      }
      var moving = ESCORT.t < total;
      g.root.position.set(pos.x, 0, pos.z);   // v4.16 (48번): 발바닥 y=0 바닥 접지 — 스케이트·공중 끌림 0
      if (Math.hypot(dirx, dirz) > 1e-4) g.root.rotation.y = Math.atan2(dirx, dirz);
      v35GuestAnim(g, moving, dt, ESCORT.phase === 'out');
      // v4 QA Q14(12-28): 산책 출발 때 한마디만(간격 규칙과 별개로 1회 · 2.0초) — 반복 멘트는 updateStroll 의 20~35초 규칙에 맡김
      ESCORT.bubT = (ESCORT.bubT || 0) + dt;
      if (g.ready && !ESCORT.bubOut){ ESCORT.bubOut = 1; try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.1), 2000, 'happy'); } catch (eB0) {} }
      if (ESCORT.t >= total){
        if (ESCORT.phase === 'out'){
          // 사람이 운동장 시작 자리에 도착하면 산책 시작 (최대 6초만 기다림)
          var H1 = S.human && S.human.root.position;
          var gEnd = path[path.length - 1];
          var humanNear = H1 && Math.hypot(H1.x - gEnd.x, H1.z - gEnd.z) < 1.2;
          if (!humanNear && S.tapActive){ ESCORT.waitOut = (ESCORT.waitOut || 0) + dt; if (ESCORT.waitOut < 6) return; }
          ESCORT.waitOut = 0; ESCORT.phase = 'stroll'; ESCORT.t = 0;
          g.root.position.y = 0;
          S.edgeDog = g; S.strollGuest = g;
          startStrollPlain();
          toast(g.name + '랑 산책 시작! (목줄을 잡았어요)');
          try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.2), V4_BUB_GAP.dur(), 'happy'); } catch (eB2) {}
          S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        } else {
          v35EscortFinishIn();
        }
      }
    } else if (ESCORT.phase === 'back' && ESCORT.guest && S.human){
      // 사람 뒤를 따라 걸어온다 (같은 통로 코스)
      var g2 = ESCORT.guest, Hh = S.human.root;
      var fx = Hh.position.x - Math.sin(Hh.rotation.y) * 0.42 + Math.cos(Hh.rotation.y) * 0.12;
      var fz = Hh.position.z - Math.cos(Hh.rotation.y) * 0.42 - Math.sin(Hh.rotation.y) * 0.12;
      var ddx = fx - g2.root.position.x, ddz = fz - g2.root.position.z, dd = Math.hypot(ddx, ddz);
      var moving2 = false;
      if (dd > 0.04){
        var st = Math.min(dd, Math.max(0.55, dd * 3.4) * dt);
        g2.root.position.x += ddx / dd * st; g2.root.position.z += ddz / dd * st;
        g2.root.rotation.y = Math.atan2(ddx, ddz);
        moving2 = st > 0.05 * dt;
      }
      g2.root.position.y = 0;
      // 복도 안에서는 통로 중심선 밖으로 벽을 뚫지 않게
      if (v49InCorridor(g2.root.position.x, g2.root.position.z)){
        var cz2 = v49CorrZ(g2.root.position.x);
        g2.root.position.z += (cz2 - g2.root.position.z) * Math.min(1, dt * 8);
      }
      v35GuestAnim(g2, moving2 || dd > 0.06, dt);
      ESCORT.bubBackT = (ESCORT.bubBackT || 0) + dt;   // v4 QA Q14: 돌아가는 길 반복 말풍선 제거 — 20~35초 규칙은 stroll 에서만
    }
  }
  /* 1단계 코어(2026-12-29): 에스코트 컨트롤러 — 나가기(out)/들어가기(in)는 경로 위 지점을 Movement.escortTarget 으로,
     돌아가기(back)는 Movement.heel(뒤 0.36 · 왼쪽 0.28 · 통로에선 발자취 추종)로 넘긴다.
     · 즉시 rotation.y = atan2 (각속도 0) 덮어쓰기 삭제 → approachYaw 제한 회전
     · v35GuestAnim 은 Movement.tick 이 프레임당 1회 호출 (mixer.update 중복 0) */
  /* 마중 — 아이가 사람 쪽으로 천천히 돌아보며 꼬리를 흔들고, 사람은 마주 본다 (1.8초 · 순간이동·급회전 0).
     먼저 다른 곳을 톡 하면 인사를 줄이고 바로 따라 나선다 */
  function v4EscortGreet(g, dt){
    var G = ESCORT.greet, H = S.human.root.position, p = g.root.position;
    G.t += dt;
    Movement.escortTarget(g, { tx: p.x, tz: p.z, dirYaw: Math.atan2(H.x - p.x, H.z - p.z), speed: 0, moving: true, maxYaw: 2.2 });
    if (!G.on && g.ready){
      G.on = true; G.t = Math.min(G.t, 0.2); V4STR.greets++; Movement.noteAct('welcome');
      if (!S.tapActive) mvFaceTo(p.x, p.z);
      try { v4ReactPlay(g, 'wag', 1.6); } catch (e0) {}
      if (window.V4BOND){ if (V4_BUB.chat){ ESCORT.bubOut = 1; showBubble('guest', V4BOND.line(g, 'walk'), 4200, 'happy bond'); } V4BOND.prep(g.type); }
    }
    if (G.t < (g.ready ? 1.8 : 2.5) && !S.tapActive) return true;
    var rt = G.route; ESCORT.greet = null; ESCORT.t = 0;
    if (!S.tapActive){ if (V4ANIM.oneshot) v4AnimEndOneShot(true); v49StartRoute(rt, false); }
    return false;
  }
  function v35UpdateEscortMv(dt){
    if (v4WalkHeld()) return;
    if (ESCORT.phase === 'out' || ESCORT.phase === 'in'){
      var g = ESCORT.guest;
      if (!g){ if (ESCORT.phase === 'in'){ v35EscortFinishIn(); } return; }
      if (!ESCORT.path) return;
      if (ESCORT.phase === 'out' && ESCORT.greet && v4EscortGreet(g, dt)) return;   // 3차 모션: 문 앞 마중
      var spdW = (ESCORT.phase === 'out' ? 0.98 : 0.62);
      ESCORT.t += spdW * dt;
      var path = ESCORT.path, total = 0, segs = [];
      for (var i = 0; i < path.length - 1; i++){ var l = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z); segs.push(l); total += l; }
      var d = Math.min(ESCORT.t, total), acc = 0, pos = path[path.length - 1], dirx = 0, dirz = 1;
      for (var s = 0; s < segs.length; s++){
        if (d <= acc + segs[s] || s === segs.length - 1){
          var k2 = segs[s] > 1e-5 ? Math.min(1, (d - acc) / segs[s]) : 1;
          pos = { x: path[s].x + (path[s + 1].x - path[s].x) * k2, z: path[s].z + (path[s + 1].z - path[s].z) * k2 };
          dirx = path[s + 1].x - path[s].x; dirz = path[s + 1].z - path[s].z;
          break;
        }
        acc += segs[s];
      }
      var moving = ESCORT.t < total;
      Movement.escortTarget(g, { tx: pos.x, tz: pos.z, dirYaw: Math.atan2(dirx, dirz), speed: spdW, fast: ESCORT.phase === 'out', moving: moving });
      ESCORT.bubT = (ESCORT.bubT || 0) + dt;
      if (g.ready && !ESCORT.bubOut){ ESCORT.bubOut = 1; try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.1), 2000, 'happy'); } catch (eB0) {} }
      if (ESCORT.t >= total){
        if (ESCORT.phase === 'out'){
          // 사람이 운동장 시작 자리에 도착하면 산책 시작 (최대 6초만 기다림)
          var H1 = S.human && S.human.root.position;
          var gEnd = path[path.length - 1];
          var humanNear = H1 && Math.hypot(H1.x - gEnd.x, H1.z - gEnd.z) < 1.2;
          if (!humanNear && S.tapActive){ ESCORT.waitOut = (ESCORT.waitOut || 0) + dt; if (ESCORT.waitOut < 6) return; }
          ESCORT.waitOut = 0; ESCORT.phase = 'stroll'; ESCORT.t = 0;
          S.edgeDog = g; S.strollGuest = g;
          startStrollPlain();
          toast(g.name + '랑 산책 시작! (목줄을 잡았어요)');
          try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.2), V4_BUB_GAP.dur(), 'happy'); } catch (eB2) {}
          S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        } else {
          v35EscortFinishIn();
        }
      }
    } else if (ESCORT.phase === 'back' && ESCORT.guest && S.human){
      Movement.heel(ESCORT.guest);   // 사람 뒤 슬롯 추종 (통로 발자취·중심선 보정 포함 · 단일 기록)
      if (ESCORT.k && !S.tapActive && !S.tapTarget && !v4WorkBusy()) v49StartRoute(v49RouteToKennel(ESCORT.k), true);   // 똥을 치우느라 멈췄으면 이어서 데려다준다
      ESCORT.bubBackT = (ESCORT.bubBackT || 0) + dt;
    }
  }
