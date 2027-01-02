/* world3d · js/game/yard-critters.js — 들쥐·참새·도착 처리·탭 판정 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37SpawnMouse(gltf, idx){
    var p = v37RandomGroundPoint(true) || { x: 2.2 + idx * 0.5, z: 2.4 };
    var wrap = v37CritterWrap(gltf, 0.13);
    wrap.position.set(p.x, 0.03, p.z);
    var hit = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), P2.hitMat); hit.position.set(p.x, 0.11, p.z);
    var rec = { alive: true, wrap: wrap, hit: hit, x: p.x, z: p.z, tx: p.x, tz: p.z, wait: 0.5 + Math.random() * 1.5, bob: Math.random() * 9, sp: 0.46 };
    hit.userData.pick = { type: 'mouse', ref: rec };
    S.scene.add(hit); P2.pick.push(hit);
    return rec;
  }
  function v37SpawnSparrow(gltf, idx){
    var p = v37RandomGroundPoint(true) || { x: -1 + idx, z: 2 };
    var wrap = v37CritterWrap(gltf, 0.16);
    wrap.position.set(p.x, 0.05, p.z);
    return { wrap: wrap, x: p.x, z: p.z, tx: p.x, tz: p.z, wait: 0.4 + Math.random() * 1.5, bob: Math.random() * 9, sp: 0.62, hop: 0 };
  }
  function v37TapMouse(m){
    if (!m || !m.alive || !S.human) return;
    v4EscortCancelEarly('mouse');   // 14차 ①
    if (!S.strolling && typeof v4HardBusy === 'function' && v4HardBusy()) return;   // 2027-01-02: 다른 동작 중이면 출발만 막고 pendingMouse 를 남기지 않는다
    var H = S.human.root.position;
    if (Math.hypot(H.x - m.x, H.z - m.z) > 0.55){
      S.pendingMouse = null;
      if (S.strolling && typeof v4StrollDetourGo === 'function'){   // 산책 중이면 detour 'mouse' 로 — 들쥐가 얼지 않게
        if (!v4StrollDetourGo('mouse', m, m.x, m.z)) return;
        toast('들쥐를 쫓아가는 중...'); return;
      }
      if (!v4WorkGo(m)) return;   // 2027-01-02: 출발 실패(다른 동작 등)면 pendingMouse 를 남기지 않는다
      S.pendingMouse = m; toast('들쥐를 쫓아가는 중...'); return;
    }
    v37CatchMouse(m, false);
  }
  function v37CatchMouse(m, walked){
    if (!m || !m.alive) return;
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번)
    if (MOVE_ON && !v4WorkBegin('mouse', 0.5 + v4WorkTurn(m), function(){ v37MouseDone(m); })) return;   // 두 손에 잡힌 순간 1회 지급
    m.wait = 3;   // 잡히는 동안 제자리
    mvFaceTo(m.x, m.z);
    try { v36PlayTool('mouse', m, 1.35); } catch (eT) {}
    if (!MOVE_ON) v37MouseDone(m);
  }
  function v37MouseDone(m){
    if (!m.alive) return;
    m.alive = false; if (m.wrap && !(V36_TOOL.anim && V36_TOOL.anim.target === m)) m.wrap.visible = false;   // 손에 들려 있으면 v4WorkClear 가 치운다
    if (m.hit){ m.hit.visible = false; var i = P2.pick.indexOf(m.hit); if (i >= 0) P2.pick.splice(i, 1); }
    addReward(15, 15, true);   // 하루 한도 없음 — 들쥐는 18~33초마다 다시 나온다
    sparkleAt(m.x, 0.14, m.z);
    v4Toast('들쥐를 잡았어요! ' + v4WonTx(15) + ' · +15 XP', null, 3000, 'mousedone');
    showBubble('human', '잡았다!', 1400, 'happy');
    V37CRIT.mouseNext = performance.now() + 18000 + Math.random() * 15000;
  }
  function v37InitCritters(){
    if (V37CRIT.ready || !P2.ready) return;
    V37CRIT.ready = true;
    try { v37WeedDayStart(); } catch (e0) {}
    for (var i = 0; i < 2; i++){
      (function(idx){
        v35LoadFile('assets/nature3/nat_field_mouse.glb', function(gltf){
          if (V37CRIT.mice.length <= idx) V37CRIT.mice[idx] = v37SpawnMouse(gltf, idx);
        });
      })(i);
    }
    for (var s = 0; s < 2; s++){
      (function(idx){
        v35LoadFile('assets/nature3/nat_sparrow.glb', function(gltf){
          if (V37CRIT.sparrows.length <= idx) V37CRIT.sparrows[idx] = v37SpawnSparrow(gltf, idx);
        });
      })(s);
    }
  }
  function v37UpdateCritters(dt, now){
    if (!V37CRIT.ready) return;
    V37CRIT.t += dt;
    if (dayKey() !== V37CRIT.weedDay) try { v37WeedDayStart(); } catch (eW) {}
    for (var i = 0; i < V37CRIT.mice.length; i++){
      var m = V37CRIT.mice[i]; if (!m || !m.alive) continue;
      if (m.wait > 0 || m === S.pendingMouse || (V4DETOUR.active && V4DETOUR.data === m)) m.wait -= dt;   // 잡으러 가는 들쥐는 그 자리에 얼어붙는다
      else {
        var dx = m.tx - m.x, dz = m.tz - m.z, dd = Math.hypot(dx, dz);
        if (dd < 0.06){ var np = v37RandomGroundPoint(true); if (np){ m.tx = np.x; m.tz = np.z; } m.wait = 0.15 + Math.random() * 1.1; }
        else {
          var st = Math.min(dd, m.sp * dt);
          m.x += dx / dd * st; m.z += dz / dd * st;
          if (m.wrap) m.wrap.rotation.y = Math.atan2(dx, dz);
        }
      }
      m.bob += dt * 11;
      if (m.wrap) m.wrap.position.set(m.x, 0.03 + Math.abs(Math.sin(m.bob)) * 0.012, m.z);
      if (m.hit) m.hit.position.set(m.x, 0.11, m.z);
    }
    if (now > (V37CRIT.mouseNext || 0)){
      var aliveN = 0; V37CRIT.mice.forEach(function(mm){ if (mm && mm.alive) aliveN++; });
      if (aliveN < 2){
        for (var j = 0; j < V37CRIT.mice.length; j++){
          var mm = V37CRIT.mice[j]; if (mm && !mm.alive){
            var p2 = v37RandomGroundPoint(true); if (!p2) break;
            mm.alive = true; mm.x = p2.x; mm.z = p2.z; mm.tx = p2.x; mm.tz = p2.z; mm.wait = 0.8;
            if (mm.wrap) mm.wrap.visible = true;
            if (mm.hit){ mm.hit.visible = true; if (P2.pick.indexOf(mm.hit) < 0) P2.pick.push(mm.hit); }
            break;
          }
        }
      }
      V37CRIT.mouseNext = now + 18000 + Math.random() * 15000;
    }
    for (var s = 0; s < V37CRIT.sparrows.length; s++){
      var b = V37CRIT.sparrows[s]; if (!b || !b.wrap) continue;
      b.bob += dt;
      if (b.wait > 0){ b.wait -= dt; b.wrap.position.y = 0.04 + Math.sin(b.bob * 3.2) * 0.008; b.hop = 0; }
      else {
        var ddx = b.tx - b.x, ddz = b.tz - b.z, d2 = Math.hypot(ddx, ddz);
        if (d2 < 0.08){ var np2 = v37RandomGroundPoint(true); if (np2){ b.tx = np2.x; b.tz = np2.z; } b.wait = 0.4 + Math.random() * 1.6; b.hop = 0; }
        else {
          var st2 = Math.min(d2, b.sp * dt);
          b.x += ddx / d2 * st2; b.z += ddz / d2 * st2;
          b.wrap.rotation.y = Math.atan2(ddx, ddz);
          b.wrap.rotation.z = Math.sin(b.bob * 2.6) * 0.08;
          b.hop = Math.abs(Math.sin(b.bob * 7.5)) * 0.05;   // #103: 총총/낮게 날아 이동
        }
        b.wrap.position.set(b.x, 0.05 + (b.hop || 0), b.z);
      }
    }
  }
  function v37OnHumanArriveExtra(){
    if (!S.human) return;
    var H = S.human.root.position;
    if (S.pendingWeed){ var w = S.pendingWeed; S.pendingWeed = null; if (v4WeedUp(w) && [w, w.at || w].some(function(p){ return Math.hypot(H.x - p.x, H.z - p.z) < w.r + 0.7; })) v37PullWeed(w, true); }   // 가다가 다른 곳을 톡 했으면 그만둔 것
    if (S.pendingMouse){ var m = S.pendingMouse; S.pendingMouse = null; if (m && m.alive) v37CatchMouse(m, true); }
    v4PetArrive();   // 12-30: 쓰다듬기 · 간식
    if (S.pendingGift){ S.pendingGift = null; if (v4GiftDist() < 1.35) v4GiftTapNow(); }   // 13차 ⑧
    if (S.pendingPlot){
      var p = S.pendingPlot; S.pendingPlot = null;
      if (p && p.slot){
        var pst = null; try { pst = v4NearestPlotStand(p.slot); } catch (ePP0) {}
        if (!pst || Math.hypot(H.x - pst.x, H.z - pst.z) < 0.9) v37DoPlotAct(p.slot, p.act);   // 그 밭 앞에 닿았을 때만 실행
      }
    }
    if (S.pendingPlotLook){ var pl = S.pendingPlotLook; S.pendingPlotLook = null; if (Math.hypot(H.x - pl.x, H.z - pl.z) < 0.7) v4PlotToast(pl.slot); }   // 다른 곳을 톡 해서 샜으면 안내하지 않는다
    if (S.pendingPropAct){ try { v4PropActOnArrive(); } catch (ePa) {} }
  }
  function v37TapDog(d){
    if (!d || !d.root) return;
    if (d.room52){ if (typeof v52TapRoomDog === 'function') v52TapRoomDog(d); return; }   // v52: 방 안 아이
    ROSTER.dogPin = { dog: d, until: performance.now() + 6000 };
    v37ShowBar(null, d);
    v37BarkFor(d);   // 아이 탭 → 로우파이 울음 (1.5s 쿨다운)
    v4PetGo(d, 'pet');
  }
  function v37TapPoop(po){
    if (!po || !po.alive || !S.human) return;
    var pdd = Math.hypot(S.human.root.position.x - po.x, S.human.root.position.z - po.z);
    if (pdd > 0.15 && pdd < 0.34) v36StartPoopClean(po);
    else { S.pendingPoop = po; v4WorkGo(po); toast((po.owner || '아이') + ' 똥한테 걸어가는 중...'); }
  }
