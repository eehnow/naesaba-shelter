/* world3d · js/game/rooms-detour.js — 에스코트 우회·산책 돌아가기 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
      else if (k === 'mouse'){ if (S.pendingMouse === data) S.pendingMouse = null; if (data && data.alive) v37CatchMouse(data, true); V4DETOUR.workUntil = now + 3600; }
      else { V4DETOUR.workUntil = now + 200; }
      if (S.pendingPropAct){ try { v4PropActOnArrive(); } catch (ePa) {} }
    } catch (e) {}
  }
  function v4DetourResume(){
    if (!V4DETOUR.active) return;
    var quiet = V4DETOUR.kind === 'pet';   // 쓰다듬은 뒤에는 '간식 주기' 안내만
    if (V4DETOUR.kind === 'mouse' && S.pendingMouse && S.pendingMouse === V4DETOUR.data) S.pendingMouse = null;   // 2027-01-02: 산책 복귀 때 들쥐 얼음 방지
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
