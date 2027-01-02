/* world3d · js/ui/touch.js → js/ui/touch-walk.js — 걷기 버튼·회전·탭 (touch.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4WalkActive(){
    return !!(S.strolling || (typeof ESCORT !== 'undefined' && ESCORT.phase && ESCORT.phase !== 'idle'));
  }
  /* 아이를 고르는 동안(검색창이 열려 있는 동안)에는 가던 산책을 그 자리에서 멈춘다 — 안 고르고 닫으면 하던 산책을 그대로 이어 간다.
     따로 켜고 끄는 값이 없으므로 어떻게 닫아도 멈춘 채로 남지 않는다 · 산책 시간도 그동안은 세지 않는다 */
  function v4WalkHeld(){ return MOVE_ON && V4PICK.on && v4WalkActive(); }
  function v4WalkToggle(){
    /* 발바닥 = '우리 아이 고르기' 탭 열기 (산책은 고른 뒤 버튼으로 시작) */
    try { v4OpenWalkSheet(); } catch (eW) {}
    v4SyncWalkBtn();
    return true;
  }
  function v4WalkAutoTick(now){
    try { v4WalkQueueTick(now); } catch (eWq) {}   /* 산책 대기열 — 한 마리 끝나면 다음 아이 자동 출발 */
    if (!S.strolling) V4WALKT.hi = false;
    else if (!V4WALKT.hi && ESCORT.guest && ESCORT.guest.ready && !V4PICK.on) V4WALKT.hi = (V4ACT.on && V4ACT.src !== v4WalkBtns) || v4WalkAct();   // 함께 걷기 시작하면 할 수 있는 행동을 한 번 보여 준다
    else if (!V4ACT.on && !V4PICK.on && !V4.sheetOpen && !V4.drawerOpen && ESCORT.guest && ESCORT.guest.ready && v4WalkPoopLeft()) v4WalkAct();   // 치울 똥이 남아 있으면 똥치우기 버튼을 다시 보여 준다
    if (!S.strolling && !(MOVE_ON && ESCORT.phase === 'out')){ V4WALKT.ms = 0; V4WALKT.last = 0; return; }   // 3차 모션: 견사에서 만난 순간부터 산책 시간
    var d = V4WALKT.last ? now - V4WALKT.last : 0; V4WALKT.last = now;
    if (S.strollPaused || v4WalkHeld()) return;
    V4WALKT.ms += Math.max(0, Math.min(1000, d));
    if (V4WALKT.ms < V4WALKT.MS || !S.strolling) return;
    V4WALKT.ms = 0;
    stopStroll();
  }
  function v4SyncWalkBtn(){
    var on = v4WalkActive();
    var b = v4Dom('v4-walk-btn');
    if (b && b.__on !== on){
      b.__on = on;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? '산책 중' : '산책');
    }
    var g = v4Dom('v4-garden-btn'), gon = !!v4GardenDoing();
    if (g && g.__on !== gon){ g.__on = gon; g.classList.toggle('on', gon); }
  }
  function v4Rotate(){
    if (V4.rot.busy) return;
    /* 맥·PC(마우스) 크롬: CSS 세로 회전 대신 브라우저 전체화면만 전환 — 모니터를 돌리지 않아도 되게 */
    var finePc = false; try { finePc = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches && (navigator.maxTouchPoints || 0) === 0); } catch (eF) {}
    if (finePc){
      var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      try {
        if (fsEl){ if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); }
        else if (document.documentElement.requestFullscreen){ var pr = document.documentElement.requestFullscreen(); if (pr && pr.catch) pr.catch(function(){}); }
        else if (document.documentElement.webkitRequestFullscreen) document.documentElement.webkitRequestFullscreen();
      } catch (eFs) {}
      return;
    }
    V4.rot.busy = true;
    var inScreenLand = window.innerWidth > window.innerHeight;
    var wasRot = false; try { wasRot = document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port'); } catch (eW0) {}
    try {
      if (inScreenLand){
        document.body.classList.remove('v4-land');
        document.body.classList.toggle('v4-port');
      } else {
        document.body.classList.remove('v4-port');
        document.body.classList.toggle('v4-land');
      }
    } catch (e0) {}
    var nowRot = false; try { nowRot = document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port'); } catch (eW1) {}
    // v4.16 (25번): 가로 전체화면에 들어가면 History 엔트리 1개 추가 → 뒤로가기로 먼저 세로 복귀
    if (nowRot && !wasRot && !V4LANDHIST.pushed){
      try { history.pushState({ v4rot: 1 }, ''); V4LANDHIST.pushed = true; } catch (eH0) {}
    } else if (!nowRot && wasRot && V4LANDHIST.pushed){
      V4LANDHIST.pushed = false; V4LANDHIST.skip++;
      try { history.back(); } catch (eH1) {}
    }
    var fire = function(){ try { window.dispatchEvent(new Event('resize')); } catch (eR) {} try { if (typeof v4ChatViewportFix === 'function') v4ChatViewportFix(); } catch (eVf) {} };
    fire();
    setTimeout(fire, 90);
    setTimeout(fire, 340);
    setTimeout(function(){ V4.rot.busy = false; }, 260);
  }
  /* v4.16 (43번): 다른 유저 탭 — 그 유저 쪽으로 걸어가고 즉시 연한 토스트 */
  function v4TapPeer(pr){
    if (!pr || !pr.ch || !S.human) return;
    var hx = S.human.root.position.x, hz = S.human.root.position.z;
    var px = pr.x, pz = pr.z;
    var dx = px - hx, dz = pz - hz, dd = Math.hypot(dx, dz) || 1;
    var nick = pr.nickname || '봉사자';
    v4ToastNow(nick + ' 님 · 인사하기 ›', function(){ v4ChatToggle(true); }, 4000, 'peertap:' + (pr.uid || nick), true);
    if (dd > 0.5){
      v4EscortCancelEarly('peer');   // 14차 ①
      var tx = px - dx / dd * 0.46, tz = pz - dz / dd * 0.46;
      try {
        if (NAV.ready && !(navFree(tx, tz) && navReachable(tx, tz))){
          var ni = navNearestFree(tx, tz, 40, true);
          if (ni >= 0){ var nc = navCellXZ(ni); tx = nc.x; tz = nc.z; }
        }
      } catch (ePn) {}
      startTapWalk(tx, tz, true);
      V4.lastNear = 'peer:' + (pr.uid || nick);
    }
  }
  function v4TapDog(d){
    if (!d || !d.root) return;
    if (v4FeedIsOpen()) return;
    if (!v4EscortMate(d)) v4EscortCancelEarly('pet');   // 14차 ①: 데리러 가는 그 아이가 아니면
    var _escG = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest : null;
    try { v37BarkFor(d); } catch (e) {}
    if (v4PetGo(d, 'pet')){
      if (d.name){   // 산책 중 동행견 포함 — 쓰다듬으면서 그 아이 피드 보기 안내 토스트
        var nmN = d.name || '아이';
        V4.lastNear = 'dog:' + (d.key || nmN);
        v4ToastNow(v4NameSay(nmN) + ' · 피드 보기 ›', function(){ v4GoFeedByName(nmN); }, 4000, 'dog:' + (d.key || nmN));
        try { if (typeof v4BondPillShow === 'function'){ var _nmS = v4NameSay(nmN); v4BondPillShow(d, _nmS + (v4HasBatchim(_nmS) ? '이가' : '가') + ' 좋아해요', 600000); } } catch (eBpS) {}
      }
      return;
    }
    /* 다가갈 수 없을 때(견사 안 · 데리러 가는 중 · 막힌 자리): 그 자리에서 반응만 */
    if (d.inside) petDog(d);
    else { v4ReactPlay(d, 'wag', 1.6); showBubble(d === _escG ? 'guest' : d.key, '기분 좋아!', 1500, 'happy'); }
    v4ToastNow((d.name || '아이') + ' 쓰다듬었어요', null, 4000, 'petstroll');
  }
