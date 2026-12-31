/* world3d · js/game/props-op.js — 소품 편집·배치(운영자) (props.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
