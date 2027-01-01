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
  function easeBack(t){ var c1 = 1.70158, c3 = c1 + 1, u = t - 1; return 1 + c3 * u * u * u + c1 * u * u; }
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
    // 하나의 카메라 알고리즘: 기본 타겟 = 사람(+밖 프리셋이면 전방 오프셋·높이), 카메라도 같은 델타 이동해 각도·거리 유지
    var _bx = 0, _bz = 0, _by = 0.26;
    try {
      if (typeof V4ZELDA !== 'undefined' && V4ZELDA && (V4ZELDA.blend || 0) > 0.001 && typeof v4CamBaseView === 'function'){
        var _bv = v4CamBaseView();
        _bx = -Math.sin(_bv.theta) * _bv.fwd; _bz = -Math.cos(_bv.theta) * _bv.fwd; _by = _bv.ty;
      }
    } catch (eBv) {}
    _folT.set(S.human.root.position.x + _bx, _by, S.human.root.position.z + _bz);
    /* v4: 줌 상태와 관계없이 항상 캐릭터를 화면 중앙에 (지도 중앙으로 끌어당기던 보정 제거 — 줌인 때 중앙이 튀던 어지러움 방지) */
    var ct = S.controls.target;
    var dx = _folT.x - ct.x, dy = _folT.y - ct.y, dz = _folT.z - ct.z;
    if (Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005 && Math.abs(dz) < 0.0005) return;
    /* 캐릭터 중심 정확 고정 — 타겟 지연(lerp)을 없애 회전·줌이 캐릭터 중심에서 안 흔들리게 */
    ct.x = _folT.x; ct.y = _folT.y; ct.z = _folT.z;
    S.camera.position.x += dx; S.camera.position.y += dy; S.camera.position.z += dz;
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
