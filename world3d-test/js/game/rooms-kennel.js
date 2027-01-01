/* world3d · js/game/rooms-kennel.js — 견사 들어가기·나가기·틱 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v52KenCutMake(id){
    v52KenCutClear();
    var g = null; S.scene.children.forEach(function(o){ if (o.userData.ken && o.userData.ken.id === id) g = o; });
    if (!g) return;
    window.V4BATCH.open(g);   // 이 견사만 낱개로 그려야 앞 펜스를 흐리게 할 수 있다
    var K = g.userData.ken;
    g.children.forEach(function(o){   // 문(Group)은 그대로 — 문 쪽 펜스와 카메라 쪽(남쪽) 면만
      if (!o.isMesh || !(Math.abs(o.position.z - K.front) < 0.05 || o.position.z > K.d / 2 - 0.08)) return;
      var m = o.material.clone(); m.transparent = true;
      V52KEN.cut.push({ mesh: o, base: o.material, mat: m });
      o.material = m;
    });
  }
  function v52KennelEnter(kk){
    if (!V52.inited || !kk || !kk.cell || !S.camera || !S.controls || !S.human) return false;
    if (V52.active || v4HardBusy()) return false;
    if (V52.kennel && V52.kennel.id === kk.id) return true;
    var rm = v52KenRoom(kk), nms = (kk.names || []).filter(Boolean);
    V52.kennel = { id: kk.id, rm: rm, goal: S.tapActive ? S.tapGoal : null };
    v52KenCutMake(kk.id);
    v52CamSnap(); S.followActive = false; CAMROT.delta = 0; CAMROT.dphi = 0; V52.camPhi = rm.camPhi; V52.camDone = null;
    var d = v52FitDist(rm, V52.camTheta, deg(rm.camPhi), rm.pad);
    S.controls.minDistance = 1.2; S.controls.maxDistance = Math.max(60, d * 2);
    v52CamTo(new THREE.Vector3(kk.cx, V52.tgtY, kk.cz), V52.camTheta, deg(rm.camPhi), d, V52_CAM_DUR);
    var el = v4Dom('v52room');
    v4Dom('v52room-name').textContent = v52KenLabel(kk);
    v4Dom('v52room-cnt').textContent = nms.join(', ');
    v4Dom('v52room-exit').hidden = false; el.classList.remove('nox');   // 견사 들여다보기는 나가기 버튼이 있어야 닫힌다
    el.hidden = false; el.classList.add('on');
    v4OvlAdd('kennel');
    if (V4MAP.open){ var i = V4OVL.list.indexOf('2d'); if (i >= 0) V4OVL.list.push(V4OVL.list.splice(i, 1)[0]); }   // 뒤로가기는 보이는 2D 부터 닫는다
    V4.lastNear = '';
    return true;
  }
  function v52KennelExit(keepCam){
    if (!V52.kennel) return false;
    V52.kennel = null; V4DOORF.force = null;   // 문은 다시 닫힘 (펜스는 틱에서 되돌아온다)
    if (!keepCam) v52CamHome();
    v52HideBar(); v4OvlDrop('kennel'); V4.lastNear = '';
    return true;
  }
  function v52KennelTick(dt){
    var k = V52.kennel, g = S.tapActive ? S.tapGoal : null;
    if (k){
      if (S.strolling || v4EscortActive() || (g && (!k.goal || Math.hypot(g.x - k.goal.x, g.z - k.goal.z) > 0.3))) v52KennelExit();   // 새로 걷기 시작 = 시점도 따라간다
    }
    if (!V52KEN.cut.length) return;
    var want = V52.kennel ? 0 : 1;
    if (V52KEN.cur !== want){
      V52KEN.cur = want ? Math.min(1, V52KEN.cur + dt / 0.2) : Math.max(0, V52KEN.cur - dt / 0.2);
      var op = V52KEN.op + (1 - V52KEN.op) * V52KEN.cur;
      V52KEN.cut.forEach(function(o){ o.mat.opacity = o.base.opacity * op; o.mat.alphaTest = o.base.alphaTest * op; });
    } else if (want) v52KenCutClear();
  }
