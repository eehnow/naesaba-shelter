/* world3d · js/game/rooms-soft.js — 부드러운 몸·산책 똥 계획 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4SoftBuild(){
    V4SOFT.list = [];
    try {
      Object.keys(OP.props).forEach(function(k){
        var pr = OP.props[k], r = V4_SOFT_R[v4PropBase(k)];
        if (!r || !pr || pr.stored || pr.deleted || !pr.mesh || !pr.mesh.visible) return;
        V4SOFT.list.push({ key: k, x: pr.x, z: pr.z, r: r });
      });
    } catch (e) {}
    V4SOFT.dirty = false; V4SOFT.lastBuild = Date.now();
  }
  function v4SoftEnsure(){
    var hasProps = false; try { hasProps = !!(typeof OP !== 'undefined' && OP.props && Object.keys(OP.props).length); } catch (e) {}
    if (V4SOFT.dirty || (!V4SOFT.list.length && hasProps)) v4SoftBuild();
    return V4SOFT.list;
  }
  function v4DoorOnRoute(d){
    try {
      if (!S.human) return false;
      var pts = [], H = S.human.root.position;
      if (S.tapActive && (S.tapRoute && S.tapRoute.length)){
        pts.push({ x: H.x, z: H.z });
        if (S.tapTarget) pts.push({ x: S.tapTarget.x, z: S.tapTarget.z });
        for (var i = (S.tapRi || 0) + 1; i < S.tapRoute.length; i++) pts.push(S.tapRoute[i]);
      } else if (S.tapTarget){ pts.push({ x: H.x, z: H.z }, { x: S.tapTarget.x, z: S.tapTarget.z }); }
      else return false;
      for (var p = 0; p < pts.length - 1; p++){
        if (segPtDist(d.hx, d.hz, pts[p].x, pts[p].z, pts[p + 1].x, pts[p + 1].z) < 0.26) return true;
      }
    } catch (e) {}
    return false;
  }
  function v4DoorForced(d){
    var f = V4DOORF.force;
    return !!(f && d && d.tag && d.tag === f.tag && performance.now() < f.until);
  }
  function v4ComerAt(d){   // 마중 나오는(돌아가는) 아이가 이 문 가까이에 있고 그 아이 칸의 문이면 그 자리
    var c = window.V4BOND && V4BOND.comer && V4BOND.comer(); if (!c || !c.id || !d || !d.tag) return null;
    var id = String(c.id), t = d.tag;
    if (t !== 'kennel:' + id && t !== 'room:' + id && t !== 'room:' + id.replace(/^R-B11.*/, 'R-B11')) return null;
    var x = d.hx != null ? d.hx : (d.ax + d.bx) / 2, z = d.hz != null ? d.hz : (d.az + d.bz) / 2;
    return Math.hypot(c.root.position.x - x, c.root.position.z - z) < 1.1 ? c.root.position : null;
  }
  function v4WallBetween(ax, az, bx, bz){   // 두 자리 사이에 벽·울타리가 있나
    var s = COLL.segs; for (var i = 0; i < s.length; i++) if (segCross(ax, az, bx, bz, s[i].ax, s[i].az, s[i].bx, s[i].bz)) return true;
    return false;
  }
  function v4Bodies(dt){   // 강아지끼리·사람과 겹치면 강아지가 살짝 비켜선다. 사람은 절대 안 밀린다 (갇힘 0)
    if (!S.human) return;
    var H = S.human.root.position, V = v4Bodies.v || (v4Bodies.v = { x: H.x, z: H.z, dx: 0, dz: 0 });
    var vx = H.x - V.x, vz = H.z - V.z, vl = Math.hypot(vx, vz); V.x = H.x; V.z = H.z;
    V.dx = vl > 0.002 ? vx / vl : 0; V.dz = vl > 0.002 ? vz / vl : 0;
    var comer = window.V4BOND && V4BOND.comer && V4BOND.comer();
    var esc = ESCORT.phase !== 'idle' && ESCORT.guest ? ESCORT.guest.root : null, pet = V4PET.cur && V4PET.cur.d;
    var fixed = [{ p: H, r: 0.14, me: true }], move = [];
    if (S.dog && S.dog.root.visible) fixed.push({ p: S.dog.root.position, r: 0.13 });
    if (esc && esc.visible) fixed.push({ p: esc.position, r: 0.14 });
    ROSTER.npcs.forEach(function(n){
      if (!n.model || !n.root.visible || n.root === esc || (S.dog && n.root === S.dog.root)) return;
      var r = Math.max(0.11, Math.min(0.18, (n.height || 0.45) * 0.32));
      var come = comer && comer.root === n.root;
      if (n === pet || n.trick || (come && comer.moving)) fixed.push({ p: n.root.position, r: r });
      else move.push({ p: n.root.position, r: r, come: come });
    });
    function shift(a, sx, sz){   // 벽 너머로는 밀지 않는다
      var x = a.p.x, z = a.p.z, q = collideMove(x, z, x + sx, z + sz, 0.14);
      if (Math.hypot(q[0] - x, q[1] - z) > 0.08 || v4WallBetween(x, z, q[0], q[1])) return;
      a.p.x = q[0]; a.p.z = q[1];
    }
    function apart(a, b, rate, share){
      var dx = a.p.x - b.p.x, dz = a.p.z - b.p.z, d = Math.hypot(dx, dz), over = a.r + b.r - d;
      if (over <= 0.005) return;
      if (d < 1e-4){ dx = 1; dz = 0; d = 1; }
      dx /= d; dz /= d;
      if (b.me && (V.dx || V.dz) && dx * V.dx + dz * V.dz > 0.6){   // 사람이 정면으로 오면 옆으로 비켜선다
        var side = (dx * -V.dz + dz * V.dx) >= 0 ? 1 : -1; dx += -V.dz * side; dz += V.dx * side; d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      }
      var st = Math.min(over * share, rate * dt);
      shift(a, dx * st, dz * st);
    }
    if (V.dx || V.dz) ROSTER.npcs.concat(ROSTER.dogs || [], V52.active ? V52.dogs[V52.active] || [] : []).forEach(function(n, i, all){   // 2027-01-02: 발 앞에 있는 개·고양이는 발이 닿기 전에 옆으로 비킨다
      if (!n || !n.root || !n.root.parent || n.root.visible === false || all.indexOf(n) !== i) return;
      if (n === pet || n.root === esc || (S.dog && n.root === S.dog.root) || (comer && comer.moving && comer.root === n.root)) return;
      var p = n.root.position, dx = p.x - H.x, dz = p.z - H.z, d = Math.hypot(dx, dz);
      if (d > 0.46 || d < 1e-4 || (dx * V.dx + dz * V.dz) / d < 0.3) return;
      if (n.trick){ if (!n.npc) return; v4NpcTrickStop(n); }
      var side = dz * V.dx - dx * V.dz >= 0 ? 1 : -1, st = 1.8 * dt;
      shift({ p: p }, -V.dz * side * st, V.dx * side * st);
    });
    for (var i = 0; i < move.length; i++){
      var a = move[i];
      for (var j = 0; j < fixed.length; j++) apart(a, fixed[j], 1.6, 1);
      for (var k = i + 1; k < move.length; k++){ apart(a, move[k], 0.5, 0.5); apart(move[k], a, 0.5, 0.5); }
      if (a.come) continue;
      var x = a.p.x, z = a.p.z, q = collideMove(x, z, x, z, 0.14), ex = q[0] - x, ez = q[1] - z, el = Math.hypot(ex, ez);
      if (el > 0.002 && el < 0.14){ var m = Math.min(1, 0.3 * dt / el); a.p.x += ex * m; a.p.z += ez * m; }   // 벽에 몸이 박혀 있으면 천천히 빠져나온다
    }
  }
  function v4RoomDoorNear(d){   // 네 방 문: 사람에게 가장 가까운 문 하나만, 가까이 왔을 때 열린다
    if (!S.human) return false;
    var H = S.human.root.position, best = null, bd = 1e9;
    DOORS.forEach(function(o){
      if (!o.ready || !o.tag || o.tag.indexOf('room:') !== 0 || V52.order.indexOf(o.tag.slice(5)) < 0) return;
      var m = Math.hypot(H.x - o.hx, H.z - o.hz); if (m < bd){ bd = m; best = o; }
    });
    return best === d && bd <= d.r + (d.target ? DOOR_AUTO.closePad : 0);
  }
  function v4DoorAllowed(d){
    if (!V4DOORF.on) return true;
    if (!d || d.gate) return true;
    if (v4DoorForced(d)) return true;                  // 5차 패치: 직접 탭해서 들어가 본 그 견사 문 1개
    if (v4ComerAt(d)) return true;                     // 마중 나오는 아이의 자기 칸 문: 닫힌 문을 뚫고 나오지 않게
    var esc = (typeof ESCORT !== 'undefined') && ESCORT && ESCORT.phase && ESCORT.phase !== 'idle';
    var st = !!(S && S.strolling);
    var tag = d.tag || '';
    var cell = tag.indexOf('kennel:') === 0 || tag.indexOf('room:') === 0;
    var corr = tag.indexOf('corr:') === 0, ow = V4DOORF.out;
    if (!esc && !st && corr && ow && ow.side && S.tapActive && S.tapRoute === ow.route && tag !== 'corr:' + ow.side) return false;   // 9차 ⑧: 데려다주고 혼자 걸어 나오는 길
    if ((!esc || ESCORT.phase === 'stroll') && tag.indexOf('room:') === 0 && V52.order.indexOf(tag.slice(5)) >= 0) return v4RoomDoorNear(d);
    if (!esc && !st) return !cell;                     // 5차 패치: 견사·방 문은 평소에도 닫힘 · 이름 없는 통로 문만 근접 자동문
    var wantSide = (typeof ESCORT !== 'undefined' && ESCORT) ? v4SideOf(ESCORT.k) : '';
    if (wantSide && corr && tag !== 'corr:' + wantSide) return false;   // 9차 ⑧: 반대쪽 통로 문은 경로·손님 위치와 무관하게 닫힘
    if (tag === 'wh') return false;                    // 창고 문은 산책·에스코트 때 절대 안 열림
    var want = (typeof ESCORT !== 'undefined' && ESCORT && ESCORT.k && ESCORT.k.id) ? String(ESCORT.k.id) : '';
    var isTarget = !!(want && tag && (tag === 'kennel:' + want || tag === 'room:' + want || tag === 'room:' + want.replace(/^R-B11.*/, 'R-B11')));
    if (isTarget) return true;                         // 데려갈 그 아이의 견사·방 문만
    /* v4 QA Q11(12-28): 다른 견사 문·다른 방 문은 경로가 스쳐도 절대 열지 않는다 (복도 통과 때 전부 열리던 원인 제거) */
    if (cell) return false;
    /* 같은 쪽 통로 문(corr:)과 이름 없는 문만 실제 이동 경로 근처일 때만 열림 */
    if (v4DoorOnRoute(d)) return true;
    try { var g = ESCORT && ESCORT.guest; if (g && g.root && Math.hypot(g.root.position.x - d.hx, g.root.position.z - d.hz) < 0.85) return true; } catch (e) {}
    return false;
  }
  function v4WalkPoopPlan(){
    var W = V4_WALKPOOP, n = W.left == null ? (Math.random() < 0.5 ? 1 : 2) : W.left, t0 = V4WALKT.ms, len = Math.max(0, V4WALKT.MS - t0);
    W.left = null;
    W.due = (n > 1 ? [0.12 + Math.random() * 0.2, 0.5 + Math.random() * 0.2] : n === 1 ? [0.2 + Math.random() * 0.4] : []).map(function(f){ return t0 + len * f; });
  }
  function v4SpawnPoopAt(x, z, owner){
    if (!v4PoopSpotOk(x, z)) return null;
    var st = poopState();
    if (st.live.length >= POOP3.MAX){ var old = st.live[0].id; P2.poops.forEach(function(p){ if (p.alive && p.id === old) poopRemove(p); }); }
    return poopAddLive(x * CO.ws + CO.cx, z * CO.ws + CO.cy, owner || { key: 'guest', name: '아이' }, Date.now());
  }
  function v4WalkPoopSpot(g){   // 아이 엉덩이 뒤 → 거기가 안 되면 아이 자리
    var p = g.root.position, y = g.root.rotation.y, b = (g.height || DOG_H) * 0.5, x = p.x - Math.sin(y) * b, z = p.z - Math.cos(y) * b;
    return v4PoopSpotOk(x, z) ? { x: x, z: z } : v4PoopSpotOk(p.x, p.z) ? { x: p.x, z: p.z } : null;
  }
  function v4WalkPoopTick(dt, now){
    var W = V4_WALKPOOP;
    if (!S.strolling){ W.pending = null; W.due = null; W.left = null; return; }
    var g = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest : null; if (!g || !g.root || !g.ready) return;
    if (!W.due) v4WalkPoopPlan();
    if (W.pending){
      if (MOVE_ON && !V4STR.act){ W.pending = null; return; }   // 앉다가 다른 곳을 톡 → 산책을 이어 갈 때 다시
      W.pending.t += dt;
      if (W.pending.t < (MOVE_ON ? 1.9 : 0.95)) return;
      W.pending = null;
      var sp = v4WalkPoopSpot(g), nm = v4NameSay(g.name) || '아이', po = sp && v4SpawnPoopAt(sp.x, sp.z, { key: 'guest', name: g.name || '아이' });
      if (!po) return;
      W.due.shift();
      v4Toast(nm + (v4HasBatchim(nm) ? '이가' : '가') + ' 응가를 했어요 — 치워 주면 ' + v4WonTx(3) + ' ›', function(){ v4TapPoop(po); }, 4000, 'walkpoop');
      return;
    }
    if (!W.due.length || V4WALKT.ms < W.due[0] || now < W.next || S.strollPaused || v4WalkHeld() || !v4WalkPoopSpot(g)) return;
    if (!MOVE_ON) v4ReactPlay(g, 'squat', 1.5);
    else if (!v4StrollAct('squat')) return;   // 다른 동작 중이면 끝나고 · 사람은 함께 멈춰서 기다려 준다
    W.pending = { t: 0 };
  }
