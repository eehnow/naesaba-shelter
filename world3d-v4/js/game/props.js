/* world3d · js/game/props.js — 소품 옮기기·편집
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  // v3.7 (#58): raycast 히트박스 = 실제 GLB/메시 전체 Box3(+10% 터치 여유) 자동 생성 · 위치/회전 동기화
  function v36BoxHit(key, mesh, rotDeg){
    var ry = mesh.rotation.y;
    mesh.rotation.y = 0; mesh.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(mesh);
    mesh.rotation.y = ry; mesh.updateMatrixWorld(true);
    var sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    var lx = ctr.x - mesh.position.x, ly = ctr.y - mesh.position.y, lz = ctr.z - mesh.position.z;
    var mx = Math.max(0.12, sz.x * 1.10), my = Math.max(0.12, sz.y * 1.10), mz = Math.max(0.12, sz.z * 1.10);
    var g = new THREE.Group(); g.userData.v36hit = true;
    g.position.set(mesh.position.x, mesh.position.y, mesh.position.z); g.rotation.y = deg(rotDeg || 0);
    var hit = new THREE.Mesh(new THREE.BoxGeometry(mx, my, mz), P2.hitMat);
    hit.position.set(lx, ly, lz); hit.userData.opKey = key;
    g.add(hit); S.scene.add(g);
    return { hit: hit, group: g, h: sz.y, size: sz };
  }
  function v36SyncHit(pr){
    if (!pr || !pr.hit) return;
    var g = pr.hit.parent;
    if (g && g.userData && g.userData.v36hit){
      g.position.set(pr.mesh.position.x, pr.mesh.position.y, pr.mesh.position.z);
      g.rotation.y = pr.mesh.rotation.y;
    } else if (pr.hitH){
      pr.hit.position.set(pr.x, pr.hitH / 2, pr.z);
    }
  }
  function v36RotBtnEl(){ return document.getElementById('opRotBtn'); }
  function v36RotBtnPlace(pr){
    var b = v36RotBtnEl(); if (!b || !pr) return;
    var v = new THREE.Vector3(pr.mesh.position.x, (pr.mesh.position.y || 0) + Math.max(0.25, (pr.hitH || 0.4) * 0.62), pr.mesh.position.z).project(S.camera);
    var W = window.innerWidth, Hh = window.innerHeight;
    var sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * Hh;
    sx = Math.max(34, Math.min(W - 34, sx + 54)); sy = Math.max(58, Math.min(Hh - 150, sy - 40));
    V36ROT.sx = sx; V36ROT.sy = sy;
    b.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)';
    var db = document.getElementById('opDupBtn'), xb = document.getElementById('opDelBtn'), dg = document.getElementById('opRotDeg');
    if (db) db.style.transform = 'translate3d(' + (sx + 54).toFixed(1) + 'px,' + (sy - 28).toFixed(1) + 'px,0)';
    if (xb) xb.style.transform = 'translate3d(' + (sx + 54).toFixed(1) + 'px,' + (sy + 26).toFixed(1) + 'px,0)';
    if (dg){ dg.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + (sy + 54).toFixed(1) + 'px,0)'; dg.textContent = v4RelDisp(pr.rotDeg) + '°'; }   // v4.19 (64번): 견사 가로 기준 각도 표시 (1° 정밀)
  }
  function v36RotBtnShow(pr, keepMs){
    var b = v36RotBtnEl(); if (!b) return;
    V36ROT.pr = pr; b.classList.add('on'); v36RotBtnPlace(pr);
    var adm = (typeof adminAllowed === 'function' && adminAllowed());
    var db = document.getElementById('opDupBtn'), xb = document.getElementById('opDelBtn'), dg = document.getElementById('opRotDeg');
    if (db) db.classList.toggle('on', adm);      // #82: 운영자(admin) 전용 ＋ 복제
    if (xb) xb.classList.toggle('on', adm);      // #82: 운영자(admin) 전용 × 삭제 (필수 건물·견사·정문 보호)
    if (dg) dg.classList.add('on');
    clearTimeout(V36ROT.hideT);
    V36ROT.hideT = setTimeout(function(){ if (!OP.drag) v37RotHide(); }, keepMs || 2200);   // #71: 2.2초 자동 숨김
  }
  function v36RotBtnTap(){
    var pr = V36ROT.pr; if (!pr) return;
    /* v4 (2026-12-27): 더블탭과 같은 규칙 — 견사 좌우 가로 기준 0/90/180/270 칵칵 정렬 */
    v4PropRot(pr);
    v36RotBtnPlace(pr);
    v36RotBtnShow(pr, 2200);   // #71: 탭할 때마다 2.2초 타이머 리셋
  }
  function opCoords(){
    var o = {};
    OP_PROPS.forEach(function(k){ var pr = OP.props[k]; if (!pr || pr.sim) return;
      var e = v4PropEntry(pr);                                // {x, z, rot(견사 기준 0/90/180/270 · g=1), stored, t}
      e.rotY = Math.round(pr.rotDeg * 10) / 10;               // 실제 월드 각도(디버그·호환)
      o[k] = e;
    });
    return o;
  }
  function opSave(){ var o = opCoords(); try { localStorage.setItem(OP_KEY, JSON.stringify(o)); } catch (e) {} return o; }
  function opApply(k, x, z, rotDeg){
    var pr = OP.props[k]; if (!pr) return null;
    if (x != null) pr.x = x; if (z != null) pr.z = z; if (rotDeg != null) pr.rotDeg = rotDeg;
    pr.mesh.position.set(pr.x, pr.mesh.position.y, pr.z);
    pr.mesh.rotation.y = deg(pr.rotDeg);
    v36SyncHit(pr);   // v3.7 (#58): 히트박스도 위치·회전 동기화
    rebuildPropColliders();   // v3.4 (#17): 옮긴 소품 자리로 충돌 원 갱신
    return opCoords()[k];
  }
  function opInit(){
    OP.props = {};
    YARD_PROPS.forEach(function(pd){
      if (OP_PROPS.indexOf(pd[0]) < 0) return;
      var m = pd[6]; if (!m) return;   // pd = [key,url,mx,my,rot,scale, mesh(설치 후 push)]
      if (v37IsDeleted(pd[0])){ m.visible = false; var _di = OP_PROPS.indexOf(pd[0]); if (_di >= 0) OP_PROPS.splice(_di, 1); return; }   // v3.8 (#82): 운영자 삭제 유지
      OP.props[pd[0]] = { key: pd[0], mesh: m, x: m.position.x, z: m.position.z, rotDeg: pd[4], hit: null };
    });
    // 저장된 좌표 복원 (v4: 견사 기준 0/90/180/270 · 창고 보관 stored 포함)
    var saved = null; try { saved = JSON.parse(localStorage.getItem(OP_KEY) || 'null'); } catch (e) {}
    if (saved) OP_PROPS.forEach(function(k){ var pr = OP.props[k]; if (pr && saved[k] && isFinite(saved[k].x) && isFinite(saved[k].z)) v4PropApplyEntry(pr, saved[k]); });
    // v3.7 (#58): 길게 누르기·두 번 탭 판정용 히트박스 = 실제 GLB 전체 Box3(+10%) 자동 생성
    OP_PROPS.forEach(function(k){
      var pr = OP.props[k]; if (!pr || !P2.hitMat) return;
      var bh = v36BoxHit(k, pr.mesh, pr.rotDeg);
      pr.hit = bh.hit; pr.hitH = bh.h; pr.hitGroup = bh.group;
      if (pr.stored) v4PropVis(pr, false);   // v4: 창고에 넣어 둔 소품은 히트박스도 숨김
    });
    rebuildPropColliders();   // v3.4 (#17): 소품 원형 충돌 반영
    if (NAV.ready) navBuild(); // 소품 자리도 A* 격자에 반영(1회)
  }
  function opHit(cx, cy){
    var list = [];
    OP_PROPS.forEach(function(k){ var pr = OP.props[k]; if (pr && pr.hit && !pr.stored && !pr.picked) list.push(pr.hit); });   // v4: 창고에 넣은 소품·방금 뽑은 풀은 탭 대상 아님
    if (!list.length) return null;
    v4PointerNdc(cx, cy, _ndc);   // v4 수정: CSS 가로 회전(v4-land) 보정 포함
    _ray.setFromCamera(_ndc, S.camera);
    var hits = _ray.intersectObjects(list, false);
    return hits.length ? (hits[0].object.userData.opKey || null) : null;
  }
  function opLabel(k){
    if (k === 'snowman') return '눈사람'; if (k === 'prop_wood_bench') return '야외 나무 벤치'; if (k === 'prop_cat_tower') return '미니 캣타워'; if (k === 'prop_blue_tank') return '파란 대형 물통'; if (k === 'prop_hose_reel') return '정원 호스 릴'; if (k === 'prop_bowl_stand') return '2구 밥·물그릇 스탠드'; if (k === 'prop_donut_bed') return '도넛 방석'; if (k === 'prop_feed_bag') return '사료 포대'; if (k === 'treat_bag') return '간식 한 봉지'; if (k === 'prop_toy_basket') return '장난감 바구니'; if (k === 'food_bowl') return '밥그릇'; if (k === 'water_bowl') return '물그릇'; if (k === 'rope_toy') return '로프토이';
    if (k === 'tool_dustpan_orange') return '주황 쓰레받기'; if (k === 'tool_broom') return '빗자루'; if (k === 'tool_homi') return '호미'; if (k === 'tool_shovel') return '삽';
    if (k.indexOf('lg_') === 0 && OP.props[k] && OP.props[k].legend) return '전설 식물';
    if (k.indexOf('nat3_') === 0){   // v3.7 (#49): 자연물·나무·풀·꽃 라벨
      if (/broadleaf_tree/.test(k)) return '활엽수'; if (/pine_tree/.test(k)) return '소나무'; if (/willow_tree/.test(k)) return '버드나무';
      if (/hydrangea/.test(k)) return '수국'; if (/lavender/.test(k)) return '라벤더'; if (/reed_bush/.test(k)) return '갈대';
      if (/fallen_log/.test(k)) return '통나무'; if (/moss_rock/.test(k)) return '이끼 바위'; if (/tree_stump/.test(k)) return '그루터기';
      if (/mushrooms/.test(k)) return '버섯'; if (/pebbles/.test(k)) return '조약돌'; if (/clover/.test(k)) return '클로버'; if (/foxtail/.test(k)) return '강아지풀';
      if (/pampas/.test(k)) return '억새'; if (/shrub/.test(k)) return '초록 관목'; if (/grass/.test(k)) return '풀포기'; if (/weed/.test(k)) return '들풀'; if (/ivy/.test(k)) return '담쟁이';
      return '자연물';
    }
    return k;
  }
  function v36DropMark(pr, bad){
    if (!V36_DISC){
      V36_DISC = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 24), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      V36_DISC.rotation.x = -Math.PI / 2; V36_DISC.renderOrder = 9; V36_DISC.visible = false; S.scene.add(V36_DISC);
    }
    if (!bad || !pr){ V36_DISC.visible = false; return; }
    V36_DISC.visible = true; V36_DISC.position.set(pr.x, 0.06, pr.z);
    var k = pr.key || ''; V36_DISC.scale.setScalar(V36_SMALL_PROPS[k] ? 0.55 : 1.0);
  }
  function v36DropBad(key, x, z){
    // v4.19 (62번): 오브제 자유 배치 — 울타리 밖 이탈 방지만 남기고
    //   견사 안 · 견사 문 앞 · 견사 안쪽 문 앞 · 정문 통로 · 다른 소품 겹침 제한은 전부 해제
    var hw = CO.W / 2 - 0.55, hd = CO.D / 2 - 0.55;
    if (Math.abs(x) > hw || Math.abs(z) > hd) return '울타리 밖';
    return null;
  }
  function v36PropsSync(key){
    try {
      if (typeof ST === 'undefined' || !ST.data) return;
      var pr = OP.props[key]; if (!pr || pr.sim) return;
      ST.data.props = ST.data.props || {};
      if (!pr.t) pr.t = Date.now();
      var e = v4PropEntry(pr);   // v4 (2026-12-27): {x, z, rot(견사 기준 0/90/180/270 · g=1), stored, t}
      ST.data.props[key] = e;
      V36PS.appliedT[key] = e.t || 0;
      stSave();
    } catch (e) {}
  }
  function v36PresEquip(){
    // presence.avatar_equip(jsonb · 전체 읽기 허용)에 내 아바타 + 최근 소품 좌표를 함께 실어 모든 유저와 공유 (새 SQL 0회)
    var o = { v3: 1, outfit: V3A.outfit, head: V3A.head };
    try {
      if (typeof ST !== 'undefined' && ST.data && ST.data.props){
        // v4 (2026-12-27): 영구 공용 배치는 app_config(world3d_props) 가 정본 — presence 에는 최근 10분 안에 바뀐 것만 실어 Egress 절약
        var rp = {}, n = 0, nowP = Date.now();
        for (var k in ST.data.props){
          var e = ST.data.props[k]; if (!e) continue;
          if (nowP - (e.t || 0) < 600000){ rp[k] = e; n++; }
        }
        if (n) o.props = rp;
      }
    } catch (e) {}
    return o;
  }
  function v36PropsPull(){
    if (!NET.loggedIn || !NET.user || NET.sim) return;
    if (V36PS.pollBusy) return;
    if (w3pWait('props')) return;
    V36PS.pollBusy = true;
    var since = new Date(Date.now() - 45000).toISOString();
    sbGet('presence', 'select=user_id,avatar_equip,updated_at&updated_at=gte.' + encodeURIComponent(since) + '&limit=24').then(function(rows){
      V36PS.pollBusy = false; w3pOK('props');
      if (!Array.isArray(rows) || !rows.length) return;
      var best = {};
      rows.forEach(function(r){
        var d = r && r.avatar_equip; if (!d || typeof d !== 'object' || !d.props) return;
        for (var k in d.props){ var e = d.props[k]; if (!e || !isFinite(e.x) || !isFinite(e.z)) continue; if (!best[k] || (e.t || 0) > (best[k].t || 0)) best[k] = e; }
        if (!OP.props['__eq'] && d.outfit){ /* (아바타 코디 공유는 추후) */ }
      });
      var changedP = 0;
      for (var k in best){
        if (!Object.prototype.hasOwnProperty.call(best, k)) continue;
        var prP = OP.props[k]; if (!prP) continue;
        var e = best[k]; if (!e || !isFinite(e.x) || !isFinite(e.z)) continue;
        if (((+e.t) || 0) <= (prP.t || 0) || ((+e.t) || 0) <= (V36PS.appliedT[k] || 0)) continue;
        V36PS.appliedT[k] = e.t || 0;
        v4PropApplyEntry(prP, e);   // v4: 견사 기준 rot(0/90/180/270) · stored 포함
        if (typeof ST !== 'undefined' && ST.data){ ST.data.props = ST.data.props || {}; ST.data.props[k] = e; }
        changedP++;
      }
      if (changedP && NAV.ready) navBuild();
    }, function(){ V36PS.pollBusy = false; w3pErr('props', 25000); });
  }
  function v36PropsStart(){
    if (V36PS.timer) return;
    V36PS.timer = setInterval(function(){ if (!document.hidden) v36PropsPull(); }, 25000);
    setTimeout(v36PropsPull, 1500);
  }
  function v36OpRegister(key, mesh, rotDeg, opt){
    if (typeof v37IsDeleted === 'function' && v37IsDeleted(key)){ if (mesh && mesh.parent) mesh.parent.remove(mesh); return; }   // v3.8 (#82): 삭제된 소품 재등록 방지
    if (OP_PROPS.indexOf(key) < 0) OP_PROPS.push(key);
    OP.props[key] = { key: key, mesh: mesh, x: mesh.position.x, z: mesh.position.z, rotDeg: rotDeg || 0, hit: null, adminOnly: !!(opt && opt.adminOnly) };
    if (P2.hitMat){
      var bh = v36BoxHit(key, mesh, rotDeg || 0);
      OP.props[key].hit = bh.hit; OP.props[key].hitH = bh.h; OP.props[key].hitGroup = bh.group;
    }
    rebuildPropColliders();
    try {
      var ent = null;
      if (typeof ST !== 'undefined' && ST.data && ST.data.props && ST.data.props[key]) ent = ST.data.props[key];
      var shEnt = (V4PS.shared && V4PS.shared[key]) || null;
      if (shEnt && (!ent || ((+shEnt.t) || 0) > ((+ent.t) || 0))) ent = shEnt;
      if (ent && isFinite(ent.x) && isFinite(ent.z)){ V36PS.appliedT[key] = ent.t || 0; v4PropApplyEntry(OP.props[key], ent); }
    } catch (e0) {}
    try { v4WeedDecoProp(OP.props[key]); } catch (eWd) {}
  }
  function initOperator(){
    var el = S.renderer.domElement;
    try { el.style.touchAction = 'none'; el.style.webkitUserSelect = 'none'; el.style.userSelect = 'none'; el.style.webkitTouchCallout = 'none'; } catch (e0) {}
    el.addEventListener('contextmenu', function(e){ if (OP.on){ try{ e.preventDefault(); }catch(_e){} } });   // v3.4 (#27): 모바일 길게 누르기 메뉴 차단
    el.addEventListener('pointerdown', function(e){
      if (!OP.on || !P2.ready || !S.ready) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      /* v4 (2026-12-27): 두 번째 손가락(핀치줌)이 내려오면 대기 중인 롱프레스·드래그를 즉시 취소 — 카메라 핀치 방해 0 */
      if (OP.pressKey && e.pointerId !== OP.pressId){ clearTimeout(OP.timer); OP.pressKey = null; }
      if (OP.drag && e.pointerId !== OP.drag.id){ v4CancelDrag(); return; }
      var k = opHit(e.clientX, e.clientY);
      if (!k) return;
      if (typeof v37GateUnder === 'function' && v37GateUnder(e.clientX, e.clientY, k)) return;   // 2026-12-26: 정문 위 터치는 정문 우선(소품이 더 가까우면 소품 우선 — Q8)
      var _pr0 = OP.props[k];
      if (_pr0 && _pr0.adminOnly && typeof adminAllowed === 'function' && !adminAllowed()) return;   // v3.7 (#49): 자연물·전설 식물은 운영자(admin)만 이동
      /* v4.11: 짧은 탭은 바닥 이동(걸어가기) 우선 — blockTapId 는 0.5초 롱프레스(이동·편집 시작)에서만 세운다 */
      if (e.pointerType !== 'mouse'){ try { e.preventDefault(); } catch (_e) {} }   // v3.4: 모바일 스크롤·제스처 취소로 롱프레스가 끊기지 않게
      OP.pressKey = k; OP.pressId = e.pointerId; OP.pressX = e.clientX; OP.pressY = e.clientY; OP.pressT = performance.now(); OP.pressMoved = false;
      clearTimeout(OP.timer);
      OP.timer = setTimeout(function(){
        var pr = OP.props[k]; if (!pr || !OP.pressKey) return;
        OP.blockTapId = OP.pressId;   // v4.11: 롱프레스(이동·편집 시작)일 때만 바닥 탭 이동을 막는다
        OP.drag = { key: k, id: e.pointerId, sx: pr.x, sz: pr.z, srot: pr.rotDeg, valid: true }; lastDragInfo = OP.drag;
        OP.pressMoved = true;
        if (S.controls) S.controls.enabled = false;   // 끄는 동안 카메라 회전·이동 정지
        pr.mesh.position.y = 0.035; v36SyncHit(pr);
        try { v36RotBtnShow(pr, 2200); } catch (eRb) {}   // v3.8 (#71/#82/#104): 옆에 ↻ 90°·＋ 복제·× 삭제 (2.2초)
        try { v4PropBarShow(pr, 0); } catch (ePb) {}     // v4: 끄는 동안 [90° 회전] [창고에 넣기] 미니 액션 바 유지
        // v4.10: 오브제를 길게 눌러 이동하는 동안 하단 연한 토스트 한 줄 — 12차 ③: 물품명만
        try { v4Toast(v4PropDonorOf(k), null, 600000, 'dragdonor:' + k); } catch (eDn) {}
      }, 500);   // v3.5: 0.5초 롱프레스
    }, true);
    el.addEventListener('pointermove', function(e){
      if (OP.on && OP.pressKey && e.pointerId === OP.pressId && !OP.drag){
        // v4 (2026-12-27): 8px 넘게 움직이면 롱프레스 즉시 취소 — 카메라 드래그·탭 이동 방해 0
        if (Math.hypot(e.clientX - OP.pressX, e.clientY - OP.pressY) > 8){ clearTimeout(OP.timer); OP.pressKey = null; }
      }
      if (OP.drag && e.pointerId === OP.drag.id){
        var gp = screenToGround(e.clientX, e.clientY);
        var pr = OP.props[OP.drag.key];
        if (gp && pr){
          var hw = CO.W / 2 - 0.6, hd = CO.D / 2 - 0.6;
          pr.x = Math.max(-hw, Math.min(hw, gp.x)); pr.z = Math.max(-hd, Math.min(hd, gp.z));
          pr.mesh.position.set(pr.x, 0.035, pr.z);
          v36SyncHit(pr);   // v3.7 (#58): 끄는 동안 히트박스(Box3·회전)도 따라온다
          v36RotBtnPlace(pr);
          var bad = v36DropBad(OP.drag.key, pr.x, pr.z);
          if (OP.drag) { OP.drag.valid = !bad; OP.drag.bad = bad; lastDragInfo = OP.drag; }
          v36DropMark(pr, bad);   // v3.6: 못 놓는 자리 → 빨간 표시
        }
      }
    }, true);
    function opUp(e){
      if (OP.drag && e.pointerId === OP.drag.id){
        var pr = OP.props[OP.drag.key];
        OP.drag = null; OP.pressKey = null; clearTimeout(OP.timer);
        if (S.controls) S.controls.enabled = true;
        setTimeout(function(){ OP.blockTapId = null; }, 60);
        if (pr){
          pr.mesh.position.y = 0; v36DropMark(pr, null);
          var dd = lastDragInfo;
          var movedNow = !dd || Math.hypot(pr.x - dd.sx, pr.z - dd.sz) > 0.004;
          var bad2 = movedNow ? v36DropBad(pr.key, pr.x, pr.z) : null;
          try { if (V4.toastKey && V4.toastKey.indexOf('dragdonor:') === 0) v4HideToast(); } catch (eHd) {}
          if (bad2){   // v4.19 (62번): 울타리 밖일 때만 원래 자리 복귀 + 빨간 표시
            pr.x = dd.sx; pr.z = dd.sz; pr.rotDeg = dd.srot;
            pr.mesh.position.set(pr.x, 0, pr.z); pr.mesh.rotation.y = deg(pr.rotDeg);
            toast('여기엔 놓을 수 없어요 (' + bad2 + ') — 원래 자리로 돌아갔어요');
          } else if (movedNow){   // v4: 실제로 옮겼을 때만 저장(공용 app_config + 로컬 캐시)
            pr.t = Date.now(); v4PropSave(pr.key);
            toast(v37PropName(pr.key) + ' 위치 저장');
          }
          v36SyncHit(pr);
          rebuildPropColliders(); opSave(); if (NAV.ready) navBuild();
          try { v36RotBtnShow(pr, 2200); } catch (eRb2) {}   // v3.8 (#71): 놓은 뒤 2.2초만 유지
          try { v4PropBarShow(pr, 6000); } catch (ePb2) {}   // v4: 놓은 뒤 6초 — 90° 회전 · 창고에 넣기
        }
        return;
      }
      if (OP.on && OP.pressKey && e.pointerId === OP.pressId){
        clearTimeout(OP.timer);
        var k = OP.pressKey; OP.pressKey = null;
        var now = performance.now();
        setTimeout(function(){ OP.blockTapId = null; }, 60);
        if (!OP.pressMoved && now - OP.pressT < 500){
          /* v4.11: 일반 짧은 탭 = 토스트 0(무시 · 바닥 이동 우선) — 같은 소품 두 번 탭 회전 판정은 pickInteractive 의 v4PropTap 한 곳에서만 */
        }
      }
    }
    el.addEventListener('pointerup', opUp, true);
    /* v4 (2026-12-27): 마우스로 미니 액션 바 버튼 위에서 손을 떼거나 창 밖에서 떼도 드래그가 반드시 끝나게 */
    try { window.addEventListener('pointerup', opUp, true); } catch (eWU) {}
    el.addEventListener('pointercancel', function(e){
      if (OP.drag && e.pointerId === OP.drag.id){ v4CancelDrag(); }
      clearTimeout(OP.timer); OP.pressKey = null; OP.blockTapId = null;
      try { v4PropBarHide(); } catch (ePc) {}
    }, true);
  }
  function setOperator(on, silent){
    if (on && typeof adminAllowed === 'function' && !adminAllowed()){ OP.on = false; return false; }   // v3.3: 관리자만
    OP.on = !!on;
    var b = document.getElementById('btn-operator');
    if (b){ b.classList.toggle('on', OP.on); b.setAttribute('aria-pressed', OP.on ? 'true' : 'false'); }
    var bar = document.getElementById('op-bar'); if (bar) bar.hidden = true;   // v3.5: 상단 운영자 바 없이 롱프레스 상시 ON
    if (!OP.on && OP.drag){ OP.drag = null; if (S.controls) S.controls.enabled = true; }
    if (!silent) toast(OP.on ? '운영자 모드 ON — 소품을 길게 눌러 옮기고, 두 번 탭하면 45° 회전' : '운영자 모드 OFF — 소품 잠금');
    return OP.on;
  }
  function copyCoords(){
    var json = JSON.stringify(opCoords(), null, 2);
    function done(ok){ toast(ok ? '좌표 JSON을 복사했어요' : '복사 실패 — 길게 눌러 선택해 주세요'); }
    function fallback(){
      try {
        var ta = document.createElement('textarea'); ta.value = json; ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta); done(ok);
      } catch (e2) { done(false); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(json).then(function(){ done(true); }, fallback);
        return json;
      }
    } catch (e) {}
    fallback();
    return json;
  }
  function opResetDefaults(){
    try { localStorage.removeItem(OP_KEY); } catch (e) {}
    YARD_PROPS.forEach(function(pd){
      if (OP_PROPS.indexOf(pd[0]) < 0) return;
      var pr = OP.props[pd[0]]; if (!pr) return;
      pr.x = wx(pd[2]); pr.z = wz(pd[3]); pr.rotDeg = pd[4];
      pr.mesh.position.set(pr.x, 0, pr.z); pr.mesh.rotation.y = deg(pr.rotDeg);
      pr.stored = false; pr.t = Date.now();   // v4: 창고에서도 꺼내 기본 자리로
      v4PropVis(pr, true);
      // v3.5 버그 수정: 히트판 위치 동기화 + 충돌 원 갱신 (되돌리기 후 드래그 먹통 원인)
      v36SyncHit(pr);
      try { v36PropsSync(pd[0]); } catch (eS) {}
    });
    rebuildPropColliders();   // v3.5: 되돌린 자리로 소품 원형 충돌 재계산
    if (NAV.ready) navBuild();
    v4PropsSchedulePush();
    toast('소품을 기본 위치로 되돌렸어요');
    return opCoords();
  }
  function v4TapFxTex(ring){
    var c = cvs(64, 64), g = c.g, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    (ring ? [[0, 0], [0.62, 0.10], [0.82, 1], [0.90, 0.75], [1, 0]] : [[0, 0.95], [0.45, 0.6], [1, 0]]).forEach(function(s){ r.addColorStop(s[0], 'rgba(255,255,255,' + s[1] + ')'); });
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c.c);
  }
  function v4TapFxInit(){
    var ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: v4TapFxTex(true), color: '#fff3d2', transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2;
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V4TFX.N * 3), 3));
    var puffs = new THREE.Points(pg, new THREE.PointsMaterial({ map: v4TapFxTex(false), color: '#f6e8c8', size: 0.2, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false }));
    puffs.renderOrder = 3;
    [ring, puffs].forEach(function(o){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.visible = false; S.scene.add(o); });
    V4TFX.ring = ring; V4TFX.puffs = puffs;
  }
  function v4TapFxAt(x, z){
    if (!V4TFX.ring) v4TapFxInit();
    V4TFX.x = x; V4TFX.z = z; V4TFX.t = 0; V4TFX.active = true; V4TFX.count++;
    V4TFX.ring.position.set(x, 0.034, z); V4TFX.puffs.position.set(x, 0, z);
    V4TFX.ring.visible = V4TFX.puffs.visible = true;
    v4TapFxTick(0);
  }
  function v4TapFxTick(dt){
    if (!V4TFX.active) return;
    V4TFX.t += dt;
    var k = Math.min(1, V4TFX.t / V4TFX.dur), e = 1 - (1 - k) * (1 - k), p = V4TFX.puffs.geometry.attributes.position;
    V4TFX.ring.scale.setScalar(0.16 + 0.56 * e); V4TFX.ring.material.opacity = 0.62 * (1 - k * k);
    for (var i = 0; i < V4TFX.N; i++){
      var a = i / V4TFX.N * Math.PI * 2 + V4TFX.count * 0.7, r = (0.06 + 0.17 * e) * (i % 2 ? 1 : 0.78);
      p.setXYZ(i, Math.cos(a) * r, 0.05 + (i % 2 ? 0.08 : 0.12) * e, Math.sin(a) * r);
    }
    p.needsUpdate = true;
    /* Points 크기는 카메라 화각을 반영하지 않음 → 이 게임의 좁은 화각(9°)만큼 보정해야 월드 크기(0.13~0.25 wu)로 보인다 */
    V4TFX.puffs.material.size = (0.13 + 0.12 * e) / Math.tan(S.camera.fov * Math.PI / 360); V4TFX.puffs.material.opacity = 0.72 * (1 - k * k);
    if (k >= 1){ V4TFX.active = false; V4TFX.ring.visible = V4TFX.puffs.visible = false; }
  }
  function initTapWalk(){
    var el = S.renderer.domElement;
    el.addEventListener('pointerdown', function(e){
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (_tap.id !== null) { _tap.multi = true; return; }
      _tap.id = e.pointerId; _tap.x = e.clientX; _tap.y = e.clientY; _tap.t = performance.now(); _tap.moved = false; _tap.multi = false;
    });
    el.addEventListener('pointermove', function(e){
      if (_tap.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - _tap.x, e.clientY - _tap.y) > 8) _tap.moved = true;   // v4: 롱프레스 취소 기준(8px)과 통일
    });
    function endPointer(e){
      if (_tap.id !== e.pointerId) return;
      if (OP && OP.blockTapId === e.pointerId){ OP.blockTapId = null; _tap.id = null; _tap.moved = false; _tap.multi = false; return; }   // v3.2: 운영자 조작(길게 누르기·두 번 탭)은 바닥 탭 이동으로 넘기지 않는다
      var dtms = performance.now() - _tap.t;
      var isTap = !_tap.moved && !_tap.multi && dtms < 800;   // 길게 눌러도 9px 미만이면 탭 — 드래그(회전·이동·줌)만 제외
      _tap.id = null; _tap.moved = false; _tap.multi = false;
      if (!isTap || !S.ready || !S.human) return;
      try { v4GardenRunStop(); } catch (eGrs) {}   // 화면을 톡 하면 이어서 수확·심기 멈춤
      if (P2.ready && pickInteractive(e.clientX, e.clientY)) return;   // v3.1: 밭·똥·강아지 탭 상호작용
      try { v37CloseTransient(); } catch (eTr) {}   // v3.8 (#71/#70): 빈 땅 탭 → ↻·통합바·팝업 즉시 숨김
      var gp = screenToGround(e.clientX, e.clientY);
      if (gp) v4EscortCancelEarly('tap');   // 14차 ①
      if (gp){ var tw = startTapWalk(gp.x, gp.z); if (tw){ try { v4TapFxAt(isFinite(tw.x) ? tw.x : gp.x, isFinite(tw.z) ? tw.z : gp.z); } catch (eTfx) {} } }   // 9차 ⑤: 실제로 걸어가기 시작했을 때만
    }
    el.addEventListener('pointerup', endPointer);
    /* v4 (2026-12-27): 손가락·마우스를 DOM(미니 액션 바 버튼 등) 위에서 떼도 탭 상태가 끼지 않게 */
    try { window.addEventListener('pointerup', endPointer, true); } catch (eWUp) {}
    el.addEventListener('pointercancel', function(e){ if (_tap.id === e.pointerId) { _tap.id = null; _tap.moved = false; _tap.multi = false; } });
  }
  function v36InRiver(x, z){
    if (!RIV36 && L && L.river && L.river.polygon) RIV36 = L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; });
    return !!(RIV36 && pipW(x, z, RIV36));
  }
  function startTapWalk(x, z, noMode){
    if (!S.human || !CO) return null;
    // 새 목적지(다른 곳 톡)면 이전 목적지의 밭 도착 대기(안내·실행)를 버린다 — 같은 목적지 재경로(끼임 탈출·우회)는 유지
    var _pg = S.tapGoal, _sameDest = !!(_pg && Math.hypot(_pg.x - x, _pg.z - z) < 0.3);
    if (!_sameDest){ S.pendingPlot = null; S.pendingPlotLook = null; }
    // v4.20 (101935): 산책 중 바닥 탭 = 먹통 0 — 산책을 끊지 않고 강아지와 같이 걸어갔다가 다시 산책으로 복귀
    if (S.strolling && !S._v4NoDetour && !(typeof V4DETOUR !== 'undefined' && V4DETOUR.active && S.strollPaused)){
      try { return v4StrollDetourGo('walk', null, x, z); } catch (eDt) {}
    }
    /* 1단계 코어(2026-12-29): detour 중 맵 탭 = 작업 중이면 보상 없이 취소한 뒤 탭 지점으로 다시 걷기 (확정 규칙) */
    if (typeof V4DETOUR !== 'undefined' && V4DETOUR.active && S.strollPaused && !S._v4NoDetour){   // 5차 패치: ?move=0 에서도 두 번째 탭 = 목적지 교체 (산책이 끊기지 않게)
      if (V4DETOUR.phase === 'work'){ try { v4DetourCancelWork(); } catch (eCw) {} }
      try { return v4StrollDetourGo('walk', null, x, z); } catch (eDt2) {}
    }
    if (typeof v4HardBusy === 'function' && !S._arriving && !S._v4NoDetour && v4HardBusy() && !v4EscortActive()) return null;   // 산책·에스코트 중에도 이동 허용 (에스코트는 끊지 않음)
    if (MOVE_ON && !S._arriving && v4WorkCancel()) toast('하던 일을 멈췄어요');   // 3차 모션: 작업 중 이동 = 보상 없이 취소
    if (S.strolling && !S._v4NoDetour) stopStroll(true);   // v3.5: 탭 이동은 산책 복귀 연출 없이 바로 전환
    if (window.V4OUT.is(x, z)){ var so = window.V4OUT.snap(x, z); if (so){ if (so.moved && Math.hypot(so.x - x, so.z - z) > 1.2) toast('거기는 갈 수 없어서 가까운 데까지 가요'); x = so.x; z = so.z; } }
    if (v36InRiver(x, z) && !v36InRiver(S.human.root.position.x, S.human.root.position.z)){   // v3.6 (#16): 봉성포천 진입 차단
      var ni = NAV.ready ? navNearestFree(x, z, 40, true) : -1;
      if (ni >= 0){ var nc = navCellXZ(ni); x = nc.x; z = nc.z; }
      toast('봉성포천에는 들어갈 수 없어요');
    }
    var pts = P2.ready ? planRoute(S.human.root.position.x, S.human.root.position.z, x, z) : [{ x: x, z: z }];
    S.tapRoute = pts; S.tapRi = 0;
    S.tapGoal = pts[pts.length - 1] || { x: x, z: z };   // v3.2: 최종 목적지 (워치독 재경로·유령통과 기준)
    S.tapTarget = pts[0] || { x: x, z: z };
    S.tapActive = true; S.tapHumanSpd = 0; S.tapDogSpd = 0;
    S.stuck = null; S.bypass = false; S.blockT = 0; S.unstuck = null;   // v3.4: 끼임 감쇠·탈출 상태 리셋
    S.trapN = 0;
    /* v4 QA Q10(12-28): 시작점이 막힌 칸(견사 울타리 안·오브제 사이)이면 먼저 가장 가까운 도달 가능 자유칸으로 빠져나온 뒤 목표로 간다 */
    S.escape = null;
    if (NAV.ready && !navReachable(S.human.root.position.x, S.human.root.position.z)){
      var ei = navNearestFree(S.human.root.position.x, S.human.root.position.z, 90, true);
      if (ei >= 0){
        var ec = navCellXZ(ei);
        if (Math.hypot(ec.x - S.human.root.position.x, ec.z - S.human.root.position.z) > 0.04){
          S.escape = { tx: ec.x, tz: ec.z };
          S.escapeGoal = { x: x, z: z }; S.escapeNoMode = !!noMode;
        }
      }
    }
    if (!noMode){ S.mode = 'Walk'; updateUI(); }
    return { x: x, z: z };
  }
  function stepToward(ch, tx, tz, speed, dt, turnRate, R){
    var px = ch.root.position.x, pz = ch.root.position.z;
    var dx = tx - px, dz = tz - pz;
    var d = Math.hypot(dx, dz);
    if (d < 1e-5) return false;
    var step = Math.min(d, speed * dt);
    var nx = px + dx / d * step, nz = pz + dz / d * step;
    if (COLL.segs.length){ var rr = collideMove(px, pz, nx, nz, v49CollR(px, pz, R || COLL.R)); nx = rr[0]; nz = rr[1]; }   // v4.9: 견사 통로(폭 0.35) 안에서는 좁은 반지름
    ch.root.position.x = nx; ch.root.position.z = nz; ch.root.position.y = 0.03;
    var mdx = nx - px, mdz = nz - pz;
    if (Math.hypot(mdx, mdz) > 1e-5){
      var yaw = Math.atan2(mdx, mdz);
      var diff = yaw - ch.root.rotation.y;
      diff = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ch.root.rotation.y += diff * Math.min(1, turnRate * dt);
    }
    return true;
  }
  // v3.2: 충돌 무시 직진 (유령 통과 탈출 전용 — 도착 즉시 해제)
  function stepTowardFree(ch, tx, tz, speed, dt, turnRate){
    var px = ch.root.position.x, pz = ch.root.position.z;
    var dx = tx - px, dz = tz - pz;
    var d = Math.hypot(dx, dz);
    if (d < 1e-5) return false;
    var step = Math.min(d, speed * dt);
    ch.root.position.x = px + dx / d * step; ch.root.position.z = pz + dz / d * step; ch.root.position.y = 0.03;
    var yaw = Math.atan2(dx, dz);
    var diff = yaw - ch.root.rotation.y;
    diff = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    ch.root.rotation.y += diff * Math.min(1, turnRate * dt);
    return true;
  }
  // v3.2: 1차 끼임 탈출 — A* 재경로 + 좌우 미끄러짐 웨이포인트
  function reRouteHuman(){
    var H = S.human; if (!H) return;
    var g = S.tapGoal || S.tapTarget; if (!g) return;
    var p = H.root.position;
    var pts = planRoute(p.x, p.z, g.x, g.z);
    if (!pts || !pts.length) return;
    // 좌우 미끄러짐: 목표 방향의 수직으로 0.14 wu 비켜서는 점이 자유 바닥이면 앞에 끼워 넣는다
    var dx = (pts[0].x - p.x), dz = (pts[0].z - p.z), dl = Math.hypot(dx, dz) || 1;
    var sx = p.x + (-dz / dl) * 0.14, sz = p.z + (dx / dl) * 0.14;
    var tx2 = p.x + (dz / dl) * 0.14, tz2 = p.z + (-dx / dl) * 0.14;
    if (navReachable(sx, sz) && navLine(p, { x: sx, z: sz })) pts.unshift({ x: sx, z: sz });
    else if (navReachable(tx2, tz2) && navLine(p, { x: tx2, z: tz2 })) pts.unshift({ x: tx2, z: tz2 });
    S.tapRoute = pts; S.tapRi = 0; S.tapTarget = pts[0];
  }
  // v3.2: 백구 합류 안전장치 — 사람 바로 뒤 열린 바닥으로 부드럽게 합류(짧은 포물선 트윈)
  function dogCatchUp(){
    var D = S.dog, H = S.human; if (!D || !H) return;
    var hx = Math.sin(H.root.rotation.y), hz = Math.cos(H.root.rotation.y);
    var base = { x: H.root.position.x - hx * 0.50, z: H.root.position.z - hz * 0.50 };
    var spot = base;
    if (NAV.ready && !navReachable(base.x, base.z)){
      var si = navNearestFree(base.x, base.z, 16, true);
      if (si >= 0) spot = navCellXZ(si);
    }
    D.catchUp = { t: 0, dur: 0.38, fx: D.root.position.x, fz: D.root.position.z, tx: spot.x, tz: spot.z };
    D.lostT = 0; D.stuck = null; D.navPath = null; D.navI = 0;
    if (S.crumbs) S.crumbs.length = 0;
  }
  // v3.4 (#18): 끼임 탈출 목적지 — 주변(0.10/0.16/0.24 wu)의 '도달 가능한 자유 셀' 중 목표 방향에 가장 가까운 한 칸
  function pickUnstuckSpot(x, z){
    if (!NAV.ready) return null;
    var goal = S.tapGoal || S.tapTarget;
    var gx = goal ? goal.x - x : 0, gz = goal ? goal.z - z : 0, gl = Math.hypot(gx, gz) || 1;
    var radii = [0.10, 0.16, 0.24, 0.34, 0.46];   // v4 QA Q10(12-28): 막힌 반경을 조금 더 넓게 탐색
    for (var r = 0; r < radii.length; r++){
      var best = null, bs = -1e9;
      for (var di = 0; di < 12; di++){
        var a = (di / 12) * Math.PI * 2;
        var cx = x + Math.cos(a) * radii[r], cz = z + Math.sin(a) * radii[r];
        if (!navReachable(cx, cz)) continue;
        // 중간 지점도 자유 셀이어야 한다 (벽 모서리로 꺾어 넘어가지 않게)
        if (!navFree((x + cx) / 2, (z + cz) / 2)) continue;
        var sc = (Math.cos(a) * gx + Math.sin(a) * gz) / gl - r * 0.8;
        if (sc > bs){ bs = sc; best = { x: cx, z: cz }; }
      }
      if (best) return best;
    }
    return null;
  }
  function updateTapWalk(dt){
    if (MOVE_ON) return updateTapWalkMv(dt);   // 1단계 코어: 탭 이동 컨트롤러 (transform 은 Movement.tick 만 기록)
    if (S.strolling && !S.strollPaused) return;
    if (!S.human || (!S.tapActive && !S.tapTarget)) return;
    var H = S.human, D = S.dog, T = TAPMOVE;
    var hx0 = H.root.position.x, hz0 = H.root.position.z;
    var moving = false, jogging = false;
    /* v4 QA Q10(12-28): 갇힘 탈출 폴백 — 주변에 탈출할 자유칸이 없을 때 가장 가까운 도달 가능 자유칸으로 유령 통과(충돌 무시) */
    if (S.escape && S.tapActive && S.tapTarget){
      var es = S.escape, ex0 = H.root.position.x, ez0 = H.root.position.z;
      var edx = es.tx - ex0, edz = es.tz - ez0, ed = Math.hypot(edx, edz);
      if (ed <= 0.07){
        S.escape = null; S.unstuck = null; S.blockT = 0; S.trapN = 0; S.stuck = null;
        var _ego = S.escapeGoal || S.tapGoal || S.tapTarget;
        if (_ego){ try { startTapWalk(_ego.x, _ego.z, S.escapeNoMode); } catch (eEs0) {} }
      } else {
        stepTowardFree(H, es.tx, es.tz, 0.95, dt, T.turn);
        S.tapHumanSpd = 0.95; moving = true;
        crossFadeTo(H, 'Walk', 0.15, false);
      }
    } else if (S.tapActive && S.tapTarget){
      var dx = S.tapTarget.x - H.root.position.x, dz = S.tapTarget.z - H.root.position.z;
      var dist = Math.hypot(dx, dz);
      var lastLeg = !S.tapRoute || S.tapRi >= S.tapRoute.length - 1;
      var arrive = lastLeg ? T.arrive : 0.11;
      if (dist <= arrive){
        S.tapRi = (S.tapRi || 0) + 1;
        if (S.tapRoute && S.tapRi < S.tapRoute.length){ S.tapTarget = S.tapRoute[S.tapRi]; S.tapHumanSpd *= 0.6; }
        else { S.tapTarget = null; S.tapHumanSpd = 0; S.bypass = false; S._arriving = true; try { v35OnHumanArrive(); } catch (e) {} S._arriving = false; }
        S.stuck = null;
        if (S.strolling && !S.strollPaused) return;   // 5차 패치: 도착 즉시 산책 재개 (?move=0)
      } else {
        var want = (lastLeg && dist > 2.2) ? T.jog : Math.min(T.jog, Math.max(0.16, dist * 3.0));
        // ── v3.4 (#18) Unstuck 감쇠: 막히면 속도를 부드럽게 줄이고(떨림 0) → 0.30초 멈춤 → 열린 방향 0.10~0.24 wu 조심조심 1칸 탈출 → A* 재경로 ──
        if (S.unstuck){
          var us = S.unstuck; us.t += dt;
          if (us.phase === 'pause'){
            S.tapHumanSpd *= Math.max(0, 1 - dt * 16);          // 브레이크 — 두두두 떨림 없이 자연 정지
            moving = false;
            if (us.t >= 0.30){ us.phase = 'slide'; us.t = 0; us.fx = H.root.position.x; us.fz = H.root.position.z; }
          } else {
            var uk = Math.min(1, us.t / 0.42), ue = uk * uk * (3 - 2 * uk);
            H.root.position.x = us.fx + (us.tx - us.fx) * ue;
            H.root.position.z = us.fz + (us.tz - us.fz) * ue;
            S.tapHumanSpd = 0.08 * (1 - ue);
            moving = true;
            if (uk >= 1){
              S.unstuck = null; S.blockT = 0; S.stuck = null;
              reRouteHuman();                                   // 새 자리에서 다시 A* — 같은 곳 반복 끼임 방지
            }
          }
        } else {
          var spdWant = S.tapHumanSpd + (want - S.tapHumanSpd) * Math.min(1, 7 * dt);
          var bx0 = H.root.position.x, bz0 = H.root.position.z;
          stepToward(H, S.tapTarget.x, S.tapTarget.z, spdWant, dt, T.turn, COLL.R);
          var movedNow = Math.hypot(H.root.position.x - bx0, H.root.position.z - bz0);
          var expectMv = spdWant * dt;
          if (expectMv > 1e-4 && movedNow < expectMv * 0.45){
            S.blockT = (S.blockT || 0) + dt;
            S.tapHumanSpd = spdWant * Math.max(0, 1 - dt * 9);  // 막힌 동안 속도 감쇠(벽 밀착 반동 제거)
          } else {
            S.blockT = Math.max(0, (S.blockT || 0) - dt * 1.5);
            S.tapHumanSpd = spdWant;
            S.trapN = 0;
          }
          moving = movedNow > 1e-4; jogging = S.tapHumanSpd > 0.95;
          if ((S.blockT || 0) > 0.24){
            var esc = pickUnstuckSpot(H.root.position.x, H.root.position.z);
            if (esc){
              S.unstuck = { phase: 'pause', t: 0, tx: esc.x, tz: esc.z };
              S.tapHumanSpd = 0; S.blockT = 0; S.bypass = false;
            } else {
              /* v4 QA Q10(12-28): 주변에 탈출 자유칸이 없다 = 갇힘 — 잠시 뒤 도달 가능 자유칸으로 유령 탈출 폴백 */
              S.blockT = 0;
              S.trapN = (S.trapN || 0) + 1;
              if (S.trapN >= 2 && NAV.ready){
                var ti = navNearestFree(H.root.position.x, H.root.position.z, 140, true);
                if (ti >= 0){
                  var tc = navCellXZ(ti);
                  S.escape = { tx: tc.x, tz: tc.z };
                  S.escapeGoal = S.tapGoal || S.tapTarget; S.escapeNoMode = true;
                  S.trapN = 0; S.unstuck = null; S.tapHumanSpd = 0;
                }
              }
            }
          }
        }
      }
    }
    // ── 사람 발자취(Breadcrumb) — 0.17 wu 간격으로 기록 (최근 90개) ──
    if (!S.crumbs) S.crumbs = [];
    var cr = S.crumbs;
    var hpx = H.root.position.x, hpz = H.root.position.z;
    var lastC = cr.length ? cr[cr.length - 1] : null;
    if (!lastC || Math.hypot(hpx - lastC.x, hpz - lastC.z) >= 0.17){
      cr.push({ x: hpx, z: hpz });
      if (cr.length > 90) cr.shift();
    }
    // ── v4.11: 따라다니는 백구 인게임 완전 삭제 — S.dog 가 없으면 사람만 걷는다 ──
    var hx = Math.sin(H.root.rotation.y), hz = Math.cos(H.root.rotation.y);
    var dogMoving = false, dogRun = false;
    if (D) {
    var followX = H.root.position.x - hx * T.dogFollow + hz * T.dogSide;
    var followZ = H.root.position.z - hz * T.dogFollow - hx * T.dogSide;
    var ddH = Math.hypot(H.root.position.x - D.root.position.x, H.root.position.z - D.root.position.z);
    if (D.catchUp){
      // 합류 트윈 진행
      var cp = D.catchUp; cp.t += dt;
      var kc = Math.min(1, cp.t / cp.dur), ec = kc * kc * (3 - 2 * kc);
      D.root.position.x = cp.fx + (cp.tx - cp.fx) * ec;
      D.root.position.z = cp.fz + (cp.tz - cp.fz) * ec;
      D.root.position.y = 0.03 + Math.sin(kc * Math.PI) * 0.12;
      if (Math.hypot(cp.tx - cp.fx, cp.tz - cp.fz) > 0.01) D.root.rotation.y = Math.atan2(cp.tx - cp.fx, cp.tz - cp.fz);
      if (kc >= 1){ D.root.position.y = 0.03; D.catchUp = null; D.stuck = null; D.lostT = 0; }
      dogMoving = true;
    } else if (!D.trick){
      // 목표점: 발자취 큐의 맨 앞 → 다 밟았으면 사람 뒤 직선 팔로우 포인트
      var tx = followX, tz = followZ, usingFollow = true;
      while (cr.length){
        var c0 = cr[0];
        var d0 = Math.hypot(c0.x - D.root.position.x, c0.z - D.root.position.z);
        if (d0 < 0.16){ cr.shift(); continue; }
        if (ddH < 0.9 && navLine({ x: D.root.position.x, z: D.root.position.z }, { x: followX, z: followZ })){ tx = followX; tz = followZ; usingFollow = true; }
        else { tx = c0.x; tz = c0.z; usingFollow = false; }
        break;
      }
      // 강아지가 끼었을 때를 위한 A* 경로(1차 stuck)
      if (D.navPath && D.navI < D.navPath.length){
        tx = D.navPath[D.navI].x; tz = D.navPath[D.navI].z; usingFollow = false;
        if (Math.hypot(tx - D.root.position.x, tz - D.root.position.z) < 0.14) D.navI++;
      }
      var ddx = tx - D.root.position.x, ddz = tz - D.root.position.z;
      var dd = Math.hypot(ddx, ddz);
      // 팔로우 포인트가 벽 안/구석이면 0.34 wu 안에서 충분히 따라온 것 → 멈춤 (무한 제자리걸음 방지)
      if (usingFollow && dd <= 0.34){ S.tapDogSpd = 0; D.lostT = 0; if (ddH < 1.0) D.navPath = null; }
      else if (dd > 0.07){
        var dwant = Math.min(dd > 1.1 ? T.dogRun : T.dogSpeed, Math.max(0.12, dd * 3.4));
        S.tapDogSpd += (dwant - S.tapDogSpd) * Math.min(1, 8 * dt);
        stepToward(D, tx, tz, S.tapDogSpd, dt, 10, COLL.Rdog);
        dogMoving = true; dogRun = S.tapDogSpd > 1.15;
        // ── 강아지 끼임 감지 · 합류 안전장치 ──
        if (!D.stuck) D.stuck = { t: 0, x: D.root.position.x, z: D.root.position.z, wd: 0 };
        D.stuck.t += dt * 1000;
        if (D.stuck.t >= 900){
          var dm = Math.hypot(D.root.position.x - D.stuck.x, D.root.position.z - D.stuck.z);
          D.stuck.t = 0; D.stuck.x = D.root.position.x; D.stuck.z = D.root.position.z;
          if (dm < 0.03){
            D.stuck.wd++; S.tapDogSpd *= 0.4;   // v3.4 (#18): 강아지도 막히면 속도 감쇠 — 제자리 떨림 방지
            if (D.stuck.wd === 1 && !D.navPath){
              var np = planRoute(D.root.position.x, D.root.position.z, H.root.position.x, H.root.position.z);
              if (np && np.length){ D.navPath = np; D.navI = 0; }
            }
          } else { D.stuck.wd = 0; if (D.navPath && ddH < 1.2) D.navPath = null; }
        }
        if (ddH > 2.5 || D.stuck.wd >= 3) D.lostT += dt; else D.lostT = 0;
      } else { S.tapDogSpd = 0; D.lostT = 0; if (ddH < 1.0) D.navPath = null; }
      // 2.5 wu 보다 멀거나 2.0초 이상 못 따라오면 → 사람 바로 뒤 열린 바닥으로 부드럽게 합류
      if (ddH > 2.5) D.lostT += (dogMoving ? 0 : dt);
      if (D.lostT > 2.0) dogCatchUp();
    }
    }   // if (D)
    var hMoved = Math.hypot(H.root.position.x - hx0, H.root.position.z - hz0) > 1e-4;
    if (!window.__v36barPose){
      var _runC = (jogging && hMoved && !V4ANIM.oneshot) ? v4AnimRunClipName() : null;   /* 2026-12-28 최종: 빠른 이동 → anim_pack Run 자동 (안전 태그 통과 시) */
      crossFadeTo(H, hMoved ? (_runC || ((jogging && H.actions['Jog']) ? 'Jog' : 'Walk')) : 'Idle', 0.2, false);
      V4ANIM.runOn = !!_runC;
    }
    // v3.6 (18:00): 새 아바타는 Jog 클립이 없으니 — 걷기 배속을 실제 이동 속도에 1:1 로 맞춘다 (발 미끄러짐 0)
    if (H.actions['Walk'] && !H.actions['Jog'] && !S.strolling && !V4ANIM.runOn){ var _ts = Math.max(0.85, Math.min(2.4, (S.tapHumanSpd || 0.64) / 0.50)); H.actions['Walk'].setEffectiveTimeScale(_ts); }
    if (H.actions['Jog']) H.actions['Jog'].setEffectiveTimeScale(1.0);
    if (V4ANIM.runOn && H.actions['Run']) H.actions['Run'].setEffectiveTimeScale(1.0);
    if (D && !D.trick && !D.catchUp){
      /* 3차 모션: 빠른 이동 = GallopHybrid → Gallop → Trot 1.25x → Walk */
      var _fastClip = dogRun ? (v4FastClipName(D) || 'Walk') : 'Walk';
      crossFadeTo(D, dogMoving ? _fastClip : 'Idle', 0.22, false);
      if (D.actions['Walk']) D.actions['Walk'].setEffectiveTimeScale(dogRun && _fastClip === 'Walk' ? 1.25 : 1.35);
      if (D.actions['Trot']) D.actions['Trot'].setEffectiveTimeScale(1.25);
      if (dogRun && D.actions[_fastClip] && /^Gallop/.test(_fastClip)) D.actions[_fastClip].setEffectiveTimeScale(v4FastTs(_fastClip, S.tapDogSpd));
    }
    if (!S.tapTarget){
      S.tapWait = (S.tapWait || 0) + dt;
      if (D && !D.trick && dogMoving && S.tapWait < 2.5){ /* 동행견이 아직 따라오는 중이면 잠시 tapActive 유지 (최대 2.5초) */ }
      else {
        S.tapActive = false; S.tapRoute = null; S.tapWait = 0;
        S.mode = 'Idle'; updateUI();
      }
    } else S.tapWait = 0;
  }
  function v4TapPace(remain, dt, underStroll, goal){
    var P = TAPPACE, st = S.tapStam;
    var tNow = performance.now();
    var same = !!(st && goal && Math.hypot(goal.x - st.gx, goal.z - st.gz) <= 0.3);
    if (!same){
      var idle = st && goal && S.tapCarry ? Math.max(0, (tNow - st.at) / 1000) : 1e9;
      st = S.tapStam = { run: Math.max(0, (st ? st.run : 0) - idle), rest: Math.max(0, (st ? st.rest : 0) - idle), gx: goal ? goal.x : 0, gz: goal ? goal.z : 0 };
      S.tapCarry = false;
    } else {
      // 같은 곳을 다시 톡 했을 때: 서 있던 시간만큼 숨이 돌아온다 (달리는 프레임 간격 0.12초 이하는 무시)
      var gap = Math.max(0, (tNow - st.at) / 1000 - 0.12);
      if (gap > 0){ st.run = Math.max(0, st.run - gap); st.rest = Math.max(0, st.rest - gap); }
    }
    st.at = tNow;
    var canRun = v4AnimCheck('Run').ok, want, phase;
    if (st.rest > 0) st.rest = Math.max(0, st.rest - dt);
    if (remain <= P.slowIn){ phase = 'slow'; want = Math.min(TAPMOVE.speed, Math.max(0.16, remain * 3.0)); }
    else if (remain >= P.runFrom && canRun && st.rest <= 0){ phase = 'run'; want = underStroll ? P.withDog : TAPMOVE.jog; }
    else { phase = st.rest > 0 ? 'breather' : 'brisk'; want = P.brisk; }
    if (phase === 'run'){ st.run += dt; if (st.run >= P.runMax){ st.run = 0; st.rest = P.breather; } }
    if (!underStroll){
      if (ESCORT.phase === 'back') want = Math.min(want, 0.72);
      else if (ESCORT.phase === 'out') want = Math.min(want, 0.98);
    }
    return { want: want, canRun: canRun, phase: (phase === 'run' && want <= 0.95) ? 'brisk' : phase };
  }
  function updateTapWalkMv(dt){
    if (v4WalkHeld()){ v4StrollGait(); return; }   // 걷던 길은 그대로 두고 서 있는 모습만
    if (S.strolling && !S.strollPaused) return;
    if (!S.human || (!S.tapActive && !S.tapTarget)) return;
    var H = S.human, T = TAPMOVE;
    var MVH = Movement.get('human');
    var moving = false, jogging = false;
    var underStroll = !!S.strolling;
    if (S.escape && S.tapActive && S.tapTarget){
      var es = S.escape, ex0 = H.root.position.x, ez0 = H.root.position.z;
      var edx = es.tx - ex0, edz = es.tz - ez0, ed = Math.hypot(edx, edz);
      if (ed <= 0.07){
        S.escape = null; S.unstuck = null; S.blockT = 0; S.trapN = 0; S.stuck = null;
        var _ego = S.escapeGoal || S.tapGoal || S.tapTarget;
        /* 5차 패치: 들르는 중의 내부 재경로는 새 탭이 아니다 — 똥·텃밭 등 하려던 일(kind)을 그대로 둔다 */
        var _inD = underStroll && V4DETOUR.active;
        if (_ego){ if (_inD) S._v4NoDetour = true; try { startTapWalk(_ego.x, _ego.z, S.escapeNoMode); } catch (eEs0) {} finally { if (_inD) S._v4NoDetour = false; } }
      } else {
        Movement.setTap({ tx: es.tx, tz: es.tz, want: 0.95, free: true, R: COLL.R, underStroll: underStroll });
        S.tapHumanSpd = 0.95; moving = true;
        if (!v4WrGait(H, 'walk', MVH ? MVH.frameSpd : 0.95, 0.15)) crossFadeTo(H, 'Walk', 0.15, false);
      }
    } else if (S.tapActive && S.tapTarget){
      var dx = S.tapTarget.x - H.root.position.x, dz = S.tapTarget.z - H.root.position.z;
      var dist = Math.hypot(dx, dz);
      var lastLeg = !S.tapRoute || S.tapRi >= S.tapRoute.length - 1;
      var arrive = lastLeg ? T.arrive : 0.11;
      if (dist <= arrive){
        S.tapRi = (S.tapRi || 0) + 1;
        if (S.tapRoute && S.tapRi < S.tapRoute.length){ S.tapTarget = S.tapRoute[S.tapRi]; S.tapHumanSpd *= 0.6; jogging = !!MVH && MVH.speed > 0.95; }   // 10차 ③: 경유지를 지나는 프레임에 달리기 → 걷기로 깜빡이지 않게
        else { S.tapTarget = null; S.tapHumanSpd = 0; S.bypass = false; S._arriving = true; try { v35OnHumanArrive(); } catch (e) {} S._arriving = false; }
        S.stuck = null;
        if (!S.tapTarget) Movement.endTap();   // 도착: tap 작업 내림 (아래 stroll 이 있으면 그대로 유지)
        if (S.strolling && !S.strollPaused) return;   // 5차 패치: 도착 즉시 산책 재개 — 아래 대기(Idle) 전환으로 멈칫하지 않게
      } else {
        var goal = S.tapGoal || S.tapTarget;
        var remain = Math.hypot(goal.x - H.root.position.x, goal.z - H.root.position.z);
        var pace = v4TapPace(remain, dt, underStroll, goal), want = pace.want;
        S.tapRun = { remain: +remain.toFixed(3), want: +want.toFixed(3), canRun: pace.canRun, phase: pace.phase };
        if (S.unstuck){
          var us = S.unstuck;
          if (us.phase === 'pause'){
            us.t += dt;
            var curS0 = MVH ? (MVH.speed || 0) : (S.tapHumanSpd || 0);
            S.tapHumanSpd = Math.max(0, curS0 * Math.max(0, 1 - dt * 16));
            Movement.setTap({ tx: H.root.position.x, tz: H.root.position.z, want: 0, R: COLL.R, underStroll: underStroll });
            moving = false;
            if (us.t >= 0.30){
              us.phase = 'slide'; us.t = 0; us.fx = H.root.position.x; us.fz = H.root.position.z;
              Movement.slide({ fx: us.fx, fz: us.fz, tx: us.tx, tz: us.tz, dur: 0.42,
                onDone: function(){ S.unstuck = null; S.blockT = 0; S.stuck = null; try { reRouteHuman(); } catch (eRR) {} } });
            }
          } else {
            S.tapHumanSpd = 0.08; moving = true;   // slide 는 Movement.tick 이 진행·완료 처리
          }
        } else {
          Movement.setTap({ tx: S.tapTarget.x, tz: S.tapTarget.z, want: want, R: COLL.R, underStroll: underStroll });
          var movedNow = MVH ? (MVH.lastMove || 0) : 0;
          var curSpd = MVH ? (MVH.speed || 0) : 0;
          var expectMv = curSpd * dt;
          if (expectMv > 1e-4 && movedNow < expectMv * 0.45){
            S.blockT = (S.blockT || 0) + dt;
          } else {
            S.blockT = Math.max(0, (S.blockT || 0) - dt * 1.5);
            S.trapN = 0;
          }
          S.tapHumanSpd = curSpd;
          moving = (MVH ? (MVH.frameSpd || 0) : 0) > 0.03;
          jogging = curSpd > 0.95;
          if ((S.blockT || 0) > 0.24){
            var esc = pickUnstuckSpot(H.root.position.x, H.root.position.z);
            if (esc){
              S.unstuck = { phase: 'pause', t: 0, tx: esc.x, tz: esc.z };
              S.blockT = 0; S.bypass = false;
            } else {
              S.blockT = 0;
              S.trapN = (S.trapN || 0) + 1;
              if (S.trapN >= 2 && NAV.ready){
                var ti = navNearestFree(H.root.position.x, H.root.position.z, 140, true);
                if (ti >= 0){
                  var tc = navCellXZ(ti);
                  S.escape = { tx: tc.x, tz: tc.z };
                  S.escapeGoal = S.tapGoal || S.tapTarget; S.escapeNoMode = true;
                  S.trapN = 0; S.unstuck = null;
                }
              }
            }
          }
        }
      }
    }
    // ── 사람 발자취(Breadcrumb) — 0.17 wu 간격 ──
    if (!S.crumbs) S.crumbs = [];
    var cr = S.crumbs;
    var hpx = H.root.position.x, hpz = H.root.position.z;
    var lastC = cr.length ? cr[cr.length - 1] : null;
    if (!lastC || Math.hypot(hpx - lastC.x, hpz - lastC.z) >= 0.17){
      cr.push({ x: hpx, z: hpz });
      if (cr.length > 90) cr.shift();
    }
    // ── 사람 애니메이션 (기존 규칙 그대로 · 실제 이동 여부는 Movement.frameSpd 기준) ──
    var hMoved = (MVH && S.tapTarget) ? (MVH.frameSpd > 0.03) : false;   // 도착한 프레임부터 Idle (제자리걸음 0)
    if (!window.__v36barPose && !(V4ANIM.oneshot && !S.tapTarget)){      // 도착해서 막 시작한 작업 모션은 덮지 않는다
      var _runC = (jogging && hMoved && !V4ANIM.oneshot) ? v4AnimRunClipName() : null;
      if (!(hMoved && v4WrGait(H, jogging ? 'run' : 'walk', MVH.frameSpd, 0.2)))   // 7차: 랜덤 풀 (없으면 기존 걸음)
        crossFadeTo(H, hMoved ? (_runC || ((jogging && H.actions['Jog']) ? 'Jog' : 'Walk')) : 'Idle', 0.2, false);
      V4ANIM.runOn = !!_runC;
    }
    if (H.actions['Walk'] && !H.actions['Jog'] && !S.strolling && !V4ANIM.runOn){ var _ts = Math.max(0.85, Math.min(2.4, (S.tapHumanSpd || 0.64) / 0.50)); H.actions['Walk'].setEffectiveTimeScale(_ts); }
    if (H.actions['Walk'] && underStroll && hMoved) H.actions['Walk'].setEffectiveTimeScale(Math.max(0.6, Math.min(2.2, MVH.frameSpd * 2.04)));   // 산책 중 탭: 실제 속도에 맞춤
    if (H.actions['Jog']) H.actions['Jog'].setEffectiveTimeScale(1.0);
    if (V4ANIM.runOn && H.actions['Run']) H.actions['Run'].setEffectiveTimeScale(1.0);
    if (!S.tapTarget){
      S.tapWait = (S.tapWait || 0) + dt;
      S.tapActive = false; S.tapRoute = null; S.tapWait = 0;
      S.mode = 'Idle'; updateUI();
    } else S.tapWait = 0;
  }
  function v4Norm(a){ a = a % 360; return a < 0 ? a + 360 : a; }
  function v4GridBase(){ try { if (typeof v37KBdeg === 'function') return v4Norm(v37KBdeg()); } catch (e) {} return 0; }
  function v4RelOf(rotDeg){ return v4Norm(rotDeg - v4GridBase()); }
  function v4RelDegOf(rotDeg){ return (Math.round(v4RelOf(rotDeg) / 90) * 90) % 360; }
  function v4RelDisp(rotDeg){ var r = v4RelOf(rotDeg); return Math.round(r * 10) / 10; }   // v4.19 (64번): 1° 슬라이드 각도 표시 (반올림 없음)
  function v4AbsOf(relDeg){ return v4Norm(v4GridBase() + relDeg); }
  function v4IsGridRot(rotDeg){
    var r = v4RelOf(rotDeg);
    return Math.abs(r - Math.round(r / 90) * 90) < 0.08;
  }
  function v4GridStep(rotDeg, dir){
    var r = v4RelOf(rotDeg), n;
    if (dir < 0) n = (((Math.ceil((r - 0.05) / 90) - 1) % 4) + 4) % 4;
    else n = (((Math.floor((r + 0.05) / 90) + 1) % 4) + 4) % 4;
    return v4AbsOf(n * 90);
  }
  function v4PropEntry(pr){
    var e = { x: Math.round(pr.x * 1000) / 1000, z: Math.round(pr.z * 1000) / 1000, stored: pr.stored ? 1 : 0, t: pr.t || 0 };
    if (pr.deleted) e.d = 1;   // v4.11: 운영자 영구 삭제(기록은 log 에 보존)
    if (pr.by) e.by = pr.by;   // 동전으로 후원한 사람 · 산 때
    if (pr.b) e.b = pr.b;
    if (v4IsGridRot(pr.rotDeg)){ e.rot = v4RelDegOf(pr.rotDeg); e.g = 1; }   // rot = 견사 가로 기준 0/90/180/270
    else e.rot = Math.round(pr.rotDeg * 1000) / 1000;   // v4.19 (64번): 1° 슬라이드 미세 각도 반올림 없이 그대로 저장
    return e;
  }
  function v4PropVis(pr, show){
    if (!pr) return;
    if (pr.picked) show = false;   // 방금 뽑은 풀 (v4WeedRegrow 때 다시)
    if (pr.mesh) pr.mesh.visible = !!show;
    if (pr.hitGroup) pr.hitGroup.visible = !!show;
    else if (pr.hit) pr.hit.visible = !!show;
  }
  function v4PropApplyEntry(pr, e){
    if (!pr || !e) return false;
    if (isFinite(e.x) && isFinite(e.z)){ pr.x = +e.x; pr.z = +e.z; }
    if (e.g === 1 && isFinite(e.rot)) pr.rotDeg = v4AbsOf(+e.rot);
    else if (isFinite(e.rot)) pr.rotDeg = +e.rot;
    else if (isFinite(e.rotY)) pr.rotDeg = +e.rotY;
    pr.deleted = !!e.d;
    pr.stored = !!e.stored || pr.deleted;
    pr.t = +e.t || 0;
    if (e.by) pr.by = String(e.by).slice(0, 24);
    if (e.b) pr.b = +e.b || 0;
    if (pr.mesh){
      pr.mesh.position.set(pr.x, pr.mesh.position.y, pr.z);
      pr.mesh.rotation.y = deg(pr.rotDeg);
    }
    v4PropVis(pr, !pr.stored && !pr.deleted);
    try { v36SyncHit(pr); } catch (e1) {}
    rebuildPropColliders();
    return true;
  }
  function v4PropsLocalMap(){
    var o = {};
    for (var i = 0; i < OP_PROPS.length; i++){
      var k = OP_PROPS[i], pr = OP.props[k]; if (!pr || !pr.mesh || pr.sim) continue;
      o[k] = v4PropEntry(pr);
    }
    return o;
  }
  function v4PropsMerge(a, b){
    var out = {}, k;
    if (a) for (k in a){ if (Object.prototype.hasOwnProperty.call(a, k)) out[k] = a[k]; }
    if (b) for (k in b){
      if (!Object.prototype.hasOwnProperty.call(b, k)) continue;
      var eb = b[k], ea = out[k];
      if (!ea || ((eb && eb.t) || 0) > ((ea && ea.t) || 0)) out[k] = eb;
    }
    return out;
  }
  function v4LogMerge(a, b){
    var out = { deleted: {} };
    function pull(x){ if (x && x.deleted) for (var k in x.deleted){ if (!Object.prototype.hasOwnProperty.call(x.deleted, k)) continue; var e = x.deleted[k]; var o = out.deleted[k]; if (!o || ((e && e.at) || 0) > ((o && o.at) || 0)) out.deleted[k] = e; } }
    pull(a); pull(b);
    return out;
  }
  function v4PropsApplyMap(map){
    if (!map) return 0;
    var n = 0, k;
    for (k in map){
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      var pr = OP.props[k]; if (!pr || !pr.mesh) continue;
      var e = map[k]; if (!e || !isFinite(e.x) || !isFinite(e.z)) continue;
      if (((+e.t) || 0) <= (pr.t || 0)) continue;
      v4PropApplyEntry(pr, e);
      try { if (typeof ST !== 'undefined' && ST.data){ ST.data.props = ST.data.props || {}; ST.data.props[k] = e; } } catch (e0) {}
      n++;
    }
    if (n){ try { opSave(); } catch (e1) {} try { rebuildPropColliders(); } catch (e2) {} if (NAV.ready) navBuild(); }
    v4GiveSync();
    return n;
  }
  function v4PsFail(){ V4PS.failAt = Date.now(); try { w3pErr('w3dprops', 30000); } catch (e) {} }
  function v4PropSave(key){
    var pr = OP.props[key]; if (!pr) return;
    if (!pr.t) pr.t = Date.now();
    if (pr.sim){ v4Sim().props[key] = v4PropEntry(pr); v4SimSave(); return; }   // 시험으로 산 물건은 공용 운동장에 올리지 않는다
    try { v36PropsSync(key); } catch (e) {}
    try { opSave(); } catch (e2) {}
    v4PropsSchedulePush();
  }
  function v4PropsSchedulePush(){
    V4PS.dirty = true;
    if (!NET.loggedIn || NET.sim) return;   // 게스트·오프라인: 로컬 캐시만 — 로그인하면 다음 동기화에 합류
    if (V4PS.pushT) clearTimeout(V4PS.pushT);
    V4PS.pushT = setTimeout(function(){ V4PS.pushT = null; v4PropsPush(); }, 1200);   // 1.2초 디바운스
  }
  function v4PropsPush(){
    if (!NET.loggedIn || NET.sim) return false;
    if (V4PS.pushBusy){ v4PropsSchedulePush(); return false; }
    var localAll = v4PropsLocalMap(), local = {}, kk = 0, lk;
    for (lk in localAll){ if (Object.prototype.hasOwnProperty.call(localAll, lk) && ((localAll[lk].t) || 0) > 0){ local[lk] = localAll[lk]; kk++; } }   // 바뀐 소품(t>0)만 — 기본값은 올리지 않아 Egress 절약
    if (!kk){ V4PS.dirty = false; return false; }
    V4PS.pushBusy = true;
    sbReq('GET', 'app_config', 'select=value&key=eq.' + V4_PS_KEY + '&limit=1', null, null).then(function(rows){
      var rv = (Array.isArray(rows) && rows[0]) ? rows[0].value : null;
      if (typeof rv === 'string'){ try { rv = JSON.parse(rv); } catch (e0) { rv = null; } }
      var rvObj = (rv && typeof rv === 'object') ? rv : {};
      var remote = (rvObj.props && typeof rvObj.props === 'object') ? rvObj.props : {};
      var merged = v4PropsMerge(remote, local);   // 다른 사람이 먼저 바꾼 것 보존 (t 최신 승)
      var mergedLog = v4LogMerge(rvObj.log, V4PS.log);   // v4.11: 삭제된 오브제의 후원 기록(log) 보존
      if (mergedLog.deleted && Object.keys(mergedLog.deleted).length) V4PS.log = mergedLog;
      return sbPost('app_config', 'on_conflict=key', { key: V4_PS_KEY, value: { v: 1, props: merged, log: mergedLog }, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal').then(function(){
        V4PS.shared = v4PropsMerge(V4PS.shared || {}, merged);
        V4PS.loaded = true; V4PS.pushBusy = false; V4PS.dirty = false; V4PS.lastPush = Date.now();
        try { w3pOK('w3dprops'); } catch (e1) {}
      }, function(){ V4PS.pushBusy = false; v4PsFail(); });
    }, function(){ V4PS.pushBusy = false; v4PsFail(); });
    return true;
  }
  function v4PropsPull(force){
    if (V4PS.pullBusy) return;
    var now = Date.now();
    if (!force && now - V4PS.lastPull < 25000) return;
    if (w3pWait('w3dprops')) return;
    V4PS.pullBusy = true; V4PS.lastPull = now;
    sbGet('app_config', 'select=value&key=eq.' + V4_PS_KEY + '&limit=1').then(function(rows){
      V4PS.pullBusy = false;
      var rv = (Array.isArray(rows) && rows[0]) ? rows[0].value : null;
      if (typeof rv === 'string'){ try { rv = JSON.parse(rv); } catch (e0) { rv = null; } }
      var rvObj = (rv && typeof rv === 'object') ? rv : {};
      if (rvObj.log && rvObj.log.deleted) V4PS.log = v4LogMerge(V4PS.log, rvObj.log);
      var remote = (rvObj.props && typeof rvObj.props === 'object') ? rvObj.props : null;
      if (!remote) return;
      V4PS.shared = v4PropsMerge(V4PS.shared || {}, remote);
      V4PS.loaded = true;
      v4PropsApplyMap(remote);
      /* 게스트 중 바꾼 로컬 변경이 있고 지금 로그인돼 있으면 합류 (실패 후 2분 쿨다운) */
      if (V4PS.dirty && NET.loggedIn && !NET.sim && !V4PS.pushBusy && !V4PS.pushT && (Date.now() - V4PS.failAt > 120000)){
        V4PS.pushT = setTimeout(function(){ V4PS.pushT = null; v4PropsPush(); }, 300);
      }
    }, function(){ V4PS.pullBusy = false; v4PsFail(); });
  }
  function v4PropsStart(){
    if (V4PS.timer) return;
    V4PS.timer = setInterval(function(){ if (!document.hidden) v4PropsPull(); }, 30000);
    setTimeout(function(){ v4PropsPull(true); }, 1800);
    try {
      document.addEventListener('visibilitychange', function(){ if (!document.hidden && Date.now() - V4PS.lastPull > 24000) v4PropsPull(true); });
      window.addEventListener('online', function(){ v4PropsPull(true); });
    } catch (e) {}
  }
  function v4PropFlash(pr){
    if (!pr || !pr.mesh || !S.scene || typeof THREE === 'undefined') return;
    try {
      if (!V4FL.ring){
        V4FL.ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.27, 28), new THREE.MeshBasicMaterial({ color: '#fffbe8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
        V4FL.ring.rotation.x = -Math.PI / 2; V4FL.ring.renderOrder = 12; V4FL.ring.visible = false; S.scene.add(V4FL.ring);
      }
      if (V4FL.raf){ try { cancelAnimationFrame(V4FL.raf); } catch (eC) {} V4FL.raf = 0; }
      var mesh = pr.mesh;
      if (V4FL.prop === mesh){ /* 연속 회전: 원래 스케일 유지 */ }
      else { if (V4FL.prop){ try { V4FL.prop.scale.setScalar(V4FL.s0); } catch (eR0) {} } V4FL.prop = mesh; V4FL.s0 = mesh.scale.x; }
      var s0 = V4FL.s0;
      var ring = V4FL.ring, t0 = performance.now();
      ring.visible = true; ring.position.set(pr.x, 0.07, pr.z); ring.scale.setScalar(0.6); ring.material.opacity = 0.9;
      var step = function(){
        var k = Math.min(1, (performance.now() - t0) / 340), e = 1 - Math.pow(1 - k, 3);
        ring.scale.setScalar(0.6 + e * 1.15);
        ring.material.opacity = 0.9 * Math.pow(1 - k, 1.6);
        var pk = Math.sin(Math.min(1, k * 1.7) * Math.PI);
        if (V4FL.prop === mesh) mesh.scale.setScalar(s0 * (1 + 0.07 * pk));   // 살짝 톡 튀는 손맛
        if (k < 1) V4FL.raf = requestAnimationFrame(step);
        else { ring.visible = false; V4FL.raf = 0; if (V4FL.prop === mesh){ mesh.scale.setScalar(s0); V4FL.prop = null; } }
      };
      V4FL.raf = requestAnimationFrame(step);
    } catch (e) {}
  }
  /* v4.19 (64번): 편집 상태 더블탭 = 45° 회전 */
  function v4PropRot45(pr){
    if (pr && typeof pr === 'string') pr = OP.props[pr];
    if (!pr || !pr.mesh || pr.stored) return null;
    if (pr.adminOnly && typeof adminAllowed === 'function' && !adminAllowed()) return null;
    pr.rotDeg = v4Norm((Number(pr.rotDeg) || 0) + 45);
    pr.mesh.rotation.y = deg(pr.rotDeg);
    try { v36SyncHit(pr); } catch (e0) {}
    if (OP.drag) OP.drag.srot = pr.rotDeg;
    pr.t = Date.now();
    v4PropSave(pr.key);
    v4PropFlash(pr);
    if (V4PROP.sel === pr) v4PropBarShow(pr, OP.drag ? 0 : 6000);
    v4Toast(v37PropName(pr.key) + ' · ' + v4RelDisp(pr.rotDeg) + '° (45° 회전)', null, 1500, 'rot45:' + pr.key);
    return pr.rotDeg;
  }
  function v4PropRot(key, dir){
    var pr = (key && typeof key === 'object') ? key : OP.props[key];
    if (!pr || !pr.mesh || pr.stored) return null;
    if (pr.adminOnly && typeof adminAllowed === 'function' && !adminAllowed()) return null;   // 자연물·전설 식물은 운영자만 (이동과 같은 규칙)
    pr.rotDeg = v4GridStep(pr.rotDeg || 0, dir || 1);
    pr.mesh.rotation.y = deg(pr.rotDeg);
    try { v36SyncHit(pr); } catch (e0) {}
    if (OP.drag) OP.drag.srot = pr.rotDeg;
    pr.t = Date.now();
    v4PropSave(pr.key);
    v4PropFlash(pr);
    if (V4PROP.sel === pr) v4PropBarShow(pr, OP.drag ? 0 : 6000);
    v4Toast(v37PropName(pr.key) + ' · ' + v4RelDisp(pr.rotDeg) + '° (견사 가로 기준)', null, 1500, 'rot:' + pr.key);
    return pr.rotDeg;
  }
  function v4PropTap(k){
    if (!k) return false;
    var nowP = performance.now(), wd = OP.props[k] && OP.props[k].weed;
    if (wd && !adminAllowed()) return v4WeedAsk(wd);
    if (V4PROP.lastKey === k && V4PROP.lastT && (nowP - V4PROP.lastT) <= 360){
      V4PROP.lastKey = ''; V4PROP.lastT = 0;
      var prT = OP.props[k];
      if (prT && prT.adminOnly && typeof adminAllowed === 'function' && !adminAllowed()){
        v4Toast('운영자만 옮기거나 돌릴 수 있어요', null, 1600, 'admonly');   // 자연물·전설 식물 (이동과 같은 규칙)
        return true;
      }
      /* v4.19 (64번): 0.5초 길게 누른 편집 상태에서는 더블탭 = 45° 회전 · 그 밖에는 견사 가로 기준 90° 칵칵 */
      var editNow = (V4PROP.sel === prT) || (V36ROT.pr === prT) || (OP.drag && OP.drag.key === k);
      if (editNow) v4PropRot45(prT); else v4PropRot(k);
      return true;
    }
    V4PROP.lastKey = k; V4PROP.lastT = nowP;
    if (wd) return v4WeedAsk(wd);
    // v4.20 (76번): 상호작용 후원품(벤치·방석·캣타워·밥/물그릇 등) 1탭 → 다가가서 실제 상호작용
    try { if (typeof v4PropInteractive === 'function' && v4PropInteractive(k)){ if (S.strolling){ v4PropWalkTo(k); } else v4PropWalkTo(k); return true; } } catch (ePa) {}
    return false;   // v4.11: 일반 짧은 탭 = 토스트 0(무시) · 바닥 이동 우선! 후원 토스트는 0.5초 롱프레스(이동·편집 시작)에만
  }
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
