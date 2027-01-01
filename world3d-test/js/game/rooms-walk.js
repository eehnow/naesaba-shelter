/* world3d · js/game/rooms-walk.js — 견사 산책·나가기·에스코트 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4KwClamp(k, x, z){   // 칸 벽에서 0.1 안쪽
    var c = k.cell, a = deg(c.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a), dx = x - k.cx, dz = z - k.cz;
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca, mu = Math.max(0, wl(c.w) / 2 - 0.1), mv = Math.max(0, wl(c.d) / 2 - 0.1);
    u = Math.max(-mu, Math.min(mu, u)); v = Math.max(-mv, Math.min(mv, v));
    return { x: k.cx + u * ca - v * sa, z: k.cz + u * sa + v * ca };
  }
  function v4KwRoute(){   // 지금 자리 → (있던 칸 문) → 복도 → 문 → 칸 안 → 목표 · 밖으로 새는 길뿐이면 null
    var k = V4KW.k, g = V4KW.goal, H = v4PkEscape() || S.human.root.position, end = [{ x: g.x, z: g.z }];
    if (k && v4InKennelNarrow(k, H.x, H.z)) return end;
    if (k && v4KenHasDoor(k)) end = [{ x: k.doorX, z: k.doorZ }, { x: k.inX, z: k.inZ }, { x: k.cx, z: k.cz }].concat(end);
    var to = k || { cx: g.x }, pts = v49RouteToKennelFrom(to, H.x, H.z).concat(end);
    if (v4RouteScan(H.x, H.z, pts).out) pts = v49RouteToKennelFrom(to, H.x, H.z, 'm').concat(end);
    return v4RouteScan(H.x, H.z, pts).out ? null : pts;
  }
  function v4KwGo(x, z){   // 목표가 견사 칸·복도 안이면 걷기 시작 → 목표 자리 · 아니면 null · 갈 수 없으면 false
    if (!S.human || !NAV.ready || S._arriving || S._v4NoDetour || S.strolling || v4EscortActive() || v4HardBusy()) return null;
    var k = v4KenAt(x, z, 0), cor = !k && v49InCorridor(x, z);
    if (!k && !cor) return null;
    if (V4PK.phase) v4PkEnd();
    if (MOVE_ON && v4WorkCancel()) toast('하던 일을 멈췄어요');
    var H = S.human.root.position, k0 = v4KenAt(H.x, H.z);
    if (k && k !== k0 && v4KenHasDoor(k)){ var st = v49KennelStand(k); x = st.x; z = st.z; k = null; cor = true; }   // 닫힌 견사 칸 톡 = 문 앞까지만
    V4KW.k = k; V4KW.from = (k0 && k0 !== k) ? k0 : null;
    V4KW.goal = k ? v4KwClamp(k, x, z) : { x: x, z: v49CorrZ(x) + Math.max(-0.2, Math.min(0.2, z - v49CorrZ(x))) };
    var pts = v4KwRoute();
    V4KW.last = { tx: +V4KW.goal.x.toFixed(3), tz: +V4KW.goal.z.toFixed(3), kennelId: k ? k.id : '', corridor: !!cor, doorTag: (k && v4KenHasDoor(k)) ? v52KenDoorTag(k.id) : '', routePoints: pts ? pts.length : 0, arrived: false, dist: null };
    if (!pts){ V4KW.on = false; V4KW.k = null; v4Toast('지금은 갈 수 없는 자리예요', null, 1800, 'kwno'); return false; }
    v4PkWalk(pts); V4KW.goal = S.tapGoal; V4KW.on = true;
    var side = v4SideOf(k); if (side) V4DOORF.out = { side: side, route: S.tapRoute };   // 9차 ⑧ 규칙 그대로: 반대쪽 통로 문은 닫힌 채
    v4KwDoor();
    return V4KW.goal;
  }
  function v4KwDoor(){   // 지금 지나야 하는 견사 문 1개만 — 나오는 칸 문 → 들어갈 칸 문
    var H = S.human.root.position, inFrom = V4KW.from && v4InKennelNarrow(V4KW.from, H.x, H.z), k = inFrom ? V4KW.from : V4KW.k;
    if (!inFrom && k && v4InKennelNarrow(k, H.x, H.z) && !V4KW.tag) k = null;   // 처음부터 그 칸 안이면 문을 열 일이 없다
    var tag = (k && v4KenHasDoor(k)) ? v52KenDoorTag(k.id) : '', f = V4DOORF.force;
    if (tag){ if (!(f && f.tag === tag)) V4DOORF.force = { tag: tag, until: Infinity }; V4KW.tag = tag; }
    else if (f && V4KW.tag && f.tag === V4KW.tag) V4DOORF.force = null;
  }
  function v4KwEnd(){   // 도착·취소: 내가 연 문만 원래대로 (들여다보는 견사가 있으면 그 문)
    V4KW.on = false; V4KW.from = null;
    var f = V4DOORF.force;
    if (!V4PK.phase && f && V4KW.tag && f.tag === V4KW.tag) V4DOORF.force = null;
    V4KW.tag = '';
  }
  function v4KwTick(){
    if (!V4KW.k && !V4KW.on) return;
    var H = S.human.root.position;
    if (V4KW.on){
      if (S.strolling || v4EscortActive() || V4PK.phase){ v4KwEnd(); V4KW.k = null; return; }
      if (S.tapActive && S.tapGoal === V4KW.goal){ v4KwDoor(); return; }
      if (S.tapActive){ v4KwEnd(); }   // 다른 곳으로 가기 시작
      else { var d = Math.hypot(H.x - V4KW.goal.x, H.z - V4KW.goal.z); V4KW.last.dist = +d.toFixed(3); V4KW.last.arrived = d < 0.25; v4KwEnd(); }
    }
    if (V4KW.k && !v4InKennelNarrow(V4KW.k, H.x, H.z)) V4KW.k = null;   // 칸에서 나왔다
  }
  function v4KwTap(gp){   // 견사 히트를 톡 했을 때 — 바닥이 칸·복도 안이면 걷기 (들여다보는 중인 견사는 기존처럼 피드)
    if (V4MAP.open) return false;
    var k = v4KenAt(gp.x, gp.z, 0);
    if (k && V52.kennel && V52.kennel.id === k.id) return false;
    if (k || v49InCorridor(gp.x, gp.z)) v4EscortCancelEarly('tap');   // 14차 ①: 견사 칸·복도 바닥 톡도 바닥 탭 이동
    var g = v4KwGo(gp.x, gp.z);
    if (g === null) return false;
    if (g){
      try { v4TapFxAt(g.x, g.z); } catch (eFx) {}
      if (k){
        var nms = (k.names || []).filter(Boolean);
        v4Toast(v52KenLabel(k) + (nms.length ? ' · ' + nms.slice(0, 3).join(', ') + (nms.length > 3 ? ' 외' : '') : '') + ' ›', nms[0] ? function(){ v4GoFeedByName(nms[0]); } : null, 2600, 'k:' + k.id);
      }
    }
    return true;
  }
  function v52Exit(){
    if (V52.kennel) return v52KennelExit();
    if (!V52.active) return false;
    var rm = V52.rooms[V52.active]; if (!rm || !S.human) return false;
    if (V52.exiting) return true;
    if (v52EscWaiting() && ESCORT.phase === 'out') return true;   // 12차 ①: 아이와 이미 나가는 중
    v4EscortCancelEarly('exit');   // 14차 ①: 데리러 가던 중에 [나가기] → 산책 접고 나간다
    V52.exiting = true;
    var ok = null;
    try { ok = startTapWalk(rm.exitSpot.x, rm.exitSpot.z); } catch (e) {}
    if (!ok || !S.tapActive){
      S.human.root.position.x = rm.exitSpot.x; S.human.root.position.z = rm.exitSpot.z;
      V52.exiting = false;
    }
    try { v4Toast('밖으로 나가요', null, 1200, 'v52out'); } catch (e2) {}
    return true;
  }
  function v52GoEnter(id){
    var rm = V52.rooms[id]; if (!rm || !S.human) return false;
    if (V52.active) return V52.active === id;
    v4EscortCancelEarly('room');   // 14차 ①
    if (typeof v4HardBusy === 'function' && v4HardBusy()) return false;
    if (S.strolling) stopStroll(true);
    var r = startTapWalk(rm.inSpot.x, rm.inSpot.z);
    if (!r) return false;
    V52.wantRoom = id;
    try { v4Toast(rm.name + ' 들어가요', null, 1300, 'v52go:' + id); } catch (e) {}
    return true;
  }
  function v52EscK(id, name){
    var rm = V52.rooms[id], it = null; if (!rm) return null;
    try { if (!V52.dogsBuilt) v52BuildRoomDogs(); } catch (e) {}
    (V52.dogs[id] || []).forEach(function(d){ if (d.name === name) it = d; });
    if (!it) return null;
    return V52ESC.last = { id: id, room52: id, full: rm.name, names: [it.name], items: [it], guestOut: false, cx: it.home.x, cz: it.home.z,
      inX: rm.doorIn.x, inZ: rm.doorIn.z, doorX: rm.doorOut.x, doorZ: rm.doorOut.z };
  }
  function v52EscLeg(a, b){ var r = planRoute(a.x, a.z, b.x, b.z); return (r && r.length) ? r : [{ x: b.x, z: b.z }]; }
  function v52EscOut(k){   // 문 밖 → 사무실동 출구 → 산책 시작 자리
    var ex = V52.rooms[k.room52].exitSpot;
    return v52EscLeg({ x: k.doorX, z: k.doorZ }, ex).concat(v52EscLeg(ex, v49YardStart()));
  }
  function v52EscWalkIn(k){   // 방 안 도착 자리까지 걷기 (견사 안에서 출발해도 문으로 나오는 기존 탭 이동 그대로)
    var s = V52.rooms[k.room52].inSpot;
    if (v4FeedIsOpen()) v4FeedClose();
    if (!startTapWalk(s.x, s.z, true) || !S.tapActive) return false;
    V52ESC.goal = { x: s.x, z: s.z };
    return true;
  }
  function v52EscWaiting(){ return !!(ESCORT.k && ESCORT.k.room52 && (ESCORT.phase === 'go' || ESCORT.phase === 'out')); }   // 아직 산책 시작 전
  function v52EscSame(x, z){   // 끼임에서 빠져나온 뒤 같은 목적지로 이어 걷는 것은 새 탭이 아니다
    var g = V52ESC.goal; return !!(g && Math.hypot(g.x - x, g.z - z) < 0.02);
  }
  function v52EscCancel(){   // 손님 제거 · 원본 다시 보임 · 이번에 넣은 대기열만 삭제 · 보상 0
    var k = ESCORT.k, g = ESCORT.guest, wid = ESCORT.walkId; if (!k || !k.room52) return false;
    if (g){ g.dead = true; if (g.root && g.root.parent) g.root.parent.remove(g.root); v4AORemove(g.root); }
    k.items.forEach(function(it){ it.root.visible = true; }); k.guestOut = false;
    ESCORT.phase = 'idle'; ESCORT.k = null; ESCORT.guest = null; ESCORT.greet = null; ROSTER.guest = null; ESCORT.path = null; ESCORT.guestName = null; ESCORT.walkId = '';
    ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0; V52ESC.goal = null;
    if (MOVE_ON){ Movement.unbindDog(); v4RouteBase(); }
    S.edgeDog = null; S.strollGuest = null;
    if (wid && !V52ESC.queued){
      var q = v4CareQueue();
      for (var i = q.length - 1; i >= 0; i--) if (q[i] && (q[i].walkId === wid || q[i].id === wid)) q.splice(i, 1);
      v4CareSave();
    }
    v4Toast('산책은 다음에 가요', null, 1600, 'esc52no');
    return true;
  }
  function v52EscInfo(){   // 검수용
    var k = ESCORT.k && ESCORT.k.room52 ? ESCORT.k : null, g = k && ESCORT.guest, l = k || V52ESC.last, H = S.human.root.position;
    return { active: !!k, room: l ? l.room52 : '', name: l ? l.names[0] : '', phase: ESCORT.phase, human: [+H.x.toFixed(3), +H.z.toFixed(3)],
      guest: g ? { name: g.name, pos: [+g.root.position.x.toFixed(3), +g.root.position.z.toFixed(3)], ready: !!g.ready, leashOK: v4GuestLeashReady(g) } : null,
      originalVisible: l ? !!l.items[0].root.visible : true };
  }
