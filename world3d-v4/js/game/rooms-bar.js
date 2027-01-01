/* world3d · js/game/rooms-bar.js — 방 바 표시·방 들어가기·견사 이름표 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v52ShowBar(id){
    var el = document.getElementById('v52room'); var rm = V52.rooms[id]; if (!el || !rm) return;
    var nm = document.getElementById('v52room-name'), ct = document.getElementById('v52room-cnt');
    if (nm) nm.textContent = rm.name;
    var n = v52Count(id);
    if (ct) ct.textContent = n > 0 ? (n + '마리') : '';
    var ex = document.getElementById('v52room-exit'); if (ex) ex.hidden = true;   // 방은 그냥 걸어서 드나든다
    el.hidden = false; el.classList.add('on', 'nox');
  }
  function v52HideBar(){ var el = document.getElementById('v52room'); if (!el) return; el.classList.remove('on'); el.hidden = true; }
  function v52RoomAt(x, z){
    if (!V52.inited || !GW) return '';
    var l = v52W2L(x, z);
    for (var i = 0; i < V52.order.length; i++){
      var rm = V52.rooms[V52.order[i]]; if (!rm) continue;
      if (Math.abs(l.u - rm.u) < rm.w / 2 - 0.02 && Math.abs(l.v - rm.v) < rm.d / 2 - 0.02) return rm.id;
    }
    return '';
  }
  function v52Enter(id){
    var rm = V52.rooms[id]; if (!rm) return false;
    if (V52.active === id) return true;
    if (V52.kennel) v52KennelExit(true);
    V52.active = id; V52.exiting = false;
    if (S.controls && S.camera){
      v52CamSnap();
      S.followActive = false; V52.camDone = null;
      CAMROT.delta = 0; CAMROT.dphi = 0;
      V52.camPhi = rm.camPhi || 48;
      var th = V52.camTheta, ph = deg(V52.camPhi);
      var d = v52FitDist(rm, th, ph, 1.04);
      S.controls.minDistance = 1.2; S.controls.maxDistance = Math.max(60, d * 2);
      var tgt = new THREE.Vector3(rm.c[0], V52.tgtY, rm.c[1]);
      v52CamTo(tgt, th, ph, d, V52_CAM_DUR);
    }
    try { v4OvlAdd('room'); } catch (e0) {}
    v52ShowBar(id);
    try { v52BuildRoomDogs(); } catch (e1) {}
    try { v52SilFront(id); } catch (e1b) {}
    try { v52ShowBar(id); } catch (e2) {}
    try { v4Toast(rm.name + ' — 아이를 누르면 피드가 열려요', null, 2400, 'v52in:' + id); } catch (e3) {}
    try { V4.lastNear = ''; } catch (e4) {}
    return true;
  }
  function v52LeaveRoom(){
    if (!V52.active) return;
    V52.active = ''; V52.exiting = false;
    v52CamHome();
    v52HideBar();
    try { v4OvlDrop('room'); } catch (e) {}
    try { V4.lastNear = ''; } catch (e2) {}
  }
  function v52CamHome(){   // 방·견사 시점 → 들어가기 전 카메라로 돌아온 뒤 캐릭터를 다시 따라간다 (13차 ①)
    var sv = V52.camSave; if (!sv || !S.controls || !S.camera) return;
    var off = sv.pos.clone().sub(sv.tgt), fit = fitDist(S.viewKey);
    CAMROT.delta = sv.delta; CAMROT.dphi = sv.dphi; S.followActive = true;
    if (sv.view > 0 && Math.abs(fit - sv.view) > 1e-3){   // 방 안에서 화면 크기가 바뀌었으면 onResize 와 같은 비율로 거리만 맞춘다
      off.multiplyScalar(fit / sv.view); S.fitRef = sv.fit * fit / sv.view; updateCameraLimits(S.fitRef);
    } else { S.fitRef = sv.fit; S.controls.minDistance = sv.min; S.controls.maxDistance = sv.max; }
    var r = off.length();
    v52CamTo(sv.tgt.clone(), Math.atan2(off.x, off.z), Math.acos(Math.max(-1, Math.min(1, off.y / r))), r, V52_CAM_DUR);
    V52.camDone = function(){ V52.camSave = null; };
  }
  function v52KenLabel(kk){ return v4KennelSub(kk.id) || (kk.cell && kk.cell.label) || kk.id; }
  function v52KenRoom(kk){
    var c = kk.cell, a = deg(c.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a);
    return { u: 0, v: 0, w: wl(c.w), d: wl(c.d), h: KEN_H, c: [kk.cx, kk.cz], camPhi: V52KEN.phi, pad: V52KEN.pad,
      l2w: function(u, v){ return { x: kk.cx + u * ca - v * sa, z: kk.cz + u * sa + v * ca }; } };
  }
  function v52KenDoorTag(id){
    for (var i = 0; i < DOORS.length; i++) if (DOORS[i].tag === 'kennel:' + id || DOORS[i].tag === 'room:' + id) return DOORS[i].tag;
    return '';
  }
  function v52KenNearName(kk){   // 톡 한 화면 자리(_ndc)에서 가장 가까운 아이
    var best = '', bd = 1e9;
    (kk.items || []).forEach(function(it){
      _hitV.set(it.root.position.x, 0.03 + (it.height || 0.4) * 0.5, it.root.position.z).project(S.camera);
      var d = Math.hypot((_hitV.x - _ndc.x) * (S.camera.aspect || 1), _hitV.y - _ndc.y);
      if (d < bd){ bd = d; best = it.name; }
    });
    return best;
  }
  function v4BatchStill(){
    var no = [S.objects.blueShed, S.objects.mungkeu];
    DOORS.forEach(function(d){ no.push(d.leaf); });
    Object.keys(OP.props || {}).forEach(function(k){ var p = OP.props[k]; if (p && p.mesh) no.push(p.mesh); });
    V52CUT.meshes.forEach(function(e){ no.push(e.mesh); });
    return window.V4BATCH.build(S.scene, S.stillRoots || [], function(o){ return no.indexOf(o) >= 0; });
  }
  function v52KenCutClear(){   // 원래 공용 재질로 되돌리고 복제본은 버린다
    window.V4BATCH.close();
    V52KEN.cut.forEach(function(o){ o.mesh.material = o.base; o.mat.dispose(); });
    V52KEN.cut = []; V52KEN.cur = 1;
  }
