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
  function v4DoorAllowed(d){
    if (!V4DOORF.on) return true;
    if (!d || d.gate) return true;
    if (v4DoorForced(d)) return true;                  // 5차 패치: 직접 탭해서 들어가 본 그 견사 문 1개
    var esc = (typeof ESCORT !== 'undefined') && ESCORT && ESCORT.phase && ESCORT.phase !== 'idle';
    var st = !!(S && S.strolling);
    var tag = d.tag || '';
    var cell = tag.indexOf('kennel:') === 0 || tag.indexOf('room:') === 0;
    var corr = tag.indexOf('corr:') === 0, ow = V4DOORF.out;
    if (!esc && !st && corr && ow && ow.side && S.tapActive && S.tapRoute === ow.route && tag !== 'corr:' + ow.side) return false;   // 9차 ⑧: 데려다주고 혼자 걸어 나오는 길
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
