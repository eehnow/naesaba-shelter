/* world3d · js/ui/care-gift.js → js/ui/care-prop.js — 소품 상호작용·앉기 (care-gift.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4PropInteractive(key){ return !!(V4_PROP_ACT[v4PropBase(key)] && OP.props[key] && !OP.props[key].stored && !OP.props[key].deleted); }
  function v4PropWalkTo(key){
    var pr = OP.props[key]; if (!pr || !S.human) return false;
    v4EscortCancelEarly('prop');   // 14차 ①
    var tx = pr.x, tz = pr.z + 0.52, ni = NAV.ready ? navNearestFree(tx, tz, 30, true) : -1;
    if (ni >= 0){ var c = navCellXZ(ni); tx = c.x; tz = c.z; }
    S.pendingPropAct = { key: key, until: performance.now() + 9000 };
    var act = V4_PROP_ACT[v4PropBase(key)];
    if (act && act.kind !== 'sit') v4Toast(v37PropName(key) + ' · ' + act.label + ' ›', null, 2400, 'propact:' + key);   // 2027-01-02: 벤치 앉기 안내 토스트 없앰
    startTapWalk(tx, tz, true);
    return true;
  }
  function v4NearestAnimal(x, z, catsOnly, maxD){
    var best = null, bd = maxD || 3.0;
    var arr = (ROSTER && ROSTER.npcs) || [];
    for (var i = 0; i < arr.length; i++){
      var d = arr[i]; if (!d || !d.root || !d.model) continue;
      if (catsOnly && !v4BubIsCat(d)) continue;
      if (!catsOnly && d.kind === 'cat' && V4_PROP_ACT) { /* cats can eat too */ }
      var dd = Math.hypot(d.root.position.x - x, d.root.position.z - z);
      if (dd < bd){ bd = dd; best = d; }
    }
    try { if (!best && catsOnly === false && ESCORT && ESCORT.guest && ESCORT.guest.root){ var g = ESCORT.guest; var dg = Math.hypot(g.root.position.x - x, g.root.position.z - z); if (dg < bd){ bd = dg; best = g; } } } catch (e) {}
    return best;
  }
  /* 9차 ⑨: 벤치 실측 — 회전 전 로컬 정점에서 등받이(가장 높은 25%)의 반대쪽을 앞으로 잡고, 팔걸이를 뺀 가운데 앞쪽 절반의 최고점 = 좌판 윗면 */
  function v4SeatOf(mesh){
    if (mesh.userData.v4seat) return mesh.userData.v4seat;
    mesh.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), P = [], bb = new THREE.Box3(), v = new THREE.Vector3(), i;
    mesh.traverse(function(o){
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      var p = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (var k = 0; k < p.count; k += 2){ v.fromBufferAttribute(p, k).applyMatrix4(m); bb.expandByPoint(v); P.push(v.x, v.y, v.z); }
    });
    if (!P.length) return null;
    var dx = bb.max.x - bb.min.x, dz = bb.max.z - bb.min.z, ax = dx < dz ? 0 : 2, wx0 = 2 - ax;   // 짧은 축 = 앞뒤
    var c = [(bb.min.x + bb.max.x) / 2, 0, (bb.min.z + bb.max.z) / 2], hw = Math.max(dx, dz) / 2, hd = Math.min(dx, dz) / 2, yHi = bb.min.y + (bb.max.y - bb.min.y) * 0.75, sum = 0, top = -1e9;
    for (i = 0; i < P.length; i += 3) if (P[i + 1] > yHi) sum += P[i + ax] - c[ax];
    var dir = sum > 0 ? -1 : 1;
    for (i = 0; i < P.length; i += 3){ var f = (P[i + ax] - c[ax]) * dir; if (f > 0 && Math.abs(P[i + wx0] - c[wx0]) < hw * 0.6 && P[i + 1] > top) top = P[i + 1]; }
    var s = mesh.scale.x || 1;
    return (mesh.userData.v4seat = { top: top * s, edge: hd * s, cx: c[0] * s, cz: c[2] * s, yaw: ax === 0 ? dir * Math.PI / 2 : (dir > 0 ? 0 : Math.PI) });
  }
  /* 앉은 자세 실측(옷마다 1회) — bottom: 엉덩이·허벅지 밑면 높이 · legBack: 정강이·발의 가장 뒤쪽 (둘 다 root 기준 · 월드 길이) */
  function v4SitPose(ch){
    if (ch.v4sit) return ch.v4sit;
    var a = ch.actions && ch.actions.Sitting; if (!a) return null;
    ch.mixer.stopAllAction(); a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play(); ch.mixer.update(0);
    ch.root.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(ch.root.matrixWorld).invert(), sc = ch.root.scale.x, v = new THREE.Vector3(), bottom = 1e9, legBack = 1e9;
    ch.model.traverse(function(o){
      if (!o.isSkinnedMesh) return;
      o.skeleton.update();
      var g = o.geometry.attributes, fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform', w = new THREE.Vector4(), n = new THREE.Vector4();
      for (var i = 0; i < g.position.count; i++){
        w.fromBufferAttribute(g.skinWeight, i); n.fromBufferAttribute(g.skinIndex, i);
        var m = Math.max(w.x, w.y, w.z, w.w), b = o.skeleton.bones[m === w.x ? n.x : m === w.y ? n.y : m === w.z ? n.z : n.w], nm = (b && b.name) || '';
        var seat = /Hips|UpLeg/i.test(nm), leg = !seat && /Leg|Foot|Toe/i.test(nm);
        if (!seat && !leg) continue;
        v.fromBufferAttribute(g.position, i); o[fn](i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        if (seat) bottom = Math.min(bottom, v.y * sc); else legBack = Math.min(legBack, v.z * sc);
      }
    });
    return (ch.v4sit = (bottom < 1e8 && legBack < 1e8) ? { bottom: bottom, legBack: legBack } : null);
  }
  function v4SitOn(pr){   // 앉기 성공 = true · 앉은 클립이 없는 옷(원피스·치마·리그 다른 2벌)은 벤치 앞에 서서 쉰다 = false
    var H = S.human, seat = v4SeatOf(pr.mesh); if (!seat) return false;
    var yaw = pr.mesh.rotation.y + seat.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), r = pr.mesh.rotation.y;
    var bx = pr.x + seat.cx * Math.cos(r) + seat.cz * Math.sin(r), bz = pr.z - seat.cx * Math.sin(r) + seat.cz * Math.cos(r);
    var put = function(d){ H.root.position.x = bx + fx * d; H.root.position.z = bz + fz * d; };
    if (V4_SIT.active) v4SitEnd();
    V4_SIT.y0 = H.root.position.y || 0;
    if (V36_TOOL.anim){ V36_TOOL.anim = null; try { v36HideTools(); } catch (eTh) {} }
    H.root.rotation.y = yaw;
    try { S.mode = 'Idle'; applyMode(); updateUI(); } catch (e1) {}
    V4_SIT.out = { x: bx + fx * (seat.edge + 0.17), z: bz + fz * (seat.edge + 0.17), yaw: yaw };
    var pose = (v4AnimCheck('Sitting').ok && !v4ActionBusy()) ? v4SitPose(H) : null;
    if (!pose || !v4AnimPlayOnce('Sitting', 9200, { hold: true })){ put(seat.edge + 0.17); return false; }
    var act = H.actions.Sitting; act.stopFading(); act.setEffectiveWeight(1);   // 자리와 자세를 같은 프레임에 (서 있는 다리가 좌판을 지나가지 않게)
    V4_SIT.seatTopY = pr.mesh.position.y + seat.top;
    V4_SIT.y = V4_SIT.seatTopY - pose.bottom;
    put(seat.edge - pose.legBack + 0.006);   // 정강이·발이 좌판 앞 모서리 바로 앞에 걸리는 자리
    H.root.position.y = V4_SIT.y;
    V4_SIT.active = true; V4_SIT.until = performance.now() + 9000;
    return true;
  }
  function v4SitEnd(){
    V4_SIT.active = false; V4_SIT.seatTopY = null;
    if (V4ANIM.oneshot && V4ANIM.oneshot.name === 'Sitting') v4AnimEndOneShot(true);
    var H = S.human, o = V4_SIT.out; if (!H) return;
    H.root.position.y = V4_SIT.y0 || 0;
    if (o){   // 좌판 안에서 일어서지 않게 벤치 바로 앞으로
      H.root.position.x = o.x; H.root.position.z = o.z; V4_SIT.out = null;
      if (MOVE_ON){ try { Movement.teleport('human', o.x, o.z, H.root.rotation.y); } catch (eMvSe) {} }
    }
  }
  function v4PropPickAnimals(x, z, maxD, count){
    var list = ((ROSTER && ROSTER.npcs) || []).concat(ESCORT && ESCORT.guest ? [ESCORT.guest] : []).filter(function(d){
      if (!d || !d.model || !d.root || !d.root.parent || d.inside) return false;
      return Math.hypot(d.root.position.x - x, d.root.position.z - z) <= (maxD || 5.5);
    });
    list.sort(function(a, b){ return Math.hypot(a.root.position.x - x, a.root.position.z - z) - Math.hypot(b.root.position.x - x, b.root.position.z - z); });
    return list.slice(0, count || 1);
  }
  function v4PropAnimalCall(d, pr, actName, holdMs){
    if (!d || !d.root || !pr) return false;
    for (var i = V4PC.list.length - 1; i >= 0; i--) if (V4PC.list[i].d === d) V4PC.list.splice(i, 1);
    var tx = pr.x, tz = pr.z, ty = 0.02;
    if (v4PropBase(pr.key) === 'prop_donut_bed'){ ty = 0.05; }
    else if (v4PropBase(pr.key) === 'prop_wood_bench'){
      var seat = v4SeatOf(pr.mesh); ty = ((seat && seat.top) || 0.26) + (pr.mesh.position.y || 0);
      tx = pr.x; tz = pr.z;
      if (S.human && V4_SIT.active){ var r = pr.mesh.rotation.y; tx += Math.cos(r) * 0.32; tz -= Math.sin(r) * 0.32; }
    }
    V4PC.list.push({ d: d, x: tx, z: tz, y: ty, act: actName || 'loaf', hold: holdMs || 9000, phase: 'go', nextAct: 0, replayAt: 0, started: performance.now() });
    d.tgt = null; d.waitU = 999999;
    return true;
  }
  function v4PropCallTick(dt, now){
    if (!V4PC.list.length) return;
    var step = Math.max(0, Math.min(0.1, dt || 0.016)) * 1.35;
    for (var i = V4PC.list.length - 1; i >= 0; i--){
      var c = V4PC.list[i], d = c.d;
      if (!d || !d.root || !d.root.parent){ V4PC.list.splice(i, 1); continue; }
      if (now - c.started > (c.hold || 9000) + 15000){ d.waitU = 1200; V4PC.list.splice(i, 1); continue; }
      if (c.phase === 'go'){
        d.waitU = 999999;
        var dx = c.x - d.root.position.x, dz = c.z - d.root.position.z, dd = Math.hypot(dx, dz);
        if (dd < 0.06){
          d.root.position.x = c.x; d.root.position.z = c.z; d.root.position.y = c.y;
          c.phase = 'do'; c.nextAct = now + c.hold;
          try { v4ReactPlay(d, c.act, (V4REACTS[c.act] && V4REACTS[c.act].dur) || 2.4); } catch (eR) {}
          c.replayAt = now + (((V4REACTS[c.act] && V4REACTS[c.act].dur) || 2.4) * 1000) + 150;
          continue;
        }
        var st = Math.min(dd, step);
        d.root.position.x += dx / dd * st; d.root.position.z += dz / dd * st;
        var yaw = Math.atan2(dx, dz), diff = ((yaw - d.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        d.root.rotation.y += diff * Math.min(1, 8 * (dt || 0.016));
        if (d.actions && d.actions.Walk && d.cur !== d.actions.Walk){ try { if (d.cur) d.cur.fadeOut(0.15); d.cur = d.actions.Walk; d.cur.reset().fadeIn(0.15).play(); } catch (eW) {} }
        continue;
      }
      d.waitU = 999999; d.root.position.x = c.x; d.root.position.z = c.z; d.root.position.y = c.y;
      if (now >= c.nextAct){ V4PC.list.splice(i, 1); d.waitU = 1400; d.tgt = null; d.root.position.y = 0; try { if (d.actions && d.actions.Idle && d.cur !== d.actions.Idle){ if (d.cur) d.cur.fadeOut(0.2); d.cur = d.actions.Idle; d.cur.reset().fadeIn(0.2).play(); } } catch (eI) {} continue; }
      if (now >= c.replayAt && now < c.nextAct - 400){ var dur = ((V4REACTS[c.act] && V4REACTS[c.act].dur) || 2.4); try { v4ReactPlay(d, c.act, dur); } catch (eR2) {} c.replayAt = now + dur * 1000 + 150; }
    }
  }
  function v4PropInteract(key, silent){
    var pr = OP.props[key]; if (!pr || pr.stored || pr.deleted) return false;
    var act = V4_PROP_ACT[v4PropBase(key)]; if (!act) return false;
    v4EscortCancelEarly('prop');
    var x = pr.x, z = pr.z;
    if (act.kind === 'sit'){
      if (S.human){
        try { S.tapActive = false; S.tapTarget = null; } catch (e0) {}
        v4SitOn(pr);
        if (MOVE_ON){ try { Movement.teleport('human', S.human.root.position.x, S.human.root.position.z, S.human.root.rotation.y); } catch (eMvSit) {} }
        try { showBubble('human', '아~ 편하다', 1800, 'happy'); } catch (e2) {}
      }
      var listB = v4PropPickAnimals(x, z, 5.5, 1);
      if (listB.length) v4PropAnimalCall(listB[0], pr, 'sit', 9000);
      try { v4Sfx('click'); } catch (eS) {}
      return true;
    }
    if (act.kind === 'rest'){
      var listR = v4PropPickAnimals(x, z, 5.5, 2);
      if (!listR.length) listR = v4PropPickAnimals(x, z, 99, 1);
      listR.forEach(function(d, i){ setTimeout(function(){ v4PropAnimalCall(d, pr, 'loaf', 9000); }, i * 250); });
      return true;
    }
    if (act.kind === 'cat'){
      var listC = v4PropPickAnimals(x, z, 5.5, 1);
      if (listC.length) v4PropAnimalCall(listC[0], pr, 'pounce', 9000);
      return true;
    }
    if (act.kind === 'eat' || act.kind === 'drink'){
      var dg2 = v4NearestAnimal(x, z, false, 3.4);
      if (dg2){ v4ReactPlay(dg2, 'sniff', 2.0); }
      try { v4Sfx('dig'); } catch (eS2) {}
      return true;
    }
    if (act.kind === 'play'){
      try {
        var list = v4PropPickAnimals(x, z, 3.8, 2);
        var picks = ['hop', 'pounce', 'spin', 'bow', 'paw', 'tilt', 'tailcurl', 'stretch', 'wag', 'sniff', 'groom'];
        list.forEach(function(d, i){
          var nmAct = picks[(Math.random() * picks.length) | 0];
          setTimeout(function(){ if (d.root && d.root.parent) v4ReactPlay(d, nmAct, (V4REACTS[nmAct] && V4REACTS[nmAct].dur) || 1.4); }, i * 220);
        });
      } catch (eP) {}
      return true;
    }
    return false;
  }
  function v4PropActOnArrive(){
    if (!S.pendingPropAct) return;
    var p = S.pendingPropAct; S.pendingPropAct = null;
    if (performance.now() > p.until) return;
    try { v4PropInteract(p.key); } catch (e) {}
  }
  function v4SitTick(){
    if (!V4_SIT.active || !S.human) return;
    var now = performance.now();
    if (now > V4_SIT.until || !(V4ANIM.oneshot && V4ANIM.oneshot.name === 'Sitting') || S.tapActive || S.strolling || (typeof ESCORT !== 'undefined' && ESCORT.phase && ESCORT.phase !== 'idle')){
      v4SitEnd(); return;
    }
    S.human.root.position.y = V4_SIT.y;
  }
