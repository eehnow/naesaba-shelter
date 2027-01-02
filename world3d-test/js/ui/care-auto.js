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
  function v4GiftPalette(){   // 2027-01-02: 선물 상자·리본을 날마다 다른 색으로 (상자색, 리본색)
    return [
      { box: [159, 216, 255], rib: [255, 190, 60] },
      { box: [168, 236, 210], rib: [255, 122, 107] },
      { box: [217, 199, 255], rib: [255, 224, 102] },
      { box: [255, 208, 168], rib: [47, 183, 160] },
      { box: [255, 240, 168], rib: [160, 107, 255] },
      { box: [255, 201, 221], rib: [54, 181, 106] },
      { box: [190, 230, 245], rib: [255, 105, 180] },
      { box: [255, 225, 195], rib: [90, 140, 255] }
    ];
  }
  function v4GiftDayPal(){
    var arr = v4GiftPalette(), dk = '';
    try { dk = dayKey(); } catch (e) {}
    var ms = Date.parse(dk + 'T00:00:00Z'), n = isFinite(ms) ? Math.floor(ms / 86400000) : Math.floor(Date.now() / 86400000);
    var idx = ((n % arr.length) + arr.length) % arr.length;
    return { pal: arr[idx], idx: idx };
  }
  function v4GiftTintTex(tex, pal){
    if (!tex || !tex.image) return null;
    var w = tex.image.width || 512, h = tex.image.height || 512;
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); if (!g) return null;
    try { g.drawImage(tex.image, 0, 0, w, h); } catch (e0) { return null; }
    try {
      var d = g.getImageData(0, 0, w, h), a = d.data;
      for (var i = 0; i < a.length; i += 4){
        if (a[i + 3] === 0) continue;
        var r = a[i], gg = a[i + 1], b = a[i + 2];
        // 2027-01-02: 리본(진한 빨강) 픽셀만 바꾼다 — 크림 상자(r-g ~35)는 그대로 두어 그림 깨짐 0
        var isRib = (r - gg > 65 && r - b > 45 && gg < 150);
        if (!isRib) continue;
        var col = pal.rib;
        var l = (0.3 * r + 0.59 * gg + 0.11 * b) / 84;
        var k = Math.max(0.60, Math.min(1.25, l));
        a[i] = Math.min(255, Math.round(col[0] * k));
        a[i + 1] = Math.min(255, Math.round(col[1] * k));
        a[i + 2] = Math.min(255, Math.round(col[2] * k));
      }
      g.putImageData(d, 0, 0);
    } catch (e1) { return null; }
    var t = new THREE.CanvasTexture(cv);
    t.flipY = tex.flipY; t.encoding = tex.encoding != null ? tex.encoding : THREE.sRGBEncoding;
    if (tex.wrapS != null) t.wrapS = tex.wrapS; if (tex.wrapT != null) t.wrapT = tex.wrapT;
    t.anisotropy = tex.anisotropy || 1; t.needsUpdate = true;
    return t;
  }
  function v4GiftRecolor(m){
    try {
      var pal = v4GiftDayPal().pal;
      m.traverse(function(o){
        if (!o.isMesh || !o.material) return;
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function(mt){
          if (!mt || !mt.map) return;
          var nt = v4GiftTintTex(mt.map, pal);
          if (nt){ mt.map = nt; if (mt.color) mt.color.setRGB(1, 1, 1); mt.needsUpdate = true; }
        });
      });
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
          v4GiftRecolor(m);   // 2027-01-02: 날마다 상자·리본 색 변경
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
