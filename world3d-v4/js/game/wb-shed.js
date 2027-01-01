/* world3d · js/game/wb-shed.js — 파란 창고·화단·계절·풀 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function corrugatedTex(base, dark){
    var o = cvs(128, 128), g = o.g;
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 16; i++) {
      var x = i * 8;
      g.fillStyle = 'rgba(255,252,244,0.55)'; g.fillRect(x, 0, 3, 128);
      g.fillStyle = dark; g.fillRect(x + 4, 0, 3, 128);
      g.fillStyle = 'rgba(120,104,78,0.16)'; g.fillRect(x + 7, 0, 1, 128);
    }
    // container corner posts & top/bottom rails tone
    g.fillStyle = 'rgba(255,250,238,0.5)'; g.fillRect(0, 0, 128, 7); g.fillRect(0, 121, 128, 7);
    return toTex(o.c, true);
  }
  function containerMat(){
    if (!_contMat) _contMat = new THREE.MeshStandardMaterial({ map: corrugatedTex('#ead9b8', 'rgba(186,162,120,0.55)'), roughness: 0.85, metalness: 0.05 });
    return _contMat;
  }
  function containerDoorMat(){
    if (!_contDoorMat) _contDoorMat = new THREE.MeshStandardMaterial({ map: corrugatedTex('#c9ccd0', 'rgba(128,134,142,0.6)'), roughness: 0.6, metalness: 0.35 });
    return _contDoorMat;
  }
  // 파란 지붕 창고 — 베이지색 골진 컨테이너 박스 + 파란 배럴 지붕,
  //   v2.1: 회색 컨테이너 문을 싱크대와 마주 보는 넓은 면(북쪽 = local −Z)의 왼편(기본 시점 기준 왼편 = local −X 끝, u −0.51)에 배치
  function buildBlueShed(c){
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    var w = wl(c.w), d = wl(c.d);         // along U(31.3°) × along V
    var H = SHED_H, rise = SHED_RISE;     // v2.5: 벽 0.55 + 배럴 0.45 = 정점 1.00 wu (2.0 m) — 도면 실루엣
    var cm = containerMat();
    put(g, rboxGeo(w + 0.06, 0.05, d + 0.06, 0.02), M(PAL.slab), 0, 0, 0);
    // container box walls
    // v3.2: 북면(-Z) 벽에 보라 연창 개구부 (x 0.06..0.88 · y 0.05+0.21 .. +0.32) — 회색 문(x −0.75..−0.27)은 그대로
    (function(){
      var zN = -(d / 2 - 0.025), x0w = -(w / 2 - 0.02), x1w = (w / 2 - 0.02);
      // v3.3 (2026-12-24 사용자 스샷 오른쪽 파란 체크): 4짝 창문을 '왼쪽 벽 끝 ~ 오른쪽 회색 문 왼쪽 가장자리' 사이 정중앙으로.
      //   · 바깥(북면)에서 바라본 기준: 왼쪽 벽 끝 = local x +0.88(w/2-0.02) · 회색 문 왼쪽 가장자리 = dx(−0.51)+dw/2(0.24) = −0.27
      //   · 중심 = (0.88 + (−0.27)) / 2 = +0.305 · 창 너비 0.82 → 개구부 x −0.105 .. +0.715 (좌우 여백 0.165 씩 대칭)
      var wx0 = -0.105, wx1 = 0.715, wy0 = 0.21, wy1 = 0.53;   // 벽 바닥(0.05) 기준
      put(g, rboxGeo(wx0 - x0w, H, 0.045, 0.012), cm, (x0w + wx0) / 2, 0.05, zN);
      put(g, rboxGeo(x1w - wx1, H, 0.045, 0.012), cm, (wx1 + x1w) / 2, 0.05, zN);
      put(g, rboxGeo(wx1 - wx0, wy0, 0.045, 0.012), cm, (wx0 + wx1) / 2, 0.05, zN);
      put(g, rboxGeo(wx1 - wx0, H - wy1, 0.045, 0.012), cm, (wx0 + wx1) / 2, 0.05 + wy1, zN);
    })();
    put(g, rboxGeo(w - 0.04, H, 0.045, 0.012), cm, 0, 0.05, (d / 2 - 0.025));
    put(g, rboxGeo(0.045, H, d - 0.05, 0.012), cm, -(w / 2 - 0.025), 0.05, 0);
    put(g, rboxGeo(0.045, H, d - 0.05, 0.012), cm, (w / 2 - 0.025), 0.05, 0);
    // corner posts
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(q){
      put(g, new THREE.BoxGeometry(0.055, H + 0.02, 0.055), M('#d9c8a6', { roughness: 0.8 }), q[0] * (w / 2 - 0.025), 0.05, q[1] * (d / 2 - 0.025));
    });
    // 회색 컨테이너 문 (−Z 넓은 면, −X 끝 쪽으로 치우침: 중심 x −0.51, 폭 0.48)
    var dw = 0.64, dh = 0.90, dx = -0.51;   // v3.8 (#90): 화장실 문 폭·높이 확장 (사람 0.80 wu + 팔 여유)
    var dm = containerDoorMat();
    put(g, rboxGeo(dw + 0.05, dh + 0.04, 0.03, 0.012), M('#a9adb2', { roughness: 0.55, metalness: 0.3 }), dx, 0.06, -(d / 2 - 0.005), 0, false, false);
    put(g, rboxGeo(dw, dh, 0.036, 0.012), dm, dx, 0.08, -(d / 2 - 0.006), 0, true, true);
    put(g, new THREE.BoxGeometry(0.025, dh * 0.5, 0.022), M('#7f858c', { roughness: 0.5, metalness: 0.4 }), dx + dw / 2 - 0.06, 0.08 + dh * 0.26, -(d / 2 + 0.016));
    put(g, new THREE.BoxGeometry(0.025, dh * 0.5, 0.022), M('#7f858c', { roughness: 0.5, metalness: 0.4 }), dx - dw / 2 + 0.06, 0.08 + dh * 0.26, -(d / 2 + 0.016));
    put(g, new THREE.SphereGeometry(0.022, 8, 6), M('#e8c572', { roughness: 0.4, metalness: 0.25 }), dx + dw / 2 - 0.06, 0.08 + dh * 0.45, -(d / 2 + 0.03));
    // barrel blue roof (along X)
    var R = d / 2 + 0.05, kk = rise / (d / 2 + 0.05);
    var rg = new THREE.CylinderGeometry(R, R, w + 0.12, 36, 1, false, 0, Math.PI);
    rg.rotateZ(Math.PI / 2);
    rg.scale(1, kk, 1);
    rg.translate(0, 0.05 + H, 0);
    var rm = new THREE.Mesh(rg, M(PAL.blueRoof, { roughness: 0.55, metalness: 0.0 }));
    rm.castShadow = true; rm.receiveShadow = true;
    g.add(rm);
    if (WINTER){
      // v3.6 (#29): 네모 반듯한 눈 띠 폐지 → 바닥 눈처럼 구불구불 눌러앉은 눈 덩어리(납작한 타원 블롭 여러 개)가 지붕 능선을 따라 자연스럽게
      var srnd = rng(4242 + Math.round(w * 97));
      var nblob = Math.max(3, Math.round(w / 0.24));
      for (var sb = 0; sb < nblob; sb++){
        var bx = -(w / 2 - 0.10) + (sb + 0.5) / nblob * (w - 0.20) + (srnd() - 0.5) * 0.05;
        var angb = (srnd() - 0.5) * 0.42;
        var rw = 0.075 + srnd() * 0.055, rl = 0.16 + srnd() * 0.10;
        var blob = new THREE.Mesh(_snowGeo || (_snowGeo = new THREE.SphereGeometry(1, 10, 7)), snowMat());
        blob.position.set(bx, 0.05 + H + rise * Math.cos(angb) + 0.008, (d / 2 + 0.05) * Math.sin(angb));
        blob.scale.set(rl, 0.022 + srnd() * 0.012, rw);
        blob.rotation.x = -angb; blob.rotation.y = srnd() * 0.3;
        blob.castShadow = false; blob.receiveShadow = false;
        g.add(blob);
      }
    }
    var ridge = new THREE.CylinderGeometry(0.045, 0.045, w + 0.14, 10); ridge.rotateZ(Math.PI / 2);
    put(g, ridge, M(PAL.blueRidge), 0, 0.05 + H + rise + 0.005, 0);
    for (var i = 0; i < 4; i++) {
      var hx = -(w / 2 - 0.10) + i * (w - 0.2) / 3;
      var hg = new THREE.TorusGeometry(R + 0.005, 0.012, 5, 30, Math.PI);
      hg.rotateY(Math.PI / 2); hg.scale(1, kk, 1);
      put(g, hg, M(PAL.blueRoofD), hx, 0.05 + H, 0, 0, false, false);
    }
    var sh = new THREE.Shape();
    sh.moveTo(-R + 0.05, 0);
    for (var j = 0; j <= 18; j++) { var a2 = Math.PI - j / 18 * Math.PI; sh.lineTo(Math.cos(a2) * (R - 0.05), Math.sin(a2) * rise); }
    sh.lineTo(R - 0.05, 0); sh.closePath();
    [-1, 1].forEach(function(s2){
      var eg = new THREE.ShapeGeometry(sh);
      eg.rotateY(Math.PI / 2);
      var em = new THREE.Mesh(eg, M(PAL.blueRoofD));
      em.position.set(s2 * (w / 2 - 0.02), 0.05 + H, 0);
      g.add(em);
    });
    S.scene.add(g);
    S.objects.sheds.push(g);
    S.objects.blueShed = g;
    return g;
  }
  function polyRect(poly, rotDeg){
    var a = deg(rotDeg), U = [Math.cos(a), Math.sin(a)], V = [-Math.sin(a), Math.cos(a)];
    var cx = 0, cy = 0; poly.forEach(function(p){ cx += p[0]; cy += p[1]; }); cx /= poly.length; cy /= poly.length;
    var u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    poly.forEach(function(p){
      var du = (p[0] - cx) * U[0] + (p[1] - cy) * U[1];
      var dv = (p[0] - cx) * V[0] + (p[1] - cy) * V[1];
      u0 = Math.min(u0, du); u1 = Math.max(u1, du); v0 = Math.min(v0, dv); v1 = Math.max(v1, dv);
    });
    var mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    return {
      center: [cx + U[0] * mu + V[0] * mv, cy + U[1] * mu + V[1] * mv],
      w: u1 - u0, d: v1 - v0, rot: rotDeg
    };
  }
  function buildPlanter(pl){
    var rect = polyRect(pl.poly, pl.rot || 0);
    var w = wl(rect.w), d = wl(rect.d);
    var g = new THREE.Group();
    g.position.set(wx(rect.center[0]), 0, wz(rect.center[1]));
    g.rotation.y = -deg(rect.rot);
    var wood = M(PAL.woodL), tb = 0.035, H = 0.11;
    put(g, rboxGeo(w, H, tb, 0.012), wood, 0, 0.0, d / 2 - tb / 2);
    put(g, rboxGeo(w, H, tb, 0.012), wood, 0, 0.0, -(d / 2 - tb / 2));
    put(g, rboxGeo(tb, H, d - tb * 2, 0.012), wood, w / 2 - tb / 2, 0.0, 0);
    put(g, rboxGeo(tb, H, d - tb * 2, 0.012), wood, -(w / 2 - tb / 2), 0.0, 0);
    put(g, rboxGeo(w - tb * 1.6, 0.07, d - tb * 1.6, 0.02), M('#d8b98e'), 0, 0.015, 0);
    // v3.1 (2026-12-24 2단계): F-01~F-08 은 '빈 밭' — 장식 꽃·새싹을 걷어내고 갈아엎은 흙 고랑만 남긴다 (탭 → 심기/물/수확)
    var furrowMat = M('#c9a677', { roughness: 0.98, metalness: 0 });
    for (var fi = -1; fi <= 1; fi++) {
      put(g, rboxGeo(w - 0.12, 0.022, d * 0.17, 0.02), furrowMat, 0, 0.050, fi * d * 0.27, 0, false, false);
    }
    S.scene.add(g);
    S.objects.sheds.push(g);
  }
  function buildPlanters(layout){
    (layout.gardens || []).forEach(function(pl){
      if (pl.garden === 'F') buildPlanter(pl);
    });
  }
  function snowMat(){ if (!_snowMat){ _snowMat = new THREE.MeshStandardMaterial({ color: '#f8fbff', roughness: 0.96, metalness: 0 }); _snowMat.visible = window.V4SEASON.now() === 'winter'; } return _snowMat; }   // 지붕 눈은 겨울에만
  function snowCap(parent, x, y, z, r, flat){
    if (!WINTER) return null;
    if (!_snowGeo) _snowGeo = new THREE.SphereGeometry(1, 10, 7);
    var m = new THREE.Mesh(_snowGeo, snowMat());
    m.position.set(x, y, z); m.scale.set(r, r * (flat || 0.42), r);
    m.castShadow = false; m.receiveShadow = false;
    parent.add(m);
    return m;
  }
  function v4SeasonApply(name){   // 계절을 바꿔 보는 순간(확인용 버튼 · 달이 바뀐 날)
    if (S.tex && S.tex.ground) v4TexRedraw(S.tex.ground, function(){ return paintGround(L); }, v36ClayOverlay);
    if (_snowMat) _snowMat.visible = name === 'winter';
    v4SeasonWild(); window.V4TODAY.refresh(); if (S.time) applyTime(S.time);
  }
  function v4OutInit(){
    window.V4OUT.init({ ready: function(){ return NAV.ready && !!NAV.reach; }, inner: function(x, z){ return navInner(x, z) && !navSoftAt(x, z) && !(FENCE_POLY && pipW(x, z, FENCE_POLY)); }, fenced: function(x, z){ return !!(FENCE_POLY && pipW(x, z, FENCE_POLY)); },
      gate: function(){ var cx = 0, cz = 0, n = FENCE_POLY.length; FENCE_POLY.forEach(function(p){ cx += p[0] / n; cz += p[1] / n; }); var dx = GATE_MID.x - cx, dz = GATE_MID.z - cz, l = Math.hypot(dx, dz) || 1; return { x: GATE_MID.x + dx / l * 1.3, z: GATE_MID.z + dz / l * 1.3 }; } });
  }
  function v4TodayInit(){
    window.V4TODAY.init({ scene: S.scene, low: V4Q.tier === 'low', camera: S.camera, pt: 1 / Math.tan(S.camera.fov * Math.PI / 360), fence: L.fence.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }),
      time: function(){ return S.time; }, ready: function(){ return !!(NAV.ready && S.human); }, me: function(){ return S.human && S.human.root.position; }, spot: v4PoopSpotOk,
      walk: function(x, z){ v4GardenRunStop(); return !!startTapWalk(x, z, true); }, toast: function(s, ms){ v4Toast(s, null, ms, 'today'); } });
  }
  function v4SeasonWild(){   // 나비·개구리는 겨울에 쉰다
    var on = window.V4SEASON.now() !== 'winter';
    NATURE.butterflies.forEach(function(b){ b.obj.visible = on; });
    NATURE.critters.forEach(function(c){ if (c.kind === 'frog') c.obj.visible = on; });
  }
  function buildGreens(layout){
    // 12-30: 옛 동그라미 나무(눈 모자) 대신 바깥 들판과 같은 나무 — 도면 자리 13그루에 스카이뷰처럼 물가 나무와 덤불, 울타리 덩굴을 더한다 (줄기 1장 + 잎 1장)
    var fine = V4Q.tier !== 'low', G = (layout.trees && layout.trees.list || []).map(function(t, i){ return { t: 'b', k: i % 3 === 1 ? 1 : (i % 2 ? 2 : 0), x: wx(t.x), z: wz(t.y), s: 0.62 + t.w * 0.022 + (i % 3) * 0.05 }; });
    [[-13.2, -9.9, 0, 0.95], [-11.4, -8.7, 1, 0.8], [-6.2, -10.4, 2, 0.95], [-3.2, -9.6, 0, 0.85], [2.6, -10.3, 1, 0.95], [8.0, -10.5, 2, 0.9], [11.9, -10.4, 1, 0.85],   // 개울 건너 둑
     [-6.4, -5.35, 1, 0.72], [-0.9, -5.95, 2, 0.78], [6.1, -6.45, 0, 0.74], [-13.3, -3.9, 2, 0.7]].forEach(function(p){ G.push({ t: 'b', k: p[2], x: p[0], z: p[1], s: p[3] }); });   // 견사 뒤 물가
    var rn = rng(4021), RV = [[-13.95, -4.3], [-8.7, -5.5], [-2.45, -6.4], [8.2, -7.05], [11.5, -7.25]], i, a, b, n, k, u;
    for (i = 1; i < RV.length; i++){ a = RV[i - 1]; b = RV[i]; n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (fine ? 0.95 : 1.7)); for (k = 0; k < n; k++){ u = (k + rn() * 0.7) / n; G.push({ t: rn() < 0.55 ? 's' : 'r', x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u + 0.2 + rn() * 0.12, s: 0.42 + rn() * 0.26 }); } }
    [[-14, -6.7], [-12, -7.2], [-9.4, -7.9], [-5, -8.4], [-1, -8.8], [3.4, -9.3], [7, -9.4], [10, -9.5], [13.4, -9.6]].forEach(function(p){ for (k = 0; k < (fine ? 3 : 1); k++) G.push({ t: k ? 's' : 'r', x: p[0] + (rn() - 0.5) * 1.8, z: p[1] - 0.25 - rn() * 0.35, s: 0.5 + rn() * 0.35 }); });
    var FP = layout.fence.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }), cx = -0.2, cz = -0.6;   // 울타리 바깥 발치의 꽃덩굴 (정문은 비움)
    [0, 2, 3].forEach(function(e){ a = FP[e]; b = FP[e + 1]; var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; if ((a[0] - cx) * nx + (a[1] - cz) * nz < 0){ nx = -nx; nz = -nz; } n = Math.round(l / (fine ? 0.85 : 1.6)); for (k = 0; k < n; k++){ if (rn() < 0.22) continue; u = (k + 0.2 + rn() * 0.6) / n; if (e !== 3 && (e === 0 ? u > 0.9 : u < 0.1)) continue; G.push({ t: 'v', x: a[0] + dx * u + nx * 0.13, z: a[1] + dz * u + nz * 0.13, s: 0.8 + rn() * 0.4 }); } });
    S.objects.trees = window.V4LAND.trees(G, fine);
    S.scene.add(S.objects.trees);
  }
