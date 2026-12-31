/* world3d · js/game/wb-walls.js — 벽·유리문·문 만들기 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function wallX(parent, z, x0, x1, y0, h, th, mat, holes, cast){
    // wall running along X at local z ; holes: [{x, hw, h, yb?}] (yb 있으면 창처럼 바닥 위로 띄운 개구부)
    holes = (holes || []).filter(function(o){ return o.x + o.hw > x0 + 0.01 && o.x - o.hw < x1 - 0.01; })
      .sort(function(a, b){ return a.x - b.x; });
    var s = x0;
    var r = Math.min(0.012, th * 0.3);
    holes.forEach(function(o){
      var a = Math.max(x0, o.x - o.hw), b = Math.min(x1, o.x + o.hw);
      var yb = o.yb || 0;
      if (a - s > 0.004) put(parent, rboxGeo(a - s, h, th, r), mat, (s + a) / 2, y0, z, 0, cast !== false, true);
      if (yb > 0.006) put(parent, rboxGeo(b - a, yb, th, r), mat, (a + b) / 2, y0, z, 0, cast !== false, true);
      if (h - yb - o.h > 0.008) put(parent, rboxGeo(b - a, h - yb - o.h, th, r), mat, (a + b) / 2, y0 + yb + o.h, z, 0, cast !== false, true);
      s = b;
    });
    if (x1 - s > 0.004) put(parent, rboxGeo(x1 - s, h, th, r), mat, (s + x1) / 2, y0, z, 0, cast !== false, true);
  }
  function wallZ(parent, x, z0, z1, y0, h, th, mat, holes, cast){
    // wall running along Z at local x ; holes: [{z, hw, h, yb?}]
    holes = (holes || []).filter(function(o){ return o.z + o.hw > z0 + 0.01 && o.z - o.hw < z1 - 0.01; })
      .sort(function(a, b){ return a.z - b.z; });
    var s = z0;
    var r = Math.min(0.012, th * 0.3);
    holes.forEach(function(o){
      var a = Math.max(z0, o.z - o.hw), b = Math.min(z1, o.z + o.hw);
      var yb = o.yb || 0;
      if (a - s > 0.004) put(parent, rboxGeo(a - s, h, th, r), mat, x, y0, (s + a) / 2, -Math.PI / 2, cast !== false, true);
      if (yb > 0.006) put(parent, rboxGeo(b - a, yb, th, r), mat, x, y0, (a + b) / 2, -Math.PI / 2, cast !== false, true);
      if (h - yb - o.h > 0.008) put(parent, rboxGeo(b - a, h - yb - o.h, th, r), mat, x, y0 + yb + o.h, (a + b) / 2, -Math.PI / 2, cast !== false, true);
      s = b;
    });
    if (z1 - s > 0.004) put(parent, rboxGeo(z1 - s, h, th, r), mat, x, y0, (s + z1) / 2, -Math.PI / 2, cast !== false, true);
  }
  function wallMeshX(parent, z, x0, x1, y0, h, mat, cell){
    var w = x1 - x0;
    if (w < 0.02) return;
    addMeshPanel(parent, (x0 + x1) / 2, y0, z, w, h, 0, mat, cell || 0.11);
  }
  function wallMeshZ(parent, x, z0, z1, y0, h, mat, cell){
    var w = z1 - z0;
    if (w < 0.02) return;
    addMeshPanel(parent, x, y0, (z0 + z1) / 2, w, h, Math.PI / 2, mat, cell || 0.11);
  }
  // v3.2 (2026-12-24 · 문 번호 v2):
  //   style 'glassSash'      = 문 2번(고양이방 문) — 테두리만 하얀색 플라스틱 샤시 + 안쪽 전체가 다 통유리 (문틀·크기는 기존 그대로)
  //   style 'glassFrameless' = 문 3번(사무실→화장실 칸 문) — 테두리 없는 완전 통유리(프레임리스) + 최소 손잡이만
  function addGlassDoor(parent, x, y0, z, ry, w, h, style, opts){
    var g = new THREE.Group();
    g.position.set(x, y0, z);
    g.rotation.y = ry || 0;
    parent.add(g);
    var glass = winDoorGlassMat();
    var sash = winSashMat();
    var gold = M('#e8c572', { roughness: 0.4, metalness: 0.3 });
    var steel = M('#cfd6dc', { roughness: 0.35, metalness: 0.5 });
    var leaf = new THREE.Group();
    leaf.position.set(-w / 2, 0, 0);
    g.add(leaf);
    var ox = w / 2;
    if (style === 'glassFrameless'){
      // 문 3번 — 프레임리스 통유리: 문틀·문짝 테두리 없이 유리판 한 장 + 최소 손잡이(가느다란 세로 막대)만
      var pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.012, h - 0.02, 0.016), glass);
      pane.position.set(ox, 0.012 + (h - 0.02) / 2, 0);
      pane.renderOrder = 6;
      leaf.add(pane);
      // 상·하단 최소 유리 클램프 2개 (경첩·고정 — 얇은 금속 조각)
      put(leaf, rboxGeo(0.05, 0.028, 0.028, 0.006), steel, ox, h - 0.03, 0, 0, false, false);
      put(leaf, rboxGeo(0.05, 0.022, 0.028, 0.006), steel, ox, 0.006, 0, 0, false, false);
      // 최소 손잡이 — 가느다란 세로 막대 (문 양쪽 면)
      [-1, 1].forEach(function(s){
        put(leaf, new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), gold, ox + w * 0.30, h * 0.50, s * 0.034, 0, false, false);
        put(leaf, new THREE.CylinderGeometry(0.007, 0.007, 0.030, 8), gold, ox + w * 0.30, h * 0.56, s * 0.018, 0, false, false);
        put(leaf, new THREE.CylinderGeometry(0.007, 0.007, 0.030, 8), gold, ox + w * 0.30, h * 0.44, s * 0.018, 0, false, false);
      });
      registerAutoDoor(g, leaf, opts || {});
      return g;
    }
    // 문 2번 — 테두리만 하얀색 플라스틱 샤시 + 안쪽 전체 통유리
    var ft = 0.05;                     // 샤시 테두리 폭
    // 문틀(입구 둘레 흰 트림 — 다른 문과 같은 방식) — 고정
    put(g, rboxGeo(0.034, h + 0.03, 0.062, 0.01), sash, -(w / 2 + 0.017), 0, 0, 0, false, false);
    put(g, rboxGeo(0.034, h + 0.03, 0.062, 0.01), sash, (w / 2 + 0.017), 0, 0, 0, false, false);
    put(g, rboxGeo(w + 0.068, 0.034, 0.062, 0.01), sash, 0, h + 0.008, 0, 0, false, false);
    // 문짝 샤시 테두리 (좌·우 스타일 + 위·아래 레일) — leaf
    put(leaf, rboxGeo(ft, h - 0.02, 0.046, 0.01), sash, ox - (w / 2 - ft / 2), 0.012, 0, 0, false, false);
    put(leaf, rboxGeo(ft, h - 0.02, 0.046, 0.01), sash, ox + (w / 2 - ft / 2), 0.012, 0, 0, false, false);
    put(leaf, rboxGeo(w - ft * 2, ft, 0.046, 0.01), sash, ox, h - ft, 0, 0, false, false);
    put(leaf, rboxGeo(w - ft * 2, ft * 1.4, 0.046, 0.01), sash, ox, 0.012, 0, 0, false, false);
    // 안쪽 전체 통유리 1장
    var gw = w - ft * 2, gh = h - ft * 2.4;
    var gl = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, 0.014), glass);
    gl.position.set(ox, 0.012 + ft * 1.4 + gh / 2, 0);
    gl.renderOrder = 6;
    leaf.add(gl);
    // 손잡이 (기존 문과 같은 금색 구)
    put(leaf, new THREE.SphereGeometry(0.016, 10, 8), gold, ox + w * 0.30, h * 0.46, 0.03, 0, false, false);
    registerAutoDoor(g, leaf, opts || {});
    return g;
  }
  function addDoor(parent, x, y0, z, ry, w, h, opts){
    opts = (opts && typeof opts === 'object') ? opts : {};   // buildPanelRoom 은 style 문자열을 7번째 인자로 넘긴다
    var g = new THREE.Group();
    g.position.set(x, y0, z);
    g.rotation.y = ry || 0;
    parent.add(g);
    var frame = M(opts.frame || '#f3ebd8');
    var leafMat = doorMat();
    var fTh = 0.062;
    // jambs + lintel (both sides visible) — 고정
    put(g, rboxGeo(0.034, h + 0.03, fTh, 0.01), frame, -(w / 2 + 0.017), 0, 0);
    put(g, rboxGeo(0.034, h + 0.03, fTh, 0.01), frame, (w / 2 + 0.017), 0, 0);
    put(g, rboxGeo(w + 0.068, 0.034, fTh, 0.01), frame, 0, h + 0.008, 0);
    // leaf — 경첩(x=-w/2) 기준 자동문
    var leaf = new THREE.Group();
    leaf.position.set(-w / 2, 0, 0);
    g.add(leaf);
    var ox = w / 2;
    put(leaf, rboxGeo(w, h, 0.026, 0.008), leafMat, ox, 0.008, 0.006, 0, true, true);
    // knob (gold)
    put(leaf, new THREE.SphereGeometry(0.016, 10, 8), M('#e8c572', { roughness: 0.4, metalness: 0.3 }), ox + w * 0.30, h * 0.46, 0.03, 0, false, false);
    registerAutoDoor(g, leaf, opts);
    return g;
  }
