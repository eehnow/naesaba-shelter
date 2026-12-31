/* world3d · js/game/wb-rooms.js — 견사 칸·복도·창고·큰방·싱크 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function addMeshDoor(parent, x, y0, z, ry, w, h, opts){
    opts = opts || {};
    var g = new THREE.Group();
    g.position.set(x, y0, z);
    g.rotation.y = ry || 0;
    parent.add(g);
    var fm = M(opts.frame || PAL.frame), rm = M(opts.rail || PAL.rail);
    var gm = meshFenceMat(opts.mesh || PAL.mesh, opts.hi || PAL.meshHi);
    // 문틀 (초록) — 제자리 고정
    put(g, rboxGeo(0.032, h + 0.03, 0.04, 0.01), fm, -(w / 2 + 0.016), 0, 0, 0, false, false);
    put(g, rboxGeo(0.032, h + 0.03, 0.04, 0.01), fm, (w / 2 + 0.016), 0, 0, 0, false, false);
    put(g, rboxGeo(w + 0.064, 0.032, 0.04, 0.01), fm, 0, h + 0.008, 0, 0, false, false);
    // 문짝 (메시 + 상·하·중 레일) — 경첩(x=-w/2) 기준으로 회전하는 leaf 그룹
    var leaf = new THREE.Group();
    leaf.position.set(-w / 2, 0, 0);
    g.add(leaf);
    var ox = w / 2;
    put(leaf, rboxGeo(w, 0.03, 0.03, 0.009), rm, ox, 0.012, 0.012, 0, false, false);
    put(leaf, rboxGeo(w, 0.03, 0.03, 0.009), rm, ox, h - 0.018, 0.012, 0, false, false);
    put(leaf, rboxGeo(0.026, h - 0.03, 0.03, 0.009), rm, ox - (w / 2 - 0.013), 0.012, 0.012, 0, false, false);
    put(leaf, rboxGeo(0.026, h - 0.03, 0.03, 0.009), rm, ox + (w / 2 - 0.013), 0.012, 0.012, 0, false, false);
    addMeshPanel(leaf, ox, 0.042, 0.012, w - 0.05, h - 0.06, 0, gm, 0.085);
    // 손잡이
    put(leaf, new THREE.SphereGeometry(0.014, 8, 6), M(opts.knob || '#e8c572', { roughness: 0.4, metalness: 0.25 }), ox + w * 0.30, h * 0.46, 0.03, 0, false, false);
    registerAutoDoor(g, leaf, opts);
    return g;
  }
  function buildKennelCellV2(c, opts){
    // 샌드위치 판넬 + 초록 메쉬 펜스 견사 1칸 (실측 프레임)
    opts = opts || {};
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    var w = wl(c.w), d = wl(c.d);
    var H = opts.h || KEN.H;
    var pm = panelMat();
    var frameMat = M(PAL.frame), railMat = M(PAL.rail);
    var gridMat = meshFenceMat(PAL.mesh, PAL.meshHi);
    var lowH = 0.28;                              // 낮은 판넬 하단 (펜스 0.85 의 1/3)
    var meshH = H - lowH;
    var th = 0.035;
    var top = (c.id || '').indexOf('-T') >= 0;
    // floor
    put(g, rboxGeo(w - 0.02, 0.05, d - 0.02, 0.015), M(PAL.floor), 0, 0, 0);
    // corner posts (green)
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, new THREE.BoxGeometry(0.032, H + 0.01, 0.032), frameMat, s[0] * (w / 2 - 0.025), 0.05, s[1] * (d / 2 - 0.025), 0, true, false);
    });
    // top rails (green)
    put(g, rboxGeo(w, 0.028, 0.028, 0.009), railMat, 0, H + 0.02, -(d / 2 - 0.025));
    put(g, rboxGeo(w, 0.028, 0.028, 0.009), railMat, 0, H + 0.02, (d / 2 - 0.025));
    put(g, rboxGeo(0.028, 0.028, d, 0.009), railMat, -(w / 2 - 0.025), H + 0.02, 0);
    put(g, rboxGeo(0.028, 0.028, d, 0.009), railMat, (w / 2 - 0.025), H + 0.02, 0);

    var backZ = (top ? -1 : 1) * (d / 2 - 0.025);
    var frontZ = -backZ;
    // back wall: sandwich panel lower + green mesh upper
    put(g, rboxGeo(w - 0.04, lowH, th, 0.01), pm, 0, 0.05, backZ);
    wallMeshX(g, backZ, -w / 2 + 0.03, w / 2 - 0.03, 0.05 + lowH, meshH, gridMat, 0.105);
    // corridor-side front: green frame + mesh + green door
    put(g, rboxGeo(w - 0.04, 0.075, th, 0.01), pm, 0, 0.05, frontZ);
    wallMeshX(g, frontZ, -w / 2 + 0.03, w / 2 - 0.03, 0.125, H - 0.085, gridMat, 0.105);
    if (!opts.noDoor) {
      // 복도 쪽 앞면 가운데: 초록 메시 펜스 문 (견사 칸 문은 전부 메시 문)
      var dw = Math.min(0.26, w * 0.48), dh = H - 0.12;
      addMeshDoor(g, 0, 0.10, frontZ + (top ? 0.018 : -0.018), top ? 0 : Math.PI, dw, dh, { tag: 'kennel:' + (c.id || '') });
    }
    // side partitions: panel lower + mesh upper
    [-1, 1].forEach(function(s){
      var x = s * (w / 2 - 0.025);
      put(g, rboxGeo(th, lowH, d - 0.04, 0.01), pm, x, 0.05, 0);
      wallMeshZ(g, x, -d / 2 + 0.03, d / 2 - 0.03, 0.05 + lowH, meshH, gridMat, 0.105);
    });
    g.userData.ken = { id: c.id, d: d, front: frontZ };   // 5차 패치: 견사 시점에서 앞 펜스만 옅게
    S.scene.add(g);
    S.objects.cages.push(g);
    return g;
  }
  function buildExtKennelCell(c, opts){
    // 외부 견사(간이견사 1·2 / 외부 2·3칸) — 검은 메시 펜스 칸 (낮은 흰 커브 + 메시 4면) · 문은 칸마다 지정 벽면에
    opts = opts || {};
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    var w = wl(c.w), d = wl(c.d);
    var H = opts.h || EXT_H;                      // 0.85 wu (24 px) — 도면 실측 펜스 높이
    var curb = 0.12;                              // 낮은 흰 커브 (도면 비례)
    var meshCol = '#6f7d8c', frameCol = '#5f6c7a';
    var gridMat = meshFenceMat(meshCol, '#9fb0c0');
    var postGeo = new THREE.BoxGeometry(0.036, H, 0.036);
    var postMat = M(frameCol);
    put(g, rboxGeo(w - 0.02, 0.05, d - 0.02, 0.015), M('#f3f1ea'), 0, 0, 0);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, postGeo, postMat, s[0] * (w / 2 - 0.03), 0, s[1] * (d / 2 - 0.03));
    });
    put(g, rboxGeo(w, 0.03, 0.03, 0.008), postMat, 0, H - 0.03, -(d / 2 - 0.03));
    put(g, rboxGeo(w, 0.03, 0.03, 0.008), postMat, 0, H - 0.03, (d / 2 - 0.03));
    put(g, rboxGeo(0.03, 0.03, d, 0.008), postMat, -(w / 2 - 0.03), H - 0.03, 0);
    put(g, rboxGeo(0.03, 0.03, d, 0.008), postMat, (w / 2 - 0.03), H - 0.03, 0);
    // 낮은 흰 커브 + 메시 4면
    put(g, rboxGeo(w - 0.06, curb, 0.026, 0.008), M('#eef0ec'), 0, 0.05, -(d / 2 - 0.03));
    put(g, rboxGeo(w - 0.06, curb, 0.026, 0.008), M('#eef0ec'), 0, 0.05, (d / 2 - 0.03));
    put(g, rboxGeo(0.026, curb, d - 0.06, 0.008), M('#eef0ec'), -(w / 2 - 0.03), 0.05, 0);
    put(g, rboxGeo(0.026, curb, d - 0.06, 0.008), M('#eef0ec'), (w / 2 - 0.03), 0.05, 0);
    addMeshPanel(g, 0, 0.05 + curb, -(d / 2 - 0.03), w - 0.06, H - curb - 0.08, 0, gridMat, 0.1);
    addMeshPanel(g, 0, 0.05 + curb, (d / 2 - 0.03), w - 0.06, H - curb - 0.08, 0, gridMat, 0.1);
    addMeshPanel(g, -(w / 2 - 0.03), 0.05 + curb, 0, d - 0.06, H - curb - 0.08, Math.PI / 2, gridMat, 0.1);
    addMeshPanel(g, (w / 2 - 0.03), 0.05 + curb, 0, d - 0.06, H - curb - 0.08, Math.PI / 2, gridMat, 0.1);
    // 검정(진한) 메시 펜스 문 — 닫힌 상태 (벽면: 'n' 북쪽 -v / 'w' 서쪽(운동장 쪽) -u)
    var door = opts.door || { wall: 'n', pos: 0, w: Math.min(0.30, w * 0.5) };
    var dh = H - 0.13, dw = door.w;
    var dopt = { frame: '#3e4856', rail: '#48535f', mesh: '#3f4a58', hi: '#8ea0b4', knob: '#c9ced4', tag: 'kennel:' + (c.id || '') };
    if (door.wall === 'w') {
      addMeshDoor(g, -(w / 2 - 0.03) - 0.012, 0.115, door.pos, -Math.PI / 2, dw, dh, dopt);
    } else {
      addMeshDoor(g, door.pos, 0.115, -(d / 2 - 0.03) - 0.016, Math.PI, dw, dh, dopt);
    }
    S.scene.add(g);
    S.objects.cages.push(g);
    return g;
  }
  function buildCorridor(c){
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    put(g, rboxGeo(wl(c.w), 0.04, wl(c.d), 0.02), M(PAL.corridor), 0, 0.012, 0, 0, false, true);
    S.scene.add(g);
  }
  // 창고 (샌드위치 판넬 4면 + 나무 문) — 도면 문 방향: 사료창고·wh-r1 남쪽(+V), wh-l1·wh-l2 복도(+V/−V)
  function buildWarehouseRoom(x, z, w, d, ry, doorSide){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    var H = WH_H, th = 0.055;                    // 1.16 wu (31 px) 판넬 방 — v2.5 도면 실측
    var pm = panelMat();
    put(g, rboxGeo(w + 0.02, 0.05, d + 0.02, 0.02), M(PAL.slab), 0, 0, 0);
    var dw = Math.min(0.42, w * 0.66), dh = DOOR_WH;
    // doorSide: '+z' | '-z' | '+x' | '-x'
    var holesX = [], holesZ = [];
    if (doorSide === '+z' || doorSide === '-z') holesX.push({ x: 0, hw: dw / 2 + 0.02, h: dh + 0.04 });
    if (doorSide === '+x' || doorSide === '-x') holesZ.push({ z: 0, hw: dw / 2 + 0.02, h: dh + 0.04 });
    wallX(g, -(d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, doorSide === '-z' ? holesX : []);
    wallX(g, (d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, doorSide === '+z' ? holesX : []);
    wallZ(g, -(w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, doorSide === '-x' ? holesZ : []);
    wallZ(g, (w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, doorSide === '+x' ? holesZ : []);
    if (doorSide === '+z') addDoor(g, 0, 0.05, d / 2 - th / 2, 0, dw, dh, { tag: 'wh' });
    if (doorSide === '-z') addDoor(g, 0, 0.05, -(d / 2 - th / 2), Math.PI, dw, dh, { tag: 'wh' });
    if (doorSide === '+x') addDoor(g, w / 2 - th / 2, 0.05, 0, Math.PI / 2, dw, dh, { tag: 'wh' });
    if (doorSide === '-x') addDoor(g, -(w / 2 - th / 2), 0.05, 0, -Math.PI / 2, dw, dh, { tag: 'wh' });
    S.scene.add(g);
    return g;
  }
  // 큰 방 (우측견사 맨 아래 오른쪽 R-B11 + R-B12) — 4면 샌드위치 판넬 + 가운데 검은 메쉬 펜스 1겹(+문)
  //   v2.1: 검은 메시 문을 북쪽 벽면 쪽으로 치우침 (실측 kUV v 0.26..0.50 → local z −0.30..−0.05, 중심 z −0.14)
  function buildBigRoom(x, z, w, d, ry){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    var H = BIGROOM_H, th = 0.06;                // 1.20 wu (34 px) 판넬 방 — v2.5 도면 실측
    var pm = panelMat();
    put(g, rboxGeo(w + 0.03, 0.05, d + 0.03, 0.02), M(PAL.floor), 0, 0, 0);
    var dw = 0.44, dh = DOOR_WH;
    // north wall (-Z): 서쪽 절반(R-B11)에만 나무 문 1개 — 끝방(R-B12)은 창고 쪽 문 없음(검은 메시 펜스 문으로 출입)
    var holes = [{ x: -w / 4, hw: dw / 2 + 0.02, h: dh + 0.04 }];
    wallX(g, -(d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, holes);       // north
    // v3.2: 남쪽 외벽에 빨간 단창 개구부 (동쪽 절반 R-B12 중앙 x=w/4 · 창턱 0.39 · 높이 0.36)
    wallX(g, (d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, [{ x: w / 4, hw: 0.20, yb: 0.39, h: 0.36 }]);   // south
    wallZ(g, -(w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, []);           // west
    wallZ(g, (w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, []);            // east
    addDoor(g, -w / 4, 0.05, -(d / 2 - th / 2), Math.PI, dw, dh, { tag: 'room:R-B11' });
    g.userData.ken = { id: 'R-B11', d: d, front: -(d / 2 - th / 2) };
    // middle divider: black mesh fence 1겹 (+ 검은 메시 문 — 북쪽 벽면 쪽 치우친 위치)
    var blk = meshFenceMat(PAL.blackMesh, '#5a6377');
    var fH = KEN_H, fTh = 0.035;
    var fMat = M(PAL.blackFrame);
    var fz0 = -(d / 2 - th), fz1 = (d / 2 - th);
    var fDoorW = 0.34, fDoorH = DOOR_MESH, zc = -0.14;
    put(g, rboxGeo(fTh, 0.05, fz1 - fz0, 0.012), fMat, 0, 0.05, 0);
    wallMeshZ(g, 0, fz0, zc - fDoorW / 2, 0.10, fH - 0.05, blk, 0.095);
    wallMeshZ(g, 0, zc + fDoorW / 2, fz1, 0.10, fH - 0.05, blk, 0.095);
    wallMeshZ(g, 0, zc - fDoorW / 2, zc + fDoorW / 2, 0.05 + fDoorH + 0.035, fH - 0.05 - fDoorH - 0.035, blk, 0.095);
    // door frame (black)
    [-1, 1].forEach(function(s){
      put(g, rboxGeo(0.034, fDoorH + 0.02, 0.034, 0.008), fMat, 0, 0.07, zc + s * (fDoorW / 2));
    });
    put(g, rboxGeo(0.034, 0.034, fDoorW + 0.04, 0.008), fMat, 0, 0.07 + fDoorH, zc);
    // door leaf (slightly ajar)
    var dg = new THREE.Group();
    dg.position.set(0, 0.07, zc - fDoorW / 2 + 0.02);
    dg.rotation.y = deg(-24);
    addMeshPanel(dg, fDoorW / 2, 0, 0, fDoorW - 0.04, fDoorH - 0.03, 0, blk, 0.095);
    put(dg, rboxGeo(fDoorW, 0.03, 0.03, 0.008), fMat, fDoorW / 2, fDoorH - 0.03, 0);
    put(dg, rboxGeo(fDoorW, 0.03, 0.03, 0.008), fMat, fDoorW / 2, 0, 0);
    g.add(dg);
    registerAutoDoor(g, dg, { autoDir: false, dir: -1, ang: 61, r: 0.70 });   // 2026-12-25: 큰 방 칸막이 메시 문도 자동문 (닫힘 −24° → −85°)
    // v3.2 (창문 도면 2a5c5d34 · 빨간 6): 맨 오른쪽 방(R-B12 = 동쪽 절반 x 0..w/2) 남쪽 외벽에 하얀 샤시 + 투명 유리 단창 1개
    var wRed = 0.40, hRed = 0.36;
    var winG = makeWindowUnit(wRed, hRed, 1);
    winG.position.set(w / 4, 0.05 + 0.39, (d / 2 - th / 2));
    g.add(winG);
    S.objects.windows.push(winG);
    S.scene.add(g);
    S.objects.rooms.push(g);
    return g;
  }
  function buildSinkArea(x, z, w, d, ry){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    // 바닥 슬래브만 (4면 벽 없음)
    put(g, rboxGeo(w + 0.02, 0.05, d + 0.02, 0.02), M(PAL.slab), 0, 0, 0, 0, false, true);
    // ── v3.0 (2026-12-24 item2 · 도안 downloads/diagram_sink_exact.png): 싱크대 구역 판넬 벽 '딱 2개'만 추가 ──
    //   기존 오른쪽 초록색 메쉬 문(d1, u=0.21)·싱크대·수전·검은 아치·다른 벽·견사는 절대 무변경.
    //   ① 앞쪽(남쪽 +Z, 카운터 바로 뒤) 낮은 베이지 샌드위치 판넬 1개 — 왼쪽 옆 견사(L-B14) 저판과 같은 높이 0.28·두께 0.035·같은 panelMat(세로 줄무늬)
    //   ② 오른쪽(동쪽 +X) 칸막이 통 베이지 판넬 벽 1개 — 뒤 사료창고 판넬 벽과 같은 높이 WH_H(1.15 wu)·두께 0.055·같은 panelMat
    (function(){
      var pm = panelMat();
      var thTall = 0.055, thLow = 0.035, lowH = 0.28;
      wallZ(g, w / 2 - thTall / 2, -d / 2, d / 2, 0.05, WH_H, thTall, pm, []);          // ② 오른쪽 통 판넬 벽
      wallX(g, d / 2 - thLow / 2, -w / 2, w / 2, 0.05, lowH, thLow, pm, []);            // ① 앞쪽 낮은 판넬
    })();
    // ---- 싱크대 기구 (v2.1 백업 그대로, 판넬·간판 제외) ----
    var steel = M('#cdd3d8', { roughness: 0.35, metalness: 0.55 });
    var steelD = M('#aab2b9', { roughness: 0.4, metalness: 0.5 });
    var counterW = w - 0.14, counterD = 0.30;
    // v2.6 (2026-12-24 사용자): 싱크대는 구역 아래쪽(남쪽 +Z = 남쪽 비닐하우스 벽 쪽)에 바짝 붙여 배치.
    //   사람은 사료창고 쪽(북쪽 −Z)에 서서 남쪽(+Z)을 보고 설거지 — 수전·조작부는 북쪽(사람 쪽)을 향한다.
    var cz = d / 2 - counterD / 2 - 0.02;  // 카운터 뒤쪽(남쪽) 등선을 슬래브 남쪽 끝에 가깝게
    // legs
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, new THREE.BoxGeometry(0.03, 0.26, 0.03), steelD, s[0] * (counterW / 2 - 0.03), 0.05 + 0.13, cz + s[1] * (counterD / 2 - 0.03));
    });
    // counter top
    put(g, rboxGeo(counterW, 0.05, counterD, 0.015), steel, 0, 0.31, cz);
    // twin basin
    [-0.27, 0.27].forEach(function(bx){
      put(g, rboxGeo(0.36, 0.012, 0.21, 0.008), M('#eef2f5', { roughness: 0.25, metalness: 0.5 }), bx * counterW, 0.356, cz);
      put(g, rboxGeo(0.30, 0.006, 0.16, 0.006), M('#b7c0c8', { roughness: 0.3, metalness: 0.5 }), bx * counterW, 0.362, cz);
    });
    // faucet — 남쪽(등받이) 쪽에 세우고 거위목 꼭지가 북쪽(사람 쪽)으로 넘어와 싱크볼 위로 떨어진다
    var fz = cz + counterD / 2 - 0.05;
    put(g, new THREE.CylinderGeometry(0.014, 0.016, 0.24, 10), steelD, 0, 0.335 + 0.12, fz);
    var spout = new THREE.TorusGeometry(0.075, 0.013, 8, 20, Math.PI);
    var sm = put(g, spout, steelD, 0, 0.575, fz - 0.075, 0, false, false);
    sm.rotation.set(0, -Math.PI / 2, 0);
    put(g, new THREE.CylinderGeometry(0.013, 0.013, 0.07, 8), steelD, 0, 0.54, fz - 0.15);
    // dish rack & soap on the counter
    put(g, rboxGeo(0.20, 0.03, 0.14, 0.01), M('#dfe6ea', { roughness: 0.5 }), -counterW / 2 + 0.14, 0.36, cz + 0.03);
    put(g, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8), M('#f2b6c1', { roughness: 0.7 }), counterW / 2 - 0.10, 0.36, cz - 0.05);
    S.scene.add(g);
    S.objects.sheds.push(g);
    S.objects.sink = g;
    return g;
  }
  // ── v2.7 아치 단면 (실제 보호소 사진 9580·9576 실측) ───────────────────────────
  //   수직 다리: v=±a, y=0..K  →  슈퍼타원 아치: |v/a|^p + |(y-K)/b|^p = 1 (p=1.5, b=0.90a)
  //   phi 0..π : v=-a → 아치 정점(y=K+b) → v=+a
