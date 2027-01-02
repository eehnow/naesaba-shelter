/* world3d · js/game/farm-plants.js — 밭 칸·심기 기록·밭 앞 서기·물주기 연출 (farm.js 에서 옮김, 2027-01-01)
   · 동작 변경 없이 function 선언만 옮긴 파일입니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
        if (slot.rec){ slot.rec.u = Date.now(); ST.data.slots[slot.id] = slot.rec; if (ST.data.slotDel) delete ST.data.slotDel[slot.id]; }
        else { delete ST.data.slots[slot.id]; if (!ST.data.slotDel) ST.data.slotDel = {}; ST.data.slotDel[slot.id] = Date.now(); }
        try { localStorage.setItem('naesaba-v4-slots-backup', JSON.stringify(ST.data.slots)); } catch (eBk) {}
        stSave();
        try { if (typeof v4GsPushSoon === 'function') v4GsPushSoon(); } catch (eGs) {}
      }
    } catch (e) {}
  }
  /* 종만 저장 — 시각(u)·수확 표시는 건드리지 않는다. 화면 갱신이 옛 작물을 '최신'으로 만들어 수확한 것이 되살아나던 것 방지 */
  function v36KeepSpecies(slot){
    try { if (ST.data && !ST.applying && ST.data.slots && ST.data.slots[slot.id] === slot.rec){ stSave(); v4GsPushSoon(); } } catch (e) {}
  }
  function v36SyncSlot(slot){
    var rec = v36RecOf(slot);
    var day = v36DayOf(rec);
    slot.day = day;
    if (rec && day >= 3 && !rec.sp){ rec.sp = rec.lsp || v35PickSpecies(slot); v36KeepSpecies(slot); }
    var vs = v36VisualOf(day);
    if (vs !== slot.stage) setSlotStage(slot, vs, true);
    else if (vs === 4 && slot.mesh && slot.mesh.userData && slot.mesh.userData.v36day !== day) setSlotStage(slot, vs, true);   // 6일차 ↔ 7일차 모델 갱신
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
  function setSlotStage(slot, stage, viewOnly){
    if (slot.mesh){ if (slot.mesh.parent) slot.mesh.parent.remove(slot.mesh); slot.mesh = null; }
    slot.stage = stage;
    slot.seq++;
    if (!viewOnly) v36SaveSlot(slot);   // viewOnly = 화면만 갱신
    if (stage === 0) return;
    slot.species = (slot.rec && slot.rec.sp) ? slot.rec.sp : (slot.species || null);
    if (stage >= 3 && slot.rec && !slot.rec.sp){ slot.rec.sp = slot.rec.lsp || v35PickSpecies(slot); slot.species = slot.rec.sp; v36KeepSpecies(slot); }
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
