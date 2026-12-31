/* world3d · js/game/wb-windows.js — 창문 재질·창·밤 실내 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function winSashMat(){ if (!_winSashMat) _winSashMat = new THREE.MeshStandardMaterial({ color: '#fdfcf8', roughness: 0.5, metalness: 0.0 }); return _winSashMat; }
  // 문 2·3번 통유리 전용 — 창 유리보다 살짝 더 또렷하게(투명도 0.42 · 옅은 하늘빛) 보이도록
  function winDoorGlassMat(){
    if (!_winDoorGlassMat){
      _winDoorGlassMat = new THREE.MeshStandardMaterial({
        color: '#d6ecff', transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.0,
        emissive: new THREE.Color('#ffbb62'), emissiveIntensity: 0.08, depthWrite: false, side: THREE.DoubleSide
      });
      regEmis(_winDoorGlassMat, 'win');
    }
    return _winDoorGlassMat;
  }
  function winGlassMat(){
    if (!_winGlassMat){
      _winGlassMat = new THREE.MeshStandardMaterial({
        color: '#e9f5ff', transparent: true, opacity: 0.34, roughness: 0.06, metalness: 0.0,
        emissive: new THREE.Color('#ffbb62'), emissiveIntensity: 0.08, depthWrite: false, side: THREE.DoubleSide
      });
      regEmis(_winGlassMat, 'win');
    }
    return _winGlassMat;
  }
  // 창 1대 — 로컬 X = 벽 방향, Y = 창턱 0, Z = 벽 두께 방향 · w×h 전체 크기 · panes(1=단창, 4=연창)
  function makeWindowUnit(w, h, panes){
    var g = new THREE.Group();
    var sash = winSashMat(), glass = winGlassMat();
    var ft = 0.024, fd = 0.068;   // fd: 판넬 벽 두께 0.055 보다 살짝 두꺼워 양쪽 면에 샤시가 보이게
    put(g, rboxGeo(w, ft, fd, 0.008), sash, 0, h - ft, 0, 0, false, false);                 // 윗틀
    put(g, rboxGeo(w, ft, fd, 0.008), sash, 0, 0, 0, 0, false, false);                       // 아랫틀
    put(g, rboxGeo(ft, h - ft * 2, fd, 0.008), sash, -(w / 2 - ft / 2), ft, 0, 0, false, false);
    put(g, rboxGeo(ft, h - ft * 2, fd, 0.008), sash, (w / 2 - ft / 2), ft, 0, 0, false, false);
    for (var i = 1; i < panes; i++){                                                        // 짝대기(세로)
      var mx = -w / 2 + (w / panes) * i;
      put(g, rboxGeo(ft * 0.8, h - ft * 2, fd * 0.92, 0.006), sash, mx, ft, 0, 0, false, false);
    }
    var gl = new THREE.Mesh(new THREE.PlaneGeometry(w - ft * 2, h - ft * 2), glass);        // 투명 유리 1장
    gl.position.set(0, h / 2, 0);
    gl.renderOrder = 6;
    g.add(gl);
    put(g, rboxGeo(w + 0.05, 0.022, fd + 0.038, 0.008), sash, 0, -0.024, 0, 0, false, false);   // 창턱 선반
    return g;
  }
  function buildWindowPlan(){
    if (!GW) return;
    var wingG = groupAt(S.scene, wx(GW.cx), wz(GW.cy), -GW.ang);   // 사무실동과 같은 로컬 (u=X, v=Z)
    var Y0 = 0.05 + 0.39;                                          // 창턱 0.44
    var R_W = 0.34, R_H = 0.36, P_H = 0.42;
    function addWin(g, u, v, alongU, w, h, panes, tag){
      var unit = makeWindowUnit(w, h, panes);
      unit.position.set(u, Y0, v);
      if (!alongU) unit.rotation.y = Math.PI / 2;
      unit.userData.winTag = tag;
      g.add(unit);
      S.objects.windows.push(unit);
      return unit;
    }
    // 판넬 벽 두께 0.055 → 벽 중심선 (방 경계에서 안쪽 0.0275)
    var KK_N = -0.9203 + 0.0275, KK_S = -0.2435 - 0.0275;      // 꼬물이방 북벽 · 복도 북벽
    var JJ_N = 0.2435 + 0.0275,  JJ_S = 0.9203 - 0.0275;        // 복도 남벽 · 쪼꼬미방 남벽
    var CT_N = -0.9201 + 0.0275, CT_S = 0.9201 - 0.0275;        // 고양이방 북·남벽
    var OF_N = -0.9200 + 0.0275, OF_S = 0.9200 - 0.0275;        // 사무실 북·남벽
    var JJ_E = -1.157 - 0.0275;                                 // 쪼꼬미방 동벽
    // ── 빨간 5 (사무실동 안쪽 벽) ──
    addWin(wingG, -2.282, KK_S, true,  R_W, R_H, 1, 'red');
    addWin(wingG, -2.254, JJ_N, true,  R_W, R_H, 1, 'red');
    addWin(wingG, -1.448, KK_S, true,  R_W, R_H, 1, 'red');
    addWin(wingG, -1.435, JJ_N, true,  R_W, R_H, 1, 'red');
    addWin(wingG, JJ_E, +0.593, false, R_W, R_H, 1, 'red');
    // ── 보라 6 (사무실동 연창 4짝 — 벽 중앙 정렬) ──
    addWin(wingG, -1.827, KK_N, true, 1.04, P_H, 4, 'purple');   // 꼬물이방 북벽 (벽 1.34)
    v52CutObject('jjokomi', addWin(wingG, -1.827, JJ_S, true, 1.04, P_H, 4, 'purple'));   // 쪼꼬미방 남벽 (벽 1.34)
    addWin(wingG, -0.096, CT_N, true, 0.92, P_H, 4, 'purple');   // 고양이방 북벽 (벽 1.19)
    v52CutObject('cat', addWin(wingG, -0.096, CT_S, true, 0.92, P_H, 4, 'purple'));   // 고양이방 남벽 (벽 1.19)
    addWin(wingG, 1.1575, OF_N, true, 1.04, P_H, 4, 'purple');   // 사무실 북벽 (벽 1.315)
    v52CutObject('office', addWin(wingG, 1.1575, OF_S, true, 1.04, P_H, 4, 'purple'));   // 사무실 남벽 (벽 1.315)
    // ── 보라 1 (파란 지붕 창고 북면 · 회색 컨테이너 문 x −0.75..−0.27 오른쪽 옆) ──
    (function(){
      if (!L || !L.shed || !L.shed.rect) return;
      var sr = L.shed.rect;
      var sc = { center: [sr.cx, sr.cy], w: sr.h, d: sr.w, axisU_deg: sr.angle_deg + 90 };
      var sg = groupAt(S.scene, wx(sc.center[0]), wz(sc.center[1]), -deg(sc.axisU_deg));
      var dShed = wl(sc.d);               // 1.0375
      var unit = makeWindowUnit(0.82, 0.32, 4);
      unit.position.set(0.305, 0.05 + 0.21, -(dShed / 2 - 0.025));   // v3.3: 왼쪽 벽 끝(+0.88) ~ 회색 문 왼쪽 가장자리(−0.27) 정중앙
      unit.userData.winTag = 'purple';
      sg.add(unit);
      S.objects.windows.push(unit);
      // 창고 창 앞 바닥 불빛 웅덩이
      var wxg = wx(sc.center[0]) + unit.position.x * Math.cos(deg(sc.axisU_deg)) + (unit.position.z - 0.34) * -Math.sin(deg(sc.axisU_deg));
      var wzg = wz(sc.center[1]) + unit.position.x * Math.sin(deg(sc.axisU_deg)) + (unit.position.z - 0.34) * Math.cos(deg(sc.axisU_deg));
      addPool(wxg, wzg, 0.5, 'win');
    })();
    // ── 밤 바닥 불빛 웅덩이 (운동장 쪽 북벽 큰창 3곳) ──
    [[-1.827, KK_N - 0.36], [-0.096, CT_N - 0.36], [1.1575, OF_N - 0.36]].forEach(function(p){
      var px = wx(GW.cx) + p[0] * GW.ux + p[1] * GW.vx;
      var pz = wz(GW.cy) + p[0] * GW.uy + p[1] * GW.vy;
      addPool(px, pz, 0.6, 'win');
    });
    S.objects.windowPlan = wingG;
  }
  // 창문 불빛 5곳 (V2519 실측 지점 → 호스트 구조물 앞면에 스냅)
  function snapWindowToHost(w, layout){
    var hosts = [];
    (layout.cells || []).forEach(function(c){
      if (!c.pts || c.kind === 'yard' || c.kind === 'corridor') return;
      if (c.kind === 'room' && ['kkomul', 'jjokomi', 'cat', 'office'].indexOf(c.id) < 0) return;
      hosts.push(c);
    });
    (layout.extras || []).forEach(function(x){ hosts.push(x); });
    var best = null, bestM = 6.5;
    hosts.forEach(function(h){
      var a = deg(h.axisU_deg), cu = Math.cos(a), su = Math.sin(a);
      var dx = w.x - h.center[0], dy = w.y - h.center[1];
      var u = dx * cu + dy * su, v = -dx * su + dy * cu;
      var hw = h.w / 2, hd = h.d / 2;
      var margin = Math.max(Math.abs(u) - hw, Math.abs(v) - hd);
      if (margin < bestM) { bestM = margin; best = { h: h, u: u, v: v, hw: hw, hd: hd }; }
    });
    if (!best) return { x: w.x, y: w.y, rotY: 0, host: null };
    var h = best.h;
    var isRoom = (h.kind === 'room' && ['kkomul', 'jjokomi', 'cat', 'office'].indexOf(h.id) >= 0);
    var u = Math.max(-best.hw + 2.6, Math.min(best.hw - 2.6, best.u));
    var v = best.hd + 0.42;
    var mx = h.center[0] + u * Math.cos(deg(h.axisU_deg)) - v * Math.sin(deg(h.axisU_deg));
    var my = h.center[1] + u * Math.sin(deg(h.axisU_deg)) + v * Math.cos(deg(h.axisU_deg));
    return { x: mx, y: my, rotY: -deg(h.axisU_deg), host: h, isRoom: isRoom };
  }
  function buildWindows(lt, layout){
    (lt.windows || []).forEach(function(w){
      // v3.2: 사무실동 창(win4·win5)은 실측 창문 계획(buildWindowPlan — 빨간 5·보라 6)으로 대체
      if (w.key === 'win4' || w.key === 'win5') return;
      var snap = snapWindowToHost(w, layout);
      var x = wx(snap.x), z = wz(snap.y);
      var cy = 0.55;                          // v2.5: 방 벽(1.05 wu) 안쪽 창 높이
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = snap.rotY;
      var frame = M('#f7f1e2');
      var glass = regEmis(new THREE.MeshStandardMaterial({
        color: '#ffeab4', emissive: new THREE.Color('#ffbd60'), emissiveIntensity: 0.08, roughness: 0.5, metalness: 0
      }), 'win');
      put(g, rboxGeo(0.30, 0.26, 0.03, 0.012), frame, 0, cy - 0.02, 0, 0, false, false);
      put(g, rboxGeo(0.24, 0.20, 0.024, 0.01), glass, 0, cy - 0.015, 0.012, 0, false, false);
      put(g, rboxGeo(0.016, 0.20, 0.018, 0.005), frame, 0, cy - 0.015, 0.026, 0, false, false);
      put(g, rboxGeo(0.24, 0.016, 0.018, 0.005), frame, 0, cy - 0.015, 0.026, 0, false, false);
      var pl = new THREE.PointLight(0xffc070, 0, 2.2, 2.0);
      pl.position.set(0, cy, 0.26);
      g.add(pl);
      regPoint(pl, 'win');
      addPool(x, z + 0.12, Math.min(w.r / CO.ws, 0.5), 'win');
      S.scene.add(g);
      S.objects.windows.push(g);
    });
  }
  // v3.0 (2026-12-24 item8 · 사용자 '동숲 느낌!'): 밤 모드에 모든 실내 공간(사무실동 방들·좌/우 견사동 안·사료창고·싱크대 구역·대형방 등)이
  //   v3.0 item8 (2026-12-24 18:05 사용자 추가 지시 '동숲 느낌!' — 형광등이 은은하게 켜진 느낌):
  //   형광등이 은은하게 켜진 것처럼 보이도록 — 방마다 무거운 PointLight 를 달지 않고(드로우콜 0 추가),
  //   공용 실내 재질(바닥 slab/floor/corridor + 샌드위치 판넬 내벽 panelMat)의 밤 emissive 만 따뜻한 아이보리색으로 올린다.
