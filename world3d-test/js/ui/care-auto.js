/* world3d · js/ui/care-gift.js → js/ui/care-auto.js — 자동 정리·선물 고르기 (care-gift.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4AutoRows(){
    try { if (typeof V4DOGS !== 'undefined' && V4DOGS.rows && V4DOGS.rows.length) return V4DOGS.rows; } catch (e0) {}
    try { if (typeof v4DogsCacheLoad === 'function'){ v4DogsCacheLoad(); if (V4DOGS.rows && V4DOGS.rows.length) return V4DOGS.rows; } } catch (e1) {}
    return [];
  }
  function v4AutoSettle(talk){
    try {
      var C = w3dCareExt(); if (!C || !C.autoSettle) return null;
      var rows = v4AutoRows();
      if (!rows.length){
        /* dogs.id 명단 준비 전 — 빈 명단으로 시간칸을 소비하지 않고 잠시 뒤 재시도 */
        if ((V4AUTO.rowsWait || 0) < 10 && typeof setTimeout === 'function'){
          V4AUTO.rowsWait = (V4AUTO.rowsWait || 0) + 1;
          setTimeout(function(){ try { v4AutoSettle(talk); } catch (eR) {} }, 1800);
        }
        return null;
      }
      V4AUTO.rowsWait = 0;
      var res = C.autoSettle({ dogs: rows });
      V4AUTO.lastTry = Date.now();
      v4GiftSync();
      if (talk && res && (res.hours || res.collected || res.coin || res.exp)){ V4SFX.lastAuto = res; }
      return res;
    } catch (e) { return null; }
  }
  function v4GiftPending(){
    try { var C = w3dCareExt(); if (C && C.pendingBundle) return C.pendingBundle(); } catch (e) {}
    try { return (ST.data && ST.data.care && ST.data.care.bundle) || null; } catch (e2) { return null; }
  }
  function v4GiftSetPick(vis){
    try {
      if (!V4GIFT.hit) return;
      var inPick = P2.pick.indexOf(V4GIFT.hit);
      if (vis && inPick < 0) P2.pick.push(V4GIFT.hit);
      if (!vis && inPick >= 0) P2.pick.splice(inPick, 1);
    } catch (e) {}
  }
  function v4GiftEnsure(){
    if (V4GIFT.loadStarted) return;
    if (typeof loadGLB !== 'function' || !S || !S.scene || !P2.hitMat) return;
    V4GIFT.loadStarted = true;
    try {
      loadGLB('assets/props_core/gift_box_coral.glb').then(function(gltf){
        try {
          var m = gltf.scene;
          m.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
          var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
          var wrap = new THREE.Group();
          m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
          wrap.add(m);
          var sc = 0.46 / Math.max(0.001, sz.y);
          wrap.scale.setScalar(sc);
          wrap.position.set(V4GIFT.x, V4GIFT.baseY, V4GIFT.z);
          wrap.rotation.y = deg(-12);
          S.scene.add(wrap);
          V4GIFT.root = wrap; V4GIFT.model = m; V4GIFT.size = { x: sz.x, y: sz.y, z: sz.z, sc: sc };
          try { v4AOAdd(wrap, 0.26, 0.92, { y: 0.016, kind: 'gift' }); } catch (eAo) {}
          var hit = new THREE.Mesh(new THREE.SphereGeometry(V4GIFT.HIT_R, 14, 10), P2.hitMat);   // 2차 패치: 0.32 → 0.80 (손가락으로 바로 눌리게)
          hit.position.set(V4GIFT.x, 0.26, V4GIFT.z);
          hit.userData.pick = { type: 'gift' };
          S.scene.add(hit); V4GIFT.hit = hit;
          V4GIFT.ready = true;
          v4GiftSync();
        } catch (e0) { V4GIFT.loadStarted = false; }
      }, function(){ V4GIFT.loadStarted = false; });
    } catch (e) { V4GIFT.loadStarted = false; }
  }
