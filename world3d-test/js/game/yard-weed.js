/* world3d · js/game/yard-weed.js — 잡초 저장·자라기·뽑기 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37WeedStore(){
    try { if (typeof ST !== 'undefined' && ST.data){ if (!ST.data.weeds || ST.data.weeds.v !== 1) ST.data.weeds = { v: 1, day: '', pulled: [] }; return ST.data.weeds; } } catch (e) {}
    return null;
  }
  function v37WeedDayStart(){
    var st = v37WeedStore(); var dk = dayKey();
    V37CRIT.weeds.forEach(function(w){ if (w.wrap && w.wrap.parent) w.wrap.parent.remove(w.wrap); });
    V37CRIT.weeds = V4DECO.slice(); V37CRIT.weedSpots = [];
    if (!st){ V37CRIT.weedDay = dk; return; }
    if (st.day !== dk){ st.day = dk; st.pulled = []; try { stSave(); } catch (e) {} }
    V37CRIT.weedDay = dk;
    var r = Math.random;   // 2027-01-02: 날마다 같은 자리 고정 → 불러올 때마다 랜덤
    var spots = [];
    for (var t = 0; t < 600 && spots.length < 20; t++){   // #76: 상한 20개 캡
      var x = -13.8 + r() * 27.6, z = -10.4 + r() * 20.8;
      if (!v37GroundOK(x, z, false, true)) continue;
      if (NAV.ready && !navReachable(x, z)) continue;
      var ok = true; for (var q = 0; q < spots.length; q++) if (Math.hypot(x - spots[q].x, z - spots[q].z) < 0.6){ ok = false; break; }
      if (ok) spots.push({ x: x, z: z, i: spots.length });
    }
    V37CRIT.weedSpots = spots;
    v35LoadFile('assets/nature3/nat_small_weed.glb', function(g1){
      v35LoadFile('assets/nature3/nat_tall_weed.glb', function(g2){
        spots.forEach(function(s){
          var id = dk + ':' + s.i;
          var tall = (s.i % 4 === 0);
          var wrap = v37CritterWrap(tall ? g2 : g1, tall ? 0.24 : 0.17);
          wrap.rotation.y = (v35Hash(id) % 360) * Math.PI / 180;
          wrap.userData.wind = 1;
          V37CRIT.weeds.push({ id: id, wrap: v4WeedStem(wrap, s.x, 0.03, s.z), x: s.x, z: s.z, y: 0.10, r: 0.15, pulled: false });
        });
        try { v36WindScan(); } catch (eW) {}
      });
    });
  }
  function v4WeedDecoAdd(d){ d.deco = true; d.id = d.key; d.pulled = false; V4DECO.push(d); V37CRIT.weeds.push(d); }
  function v4OnRoad(x, z){ if (!_roadW) _roadW = DIRT_ROADS.map(function(p){ return [wx(p[0]), wz(p[1])]; }); return pipW(x, z, _roadW); }
  function v4WeedSpot(w){   // 다시 자랄 빈자리: 길·건물·화단·강·후원품·다른 풀·사람 곁이 아닌 곳
    var near = function(o, d){ return Math.hypot(o.x - p.x, o.z - p.z) < d; }, open = function(q){ return v37GroundOK(p.x + q[0] * w.r, p.z + q[1] * w.r, false, false); }, H = S.human && S.human.root.position, p;
    for (var i = 0; i < 40; i++){
      p = v37RandomGroundPoint(true); if (!p) return null;
      if (!v4PoopSpotOk(p.x, p.z) || v4OnRoad(p.x, p.z) || (H && near(H, 1.5)) || ![[1, 1], [1, -1], [-1, 1], [-1, -1]].every(open)) continue;
      if (V37CRIT.weeds.some(function(o){ return o !== w && !o.pulled && near(o, o.r + w.r + 0.2); })) continue;
      if (OP_PROPS.some(function(k){ var o = OP.props[k]; return o && !o.stored && !o.picked && near(o, w.r + 0.45); })) continue;
      return p;
    }
    return null;
  }
  function v4WeedRegrow(w){
    if (V37CRIT.weeds.indexOf(w) < 0) return;   // 날이 바뀌어 새로 깔린 뒤
    var p = v4WeedSpot(w) || { x: w.x, z: w.z };
    if (w.deco) w.show(true, p);
    else { w.x = p.x; w.z = p.z; w.wrap.position.set(p.x, 0.03, p.z); S.scene.add(w.wrap); P2.fx.push({ obj: w.wrap, t: 0, dur: 0.42, from: 0.10, to: 1, kind: 'scale' }); }
    w.pulled = false;
  }
  function v4WeedStem(o, x, y, z){   // 뽑히는 한 포기 (크기 1 상자에 담아 뿅 줄어든다)
    var g = new THREE.Group(); o.position.set(0, 0, 0); o.visible = true; g.add(o); g.position.set(x, y, z); S.scene.add(g);
    return g;
  }
  function v4WeedDecoProp(pr){   // 운영자가 옮길 수 있는 풀 — 자리는 늘 화면의 소품을 따라간다
    if (!pr || !/nat3_\d+_nat_/.test(pr.key) || /tree|fallen_log|moss_rock|pebbles/.test(pr.key)) return;
    var P = pr.mesh.position, b = new THREE.Box3().setFromObject(pr.mesh).getSize(new THREE.Vector3());
    var d = pr.weed = { key: pr.key, pr: pr, y: b.y / 2, r: Math.max(b.x, b.y, b.z) / 2,
      show: function(on, p){ pr.picked = !on; if (p){ P.x = p.x; P.z = p.z; v36SyncHit(pr); } v4PropVis(pr, on && !pr.stored); },
      copy: function(){ return v4WeedStem(pr.mesh.clone(true), P.x, P.y, P.z); } };
    ['x', 'z'].forEach(function(k){ Object.defineProperty(d, k, { get: function(){ return P[k]; } }); });
    v4WeedDecoAdd(d);
  }
  function v4WeedDecoBelt(list, inst, tp){   // 흙길 가장자리 풀 (InstancedMesh 한 줄 = 한 포기)
    list.forEach(function(e, i){
      var m = new THREE.Matrix4(), s = e.s / Math.max(tp.sx, tp.sy, tp.sz); inst.getMatrixAt(i, m);
      var d = { key: 'b' + V4NATBELT.indexOf(e), x: e.x, z: e.z, y: 0.03 + tp.sy * s / 2, r: e.s / 2,
        show: function(on, p){ if (p) m.setPosition(d.x = p.x, 0.03, d.z = p.z); inst.setMatrixAt(i, on ? m : new THREE.Matrix4().makeScale(0, 0, 0)); inst.instanceMatrix.needsUpdate = true; },
        copy: function(){ var o = new THREE.Mesh(tp.geo, tp.mat); o.rotation.y = deg(e.r); o.scale.setScalar(s); return v4WeedStem(o, d.x, 0.03, d.z); } };
      v4WeedDecoAdd(d);
    });
  }
  function v4WeedUp(w){ return !w.pulled && !(w.pr && (w.pr.stored || OP.props[w.key] !== w.pr)); }
  function v4WeedAuto(){ return (V37CRIT.weeds || []).filter(function(w){ return !w.deco && !w.pulled; }); }
  /* 톡 한 자리(_ray)의 풀 — px = 손끝 여유(화면 점) · far = 그보다 앞에 있는 것만 */
  function v4WeedAt(px, far){
    if (V52.active || V52.kennel) return null;   // 방·견사 안을 보는 중
    var best = null, bs = 1, R = _ray.ray, k = px * 2 * Math.tan(S.camera.fov * Math.PI / 360) / (S.camera.zoom * v4LayoutSize().h);
    V37CRIT.weeds.forEach(function(w){
      if (!v4WeedUp(w)) return;
      _hitV.set(w.x, w.y, w.z); var t = _hitV.sub(R.origin).dot(R.direction); if (t <= 0 || t > far) return;
      var s = R.distanceToPoint(_hitV.set(w.x, w.y, w.z)) / Math.max(w.r, k * t);
      if (s < bs){ bs = s; best = w; }
    });
    return best;
  }
  function v4WeedTap(w){   // 풀을 톡 → 안내 표시 + 바로 그 풀 쪽으로 달려간다 (피로도 이동 규칙 그대로)
    if (w.pr) return v4PropTap(w.pr.key);
    if (v4FeedIsOpen()) return true;
    v4WeedAsk(w);
    try { if (v4WeedUp(w)) v4WeedGo(w); } catch (e) {}
    return true;
  }
  function v4WeedAsk(w){ if (!v4FeedIsOpen()) v4ToastNow('잡초 뽑기 ›', function(){ v4WeedGo(w); }, 4000, 'weed:' + w.id); return true; }
  function v4WeedGo(w){   // 안내를 톡 → 바로 그 풀을 뽑으러
    if (!v4WeedUp(w) || !S.human) return;
    var sp = v4WorkSpot(w), x = sp.x, z = sp.z;   // 풀 바로 앞에 서서
    if (NAV.ready && !navReachable(x, z)){ var i = navNearestFree(w.x, w.z, 90, true), c = i >= 0 && navCellXZ(i); if (c){ x = c.x; z = c.z; } }   // 강 건너·울타리 너머 풀은 갈 수 있는 가장 가까운 자리에서
    w.at = { x: x, z: z };
    if (S.strolling){ v4StrollDetourGo('weed', w, x, z); return; }
    v4EscortCancelEarly('weed');
    if (!v4EscortActive() && v4HardBusy()) return;
    S.pendingWeed = w; startTapWalk(x, z, true);
  }
  function v37TapWeed(w){
    if (!w || w.pulled || !S.human) return;
    v4EscortCancelEarly('weed');   // 14차 ①
    var H = S.human.root.position;
    if (Math.hypot(H.x - w.x, H.z - w.z) > 0.5){ S.pendingWeed = w; v4WorkGo(w); if (V4GDRUN.act !== 'weed') toast('잡초한테 걸어가는 중...'); return; }
    v37PullWeed(w, false);
  }
  function v37PullWeed(w, walked){
    if (!w || w.pulled) return;
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번): 산책·동행·이동·다른 동작 중에는 딴짓 금지
    if (MOVE_ON && !v4WorkBegin('weed:' + w.id, V4PULL_T + v4WorkTurn(w), function(){ v37WeedDone(w); })) return;   // 뽑히는 순간 1회 지급
    try { v4CutStart('light'); } catch (eCwd) {}
    if (S.human) mvFaceTo(w.x, w.z);   // 1단계 코어: Movement 작업 응시
    try { v36PlayTool('weed', w, 1.55); } catch (eT) {}
    if (!MOVE_ON) v37WeedDone(w);
  }
  function v37WeedDone(w){
    if (w.pulled) return;
    w.pulled = true;
    setTimeout(function(){ v4WeedRegrow(w); }, V4WEED_BACK + Math.random() * V4WEED_BACK);
    if (!(V36_TOOL.anim && V36_TOOL.anim.target === w)){ if (w.deco) w.show(false); else if (w.wrap && w.wrap.parent) w.wrap.parent.remove(w.wrap); }   // 손에 들려 있으면 동작이 끝날 때 v4WorkClear 가 치운다
    var got = '잡초를 뽑았어요! ' + v4WonTx(5) + ' · +5 XP';
    addReward(5, 5, true);
    try { v4Sfx('weed'); } catch (eSwd) {}   /* 1단계 대개편: 잡초 퐁! = 09_lofi_pop #1 */
    sparkleAt(w.x, 0.16, w.z);
    if (typeof v4Toast === 'function') v4Toast(got, null, 3000, 'weeddone'); else toast(got);   // v4.16 (34번): 3초 유지
    showBubble('human', '쏙!', 1100);
  }
