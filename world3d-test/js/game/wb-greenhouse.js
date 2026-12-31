/* world3d · js/game/wb-greenhouse.js — 온실·작은 구조물 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function initGreenhouseWing(layout){
    var vo = layout.outlines.vhOffice;
    var cx = (vo[0][0] + vo[1][0] + vo[2][0] + vo[3][0]) / 4;
    var cy = (vo[0][1] + vo[1][1] + vo[2][1] + vo[3][1]) / 4;
    var ex = [vo[1][0] - vo[0][0], vo[1][1] - vo[0][1]];
    var ey = [vo[3][0] - vo[0][0], vo[3][1] - vo[0][1]];
    var len = Math.hypot(ex[0], ex[1]), wid = Math.hypot(ey[0], ey[1]);
    GW = {
      cx: cx, cy: cy, ang: Math.atan2(ex[1], ex[0]),
      ux: ex[0] / len, uy: ex[1] / len, vx: ey[0] / wid, vy: ey[1] / wid,
      halfU: len / 2 / CO.ws, halfV: wid / 2 / CO.ws
    };
  }
  function gUV(mx, my){
    var dx = mx - GW.cx, dy = my - GW.cy;
    return [ (dx * GW.ux + dy * GW.uy) / CO.ws, (dx * GW.vx + dy * GW.vy) / CO.ws ];
  }
  function gCell(c){ // {u, v, w, d} in greenhouse local world units
    var uv = gUV(c.center[0], c.center[1]);
    return { u: uv[0], v: uv[1], w: wl(c.w), d: wl(c.d) };
  }
  function buildPanelRoom(parent, r, doors){
    // r:{u,v,w,d}  doors:[{side:'n'|'s'|'w'|'e', pos, w, h, holeOnly}]
    var x0 = r.u - r.w / 2, x1 = r.u + r.w / 2, z0 = r.v - r.d / 2, z1 = r.v + r.d / 2;
    var H = r.h || GWH.roomH, th = 0.055;
    var pm = panelMat();
    var v52cutId = r.v52cut || '';
    var v52cutEn = null;   // v52: 카메라 쪽(남쪽 +v) 벽은 방에 들어갔을 때 0.2초 opacity 로 사라진다
    if (v52cutId){ v52cutEn = v52CutMaterial(pm, v52cutId, true); }
    put(parent, rboxGeo(r.w - 0.02, 0.05, r.d - 0.02, 0.015), M(PAL.floor), r.u, 0.006, r.v, 0, false, true);
    var hN = [], hS = [], hW = [], hE = [];
    (doors || []).forEach(function(d){
      var hw = (d.w || GWH.doorW) / 2 + 0.035, h = (d.h || GWH.doorH) + 0.03;
      if (d.side === 's') hS.push({ x: d.pos, hw: hw, h: h });
      if (d.side === 'n') hN.push({ x: d.pos, hw: hw, h: h });
      if (d.side === 'w') hW.push({ z: d.pos, hw: hw, h: h });
      if (d.side === 'e') hE.push({ z: d.pos, hw: hw, h: h });
    });
    // v3.2: 창문 개구부 (벽에 진짜로 뚫어 유리 너머 실내가 보이게) — r.win: [{side, pos, hw, yb, h}]
    (r.win || []).forEach(function(wn){
      var o = { hw: wn.hw, h: wn.h, yb: wn.yb };
      if (wn.side === 's') { o.x = wn.pos; hS.push(o); }
      if (wn.side === 'n') { o.x = wn.pos; hN.push(o); }
      if (wn.side === 'w') { o.z = wn.pos; hW.push(o); }
      if (wn.side === 'e') { o.z = wn.pos; hE.push(o); }
    });
    wallX(parent, z0 + th / 2, x0, x1, 0.05, H, th, pm, hN);          // north (-Z) wall
    var v52nS = parent.children.length;
    wallX(parent, z1 - th / 2, x0, x1, 0.05, H, th, v52cutEn ? v52cutEn.mat : pm, hS);          // south (+Z) wall
    if (v52cutEn){ for (var v52ci = v52nS; v52ci < parent.children.length; v52ci++) v52CutBind(parent.children[v52ci], v52cutEn); }
    wallZ(parent, x0 + th / 2, z0, z1, 0.05, H, th, pm, hW);          // west (-X) wall
    wallZ(parent, x1 - th / 2, z0, z1, 0.05, H, th, pm, hE);          // east (+X) wall
    var dTag = 'room:' + (v52cutId || 'panel');
    (doors || []).forEach(function(d){
      if (d.holeOnly) return;
      var w = d.w || GWH.doorW, h = d.h || GWH.doorH;
      var dO = { tag: dTag };   // v4.20 (87번): 방 문 태그
      // v3.2: d.style 이 있으면 유리문(addGlassDoor) — 문 크기·위치·벽 개구부는 그대로
      if (d.side === 's'){
        var v52dg = d.style ? addGlassDoor(parent, d.pos, 0.05, z1 - th / 2, 0, w, h, d.style, dO) : addDoor(parent, d.pos, 0.05, z1 - th / 2, 0, w, h, dO);
        if (v52cutId) v52CutObject(v52cutId, v52dg);   // 남벽 문(꼬물이방)은 벽과 함께 사라져야 방이 가리지 않는다
      }
      if (d.side === 'n'){ if (d.style) addGlassDoor(parent, d.pos, 0.05, z0 + th / 2, Math.PI, w, h, d.style, dO); else addDoor(parent, d.pos, 0.05, z0 + th / 2, Math.PI, w, h, dO); }
      if (d.side === 'w'){ if (d.style) addGlassDoor(parent, x0 + th / 2, 0.05, d.pos, -Math.PI / 2, w, h, d.style, dO); else addDoor(parent, x0 + th / 2, 0.05, d.pos, -Math.PI / 2, w, h, dO); }
      if (d.side === 'e'){ if (d.style) addGlassDoor(parent, x1 - th / 2, 0.05, d.pos, Math.PI / 2, w, h, d.style, dO); else addDoor(parent, x1 - th / 2, 0.05, d.pos, Math.PI / 2, w, h, dO); }
    });
    // corner posts (protruding slightly)
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(function(p){
      put(parent, rboxGeo(0.075, H + 0.015, 0.075, 0.02), M(PAL.panelD), p[0], 0.05, p[1], 0, false, true);
    });
  }
  // 화장실 칸 (WC stall) — 방 남서쪽 모서리에 붙는 작은 판넬 칸, 북쪽 면 중앙에 개구부
  function buildWcStall(parent, x0, x1, z0, z1, H){
    var th = 0.04, pm = panelMat(), h = H || WC_STALL_H;
    wallZ(parent, x1 - th / 2, z0, z1, 0.05, h, th, pm, []);          // 동쪽 칸막이
    var gapW = 0.16, gx = (x0 + x1) / 2 + 0.02;
    wallX(parent, z0 + th / 2, x0, gx - gapW / 2, 0.05, h, th, pm, []);
    wallX(parent, z0 + th / 2, gx + gapW / 2, x1, 0.05, h, th, pm, []);
    put(parent, rboxGeo(gapW + 0.02, 0.05, th, 0.01), pm, gx, 0.05 + h, z0 + th / 2);
    // 변기 (작은 흰 오브제)
    put(parent, rboxGeo(0.13, 0.20, 0.16, 0.03), M('#fffdf8', { roughness: 0.5 }), (x0 + x1) / 2, 0.05, (z0 + z1) / 2 + 0.04);
    put(parent, rboxGeo(0.15, 0.16, 0.07, 0.02), M('#fffdf8', { roughness: 0.5 }), (x0 + x1) / 2, 0.25, z1 - 0.09);
  }
  // v3.2 (2026-12-24 창문 도면 2a5c5d34 · 주황색 1곳): 사무실동 안쪽 입구 홀(쪼꼬미방–고양이방 사이) 남쪽 벽 앞에 싱크대 1개 추가.
  //   · 기존 사료창고 옆 싱크대(buildSinkArea)와 같은 철제 카운터·쌍 싱크볼·거위목 수전·접시대·비누 — 재질·색감 동일
  //   · 운동장(북쪽, −Z) 방향에서 서서 남쪽(+Z)을 보고 설거지하는 방향: 수전은 남쪽 등받이에 서고 꼭지가 북쪽 사람 쪽으로 넘어온다
  //   · 주황색은 위치 표시일 뿐 — 실제 색은 기존 싱크대와 같은 스테인리스/회백색
  function buildHallSink(parent){
    var g = new THREE.Group();
    g.position.set(-0.937, 0.05, 0.768);   // wing local (u, v): 등받이 판넬이 남쪽 방 경계선 v=0.92 에 맞닿도록
    parent.add(g);
    var steel = M('#cdd3d8', { roughness: 0.35, metalness: 0.55 });
    var steelD = M('#aab2b9', { roughness: 0.4, metalness: 0.5 });
    var counterW = 0.40, counterD = 0.26;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, new THREE.BoxGeometry(0.03, 0.26, 0.03), steelD, s[0] * (counterW / 2 - 0.03), 0.13, s[1] * (counterD / 2 - 0.03));
    });
    put(g, rboxGeo(counterW, 0.05, counterD, 0.015), steel, 0, 0.26, 0);                 // 카운터 상판 (y 0.26..0.31)
    [-0.10, 0.10].forEach(function(bx){                                                   // 쌍 싱크볼
      put(g, rboxGeo(0.16, 0.012, 0.18, 0.008), M('#eef2f5', { roughness: 0.25, metalness: 0.5 }), bx, 0.306, 0);
      put(g, rboxGeo(0.13, 0.006, 0.14, 0.006), M('#b7c0c8', { roughness: 0.3, metalness: 0.5 }), bx, 0.312, 0);
    });
    var fz = counterD / 2 - 0.04;                                                          // 수전 밑동 = 남쪽(+Z) 등받이
    put(g, new THREE.CylinderGeometry(0.014, 0.016, 0.24, 10), steelD, 0, 0.285 + 0.12, fz);
    var spout = new THREE.TorusGeometry(0.075, 0.013, 8, 20, Math.PI);
    var sm = put(g, spout, steelD, 0, 0.525, fz - 0.075, 0, false, false);
    sm.rotation.set(0, -Math.PI / 2, 0);
    put(g, new THREE.CylinderGeometry(0.013, 0.013, 0.07, 8), steelD, 0, 0.49, fz - 0.15);
    put(g, rboxGeo(0.16, 0.03, 0.12, 0.01), M('#dfe6ea', { roughness: 0.5 }), -counterW / 2 + 0.11, 0.31, 0.02);   // 접시대
    put(g, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8), M('#f2b6c1', { roughness: 0.7 }), counterW / 2 - 0.07, 0.31, -0.03);   // 비누
    // 남쪽 낮은 판넬 등받이 0.28 (기존 싱크대 구역의 낮은 판넬과 같은 panelMat)
    put(g, rboxGeo(counterW + 0.02, 0.28, 0.035, 0.008), panelMat(), 0, 0.0, counterD / 2 + 0.022);
    S.objects.hallSink = g;
    return g;
  }
  function buildGreenhouseWing(layout){
    initGreenhouseWing(layout);
    var byId = {};
    (layout.cells || []).forEach(function(c){ byId[c.id] = c; });
    var g = groupAt(S.scene, wx(GW.cx), wz(GW.cy), -GW.ang);
    var HU = GW.halfU, HV = GW.halfV;

    // floor slab
    put(g, rboxGeo(HU * 2 + 0.08, 0.05, HV * 2 + 0.08, 0.03), M(PAL.slab), 0, 0.004, 0, 0, false, true);

    // 껍데기 (v2.4: 무릎벽 없음 · 지면 아치 6개 + 통짜 반투명 비닐 지붕 — map_3d_v23 실측 그대로)
    buildHoopShell(g, { HV: HV, archU: OFFICE_ARCH_U });   // v2.7: 실사 실측 단면(다리 + 아치 p=1.5, 정점 2.20 wu)
    try { v37AddWingBulbs(g, HV, OFFICE_ARCH_U, 'o'); } catch (eBulbO) {}   // v3.8 (#96): 사무실동 양 끝 꼭지점 전구 2개

    // ---------- rooms (2D 벡터 실측) ----------
    //  벽: u=-50(서)·-14(고양이 서)·+10(고양이/사무실)·+36.3(사무실/화장실 칸)·+49.7(동)
    var GL = 0.05;          // 바닥 위 시작
    function dv(mapU){ return mapU / CO.ws; }   // map → world
    // v2.8 (2026-12-24 item2): 문 중앙 정렬 — 각 방의 실측 셀 벽 구간(layout.json cell w/d · gCell) 가로 중앙에 배치
    //   kkomul/jjokomi: 방 벽 u = r.u ± w/2 (실측 1.3398 wu) → 문 중심 u = r.u (이전 -1.90 / -1.945 는 서쪽으로 0.07/0.115 wu 치우침)
    //   cat: 서벽 v = r.v ± d/2 → 문 중심 v = r.v (= 0.0)
    //   office→화장실칸(e) · 화장실칸→동쪽(e): 벽 v = ±0.9201 → 문 중심 v = 0.0 (이전 -0.07)
    //   문 모양·재질(addDoor: 판넬 틀 + 나무 문짝 + 금색 손잡이)은 v2.7 그대로 유지.
    // v3.2 창문 개구부(벽 뚫림): 창턱 0.44(바닥 0.05 위 0.39) · 단창 h 0.36 · 연창 h 0.42
    var WH_YB = 0.39, WH_R = 0.36, WH_P = 0.42;
    if (byId['kkomul']) {
      var r = gCell(byId['kkomul']);
      r.v52cut = 'kkomul';
      r.win = [
        { side: 'n', pos: -1.827, hw: 0.52, yb: WH_YB, h: WH_P },     // 보라 연창 (북벽)
        { side: 's', pos: -2.282, hw: 0.17, yb: WH_YB, h: WH_R },     // 빨간 단창 2개 (복도 벽)
        { side: 's', pos: -1.448, hw: 0.17, yb: WH_YB, h: WH_R }
      ];
      buildPanelRoom(g, r, [{ side: 's', pos: r.u, w: 0.34, h: DOOR_ROOM }]);
    }
    if (byId['jjokomi']) {
      var r2 = gCell(byId['jjokomi']);
      r2.v52cut = 'jjokomi';
      r2.win = [
        { side: 'n', pos: -2.254, hw: 0.17, yb: WH_YB, h: WH_R },     // 빨간 단창 2개 (복도 벽)
        { side: 'n', pos: -1.435, hw: 0.17, yb: WH_YB, h: WH_R },
        { side: 'e', pos: 0.593, hw: 0.17, yb: WH_YB, h: WH_R },      // 빨간 단창 (동벽)
        { side: 's', pos: -1.827, hw: 0.52, yb: WH_YB, h: WH_P }      // 보라 연창 (남벽)
      ];
      buildPanelRoom(g, r2, [{ side: 'n', pos: r2.u, w: 0.34, h: DOOR_ROOM }]);
    }
    if (byId['cat']) {
      var r3 = gCell(byId['cat']);
      r3.v52cut = 'cat';
      r3.win = [
        { side: 'n', pos: -0.096, hw: 0.46, yb: WH_YB, h: WH_P },     // 보라 연창 (북벽)
        { side: 's', pos: -0.096, hw: 0.46, yb: WH_YB, h: WH_P }      // 보라 연창 (남벽)
      ];
      // 고양이방 서벽 문 — 복도 폭(0.487 wu)만큼만 짧게
      // v3.2 (문 번호 v2 · 2번): 테두리만 하얀색 플라스틱 샤시 + 안쪽 전체 통유리 문
      buildPanelRoom(g, r3, [{ side: 'w', pos: r3.v, w: 0.44, h: DOOR_ROOM, style: 'glassSash' }]);
    }
    // 사무실: u +10..+36.3, v -18.4..+18.4
    var officeR = { u: dv(23.15), v: 0, w: dv(26.3), d: dv(36.8), v52cut: 'office' };
    officeR.win = [
      { side: 'n', pos: officeR.u, hw: 0.52, yb: 0.39, h: 0.42 },     // 보라 연창 (북벽)
      { side: 's', pos: officeR.u, hw: 0.52, yb: 0.39, h: 0.42 }      // 보라 연창 (남벽)
    ];
    // v3.2 (문 번호 v2 · 3번): 사무실 → 화장실 칸 문 = 테두리도 없는 완전 통유리(프레임리스) + 최소 손잡이만
    buildPanelRoom(g, officeR, [{ side: 'e', pos: officeR.v, w: 0.34, h: DOOR_WC, style: 'glassFrameless' }]);
    // 화장실 칸: u +36.3..+49.7 — 서벽 칸막이 개구부(문짝은 사무실 쪽) · 동벽 보라색 문(d4) · 바깥 박공 개방 메인 문
    var wcR = { u: dv(43.0), v: 0, w: dv(13.4), d: dv(36.8) };
    // v3.3 (2026-12-24 사용자 스샷 왼쪽 파란 체크): 화장실 칸 동쪽(문 4번) 갈색 문짝 제거 → 문짝 없이 '열린 오픈 통로'로 비워 둔다.
    //   · 벽 개구부(holeOnly 0.50)는 그대로 뚫려 있고, 충돌 경계(gwRect wc 의 gaps e 0.50)도 그대로 → 문 충돌 없음 유지
    buildPanelRoom(g, wcR, [
      { side: 'w', pos: wcR.v, w: 0.34, h: DOOR_WC, holeOnly: true },
      { side: 'e', pos: wcR.v, w: 0.50, h: DOOR_WC, holeOnly: true }
    ]);
    // 화장실 1 칸 (사무실 남서쪽 모서리) · 화장실 2 칸 (화장실 칸 남서쪽 모서리)
    buildWcStall(g, 0.5275, 0.80, 0.64, 0.8925, WC_STALL_H);
    buildWcStall(g, 1.8725, 2.14, 0.58, 0.8925, WC_STALL_H);
    // v2.8 (2026-12-24 item1): 서쪽 복도 입구(① 빨간 표시 구역) — 원래 벽도 문도 없는 '완전히 열린 통로'.
    //   v2.7까지 있던 열린 문짝(comp9, u=-2.43 v=0.035)을 제거해 아무것도 두지 않는다(깨끗이 비움).

    // interior warm lamp
    var pl = new THREE.PointLight(0xffcf94, 0, 5.0, 2.0);
    pl.position.set(0.4, 0.85, 0);   // 방 벽(1.05) 안쪽 천장등
    g.add(pl);
    S.lights['room_office'] = pl;
    regPoint(pl, 'room');            // v3.0(item8): 사무실동 실내등도 밤에 켜지도록 등록(경량 PointLight 1개)

    // corridor floor accent (between kkomul & jjokomi + passage to cat)
    put(g, rboxGeo(1.34, 0.012, 0.487, 0.02), M('#f8f1df'), -1.826, 0.052, 0, 0, false, true);
    buildHallSink(g);   // v3.2: 주황 표시 자리 — 추가 싱크대 1개 (운동장 쪽에서 서서 설거지하는 방향)

    S.objects.rooms.push(g);
    return g;
  }
  function buildSmallStructures(layout){
    (layout.cells || []).forEach(function(c){
      if ((c.kind === 'room' && (c.id === 'gani' || c.id === 'gani2')) || c.kind === 'ext') {
        buildExtKennelCell(c, { door: EXT_DOOR[c.id] });
      }
      if (c.id === 'mungkeu') {
        // v3.1 (2026-12-24 2단계 · V3_NEXT_BATCH ①) 뭉크 집 방향 · 가로세로 원인 고정 —
        //   9618 실제 사진 + 실측 도면(2D/3D 마스터 도면의 초록 사각형 = 뭉크방, layout.json 셀 w(U)·d(V)) 대조:
        //     · 실측 셀: U(가로) 5.684 map = 0.284 wu(0.57 m) · V(세로) 7.848 map = 0.392 wu(0.78 m)
        //       → 긴 변은 V. 도면의 초록 사각형도 긴 변이 V(세로) → 처마·용마루 방향 = '세로(V)'
        //     · 입구는 '운동장 쪽 바라봄' = -V(local -Z) 박공면 (+V 면은 펜스까지 0.27 wu 뿐인 쪽)
        //     · 원인: v2.8 은 박공·용마루를 local X(U) 방향으로 지어 90° 돌아가 있었고(입구도 -X),
        //       긴 변(d)이 지붕 폭이 되어 가로세로가 뒤바뀌어 있었다.
        //   → local X = U(박공 폭 w=0.284) · local Z = V(용마루·처마 길이 d=0.392), 박공면 ±Z, 입구 = -Z, 지붕 경사 = ±X.
        // v3.4 (2026-12-25 · #21) 뭉크(진돗개 흑구)가 들어가기 충분한 크기로 1.7배 확대
        //   · 뒤쪽 벽(+V)은 펜스에 그대로 두고 앞(입구, −V = 운동장 쪽)으로만 커진다 (shift = −V)
        //   · 처마·용마루 방향(Z=V) 유지 · 입구 = −Z 유지
        var MK_SCALE = 1.7;
        var mkA = deg(c.axisU_deg);
        var mkShift = (wl(c.d) * MK_SCALE - wl(c.d)) / 2;   // 중심을 −V 로 mkShift 만큼 (뒷벽 고정)
        var g = new THREE.Group();
        g.position.set(wx(c.center[0]) + Math.sin(mkA) * mkShift, 0, wz(c.center[1]) - Math.cos(mkA) * mkShift);
        g.rotation.y = -deg(c.axisU_deg);          // local X = U, local Z = V
        var w = wl(c.w) * MK_SCALE, d = wl(c.d) * MK_SCALE;   // 0.482 × 0.666 wu (0.96 × 1.33 m)
        var bh = 0.30 * MK_SCALE, rise = 0.235 * MK_SCALE;    // 벽 0.51 + 뾰족 박공 0.40
        var wallMat = greenPlankMat('wall');
        var roofMat = greenPlankMat('roof');
        var trimMat = M('#3f6a3a', { roughness: 0.9, metalness: 0 });

        // ① 회색 플라스틱 팔레트 받침 — 받침 스키드 3줄(세로) + 상판 슬랫 7장
        var palMat = M('#9aa0a3', { roughness: 0.86, metalness: 0 });
        var palD = M('#7f8588', { roughness: 0.86, metalness: 0 });
        [-1, 0, 1].forEach(function(q){ put(g, rboxGeo(0.046, 0.026, d + 0.055, 0.008), palD, q * (w / 2), 0, 0); });
        for (var pi = 0; pi < 7; pi++) {
          var pz = -d / 2 + 0.024 + pi * (d - 0.048) / 6;
          put(g, rboxGeo(w + 0.09, 0.018, 0.038, 0.006), palMat, 0, 0.026, pz);
        }
        var fy = 0.044;                              // 팔레트 상판 위 = 집 바닥

        // ② 초록 목재 가로 널판 벽 4면 + 앞(-Z) 박공면 중앙 사각형 입구
        var thw = 0.02;
        put(g, rboxGeo(w - 0.02, 0.018, d - 0.02, 0.006), M('#6f6a5c'), 0, fy, 0);
        put(g, rboxGeo(w - 0.02, bh, thw, 0.008), wallMat, 0, fy, (d / 2 - thw / 2));                 // 뒤쪽 벽 (+Z, 펜스 쪽)
        put(g, rboxGeo(thw, bh, d - 0.02, 0.008), wallMat, -(w / 2 - thw / 2), fy, 0);                // 옆 벽 (-X)
        put(g, rboxGeo(thw, bh, d - 0.02, 0.008), wallMat, (w / 2 - thw / 2), fy, 0);                 // 옆 벽 (+X)
        var dw = Math.min(0.25, w * 0.50), dh = 0.36;                                                // v3.4 #21: 입구 0.24 × 0.36 wu — 진돗개 몸이 들어가는 폭·높이
        var sideLen = (w - dw) / 2;
        put(g, rboxGeo(sideLen, bh, thw, 0.008), wallMat, -(w + dw) / 4, fy, -(d / 2 - thw / 2));      // 앞벽(-Z) 왼쪽 조각
        put(g, rboxGeo(sideLen, bh, thw, 0.008), wallMat, (w + dw) / 4, fy, -(d / 2 - thw / 2));       // 앞벽(-Z) 오른쪽 조각
        put(g, rboxGeo(dw, bh - dh, thw, 0.008), wallMat, 0, fy + dh, -(d / 2 - thw / 2));            // 입구 상인방
        put(g, rboxGeo(dw - 0.01, dh, 0.012, 0.004), M('#2f2e27', { roughness: 1 }), 0, fy + 0.01, (d / 2 - 0.045)); // 어두운 내부
        put(g, rboxGeo(dw + 0.06, 0.03, 0.05, 0.01), M('#cfc6b0', { roughness: 0.95 }), 0, fy + 0.002, -d / 2 + 0.075); // 입구 앞 깔개

        // ③ 뾰족한 삼각 박공면 (앞 -Z · 뒤 +Z) — 초록 널판 삼각형 (밑변 = 박공 폭 w)
        var gs = new THREE.Shape();
        gs.moveTo(-w / 2 + 0.005, 0); gs.lineTo(w / 2 - 0.005, 0); gs.lineTo(0, rise); gs.closePath();
        var gableMat = new THREE.MeshStandardMaterial({ map: greenPlankMat('wall').map, roughness: 0.94, metalness: 0, side: THREE.DoubleSide });
        [-1, 1].forEach(function(sd){
          var gg = new THREE.ShapeGeometry(gs);
          var gm = new THREE.Mesh(gg, gableMat);
          gm.position.set(0, fy + bh, sd * (d / 2 - thw / 2));
          gm.castShadow = true; gm.receiveShadow = true;
          g.add(gm);
        });

        // ④ 지붕 — 용마루·처마 방향은 Z(V) '세로', 좌우 ±X(U)로 내려가는 뾰족 박공 지붕 (처마 0.045 여유)
        var slopeLen = Math.hypot(w / 2 + 0.045, rise + 0.012);
        var ang = Math.atan2(rise, w / 2 + 0.045);
        [1, -1].forEach(function(sd){
          var sl = put(g, rboxGeo(slopeLen, 0.02, d + 0.085, 0.008), roofMat, sd * (w / 4 + 0.015), fy + bh + rise / 2 - 0.004, 0);
          sl.rotation.z = -sd * ang;
          if (WINTER){   // #9 뭉크 집 지붕 위 눈 판
            var ss = put(g, rboxGeo(slopeLen * 0.92, 0.032, d + 0.06, 0.012), snowMat(), sd * (w / 4 + 0.015), fy + bh + rise / 2 + 0.018, 0, 0, false, false);
            ss.rotation.z = -sd * ang;
          }
        });
        var rd = new THREE.CylinderGeometry(0.02, 0.02, d + 0.10, 10); rd.rotateX(Math.PI / 2);
        put(g, rd, trimMat, 0, fy + bh + rise + 0.004, 0);
        if (WINTER){ var sr = new THREE.CylinderGeometry(0.026, 0.026, d + 0.10, 10); sr.rotateX(Math.PI / 2); put(g, sr, snowMat(), 0, fy + bh + rise + 0.036, 0, 0, false, false); }
        g.userData.mungkeu = { w: w, d: d, bh: bh, rise: rise, dw: dw, dh: dh, scale: MK_SCALE };
        S.scene.add(g);
        S.objects.mungkeu = g;      // v3.4 (#21)
      }
    });
    // 파란 지붕 창고 (둥근 배럴 지붕 — 도면 색감 #a1c8ee)
    if (layout.shed && layout.shed.rect) {
      var sr = layout.shed.rect;
      var sc = {
        center: [sr.cx, sr.cy], w: sr.h, d: sr.w, axisU_deg: sr.angle_deg + 90, label: '창고', id: 'blue-shed'
      };
      buildBlueShed(sc);
    }
  }
