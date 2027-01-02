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
  /* 2027-01-02: 산책 실제 시간 이어짐 — 앱을 끄거나 백그라운드에 있어도 그동안 흐른 시간을 더하고, 다 되면 끝낸다 */
  function v4WalkStoreKey(){ return 'naesaba_v4_walk_20270102'; }
  function v4WalkStoreRead(){
    try {
      var raw = localStorage.getItem(v4WalkStoreKey()); if (!raw) return null;
      var r = JSON.parse(raw); if (!r || r.v !== 1 || !r.ts) return null;
      return r;
    } catch (e) { return null; }
  }
  function v4WalkStoreClear(){ try { localStorage.removeItem(v4WalkStoreKey()); } catch (e) {} }
  function v4WalkStoreSave(){
    try {
      if (!S || !S.ready || !S.human) return;
      var esc = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT : null;
      var ph = esc && esc.phase ? esc.phase : 'idle';
      var activeStroll = (!!S.strolling || ph === 'stroll' || ph === 'out');
      var returning = ph === 'back' || ph === 'in';
      if (!activeStroll && !returning){ v4WalkStoreClear(); return; }
      var g = (esc && (esc.guestName || (esc.guest && esc.guest.name))) || '';
      var rec = {
        v: 1, ts: Date.now(), ms: Math.max(0, Math.round(V4WALKT.ms || 0)), MS: V4WALKT.MS || 120000,
        active: (!!S.strolling || ph === 'out') && !S.strollPaused && !v4WalkHeld(),
        phase: ph, k: (esc && esc.k && esc.k.id) || '', room52: (esc && esc.k && esc.k.room52) || '', g: g,
        wid: (esc && esc.walkId) || '', queued: !!(esc && esc.queued),
        hx: +S.human.root.position.x.toFixed(2), hz: +S.human.root.position.z.toFixed(2), hy: +S.human.root.rotation.y.toFixed(3)
      };
      localStorage.setItem(v4WalkStoreKey(), JSON.stringify(rec));
    } catch (e) {}
  }
  function v4WalkFinishNow(meta){
    meta = meta || {};
    var esc = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT : null;
    var k = (esc && esc.k) || meta.k || null;
    var gname = (esc && (esc.guestName || (esc.guest && esc.guest.name))) || meta.g || '';
    var wid = (esc && esc.walkId) || meta.wid || '';
    var pay = !MOVE_ON;
    try { if (MOVE_ON && typeof Movement !== 'undefined' && Movement.work && Movement.work.once) pay = Movement.work.once(wid ? 'walk:' + wid : ''); } catch (eP) { pay = false; }
    if (esc){
      if (esc.guest){
        esc.guest.dead = true;
        try { if (esc.guest.root && esc.guest.root.parent) esc.guest.root.parent.remove(esc.guest.root); v4AORemove(esc.guest.root); } catch (eG) {}
      }
      if (k){ k.guestOut = false; (k.items || []).forEach(function(it){ try { it.root.visible = true; } catch (eI) {} }); }
      esc.guest = null; esc.greet = null; ROSTER.guest = null; esc.k = null; esc.phase = 'idle'; esc.path = null; esc.guestName = null; esc.walkId = ''; esc.queued = false;
      esc.t = 0; esc.waitOut = 0; esc.bubOut = 0; esc.bubT = 0; esc.bubBackT = 0;
    }
    S.edgeDog = null; S.strollGuest = null;
    if (MOVE_ON){ try { Movement.unbindDog(); } catch (eU) {} }
    try { LEASH.visible = false; if (LEASH.mesh) LEASH.mesh.visible = false; V37LEASH.d = 0; V37LEASH.target = null; } catch (eL) {}
    if (S.strolling) stopStrollPlain();
    else { S.mode = 'Idle'; try { applyMode(); } catch (eA) {} try { updateUI(); } catch (eUi) {} }
    V4WALKT.ms = 0; V4WALKT.last = 0; V4WALKT._st = 0; V4WALKT._sw = 0;
    if (gname || wid) { try { v4CareFinishWalk(gname, wid); } catch (eC) {} }
    if (k && pay) { try { v4WalkRewardFinish(k, gname, wid); } catch (eR) {} }
    try { if (typeof V4WALKQ !== 'undefined') V4WALKQ.pending = true; } catch (eQ) {}
    v4WalkStoreClear();
    try { v4SyncWalkBtn(); } catch (eBtn) {}
  }
  function v4WalkAdvancePath(ms){
    if (!(ms > 0) || !S.human || !S.strolling) return false;
    try {
      var sp = (typeof V49_LOOP !== 'undefined' && V49_LOOP.speed) || 0.55;
      var lane = (typeof V49_LOOP !== 'undefined' && V49_LOOP.lane) || 0.20;
      S.strollDist = (S.strollDist || 0) + sp * (ms / 1000);
      S.strollBlend = 1;
      placeOnPath(S.human, S.strollDist, lane, 0, 1);
      var H = S.human.root;
      if (MOVE_ON){ try { Movement.teleport('human', H.position.x, H.position.z, H.rotation.y); } catch (eMv) {} }
      S.human.blendFrom = { x: H.position.x, z: H.position.z, yaw: H.rotation.y };
      var gd = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest : (S.strollGuest || null);
      if (gd && gd.root){
        try { placeOnPath(gd, S.strollDist, -lane, 0.22, 1); gd.root.position.y = 0; } catch (eGp) {}
        try {
          if (MOVE_ON){ Movement.heel(gd); Movement.teleport('dog', gd.root.position.x, gd.root.position.z, gd.root.rotation.y); }
        } catch (eGm) {}
        gd.blendFrom = { x: gd.root.position.x, z: gd.root.position.z, yaw: gd.root.rotation.y };
        S.edgeDog = gd;
      }
      // 카메라도 사람 새 자리 기준으로 바로 맞춘다 (예전 자리에서 끌려오지 않게)
      try {
        if (S.camera && S.controls){
          var ct = S.controls.target;
          if (typeof v4CamRigOn === 'function' && v4CamRigOn() && typeof v4CamPlace === 'function'){
            if (typeof CAMRIG !== 'undefined'){ CAMRIG.lastX = null; CAMRIG.away = false; CAMRIG.glide = null; }
            v4CamPlace(); try { S.controls.update(); } catch (eCu) {}
          } else {
            var dx = H.position.x - ct.x, dz = H.position.z - ct.z;
            S.camera.position.x += dx; S.camera.position.z += dz;
            ct.x = H.position.x; ct.z = H.position.z;
            S.camera.lookAt(ct);
          }
        }
      } catch (eCam) {}
      return true;
    } catch (eAp) { return false; }
  }
  function v4WalkResumeRealtime(){
    if (!S || !S.ready) return false;
    var rec = v4WalkStoreRead(); if (!rec) return false;
    var esc = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT : null;
    var ph = esc && esc.phase ? esc.phase : 'idle';
    if (!S.strolling && ph !== 'out' && ph !== 'stroll') return false;
    var base = Math.max(V4WALKT.ms || 0, rec.ms || 0);
    var delta = Math.max(0, Date.now() - rec.ts);
    V4WALKT.last = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
    if (rec.active && delta > 0){
      var MS = V4WALKT.MS || rec.MS || 120000;
      if (base + delta >= MS){ V4WALKT.ms = MS; v4WalkFinishNow({}); return true; }
      V4WALKT.ms = base + delta;
      try { v4WalkAdvancePath(delta); } catch (eAdv) {}
    } else if (base > (V4WALKT.ms || 0)) V4WALKT.ms = base;
    V4WALKT._sw = Date.now();
    v4WalkStoreSave();
    return true;
  }
  function v4WalkResumeCold(){
    if (!S || !S.ready) return false;
    var rec = v4WalkStoreRead(); if (!rec) return false;
    var esc = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT : null;
    if (S.strolling || (esc && (esc.phase === 'stroll' || esc.phase === 'out'))) return v4WalkResumeRealtime();
    var delta = Math.max(0, Date.now() - rec.ts);
    var MS = (+rec.MS) || V4WALKT.MS || 120000;
    var base = Math.max(0, +rec.ms || 0);
    var elapsed = base + (rec.active ? delta : 0);
    var k = null;
    try {
      if (rec.k && ROSTER.kennels[rec.k]) k = ROSTER.kennels[rec.k];
      else if (rec.room52 && typeof v52EscK === 'function') k = v52EscK(rec.room52, rec.g);
    } catch (eK) {}
    var returning = rec.phase === 'back' || rec.phase === 'in';
    if (returning || elapsed >= MS){
      if (k){ k.guestOut = false; (k.items || []).forEach(function(it){ try { it.root.visible = true; } catch (eI) {} }); }
      try { if (rec.g || rec.wid) v4CareFinishWalk(rec.g || '', rec.wid || ''); } catch (eC) {}
      try { if (k) v4WalkRewardFinish(k, rec.g || '', rec.wid || ''); } catch (eR) {}
      try { if (typeof V4WALKQ !== 'undefined') V4WALKQ.pending = true; } catch (eQ) {}
      V4WALKT.ms = 0; V4WALKT.last = 0;
      v4WalkStoreClear();
      if (rec.g) { try { var nm = (typeof v4NameSay === 'function' ? v4NameSay(rec.g) : rec.g); v4Toast(nm + ' 산책이 끝났어요', null, 2200, 'walkdone'); } catch (eT) {} }
      return true;
    }
    if (!k && rec.g){ v4WalkStoreClear(); return false; }
    var gname = rec.g || '';
    if (k && gname){
      try {
        ESCORT.guestName = gname;
        ESCORT.walkId = rec.wid || '';
        ESCORT.queued = !!rec.queued;
        var guest = v35MakeGuest(k, gname);
        if (guest){
          k.guestOut = true;
          (k.items || []).forEach(function(it){ try { it.root.visible = false; } catch (eI) {} });
          ESCORT.guest = guest; ROSTER.guest = guest; ESCORT.k = k; ESCORT.phase = 'stroll'; ESCORT.t = 0; ESCORT.waitOut = 0;
          S.edgeDog = guest; S.strollGuest = guest;
        }
      } catch (eG) {}
    }
    V4WALKT.ms = Math.max(0, Math.min(MS - 1, elapsed));
    V4WALKT.last = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
    try {
      if (rec.hx != null && rec.hz != null){
        S.human.root.position.x = rec.hx; S.human.root.position.z = rec.hz;
        if (typeof rec.hy === 'number') S.human.root.rotation.y = rec.hy;
        if (MOVE_ON && typeof Movement !== 'undefined') Movement.teleport('human', rec.hx, rec.hz, S.human.root.rotation.y);
      }
    } catch (eHp) {}
    startStrollPlain();
    try { if (rec.active && delta > 0) v4WalkAdvancePath(delta); } catch (eAdvC) {}
    if (esc && esc.guest){
      try {
        if (MOVE_ON){ Movement.heel(esc.guest); var hh0 = S.human.root.position, hy0 = S.human.root.rotation.y; Movement.teleport('dog', hh0.x - Math.sin(hy0) * 0.36, hh0.z - Math.cos(hy0) * 0.36, hy0); }
      } catch (eM) {}
    }
    V4WALKT._st = 0; V4WALKT._sw = Date.now();
    v4WalkStoreSave();
    try { v4Toast((gname || '아이') + ' 산책 이어서 진행 중', null, 2000, 'walkresume'); } catch (eT) {}
    return true;
  }
  function v4WalkAutoTick(now){
    try { v4WalkQueueTick(now); } catch (eWq) {}   /* 산책 대기열 — 한 마리 끝나면 다음 아이 자동 출발 */
    if (!S.strolling) V4WALKT.hi = false;
    else if (!V4WALKT.hi && ESCORT.guest && ESCORT.guest.ready && !V4PICK.on) V4WALKT.hi = (V4ACT.on && V4ACT.src !== v4WalkBtns) || v4WalkAct();   // 함께 걷기 시작하면 할 수 있는 행동을 한 번 보여 준다
    else if (!V4ACT.on && !V4PICK.on && !V4.sheetOpen && !V4.drawerOpen && ESCORT.guest && ESCORT.guest.ready && v4WalkPoopLeft()) v4WalkAct();   // 치울 똥이 남아 있으면 똥치우기 버튼을 다시 보여 준다
    if (!S.strolling && !(MOVE_ON && ESCORT.phase === 'out')){
      V4WALKT.ms = 0; V4WALKT.last = 0;
      if (V4WALKT._st !== 1){ V4WALKT._st = 1; V4WALKT._sw = 0; try { v4WalkStoreSave(); } catch (eWs) {} }
      return;
    }   // 3차 모션: 견사에서 만난 순간부터 산책 시간
    var d = V4WALKT.last ? now - V4WALKT.last : 0; V4WALKT.last = now;
    if (S.strollPaused || v4WalkHeld()){
      if (V4WALKT._sp !== 1){ V4WALKT._sp = 1; try { v4WalkStoreSave(); } catch (eWp) {} }
      return;
    }
    V4WALKT._sp = 0; V4WALKT._st = 0;
    V4WALKT.ms += Math.max(0, Math.min(1000, d));
    var wall = Date.now();
    if (!V4WALKT._sw || wall - V4WALKT._sw >= 1000){ V4WALKT._sw = wall; try { v4WalkStoreSave(); } catch (eWsv) {} }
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
