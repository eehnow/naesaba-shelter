/* world3d · js/game/dogs-guest.js — 손님 강아지·데리러 오기 (dogs.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4KenGuest(k, name){   // 이 견사에서 데리고 나올 그 아이 — 앞에 나와 있으면 그 아이, 안쪽에 있어 안 보이는 아이(견사마다 2~3마리만 그린다)면 같은 규칙으로 만든 정보
    var i, a = (k && k.items) || [];
    for (i = 0; i < a.length; i++) if (a[i].name === name) return a[i];
    if (!name || !k || k.room52) return null;
    var ty = v35PetTypeFor(name, k.id);
    return { name: name, kind: 'dog', kennel: k, type: ty, height: v37DogH(ty) };
  }
  function v35MakeGuest(k, name){
    var first = v4KenGuest(k, name) || k.items[0]; if (!first) return null;
    var guest = { key: 'guest', name: first.name, kind: (first.kind === 'cat' ? 'cat' : 'dog'), root: new THREE.Group(), height: first.height || DOG_H, type: first.type, static: false, model: null, mixer: null, actions: null, cur: null, bob: 0, ready: false, dead: false };
    var _tp = window.__w3dTrial && window.__w3dTrial.pet;   // v4Trial — 월드 테스트 전용: 3D 스튜디오에서 고른 몸·무늬·걸음으로 보이기 (이름·기록은 데려온 그 아이 그대로)
    if (_tp){ guest.type = _tp.type; guest.kind = _tp.kind; guest.height = v37DogH(_tp.type); guest.trial = true; window.__w3dTrial.guest = guest; }
    guest.root.position.set(k.cx, 0, k.cz);
    guest.root.visible = true;
    S.scene.add(guest.root);
    try { v4AOAdd(guest.root, Math.max(0.13, (first.height || DOG_H) * 0.34), 0.95, { y: 0.02, kind: 'guest', ref: guest }); } catch (eAO3) {}
    var build = function(gltf){
      if (!gltf || guest.dead || guest.model) return;
      try {
        // v4.16 (48/49번): 투명·정적 원인(정적 clone) 제거 — 항상 스킨드 리깅 클론 + Idle/Walk + 불투명/가시 보장
        var src = v35CloneSkinned(gltf.scene);
        src.traverse(function(o){
          if (o.isMesh){
            o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; o.visible = true;
            if (o.material){
              var mm = o.material;
              if (mm.transparent || mm.depthWrite === false || (mm.opacity != null && mm.opacity < 0.999)){
                mm = mm.clone(); mm.transparent = false; mm.opacity = 1; mm.depthWrite = true; mm.alphaTest = 0; mm.needsUpdate = true; o.material = mm;
              }
            }
          }
        });
        var holder = new THREE.Group(); holder.add(src); holder.visible = true;
        var b0 = v37BoundsOf(holder); var sz0 = b0.getSize(new THREE.Vector3());
        if (sz0.x > sz0.z * 1.12) src.rotation.y = V35_FACE;
        var b = v37BoundsOf(holder); var sz = b.getSize(new THREE.Vector3());
        src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        holder.scale.setScalar(guest.height / Math.max(0.001, sz.y));
        holder.position.y = 0;
        guest.root.add(holder); guest.model = holder;
        var mixer = new THREE.AnimationMixer(src), actions = {};
        (gltf.animations || []).forEach(function(cl){ try { actions[cl.name] = mixer.clipAction(cl); } catch (ec) {} });
        guest.mixer = mixer; guest.actions = actions;
        if (guest.trial){ try { window.__w3dTrial.dressPet(src, actions); } catch (eTp) {} } else v4HybAttach(guest, gltf, guest.type, true);
        if (actions['Idle']){ actions['Idle'].reset().play(); guest.cur = actions['Idle']; }
        else if (actions['Walk']){ actions['Walk'].reset().play(); guest.cur = actions['Walk']; }
        guest.coatRoot = src;
        if (first.name === '세모' || !v35ApplyVariant(src, guest.type, guest.trial ? window.__w3dTrial.pet.coat : (first.variant || v35VariantFor(first.name, first.type, k.id)))) try { v36BrightenAnimal(guest.root, first.name === '세모' ? 'semo' : (guest.kind === 'cat' ? 'cat' : 'dog')); } catch (eBr) {}
        guest.ready = true;
      } catch (eG0) {}
    };
    if (guest.trial) v35LoadFile(_tp.url, build);
    else if (first.type && first.type !== 'bichon') v35EnsureType(first.type, build);
    else v35LoadFile('assets/pets_fix/bichon_rigged_v4_stretchfix.glb', build);
    return guest;
  }
  /* v4.16 (48번): 동행견 걷기/서기 애니메이션 공통 헬퍼 (speed > 0.05 일 때 Walk 재생 · static 폴백은 바운스)
     3차 모션: 빠른 이동(fast) = GallopHybrid → Gallop → Trot 1.25x → Walk 1.25x (v4FastClipName) · 느린 산책은 Walk 유지 */
  function v35GuestAnim(g, moving, dt, fast){
    if (!g) return;
    if (g.mixer){
      var act = null, fastNm = null;
      if (g.actions){
        fastNm = (fast && moving) ? v4FastClipName(g) : null;
        if (fastNm) act = g.actions[fastNm];
        else if (!moving && V4STR.act && V4STR.act.on && g === ESCORT.guest && g.actions[V4STR_ACTS[V4STR.act.name].clip]) act = g.actions[V4STR_ACTS[V4STR.act.name].clip];   // 3차 모션: 냄새 맡기·앉기 전용 클립(v5 계열)
        else act = (moving && g.actions['Walk']) ? g.actions['Walk'] : (g.actions['Idle'] || g.actions['Walk'] || null);
      }
      var ts = fastNm ? v4FastTs(fastNm, (MOVE_ON && window.Movement && Movement.get('dog')) ? Movement.get('dog').frameSpd : 0.98) : (moving ? 1.25 : 1.0);   /* Walk · Trot 1.25x · Gallop 은 실제 속도에 맞춤 */
      if (act && g.cur !== act){
        try { if (g.cur) g.cur.fadeOut(0.18); } catch (e0) {}
        try { act.reset(); act.setLoop(THREE.LoopRepeat, Infinity); act.setEffectiveTimeScale(ts); act.fadeIn(0.18).play(); } catch (e1) {}
        g.cur = act;
      } else if (act && g.cur === act){
        try { act.setEffectiveTimeScale(ts); } catch (e2) {}
      }
      try { g.mixer.update(dt); } catch (e3) {}
    } else if (g.model){
      if (moving){ g.bob += dt * 9; g.model.position.y = Math.abs(Math.sin(g.bob)) * 0.035; }
      else g.model.position.y = 0;
    }
  }
  /* v4.16 (49번): 실제로 모델이 있고 · 보이고 · 불투명할 때만 목줄을 표시한다 (목줄 고아 0) */
  function v4GuestLeashReady(g){
    if (!g || !g.root || !g.model || g.dead) return false;
    if (!g.root.visible || !g.root.parent) return false;
    if (!g.model.visible) return false;
    var sc = g.root.scale; if (sc && (Math.abs(sc.x) < 0.05 || Math.abs(sc.y) < 0.05)) return false;
    var cnt = 0, maxOp = 0;
    try { g.model.traverse(function(o){ if (o.isMesh && o.visible){ cnt++; var op = (o.material && o.material.opacity != null) ? o.material.opacity : 1; if (op > maxOp) maxOp = op; } }); } catch (e) {}
    return cnt > 0 && maxOp >= 0.85;
  }
  function v35EscortStart(kId, guestName){
    if (ESCORT.phase !== 'idle' || S.strolling) return false;
    if (typeof V36_TOOL !== 'undefined' && V36_TOOL.anim){ V36_TOOL.anim = null; try { v36HideTools(); } catch (eTh) {} }   // v4.16 (48번): 도구 동작 중이면 정리하고 출발
    ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    var k = null;
    if (kId && ROSTER.kennels[kId]) k = ROSTER.kennels[kId];
    else if (kId && V52.rooms[kId]){   // 12차 ①: 꼬물이방·쪼꼬미방·고양이방·사무실 — 그 아이가 있을 때만, 방 안으로 걸어 들어가기 시작
      k = v52EscK(kId, guestName); if (!k || !v52EscWalkIn(k)) return false;
    } else {
      // 가장 가까운 견사 (비어 있지 않은 곳)
      var H = S.human && S.human.root.position; var bd = 1e9;
      Object.keys(ROSTER.kennels).forEach(function(id){ var kk = ROSTER.kennels[id]; if (kk.guestOut || !kk.items.length) return; var d = H ? Math.hypot(H.x - kk.cx, H.z - kk.cz) : 0; if (d < bd){ bd = d; k = kk; } });
    }
    if (!k){ if (!S.strolling) startStrollPlain(); return false; }
    /* v4 QA Q7(12-28): 대기열 이름 = 실제로 데려올 그 아이(k.items — k.names 와 순서가 다를 수 있음)로 통일
       — 시작 때 다른 이름, 완료 때 다른 이름이 섞여 대기열에 남던 버그 제거 */
    var _gItem = v4KenGuest(k, guestName) || (k.items && k.items[0]) || null;
    var _gName = (_gItem && _gItem.name) || guestName || (k.names && k.names[0]) || '아이';
    guestName = _gName;
    ESCORT.phase = 'go'; ESCORT.k = k; ESCORT.t = 0; ESCORT.guestName = guestName; ESCORT.waitOut = 0;
    /* ② 대기열 등록은 아이 ID 기준(견사 k.id 금지) · walkId 를 ESCORT 에 보관해 완료·보상을 한 이벤트로 묶는다 */
    ESCORT.queued = V52ESC.queued = !!v4CareFindDog((_gItem && _gItem.id) || '', _gName);   // 12차 ① · 14차 ①(모든 견사): 원래 대기열에 있던 아이면 취소해도 남긴다
    try { var _ce = v4CareAdd('walk', { dogId: v4CareDogKey((_gItem && _gItem.id) || '', _gName), name: _gName, room: k.id }); ESCORT.walkId = (_ce && (_ce.walkId || _ce.id)) || ''; } catch (eCa0) { ESCORT.walkId = ''; }
    try { v37BarkFor(_gItem); } catch (eBk) {}   // 로우파이 울음 — 산책 시작 1회
    ROSTER.pinKey = null; ROSTER.pinUntil = 0; ROSTER.muteUntil = 0;
    S.mode = 'Walk'; updateUI();
    if (k.room52){ toast(guestName + ' 데리러 ' + v4Ro(k.full) + ' 들어가는 중...'); return true; }   // 12차 ①: 이미 걷기 시작했다
    v49StartRoute(v49RouteToKennel(k), true);   // v4.9: 보호소 안쪽 통로 → 견사 앞 (담 밖 직선 질주 0)
    toast((guestName || k.names[0]) + ' 견사 안쪽 통로로 들어가는 중...');
    return true;
  }
  function v35EscortBringOut(){
    var k = ESCORT.k; if (!k) { ESCORT.phase = 'idle'; return; }
    var guest = v35MakeGuest(k, ESCORT.guestName); if (!guest){ ESCORT.phase = 'idle'; startStrollPlain(); return; }
    k.guestOut = true;
    k.items.forEach(function(it){ it.root.visible = false; });
    ESCORT.guest = guest;
    ROSTER.guest = guest;
    guest.root.position.set(k.cx, 0, k.cz);
    var stand = v49KennelStand(k);
    var outRoute = v4RouteOutTo(k);         // 견사 앞 → 통로 → 출구 → 산책 시작 자리
    // v4.16 (48번): 견사 안(cx) → 문 안쪽(in) → 문(door) → 복도 중심선 → 동쪽 출구 → 운동장 (순간이동 0)
    var _dstep = (typeof v4KenDoorStep === 'function') ? v4KenDoorStep(k) : null;   // 견사 가운데 통로 → 문 중심 → 문 밖 한 걸음
    ESCORT.path = [{ x: k.cx, z: k.cz }, { x: k.inX, z: k.inZ }, { x: k.doorX, z: k.doorZ }].concat(_dstep ? [_dstep] : [], outRoute);
    ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    ESCORT.phase = 'out';
    if (k.room52){ outRoute = v52EscLeg(S.human.root.position, v49YardStart()); V52ESC.goal = outRoute[outRoute.length - 1]; }   // 12차 ①: 사람은 방 안 선 자리에서 바로 문으로
    // 사람도 같은 통로로 함께 걸어 나온다 (3차 모션: 문 앞 마중 인사 → 함께 출발)
    ESCORT.greet = MOVE_ON ? { t: 0, on: false, route: outRoute } : null;
    if (!MOVE_ON) v49StartRoute(outRoute, false);
    showBubble('human', '같이 나가자!', 1600, 'happy');   // v4.16 (47번): '나와~' 교정
  }
  function v4WalkTwinTick(){   // 산책 데려 나온 아이와 같은 이름의 운동장 아이는 잠깐 숨긴다 (레오가 둘로 보이던 것)
    var g = ESCORT.guest, s = S.strolling ? (S.strollGuest || S.edgeDog) : null;
    (ROSTER.npcs || []).forEach(function(n){
      if (!n || !n.root) return;
      var twin = !!((g && g !== n && g.name === n.name) || (s && s !== n && s.name === n.name));
      if (twin){ if (!n.walkHidden){ n.walkHidden = true; n.walkWas = n.root.visible; } n.root.visible = false; }
      else if (n.walkHidden){ n.walkHidden = false; n.root.visible = n.walkWas !== false; }
    });
  }
  function v4EscortCatOut(){ return ESCORT.phase === 'out' && !!ESCORT.guest; }   // 데리고 나오는 중 — 화면 톡으로 사라지지 않는다
  function v4EscortPreMeet(){ return !S.strolling && (ESCORT.phase === 'go' || ESCORT.phase === 'out'); }
  function v4EscortMate(d){   // 지금 데리러 가는(데리고 나오는) 바로 그 아이 — 쓰다듬기·꼬리 흔들기는 취소 사유가 아니다
    return !!(d && ESCORT.k && (d === ESCORT.guest || (d.name === ESCORT.guestName && (ESCORT.k.items || []).indexOf(d) >= 0)));
  }
  function v4EscortCancelEarly(why){
    if (S._arriving || !v4EscortPreMeet() || v4EscortCatOut()) return false;
    var k = ESCORT.k, g = ESCORT.guest, wid = ESCORT.walkId, queued = ESCORT.queued;
    if (g){
      g.dead = true;   // 늦게 로드되는 모델 빌드 차단
      try { if (g.root && g.root.parent) g.root.parent.remove(g.root); v4AORemove(g.root); } catch (e0) {}
    }
    if (k){ (k.items || []).forEach(function(it){ it.root.visible = true; }); k.guestOut = false; }
    ESCORT.phase = 'idle'; ESCORT.k = null; ESCORT.guest = null; ESCORT.path = null; ESCORT.guestName = null; ESCORT.greet = null; ESCORT.walkId = ''; ESCORT.queued = false;
    ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    ROSTER.guest = null; S.edgeDog = null; S.strollGuest = null; V52ESC.goal = null;
    LEASH.visible = false; if (LEASH.mesh) LEASH.mesh.visible = false; V37LEASH.d = 0; V37LEASH.target = null;
    S.tapActive = false; S.tapTarget = null; S.tapRoute = null; S.tapGoal = null; S.stuck = null; S.escape = null; S.unstuck = null; S.blockT = 0; S.tapHumanSpd = 0;
    if (MOVE_ON){ try { Movement.unbindDog(); Movement.clearHuman(); v4RouteBase(); } catch (e1) {} }
    S.mode = 'Idle'; applyMode(); updateUI();
    if (wid && !queued){   // 이번에 새로 넣은 산책 대기열만 지운다 (원래 있던 아이는 그대로)
      var q = v4CareQueue();
      for (var i = q.length - 1; i >= 0; i--) if (q[i] && (q[i].walkId === wid || q[i].id === wid)) q.splice(i, 1);
      v4CareSave();
    }
    V4ESC_C.n++; V4ESC_C.last = String(why || ''); V4ESC_C.at = Date.now();
    v4SyncWalkBtn();
    /* 접은 산책의 안내는 내리고, 새 동작이 아무 안내도 띄우지 않을 때만 취소 안내를 보여 준다 */
    var old = function(key, text){ return /^(?:careadd:|vcwalk$)/.test(key) || /(?:견사 안쪽 통로로|데리러 .*) 들어가는 중/.test(text); }, tEl = v4Dom('v4toast');
    V4TQ.list = V4TQ.list.filter(function(t){ return !old(t.key, t.text); });
    if (V4.toastKey && old(V4.toastKey, tEl ? tEl.textContent : '')) v4HideToast();
    var seen = function(){ var m = window.Map2dLive; return V4.toastKey + '|' + V4TQ.list.length + '|' + (m && m.isOpen() ? m.probe().toast : ''); }, seen0 = seen();
    if (why !== 'pick') setTimeout(function(){ if (seen() === seen0) v4Toast('산책은 다음에 가요', null, 1600, 'escpre'); }, 0);   // 아이만 바꿔 고른 것이면 산책은 그대로 간다
    return true;
  }
  function v35EscortReturn(){
    if (ESCORT.phase === 'idle') return false;
    if (!ESCORT.k && ESCORT.phase === 'stroll'){
      try { if (ESCORT.guest){ ESCORT.guest.waitU = 1500; ESCORT.guest.tgt = null; } } catch (eNk0) {}
      ESCORT.guest = null; ESCORT.guestName = null; ESCORT.phase = 'idle'; ESCORT.path = null; ESCORT.greet = null; ESCORT.walkId = ''; ROSTER.guest = null; S.edgeDog = null; S.strollGuest = null;
      try { if (MOVE_ON) Movement.clearHuman(); } catch (eNk1) {}
      if (typeof stopStrollPlain === 'function') stopStrollPlain();
      return true;
    }
    if (!ESCORT.k) return false;
    var k = ESCORT.k;
    if (k.room52 && ESCORT.phase === 'go'){ v52EscCancel(); v4WalkStop(); return true; }   // 12차 ①
    if (S.strolling) stopStrollPlain();
    if (typeof V4DETOUR !== 'undefined' && V4DETOUR.active){ try { v4DetourResume(); } catch (eDt) {} }   // 12차 보완: 산책 중 잠깐 들르는(detour) 도중 복귀를 부르면 도착 이벤트를 detour 가 먹고 고착되던 것
    if (ESCORT.phase === 'go' && !ESCORT.guest){   // v3.8: 데리러 가는 중 취소 — 손님 없는 'in' 고착 방지
      ESCORT.phase = 'idle'; ESCORT.k = null; ESCORT.path = null; ESCORT.guestName = null; ESCORT.guest = null; ROSTER.guest = null; ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.walkId = '';
      if (S.tapActive){ S.tapActive = false; S.tapTarget = null; S.tapRoute = null; }
      S.mode = 'Idle'; applyMode(); updateUI();
      return true;
    }
    if (ESCORT.phase === 'in'){ return false; }   // 이미 견사 안으로 들어가는 중 — 끝날 때까지
    ESCORT.greet = null; ESCORT.phase = 'back'; ESCORT.waitOut = 0; ESCORT.bubBackT = 0; ESCORT.bubT = 0;
    S.mode = 'Walk'; updateUI();
    v49StartRoute(v49RouteToKennel(k), true);      // 같은 안쪽 통로로 되돌아간다
    toast((ESCORT.guestName || k.names[0]) + ' 다시 데려다주는 중...');
    return true;
  }
  function v35EscortAtKennelOut(){
    var k = ESCORT.k; if (!k) { ESCORT.phase = 'idle'; return; }
    var g = ESCORT.guest;
    var stand = v49KennelStand(k);
    var sx = (g && g.root) ? g.root.position.x : stand.x;
    var sz = (g && g.root) ? g.root.position.z : stand.z;
    // v4.16 (48번): 순간이동 금지 — 지금 자리 → (복도· 가까운 입구·A*) → 문(door) → 안(in) → 칸 중심(cx)
    // v4 QA(12-28): 돌아갈 때도 대상 아의 방 기준 더 가까운 입구(좌·우)로
    var path = [{ x: sx, z: sz }];
    if (k.room52){   // 12차 ①: 아직 방 밖이면 문으로 들어와서, 이미 들어왔으면 바로 제자리로
      if (v52RoomAt(sx, sz) !== k.room52) path = path.concat(v52EscLeg({ x: sx, z: sz }, { x: k.doorX, z: k.doorZ }), [{ x: k.inX, z: k.inZ }]);
      path.push({ x: k.cx, z: k.cz }); ESCORT.path = path; ESCORT.t = 0; ESCORT.phase = 'in'; ESCORT.bubT = 0;
      return;
    }
    path = path.concat(v49RouteToKennelFrom(k, sx, sz));
    path.push({ x: k.doorX, z: k.doorZ }); path.push({ x: k.inX, z: k.inZ }); path.push({ x: k.cx, z: k.cz });
    ESCORT.path = path;
    ESCORT.t = 0; ESCORT.phase = 'in'; ESCORT.bubT = 0;
  }
  function v35EscortFinishIn(){
    var k = ESCORT.k;
    var _pay = !MOVE_ON || (ESCORT.phase === 'in' && !!ESCORT.guest && Movement.work.once(ESCORT.walkId ? 'walk:' + ESCORT.walkId : ''));   // 3차 모션: 견사 안까지 데려다준 산책만 · 산책 1번당 정확히 1회
    var _gWalkName = (ESCORT.guest && ESCORT.guest.name) || ESCORT.guestName || '';   // v4 QA Q7(12-28): 실제로 산책한 그 아이 이름
    var _gWalkId = ESCORT.walkId || '';   // ② 완료 이벤트(walkId) — 대기열 삭제·코인 지급을 한 번만
    if (ESCORT.guest){
      ESCORT.guest.dead = true;   // v4.16 (49번): 늦게 로드되는 비동기 모델 빌드 차단
      if (ESCORT.guest.root && ESCORT.guest.root.parent) ESCORT.guest.root.parent.remove(ESCORT.guest.root);
      v4AORemove(ESCORT.guest.root);   // 9차 ⑦
    }
    if (k){
      k.guestOut = false;
      k.items.forEach(function(it){ it.root.visible = true; });
    }
    ESCORT.guest = null; ESCORT.greet = null; ROSTER.guest = null; ESCORT.k = null; ESCORT.phase = 'idle'; ESCORT.path = null; ESCORT.guestName = null; ESCORT.walkId = ''; ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    if (MOVE_ON){ try { Movement.unbindDog(); } catch (eMvU) {} }   // movement.js: 동행견 액터 해제
    S.edgeDog = null; S.strollGuest = null;
    // v4.16 (49번): 종료 즉시 목줄 고아 숨김
    try { LEASH.visible = false; if (LEASH.mesh) LEASH.mesh.visible = false; V37LEASH.d = 0; V37LEASH.target = null; } catch (eLh) {}
    S.mode = 'Idle'; applyMode(); updateUI();
    try { v4CareFinishWalk(_gWalkName, _gWalkId); } catch (eCf) {}
    if (_pay) try { v4WalkRewardFinish(k, _gWalkName, _gWalkId); } catch (eR) {}          // v4.9: 산책 완료 보상 (코인 · 경험치)
    try { if (typeof V4WALKQ !== 'undefined') V4WALKQ.pending = true; } catch (eQ) {}   // 산책 개편: 끝나면 대기열 다음 아이로 이어서 출발
    try { if (k){ v49StartRoute(v49RouteFromKennel(k), false); V4DOORF.out = { side: v4SideOf(k), route: S.tapRoute }; } } catch (eOut) {}   // 사람도 같은 통로로 밖으로 걸어 나온다 (9차 ⑧: 그동안 반대쪽 통로 문 닫힘)
  }
