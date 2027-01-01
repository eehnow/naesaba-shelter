/* world3d · js/game/rooms.js — 핵심 초기화·얼굴 돌리기·animate·boot (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
    try { v4ReactTick(dt, now); } catch (eR2) {}   // 반응(앉기 등)이 mixer 애니메이션 뒤에 덮이도록 여기서 적용
    if (window.V4BOND){ try { V4BOND.tick(dt, now); } catch (eBo) { window.__bondErr = String(eBo && eBo.stack || eBo); } }   // 12-30: 뛰어오는 아이
    try { v4PetTick(dt); } catch (ePt) { V4PET.cur = null; }   // 12-30: 손이 머리에 닿게 (자리가 정해진 뒤)
    try { v4PropCallTick(dt, now); } catch (ePc) {}
    try { v4ShareTick(dt, now); } catch (eShk) {}
    try { v4BondPillTick(dt, now); } catch (eBpt) {}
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
    try { v4WheelZoomTick(dt); } catch (eWZ) {}
    try { v4CutTick(dt); } catch (eCTk) {}
    try { v4ZeldaTick(dt); } catch (eZt) {}
    try { if (typeof acctInterp === 'function') acctInterp(dt); } catch (eAc) {}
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
            fastForward: function(id, ms){ var e = v4CareById(id); if (!e) return null; e.ready_at = Date.now() - (ms || 0) - 10; e.start_at = e.ready_at - V4_CARE_WALK_MS; e.notified = false; try { if (ST.data) stSave(); } catch (e0) {} var b = v4Dom('v4s-body'); if (V4.sheetOpen && V4.sheetKind === 'walkcare' && b) b.innerHTML = v4CareSheetHtml(); return e; },
            remove: function(id){ var e = v4CareById(id); if (!e) return false; var q = v4CareQueue(); q.splice(q.indexOf(e), 1); try { if (ST.data) stSave(); } catch (e0) {} return true; },
            sheetHtml: v4CareSheetHtml,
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
