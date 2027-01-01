/* world3d · js/game/wb-doors.js — 견사 블록·자동문 갱신 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function initKennelBlock(layout){
    var kv = layout.outlines.vhKennel;
    var cx = (kv[0][0] + kv[1][0] + kv[2][0] + kv[3][0]) / 4;
    var cy = (kv[0][1] + kv[1][1] + kv[2][1] + kv[3][1]) / 4;
    var ex = [kv[1][0] - kv[0][0], kv[1][1] - kv[0][1]];
    var ey = [kv[3][0] - kv[0][0], kv[3][1] - kv[0][1]];
    var len = Math.hypot(ex[0], ex[1]), wid = Math.hypot(ey[0], ey[1]);
    KB = {
      cx: cx, cy: cy, ang: Math.atan2(ex[1], ex[0]),
      Ux: ex[0] / len, Uy: ex[1] / len, Vx: ey[0] / wid, Vy: ey[1] / wid,
      halfU: len / 2 / CO.ws, halfV: wid / 2 / CO.ws
    };
    KB.ux = Math.cos(KB.ang); KB.uy = Math.sin(KB.ang);
    KB.vx = -KB.uy; KB.vy = KB.ux;
  }
  function kUV(mx, my){
    var dx = mx - KB.cx, dy = my - KB.cy;
    return [ (dx * KB.ux + dy * KB.uy) / CO.ws, (dx * KB.vx + dy * KB.vy) / CO.ws ];
  }
  function kWorld(u, v){
    return [ wx(KB.cx + u * CO.ws * KB.ux + v * CO.ws * KB.vx), wz(KB.cy + u * CO.ws * KB.uy + v * CO.ws * KB.vy) ];
  }
  function groupAt(parent, x, z, ry){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    if (ry) g.rotation.y = ry;
    parent.add(g);
    return g;
  }
  function registerAutoDoor(root, leaf, opts){
    opts = opts || {};
    if (opts.manual) return null;
    var d = { root: root, leaf: leaf, hx: 0, hz: 0, ready: false, cur: 0, target: 0, dir: 1, autoDir: opts.autoDir !== false,
      r: opts.r || DOOR_AUTO.r, ang: deg(opts.ang || DOOR_AUTO.openDeg), base: leaf.rotation.y,
      openRate: opts.openRate || DOOR_AUTO.openRate, closeRate: opts.closeRate || DOOR_AUTO.closeRate, gate: !!opts.gate, tag: opts.tag || '' };
    if (d.gate){ d.openRate = 3.6; d.closeRate = 3.2; d.r = 0.55; d.heavy = true; d.noAutoClose = true; d.gateLen = opts.len || 0.8; GATE.doors.push(d); }   // v3.6 (#17) · v3.8 (#81/#99) · 2026-12-26: 시원한 개폐(0.3초) · 자동 닫힘 OFF(열림/닫힘 유지)
    if (/^room:(jjokomi|kkomul|cat|office)$/.test(d.tag)){ d.slow = true; d.ang = deg(70); d.r = 0.95; }   // 네 방 문: 영화처럼 천천히, 지나갈 만큼만
    if (opts.dir) d.dir = opts.dir;
    DOORS.push(d);
    return d;
  }
  function v4SlowSwing(d, dt){   // 천천히 시작해서 천천히 멈춘다 (열기 1.6초 · 닫기 1.5초)
    d.p = d.target ? Math.min(1, (d.p || 0) + dt / 1.6) : Math.max(0, (d.p || 0) - dt / 1.5);
    var c = d.p * d.p * (3 - 2 * d.p);
    if (c !== d.cur){ d.cur = c; d.leaf.rotation.y = d.base + d.dir * d.cur * d.ang; }
  }
  function updateDoors(dt){
    if (!DOORS.length || !S.human) return;
    var H = S.human.root.position, D = S.dog ? S.dog.root.position : null;
    var _gOpen = 0, _gw = null, _gShut = 0;
    for (var i = 0; i < DOORS.length; i++){
      var d = DOORS[i];
      if (d.gate && d.cur > _gOpen) _gOpen = d.cur;
      if (!d.ready){
        d.root.updateWorldMatrix(true, false);
        _doorV.setFromMatrixPosition(d.root.matrixWorld);
        d.hx = _doorV.x; d.hz = _doorV.z; d.ready = true;
      }
      if (d.gate){
        // v4.16 (19번 · 동물의 숲 정석): 관통 절대 금지 — 바깥쪽 ~107° 활짝 개방 '고정' (여닫기·스프링 흔들림 0) + 문짝 실제 충돌 ON
        d.ang = deg(107); d.nudge = 0;
        if (_gw === null){ _gw = typeof v4GateWant === 'function' && !v4GateWant(GATE.want !== 0) ? 0 : 1; GATE.want = _gw; }
        d.target = _gw; d.cur += (_gw - d.cur) * Math.min(1, dt * (_gw ? 5 : 2.4)); if (Math.abs(_gw - d.cur) < 0.004) d.cur = _gw;
        if (!_gw && d.cur < 0.25) _gShut++;
        var _gWant = d.base + d.dir * d.ang * d.cur;
        if (d.leaf && Math.abs(d.leaf.rotation.y - _gWant) > 0.0005) d.leaf.rotation.y = _gWant;
        continue;
      }
      // v4.20 (87번): 산책/에스코트 때는 데려갈 아이의 방 문 + 실제 이동 경로 문만 연다 (창고 문·다른 방 문 닫힘 유지)
      if (typeof v4DoorAllowed === 'function' && !v4DoorAllowed(d)){
        if (d.target) d.target = 0;
        if (d.slow) v4SlowSwing(d, dt);
        else if (d.cur !== 0){
          d.cur += (0 - d.cur) * Math.min(1, dt * (d.closeRate || DOOR_AUTO.closeRate));
          if (d.cur < 0.004) d.cur = 0;
          d.leaf.rotation.y = d.base + d.dir * d.cur * d.ang;
        }
        continue;
      }
      var dh = Math.hypot(H.x - d.hx, H.z - d.hz);
      var dd = D ? Math.hypot(D.x - d.hx, D.z - d.hz) : 1e9;
      var cm = typeof v4ComerAt === 'function' ? v4ComerAt(d) : null;   // 마중 아이가 나올 때 문이 열린다
      var P = cm || D; if (cm) dd = Math.hypot(cm.x - d.hx, cm.z - d.hz);
      var dm = dh <= dd ? dh : dd;
      var forced = typeof v4DoorForced === 'function' && v4DoorForced(d);
      var near = forced || !!cm || (d.target ? (dm <= d.r + (d.closePad != null ? d.closePad : DOOR_AUTO.closePad)) : (dm <= d.r));
      if (near && !d.target){
        d.target = 1;
        if (d.autoDir && !forced && !(d.slow && d.cur > 0.02)){   // 반쯤 열린 문은 방향을 바꾸지 않는다   // 멀리서 여는 문은 마지막 방향(기본 = 안쪽) 그대로
          _doorV.set(0, 0, 1).applyQuaternion(d.root.getWorldQuaternion(_doorQ));
          var px = dh <= dd ? H.x : P.x, pz = dh <= dd ? H.z : P.z;
          var side = (px - d.hx) * _doorV.x + (pz - d.hz) * _doorV.z;
          d.dir = side > 0 ? 1 : -1;
        }
      } else if (!near && d.target){
        d.target = 0;
      }
      if (d.slow) v4SlowSwing(d, dt);
      else if (d.cur !== d.target){
        d.cur += (d.target - d.cur) * Math.min(1, dt * (d.target ? (d.openRate || DOOR_AUTO.openRate) : (d.closeRate || DOOR_AUTO.closeRate)));
        if (Math.abs(d.target - d.cur) < 0.004) d.cur = d.target;
        d.leaf.rotation.y = d.base + d.dir * d.cur * d.ang;
      }
    }
    if (DOORS.length) GATE.open = _gOpen;
    GATE.shut = GATE.doors.length > 0 && _gShut === GATE.doors.length;   // 닫혀 있을 때만 단단하다
    GATE.pass = true;   // v4 (#118): 정문 통과 판정 없음 — 항상 통과
  }
