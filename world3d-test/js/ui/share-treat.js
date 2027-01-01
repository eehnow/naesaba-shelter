/* world3d-test · js/ui/share-treat.js — 수확한 작물로 아이들과 간식 나눠 먹기
   · function 선언만 둡니다. 수확 직후 '누구한테 줄까?' → 아이에게 달려가기(기존 달리기·체력) → 먹이기 */
'use strict';
  function v4ShareBad(sp){
    var s = String(sp || '') + ' ';
    try { s += v35PlantLabel(sp); } catch (e) {}
    return /양파|마늘|포도|건포도|부추|쪽파|대파|초콜릿|커피|아보카도|마카다미아|자일리톨|onion|garlic|grape|choc|coffee|avocado/i.test(s);
  }
  function v4ShareReset(){
    var st = V4SHARE; if (!st) return;
    try { if (st.food) st.food.visible = false; } catch (e1) {}
    try { v4ShareFade(false); } catch (e2) {}
    try { v4CutEarlyEnd(); } catch (e3) {}
    (st.hold || []).forEach(function(d){ try { if (d && d.root){ d.root.position.y = 0; d.waitU = 1200; d.tgt = null; } } catch (e4) {} });
    (st.temps || []).forEach(function(d){
      try {
        d.dead = true; if (d.root && d.root.parent) d.root.parent.remove(d.root); v4AORemove(d.root);
        [[ROSTER.npcs, d], [ROSTER.dogs, d], [P2.pick, d.hit]].forEach(function(q){ var i = q[0].indexOf(q[1]); if (i >= 0) q[0].splice(i, 1); });
        if (d.coatRoot && window.PetCoats) PetCoats.drop(d.coatRoot);
        if (d.mixer) d.mixer.stopAllAction();
      } catch (e5) {}
    });
    st.active = false; st.phase = ''; st.pickMode = false; st.hold = []; st.temps = []; st.list = []; st.food = null; st.body = null; st.sel = null;
  }
  function v4ShareFade(on){
    try {
      if (!S.human || !S.human.model) return;
      if (!V4SHARE.origMat) V4SHARE.origMat = [];
      if (on){
        if (V4SHARE.faded) return; V4SHARE.faded = true; V4SHARE.origMat = [];
        S.human.model.traverse(function(o){ if (o.isMesh && o.material && !o.material.__shT){ var m = o.material.clone(); m.__shT = 1; V4SHARE.origMat.push({ o: o, m: o.material }); m.transparent = true; m.opacity = 0.42; m.depthWrite = false; o.material = m; } });
      } else if (V4SHARE.faded){
        V4SHARE.faded = false; (V4SHARE.origMat || []).forEach(function(p){ try { p.o.material = p.m; } catch (e) {} }); V4SHARE.origMat = [];
      }
    } catch (e) {}
  }
  function v4SnackMap(){   // 아이별 마지막 간식 시각 — 이 폰에만 (v:1 저장값은 안 건드림)
    try { var m = JSON.parse(localStorage.getItem('naesaba-v4-snacked') || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; }
  }
  function v4SnackMark(d){
    try { if (!d || !d.name) return; var m = v4SnackMap(); m[d.name] = Date.now(); localStorage.setItem('naesaba-v4-snacked', JSON.stringify(m)); } catch (e) {}
  }
  function v4ShareRec(){   // 간식 못 먹은 아이(없으면 먹은 지 가장 오래된 아이) 중에서 랜덤
    try {
      var m = v4SnackMap(), min = Infinity, pool = [];
      (v4PickFind('') || []).forEach(function(d){ var t = m[d.name] || 0; if (t < min){ min = t; pool = [d]; } else if (t === min) pool.push(d); });
      if (pool.length) return pool[(Math.random() * pool.length) | 0];
    } catch (e) {}
    try { return v4CareRandPick(); } catch (e2) {}
    return null;
  }
  function v4ShareSheetHtml(){
    V4SHARE.sheetAt = Date.now();
    var rec = v4ShareRec(), rn = rec ? (v4NameSay(rec.name) || '아이') : '';
    var h = '<div class="v4wk">';
    h += '<p class="v4s-sub" style="padding:0 2px 8px">' + escAttr(V4SHARE.label || '간식') + '으로 아이들과 나눠 먹어요. 누구한테 줄까요?</p><div class="v4wk-row">';
    if (rec){
      var ph = ''; try { var rd = rec.id ? (v4DogById(rec.id) || rec) : rec; if (rd && rd.id) ph = v4FeedPhotos(rd.id)[0] || ''; } catch (eP) {}
      h += '<div class="v4wk-card v4wk-rec"><div class="v4wk-dog"><span class="v4wk-ava" aria-hidden="true">' + (ph ? '<img src="' + escAttr(ph) + '" alt="" loading="lazy" onerror="this.remove()">' : escAttr(rn.charAt(0))) + '</span><span class="v4wk-tx"><b>' + escAttr(rn) + '</b><small>추천 아이</small></span></div>' +
        '<button type="button" class="v4wk-btn" data-care="feedrec" data-qid="' + escAttr(rec.id || '') + '" data-qname="' + escAttr(rec.name) + '" data-qroom="' + escAttr(rec.room || '') + '">이 아이한테 주기</button></div>';
    }
    h += '<button type="button" class="v4wk-card v4wk-pick" data-care="feedpick"><span class="v4wk-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 L21 21"/></svg></span><b>아이 직접<br>고르기</b></button>';
    h += '</div></div>';
    return h;
  }
  function v4ShareStart(sp){
    if (!sp || v4ShareBad(sp)) return false;
    if (V4SHARE.active) v4ShareReset();
    V4SHARE.active = true; V4SHARE.phase = 'pick'; V4SHARE.sp = sp; V4SHARE.label = '';
    try { V4SHARE.label = v35PlantLabel(sp); } catch (e) {}
    V4SHARE.hold = []; V4SHARE.temps = []; V4SHARE.list = []; V4SHARE.pickMode = false;
    try { V4.sheetKind = 'sharefeed'; v4OpenSheet('누구한테 줄까?', v4ShareSheetHtml()); var sh = v4Dom('v4sheet'); if (sh) sh.classList.add('wk-care'); } catch (e0) { v4ShareReset(); return false; }
    return true;
  }
  function v4SharePickOpen(){
    if (!V4SHARE.active) return false;
    V4SHARE.pickMode = true; V4SHARE.phase = 'search';
    v4CloseSheet();
    try { v4PickOpen(''); var i = v4Dom('v4-chat-input'); if (i){ i.placeholder = '간식 줄 아이 이름이나 초성'; i.setAttribute('aria-label', '간식 줄 아이 이름이나 초성'); } } catch (e) { V4SHARE.pickMode = false; }
    return true;
  }
  function v4ShareBodyFor(d, nm){
    var arr = (ROSTER && ROSTER.npcs) || [];
    for (var i = 0; i < arr.length; i++){ var n = arr[i]; if (n && n.name === d.name && n.model && n.root && n.root.parent && !n.bond && !n.inside) return { d: n, temp: false }; }
    try {
      if (ESCORT && ESCORT.guest && ESCORT.guest.name === d.name && ESCORT.guest.root && ESCORT.guest.root.parent) return { d: ESCORT.guest, temp: false };
    } catch (eG) {}
    var room = (function(){ try { return v4PickRoom(d.room); } catch (e) { return d.room; } })();
    var k = null;
    try { if (ROSTER.kennels && ROSTER.kennels[room]) k = ROSTER.kennels[room]; } catch (eK) {}
    try { if (!k && V52.rooms && V52.rooms[d.room]) k = v52EscK(d.room, d.name); } catch (eK2) {}
    if (!k) return null;
    var g = null; try { g = v35MakeGuest(k, d.name); } catch (eM) {}
    if (!g || !g.root) return null;
    var sp = null;
    try {
      if (k.room52 && V52.rooms && V52.rooms[k.room52]) sp = V52.rooms[k.room52].exitSpot;
      else { var side = 'm'; try { side = v49SideOf(k); } catch (eS) {} sp = v49ApproachOf(side); }
    } catch (eSp) {}
    if (!sp) sp = { x: 5.35, z: 0.15 };
    var ni = (NAV && NAV.ready && typeof navNearestFree === 'function') ? navNearestFree(sp.x, sp.z, 80, true) : -1;
    if (ni >= 0){ var c = navCellXZ(ni); sp = { x: c.x, z: c.z }; }
    g.root.position.set(sp.x, 0, sp.z);
    try {
      ROSTER.npcs.push(g); ROSTER.dogs.push(g);
      var hit = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.24, (g.height || 0.45) * 0.55), 10, 8), P2.hitMat); hit.position.y = (g.height || 0.45) * 0.55; hit.userData.pick = { type: 'dog', ref: g }; g.root.add(hit); P2.pick.push(hit); g.hit = hit;
      v4AOAdd(g.root, Math.max(0.13, (g.height || 0.45) * 0.34), 0.95, { y: 0.02, kind: 'npc', ref: g });
    } catch (eAd) {}
    g.npc = true; g.waitU = 999999; g.tgt = null;
    V4SHARE.temps.push(g);
    return { d: g, temp: true };
  }
  function v4ShareBusy(){   // 가는 중·먹이는 중: 바닥을 잘못 톡 해도 끊기지 않게
    return !!(window.V4SHARE && V4SHARE.active && (V4SHARE.phase === 'travel' || V4SHARE.phase === 'feed'));
  }
  function v4ShareChoose(d){
    if (!V4SHARE.active || !d) return false;
    V4SHARE.pickMode = false; V4SHARE.phase = 'travel'; V4SHARE.sel = { id: d.id || '', name: d.name, room: d.room || '' };
    try { v4CloseSheet(); v4ActHide(); } catch (e0) {}
    try { v4BarClose(false); } catch (eBar) {}
    var nm = v4NameSay(d.name) || '아이';
    var body = null; try { body = v4ShareBodyFor(d, nm); } catch (eB) {}
    if (!body || !S.human){ v4Toast(nm + '한테 지금은 갈 수 없어요', null, 1800, 'shareno'); v4ShareReset(); return false; }
    V4SHARE.body = body;
    var p = body.d.root.position, tx = p.x, tz = p.z + 0.55;
    var ni = (NAV && NAV.ready) ? navNearestFree(tx, tz, 50, true) : -1;
    if (ni >= 0){ var c = navCellXZ(ni); tx = c.x; tz = c.z; }
    V4SHARE.goal = null;
    try { startTapWalk(tx, tz, true); V4SHARE.goal = S.tapGoal; } catch (eW) {}
    V4SHARE.travelT = performance.now() + 25000;
    try { v4CutStart('feed'); } catch (eCz) {}   // 간식 주기처럼 고르자마자 줌인
    return true;
  }
  function v4ShareSpotFront(){
    var H = S.human.root.position, cam = S.camera ? S.camera.position : { x: H.x, z: H.z + 3 };
    var dx = H.x - cam.x, dz = H.z - cam.z, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    var spots = [[0.55, 0], [0.5, 0.38], [0.5, -0.38], [0.42, 0.65], [0.42, -0.65]];
    for (var i = 0; i < spots.length; i++){
      var f = spots[i][0], s = spots[i][1], x = H.x + dx * f - dz * s, z = H.z + dz * f + dx * s;
      if (NAV && NAV.ready && !navReachable(x, z)) continue;
      if (typeof v37GroundOK === 'function' && !v37GroundOK(x, z, false, false)) continue;
      return { x: x, z: z };
    }
    return { x: H.x + dx * 0.45, z: H.z + dz * 0.45 };
  }
  function v4ShareAnimalMove(c, dt){
    var d = c.d, p = d.root.position, dx = c.tx - p.x, dz = c.tz - p.z, dd = Math.hypot(dx, dz);
    d.tgt = null; d.waitU = 999999;
    if (dd < 0.05){ p.x = c.tx; p.z = c.tz; if (c.ty != null) p.y = c.ty; return true; }
    var st = Math.min(dd, 1.35 * dt);
    p.x += dx / dd * st; p.z += dz / dd * st;
    var yaw = Math.atan2(dx, dz), q = ((yaw - d.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    d.root.rotation.y += q * Math.min(1, 8 * dt);
    try { if (d.actions && d.actions.Walk && d.cur !== d.actions.Walk){ if (d.cur) d.cur.fadeOut(0.15); d.cur = d.actions.Walk; d.cur.reset().fadeIn(0.15).play(); } } catch (e) {}
    return false;
  }
  function v4ShareFaceCam(d){
    if (!d || !d.root || !S.camera) return;
    var p = d.root.position, H = S.human ? S.human.root.position : p, cx = S.camera.position.x, cz = S.camera.position.z;
    var ax = (cx - p.x) * 0.55 + (H.x - p.x) * 0.45, az = (cz - p.z) * 0.55 + (H.z - p.z) * 0.45;
    d.root.rotation.y = Math.atan2(ax, az);
  }
  function v4ShareFeedEnd(){
    var st = V4SHARE, nm = v4NameSay(st.sel && st.sel.name) || '아이';
    var withTxt = nm + (function(){ try { return v4WithParticle(nm); } catch (e) { return '와'; } })() + ' 친구들이 맛있게 먹었어요';
    try { v4Toast(withTxt, null, 2800, 'sharetreat'); } catch (eT) {}
    try { showBubble(st.body && st.body.d && st.body.d.key ? st.body.d.key : 'guest', '냠냠! 고마워요', 2200, 'happy'); } catch (eB) {}
    /* 연결 지점: Claude — 수확 간식 나눔 기록·보상 서버 저장 (지금은 로컬 연출만) */
    try { if (typeof window.v4ShareServerHook === 'function') window.v4ShareServerHook({ dog: st.sel, crop: st.sp, count: (st.list || []).length }); } catch (eH) {}
    v4ShareReset();
  }
  function v4ShareFeedBegin(){
    var st = V4SHARE, body = st.body && st.body.d; if (!body || !S.human) { v4ShareReset(); return; }
    st.phase = 'feed'; st.idx = 0;
    var spot = v4ShareSpotFront();
    st.spot = spot;
    var chosen = { d: body, tx: spot.x, tz: spot.z, ty: 0.02, act: 'munch' };
    st.list = [chosen];
    var H = S.human.root.position;
    var all = ((ROSTER && ROSTER.npcs) || []).concat(ESCORT && ESCORT.guest ? [ESCORT.guest] : []).filter(function(d){
      if (!d || !d.model || !d.root || !d.root.parent || d.inside || d === body || st.temps.indexOf(d) >= 0) return false;
      return Math.hypot(d.root.position.x - H.x, d.root.position.z - H.z) < 5.0;
    });
    all.sort(function(a, b){ return Math.hypot(a.root.position.x - H.x, a.root.position.z - H.z) - Math.hypot(b.root.position.x - H.x, b.root.position.z - H.z); });
    var nMax = 5 - 1, slots = [[-0.42, 0.16], [0.42, 0.16], [-0.30, -0.22], [0.30, -0.22]];
    all.slice(0, nMax).forEach(function(d, i){
      var sl = slots[i] || [0, 0];
      st.list.push({ d: d, tx: spot.x + sl[0], tz: spot.z + sl[1] + 0.10, ty: 0.02, act: 'munch' });
    });
    st.list.forEach(function(c){ st.hold.push(c.d); try { v4ReactPlay ? 0 : 0; } catch (e) {} try { v4CutStart('feed'); } catch (eC) {} });
    try { v4ShareFade(true); } catch (eF) {}
    st.itemT = 0; st.itemPhase = 'come';
  }
  function v4ShareTick(dt, now){
    var st = V4SHARE; if (!st || !st.active) return;
    if (st.phase === 'travel'){
      if (now > st.travelT){ v4ShareReset(); return; }
      if (S.tapActive && S.tapGoal && st.goal && S.tapGoal !== st.goal){ v4ShareReset(); return; }
      var b = st.body && st.body.d; if (!b || !b.root || !b.root.parent){ v4ShareReset(); return; }
      var H = S.human.root.position, dd = Math.hypot(b.root.position.x - H.x, b.root.position.z - H.z);
      if (!S.tapActive && (dd < 1.5 || (!S.tapTarget))) { v4ShareFeedBegin(); }
      return;
    }
    if (st.phase !== 'feed' && st.phase !== 'eat') return;
    if (!S.human){ v4ShareReset(); return; }
    var c = st.list[st.idx]; if (!c){ v4ShareFeedEnd(); return; }
    var d = c.d; if (!d || !d.root || !d.root.parent){ st.idx++; st.itemPhase = 'come'; return; }
    var arrived = v4ShareAnimalMove(c, dt || 0.016);
    if (st.itemPhase === 'come'){
      if (arrived){ st.itemPhase = 'eat'; st.itemT = now + 1600; v4SnackMark(d); try { v4ReactPlay(d, 'munch', 1.8); } catch (eR) {} try { var F = v4PetFood(v4BubIsCat(d)); F.visible = true; F.position.set(d.root.position.x, d.root.position.y + (d.height || 0.45) * 0.45, d.root.position.z); F.scale.setScalar(Math.max(1.0, Math.min(1.6, (d.height || 0.45) * 3.0))); st.food = F; } catch (eFd) {} }
    } else if (st.itemPhase === 'eat'){
      try { v4ShareFaceCam(d); var F = st.food; if (F && F.visible){ F.position.set(d.root.position.x, d.root.position.y + (d.height || 0.45) * 0.42, d.root.position.z); } } catch (eFe) {}
      if (now >= st.itemT){
        try { if (st.food) st.food.visible = false; } catch (eH2) {}
        st.itemPhase = 'happy'; st.itemT = now + 750;
        try { v4ReactPlay(d, 'wag', 1.2); } catch (eWag) {}
        try { showBubble(d === (st.body && st.body.d) ? (d.key || 'guest') : (d.key || ('sh' + st.idx)), '♥', 1100, 'happy'); } catch (eHb) {}
      }
    } else if (st.itemPhase === 'happy'){
      if (now >= st.itemT){ st.idx++; st.itemPhase = 'come'; if (st.idx >= st.list.length) v4ShareFeedEnd(); }
    }
  }
