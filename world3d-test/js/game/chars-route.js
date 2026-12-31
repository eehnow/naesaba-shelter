/* world3d · js/game/characters.js → js/game/chars-route.js — 경로 만들기·고르기 (characters.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4PolyCum(pts, closed){
    var cum = [0], t = 0, n = closed ? pts.length : pts.length - 1;
    for (var i = 0; i < n; i++){ var a = pts[i], b = pts[(i + 1) % pts.length]; t += Math.hypot(b.x - a.x, b.z - a.z); cum.push(t); }
    return { pts: pts, cum: cum, len: t };
  }
  function v4RouteBuild(ways){
    var w = [], i, k;
    for (i = 0; i < ways.length; i++) if (navReachable(ways[i][0], ways[i][1]) && !v36InRiver(ways[i][0], ways[i][1])) w.push({ x: ways[i][0], z: ways[i][1] });
    if (w.length < 4) return null;
    var pts = [];
    for (i = 0; i < w.length; i++){
      var a = w[i], b = w[(i + 1) % w.length], seg = planRoute(a.x, a.z, b.x, b.z);
      if (!seg || !seg.length) return null;
      pts.push(a);
      for (k = 0; k < seg.length - 1; k++) pts.push({ x: seg[k].x, z: seg[k].z });
    }
    /* 모서리 다듬기 — 다듬은 점이 길을 벗어나면 원래 모서리를 그대로 쓴다 */
    var sm = [];
    for (i = 0; i < pts.length; i++){
      var pv = pts[(i + pts.length - 1) % pts.length], c = pts[i], nx = pts[(i + 1) % pts.length];
      var q1 = { x: c.x * 0.75 + pv.x * 0.25, z: c.z * 0.75 + pv.z * 0.25 }, q2 = { x: c.x * 0.75 + nx.x * 0.25, z: c.z * 0.75 + nx.z * 0.25 };
      if (navReachable(q1.x, q1.z) && navReachable(q2.x, q2.z) && navLine(q1, q2)){ sm.push(q1); sm.push(q2); } else sm.push(c);
    }
    var o = v4PolyCum(sm, true);
    if (o.len < 4) return null;
    for (var d = 0; d < o.len; d += 0.12){   // 봉선포천 위 0 · 도달 불가 0 확인
      for (i = 0; i < sm.length - 1 && o.cum[i + 1] < d; i++);
      var p = sm[i], q = sm[(i + 1) % sm.length], f = (d - o.cum[i]) / ((o.cum[i + 1] - o.cum[i]) || 1);
      if (v36InRiver(p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f)) return null;
    }
    return o;
  }
  /* 구역 추첨 → 동선 교체 (V49_LOOP 자리에 끼워 넣어 말풍선·저장·복귀 코드가 그대로 동작) */
  function v4RoutePick(){
    V4ROUTE.on = false;
    if (!MOVE_ON || !NAV.ready) return null;
    var zone = V4ROUTE.force || Movement.pickZone(), list = V4ROUTE.ways[zone].slice();
    while (list.length){
      var v = list.splice((Math.random() * list.length) | 0, 1)[0], o = v4RouteBuild(v.p);
      if (!o){ if (V4ROUTE.fail.length < 20) V4ROUTE.fail.push(v.n); continue; }
      if (Math.random() < 0.5) o = v4PolyCum(o.pts.slice().reverse(), true);
      V49_LOOP.pts = o.pts; V49_LOOP.cum = o.cum; V49_LOOP.len = o.len; V49_LOOP.lane = 0; PATH_LEN = o.len;
      V4ROUTE.on = true; V4ROUTE.zone = zone; V4ROUTE.name = v.n; V4ROUTE.hist[zone]++;
      return V4ROUTE;
    }
    v4RouteBase();
    return null;
  }
  function v4RouteBase(){   // 기본 운동장 코스로 복귀
    if (V49_LOOP.lane === 0.20 && !V4ROUTE.on) return;
    var d = S.strollDist, b = S.strollBlend, e = S.strollEver;
    V4ROUTE.on = false; V4ROUTE.zone = ''; V4ROUTE.name = ''; V49_LOOP.lane = 0.20;
    initStrollPath();
    S.strollDist = d; S.strollBlend = b; S.strollEver = e;
  }
  function v4StrollReset(){
    V4STR.join = null; V4STR.js = 0; V4STR.still = 0; V4STR.fails = 0; V4STR.act = null; V4STR.actIn = 9 + Math.random() * 7;
    V4STR.pace = null; V4STR.paceLast = ''; V4STR.still0 = true;
    var H = S.human.root.position; S.strollDist = v49LoopNearestS(H.x, H.z);
  }
  function v4LoopPt(s){
    v49LoopPos(s, _strP); v49LoopPos(s + 0.06, _strQ);
    var tx = _strQ.x - _strP.x, tz = _strQ.z - _strP.z, l = Math.hypot(tx, tz) || 1, ln = V49_LOOP.lane || 0; tx /= l; tz /= l;
    return { x: _strP.x + tz * ln, z: _strP.z - tx * ln, tx: 0, tz: 0 };
  }
  function v4JoinPt(s){
    var j = V4STR.join, i = 0; while (i < j.pts.length - 2 && j.cum[i + 1] <= s) i++;
    var a = j.pts[i], b = j.pts[i + 1], f = Math.min(1, (s - j.cum[i]) / ((j.cum[i + 1] - j.cum[i]) || 1));
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, tx: 0, tz: 0 };
  }
  function v4StrollJoin(H, skip){
    S.strollDist = v49LoopNearestS(H.x, H.z) + (skip || 0);
    var g = v4LoopPt(S.strollDist), r = planRoute(H.x, H.z, g.x, g.z);
    if (!r || !r.length) r = [{ x: g.x, z: g.z }];
    V4STR.join = v4PolyCum([{ x: H.x, z: H.z }].concat(r), false); V4STR.js = 0; V4STR.joins++;
  }
  /* 지금 따라갈 앞쪽 지점 — 사람이 가까워진 만큼만 앞으로 나아간다 */
  function v4StrollTarget(dt){
    var H = S.human.root.position, p, k;
    var hold = Movement.get('human'), moving = hold && hold.frameSpd > 0.05;
    if (!V4STR.join){
      p = v4LoopPt(S.strollDist);
      if (Math.hypot(p.x - H.x, p.z - H.z) > 0.9) v4StrollJoin(H, 0);
    }
    V4STR.still = moving ? 0 : V4STR.still + dt;
    if (V4STR.still > 1.4){   // 막힘 워치독: 길을 다시 찾고, 계속 막히면 조금 앞에서 합류
      V4STR.still = 0; V4STR.fails++; v4StrollJoin(H, V4STR.fails > 1 ? 0.8 * V4STR.fails : 0);
    } else if (moving && V4STR.fails && !V4STR.join) V4STR.fails = 0;
    if (V4STR.join){
      for (k = 0; k < 12; k++){
        p = v4JoinPt(V4STR.js);
        if (V4STR.js >= V4STR.join.len || Math.hypot(p.x - H.x, p.z - H.z) >= V4STR_AHEAD) break;
        V4STR.js = Math.min(V4STR.join.len, V4STR.js + 0.03);
      }
      if (V4STR.js < V4STR.join.len || Math.hypot(p.x - H.x, p.z - H.z) > V4STR_AHEAD) return p;
      V4STR.join = null;
    }
    for (k = 0; k < 6; k++){
      p = v4LoopPt(S.strollDist);
      if (Math.hypot(p.x - H.x, p.z - H.z) >= V4STR_AHEAD) break;
      S.strollDist += 0.02;
    }
    return p;
  }
