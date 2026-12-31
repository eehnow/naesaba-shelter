/* world3d · js/game/props.js — 소품 옮기기·편집
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  // v3.7 (#58): raycast 히트박스 = 실제 GLB/메시 전체 Box3(+10% 터치 여유) 자동 생성 · 위치/회전 동기화
  function v4PropBarShow(pr, ms){
    var bar = v4Dom('v4propbar'); if (!bar || !pr) return;
    V4PROP.sel = pr;
    var nm = v4Dom('v4propbar-name'); if (nm) nm.textContent = v37PropName(pr.key);
    var delB = v4Dom('v4prop-del');
    var admB = false; try { admB = (typeof adminAllowed === 'function' && adminAllowed()); } catch (eAdm) {}
    if (delB){ delB.hidden = !admB; delB.disabled = !admB; delB.style.display = admB ? '' : 'none'; }   // v4.11: 삭제 버튼은 운영자(유기견 TV)에게만
    bar.hidden = false;
    try { bar.offsetWidth; } catch (e0) {}
    bar.classList.add('on');
    if (typeof v4OvlAdd === 'function') v4OvlAdd('propbar');
    if (V4PROP.barT) clearTimeout(V4PROP.barT);
    V4PROP.barT = (ms === 0) ? 0 : setTimeout(function(){ v4PropBarHide(); }, ms || 6000);
  }
  function v4PropBarHide(){
    var bar = v4Dom('v4propbar'); if (bar){ bar.classList.remove('on'); bar.hidden = true; }
    if (typeof v4OvlDrop === 'function') v4OvlDrop('propbar');
    if (V4PROP.barT){ clearTimeout(V4PROP.barT); V4PROP.barT = 0; }
    if (!OP.drag) V4PROP.sel = null;
  }
  function v4PropStore(key){
    var pr = (key && typeof key === 'object') ? key : OP.props[key];
    if (!pr || !pr.mesh || pr.stored || pr.deleted) return false;
    if (OP.drag && OP.drag.key === pr.key){ OP.drag = null; if (S.controls) S.controls.enabled = true; }
    OP.pressKey = null; clearTimeout(OP.timer);
    setTimeout(function(){ OP.blockTapId = null; }, 30);
    pr.mesh.position.y = 0;
    pr.stored = true; pr.t = Date.now();
    v4PropVis(pr, false);
    try { v36DropMark(pr, null); } catch (e0) {}
    try { v37RotHide(); } catch (e1) {}
    v4PropSave(pr.key);
    if (NAV.ready) navBuild();
    v4PropBarHide();
    v4Toast(v37PropName(pr.key) + ' → 파란 창고에 넣었어요 · 창고를 탭하면 다시 꺼낼 수 있어요', null, 2600, 'store:' + pr.key);
    return true;
  }
  function v4StoredList(){
    var out = [];
    for (var i = 0; i < OP_PROPS.length; i++){ var k = OP_PROPS[i], pr = OP.props[k]; if (pr && pr.stored && !pr.deleted) out.push(k); }
    return out;
  }
  function v4ShedInfo(){
    if (V4SHED.info) return V4SHED.info;
    var g = S.objects && S.objects.blueShed; if (!g || !L || !L.shed || !L.shed.rect || typeof THREE === 'undefined') return null;
    var dShed = wl(L.shed.rect.w);         // buildBlueShed: d = wl(sr.w)
    g.updateMatrixWorld(true);
    var wDoor = new THREE.Vector3(-0.51, 0, -(dShed / 2)).applyMatrix4(g.matrixWorld);
    var wOut = new THREE.Vector3(0, 0, -1).transformDirection(g.matrixWorld);
    var ctr = new THREE.Vector3().setFromMatrixPosition(g.matrixWorld);
    V4SHED.info = { x: wDoor.x, z: wDoor.z, ox: wOut.x, oz: wOut.z, cx: ctr.x, cz: ctr.z };
    return V4SHED.info;
  }
  function v4OutSpotOK(key, x, z, srOverride){
    var hw = CO.W / 2 - 0.8, hd = CO.D / 2 - 0.8;
    if (Math.abs(x) > hw || Math.abs(z) > hd) return false;
    if (typeof FENCE_POLY !== 'undefined' && FENCE_POLY && !pipW(x, z, FENCE_POLY)) return false;
    try { if (v36InRiver(x, z)) return false; } catch (e0) {}
    try { if (v37InCell(x, z, 0.16)) return false; } catch (eCell0) {}   // v4.16 (23번): 견사·방 안에는 절대 배치하지 않는다
    if (NAV.ready && !(navFree(x, z) && navReachable(x, z))) return false;
    try {
      if (srOverride != null){
        // v4.11: 고정 자리 기준 — 가장 큰 소품(반지름 0.44)도 겹치지 않게 넉넉한 여유로 미리 검사
        if (v36DropBad('__base__', x, z)) return false;
        for (var i = 0; i < OP_PROPS.length; i++){
          var k2 = OP_PROPS[i], pr2 = OP.props[k2];
          if (!pr2 || !pr2.mesh || pr2.stored || pr2.deleted || pr2.legend || pr2.adminOnly) continue;
          var b2 = new THREE.Box3().setFromObject(pr2.mesh), s2 = b2.getSize(new THREE.Vector3());
          var r2 = Math.max(0.10, Math.min(0.44, Math.max(s2.x, s2.z) * 0.46));
          if (Math.hypot(x - pr2.x, z - pr2.z) < (srOverride + r2 + 0.30)) return false;
        }
      } else if (v36DropBad(key, x, z)) return false;
    } catch (e1) { return false; }
    return true;
  }
  function v4FixedOutBase(){
    if (V4OUTSPOT.base) return V4OUTSPOT.base;
    var A = V4OUTSPOT.anchor;
    var cand = [{ x: A.x, z: A.z, d: 0 }];
    for (var r = 0.3; r <= 1.8; r += 0.3){
      for (var a = 0; a < 12; a++){ var an = a / 12 * Math.PI * 2; cand.push({ x: A.x + Math.cos(an) * r, z: A.z + Math.sin(an) * r, d: r }); }
    }
    cand.sort(function(p, q){ return p.d - q.d; });
    for (var i = 0; i < cand.length; i++){
      var c = cand[i];
      if (!v4OutSpotOK('__base__', c.x, c.z, 0.44)) continue;
      V4OUTSPOT.base = { x: Math.round(c.x * 1000) / 1000, z: Math.round(c.z * 1000) / 1000 };
      return V4OUTSPOT.base;
    }
    V4OUTSPOT.base = { x: A.x, z: A.z };
    return V4OUTSPOT.base;
  }
  function v4FindOutSpot(key){
    if (!CO) return null;
    var base = v4FixedOutBase();
    if (v4OutSpotOK(key, base.x, base.z)) return { x: base.x, z: base.z };
    for (var ring = 1; ring <= 8; ring++){
      var r = ring * 0.36;
      for (var a = 0; a < 12; a++){
        var an = a / 12 * Math.PI * 2;
        var x = base.x + Math.cos(an) * r, z = base.z + Math.sin(an) * r;
        if (v4OutSpotOK(key, x, z)) return { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 };
      }
    }
    return null;
  }
  function v4PropOut(key){
    var pr = OP.props[key]; if (!pr || !pr.mesh || !pr.stored || pr.deleted) return false;
    var spot = v4FindOutSpot(key); if (!spot) return false;
    pr.x = spot.x; pr.z = spot.z;
    pr.stored = false; pr.deleted = false; pr.t = Date.now();
    pr.mesh.position.set(pr.x, pr.mesh.position.y, pr.z);
    pr.mesh.rotation.y = deg(pr.rotDeg);
    v4PropVis(pr, true);
    try { v36SyncHit(pr); } catch (e0) {}
    rebuildPropColliders(); if (NAV.ready) navBuild();
    v4PropSave(key);
    v4PropFlash(pr);
    v4Toast(v37PropName(key) + ' · 파란 창고에서 꺼냈어요', null, 2400, 'out:' + key);
    return true;
  }
  function v4OpenWarehouse(errMsg){
    var list = v4StoredList(), html = '';
    var adm = false; try { adm = (typeof adminAllowed === 'function' && adminAllowed()); } catch (eA) {}
    if (errMsg) html += '<p class="v4s-sub v4wh-err">' + escAttr(errMsg) + '</p>';
    if (!list.length){
      html += '<p class="v4s-empty">파란 창고가 비어 있어요.<br>운동장에서 소품을 <b>0.5초 길게 누르면</b> 「창고에 넣기」 버튼이 나와요.</p>';
    } else {
      html += '<p class="v4s-sub">보관 중인 소품 <b>' + list.length + '개</b> · 「꺼내기」를 누르면 운동장 쪽 빈 자리에 놓여요.</p><div class="v4wh-list">';
      html += list.map(function(k){
        return '<div class="v4wh-row"><b>' + escAttr(v37PropName(k)) + '</b><span>' + v4RelDegOf(OP.props[k].rotDeg) + '°</span><button type="button" class="v4s-chip" data-wh="' + escAttr(k) + '">꺼내기</button>' +
          (adm ? '<button type="button" class="v4s-chip v4wh-del" data-whdel="' + escAttr(k) + '" style="background:#fbe9e6;border-color:#e2a69c;color:#a33424">삭제</button>' : '') + '</div>';
      }).join('');
      html += '</div>';
      if (adm){ var dl = []; for (var dk in (V4PS.log && V4PS.log.deleted || {})){ if (Object.prototype.hasOwnProperty.call(V4PS.log.deleted, dk)) dl.push(dk); } if (dl.length) html += '<p class="v4sheetnote">삭제 기록 ' + dl.length + '건은 후원·날짜 기록만 보존 중이에요.</p>'; }
    }
    v4OpenSheet('파란 창고', html);
  }
  /* v4.11: 오브제 영구 삭제 — 운영자(admin · 유기견 TV) 전용. 운동장·창고에서 사라지고 후원자·날짜 기록만 world3d_props.log 에 보존 */
  function v4PropDelete(key){
    var pr = (key && typeof key === 'object') ? key : OP.props[key];
    if (!pr || !pr.mesh || pr.deleted) return false;
    if (typeof adminAllowed !== 'function' || !adminAllowed()) return false;
    var k = pr.key;
    var donor = ''; try { donor = v4PropDonorOf(k); } catch (e0) {}   // 12차 ③: 기록 칸(donor) 은 그대로 두고 값은 물품명
    var nm = v37PropName(k);
    var nowD = Date.now();
    var e = v4PropEntry(pr); e.stored = 1; e.d = 1; e.t = nowD;
    pr.deleted = true; pr.stored = true; pr.t = nowD;
    pr.x = Math.round(pr.x * 1000) / 1000; pr.z = Math.round(pr.z * 1000) / 1000;
    var rotRel = v4RelDegOf(pr.rotDeg);
    v4PropVis(pr, false);
    try { v36DropMark(pr, null); } catch (e1) {}
    try { v37RotHide(); } catch (e2) {}
    if (OP.drag && OP.drag.key === k){ OP.drag = null; if (S.controls) S.controls.enabled = true; }
    OP.pressKey = null; clearTimeout(OP.timer);
    if (!pr.sim) try {
      var rec = {}; rec[k] = { at: nowD, by: (NET && NET.profile && NET.profile.nickname) || '운영자', name: nm, donor: donor, x: pr.x, z: pr.z, rot: rotRel, grade: (typeof v37GradeOf === 'function' ? v37GradeOf(k) : ''), memory: '후원 기록 보존' };
      V4PS.log = v4LogMerge(V4PS.log, { deleted: rec });
    } catch (e3) {}
    v4PropSave(k);   // v36PropsSync + opSave + 공용 app_config push (1.2초 디바운스 · log 포함)
    if (NAV.ready) navBuild();
    v4PropBarHide();
    v4Toast(nm + ' 삭제했어요 · 후원 기록은 창고 기록에 남아 있어요', null, 2600, 'del:' + k);
    return true;
  }
  function v4SetupShedPick(){
    if (!P2.hitMat || !S.objects || !S.objects.blueShed || typeof THREE === 'undefined') return false;
    if (P2.pick.some(function(m){ return m.userData && m.userData.pick && m.userData.pick.type === 'shed'; })) return true;
    var g = S.objects.blueShed;
    g.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    var hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.5, sz.x * 1.04), Math.max(0.5, sz.y * 1.02), Math.max(0.5, sz.z * 1.04)), P2.hitMat);
    hit.position.copy(ctr);
    hit.userData.pick = { type: 'shed', ref: null };
    S.scene.add(hit); P2.pick.push(hit);
    V4SHED.hit = hit;
    return true;
  }
  function v4CancelDrag(){
    if (!OP.drag) return false;
    var pr = OP.props[OP.drag.key], dd = lastDragInfo;
    OP.drag = null; OP.pressKey = null; clearTimeout(OP.timer);
    if (S.controls) S.controls.enabled = true;
    if (pr){
      if (dd){ pr.x = dd.sx; pr.z = dd.sz; pr.rotDeg = dd.srot; }
      pr.mesh.position.set(pr.x, 0, pr.z); pr.mesh.rotation.y = deg(pr.rotDeg);
      try { v36DropMark(pr, null); } catch (e0) {}
      try { v36SyncHit(pr); } catch (e1) {}
    }
    OP.blockTapId = null;
    v4PropBarHide();
    return true;
  }
