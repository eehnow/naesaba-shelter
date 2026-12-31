/* world3d · js/game/wb-arch.js — 아치 지붕·견사 전체 배치 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function archProfilePts(a, K, b, p, seg){
    seg = seg || 72;
    var pts = [];
    pts.push([-a, 0]);
    pts.push([-a, K]);
    for (var i = 1; i < seg; i++){
      var phi = Math.PI * i / seg;
      var c = Math.cos(phi), s = Math.sin(phi);
      var v = -a * (c >= 0 ? 1 : -1) * Math.pow(Math.abs(c), 2 / p);
      var y = K + b * Math.pow(Math.abs(s), 2 / p);
      pts.push([v, y]);
    }
    pts.push([a, K]);
    pts.push([a, 0]);
    return pts;
  }
  // 통짜 비닐 지붕 — (다리 + 슈퍼타원 아치) 단면을 u 방향으로 압출한 열린 곡면 (u0..u1)
  function hoopRoofGeo(a, K, b, p, u0, u1, seg){
    var pts = archProfilePts(a, K, b, p, seg);
    var pos = [], idx = [], n = pts.length;
    for (var i = 0; i < n; i++){
      pos.push(u0, pts[i][1], pts[i][0], u1, pts[i][1], pts[i][0]);
      if (i < n - 1){ var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  // 아치 파이프 중심선 — 왼쪽 다리 → 슈퍼타원 아치 → 오른쪽 다리 (x=0, y=높이, z=v)
  function makeArchCurve(a, K, b, p){
    var path = new THREE.CurvePath();
    path.add(new THREE.LineCurve3(new THREE.Vector3(0, 0, -a), new THREE.Vector3(0, K, -a)));
    class ArchTop extends THREE.Curve {
      getPoint(t, target){
        target = target || new THREE.Vector3();
        var phi = Math.PI * t;
        var c = Math.cos(phi), s = Math.sin(phi);
        var v = -a * (c >= 0 ? 1 : -1) * Math.pow(Math.abs(c), 2 / p);
        var y = K + b * Math.pow(Math.abs(s), 2 / p);
        return target.set(0, y, v);
      }
    }
    path.add(new ArchTop());
    path.add(new THREE.LineCurve3(new THREE.Vector3(0, K, a), new THREE.Vector3(0, 0, a)));
    return path;
  }
  // 공통 비닐하우스 골조 — v2.7: 실제 사진 실측 단면(수직 다리 + 슈퍼타원 아치 p=1.5, b=0.90a).
  //   무릎벽(샌드위치 판넬) 없음 — 아치 다리가 지면(gl)에서 시작, 통짜 반투명 비닐 지붕 + 짙은 회색 아치 프레임.
  //   아치 위치(archU)·개수·폭(HV)은 실측 그대로. opts: { HV, archU:[u...], gl, p, K, b }
  function buildHoopShell(parent, o){
    var HV = o.HV, gl = (o.gl != null ? o.gl : 0.05);
    var P = (o.p != null ? o.p : GH_ARCH_P);
    var K = (o.K != null ? o.K : (GH_ARCH_BASE + GH_ARCH_LEGK * HV - gl));   // 수직 다리(스프링) 로컬 높이
    var b = (o.b != null ? o.b : GH_ARCH_BRATIO * HV);                        // 아치 높이
    var uArr = o.archU || [];
    var uMin = Math.min.apply(null, uArr), uMax = Math.max.apply(null, uArr);
    // 통짜 배럴 비닐 지붕 (은은한 반투명 — 내부 메시 펜스·칸이 비쳐 보이게)
    var roofGeo = hoopRoofGeo(HV + 0.02, K, b, P, uMin - 0.05, uMax + 0.05, 72);
    roofGeo.translate(0, gl, 0);
    var roof = new THREE.Mesh(roofGeo, vinylRoofMat(GH_ROOF_OPACITY));
    roof.renderOrder = 3; roof.castShadow = false; roof.receiveShadow = false;
    parent.add(roof);
    // v3.5 (2026-12-25 지시): 비닐하우스(좌/우 견사동·사무실동) 지붕 위 겨울 눈 전면 제거 —
    //   투명 비닐 너머로 보여야 하는 지붕이라 불투명한 곳(사무실·창고·바닥·나무)에만 눈을 남긴다.
    // 아치 프레임 — 다리 + 아치 파이프(반지름 0.024)
    var archCurve = makeArchCurve(HV + 0.022, K, b, P);
    var archGeo = new THREE.TubeGeometry(archCurve, 120, 0.024, 6, false);
    uArr.forEach(function(hx){
      var v52am = put(parent, archGeo, M(PAL.arch), hx, gl, 0, 0, false, false);
      if (typeof V52ARCH !== 'undefined') V52ARCH.push({ mesh: v52am, x: hx, parent: parent });   // v52: 방 안을 지나는 아치 파이프 페이드용
    });
  }
  function buildKennels(layout){
    initKennelBlock(layout);
    // ---------- 통짜 비닐하우스 1동 (좌+우 견사 전체 · 싱크대까지 한 지붕) ----------
    var blk = groupAt(S.scene, wx(KB.cx), wz(KB.cy), -KB.ang);
    var HU = KB.halfU, HV = KB.halfV;
    // floor slab
    put(blk, rboxGeo(HU * 2 + 0.06, 0.045, HV * 2 + 0.06, 0.03), M(PAL.slab), 0, 0.006, 0, 0, false, true);
    // 비닐하우스 껍데기 (v2.4: 무릎벽 없음 · 지면 아치 6개 + 통짜 반투명 비닐 지붕 — map_3d_v23 실측 그대로)
    buildHoopShell(blk, { HV: HV, archU: KENNEL_ARCH_U });   // v2.7: 실사 실측 단면(다리 + 아치 p=1.5, 정점 2.24 wu)
    try { v37AddWingBulbs(blk, HV, KENNEL_ARCH_U, 'k'); } catch (eBulbK) {}   // v3.8 (#96): 견사동 양 끝 꼭지점 전구 2개

    // ---------- 복도 초록 메시 펜스 문 8개 (실측 kUV 위치) ----------
    //   d5 좌 복도 서쪽 박공 끝 · #4 좌 복도/견사1 경계 · #2 사료창고·싱크대 블록 서쪽 끝
    //   d1 사료창고·싱크대 블록 동쪽 끝 · d2 우 복도 입구(견사 우 1번 앞) · #1 우 복도/12번 경계 · d6 우 복도 동쪽 박공 끝
    //   v3.0 (2026-12-24 item5 · 9670 보라색 표시): 우측 견사동 복도에 빠져 있던 초록 메시 펜스 문 1짝 추가 —
    //     실측 map_3d_v23.webp 에서 복도 가로 막이 문이 찍힌 u=1.205 (d2 실측 0.688 ↔ 코드 0.684 보정 → 1.204 = R-T1/R-T2 방 경계),
    //     크기 0.34 × DOOR_CORR(1.00) · 방향(−π/2) 은 d2 와 동일. 다른 복도 문 7개·다른 건 무변경.
    //   9차 ⑧: 쪽 태그 — 중앙 통로 입구(V49_MID_X → u≈0.41)를 경계로 왼쪽 4짝 = corr:L · 오른쪽 4짝 = corr:R
    //     (사료창고·싱크대 블록 양끝 −0.42 · 0.21 은 중앙 입구에서 '왼쪽으로 갈 때만' 지나는 문이라 L)
    var uMidIn = kUV(V49_MID_X * CO.ws + CO.cx, KB.cy)[0];
    [[-7.733, -Math.PI / 2], [-7.02, -Math.PI / 2], [-0.42, -Math.PI / 2], [0.21, Math.PI / 2], [0.684, -Math.PI / 2], [1.204, -Math.PI / 2], [6.95, Math.PI / 2], [7.733, Math.PI / 2]].forEach(function(cd){
      addMeshDoor(blk, cd[0], 0.05, -0.0135, cd[1], 0.34, DOOR_CORR, { tag: cd[0] < uMidIn ? 'corr:L' : 'corr:R' });   // v2.5: 복도 메시 문 1.00 wu
    });
    // ---------- cells ----------
    var byId = {};
    (layout.cells || []).forEach(function(c){ byId[c.id] = c; });
    var bigA = byId['R-B11'], bigB = byId['R-B12'];
    var skip = { 'R-W': 1, 'R-B11': 1, 'R-B12': 1 };
    (layout.cells || []).forEach(function(c){
      if (c.kind === 'kennel') {
        if (skip[c.id]) return;
        buildKennelCellV2(c);
      } else if (c.kind === 'corridor') {
        buildCorridor(c);
      }
    });
    // R-W 문앞 통로 (창고 ↔ 큰 방 사이 — 오픈 통로)
    if (byId['R-W']) buildCorridor(byId['R-W']);

    // ---------- 큰 방 (R-B11 + R-B12) ----------
    if (bigA && bigB) {
      var uA = kUV(bigA.center[0], bigA.center[1])[0], uB = kUV(bigB.center[0], bigB.center[1])[0];
      var vA = kUV(bigA.center[0], bigA.center[1])[1];
      var uMid = (uA + uB) / 2;
      var wTot = Math.abs(uB - uA) + wl((bigA.w + bigB.w) / 2);
      var pw = kWorld(uMid, vA);
      buildBigRoom(pw[0], pw[1], wTot, wl(bigA.d), -deg(bigA.axisU_deg));
    }

    // ---------- 창고 (extras) + 싱크대 ----------
    (layout.extras || []).forEach(function(x){
      if (x.id === 'v236-wh-sink') {
        buildSinkArea(wx(x.center[0]), wz(x.center[1]), wl(x.w), wl(x.d), -deg(x.axisU_deg));
        return;
      }
      var doorSide = '+z';
      if (x.id === 'v236-wh-l1') doorSide = '+z';
      else if (x.id === 'v236-wh-l2') doorSide = '-z';
      else if (x.id === 'v236-wh-feed') doorSide = '+z';
      else if (x.id === 'v236-wh-r1') doorSide = '+z';
      buildWarehouseRoom(wx(x.center[0]), wz(x.center[1]), wl(x.w), wl(x.d), -deg(x.axisU_deg), doorSide);
    });
  }
