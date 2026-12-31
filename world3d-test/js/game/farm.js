/* world3d · js/game/farm.js — 소품 불러오기·밭일·똥·옷장 장착
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function prepProp(obj){
    obj.traverse(function(o){
      if (o.isMesh){
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        if (o.material && o.material.isMeshStandardMaterial){ o.material.side = THREE.FrontSide; }
      }
    });
    return obj;
  }
  function loadPhase2Assets(){
    var jobs = [];
    Object.keys(CORE_URLS).forEach(function(k){
      jobs.push(loadGLB(CORE_URLS[k]).then(function(g){ P2.glb[k] = g; }));
    });
    YARD_PROPS.forEach(function(pd){
      if (pd[0] === 'watering_can_static') return;
      jobs.push(loadGLB(pd[1]).then(function(g){ P2.glb[pd[0]] = g; }));
    });
    PET_ITEMS.forEach(function(it){
      if (it.file || it.mode === 'rigid' && it.s) return;   // v3.5: V2 겨울 펫 아이템은 장착할 때 지연 로딩
      jobs.push(loadGLB('assets/pet_items/' + it.id + '.glb').then(function(g){ P2.itemTpl[it.id] = g; }));
    });
    /* v4 QA Q12(12-28): 옛 부위별 파트 GLB(human_parts/* — TRELLIS 전 김장조끼 등)는 내려받지도 않는다 */
    return Promise.all(jobs);
  }
  function setupPhase2(){
    P2.hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    P2.hitMat.visible = false;   // 12-30: 안 보이는 누름 상자는 그리지 않는다 (광선 판정은 재질의 visible 을 보지 않아 탭은 그대로)

    // ① 운동장 소품 6종 + 물뿌리개(정적 데코) — 1 wu = 2 m 규칙 · y=0 접지
    YARD_PROPS.forEach(function(pd){
      var tpl = pd[0] === 'watering_can_static' ? P2.glb['watering_can'] : P2.glb[pd[0]];
      if (!tpl) return;
      var m = tpl.scene.clone(true);
      prepProp(m);
      if (pd[0].indexOf('tool_') === 0){
        // v4.16 (22번): 빗자루·호미·삽·쓰레받기는 공중에 서 있지 않고 바닥에 자연스럽게 눕힌다 + 현실 비율로 축소
        var wrap = new THREE.Group();
        m.scale.setScalar(pd[5]);
        m.rotation.order = 'YXZ';
        m.rotation.x = deg(90);   // 세로로 서 있던 도구를 옆으로 눕혀 바닥에 접지
        m.updateMatrixWorld(true);
        var tb = new THREE.Box3().setFromObject(m);
        m.position.set(-(tb.min.x + tb.max.x) / 2, -tb.min.y, -(tb.min.z + tb.max.z) / 2);
        wrap.add(m);
        wrap.position.set(wx(pd[2]), 0, wz(pd[3]));
        wrap.rotation.y = deg(pd[4]);
        S.scene.add(wrap);
        pd.push(wrap);
      } else {
        m.position.set(wx(pd[2]), 0, wz(pd[3]));
        m.rotation.y = deg(pd[4]);
        m.scale.setScalar(pd[5]);
        S.scene.add(m);
        pd.push(m);
        try { v4AOAdd(m, Math.max(0.12, Math.max(pd[0] === 'snowman' ? 0.26 : 0.13, pd[0] === 'rope_toy' ? 0.10 : 0.15)), 0.9, { y: 0.018 }); } catch (eAO4) {}
      }
    });

    // ② v3.6 (#37): 화단 F-01~F-08 = 2줄 × 6칸 = 12칸(총 96칸) · 바깥 큰 논밭(왼쪽 31 · 오른쪽 23 · 아래 1 = 55칸)도 2D v25.20 처럼 농사 가능
    P2.beds.length = 0; P2.slots.length = 0;
    (L.gardens || []).forEach(function(pl){
      var rr = polyRect(pl.poly, pl.rot || 0);
      var cxW = wx(rr.center[0]), czW = wz(rr.center[1]);
      var wW = wl(rr.w), dW = wl(rr.d);
      var a = deg(rr.rot);
      var Ux = Math.cos(a), Uz = Math.sin(a), Vx = -Math.sin(a), Vz = Math.cos(a);
      var isBed = pl.garden === 'F';
      var bed = { id: pl.id, name: pl.name || pl.id, whole: !!pl.whole, garden: pl.garden, kind: pl.kind, center: [cxW, czW], rot: rr.rot, w: wW, d: dW, slots: [] };
      // 밭 탭 영역 (보이지 않는 판)
      var pick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.08, wW - 0.05), 0.07, Math.max(0.08, dW - 0.04)), P2.hitMat);
      pick.position.set(cxW, 0.10, czW);
      pick.rotation.y = -a;
      pick.userData.pick = { type: 'plot', ref: bed };
      S.scene.add(pick);
      P2.pick.push(pick);
      var slotsXY = [];
      if (isBed){
        var NS = 6, span = wW - 0.46, rows = [-dW * 0.22, dW * 0.22];
        for (var r = 0; r < 2; r++) for (var i = 0; i < NS; i++){
          var u = -span / 2 + i * (span / (NS - 1));
          slotsXY.push({ u: u, v: rows[r] });
        }
      } else {
        // 바깥 논밭 = 2D v25.20 의 한 칸(L-xx/R-xx/W-01) 그대로 1슬롯 (눈에 보이는 밭 모양의 한가운데)
        slotsXY.push(v4BedShape(bed, pl.poly));
      }
      slotsXY.forEach(function(sv, idx){
        var sx = cxW + Ux * sv.u + Vx * sv.v, sz = czW + Uz * sv.u + Vz * sv.v;
        var anchor = new THREE.Group();
        anchor.position.set(sx, isBed ? 0.052 : 0.06, sz);
        S.scene.add(anchor);
        var slot = { id: pl.id + '-' + (idx + 1), bed: bed, idx: idx, u: sv.u, v: sv.v, x: sx, z: sz, stage: 0, seq: 0, anchor: anchor, mesh: null };
        bed.slots.push(slot);
        P2.slots.push(slot);
      });
      P2.beds.push(bed);
    });

    // ③ 똥 (v3.4 #25·#26: 15~20분 간격 · 최대 5개 · 치운 id 원장 저장/복원 — 22초 무한 리젠 폐지)
    P2.poops.length = 0;   // 6차 패치: initPoop3() 는 명단·견사가 만들어진 뒤에 부른다 (주인 자리를 알아야 생성·보정 가능)

    // ④ 강아지 3종(v5) 터치 판정 구
    if (S.dogs){
      S.dogs.forEach(function(dg, i){
        dg.ownMesh = null;
        dg.model.traverse(function(o){ if (!dg.ownMesh && o.isSkinnedMesh) dg.ownMesh = o; });   // 악세서리 장착 전에 강아지 원본 스킨 메시 확보
        var hit = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), P2.hitMat);   // root 배율(≈0.466) → 월드 반지름 ≈0.17 wu
        hit.position.set(0, 0.43, 0);
        dg.root.add(hit);
        hit.userData.pick = { type: 'dog', ref: dg };
        P2.pick.push(hit);
        dg.trick = null;
        dg.nextAct = performance.now() + 5000 + i * 3500;
        dg.stuck = null; dg.lostT = 0; dg.navPath = null; dg.navI = 0; dg.catchUp = null;   // v3.2: 끼임·합류 상태
      });
    }
    P2.ready = true;
    opInit();   // v3.2: 운영자 소품 편집(저장 좌표 복원 + 히트판)
    try { v35SetupRoster(); } catch (e) { console.warn('v35 roster', e); }   // v3.5: 실제 보호소 로스터 · 견사 아이들 · 이름표
    initPoop3();   // 똥 (6차 패치: 명단 다음)
  }
  function poopOwners(){
    return ((typeof ROSTER !== 'undefined' && ROSTER.npcs) || []).filter(function(n){ return n && n.name && n.home && !n.visitor; });
  }
  /* 똥 자리 = 걸어서 닿고 눈에 보이는 바깥 땅 — 견사 칸·복도·방·화단·개천은 제외. 산책길 대부분이 정문 밖 논길이라 울타리 밖도 된다 */
  function v4PoopSpotOk(x, z){
    return !!(NAV.ready && navReachable(x, z) && !navSoftAt(x, z) && !v4KenAt(x, z, 0.02) && !v49InCorridor(x, z) && !v52RoomAt(x, z) && !v36InRiver(x, z));
  }
  function v4PoopSpotForOwner(ow){   // 운동장 아이 = 자기 자리 주변, 울타리를 안 나가고 닿는 곳 (12번 다 실패하면 null = 생성 안 함)
    try {
      for (var t = 0; t < 12; t++){
        var ang = Math.random() * Math.PI * 2, rr = 0.22 + Math.random() * 0.42;
        var x = ow.home.x + Math.cos(ang) * rr, z = ow.home.z + Math.sin(ang) * rr;
        if (v4PoopSpotOk(x, z) && v4InFence(x, z) && v4FenceReach(x, z)) return { x: x, z: z };
      }
    } catch (e) {}
    return null;
  }
  function v4PoopRepair(rec){   // 저장돼 있던 똥: 견사 안이면 없앤다(false) · 못 닿는 자리면 안쪽으로 옮긴다 (못 옮기면 false)
    if (!isFinite(rec.mx) || !isFinite(rec.my)) return false;
    var x = wx(rec.mx), z = wz(rec.my), sp = null;
    if (v4KenAt(x, z, 0.02)) return false;
    if (v4PoopSpotOk(x, z)) return true;
    poopOwners().forEach(function(o){ if (!sp && o.key === rec.ownerKey) sp = v4PoopSpotForOwner(o); });
    if (!sp) sp = v4FenceNearest(x, z, 60);
    if (!sp || !v4PoopSpotOk(sp.x, sp.z)) return false;
    rec.mx = sp.x * CO.ws + CO.cx; rec.my = sp.z * CO.ws + CO.cy;
    return true;
  }
  function findDogByKey(key){
    if (!key) return null;
    if (typeof ROSTER !== 'undefined' && ROSTER.dogs){ for (var r = 0; r < ROSTER.dogs.length; r++) if (ROSTER.dogs[r] && ROSTER.dogs[r].key === key) return ROSTER.dogs[r]; }
    if (S.dogs){ for (var i = 0; i < S.dogs.length; i++) if (S.dogs[i] && S.dogs[i].key === key) return S.dogs[i]; }
    if (S.dog && S.dog.key === key) return S.dog;
    return null;
  }
  function poopDelay(){ return POOP3.MIN_MS + Math.random() * (POOP3.MAX_MS - POOP3.MIN_MS); }
  function poopLoad(){
    var st = null; try { st = JSON.parse(localStorage.getItem(POOP3.KEY) || 'null'); } catch (e) {}
    if (!st || st.v !== 1 || !Array.isArray(st.live) || !st.cleaned || typeof st.cleaned !== 'object'){
      st = { v: 1, inited: false, nextAt: 0, live: [], cleaned: {}, seq: 1 };
    }
    if (!(st.seq > 0)) st.seq = 1;
    POOP3.ST = st; return st;
  }
  function poopSave(){ try { localStorage.setItem(POOP3.KEY, JSON.stringify(POOP3.ST)); } catch (e) {} }
  function poopState(){ return POOP3.ST || poopLoad(); }
  function poopSpawnModel(rec){
    var g = new THREE.Group();
    g.position.set(wx(rec.mx), 0, wz(rec.my));
    var m = P2.glb['poop'].scene.clone(true);
    prepProp(m);
    m.scale.setScalar(0.62);
    m.rotation.y = deg((rec.didx || 0) * 57 + 13);
    g.add(m);
    var hit = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), P2.hitMat);   // v4 수정: 똥 탭 판정 반지름 0.13 → 0.24 (넉넉한 히트 여유)
    hit.position.y = 0.16;
    g.add(hit);
    S.scene.add(g);
    var po = { id: rec.id, owner: rec.owner || '', ownerKey: rec.ownerKey || '', mx: rec.mx, my: rec.my,
      group: g, mesh: m, x: g.position.x, z: g.position.z, alive: true, dieT: -1, hit: hit };
    hit.userData.pick = { type: 'poop', ref: po };
    P2.poops.push(po); P2.pick.push(hit);
    return po;
  }
  function poopAddLive(mx, my, owner, now){
    var st = poopState();
    var rec = { id: 'p' + now.toString(36) + '_' + (st.seq++), mx: mx, my: my, owner: owner.name, ownerKey: owner.key, didx: (st.seq * 7) % 10, at: now };
    st.live.push(rec); poopSave();
    return poopSpawnModel(rec);
  }
  function poopRemove(po){   // 바닥·저장·탭 판정에서 내린다 (보상 없음)
    var st = poopState();
    po.alive = false; po.dieT = 0;
    st.live = st.live.filter(function(r){ return r.id !== po.id; });
    for (var i = P2.pick.length - 1; i >= 0; i--){
      if (P2.pick[i].userData.pick && P2.pick[i].userData.pick.ref === po) P2.pick.splice(i, 1);
    }
  }
  function poopSpawnOne(now){   // 운동장 아이 차례
    var st = poopState();
    if (st.live.length >= POOP3.MAX) return null;
    var ows = poopOwners(); if (!ows.length) return null;
    var liveXZ = st.live.map(function(r){ return { x: wx(r.mx), z: wz(r.my) }; });
    for (var t = 0; t < 12; t++){
      var ow = ows[(Math.random() * ows.length) | 0];
      var sp = v4PoopSpotForOwner(ow); if (!sp) continue;
      if (S.human && Math.hypot(sp.x - S.human.root.position.x, sp.z - S.human.root.position.z) < 0.55) continue;
      var bad = false; for (var i = 0; i < liveXZ.length; i++) if (Math.hypot(sp.x - liveXZ[i].x, sp.z - liveXZ[i].z) < 0.35) bad = true;
      if (bad) continue;
      var mx = sp.x * CO.ws + CO.cx, my = sp.z * CO.ws + CO.cy;
      st.nextAt = now + poopDelay();
      return poopAddLive(mx, my, ow, now);
    }
    return null;
  }
  function initPoop3(){
    var st = poopLoad();
    var now = Date.now();
    st.live = st.live.filter(function(rec){ return rec && rec.id && !st.cleaned[rec.id] && v4PoopRepair(rec); });   // 견사 안에 남아 있던 똥은 여기서 사라진다
    poopSave();
    // 살아있는 똥 복원 (원장에 이미 치운 id 는 절대 되살아나지 않는다)
    st.live.forEach(function(rec){ if (!rec || !rec.id || st.cleaned[rec.id]) return; if (!P2.poops.some(function(p){ return p.id === rec.id; })) poopSpawnModel(rec); });
    st.live = st.live.filter(function(rec){ return rec && rec.id && !st.cleaned[rec.id]; });
    if (!st.inited || !st.nextAt || st.nextAt < now - 24 * 3600000){
      st.inited = true;
      st.nextAt = now + poopDelay(); poopSave();
    }
  }
  function poopTick(now){
    var st = poopState(); if (!st || !P2.ready) return;
    var t = Date.now();
    if (t < st.nextAt) return;
    if (st.live.length >= POOP3.MAX){ st.nextAt = t + 5 * 60000; poopSave(); return; }   // 한도 꽉 차면 5분 뒤 재확인
    var po = poopSpawnOne(t);
    if (!po){ st.nextAt = t + 5 * 60000; poopSave(); }
  }
  function v4WorkOf(kind){ return V4WORK[kind === 'poop' && v4ToolPicks().clean === 'broom' ? 'sweep' : kind]; }
  function v36HandBone(side){
    var H = S.human; if (!H) return null;
    if (V36_TOOL.hand[side] && V36_TOOL.hand[side].parent) return V36_TOOL.hand[side];
    var names = side === 'L' ? ['LeftHand', 'mixamorig:LeftHand', 'mixamorigLeftHand', 'HandL', 'Hand_L', 'L_Hand'] : ['RightHand', 'mixamorig:RightHand', 'mixamorigRightHand', 'HandR', 'Hand_R', 'R_Hand'];
    var b = null;
    for (var i = 0; i < names.length && !b; i++) b = H.model.getObjectByName(names[i]);
    if (!b) H.model.traverse(function(o){ if (!b && o.isBone && names.indexOf(o.name) >= 0) b = o; });
    if (!b && side === 'R'){ H.model.traverse(function(o){ if (!b && o.isBone && /hand/i.test(o.name)) b = o; }); }
    if (!b){ H.model.traverse(function(o){ if (!b && o.isBone && /hand/i.test(o.name)) b = o; }); }
    V36_TOOL.hand[side] = b || null;
    return b;
  }
  function v4WorkTurn(o){   // 그쪽으로 돌아서는 데 걸리는 시간 (mvFaceTo = 초당 1.8 라디안)
    var R = S.human.root, a = Math.atan2(o.x - R.position.x, o.z - R.position.z) - R.rotation.y;
    return MOVE_ON ? Math.max(0, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) - 0.25) / 1.8 : 0;
  }
  function v4ToolQuat(ax, face, out){   // y축 = 도구가 뻗는 쪽, z축 = 날이 보는 쪽
    var y = ax.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(), x = y.clone().cross(z);
    return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  function v4ToolLoad(key){   // 한 번만 받아서 계속 쓴다 (옷을 갈아입어도 그대로)
    if (V36_TOOL.tpl[key]) return;
    var df = V4TOOLDEF[key], g = V36_TOOL.tpl[key] = new THREE.Group(); g.visible = false;
    loadGLB('assets/tools/' + key + '.glb').then(function(gltf){
      var m = gltf.scene;
      m.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
      v4ToolTint(key, m);   // 상점에서 산 색
      var box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3()), V = function(a){ return new THREE.Vector3(a[0], a[1], a[2]); };
      m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2).sub(V(df.grip));   // 쥐는 곳을 원점으로
      var turn = new THREE.Group(); turn.add(m); v4ToolQuat(V(df.ax), V(df.face), turn.quaternion).invert();
      g.userData.max = Math.max(sz.x, sz.y, sz.z); g.add(turn);
    }, function(){ delete V36_TOOL.tpl[key]; });
  }
  /* 도구를 손에 쥐여 준다: at = 손바닥(월드), ax · face = 도구가 향할 쪽(월드) */
  function v4ToolPut(side, key, at, ax, face){
    var g = V36_TOOL.tpl[key], b = v36HandBone(side); if (!g || !g.userData.max || !b) return;
    if (g.parent !== b) b.add(g);
    b.updateWorldMatrix(true, false);
    g.scale.setScalar(S.human.height * V4TOOLDEF[key].len / g.userData.max / b.getWorldScale(_pv1).x);
    b.getWorldQuaternion(_pq1).invert(); g.quaternion.copy(_pq1.multiply(v4ToolQuat(ax, face, _pq2)));
    b.worldToLocal(g.position.copy(at));
    g.visible = true;
  }
  function v36HideTools(){
    Object.keys(V36_TOOL.tpl).forEach(function(k){ V36_TOOL.tpl[k].visible = false; });
  }
  function v36PlayTool(kind, target, dur, onDone){   // kind = V4WORK 의 작업 이름
    if (!S._arriving && v4ActionBusy()) return null;   // v4.16 (48번): 다른 동작 중 호미질·삽질 금지
    var wk = v4WorkOf(kind), ta = { kind: kind, t: 0, dur: dur || 1.2, done: false, onDone: onDone, target: target || null, p: { low: !!wk.kneel }, max: wk.bend, lean: 0, turn: 0 };
    if (target && V4WORK_HAND[kind]) ta.t = -v4WorkTurn(target);   // 돌아서는 동안은 음수 — 마주 본 뒤에 손을 뻗는다
    if (V36_TOOL.live) v4WorkClear(V36_TOOL.live);
    V36_TOOL.live = V36_TOOL.anim = ta;
    if (kind === 'weed' && target && target.deco){ target.wrap = target.copy(); target.show(false); }   // 심어 둔 풀은 숨기고, 똑같이 생긴 그 한 포기를 뽑는다
    ta.obj = target && (kind === 'poop' ? target.group : target.wrap) || null;   // 손에 들 진짜 물건
    if (ta.obj){ ta.p0 = ta.obj.position.clone(); ta.s0 = ta.obj.scale.clone(); ta.r0 = ta.obj.rotation.clone(); }
    v36HideTools();
    if (wk.R) v4ToolLoad(wk.R);
    if (wk.L) v4ToolLoad(wk.L);
    if (S.human && target && target.x != null){
      mvFaceTo(target.x, target.z);   // 1단계 코어: 즉시 덮어쓰기 대신 Movement 작업 응시(최대 1.8 rad/s) · ?move=0 이면 기존 즉시 회전
    }
    try { v4Sfx('dig'); } catch (eSfx) {}
    v4ToolSpark(target);
    return ta;
  }
  /* 3차 모션: 작업 보상 장부 — 시작하면 잠그고, 동작이 끝난 순간 1번만 지급. 중간에 다른 곳을 톡 하면 보상 없이 취소.
     ?move=0 에서는 false 를 돌려 기존 즉시 처리로 간다 */
  function v4WorkBegin(key, dur, grant){ return !!(MOVE_ON && window.Movement && Movement.work.begin(key, { dur: dur, grant: grant })); }
  function v4WorkBusy(){ return !!(MOVE_ON && window.Movement && Movement.work.busy()); }
  function v4WorkCancel(){
    if (!v4WorkBusy()) return false;
    Movement.work.cancel();
    try { if (P2.water){ P2.water.can.visible = false; if (P2.drops) P2.drops.forEach(function(d){ d.visible = false; }); P2.water = null; } } catch (e0) {}
    try { if (V36_TOOL.anim){ V36_TOOL.anim = null; v36HideTools(); } } catch (e1) {}
    try { if (V4ANIM.oneshot) v4AnimEndOneShot(false); } catch (e2) {}
    try { if (S.human && S.human.model) S.human.model.rotation.x = 0; } catch (e3) {}
    return true;
  }
  function v36StartPoopClean(po){
    if (!po || !po.alive) return;
    if (!v4PoopCleanOk(po)) return;   // 6차 패치: 울타리 밖·견사 밖에서는 치울 수 없다
    v4EscortCancelEarly('poop');   // 14차 ①
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번): 산책·동행·이동 중 똥 치우기 진입 금지 (목줄 고아 원인 차단)
    if (MOVE_ON && !v4WorkBegin('poop:' + po.id, 1.8 + v4WorkTurn(po), function(){ if (po.alive) cleanPoop(po); })) return;   // 3차 모션: 쓰레받기에 담아 든 뒤 1회 지급 · 이미 작업 중이면 무시
    if (S.human){ mvFaceTo(po.x, po.z); }   // 1단계 코어: Movement 작업 응시(즉시 반전 0)
    S.tapActive = false; S.tapTarget = null;
    if (S.mode !== 'Idle'){ S.mode = 'Idle'; applyMode(); updateUI(); }
    /* 1단계 대개편 C5-2: 톡! 1.5초 — 0.5초 반짝임(팝!) + 1.0초 선물 공개(+3 코인 · 고마워 말풍선 1.5초) · 실패/꽝/제한 문구 0% */
    if (po._loveT){ clearTimeout(po._loveT); po._loveT = 0; }
    try { sparkleAt(po.x, 0.14, po.z); } catch (eSp0) {}
    v36PlayTool('poop', po, 2.3, null);
    if (!MOVE_ON) po._loveT = setTimeout(function(){ po._loveT = 0; if (po.alive) cleanPoop(po); }, 500);
  }
  /* 작업 자세 — v4PetTick 에서 부른다(자리·방향이 정해진 뒤). 덧입힌 자세는 다음 프레임에 걷어 낸다.
     동작이 끝나거나 취소되면 어디서 멈췄든 v4WorkClear 한 곳에서 정리한다 */
  function v4WorkClear(ta){
    var o = ta.obj, tg = ta.target;
    if (S.human && S.human.model) S.human.model.rotation.x = 0;
    if (ta.os && V4ANIM.oneshot && V4ANIM.oneshot.id === ta.os) v4AnimEndOneShot(true);
    if (!o) return;
    if (ta.kind === 'weed' && (tg.pulled || tg.deco)){ if (o.parent) o.parent.remove(o); if (!tg.pulled) tg.show(true); return; }
    if (ta.kind === 'mouse' && !tg.alive) o.visible = false;
    if (ta.kind === 'poop' && !tg.alive) return;
    o.position.copy(ta.p0); o.scale.copy(ta.s0); o.rotation.copy(ta.r0);   // 취소 = 제자리로
  }
  function v4WorkCarry(){   // 똥을 치우러 가는 동안 호미와 쓰레받기를 들고 걷는다
    var po = S.pendingPoop && S.tapActive ? S.pendingPoop : V4DETOUR.active && V4DETOUR.kind === 'poop' && V4DETOUR.phase === 'go' ? V4DETOUR.data : null;
    return po && po.alive ? v4WorkOf('poop') : null;
  }
  function v4WorkPose(dt){
    var ta = V36_TOOL.anim, H = S.human, last = V36_TOOL.live;
    if (last && last !== ta){ V36_TOOL.live = null; v4WorkClear(last); }
    var cr = !H ? null : ta ? (ta.t < 0 && v4WorkOf(ta.kind).L ? v4WorkOf(ta.kind) : null) : v4WorkCarry();
    if (V36_TOOL.carry && !cr && !ta) v36HideTools();
    V36_TOOL.carry = !!cr;
    var B = (ta || cr) ? v4PetBones() : null; if (!B) return;
    var R = H.root, ry = R.rotation.y, h = H.height, up = V4PET_UP, f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(-f.z, 0, f.x);   // rt = 오른쪽
    var dir = function(a, b, c){ return new THREE.Vector3().addScaledVector(f, a).addScaledVector(rt, b).addScaledVector(up, c); };   // 앞 · 오른쪽 · 위
    var at = function(a, b, c){ return dir(a * h, b * h, c * h).add(R.position); };   // 사람 기준 자리 (키 = 1)
    if (cr){
      v4ToolLoad(cr.R); v4ToolLoad(cr.L);
      [['R', B.fore, B.hand, cr.R, cr.R === 'tool_broom' ? dir(0.75, 0.1, -0.45) : dir(0.55, 0.1, -0.8), dir(-0.5, 0, -0.5)], ['L', B.lfore, B.lhand, cr.L, dir(0.15, -0.05, -1), dir(1, 0, 0)]].forEach(function(q){
        if (!q[1] || !q[2]) return;
        var a = q[1].getWorldPosition(new THREE.Vector3()), b = q[2].getWorldPosition(new THREE.Vector3());
        v4ToolPut(q[0], q[3], b.clone().addScaledVector(b.clone().sub(a), 0.45), q[4], q[5]);
      });
      return;
    }
    var wk = v4WorkOf(ta.kind), tg = ta.target, t = ta.t, D = 0.32, k;
    if (wk.kneel && !ta.os && !ta.stand){   // 무릎 꿇기 = 심기 동작의 첫 자세 (쓰다듬기와 같은 방법)
      if (v4AnimPlayOnce('PlantAPlant', 60000, { hold: true, force: true, work: true, timeScale: 0.001 })){ ta.os = V4ANIM.oneshot.id; k = H.actions.PlantAPlant; k.stopFading(); k.fadeIn(0.3); }
      else ta.stand = true;
    }
    if (tg && tg.x != null) D = Math.max(0.24, Math.min(0.42, Math.hypot(tg.x - R.position.x, tg.z - R.position.z) / h));
    var o = ta.obj, w = v4Smooth(t / 0.2) * (1 - v4Smooth((t - ta.dur + 0.25) / 0.25)), hold = v4PoseHold([B.spine, B.head, B.arm, B.fore, B.hand, B.larm, B.lfore, B.lhand]);
    var right = function(T){ return v4PetReach(ta, B, T, w, dt); };
    var left = function(T){ return B.larm && B.lfore && B.lhand ? v4ArmReach(B.larm, B.lfore, B.lhand, T, w, rt.clone().negate()) : T; };
    var both = function(T, gap){ var a = right(T.clone().addScaledVector(rt, gap * h)), b = left(T.clone().addScaledVector(rt, -gap * h)); return a.lerp(b, 0.5); };
    var ease = function(a, d){ return v4Smooth((t - a) / d); }, mid;
    var rise = wk.pose === 'pull' ? ease(V4PULL_T, 0.22) : wk.pose === 'grab' ? ease(0.5, 0.3) : 0;   // 잡은 뒤에는 허리를 편다
    if (wk.bend) ta.max = Math.max(0.05, wk.bend * (1 - rise));
    ta.lean = Math.min(ta.lean, (ta.max || (wk.kneel ? 0.6 : 0.22)) * w);
    if (wk.pose === 'dig'){
      var r = (1 + Math.cos(t * 9)) / 2, palm = right(at(0.24, 0.10, 0.40 + 0.07 * r));   // r: 1 = 떠올림 · 0 = 찌름
      var a = Math.acos(Math.max(0.3, Math.min(0.96, (palm.y - R.position.y) / (h * V4TOOLDEF.tool_shovel.len * 0.88)))) + 0.35 * r;   // 날 끝이 땅에 닿는 기울기
      v4ToolPut('R', wk.R, palm, dir(Math.sin(a), 0, -Math.cos(a)), up);
    } else if (wk.pose === 'pull'){
      var gy = Math.max(0.12, Math.min(0.34, (tg && tg.y || 0) * 1.1 / h)), big = tg && tg.r ? Math.min(1, 0.17 / tg.r) : 1;   // 큰 풀은 조금 위를 잡고, 들면 품에 들어갈 만큼 작아진다
      var tug = t < 0.32 || t > V4PULL_T ? 0 : Math.abs(Math.sin((t - 0.32) / (V4PULL_T - 0.32) * Math.PI * 2)), pop = ease(V4PULL_T, 0.16);
      mid = both(at(D - 0.02 * tug, 0, gy + 0.035 * tug).lerp(at(0.27, 0, 0.44), pop), 0.035);
      H.model.rotation.x = -0.24 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - V4PULL_T) / 0.55)));   // 뽑힌 반동으로 뒤로 휘청
      if (o){
        o.position.copy(ta.p0); o.scale.set(ta.s0.x * (1 - 0.12 * tug), ta.s0.y * (1 + 0.3 * tug), ta.s0.z * (1 - 0.12 * tug));
        if (pop > 0){ mid.y -= 0.07 * h; o.position.lerp(mid, pop); o.scale.multiplyScalar((1 + (big - 1) * pop) * Math.max(0.01, 1 - ease(ta.dur - 0.3, 0.22))); }
      }
    } else if (wk.pose === 'grab'){
      k = rise;
      mid = both(at(D, 0, 0.09).lerp(at(0.27, 0, 0.44), k), 0.05 - 0.015 * ease(0.2, 0.15));
      if (o){
        o.position.copy(ta.p0).lerp(at(D, 0, 0.02), ease(0.05, 0.3));
        if (k > 0){ mid.y -= 0.05 * h; o.position.lerp(mid, k); o.rotation.z = 0.28 * Math.sin(t * 26) * k; o.scale.copy(ta.s0).multiplyScalar(Math.max(0.01, 1 - ease(ta.dur - 0.3, 0.22))); }
      }
    } else if (wk.pose === 'pick'){
      k = (1 - Math.cos(t / ta.dur * Math.PI * 6)) / 2;   // 세 번 따서 품으로
      both(at(0.24, 0, 0.42).lerp(at(D, 0, 0.26), k), 0.05);
    } else {   // scoop: 왼손 쓰레받기를 옆에 대고, 오른손 호미로 긁어 담아 들어 올린다
      var rake = ease(0.55, 0.55), lift = ease(1.2, 0.4), pw = V4TOOLDEF[wk.L].len * 0.30;
      var pan = at(D, -0.17 - 0.12 * (1 - ease(0.1, 0.35)), 0.01 + 0.16 * lift), tilt = 0.45 * lift;
      var bl = at(D, 0.12 - 0.17 * rake, 0.02 + 0.10 * (1 - ease(0.25, 0.25)) + 0.12 * lift), broom = wk.R === 'tool_broom', gax = dir(0.30, -0.45, -0.84).normalize();
      var pr = right(broom ? at(0.22, 0.24, 0.46 + 0.10 * lift) : bl.clone().addScaledVector(gax, -0.17 * h)), pax = dir(0, -Math.sin(tilt), -Math.cos(tilt)), pl = left(pan.clone().addScaledVector(pax, -V4TOOLDEF[wk.L].len * 0.94 * h));
      if (broom){ ta.lean = ta.max * w; gax = bl.clone().sub(pr).normalize(); }   // 빗자루는 끝이 늘 쓸 자리를 향한다
      v4ToolPut('R', wk.R, pr, gax, broom ? dir(0, -1, 0) : dir(0.1, -0.8, -0.5));
      v4ToolPut('L', wk.L, pl, pax, dir(0, 1, 0));
      if (o){ mid = pl.clone().addScaledVector(pax, V4TOOLDEF[wk.L].len * 0.90 * h); mid.y += 0.01; k = Math.max(rake, lift); o.position.copy(ta.p0).lerp(mid, k); if (tg.alive) o.scale.setScalar(1 - 0.58 * k); else o.scale.multiplyScalar(0.42); }   // 쓰레받기에 들어갈 만큼 작아진다
    }
    hold();
  }
  /* 똥·잡초·들쥐 바로 앞 자리 — 그 위에 올라서지 않게 사람 쪽부터 둘레를 돌며 찾는다 */
  function v4WorkSpot(o){
    var far = Math.max(V4WORK_R, (o.r || 0) + 0.08);
    var H = S.human.root.position, base = Math.atan2(H.x - o.x, H.z - o.z), off = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1];
    for (var i = 0; i < off.length; i++){
      var x = o.x + Math.sin(base + off[i]) * far, z = o.z + Math.cos(base + off[i]) * far;
      if (NAV.ready && !navReachable(x, z)) continue;
      if (!COLL.segs.some(function(g){ return segCross(x, z, o.x, o.z, g.ax, g.az, g.bx, g.bz); })) return { x: x, z: z };
    }
    return { x: o.x, z: o.z };
  }
  function v4WorkGo(o){ var p = v4WorkSpot(o); return startTapWalk(p.x, p.z, true); }
  function easeBack(t){ var c1 = 1.70158, c3 = c1 + 1, u = t - 1; return 1 + c3 * u * u * u + c1 * u * u; }
  function v36RecOf(slot){
    if (slot.rec) return slot.rec;
    try {
      var v = ST && ST.data && ST.data.slots ? ST.data.slots[slot.id] : null;
      if (v == null) return null;
      if (typeof v === 'number'){ if (!v) return null; slot.rec = { p: Date.now() - (Math.max(1, Math.min(7, v)) - 1) * 86400000, w: [], sp: null }; return slot.rec; }
      if (v && v.p){ slot.rec = v; return v; }
    } catch (e) {}
    return null;
  }
  // 물주기 가속 폐지: 새로 심는 씨앗은 rec.nb = 1 (v4PlantNow) → 가속 0. 표시가 없는 기록 = 폐지 전에 심은 식물 → 기존 가속(물 1번 +12시간) 유지
  function v36DayOf(rec){
    if (!rec) return 0;
    var bonus = (rec.nb || !rec.w) ? 0 : rec.w.length * 12 * 3600000;
    return Math.max(1, Math.min(7, Math.floor((Date.now() - rec.p + bonus) / 86400000) + 1));
  }
  function v36VisualOf(day){ if (day <= 0) return 0; if (day === 1) return 1; if (day === 2) return 2; if (day < 6) return 3; return 4; }
  function v36SaveSlot(slot){
    try {
      if (typeof ST !== 'undefined' && ST.data && !ST.applying){
        if (slot.rec) ST.data.slots[slot.id] = slot.rec; else delete ST.data.slots[slot.id];
        stSave();
      }
    } catch (e) {}
  }
  function v36SyncSlot(slot){
    var rec = v36RecOf(slot);
    var day = v36DayOf(rec);
    slot.day = day;
    if (rec && day >= 3 && !rec.sp){ rec.sp = rec.lsp || v35PickSpecies(slot); }
    var vs = v36VisualOf(day);
    if (vs !== slot.stage) setSlotStage(slot, vs);
    else if (vs === 4 && slot.mesh && slot.mesh.userData && slot.mesh.userData.v36day !== day) setSlotStage(slot, vs);   // 6일차 ↔ 7일차 모델 갱신
    return day;
  }
  function v36PlantTick(){
    if (!P2.ready || !P2.slots) return;
    for (var i = 0; i < P2.slots.length; i++){
      var sl = P2.slots[i], rec = v36RecOf(sl); if (!rec) continue;   // 9차 ④: 저장 데이터(ST.data.slots)도 여기서 채택
      var d = v36DayOf(rec);
      if (d !== sl.day) v36SyncSlot(sl);
      else if (sl.stage > 0 && !sl.mesh && sl.reSeq !== sl.seq){   // 9차 ④ 안전장치: 단계는 있는데 모델이 없으면(로드 실패·버려진 place) 다음 tick 에 딱 한 번 더
        if (sl.noMeshSeq !== sl.seq) sl.noMeshSeq = sl.seq; else { sl.reSeq = sl.seq; v35SetSlotPlant(sl, sl.stage); }
      }
    }
  }
  function setSlotStage(slot, stage){
    if (slot.mesh){ if (slot.mesh.parent) slot.mesh.parent.remove(slot.mesh); slot.mesh = null; }
    slot.stage = stage;
    slot.seq++;
    v36SaveSlot(slot);
    if (stage === 0) return;
    slot.species = (slot.rec && slot.rec.sp) ? slot.rec.sp : (slot.species || null);
    if (stage >= 3 && slot.rec && !slot.rec.sp){ slot.rec.sp = slot.rec.lsp || v35PickSpecies(slot); slot.species = slot.rec.sp; v36SaveSlot(slot); }
    if (typeof v35SetSlotPlant === 'function'){ v35SetSlotPlant(slot, stage); return; }
  }
  function slotAtHit(bed, pt){
    var a = deg(bed.rot), ca = Math.cos(a), sa = Math.sin(a);
    var dx = pt.x - bed.center[0], dz = pt.z - bed.center[1];
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    var best = null, bd = 1e9;
    for (var i = 0; i < bed.slots.length; i++){
      var s = bed.slots[i], d = Math.hypot(s.u - u, (s.v || 0) - v);
      if (d < bd){ bd = d; best = s; }
    }
    return best;
  }
  function plotStandPoint(slot){
    // 밭 남쪽(대문 쪽) 가장자리 밖 — 2줄 화단은 각 줄 앞쪽, 바깥 논밭은 아래 가장자리 밖
    var a = deg(slot.bed.rot);
    var Vx = -Math.sin(a), Vz = Math.cos(a);
    var off = slot.bed.d / 2 + 0.16;
    return { x: slot.x + Vx * off, z: slot.z + Vz * off };
  }
  /* v4.16 (54번): 현재 위치에서 화단과 가장 가까운 면(최단거리 가장자리)으로 걸어가 심기 */
  function v4NearestPlotStand(slot){
    if (!S.human || !slot || !slot.bed) return plotStandPoint(slot);
    var H = S.human.root.position, bed = slot.bed;
    var a = deg(bed.rot || 0), ca = Math.cos(a), sa = Math.sin(a);
    var dx = H.x - bed.center[0], dz = H.z - bed.center[1];
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    var hw = bed.w / 2, hd = bed.d / 2, gap = 0.17 + (COLL.R || 0.24);
    /* 12-29: 오는 쪽 가장자리에서, 그 칸 바로 앞에 선다 — 네 면의 '칸 맞은편' 자리 중 (걸어갈 거리 + 칸까지 팔 뻗는 거리)가 가장 짧은 곳.
       (예전: 사람에게 가장 가까운 가장자리 점 → 칸에서 옆으로 1m 가까이 떨어져 서는 일이 있었다) */
    var su = (slot.x - bed.center[0]) * ca + (slot.z - bed.center[1]) * sa;   // 사람(u, v)과 같은 화단 좌표로
    var sv = -(slot.x - bed.center[0]) * sa + (slot.z - bed.center[1]) * ca;
    su = Math.max(-hw + 0.05, Math.min(hw - 0.05, su)); sv = Math.max(-hd + 0.05, Math.min(hd - 0.05, sv));
    var cands = [[su, -hd - gap], [su, hd + gap], [-hw - gap, sv], [hw + gap, sv]];
    var lu = cands[0][0], lv = cands[0][1], bestC = 1e9;
    for (var ci = 0; ci < cands.length; ci++){
      var cu = cands[ci][0], cv = cands[ci][1];
      var cost = Math.hypot(cu - u, cv - v) + Math.hypot(cu - su, cv - sv);
      try { if (NAV.ready){ var cx = bed.center[0] + cu * ca - cv * sa, cz = bed.center[1] + cu * sa + cv * ca; if (!(navFree(cx, cz) && navReachable(cx, cz))) cost += 3; } } catch (eNc) {}   // 울타리·개울이라 못 서는 면은 뒤로
      if (cost < bestC){ bestC = cost; lu = cu; lv = cv; }
    }
    var px = bed.center[0] + lu * ca - lv * sa, pz = bed.center[1] + lu * sa + lv * ca;
    try {
      if (NAV.ready && !(navFree(px, pz) && navReachable(px, pz))){
        var ni = navNearestFree(px, pz, 36, true);
        if (ni >= 0){ var nc = navCellXZ(ni); px = nc.x; pz = nc.z; }
      }
    } catch (eNp) {}
    return { x: px, z: pz };
  }
  function walkToPlot(slot){
    v4EscortCancelEarly('plot');   // 14차 ①: 하단 바 [심기]·[물 주기]
    if (typeof v4ActionBusy === 'function' && !S._arriving && v4ActionBusy()) return false;
    var sp = v4NearestPlotStand(slot);
    if (!S.human || !(S._arriving || !(typeof v4HardBusy === 'function' && v4HardBusy()))) return false;
    return !!startTapWalk(sp.x, sp.z, true);
  }
  function tapSlot(slot){   // 옛 팝업 바 대신 새 흐름(달려가서 안내 토스트 → 토스트 톡으로 실행) 하나로 통일
    if (typeof v4PlotGo === 'function') v4PlotGo(slot);
    else v37ShowPlotPop(slot);
  }
  function v4PourBones(){
    var H = S.human; if (!H || !H.model) return null;
    if (V4POUR.model === H.model) return V4POUR;
    var find = function(base){
      var names = [base, 'mixamorig:' + base, 'mixamorig' + base], b = null;
      for (var i = 0; i < names.length && !b; i++) b = H.model.getObjectByName(names[i]);
      if (!b) H.model.traverse(function(o){ if (!b && o.isBone && o.name.replace(/^mixamorig:?/, '') === base) b = o; });
      return b || null;
    };
    V4POUR.model = H.model;
    V4POUR.arm = find('RightArm') || find('RightUpperArm'); V4POUR.fore = find('RightForeArm') || find('RightLowerArm'); V4POUR.hand = find('RightHand'); V4POUR.mid = find('RightHandMiddle1');
    return V4POUR;
  }
  function v4Smooth(x){ x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  /* 뼈 b 의 방향(b → child)을 월드 기준 target 쪽으로 w 만큼 돌린다 — 리그 축 방향을 몰라도 같은 결과 */
  function v4AimBone(b, child, target, w){
    if (!b || !child || w <= 0.001) return;
    b.updateWorldMatrix(true, true);
    b.getWorldPosition(_pv1); child.getWorldPosition(_pv2);
    var d0 = _pv2.sub(_pv1); if (d0.lengthSq() < 1e-10) return; d0.normalize();
    var d1 = _pv3.copy(d0).lerp(target, w); if (d1.lengthSq() < 1e-10) return; d1.normalize();
    _pq1.setFromUnitVectors(d0, d1);
    b.getWorldQuaternion(_pq2); _pq2.premultiply(_pq1);
    if (b.parent){ b.parent.getWorldQuaternion(_pq1); _pq1.invert(); _pq2.premultiply(_pq1); }
    b.quaternion.copy(_pq2);
    b.updateWorldMatrix(false, true);
  }
  function waterFx(slot){
    if (!P2.glb['watering_can']) return;
    var H = S.human;
    if (!P2.can){
      var m = P2.glb['watering_can'].scene.clone(true);
      prepProp(m);
      var box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3());
      var g = new THREE.Group(); g.add(m);
      // 손잡이(위쪽 고리) 꼭대기를 원점으로 — 손에 쥔 지점
      m.position.set(-(box.min.x + box.max.x) / 2, -(box.max.y - 0.02 * sz.y), -(box.min.z + box.max.z) / 2 + 0.0);
      g.userData.spout = new THREE.Vector3(0, box.min.y + 0.58 * sz.y, box.max.z - 0.03 * sz.z).add(m.position);   // 주둥이 끝(+z 방향)
      g.userData.len = Math.max(sz.x, sz.y, sz.z);
      g.visible = false;
      g.rotation.order = 'YXZ';
      P2.can = g;
    }
    if (!P2.drops){
      P2.drops = [];
      var dm = new THREE.MeshStandardMaterial({ color: '#7ec8f0', roughness: 0.2, metalness: 0.05, emissive: '#3a8fc0', emissiveIntensity: 0.25 });
      var dg = new THREE.SphereGeometry(0.017, 6, 5);
      for (var i = 0; i < 10; i++){ var d = new THREE.Mesh(dg, dm); d.visible = false; S.scene.add(d); P2.drops.push(d); }
    }
    try { if (V36_TOOL.anim) V36_TOOL.anim = null; v36HideTools(); if (S.human && S.human.model) S.human.model.rotation.x = 0; } catch (eHt) {}   // 손에 든 호미·빗자루는 내려놓고
    var can = P2.can;
    var host = (H && H.root) ? H.root : S.scene;
    if (can.parent !== host) host.add(can);
    var hs = 1; try { host.getWorldScale(_pv1); hs = _pv1.x || 1; } catch (eS) {}
    var want = (H && H.height ? H.height : 0.95) * 0.30;   // 키의 30% 정도 — 손에 든 물뿌리개 크기
    can.scale.setScalar(want / Math.max(0.001, can.userData.len) / hs);
    can.visible = true;
    v4PourBones();
    P2.water = { t: 0, dur: 2.6, slot: slot, can: can };
    v4WaterPose(P2.water);
  }
  /* 매 프레임: 팔을 앞으로 뻗고(앞·아래), 손 위치에 물뿌리개를 두고, 붓는 각도로 기울인다 */
  function v4WaterPose(w){
    var H = S.human, can = w.can, slot = w.slot, t = w.t, dur = w.dur;
    var armW = v4Smooth(t / 0.35) * (1 - v4Smooth((t - (dur - 0.4)) / 0.4));
    var tilt = v4Smooth((t - 0.3) / 0.4) * (1 - v4Smooth((t - (dur - 0.55)) / 0.35));
    w.pour = tilt;
    if (!H || !H.root || can.parent !== H.root){
      // 사람이 없으면(예외) 화단 칸 바로 앞에 놓고 기울이기만
      can.position.set(slot.x, 0.42, slot.z); can.rotation.set(0.2 + 0.9 * tilt, 0, 0); return;
    }
    var R = H.root, ry = R.rotation.y;
    var fwd = _pv4.set(Math.sin(ry), 0, Math.cos(ry));
    var B = v4PourBones();
    if (B && B.arm && B.fore && B.hand){
      // 바깥쪽(오른쪽) 방향은 실제 어깨 위치로 — 리그마다 좌우 축이 달라도 맞는다
      B.arm.getWorldPosition(_pv5); _pv5.sub(R.position); _pv5.y = 0; var side = _pv5.lengthSq() > 1e-8 ? _pv5.normalize() : _pv5.set(0, 0, 0);
      var tA = new THREE.Vector3().copy(fwd).multiplyScalar(0.78).add(new THREE.Vector3(0, -0.58, 0)).addScaledVector(side, 0.18).normalize();
      v4AimBone(B.arm, B.fore, tA, armW * 0.85);
      var tF = new THREE.Vector3().copy(fwd).multiplyScalar(0.95).add(new THREE.Vector3(0, -0.12, 0)).addScaledVector(side, 0.02).normalize();
      v4AimBone(B.fore, B.hand, tF, armW * 0.9);
      B.hand.updateWorldMatrix(true, false);
      B.hand.getWorldPosition(_pv1);
      if (B.mid){ B.mid.getWorldPosition(_pv2); _pv1.lerp(_pv2, 0.6); }
      else { B.fore.getWorldPosition(_pv2); _pv2.subVectors(_pv1, _pv2); var fl = _pv2.length(); if (fl > 1e-5) _pv1.addScaledVector(_pv2, 0.55); }   // 손가락 뼈가 없으면 손목에서 손바닥 쪽으로 조금 — 손잡이를 손 안에
      R.updateWorldMatrix(true, false);
      R.worldToLocal(_pv1);
      can.position.copy(_pv1);
    } else {
      can.position.set(-0.16, (H.height || 0.95) * 0.42, 0.22);
    }
    can.rotation.set(0.08 + 1.0 * tilt, 0, 0);   // 주둥이(+z)가 앞쪽 아래로 — 캐릭터가 보는 쪽(화단)으로 붓는다
  }
  function sparkleAt(x, y, z){
    // 수확 반짝임: 작은 노란 구 6개가 잠깐 떠오름
    if (!P2.sparkMat) P2.sparkMat = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.95, depthWrite: false });
    var g = new THREE.SphereGeometry(0.018, 6, 5);
    for (var i = 0; i < 6; i++){
      var m = new THREE.Mesh(g, P2.sparkMat.clone());
      m.position.set(x + (Math.random() - 0.5) * 0.2, y + 0.02, z + (Math.random() - 0.5) * 0.2);
      S.scene.add(m);
      P2.fx.push({ obj: m, t: 0, dur: 0.65, kind: 'spark', dx: (Math.random() - 0.5) * 0.18, dy: 0.16 + Math.random() * 0.12, dz: (Math.random() - 0.5) * 0.18, y0: m.position.y });
    }
  }
  function nearestDogTo(x, z){
    var best = null, bd = 1e9;
    (S.dogs || []).forEach(function(d){
      var dd = Math.hypot(d.root.position.x - x, d.root.position.z - z);
      if (dd < bd){ bd = dd; best = d; }
    });
    return best;
  }
  function cleanPoop(po){
    if (!po || !po.alive) return;
    var st = poopState();
    // v3.4 (#26): 이미 치운 id 원장 → 되살아남·중복 보상 0 (치웠는데 코인/경험치가 계속 오르던 원인 제거)
    if (st.cleaned[po.id]){ po.alive = false; po.dieT = 0; return; }
    poopRemove(po); po.rewarded = true;
    st.cleaned[po.id] = Date.now();
    var keep = Object.keys(st.cleaned).sort(function(a, b){ return st.cleaned[b] - st.cleaned[a]; }).slice(0, 300);
    var cl2 = {}; keep.forEach(function(k){ cl2[k] = st.cleaned[k]; }); st.cleaned = cl2;
    poopSave();
    addReward(3, 4);
    try { v4Sfx('poop'); } catch (eS0) {}
    try { if (Math.random() < LEGEND_SEED_P) v4GiveLegendSeed(); } catch (eLs) {}   // v4.20 (79번): 똥 치우기 경로 전설의 씨앗
    var nm = po.owner || '';
    var _psd = 0; try { _psd = v4SeedDrop(V4_SEED_DROP.poop); } catch (ePsd) {}   // 2차 패치: 똥 톡 → 60% 씨앗 1알
    var _pm = (nm ? nm + ' ' : '') + '똥을 치웠어요! ' + v4WonTx(3) + (_psd ? ' · 씨앗 +' + _psd : '');   // v3.4 (#25): 누구 똥인지 이름 표시
    if (typeof v4Toast === 'function') v4Toast(_pm, null, 2000, 'poopdone'); else toast(_pm);   /* 1단계 대개편 C5-2: 1.5초 톡 → 1초 공개 */
    // v3.6 (#10): '고마워!' 말풍선은 실제 그 아이 머리 위에서만 — 주인 로스터 아이 우선, 없으면 그 자리 근처(0.7wu)에 있는 아이만
    var d = findDogByKey(po.ownerKey);
    if (!d){ var nd = nearestDogTo(po.x, po.z); if (nd && Math.hypot(nd.root.position.x - po.x, nd.root.position.z - po.z) < 0.7) d = nd; }
    if (d){
      if (!d.trick && d.actions && d.actions['Jump'] && !d.npc && !d.inside) playDogTrick(d, 'Jump');
      var _thx = '고마워!'; try { _thx = v4BubThanks(d); } catch (eTk) {}
      if (V4_BUB.chat) showBubble(d.key, _thx, 1500, 'happy');
    }
  }
  function playDogTrick(dog, name){
    if (!dog || !dog.actions) return false;
    var act = dog.actions[name]; if (!act) return false;
    var dur = act.getClip().duration;
    if (dog.current && dog.current !== act && dog.current.isRunning()) dog.current.fadeOut(0.22);
    act.reset(); act.enabled = true;
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = true;
    act.setEffectiveWeight(1); act.setEffectiveTimeScale(1);
    act.fadeIn(0.22); act.play();
    dog.current = act;
    dog.trick = { name: name, until: performance.now() + dur * 1000 + 160 };
    return true;
  }
  function endDogTrick(dog){
    if (!dog) return;
    dog.trick = null;
    var idle = dog.actions ? dog.actions['Idle'] : null;
    if (idle){
      idle.reset(); idle.enabled = true;
      idle.setLoop(THREE.LoopRepeat, Infinity); idle.clampWhenFinished = false;
      idle.setEffectiveWeight(1); idle.setEffectiveTimeScale(1);
      idle.fadeIn(0.25); idle.play();
      dog.current = idle;
    }
  }
  function petDog(dog){
    if (!dog || (dog.trick && (!dog.npc || performance.now() < dog.trick.until))) return;
    P2.dogSeq = (P2.dogSeq + 1) % DOG_TRICKS.length;
    var name = DOG_TRICKS[P2.dogSeq];
    if (!((dog.npc || dog.inside) ? v4NpcTrick(dog, name) : playDogTrick(dog, name)) && !v4ReactPlay(dog, 'wag', 1.6)) return;   // 13차 ⑤: 동작 클립이 없는 아이는 꼬리 흔들기로 (예전엔 반응이 없었다)
    var lines = ['멍! 기분 좋아!', '왈왈!', '같이 놀자!', '끼잉~ 좋아!', '한 번 더!'];
    P2.petLines = (P2.petLines + 1) % lines.length;
    var warmTx = ''; try { warmTx = v4BubPoolLine(dog); } catch (eBub) {}
    if (warmTx && (P2.petLines % 2 === 0)) showBubble(dog.key, warmTx, 1900, 'happy');   // v4.16 (47번): v3 따뜻한 멘트 섞어서
    else showBubble(dog.key, lines[P2.petLines], 1800, 'happy');
  }
  function initWardrobe(){
    var wh = document.getElementById('w-human'), wp = document.getElementById('w-pet');
    if (!wh || !wp) return;
    var WART = { hair_girl_bob: 'w_hair', hat_beanie: 'w_hat', hat_ballcap: 'hat_paw_cap', hat_fur_winter: 'hat_fur_winter', vest_kimjang: 'outfit_kimchi', scarf_red: 'w_scarf',
      collar_red_bell: 'cat_bell_collar', collar_ribbon_mint: 'cat_ribbon_collar', bandana_yellow_dot: 'cat_bandana', scarf_wool_peach: 'pet_winter_coat',
      hat_beret_cream: 'hat_beret', hat_flower_crown: 'pet_flower_collar', hat_party_cone: 'w_cone', glasses_round_gold: 'w_glasses', wings_angel_mini: 'w_wings', pack_backpack_sky: 'w_backpack' };
    HUMAN_PARTS.forEach(function(hp){
      if (hp.slot === 'hair' || hp.slot === 'hat' || hp.slot === 'vest' || hp.slot === 'scarf') return;   // v4 QA Q12(12-28): 옛 부위별 의상 버튼(구형 김장조끼 등) — 옷장에 노출 금지
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'w-item'; b.dataset.wid = hp.id;
      b.innerHTML = '<img src="' + v4ArtUrl(WART[hp.id] || 'w_hat') + '" alt="" loading="lazy"><span>' + escAttr(hp.title) + '</span>';
      b.addEventListener('click', function(){ toggleHumanPart(hp); });
      wh.appendChild(b);
    });
    PET_ITEMS.forEach(function(it){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'w-item'; b.dataset.wid = it.id;
      b.innerHTML = '<img src="' + v4ArtUrl(WART[it.id] || 'cat_bell_collar') + '" alt="" loading="lazy"><span>' + escAttr(it.title) + '</span>';
      b.addEventListener('click', function(){ togglePetItem(it); });
      wp.appendChild(b);
    });
    var bw = document.getElementById('btn-wardrobe');
    if (bw) bw.addEventListener('click', function(){ v4OpenWardrobe(); });   // 5차 패치: 통합 시트로
    var wc = document.getElementById('w-close');
    if (wc) wc.addEventListener('click', function(){ toggleWardrobe(false); });
    syncWardrobeUI();
    try { v35InitWardrobeUI(); } catch (e) {}   // v3.5: 새 2.8등신 옷·헤어·모자 + 백구 의상 3종 + 겨울 악세서리
  }
  function toggleWardrobe(force){
    WARD.open = (force == null) ? !WARD.open : !!force;
    var el = document.getElementById('wardrobe'); if (!el) return;
    if (WARD.open) v4scClose();
    el.classList.toggle('open', WARD.open);
    el.setAttribute('aria-hidden', WARD.open ? 'false' : 'true');
    try { if (WARD.open) document.body.classList.add('v4-v3sheet'); else if (!document.querySelector('#shop.open, #acct.open, #codex.open, #wardrobe.open')) document.body.classList.remove('v4-v3sheet'); } catch (eV4) {}
    if (typeof v4OvlAdd === 'function'){ if (WARD.open) v4OvlAdd('wardrobe'); else v4OvlDrop('wardrobe'); }
    var bw = document.getElementById('btn-wardrobe');
    if (bw){ bw.classList.toggle('on', WARD.open); bw.setAttribute('aria-pressed', WARD.open ? 'true' : 'false'); }
    syncWardrobeUI();
  }
  function syncWardrobeUI(){
    var items = document.querySelectorAll('.w-item');
    for (var i = 0; i < items.length; i++){
      var b = items[i], id = b.dataset.wid, on = false, dis = false;
      var hp = null, it = null;
      for (var j = 0; j < HUMAN_PARTS.length; j++) if (HUMAN_PARTS[j].id === id) hp = HUMAN_PARTS[j];
      for (var k = 0; k < PET_ITEMS.length; k++) if (PET_ITEMS[k].id === id) it = PET_ITEMS[k];
      if (hp){
        if (hp.slot === 'hair') on = !!WARD.human.hair;
        else if (hp.slot === 'hat'){ on = WARD.human.hat === id; dis = !!WARD.human.hair && (id === 'hat_ballcap' || id === 'hat_fur_winter'); }
        else if (hp.slot === 'vest') on = !!WARD.human.vest;
        else if (hp.slot === 'scarf') on = !!WARD.human.scarf;
      } else if (it){ on = WARD.pet[it.slot] === id; }
      b.classList.toggle('on', on);
      b.classList.toggle('dis', dis);
      b.classList.toggle('hid', !!(dis && on));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (dis) b.title = '단발 헤어(hair_girl_bob)와 함께 쓰면 자동으로 숨겨져요';
    }
  }
  function toggleHumanPart(hp){
    if (typeof wardrobeLocked === 'function' && wardrobeLocked(hp.id)){ toast('상점에서 먼저 준비해요 — ' + hp.title); toggleShop(true); return; }   // v3.3: 보유 아이템 착용
    var st = WARD.human;
    if (hp.slot === 'hair') st.hair = !st.hair;
    else if (hp.slot === 'hat') st.hat = (st.hat === hp.id) ? null : hp.id;
    else if (hp.slot === 'vest') st.vest = !st.vest;
    else if (hp.slot === 'scarf') st.scarf = !st.scarf;
    refreshHumanWorn(); syncWardrobeUI();
    if (typeof stSetWard === 'function') stSetWard();   // v3.3: 옷장 상태 저장
  }
  function refreshHumanWorn(){
    /* v4 QA Q12(12-28): 옛 부위별 파트(assets/human_parts/* · TRELLIS 전 김장조끼·헤어·모자·목도리)는 히어로 24벌과 함께 쓰지 않는다.
       옛 localStorage/ST.data.ward.human 값이 남아 있어도 사람 모델에는 절대 붙이지 않는다 — 입히는 것은 24벌(chars/*.glb?v=p24f) 하나뿐. */
    HUMAN_PARTS.forEach(function(hp){ var o = WARD.wornH[hp.id]; if (o && o.parent) o.parent.remove(o); delete WARD.wornH[hp.id]; });
  }
  /* v4 QA Q12: 옛 파트 직접 부착도 차단 (어느 경로에서 불려도 옛 김장조끼가 붙지 않음) */
  function togglePetItem(it){
    if (typeof wardrobeLocked === 'function' && wardrobeLocked(it.id)){ toast('상점에서 먼저 준비해요 — ' + it.title); toggleShop(true); return; }   // v3.3: 보유 아이템 착용
    WARD.pet[it.slot] = (WARD.pet[it.slot] === it.id) ? null : it.id;
    refreshPetWorn(); syncWardrobeUI();
    if (typeof stSetWard === 'function') stSetWard();   // v3.3: 옷장 상태 저장
  }
  function refreshPetWorn(){
    var want = {};
    ['neck', 'head', 'back'].forEach(function(s){ if (WARD.pet[s]) want[WARD.pet[s]] = true; });
    var all = PET_ITEMS.concat(typeof V2_PET_ITEMS !== 'undefined' ? V2_PET_ITEMS : []);
    all.forEach(function(it){
      var has = !!WARD.wornP[it.id];
      if (want[it.id] && !has) addPetItem(it);
      else if (!want[it.id] && has) delPetItem(it);
    });
  }
  function addPetItem(it){
    var tpl = P2.itemTpl[it.id];
    if (!tpl){
      // v3.5: V2_PET_ITEMS (상점 겨울 10종 중 펫 왕관·방울 목걸이·모자 4종) — 장착할 때 지연 로딩 + TRELLIS 정규화 스케일
      var v2 = null; (typeof V2_PET_ITEMS !== 'undefined' ? V2_PET_ITEMS : []).forEach(function(x){ if (x.id === it.id) v2 = x; });
      if (v2){
        v35LoadFile(v2.file, function(gltf){
          if (!S.dog || !S.dog.model) return;
          if (WARD.pet[it.slot] !== it.id) return;
          if (WARD.wornP[it.id]) return;
          var bone = S.dog.model.getObjectByName(v2.bone); if (!bone) return;
          var obj2 = gltf.scene.clone(true);
          obj2.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
          obj2.position.fromArray(v2.off);
          obj2.scale.setScalar(v2.s || 0.34);
          bone.add(obj2);
          WARD.wornP[it.id] = obj2;
        });
      }
      return;
    }
    var obj = null;
    if (it.mode === 'skinned'){
      var src = tpl.scene.getObjectByProperty('isSkinnedMesh', true);
      if (!src) return;
      var dogMesh = S.dog.ownMesh;
      if (!dogMesh) return;
      obj = new THREE.SkinnedMesh(src.geometry, src.material);
      obj.frustumCulled = false; obj.castShadow = true;
      obj.bind(dogMesh.skeleton, new THREE.Matrix4());
      S.dog.model.add(obj);
    } else {
      var bone = S.dog.model.getObjectByName(it.bone);
      if (!bone) return;
      obj = tpl.scene.clone(true);
      obj.position.fromArray(it.off);
      obj.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
      bone.add(obj);
    }
    WARD.wornP[it.id] = obj;
  }
  function delPetItem(it){
    var o = WARD.wornP[it.id];
    if (o && o.parent) o.parent.remove(o);
    delete WARD.wornP[it.id];
  }
  function v37PriHits(){
    var out = [];
    for (var i = 0; i < P2.poops.length; i++) if (P2.poops[i].alive && P2.poops[i].hit) out.push(P2.poops[i].hit);
    if (typeof V37CRIT !== 'undefined'){
      V37CRIT.mice.forEach(function(m){ if (m && m.alive && m.hit) out.push(m.hit); });
    }
    return out;
  }
  function pickInteractive(cx, cy){
    if (!S.camera) return false;
    v4PointerNdc(cx, cy, _ndc);   // v4 수정: CSS 가로 회전(v4-land) 보정 포함
    _ray.setFromCamera(_ndc, S.camera);
    // #91 우선순위 1: 똥 · 들쥐 · 잡초 (소품 Box3+10% 히트박스보다 무조건 최우선)
    var pri = v37PriHits();
    var hits0 = pri.length ? _ray.intersectObjects(pri, false) : [];
    if (hits0.length){
      var pk0 = hits0[0].object.userData.pick;
      if (pk0){
        if (pk0.type === 'poop'){ v37TapPoop(pk0.ref); return true; }
        if (pk0.type === 'mouse'){ v37TapMouse(pk0.ref); return true; }
      }
    }
    if (P2.pick.length){
      var hits = _ray.intersectObjects(P2.pick, false);
      if (hits.length){
        // #91: 살아 있는 똥을 최우선 (스티어링 패치 의도 반영) — 여기에 들쥐·잡초는 위에서 이미 우선 처리
        var hit = hits.find(function(h){ var k = h.object.userData.pick; return k && k.type === 'poop' && k.ref.alive; }) || hits[0], pk = hit.object.userData.pick;
        if (pk){
          if (pk.type === 'plot'){ var sl = slotAtHit(pk.ref, hit.point); if (sl) v37ShowPlotPop(sl); return true; }   // #94/#95
          if (pk.type === 'poop'){ v37TapPoop(pk.ref); return true; }
          if (pk.type === 'dog'){ v37TapDog(pk.ref); return true; }   // #69/#70
          if (pk.type === 'kennel'){
            var kk = pk.ref; v35PickKennel(kk); v37ShowBar(kk, null);
            try { v49WalkToKennel(kk); } catch (eK) {}
            return true;
          }
          if (pk.type === 'legend'){ return v35PickLegend(pk.ref); }
          if (pk.type === 'gift'){ v4GiftTap(); return true; }   /* 1단계 대개편 B4-2: 복귀 선물상자 */
          if (pk.type === 'gate'){ v37GateToggle(); return true; }   // #99
        }
      }
    }
    // #92 우선순위 3: 소품 짧은 1탭 = 후원 정보 (이동·회전은 0.5초 롱프레스 + ↻ 버튼만)
    try { var ok = (typeof opHit === 'function') ? opHit(cx, cy) : null; if (ok){ v37ShowPropInfo(ok); return true; } } catch (eOp) {}
    return false;
  }
  function updateTimers(now){
    try { poopTick(now); } catch (e) {}   // 운동장 아이들 똥 (산책 똥은 v4WalkPoopTick)
    if (now >= (S.v36PlantT || 0)){ S.v36PlantT = now + 2500; try { if (typeof v36PlantTick === 'function') v36PlantTick(); } catch (ePl) {} }   // v3.7 (#60): 날짜 지나면 자동으로 자라는 단계 갱신
    for (var i = P2.timers.length - 1; i >= 0; i--){
      if (now >= P2.timers[i].t){
        var tm = P2.timers[i];
        P2.timers.splice(i, 1);
        try { tm.fn(); } catch (e) {}
      }
    }
  }
  function updateFx(dt){
    try { _v36ToolTick(dt); } catch (eTool) {}
    try { v4TapFxTick(dt); } catch (eTfx) {}   // 9차 ⑤
    // 스케일 팝
    for (var i = P2.fx.length - 1; i >= 0; i--){
      var f = P2.fx[i];
      f.t += dt;
      var k = Math.min(1, f.t / f.dur);
      if (f.kind === 'scale'){
        var e = easeBack(k);
        f.obj.scale.setScalar(f.from + (f.to - f.from) * e);
      } else if (f.kind === 'spark'){
        f.obj.position.y = f.y0 + f.dy * k;
        f.obj.position.x += f.dx * dt;
        f.obj.position.z += f.dz * dt;
        if (f.obj.material) f.obj.material.opacity = 0.95 * (1 - k);
      }
      if (f.t >= f.dur){
        if (f.kind === 'spark'){ if (f.obj.parent) f.obj.parent.remove(f.obj); }
        P2.fx.splice(i, 1);
      }
    }
    // 똥 수거 팝
    for (var p = 0; p < P2.poops.length; p++){
      var po = P2.poops[p];
      if (!po.alive && po.dieT >= 0){
        po.dieT += dt;
        var kk = Math.min(1, po.dieT / 0.28);
        po.group.scale.setScalar(Math.max(0.02, 1 - kk));
        if (po.group) po.group.position.y = 0.12 * kk;
        if (kk >= 1 && po.group.parent){ po.group.parent.remove(po.group); po.dieT = -1; }
      }
    }
    // 물뿌리개 연출 — 손에 든 물뿌리개(v4WaterPose) + 주둥이 끝에서 심은 칸으로 떨어지는 물방울
    if (P2.water){
      var w = P2.water, slot = w.slot;
      w.t += dt;
      var t = w.t, dur = w.dur;
      try { v4WaterPose(w); } catch (eWp) {}
      var _wFace = 1;
      if (S.human && S.human.root){
        var hr = S.human.root, _wWant = Math.atan2(slot.x - hr.position.x, slot.z - hr.position.z);
        var _wDe = Math.abs(((_wWant - hr.rotation.y) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
        _wFace = _wDe < 0.6 ? 1 : 0;   // 아직 화단을 보고 있지 않으면 물을 흘리지 않는다
      }
      if (P2.drops){
        var _wSp = null;
        if (w.can.userData.spout && w.can.visible){ w.can.updateWorldMatrix(true, false); _wSp = _pv2.copy(w.can.userData.spout); w.can.localToWorld(_wSp); }
        for (var d = 0; d < P2.drops.length; d++){
          var dr = P2.drops[d];
          var tt = (((t + d * 0.11) % 0.62) / 0.55);
          if (!_wSp || w.pour < 0.6 || !_wFace || tt > 1 || t > dur - 0.45){ dr.visible = false; continue; }
          dr.visible = true;
          var jx = ((d % 3) - 1) * 0.02 * tt, jz = (((d + 1) % 3) - 1) * 0.02 * tt;
          dr.position.set(
            _wSp.x + (slot.x - _wSp.x) * tt + jx,
            _wSp.y + (0.05 - _wSp.y) * tt * tt,
            _wSp.z + (slot.z - _wSp.z) * tt + jz
          );
          dr.scale.setScalar(0.6 + 0.6 * tt);
        }
      }
      if (t >= dur){
        w.can.visible = false;
        if (P2.drops) P2.drops.forEach(function(dr){ dr.visible = false; });
        P2.water = null;
      }
    }
  }
  function updateDogs(dt, now){
    if (!S.dogs) return;
    for (var i = 0; i < S.dogs.length; i++){
      var d = S.dogs[i];
      if (d.trick && now >= d.trick.until) endDogTrick(d);
      if (i > 0 && !d.trick && d.nextAct && now >= d.nextAct){
        d.nextAct = now + 9000 + Math.random() * 8000;
        playDogTrick(d, DOG_TRICKS[(Math.random() * DOG_TRICKS.length) | 0]);
      }
    }
  }
  function updateCamFollow(dt){
    if (!S.human || !S.controls || S.cameraTween || !S.followActive) return;
    if (V52.camT) return;   // 13차 ①: 방·견사에서 나오는 0.8초 전환이 끝난 뒤부터 이어서 따라간다
    if (S.camDragging) return;   // 사용자가 드래그로 회전·이동·줌하는 동안에는 추적을 잠시 멈춤 (조작 충돌 0)
    // OrbitControls.target 을 캐릭터로 부드럽게 lerp — 카메라 위치도 같은 델타 이동해 각도·거리 유지
    _folT.set(S.human.root.position.x, 0.26, S.human.root.position.z);
    // v3.4 (#12): 최대로 줌아웃하면 타깃을 지도 중앙으로 부드럽게 옮겨 '보호소 전체'가 한 화면에 들어오게
    var full = S.fullFit || fullFitDist();
    var dist = S.camera.position.distanceTo(S.controls.target);
    if (full > 0 && dist > full * 0.42){
      var kw = Math.max(0, Math.min(1, (dist - full * 0.42) / (full * 0.52)));
      kw = kw * kw * (3 - 2 * kw) * 0.92;
      _folT.x += (0 - _folT.x) * kw; _folT.z += (0.20 - _folT.z) * kw;
    }
    var ct = S.controls.target;
    var d = Math.hypot(_folT.x - ct.x, _folT.z - ct.z);
    if (d > 9) return;            // 검수용 시점(placeCamera)처럼 멀리 있는 카메라는 건드리지 않음
    if (d < 0.006 && Math.abs(_folT.y - ct.y) < 0.012) return;
    var k = 1 - Math.exp(-dt * 5.0);
    _folD.set((_folT.x - ct.x) * k, (_folT.y - ct.y) * k, (_folT.z - ct.z) * k);
    ct.add(_folD);
    S.camera.position.add(_folD);
  }
  function initBubbles(){
    // #bubbles 레이어는 HTML 에 이미 있음 — 여기서는 특별한 초기화 없음
  }
  /* v4 수정: 터치 좌표 → NDC. CSS 가로 회전(body.v4-land, rotate(90deg))일 때도 화면 그 자리와 맞게 보정 */
  function v4PointerNdc(cx, cy, out){
    var w = window.innerWidth || 1, h = window.innerHeight || 1;
    var x = cx, y = cy;
    if (document.body && document.body.classList.contains('v4-land')){ x = cy; y = w - cx; var t = w; w = h; h = t; }
    else if (document.body && document.body.classList.contains('v4-port')){ x = h - cy; y = cx; var t2 = w; w = h; h = t2; }
    out.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
    return out;
  }
  function screenToGround(cx, cy){
    v4PointerNdc(cx, cy, _ndc);
    _ray.setFromCamera(_ndc, S.camera);
    if (!_ray.ray) return null;
    var hit = _ray.ray.intersectPlane(_groundPlane, _hitV);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }
