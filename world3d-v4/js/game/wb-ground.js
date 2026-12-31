/* world3d · js/game/wb-ground.js — 땅·강·지평선·울타리 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function paintGround(layout){
    var CW = 1752, CH = 1344;
    var cv = cvs(CW, CH), g = cv.g;
    var rnd = rng(20261224);
    function TX(mx){ return mx * 3; }
    function TY(my){ return (448 - my) * 3; }
    function pathPoly(pts){
      g.beginPath();
      pts.forEach(function(p, i){
        var x = TX(p[0]), y = TY(p[1]);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });
      g.closePath();
    }

    // 1) base grass — 화사한 연두
    var SG = window.V4SEASON.ground();   // 계절 풀빛
    g.fillStyle = SG.grass; g.fillRect(0, 0, CW, CH);
    for (var i = 0; i < 78; i++) {
      var px = rnd() * CW, py = rnd() * CH, pr = 90 + rnd() * 280;
      var patchCols = [SG.grassD, SG.grassP, SG.grassL, SG.x1, SG.x2];
      var gr = g.createRadialGradient(px, py, 0, px, py, pr);
      gr.addColorStop(0, hexA(patchCols[(rnd() * patchCols.length) | 0], 0.55));
      gr.addColorStop(1, hexA(SG.grass, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill();
    }
    /* 12-30: 잔무늬(풀결·모래알) 2만여 점을 하나씩 찍던 것 → 작은 무늬 한 장을 만들어 반복해 채운다 (여는 시간↓ · 보이는 결은 같다) */
    function speck(n, seed, a0, a1, c0, c1, w0, w1, h0, h1){
      var tl = cvs(512, 512), q = tl.g, r = rng(seed);
      for (var k = 0; k < n; k++){ q.globalAlpha = a0 + r() * a1; q.fillStyle = r() < 0.5 ? c0 : c1; q.fillRect(r() * 512, r() * 512, w0 + r() * w1, h0 + r() * h1); }
      return g.createPattern(tl.c, 'repeat');
    }
    g.fillStyle = speck(1680, 11, 0.07, 0.10, SG.b1, SG.b2, 2, 0, 3, 5); g.fillRect(0, 0, CW, CH);
    g.globalAlpha = 1;
    var srd = rng(909);   // 꽃·낙엽 점은 따로 뽑아 흙길 무늬 자리는 계절이 바뀌어도 그대로
    for (i = 0; i < 440; i++) rnd();
    for (i = 0; i < SG.nDots; i++) {
      g.globalAlpha = 0.65; g.fillStyle = SG.dots[(srd() * SG.dots.length) | 0];
      g.beginPath(); g.arc(srd() * CW, srd() * CH, 2 + srd() * 2.4, 0, 7); g.fill();
    }
    if (SG.snow) for (i = 0; i < 26; i++){   // 겨울: 울타리 밖 응달에 남은 눈 (운동장 안은 비워 흰 강아지가 또렷하게)
      var nx = srd() * 584, ny = srd() * 448, nr = 26 + srd() * 50; if (pipW(nx, ny, layout.fence.polygon)) continue;
      for (var nb = 0; nb < 4; nb++){ g.globalAlpha = 0.62; g.save(); g.translate(TX(nx) + (srd() - 0.5) * nr, TY(ny) + (srd() - 0.5) * nr * 0.5); g.scale(1, 0.5); var sg = g.createRadialGradient(0, 0, 0, 0, 0, nr * 0.62); sg.addColorStop(0, '#fbfdff'); sg.addColorStop(0.72, '#fbfdff'); sg.addColorStop(1, 'rgba(251,253,255,0)'); g.fillStyle = sg; g.beginPath(); g.arc(0, 0, nr * 0.62, 0, 7); g.fill(); g.restore(); }
    }
    g.globalAlpha = 1;

    /* 판 끝 1.6 wu 는 바깥 들판과 같은 민 풀빛으로 서서히 */
    var fd = 96, rim = '#' + [1, 3, 5].map(function(k){ return Math.round(parseInt(SG.grass.substr(k, 2), 16) * (k < 5 ? 0.972 : 1.003)).toString(16).padStart(2, '0'); }).join(''), col0 = hexA(rim, 0); [[0, 0, fd, 0, 0, 0, fd, CH], [CW, 0, CW - fd, 0, CW - fd, 0, fd, CH], [0, 0, 0, fd, 0, 0, CW, fd], [0, CH, 0, CH - fd, 0, CH - fd, CW, fd]].forEach(function(q){ var lg = g.createLinearGradient(q[0], q[1], q[2], q[3]); lg.addColorStop(0, rim); lg.addColorStop(0.45, rim); lg.addColorStop(1, col0); g.fillStyle = lg; g.fillRect(q[4], q[5], q[6], q[7]); });

    // 2) gardens — ① 화단 F(플라워)는 실측 폴리곤 그대로, ② 논/밭 L/R/W 는 블록 외곽선(FIELD_BLOCKS · 모서리 R=10 map 둥글게)에
    //    실측 플롯 폴리곤을 클립해 그린다 (v3.0 item4: 둥근 논/밭 모서리 — 9661 도면과 동일)
    function paintPlot(pl, idx){
      var poly = pl.poly;
      var col = pl.kind === 'flower' ? PAL.flowerBed : (idx % 3 === 0 ? PAL.field : (idx % 3 === 1 ? '#d8ba88' : '#cfae7b'));   /* 1단계 대개편 ① 동숲: 밭 흙도 따뜻한 미드톤 */
      pathPoly(poly); g.fillStyle = col; g.fill();
      g.save(); pathPoly(poly); g.strokeStyle = '#9f7c50'; g.lineWidth = 4; g.stroke(); g.restore();
      g.save(); pathPoly(poly); g.clip();
      var cx = 0, cy = 0; poly.forEach(function(p){ cx += p[0]; cy += p[1]; });
      cx /= poly.length; cy /= poly.length;
      g.translate(TX(cx), TY(cy));
      g.rotate(-deg(pl.rot || 0));
      g.strokeStyle = 'rgba(150,116,72,0.44)'; g.lineWidth = 2.6;
      var rx = 640;
      for (var v = -rx; v <= rx; v += 72) {
        g.beginPath(); g.moveTo(-rx, v); g.lineTo(rx, v); g.stroke();
      }
      g.strokeStyle = 'rgba(236,214,170,0.38)'; g.lineWidth = 2.0;
      for (var v2 = -rx + 36; v2 <= rx; v2 += 72) {
        g.beginPath(); g.moveTo(-rx, v2); g.lineTo(rx, v2); g.stroke();
      }
      g.restore();
    }
    var fieldGroups = {};
    (layout.gardens || []).forEach(function(pl, idx){
      if (pl.kind !== 'flower') { (fieldGroups[pl.garden] = fieldGroups[pl.garden] || []).push({ pl: pl, ci: idx }); return; }
      paintPlot(pl, idx);
    });
    /* 12-30: 논밭과 흙길은 바깥까지 한 번에 js/land.js 가 그린다 (판 끝 이음새 0) */

    // 3) 봉성포천 — 밝은 물빛
    if (layout.river && layout.river.polygon) {
      var rp = layout.river.polygon;
      pathPoly(rp);
      g.fillStyle = PAL.river; g.fill();
      g.save(); pathPoly(rp); g.clip();
      var wrnd = rng(55);
      for (var w = 0; w < 150; w++) {
        var wx0 = wrnd() * CW, wy0 = wrnd() * CH;
        g.strokeStyle = 'rgba(255,255,255,' + (0.22 + wrnd() * 0.30) + ')';
        g.lineWidth = 2 + wrnd() * 2.4;
        g.beginPath(); g.moveTo(wx0, wy0); g.lineTo(wx0 + 16 + wrnd() * 30, wy0 + (wrnd() - 0.5) * 6); g.stroke();
      }
      g.restore();
      pathPoly(rp); g.strokeStyle = PAL.riverEdge; g.lineWidth = 7; g.stroke();
    }

    function softEdge(poly, col){   // 번진 가장자리 — 흐림 효과(느림) 대신 옅은 테두리를 겹친다
      g.save(); pathPoly(poly); g.strokeStyle = col; g.lineJoin = 'round'; [[16, 0.14], [11, 0.22], [6, 0.34]].forEach(function(w){ g.lineWidth = w[0]; g.globalAlpha = w[1]; g.stroke(); }); g.restore();
    }
    // 4) 운동장 모래바닥 — 9661처럼 밝은 크림-모래빛 (중앙 운동장 yardSand + 서쪽 삼각 운동장 YARD_WEST_PATCH)
    var sandPolys = [];
    if (layout.yardSand && layout.yardSand.polygon) sandPolys.push(layout.yardSand.polygon);
    sandPolys.push(YARD_WEST_PATCH);
    var sandSp = speck(625, 12, 0.08, 0.10, '#b28c5a', '#e9cd9f', 2, 2, 2, 2);
    sandPolys.forEach(function(ys, yi){
      softEdge(ys, PAL.sandD);
      pathPoly(ys); g.fillStyle = PAL.sand; g.fill();
      pathPoly(ys); g.fillStyle = sandSp; g.fill();
      pathPoly(ys); g.strokeStyle = 'rgba(160,126,80,0.58)'; g.lineWidth = 3; g.stroke();
    });

    // 6) 울타리 안쪽 잔디는 살짝 더 싱그럽게
    if (layout.fence && layout.fence.polygon) {
      g.save(); pathPoly(layout.fence.polygon);
      g.fillStyle = SG.inner; g.fill();
      g.restore();
    }

    var t = toTex(cv.c, false);
    t.anisotropy = 16;
    return t;
  }
  function buildBase(layout){
    var W = CO.W, D = CO.D, R = 0.9;
    var grp = new THREE.Group();
    S.tex.ground = paintGround(layout);
    var topGeo = new THREE.ShapeGeometry(roundedRectShape(W - 0.18, D - 0.18, R - 0.08), 14);
    topGeo.rotateX(-Math.PI / 2);
    var pos = topGeo.attributes.position, uv = topGeo.attributes.uv;
    for (var k = 0; k < pos.count; k++) {
      uv.setXY(k, (pos.getX(k) + W / 2) / W, (pos.getZ(k) + D / 2) / D);
    }
    S.groundMat = new THREE.MeshStandardMaterial({ map: S.tex.ground, roughness: 0.97, metalness: 0 });   // 14차 ⑤: 복귀 뒤 다시 올릴 때 쓰는 참조
    var top = new THREE.Mesh(topGeo, S.groundMat);
    top.position.y = 0.012;
    top.receiveShadow = true;
    grp.add(top);
    S.scene.add(grp);
  }
  function buildRiver(layout){
    if (!layout.river || !layout.river.polygon) return;
    var shape = polyShapeXZ(layout.river.polygon);
    var geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    var mat = new THREE.MeshStandardMaterial({ color: '#b4e4f3', roughness: 0.25, metalness: 0.04, transparent: true, opacity: 0.88 });
    var m = new THREE.Mesh(geo, mat);
    m.position.y = 0.022;
    m.receiveShadow = true;
    S.scene.add(m);
    S.riverMat = mat;
  }
  function v4HzFog(renderer, scene, camera){
    var f = scene.fog; if (!f || !V4HZ.hw || camera !== S.camera) return;
    var e = camera.matrixWorld.elements, d = 0;   // 시선 방향 = -Z 축
    for (var i = 0; i < 4; i++){
      var x = (i & 1 ? 1 : -1) * V4HZ.hw - e[12], y = -e[13], z = (i & 2 ? 1 : -1) * V4HZ.hd - e[14];
      d = Math.max(d, -(x * e[8] + y * e[9] + z * e[10]));
    }
    f.near = Math.max(1, d - V4HZ.LEAD); f.far = f.near + (V4HZ.far - V4HZ.near);
  }
  function buildHorizon(){   // 12-30: 바깥 들판·물길·마을·먼 산은 js/land.js 한 곳에서 만든다
    V4HZ.hw = CO.W / 2; V4HZ.hd = CO.D / 2;
    var ld = window.V4LAND.build({ scene: S.scene, hw: V4HZ.hw, hd: V4HZ.hd, tier: V4Q.tier, riverMat: S.riverMat, roads: DIRT_ROADS.map(function(p){ return [wx(p[0]), wz(p[1])]; }), gardens: L.gardens, toWorld: function(p){ return [wx(p[0]), wz(p[1])]; } });
    /* 12-30: 농사 칸 = 그려진 칸 그대로. 옛 칸은 id 와 저장을 그대로 두고 모양만 온전한 칸으로 넓히고, 이어진 칸은 새 id 로 더한다 */
    var taken = {}, more = [], num = { L: 0, R: 0, W: 0 }; L.gardens.forEach(function(g){ if (num[g.garden] !== undefined) num[g.garden] = Math.max(num[g.garden], +(/\d+$/.exec(g.id) || [0])[0]); });
    window.V4LAND.cells.sort(function(a, b){ return b.hits - a.hits; }).forEach(function(c){
      var poly = c.p.map(function(p){ return [p[0] * CO.ws + CO.cx, p[1] * CO.ws + CO.cy]; }), g = c.old >= 0 && !taken[c.old] ? L.gardens[c.old] : null;
      if (g){ taken[c.old] = 1; g.poly = poly; g.whole = true; } else more.push({ id: c.id, garden: 'X', kind: 'field', rot: c.rot, poly: poly, whole: true });
    });
    more.sort(function(a, b){ return a.id < b.id ? -1 : 1; }).forEach(function(g){ var sd = g.id.charAt(1) === 'S' ? 'W' : g.id.charAt(1); g.name = sd + '-' + (++num[sd]); L.gardens.push(g); });   // 화면 이름은 옛 번호에 이어서
    V4HZ.skirt = ld.skirt; V4HZ.hills = ld.hills; V4HZ.hillsN = ld.hillsN; V4HZ.far = V4HZ.near + ld.fogSpan;
  }
  function addMeshPanel(parent, cx, baseY, cz, width, height, rotY, mat, cell){
    var pg = new THREE.PlaneGeometry(width, height);
    var uv = pg.attributes.uv;
    cell = cell || 0.115;
    for (var i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (width / cell), uv.getY(i) * (height / cell));
    }
    var pm = new THREE.Mesh(pg, mat);
    pm.position.set(cx, baseY + height / 2, cz);
    if (rotY) pm.rotation.y = rotY;
    pm.castShadow = false; pm.receiveShadow = false;
    parent.add(pm);
    return pm;
  }
  function buildFence(layout){
    var F = layout.fence;
    var pts = F.polygon, gi = F.gateIndex;
    var grp = new THREE.Group();
    var H = YARD_FENCE_H;                       // 0.85 wu (23 px) — v2.5 도면 실측
    var postMat = M(PAL.frame), capMat = M(PAL.cap), railMat = M(PAL.rail);
    var gridMat = meshFenceMat(PAL.mesh, PAL.meshHi);

    function addPost(px, pz, h, thick){
      thick = thick || 1;
      put(grp, new THREE.BoxGeometry(0.05 * thick, h, 0.05 * thick), postMat, px, h / 2, pz);
      put(grp, new THREE.SphereGeometry(0.042 * thick, 10, 8), capMat, px, h + 0.01, pz);
    }
    for (var i = 0; i < pts.length - 1; i++) {
      if (i === gi) continue; // 정문 열린 구간 (A→B)
      var a = pts[i], b = pts[i + 1];
      var x1 = wx(a[0]), z1 = wz(a[1]), x2 = wx(b[0]), z2 = wz(b[1]);
      var dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      if (len < 0.02) continue;
      var ang = Math.atan2(-dz, dx);
      var mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      var n = Math.max(1, Math.round(len / 0.40));
      for (var k = 0; k <= n; k++) {
        addPost(x1 + dx * k / n, z1 + dz * k / n, H);
      }
      put(grp, rboxGeo(len, 0.028, 0.028, 0.01), railMat, mx, H * 0.84, mz, ang);
      put(grp, rboxGeo(len, 0.028, 0.028, 0.01), railMat, mx, H * 0.20, mz, ang);
      // v3.8 (#98): 바깥 울타리 메쉬 펜스 인위적 눈 덩어리 제거 — 다른 외부 견사 메쉬 펜스와 통일
      addMeshPanel(grp, mx, H * 0.20, mz, len - 0.06, H * 0.64, ang, gridMat, 0.115);
    }
    // 정문 문기둥 2개 (실측 gateA / gateB) — 크고 둥근 초록 기둥
    [F.gateA, F.gateB].forEach(function(gp){
      var x = wx(gp[0]), z = wz(gp[1]);
      addPost(x, z, 1.30, 2.0);                 // 대문 기둥 1.30 wu (펜스의 1.5배 + 둥근 캡)
    });
    // v3.5: 정문 초록색 큰 메쉬 철문 2짝 — 동숲식 자동문 (닫힘 상태로 시작 → 사람·동행 강아지 접근 시 양옆으로 활짝)
    var leafH = 0.95;
    var gaX = wx(F.gateA[0]), gaZ = wz(F.gateA[1]), gbX = wx(F.gateB[0]), gbZ = wz(F.gateB[1]);
    var gmx = (gaX + gbX) / 2, gmz = (gaZ + gbZ) / 2;
    function addGateLeaf(hx, hz, tx, tz, dirSign, isSign){
      var len = Math.hypot(tx - hx, tz - hz);
      var ry = Math.atan2(-(tz - hz), tx - hx);
      var g = new THREE.Group(); g.position.set(hx, 0, hz); g.rotation.y = ry; grp.add(g);
      var leaf = new THREE.Group(); g.add(leaf);
      put(leaf, rboxGeo(len - 0.02, 0.032, 0.032, 0.01), railMat, len / 2 + 0.01, leafH * 0.84, 0, 0, false, false);
      put(leaf, rboxGeo(len - 0.02, 0.032, 0.032, 0.01), railMat, len / 2 + 0.01, leafH * 0.20, 0, 0, false, false);
      put(leaf, rboxGeo(0.032, leafH * 0.64, 0.032, 0.01), railMat, len - 0.025, leafH * 0.20, 0, 0, false, false);
      put(leaf, rboxGeo(0.032, leafH * 0.64, 0.032, 0.01), railMat, len * 0.5, leafH * 0.20, 0, 0, false, false);
      addMeshPanel(leaf, len / 2 + 0.01, leafH * 0.20, 0, len - 0.07, leafH * 0.64, 0, gridMat, 0.105);
      if (isSign){
        put(leaf, rboxGeo(0.03, 0.205, 0.155, 0.008), M('#fbfaf3', { roughness: 0.9 }), len * 0.62, leafH * 0.60, 0.022, 0, false, false);
        put(leaf, rboxGeo(0.034, 0.018, 0.125, 0.005), M('#5aa66e', { roughness: 0.8 }), len * 0.62, leafH * 0.60 + 0.085, 0.022, 0, false, false);
        put(leaf, rboxGeo(0.034, 0.010, 0.125, 0.004), M('#c9c4b4', { roughness: 0.85 }), len * 0.62, leafH * 0.60 - 0.005, 0.022, 0, false, false);
        put(leaf, rboxGeo(0.034, 0.010, 0.095, 0.004), M('#c9c4b4', { roughness: 0.85 }), len * 0.62, leafH * 0.60 - 0.040, 0.022, 0, false, false);
      }
      // 자동문 등록 — r 1.75 wu 접근 시 열림 · 손 뗀 느낌으로 천천히 닫힘 (파란 지붕 창고·뭉크 집은 잠금 유지)
      var dd = registerAutoDoor(g, leaf, { r: 1.75, closePad: 0.7, ang: 94, autoDir: false, dir: dirSign, openRate: 3.6, closeRate: 3.2, gate: true, len: len });
      return leaf;
    }
    // 닫힘 위치: gateA → 가운데 / gateB → 가운데. dirSign 은 바깥(운동장 바깥쪽)으로 스윙하도록 부호를 준다
    addGateLeaf(gaX, gaZ, gmx, gmz, 1, true);
    addGateLeaf(gbX, gbZ, gmx, gmz, -1, false);
    GATE.segs = [{ ax: gaX, az: gaZ, bx: gmx, bz: gmz }, { ax: gbX, az: gbZ, bx: gmx, bz: gmz }];
    S.scene.add(grp);
  }
