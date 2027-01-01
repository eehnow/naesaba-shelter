/* world3d · js/game/yard-gate.js — 울타리 문·통행 판정 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37FixGate(){
    if (typeof GATE === 'undefined' || !GATE || !GATE.doors || !GATE.doors.length) return;
    var segs = GATE.segs || [];
    if (segs.length >= 2){
      GATE.center = { x: (segs[0].ax + segs[1].ax) / 2, z: (segs[0].az + segs[1].az) / 2 };
      GATE.halfLen = Math.hypot(segs[0].bx - segs[0].ax, segs[0].bz - segs[0].az);
    } else GATE.halfLen = 0.8;
    GATE.pass = true; GATE.open = 1;
    GATE.doors.forEach(function(d){
      d.autoDir = false; d.noAutoClose = true; d.openRate = 3.6; d.closeRate = 3.2;
      d.ang = deg(107); d.cur = 1; d.target = 1; d.nudge = 0;   // v4.16 (19번): 바깥쪽 ~107° 활짝 개방 고정
      var len = d.gateLen || 0.8;
      try {
        d.root.updateWorldMatrix(true, false);
        var hp = new THREE.Vector3().setFromMatrixPosition(d.root.matrixWorld);
        d.hx = hp.x; d.hz = hp.z; d.ready = true;
        var best = d.dir, bestScore = -1e9;
        [1, -1].forEach(function(sg){
          // 루트(g)가 회전(ry)돼 있으므로 실제 문짝 끝점은 루트 회전까지 더한 각도로 계산
          var angW = d.root.rotation.y + d.base + sg * d.ang;
          var axW = d.hx, azW = d.hz;
          var tx2 = axW + len * Math.cos(angW), tz2 = azW - len * Math.sin(angW);
          var inside = (FENCE_POLY && pipW(tx2, tz2, FENCE_POLY)) ? 1 : 0;
          var score = (inside === 0 ? 100 : 0);   // 바깥쪽을 향하는 쪽을 고른다 (관통 불가 · 운동장 안쪽을 막지 않음)
          if (score > bestScore){ bestScore = score; best = sg; }
        });
        d.dir = best;
        if (d.leaf) d.leaf.rotation.y = d.base + d.dir * d.ang;
      } catch (e) {}
    });
    v37SyncGateCols();
    try { if (NAV.ready) navBuild(); } catch (eNav) {}
  }
  /* v4.16 (19번): 항상-열림 문짝 2개를 실제 충돌 세그먼트로 등록 (관통 0% · 끼임 0%) */
  function v37SyncGateCols(){
    /* 정문 문짝은 항상 활짝 열린 장식 — 충돌 세그먼트를 넣지 않는다 (사람·강아지 끼임 0, 목줄 끊김 0) */
    if (typeof COLL === 'undefined' || !COLL || typeof GATE === 'undefined' || !GATE) return 0;
    for (var i = COLL.segs.length - 1; i >= 0; i--) if (COLL.segs[i] && (COLL.segs[i].gate || COLL.segs[i].tag === 'gate')) COLL.segs.splice(i, 1);
    return 0;
  }
  function v4GateWant(isOpen){   // 정문: 다가가면 저절로 열리고, 사람과 목줄 아이가 둘 다 지나가 멀어져야 닫힌다
    var s = GATE.segs; if (!s || s.length < 2 || !S.human) return true;
    var ax = s[0].ax, az = s[0].az, bx = s[1].ax, bz = s[1].az, H = S.human.root.position;
    function dist(p){ return segPtDist(p.x, p.z, ax, az, bx, bz); }
    function side(p){ return (bx - ax) * (p.z - az) - (bz - az) * (p.x - ax) > 0; }
    if (dist(H) < (isOpen ? 2.3 : 1.8)) return true;
    var mine = [ESCORT.phase !== 'idle' && ESCORT.guest, S.strolling && S.strollGuest];
    for (var i = 0; i < mine.length; i++){
      var d = mine[i]; if (!d || !d.root || !d.root.visible) continue;
      if (dist(d.root.position) < 1.3 || (isOpen && side(d.root.position) !== side(H))) return true;   // 아직 건너오는 중
    }
    return ROSTER.npcs.some(function(n){ return n.root.visible && dist(n.root.position) < (isOpen ? 1.1 : 0.8); });
  }
  function v37GateToggle(){
    if (typeof GATE === 'undefined' || !GATE || !GATE.doors || !GATE.doors.length) return;
    var nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (GATE.lockUntil && nowMs < GATE.lockUntil) return;   // 2026-12-26: 연속 터치·중복 진입 락(0.45초)
    GATE.lockUntil = nowMs + 450;
    var fullyOpen = true; GATE.doors.forEach(function(d){ if (d.target < 0.5 || d.cur < 0.95) fullyOpen = false; });
    var wantOpen = !fullyOpen;   // 완전히 열려 있을 때만 닫기 · 닫힘/여는 중이면 탭 1번에 즉시 열기
    GATE.doors.forEach(function(d){ d.target = wantOpen ? 1 : 0; d.hold = !wantOpen; });
    GATE.pass = wantOpen;        // 애니메이션과 분리 — 누르는 즉시 통과 가능
    toast(wantOpen ? '정문을 열었어요 — 직접 닫을 때까지 열려 있어요' : '정문을 닫았어요');
  }
  function v37GateUnder(cx, cy, propKey){
    // 2026-12-26: 이 터치가 정문 히트박스에 닿는지 (똥·들쥐·잡초 우선권 유지 — 그것들은 정문보다 먼저)
    if (typeof GATE === 'undefined' || !GATE || !GATE.pick || !S.camera) return false;
    v4PointerNdc(cx, cy, _ndc);   // v4 수정: CSS 가로 회전(v4-land) 보정 포함
    _ray.setFromCamera(_ndc, S.camera);
    var pri = v37PriHits();
    if (pri.length && _ray.intersectObjects(pri, false).length) return false;
    var gh = _ray.intersectObject(GATE.pick, false);
    if (!gh.length) return false;
    /* v4 QA Q8(12-28): 정문 히트박스가 커서 바로 옆 작은 덤불(자연물)·소품의 롱프레스 편집을 가로채지 않게
       — 광선이 소품에 정문보다 먼저 닿으면(소품이 더 가까우면) 정문 우선을 해제 */
    if (propKey && OP.props && OP.props[propKey] && OP.props[propKey].hit){
      var ph = _ray.intersectObject(OP.props[propKey].hit, false);
      if (ph.length && ph[0].distance < gh[0].distance - 0.02) return false;
    }
    return true;
  }
  function v37SetupGatePick(){
    if (!P2.hitMat || !GATE || !GATE.center) return;
    if (P2.pick.some(function(m){ return m.userData && m.userData.pick && m.userData.pick.type === 'gate'; })) return;
    var segs = GATE.segs || []; if (!segs.length) return;
    var dx = segs[0].bx - segs[0].ax, dz = segs[0].bz - segs[0].az, len = Math.hypot(dx, dz) || 0.8;
    var ry = Math.atan2(-dz, dx);
    // 2026-12-26: 정문 터치 히트박스 확대 — 문짝(2.54 wu)+문틀 여유 0.36 · 높이 1.5 · 앞뒤 1.1 wu
    var box = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.9, len * 2 + 0.36), 1.5, 1.1), P2.hitMat);
    box.position.set(GATE.center.x, 0.75, GATE.center.z); box.rotation.y = ry;
    box.userData.pick = { type: 'gate', ref: null };
    S.scene.add(box); P2.pick.push(box); GATE.pick = box;
  }
