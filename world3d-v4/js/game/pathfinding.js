/* world3d · js/game/pathfinding.js — 충돌·길찾기
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function addColSeg(ax, az, bx, bz, tag){
    if (Math.hypot(bx - ax, bz - az) < 0.02) return;
    COLL.segs.push({ ax: ax, az: az, bx: bx, bz: bz, tag: tag || '' });
  }
  // cxW,czW: world center · aDeg: local X(=U) 축의 도면 각도(axisU_deg) · w(X) x d(Z) world units
  //   opts.sides: 기본 ['n','s','w','e'] · opts.gaps: [{side:'n'|'s'|'w'|'e', pos, w}] (문 틈)
  function addColRectW(cxW, czW, aDeg, w, d, opts, tag){
    opts = opts || {};
    var a = deg(aDeg), ca = Math.cos(a), sa = Math.sin(a);
    function wp(u, v){ return [cxW + u * ca - v * sa, czW + u * sa + v * ca]; }
    var hw = w / 2, hd = d / 2;
    var gaps = opts.gaps || [];
    var sides = opts.sides || ['n', 's', 'w', 'e'];
    function segL(p0, p1){ var A = wp(p0[0], p0[1]), B = wp(p1[0], p1[1]); addColSeg(A[0], A[1], B[0], B[1], tag); }
    function side(sd){
      var lo, hi, mk;
      if (sd === 'n' || sd === 's'){
        lo = -hw; hi = hw;
        mk = function(t0, t1){ var z = (sd === 's') ? hd : -hd; segL([t0, z], [t1, z]); };
      } else {
        lo = -hd; hi = hd;
        mk = function(t0, t1){ var x = (sd === 'e') ? hw : -hw; segL([x, t0], [x, t1]); };
      }
      var gs = gaps.filter(function(g){ return g.side === sd; })
        .map(function(g){ return { c: g.pos, hw: g.w / 2 }; })
        .sort(function(p, q){ return p.c - q.c; });
      var cur = lo;
      for (var i = 0; i < gs.length; i++){
        var g0 = Math.max(lo, gs[i].c - gs[i].hw), g1 = Math.min(hi, gs[i].c + gs[i].hw);
        if (g0 > cur + 0.004) mk(cur, g0);
        if (g1 > cur) cur = g1;
      }
      if (hi > cur + 0.004) mk(cur, hi);
    }
    sides.forEach(side);
    if (opts.door) gaps.forEach(function(g){   // 견사 문틈: 문이 닫혀 있는 동안은 벽 (COLL.segs 와 따로 — 카메라·시선 판정은 그대로)
      var ns = g.side === 'n' || g.side === 's', e = g.side === 's' ? hd : g.side === 'n' ? -hd : g.side === 'e' ? hw : -hw;
      var A = ns ? wp(g.pos - g.w / 2, e) : wp(e, g.pos - g.w / 2), B = ns ? wp(g.pos + g.w / 2, e) : wp(e, g.pos + g.w / 2);
      COLL.doors.push({ ax: A[0], az: A[1], bx: B[0], bz: B[1], tag: opts.door, cx: cxW, cz: czW, ca: ca, sa: sa, hw: hw, hd: hd });
    });
  }
  function v4DoorSolid(s, x, z, R){   // 지금 자리(x,z)에서 이 문틈이 막혀 있나 — 칸 안에 있으면 언제나 나갈 수 있다
    var dx = x - s.cx, dz = z - s.cz, pad = Math.min(R, 0.085) - 0.015;
    if (Math.abs(dx * s.ca + dz * s.sa) <= s.hw + pad && Math.abs(-dx * s.sa + dz * s.ca) <= s.hd + pad) return false;
    return !(typeof v4DoorAllowed === 'function' && v4DoorAllowed(s));   // 산책 갈 아이의 문 · 똥 치우러 여는 문만 통과
  }
  function buildColliders(){
    if (!L) return;
    COLL.segs.length = 0;
    COLL.doors = [];
    var F = L.fence, gi = F.gateIndex;
    for (var i = 0; i < F.polygon.length - 1; i++){
      if (i === gi) continue;   // 대문 통로 — 정문 자동문(GATE.segs)이 닫혔을 때만 막는다
      var a = F.polygon[i], b = F.polygon[i + 1];
      addColSeg(wx(a[0]), wz(a[1]), wx(b[0]), wz(b[1]), 'fence');
    }
    // v4 (#118): 정문은 항상 활짝 열린 그림 — 문 충돌 세그먼트 없음(그냥 걸어 들어간다)
    var byId = {};
    (L.cells || []).forEach(function(c){ byId[c.id] = c; });
    (L.cells || []).forEach(function(c){
      var w, d, gaps;
      if (c.kind === 'kennel'){
        if (c.id === 'R-W' || c.id === 'R-B11' || c.id === 'R-B12') return;
        w = wl(c.w); d = wl(c.d);
        var top = (c.id || '').indexOf('-T') >= 0;
        gaps = [{ side: top ? 's' : 'n', pos: 0, w: Math.max(0.33, Math.min(0.36, w * 0.64)) }];   // v3.4 (#19): 문틈 0.28→0.33 — 문 경첩·프레임에 발밑 반지름이 스칠 여유(±0.075) 확보
        addColRectW(wx(c.center[0]), wz(c.center[1]), c.axisU_deg, w, d, { gaps: gaps, door: 'kennel:' + c.id }, 'kennel ' + c.id);
      } else if (c.kind === 'ext' || c.id === 'gani' || c.id === 'gani2'){
        w = wl(c.w); d = wl(c.d);
        var dc = EXT_DOOR[c.id] || { wall: 'n', pos: 0, w: Math.min(0.30, w * 0.5) };
        gaps = dc.wall === 'w' ? [{ side: 'w', pos: dc.pos, w: dc.w }] : [{ side: 'n', pos: dc.pos, w: dc.w }];
        addColRectW(wx(c.center[0]), wz(c.center[1]), c.axisU_deg, w, d, { gaps: gaps, door: 'kennel:' + c.id }, 'ext ' + c.id);
      } else if (c.kind === 'room'){
        w = wl(c.w); d = wl(c.d);
        if (c.id === 'mungkeu'){
          // v3.4 (#21): 1.7배 확대 + 중심 −V 이동(뒷벽 고정)과 같은 충돌 사각형
          var mkS = 1.7, mkA2 = deg(c.axisU_deg), mkSh = (wl(c.d) * mkS - wl(c.d)) / 2;
          addColRectW(wx(c.center[0]) + Math.sin(mkA2) * mkSh, wz(c.center[1]) - Math.cos(mkA2) * mkSh, c.axisU_deg, wl(c.w) * mkS, wl(c.d) * mkS, {}, 'mungkeu');
        }
        else if (c.id === 'kkomul') addColRectW(wx(c.center[0]), wz(c.center[1]), c.axisU_deg, w, d, { gaps: [{ side: 's', pos: 0, w: 0.34 }] }, 'kkomul');
        else if (c.id === 'jjokomi') addColRectW(wx(c.center[0]), wz(c.center[1]), c.axisU_deg, w, d, { gaps: [{ side: 'n', pos: 0, w: 0.34 }] }, 'jjokomi');
        else if (c.id === 'cat') addColRectW(wx(c.center[0]), wz(c.center[1]), c.axisU_deg, w, d, { gaps: [{ side: 'w', pos: 0, w: 0.44 }] }, 'cat');
      }
    });
    // 사무실동 판넬 방 (office + 화장실 칸) — buildGreenhouseWing 과 같은 GW 로컬 u,v
    if (GW){
      var dv = function(mapU){ return mapU / CO.ws; };
      var gAng = Math.atan2(GW.uy, GW.ux) * 180 / Math.PI;
      var gwRect = function(u, v, w, d, gaps, tag){
        var x = wx(GW.cx) + u * GW.ux + v * GW.vx;
        var z = wz(GW.cy) + u * GW.uy + v * GW.vy;
        addColRectW(x, z, gAng, w, d, { gaps: gaps }, tag);
      };
      gwRect(dv(23.15), 0, dv(26.3), dv(36.8), [{ side: 'e', pos: 0, w: 0.34 }], 'office');
      gwRect(dv(43.0), 0, dv(13.4), dv(36.8), [{ side: 'w', pos: 0, w: 0.34 }, { side: 'e', pos: 0, w: 0.50 }], 'wc');
      // v52: 방 안 변기칸(buildWcStall 2곳) 칸막이 충돌 — 실내를 걸어 다닐 때 변기칸 안으로 들어가지 않게
      var v52gseg = function(u0, v0, u1, v1, tg){
        var A = [wx(GW.cx) + u0 * GW.ux + v0 * GW.vx, wz(GW.cy) + u0 * GW.uy + v0 * GW.vy];
        var B = [wx(GW.cx) + u1 * GW.ux + v1 * GW.vx, wz(GW.cy) + u1 * GW.uy + v1 * GW.vy];
        addColSeg(A[0], A[1], B[0], B[1], tg || 'wcstall');
      };
      [[0.5275, 0.80, 0.64, 0.8925], [1.8725, 2.14, 0.58, 0.8925]].forEach(function(st){
        var sx0 = st[0], sx1 = st[1], sz0 = st[2], sz1 = st[3], gx = (sx0 + sx1) / 2 + 0.02, gw = 0.08;
        v52gseg(sx1, sz0, sx1, sz1);
        v52gseg(sx0, sz0, gx - gw, sz0);
        v52gseg(gx + gw, sz0, sx1, sz0);
      });
      // v4.19 (70번): 실내 큰 가구 슬림 충돌 박스 — 허리 관통 방지 · 문 앞·통로는 0.275 wu(0.55 m) 이상 확보 · 끼임 0
      //   사무실: 책상 · 서벽 책장 · 남쪽 창 아래 긴 의자 / 고양이방: 캣타워 2 / 쪼꼬미·꼬물이방: 침대 2 · 책장
      V52_FURN.forEach(function(f){ gwRect(f[0], f[1], f[2], f[3], [], f[4]); });
    }
    // 창고 4곳 + 싱크대 판넬 2벽
    var WHSIDE = { 'v236-wh-l1': 's', 'v236-wh-l2': 'n', 'v236-wh-feed': 's', 'v236-wh-r1': 's' };
    (L.extras || []).forEach(function(x){
      var w = wl(x.w), d = wl(x.d);
      if (x.id === 'v236-wh-sink'){
        addColRectW(wx(x.center[0]), wz(x.center[1]), x.axisU_deg, w, d, { sides: ['e'] }, 'sink');
        addColRectW(wx(x.center[0]), wz(x.center[1]), x.axisU_deg, w, d, { sides: ['s'] }, 'sinklow');   // 낮은 앞 판넬 (카메라는 무시)
        return;
      }
      var sd = WHSIDE[x.id] || 's';
      addColRectW(wx(x.center[0]), wz(x.center[1]), x.axisU_deg, w, d, { gaps: [{ side: sd, pos: 0, w: Math.min(0.42, w * 0.66) }] }, 'wh ' + x.id);
    });
    // 큰 방 (R-B11 + R-B12) + 가운데 검은 메시 칸막이 문
    var bigA = byId['R-B11'], bigB = byId['R-B12'];
    if (bigA && bigB && KB){
      var uA = kUV(bigA.center[0], bigA.center[1])[0], uB = kUV(bigB.center[0], bigB.center[1])[0];
      var vA = kUV(bigA.center[0], bigA.center[1])[1];
      var uMid = (uA + uB) / 2, wTot = Math.abs(uB - uA) + wl((bigA.w + bigB.w) / 2), dTot = wl(bigA.d);
      var pw = kWorld(uMid, vA);
      var kAng = Math.atan2(KB.uy, KB.ux) * 180 / Math.PI;
      addColRectW(pw[0], pw[1], kAng, wTot, dTot, { gaps: [{ side: 'n', pos: -wTot / 4, w: 0.44 }], door: 'room:R-B11' }, 'bigroom');
      var ka = deg(kAng), kca = Math.cos(ka), ksa = Math.sin(ka);
      var bigPt = function(u, v){ return [pw[0] + u * kca - v * ksa, pw[1] + u * ksa + v * kca]; };
      var zc = -0.14, fz = dTot / 2 - 0.055;
      var m0 = bigPt(0, -fz), m1 = bigPt(0, zc - 0.17); addColSeg(m0[0], m0[1], m1[0], m1[1], 'bigdiv');
      var m2 = bigPt(0, zc + 0.17), m3 = bigPt(0, fz); addColSeg(m2[0], m2[1], m3[0], m3[1], 'bigdiv');
    }
    // 2026-12-25: 파란 지붕 창고 — 내부가 아직 비어 있어 '잠금 유지'(자동문 없음 · 4면 충돌로 출입 불가). 우체통 등 다른 것은 그대로.
    if (L.shed && L.shed.rect){
      var sR = L.shed.rect;
      addColRectW(wx(sR.cx), wz(sR.cy), sR.angle_deg + 90, wl(sR.h), wl(sR.w), {}, 'blueshed');
    }
    // 화단·텃밭 F-01~F-08: 벽이 아니다 (12-29) — 탭하면 안으로 걸어 들어간다. 길찾기는 v4PlotRects 로 '돌아가면 좋은 곳'만 표시 (navBuild 의 NAV.soft)
    // v4.10: 봉선포천(강) — 물 위로 건너가지 못하게 강 둘레 전체를 충돌 벽으로 막는다
    if (L.river && L.river.polygon && L.river.polygon.length > 2){
      var rpv = L.river.polygon;
      for (var ri = 0; ri < rpv.length; ri++){
        var ra = rpv[ri], rb = rpv[(ri + 1) % rpv.length];
        if (Math.hypot(rb[0] - ra[0], rb[1] - ra[1]) < 0.01) continue;
        addColSeg(wx(ra[0]), wz(ra[1]), wx(rb[0]), wz(rb[1]), 'river');
      }
    }
  }
  function collideMove(x, z, nx, nz, R){
    var px = nx, pz = nz;
    var shut = (COLL.doors || []).filter(function(g){ return Math.hypot(g.ax - x, g.az - z) < 1.5 && v4DoorSolid(g, x, z, R); });
    var segs = shut.length ? COLL.segs.concat(shut) : COLL.segs;
    if (typeof GATE !== 'undefined' && GATE.shut) segs = segs.concat(GATE.segs);   // 닫힌 정문
    for (var it = 0; it < 3; it++){
      for (var i = 0; i < segs.length; i++){
        var s = segs[i];
        var dx = s.bx - s.ax, dz = s.bz - s.az;
        var L2 = dx * dx + dz * dz;
        if (L2 < 1e-9) continue;
        var t = ((px - s.ax) * dx + (pz - s.az) * dz) / L2;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        var cx = s.ax + t * dx, cz = s.az + t * dz;
        var ex = px - cx, ez = pz - cz;
        var d2 = ex * ex + ez * ez;
        if (d2 < R * R){
          var d = Math.sqrt(d2);
          if (d < 1e-5){ var l = Math.sqrt(L2); ex = -dz / l; ez = dx / l; }
          else { ex /= d; ez /= d; }
          px = cx + ex * R; pz = cz + ez * R;
        }
      }
      // v3.4 (#17): 소품 원형 충돌 — 관통·흡수 없음
      var cs = COLL.circs;
      for (var ci = 0; ci < cs.length; ci++){
        var c = cs[ci];
        var qx = px - c.x, qz = pz - c.z;
        var min = R + c.r;
        var qd2 = qx * qx + qz * qz;
        if (qd2 < min * min){
          var qd = Math.sqrt(qd2);
          if (qd < 1e-5){ qx = 1; qz = 0; qd = 1; }
          px = c.x + qx / qd * min; pz = c.z + qz / qd * min;
        }
      }
    }
    return window.V4OUT.hold(x, z, px, pz);   // 12-30: 판 끝에서 멈추지 않고 바깥 들판까지
  }
  // v3.4 (#17): 운영자 소품·고정 데코의 원형 충돌 반경을 실측 bbox 로 다시 계산
  function rebuildPropColliders(){
    /* v4 (#118): 소품 원형 충돌 제거 — 강아지·작은 소품·오브제는 전부 통과 */
    COLL.circs.length = 0;
    try { if (typeof V4SOFT !== 'undefined') V4SOFT.dirty = true; } catch (e0) {}   // v4.20 (87번): 큰 후원품 소프트 우회 반경 갱신
    return COLL.circs;
  }
  function pipW(x, z, poly){
    var c = false, n = poly.length;
    for (var i = 0; i < n; i++){
      var x1 = poly[i][0], z1 = poly[i][1], x2 = poly[(i + 1) % n][0], z2 = poly[(i + 1) % n][1];
      if (((z1 > z) !== (z2 > z)) && (x < (x2 - x1) * (z - z1) / (z2 - z1) + x1)) c = !c;
    }
    return c;
  }
  function segCross(ax, az, bx, bz, cx, cz, dx, dz){
    function o(px, pz, qx, qz, rx, rz){ return (qx - px) * (rz - pz) - (qz - pz) * (rx - px); }
    var d1 = o(cx, cz, dx, dz, ax, az), d2 = o(cx, cz, dx, dz, bx, bz);
    var d3 = o(ax, az, bx, bz, cx, cz), d4 = o(ax, az, bx, bz, dx, dz);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }
  function fenceBlocked(ax, az, bx, bz){
    if (!FENCE_POLY) return false;
    var n = FENCE_POLY.length;
    for (var i = 0; i < n; i++){
      if (i === FENCE_GATE_I) continue;
      var p = FENCE_POLY[i], q = FENCE_POLY[(i + 1) % n];
      if (segCross(ax, az, bx, bz, p[0], p[1], q[0], q[1])) return true;
    }
    return false;
  }
  function initFenceRoute(){
    if (!L || !L.fence || !L.fence.polygon) return;
    var F = L.fence;
    FENCE_GATE_I = F.gateIndex;
    var pts = F.polygon.slice(0, F.polygon.length - 1).map(function(p){ return [wx(p[0]), wz(p[1])]; });
    // 닫힘 중복점 제거
    if (pts.length > 1 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.05) pts.pop();
    FENCE_POLY = pts;
    GATE_MID = { x: wx((F.gateA[0] + F.gateB[0]) / 2), z: wz((F.gateA[1] + F.gateB[1]) / 2) };
    var cx = 0, cz = 0;
    pts.forEach(function(p){ cx += p[0]; cz += p[1]; });
    cx /= pts.length; cz /= pts.length;
    FENCE_CORS = pts.map(function(p){
      var dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1;
      return { x: p[0] + dx / l * 0.55, z: p[1] + dz / l * 0.55 };
    });
  }
  function navBuild(){
    if (!CO || !COLL.segs.length) return;
    var cell = NAV.cell;
    NAV.x0 = -CO.W / 2; NAV.z0 = -CO.D / 2;
    NAV.nx = Math.ceil(CO.W / cell); NAV.nz = Math.ceil(CO.D / cell);
    NAV.hw = CO.W / 2 - 0.45; NAV.hd = CO.D / 2 - 0.45;
    var nx = NAV.nx, nz = NAV.nz, blk = new Uint8Array(nx * nz);
    // v4.10: 봉선포천(강) 물셀은 길찾기에서 완전히 막는다
    var RIVW = null;
    try { if (L && L.river && L.river.polygon && L.river.polygon.length > 2) RIVW = L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }); } catch (eRv) {}
    for (var j = 0; j < nz; j++){
      var z = NAV.z0 + (j + 0.5) * cell;
      for (var i = 0; i < nx; i++){
        var x = NAV.x0 + (i + 0.5) * cell;
        if (Math.abs(x) > NAV.hw || Math.abs(z) > NAV.hd) blk[j * nx + i] = 1;
        else if (RIVW && pipW(x, z, RIVW)) blk[j * nx + i] = 1;
      }
    }
    var c = NAV.clear, c2 = c * c;
    for (var s = 0; s < COLL.segs.length; s++){
      var sg = COLL.segs[s];
      // v4.16 (19번): 정문 문짝은 실제 충돌 세그먼트 — 길찾기에도 반영한다 (열린 틈으로만 통과)
      var minx = Math.min(sg.ax, sg.bx) - c, maxx = Math.max(sg.ax, sg.bx) + c;
      var minz = Math.min(sg.az, sg.bz) - c, maxz = Math.max(sg.az, sg.bz) + c;
      var i0 = Math.max(0, Math.floor((minx - NAV.x0) / cell)), i1 = Math.min(nx - 1, Math.floor((maxx - NAV.x0) / cell));
      var j0 = Math.max(0, Math.floor((minz - NAV.z0) / cell)), j1 = Math.min(nz - 1, Math.floor((maxz - NAV.z0) / cell));
      var dx = sg.bx - sg.ax, dz = sg.bz - sg.az, L2 = dx * dx + dz * dz || 1e-9;
      for (var jj = j0; jj <= j1; jj++){
        var cz = NAV.z0 + (jj + 0.5) * cell;
        for (var ii = i0; ii <= i1; ii++){
          var cx = NAV.x0 + (ii + 0.5) * cell;
          var t = ((cx - sg.ax) * dx + (cz - sg.az) * dz) / L2;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          var ex = cx - (sg.ax + t * dx), ez = cz - (sg.az + t * dz);
          if (ex * ex + ez * ez < c2) blk[jj * nx + ii] = 1;
        }
      }
    }
    // v3.4 (#17): 소품 원형 충돌도 A* 격자에 반영
    for (var c3 = 0; c3 < COLL.circs.length; c3++){
      var cc = COLL.circs[c3], rad = cc.r + c;
      var bi0 = Math.max(0, Math.floor((cc.x - rad - NAV.x0) / cell)), bi1 = Math.min(nx - 1, Math.floor((cc.x + rad - NAV.x0) / cell));
      var bj0 = Math.max(0, Math.floor((cc.z - rad - NAV.z0) / cell)), bj1 = Math.min(nz - 1, Math.floor((cc.z + rad - NAV.z0) / cell));
      for (var bj = bj0; bj <= bj1; bj++){
        var bz = NAV.z0 + (bj + 0.5) * cell;
        for (var bi = bi0; bi <= bi1; bi++){
          var bx2 = NAV.x0 + (bi + 0.5) * cell;
          var ex2 = bx2 - cc.x, ez2 = bz - cc.z;
          if (ex2 * ex2 + ez2 * ez2 < rad * rad) blk[bj * nx + bi] = 1;
        }
      }
    }
    if (typeof v52NavCarve === 'function'){ try { v52NavCarve(blk); } catch (e52n) {} }   // v52: 사무실동 실내 · 문 통로를 좁은 반지름(0.115)으로 열어 준다
    /* 12-29: 화단·텃밭 칸 = 지나갈 수는 있지만 비용이 큰 칸(soft). 탭한 곳이 화단 안이면 그대로 들어가고, 다른 곳으로 갈 때는 가장자리로 돌아간다 */
    var soft = new Uint8Array(nx * nz);
    v4PlotRects().forEach(function(r){
      var ext = Math.hypot(r.hw, r.hd);
      var si0 = Math.max(0, Math.floor((r.x - ext - NAV.x0) / cell)), si1 = Math.min(nx - 1, Math.floor((r.x + ext - NAV.x0) / cell));
      var sj0 = Math.max(0, Math.floor((r.z - ext - NAV.z0) / cell)), sj1 = Math.min(nz - 1, Math.floor((r.z + ext - NAV.z0) / cell));
      for (var sj = sj0; sj <= sj1; sj++) for (var si = si0; si <= si1; si++){
        if (v4InRect(r, NAV.x0 + (si + 0.5) * cell, NAV.z0 + (sj + 0.5) * cell)) soft[sj * nx + si] = 1;
      }
    });
    NAV.blk = blk; NAV.soft = soft; NAV.ready = true;
    navFlood();
  }
  // 시작 위치(운동장)에서 8방향으로 닿는 셀 = 도달 가능(reach) — 닫힌 방(뭉크 집 등) 안쪽은 제외
  function navFlood(){
    if (!NAV.ready) return;
    var N = NAV.nx * NAV.nz, reach = new Uint8Array(N), q = new Int32Array(N), h = 0, t = 0;
    var si = navNearestFree(wx(350), wz(262), 16);
    if (si < 0) return;
    reach[si] = 1; q[t++] = si;
    var nx = NAV.nx, nz = NAV.nz, blk = NAV.blk;
    while (h < t){
      var c = q[h++], cx = c % nx, cy = (c - cx) / nx;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++){
        if (!dx && !dy) continue;
        var xx = cx + dx, yy = cy + dy;
        if (xx < 0 || yy < 0 || xx >= nx || yy >= nz) continue;
        var ni = yy * nx + xx;
        if (blk[ni] || reach[ni]) continue;
        if (dx && dy && (blk[cy * nx + xx] || blk[yy * nx + cx])) continue;
        reach[ni] = 1; q[t++] = ni;
      }
    }
    NAV.reach = reach;
  }
  function navIdx(x, z){
    var i = Math.floor((x - NAV.x0) / NAV.cell), j = Math.floor((z - NAV.z0) / NAV.cell);
    if (i < 0 || j < 0 || i >= NAV.nx || j >= NAV.nz) return -1;
    return j * NAV.nx + i;
  }
  function navCellXZ(idx){ var i = idx % NAV.nx, j = (idx - i) / NAV.nx; return { x: NAV.x0 + (i + 0.5) * NAV.cell, z: NAV.z0 + (j + 0.5) * NAV.cell }; }
  function navFree(x, z){ if (window.V4OUT.is(x, z)) return window.V4OUT.ok(x, z); var k = navIdx(x, z); return k >= 0 && !NAV.blk[k]; }
  function navInner(x, z){ var k = navIdx(x, z); return k >= 0 && !NAV.blk[k] && (!NAV.reach || NAV.reach[k] === 1); }
  function navReachable(x, z){ if (window.V4OUT.is(x, z)) return window.V4OUT.ok(x, z); var k = navIdx(x, z); return k >= 0 && !NAV.blk[k] && (!NAV.reach || NAV.reach[k] === 1); }
  function v4PlotRects(){
    if (_plotRects || !L) return _plotRects || [];
    _plotRects = [];
    (L.gardens || []).forEach(function(pl){
      if (pl.garden !== 'F') return;
      var rr = polyRect(pl.poly, pl.rot || 0), a = deg(rr.rot);
      _plotRects.push({ id: pl.id, x: wx(rr.center[0]), z: wz(rr.center[1]), ca: Math.cos(a), sa: Math.sin(a), hw: wl(rr.w) / 2, hd: wl(rr.d) / 2 });
    });
    return _plotRects;
  }
  function v4InRect(r, x, z){
    var dx = x - r.x, dz = z - r.z;
    return Math.abs(dx * r.ca + dz * r.sa) <= r.hw && Math.abs(-dx * r.sa + dz * r.ca) <= r.hd;
  }
  function navSoftAt(x, z){ var k = NAV.soft ? navIdx(x, z) : -1; return k >= 0 && NAV.soft[k] === 1; }
  /* 직선이 화단 칸을 가로지르는지 — 두 끝 중 하나가 화단 안이면(들어가거나 나오는 길) 가로질러도 된다 */
  function navLineSoft(a, b){
    if (!NAV.soft || navSoftAt(a.x, a.z) || navSoftAt(b.x, b.z)) return false;
    var d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (NAV.cell * 0.5));
    for (var i = 1; i < n; i++){ var t = i / n; if (navSoftAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return true; }
    return false;
  }
  // 반경 maxR 셀 안에서 가장 가까운 자유(또는 도달 가능) 셀
  function navNearestFree(x, z, maxR, needReach){
    var ci = Math.floor((x - NAV.x0) / NAV.cell), cj = Math.floor((z - NAV.z0) / NAV.cell);
    var best = -1, bd = 1e9;
    for (var r = 0; r <= maxR; r++){
      for (var dj = -r; dj <= r; dj++) for (var di = -r; di <= r; di++){
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        var i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= NAV.nx || j >= NAV.nz) continue;
        var k = j * NAV.nx + i;
        if (NAV.blk[k]) continue;
        if (needReach && NAV.reach && !NAV.reach[k]) continue;
        var cx = NAV.x0 + (i + 0.5) * NAV.cell, cz = NAV.z0 + (j + 0.5) * NAV.cell;
        var dd = (cx - x) * (cx - x) + (cz - z) * (cz - z);
        if (dd < bd){ bd = dd; best = k; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  function segPtDist(px, pz, ax, az, bx, bz){
    var dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
    var t = ((px - ax) * dx + (pz - az) * dz) / L2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  }
  function navLine(a, b){   // v3.4: 직선 가시성 — 사람 반지름(0.09)+여유 → 0.10 wu 보다 가까이 스치면 막힘 · 소품 원도 포함
    if (!NAV.ready) return true;
    if (navLineSoft(a, b)) return false;   // 12-29: 화단을 가로질러 다듬지 않는다 (돌아가는 길을 그대로 둔다)
    var R = 0.26;   // v4: 캐릭터 반지름 0.24 + 여유
    try { var _so = (typeof v4SoftEnsure === 'function') ? v4SoftEnsure() : null; if (_so && _so.length){ for (var _si = 0; _si < _so.length; _si++){ var _s0 = _so[_si]; if (segPtDist(_s0.x, _s0.z, a.x, a.z, b.x, b.z) < _s0.r) return false; } } } catch (eSoft) {}   // v4.20 (87번): 큰 후원품 소프트 우회
    for (var q = 0; q < COLL.circs.length; q++){
      var cq = COLL.circs[q];
      if (segPtDist(cq.x, cq.z, a.x, a.z, b.x, b.z) < R + cq.r) return false;
    }
    for (var i = 0; i < COLL.segs.length; i++){
      var s = COLL.segs[i];
      if (segCross(a.x, a.z, b.x, b.z, s.ax, s.az, s.bx, s.bz)) return false;
      if (segPtDist(a.x, a.z, s.ax, s.az, s.bx, s.bz) < R) return false;
      if (segPtDist(b.x, b.z, s.ax, s.az, s.bx, s.bz) < R) return false;
      if (segPtDist(s.ax, s.az, a.x, a.z, b.x, b.z) < R) return false;
      if (segPtDist(s.bx, s.bz, a.x, a.z, b.x, b.z) < R) return false;
    }
    return true;
  }
  function navAstar(sx, sz, tx, tz){
    if (!NAV.ready) return null;
    var _softL = null; try { _softL = (typeof v4SoftEnsure === 'function') ? v4SoftEnsure() : null; } catch (eSoft0) {}
    var si = navNearestFree(sx, sz, 8, true), gi = navNearestFree(tx, tz, 28, true);
    if (si < 0 || gi < 0) return null;
    if (si === gi) return [{ x: tx, z: tz }];
    var nx = NAV.nx, nz = NAV.nz, blk = NAV.blk, N = nx * nz;
    if (!_navG){ _navG = new Float32Array(N); _navFrom = new Int32Array(N); _navSeen = new Uint32Array(N); _navClosed = new Uint32Array(N); }
    _navStamp++;
    var stamp = _navStamp;
    var gx = gi % nx, gy = (gi - gx) / nx;
    var heapI = [], heapF = [];
    function hPush(i, f){
      heapI.push(i); heapF.push(f);
      var k = heapI.length - 1;
      while (k > 0){
        var p = (k - 1) >> 1;
        if (heapF[p] <= heapF[k]) break;
        var ti = heapI[p], tf = heapF[p]; heapI[p] = heapI[k]; heapF[p] = heapF[k]; heapI[k] = ti; heapF[k] = tf; k = p;
      }
    }
    function hPop(){
      var top = heapI[0], li = heapI.pop(), lf = heapF.pop();
      if (heapI.length){
        heapI[0] = li; heapF[0] = lf;
        var k = 0, n = heapI.length;
        for (;;){
          var l = k * 2 + 1, r = l + 1, m = k;
          if (l < n && heapF[l] < heapF[m]) m = l;
          if (r < n && heapF[r] < heapF[m]) m = r;
          if (m === k) break;
          var ti = heapI[m], tf = heapF[m]; heapI[m] = heapI[k]; heapF[m] = heapF[k]; heapI[k] = ti; heapF[k] = tf; k = m;
        }
      }
      return top;
    }
    function heur(i){ var x = i % nx, y = (i - x) / nx; var ax = Math.abs(x - gx), ay = Math.abs(y - gy); return Math.max(ax, ay) + 0.4142 * Math.min(ax, ay); }
    _navSeen[si] = stamp; _navG[si] = 0; _navFrom[si] = -1;
    hPush(si, heur(si));
    var found = false, guard = 0;
    while (heapI.length && guard++ < 260000){
      var cur = hPop();
      if (_navClosed[cur] === stamp) continue;
      _navClosed[cur] = stamp;
      if (cur === gi){ found = true; break; }
      var cx = cur % nx, cy = (cur - cx) / nx;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++){
        if (!dx && !dy) continue;
        var xx = cx + dx, yy = cy + dy;
        if (xx < 0 || yy < 0 || xx >= nx || yy >= nz) continue;
        var ni = yy * nx + xx;
        if (blk[ni] || _navClosed[ni] === stamp) continue;
        if (dx && dy && (blk[cy * nx + xx] || blk[yy * nx + cx])) continue;   // 모서리 대각선 금지
        var step = (dx && dy) ? 1.4142 : 1;
        if (NAV.soft && NAV.soft[ni]) step += NAV.softCost;   // 12-29: 화단·텃밭은 지나갈 수 있지만 되도록 돌아간다
        if (_softL && _softL.length){ var _px = NAV.x0 + (xx + 0.5) * NAV.cell, _pz = NAV.z0 + (yy + 0.5) * NAV.cell; for (var _q = 0; _q < _softL.length; _q++){ var _s = _softL[_q]; if (Math.hypot(_px - _s.x, _pz - _s.z) < _s.r) step += 3.2; } }   // v4.20 (87번): 후원품 반경 가까이는 비용만 높여 옆으로 우회 (막힘 0)
        var ng = _navG[cur] + step;
        if (_navSeen[ni] !== stamp || ng < _navG[ni]){
          _navSeen[ni] = stamp; _navG[ni] = ng; _navFrom[ni] = cur;
          hPush(ni, ng + heur(ni));
        }
      }
    }
    if (!found) return null;
    var cells = [];
    for (var c = gi; c !== -1; c = _navFrom[c]) cells.push(c);
    cells.reverse();
    var pts = cells.map(navCellXZ);
    // 직선 가시성으로 다듬기
    var out = [];
    var curP = { x: sx, z: sz }, idx = 0;
    while (idx < pts.length){
      var far = idx;
      for (var k = pts.length - 1; k > idx; k--){ if (navLine(curP, pts[k])){ far = k; break; } }
      out.push({ x: pts[far].x, z: pts[far].z });
      curP = pts[far]; idx = far + 1;
    }
    // 도착점: 목표 셀이 자유·도달 가능하면 실제 목표 좌표로
    if (navReachable(tx, tz)) out[out.length - 1] = { x: tx, z: tz };
    return out;
  }
  // v3.1 까지의 대문 우회 경로 (그리드가 없거나 A* 실패 시 폴백)
  function planRouteOld(fx, fz, tx, tz){
    if (!FENCE_POLY) return [{ x: tx, z: tz }];
    var inF = pipW(fx, fz, FENCE_POLY), inT = pipW(tx, tz, FENCE_POLY);
    if (inF === inT) return [{ x: tx, z: tz }];
    var gm = GATE_MID;
    function bridge(p0, p1){
      if (!fenceBlocked(p0.x, p0.z, p1.x, p1.z)) return [];
      var best = null, bd = 1e9;
      for (var k = 0; k < FENCE_CORS.length; k++){
        var c = FENCE_CORS[k];
        if (fenceBlocked(p0.x, p0.z, c.x, c.z)) continue;
        if (fenceBlocked(c.x, c.z, p1.x, p1.z)) continue;
        var dd = Math.hypot(c.x - p0.x, c.z - p0.z) + Math.hypot(p1.x - c.x, p1.z - c.z);
        if (dd < bd){ bd = dd; best = c; }
      }
      return best ? [best] : [];
    }
    var out = [];
    if (inF){
      out.push({ x: gm.x, z: gm.z });
      out = out.concat(bridge(gm, { x: tx, z: tz }));
    } else {
      out = out.concat(bridge({ x: fx, z: fz }, gm));
      out.push({ x: gm.x, z: gm.z });
    }
    out.push({ x: tx, z: tz });
    return out;
  }
  // 최종 경로: 막힌 목표는 가장 가까운 '도달 가능' 자유 셀로 보정 → 직선 가능하면 그대로 → A* → 폴백
  function planRoute(fx, fz, tx, tz){
    if (!NAV.ready) return planRouteOld(fx, fz, tx, tz);
    if (window.V4OUT.is(fx, fz) || window.V4OUT.is(tx, tz)){ var ro = window.V4OUT.route(fx, fz, tx, tz, planRoute); if (ro && ro.length) return ro; }   // 12-30: 판 바깥 들판 (js/outside.js)
    var gt = { x: tx, z: tz };
    if (!navReachable(tx, tz)){
      var gi = navNearestFree(tx, tz, 40, true);
      if (gi < 0) gi = navNearestFree(tx, tz, 220, true);   // 12-29: 개울 건너편처럼 멀리 막힌 곳을 탭해도 갈 수 있는 가장 가까운 자리까지는 간다 (제자리 멈춤 0)
      if (gi >= 0){ var g = navCellXZ(gi); gt = { x: g.x, z: g.z }; }
    }
    if (navLine({ x: fx, z: fz }, gt)) return [{ x: gt.x, z: gt.z }];
    var path = navAstar(fx, fz, gt.x, gt.z);
    if (!path || !path.length){ try { if (typeof V4SOFT !== 'undefined'){ V4SOFT.list = []; path = navAstar(fx, fz, gt.x, gt.z); } } catch (eSf) {} }   // 소프트 우회로 길이 없으면 무시하고 재시도 (끼임 0)
    if (path && path.length) return (typeof v52SmoothRoute === 'function') ? v52SmoothRoute(path) : path;
    return planRouteOld(fx, fz, tx, tz);
  }
