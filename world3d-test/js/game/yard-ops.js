/* world3d · js/game/yard-ops.js — 삭제한 아이 미니 UI (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37DeletedList(){ try { var a = JSON.parse(localStorage.getItem(V37DEL_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function v37IsDeleted(key){ return v37DeletedList().indexOf(key) >= 0; }
  function v37MarkDeleted(key){ try { var a = v37DeletedList(); if (a.indexOf(key) < 0){ a.push(key); localStorage.setItem(V37DEL_KEY, JSON.stringify(a.slice(-500))); } } catch (e) {} }
  function v37RotHide(){
    clearTimeout(V36ROT.hideT); V36ROT.pr = null;
    ['opRotBtn', 'opDupBtn', 'opDelBtn', 'opRotDeg'].forEach(function(id){ var e = document.getElementById(id); if (e) e.classList.remove('on'); });
  }
  function v37OpDup(pr){
    if (!pr || !CO) return null;
    var n = 1, key = 'dup_' + n + '_' + pr.key;
    while (OP.props[key]){ n++; key = 'dup_' + n + '_' + pr.key; }
    var placed = null;
    for (var k = 0; k < 8 && !placed; k++){
      var ang = deg(pr.rotDeg || 0) + k * Math.PI / 4;
      var x = pr.x + Math.cos(ang) * 0.65, z = pr.z + Math.sin(ang) * 0.65;
      if (Math.abs(x) > CO.W / 2 - 0.7 || Math.abs(z) > CO.D / 2 - 0.7) continue;
      if (v36DropBad(key, x, z)) continue;
      placed = { x: x, z: z };
    }
    if (!placed) placed = { x: pr.x + 0.65, z: pr.z };   // #82: 바로 옆 +0.65 wu
    var clone = pr.mesh.clone(true);
    clone.position.set(placed.x, pr.mesh.position.y, placed.z);
    clone.rotation.copy(pr.mesh.rotation); clone.scale.copy(pr.mesh.scale);
    S.scene.add(clone);
    v36OpRegister(key, clone, pr.rotDeg);
    var np = OP.props[key];
    if (np){ np.x = placed.x; np.z = placed.z; np.rotDeg = pr.rotDeg; np.mesh.position.set(placed.x, pr.mesh.position.y, placed.z); np.mesh.rotation.y = deg(pr.rotDeg); v36SyncHit(np); }
    rebuildPropColliders(); opSave(); if (NAV.ready) navBuild();
    toast(v37PropName(pr.key) + ' 복제 (' + placed.x.toFixed(2) + ', ' + placed.z.toFixed(2) + ')');
    if (np) v36RotBtnShow(np, 2200);
    return key;
  }
  function v37OpDel(pr){
    if (!pr) return false;
    if (pr.key === 'watering_can_static' || pr.protected){ toast('꼭 필요한 건물·소품은 지울 수 없어요'); return false; }
    if (pr.hit && pr.hit.parent && pr.hit.parent.userData && pr.hit.parent.userData.v36hit) S.scene.remove(pr.hit.parent);
    else if (pr.hit && pr.hit.parent) pr.hit.parent.remove(pr.hit);
    if (pr.mesh && pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
    var i1 = OP_PROPS.indexOf(pr.key); if (i1 >= 0) OP_PROPS.splice(i1, 1);
    delete OP.props[pr.key];
    v37MarkDeleted(pr.key);
    v37RotHide();
    rebuildPropColliders(); opSave(); if (NAV.ready) navBuild();
    toast(v37PropName(pr.key) + ' 삭제');
    return true;
  }
  function v37BindOpMini(){
    var rb = document.getElementById('opRotBtn');
    if (rb && !rb.__v37){
      rb.__v37 = true;
      rb.addEventListener('pointerdown', function(e){
        e.stopPropagation(); e.preventDefault();
        var pr = V36ROT.pr; if (!pr) return;
        V37ROTDRAG.id = e.pointerId; V37ROTDRAG.y0 = e.clientY; V37ROTDRAG.rot0 = pr.rotDeg; V37ROTDRAG.moved = false;
        try { rb.setPointerCapture(e.pointerId); } catch (er) {}
        clearTimeout(V36ROT.hideT);
      });
      rb.addEventListener('pointermove', function(e){
        if (V37ROTDRAG.id !== e.pointerId) return;
        var pr = V36ROT.pr; if (!pr) return;
        var dy = V37ROTDRAG.y0 - e.clientY;
        /* v4.19 (64번): 회전 버튼을 누른 채 드래그 = V37ROTDRAG 1° 단위 슬라이드 정밀 조절 (위로 +1° · 아래로 −1°) */
        if (!V37ROTDRAG.moved && Math.abs(dy) < 5) return;
        V37ROTDRAG.moved = true;
        var nd = v4Norm(V37ROTDRAG.rot0 + Math.round(dy));
        if (nd !== pr.rotDeg){
          pr.rotDeg = nd;
          pr.mesh.rotation.y = deg(pr.rotDeg); v36SyncHit(pr);
          if (OP.drag) OP.drag.srot = pr.rotDeg;
          v36RotBtnPlace(pr);
          var dg = document.getElementById('opRotDeg'); if (dg) dg.textContent = v4RelDisp(pr.rotDeg) + '°';
        }
      });
      var end = function(e){
        if (V37ROTDRAG.id !== e.pointerId) return;
        V37ROTDRAG.id = null;
        var pr = V36ROT.pr; if (!pr) return;
        if (V37ROTDRAG.moved){
          V37ROTDRAG.suppressT = performance.now();   // v4.19 (64번): 1° 드래그 직후 버튼 click 이 90° 로 덮어쓰지 않게
          pr.t = Date.now();
          try { v4PropSave(pr.key); } catch (eSv) {}   // v4.19 (64번): 1° 값 그대로 공용 DB 저장 (v36PropsSync + opSave + app_config push)
          rebuildPropColliders(); if (NAV.ready) navBuild();
          v36RotBtnShow(pr, 2200);
          v4Toast(v37PropName(pr.key) + ' · ' + v4RelDisp(pr.rotDeg) + '° (1° 정밀 조절)', null, 1600, 'rotdrag:' + pr.key);
        } else {
          e.preventDefault(); e.stopPropagation();
          v36RotBtnTap();
        }
      };
      rb.addEventListener('pointerup', end);
      rb.addEventListener('pointercancel', function(e){ if (V37ROTDRAG.id === e.pointerId){ V37ROTDRAG.id = null; v36RotBtnShow(V36ROT.pr, 2200); } });
      rb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); });
    }
    var db = document.getElementById('opDupBtn');
    if (db && !db.__v37){
      db.__v37 = true;
      db.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
      db.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (typeof adminAllowed === 'function' && !adminAllowed()) return; v37OpDup(V36ROT.pr); });
    }
    var xb = document.getElementById('opDelBtn');
    if (xb && !xb.__v37){
      xb.__v37 = true;
      xb.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
      xb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (typeof adminAllowed === 'function' && !adminAllowed()) return; v37OpDel(V36ROT.pr); });
    }
  }
