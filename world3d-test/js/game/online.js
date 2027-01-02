/* world3d · js/game/online.js — 접속자·채팅 받기
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function presSend(){
    if (!NET.loggedIn || NET.presBusy || !S.human || !NET.user) return;
    if (w3pWait('psend')) return;
    NET.presBusy = true;
    var px = 292 + S.human.root.position.x * 20, py = 224 + S.human.root.position.z * 20;
    var stt = S.strolling ? 'stroll' : (S.tapActive ? 'walk' : 'idle');
    var body = { user_id: NET.user.id, nickname: (NET.profile && NET.profile.nickname) || '', level: P2.level || 1,
      x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10, state: stt };
    try { body.avatar_equip = v36PresEquip(); } catch (ePos) {}   // v3.6: 아바타 코디 + 소품 좌표 공유(모두 읽기 허용 컬럼)
    sbPost('presence', 'on_conflict=user_id', body, 'resolution=merge-duplicates,return=minimal')
      .then(function(){ NET.presBusy = false; w3pOK('psend'); }, function(){ NET.presBusy = false; w3pErr('psend', 15000); });
  }
  function presPoll(){
    if (!NET.loggedIn || NET.presBusy2) return;
    if (w3pWait('ppoll')) return;
    NET.presBusy2 = true;
    var since = new Date(Date.now() - 38000).toISOString();
    sbGet('presence', 'select=user_id,nickname,level,avatar_equip,pet_id,pet_equip,x,y,state,updated_at&updated_at=gte.' + encodeURIComponent(since) + '&order=updated_at.desc&limit=16')
      .then(function(rows){ NET.presBusy2 = false; w3pOK('ppoll'); peerApply(Array.isArray(rows) ? rows : []); }, function(){ NET.presBusy2 = false; w3pErr('ppoll', 10000); });
  }
  function peerApply(rows){
    var now = Date.now(), myId = NET.user && NET.user.id, alive = {};
    rows.forEach(function(r){
      var id = String(r.user_id || ''); if (!id || id === myId) return;
      var ts = Date.parse(r.updated_at) || 0; if (now - ts > 45000) return;
      var wx2 = (Number(r.x) - 292) / 20, wz2 = (Number(r.y) - 224) / 20;
      if (!isFinite(wx2) || !isFinite(wz2)) return;
      alive[id] = 1;
      var p = NET.peers[id];
      if (!p){
        p = NET.peers[id] = { uid: id, nickname: String(r.nickname || '봉사자'), level: r.level || 1, x: wx2, z: wz2, tx: wx2, tz: wz2, yaw: 0,
          root: null, ch: null, loading: true, lastSeen: ts, state: r.state || 'idle', pet: null, petId: r.pet_id || '', petEquip: r.pet_equip || null, tag: null };
        peerLoad(id);
      }
      p.nickname = String(r.nickname || '봉사자'); p.level = r.level || 1; p.lastSeen = ts; p.state = r.state || 'idle';
      var still = !!p.db && Math.hypot(wx2 - p.db[0], wz2 - p.db[1]) < 0.05; p.db = [wx2, wz2]; p.mv = still ? 0 : (p.mv || 0) + 1;
      /* 실시간 위치를 받는 사람은 5초 전 DB 값으로 끌지 않는다 (멈춰 있거나, DB 가 두 번 이어 움직였는데 실시간이 조용할 때만 맞춘다) */
      if (!p.bcAt || (now - p.bcAt > 8000 && (still || p.mv >= 2))){ p.q = null; p.tx = wx2; p.tz = wz2; }
      if (r.pet_id !== undefined && r.pet_id !== p.petId){ p.petId = r.pet_id || ''; p.petEquip = r.pet_equip || null; }
      if (p.tag) p.tag.textContent = 'Lv.' + p.level + ' ' + p.nickname;
    });
    Object.keys(NET.peers).forEach(function(id){ if (!alive[id] && now - NET.peers[id].lastSeen > 45000) peerRemove(id); });
  }
  function peerLoad(id){
    var p = NET.peers[id]; if (!p) return;
    var done = function(gltf){
      if (!NET.peers[id]) return;
      var ch = setupChar(gltf, { x: p.x, z: p.z, rotY: 0 }, HUMAN_H, false);
      p.ch = ch; p.root = ch.root; p.loading = false;
      crossFadeTo(ch, 'Idle', 0.01, true);
      var tag = document.createElement('div'); tag.className = 'peer-tag'; tag.textContent = 'Lv.' + p.level + ' ' + p.nickname;
      var layer = document.getElementById('peers'); if (layer) layer.appendChild(tag);
      p.tag = tag;
      peerLoadPet(id);
    };
    if (window.__peerGltf) done(window.__peerGltf);
    else loadGLB('assets/human_boy_rigged.glb').then(done, function(){ p.loading = false; });
  }
  function petNameOf(pid){ var n = ''; (NET.catalog || []).forEach(function(c){ if (c.id === pid) n = c.name; }); return n; }
  function makePetBillboard(name){
    // 3D 모델이 아직 없는 동물(치즈냥·비숑·포메·고등어냥·푸들·골든리트리버 등) — 임시 2D 투명 빌보드 (오류 0)
    var c = document.createElement('canvas'); c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,244,214,0.95)'; g.strokeStyle = 'rgba(120,96,60,0.55)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(64, 86, 33, 26, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(64, 52, 23, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(45, 38); g.lineTo(48, 18); g.lineTo(60, 33); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(83, 38); g.lineTo(80, 18); g.lineTo(68, 33); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#3a2c1c'; g.beginPath(); g.arc(56, 50, 3, 0, Math.PI * 2); g.arc(72, 50, 3, 0, Math.PI * 2); g.fill();
    var tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.96 }));
    sp.scale.set(0.24, 0.24, 1);
    sp.userData.petName = name || '';
    return sp;
  }
  function peerLoadPet(id){
    var p = NET.peers[id]; if (!p || !p.petId || p.pet) return;
    var pid = p.petId, nm = (p.petEquip && p.petEquip._names && p.petEquip._names[pid]) || petNameOf(pid) || '친구';
    if (DOG3D[pid]){
      loadGLB('assets/' + DOG3D[pid]).then(function(gltf){
        if (!NET.peers[id] || !p.ch) return;
        var pc = setupChar(gltf, { x: p.x, z: p.z, rotY: 0 }, DOG_H, false);
        v4HybAttach(pc, gltf, pid);
        crossFadeTo(pc, 'Idle', 0.01, true);
        p.pet = { kind: '3d', ch: pc };
      }, function(){});
    } else {
      var sp = makePetBillboard(nm);
      sp.position.set(p.x - 0.22, 0.40, p.z + 0.16);
      S.scene.add(sp);
      p.pet = { kind: 'bill', sp: sp, name: nm };
    }
  }
  function peerRemove(id){
    var p = NET.peers[id]; if (!p) return;
    try {
      if (p.ch) v4AORemove(p.ch.root);   // 9차 ⑦
      if (p.pet && p.pet.ch) v4AORemove(p.pet.ch.root);
      if (p.ch && p.ch.root && p.ch.root.parent) p.ch.root.parent.remove(p.ch.root);
      if (p.pet && p.pet.kind === '3d' && p.pet.ch && p.pet.ch.root.parent) p.pet.ch.root.parent.remove(p.pet.ch.root);
      if (p.pet && p.pet.kind === 'bill' && p.pet.sp && p.pet.sp.parent) p.pet.sp.parent.remove(p.pet.sp);
      if (p.tag && p.tag.parentNode) p.tag.parentNode.removeChild(p.tag);
    } catch (e) {}
    delete NET.peers[id];
  }
  /* 2초마다 오는 지나온 길(점 목록)을 일정한 속도로 따라 걷는다 — 멈칫거림·벽 가로지르기 없이 */
  function peerPath(p, tr){
    var pts = (p.q || []).concat(tr.slice(-10).filter(function(a){ return a && typeof a[0] === 'number' && typeof a[1] === 'number' && isFinite(a[0]) && isFinite(a[1]); })).slice(-16);
    if (!pts.length){ p.q = null; return; }
    var len = 0, x = p.x, z = p.z;
    pts.forEach(function(a){ len += Math.hypot(a[0] - x, a[1] - z); x = a[0]; z = a[1]; });
    p.q = pts; p.pace = Math.min(PEER_FOLLOW.maxSpd * 1.5, len / 2.3); p.tx = x; p.tz = z;
  }
  function peerWalkPath(p, dt){
    if (Math.hypot(p.tx - p.x, p.tz - p.z) >= PEER_FOLLOW.snap){ p.q = null; p.x = p.tx; p.z = p.tz; p.v = 0; p.snapped = (p.snapped || 0) + 1; return true; }
    var left = Math.max(p.pace || 0, 0.25) * dt;
    while (left > 0 && p.q.length){
      var a = p.q[0], dx = a[0] - p.x, dz = a[1] - p.z, d = Math.hypot(dx, dz);
      if (d <= left){ p.x = a[0]; p.z = a[1]; left -= d; p.q.shift(); }
      else { p.x += dx / d * left; p.z += dz / d * left; left = 0; }
    }
    p.v = p.pace || 0;
    if (!p.q.length){ p.q = null; p.v = 0; }
    return false;
  }
  function peerFollow(p, dt){   // → 이번 프레임에 바로 옮겼으면 true
    if (p.q) return peerWalkPath(p, dt);
    var F = PEER_FOLLOW, dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
    if (d >= F.snap){ p.x = p.tx; p.z = p.tz; p.v = 0; p.snapped = (p.snapped || 0) + 1; return true; }
    if (d < F.arrive){ p.x = p.tx; p.z = p.tz; p.v = 0; return false; }
    var v = p.v || 0, want = Math.min(F.maxSpd, d * F.gain);
    v = want > v ? Math.min(want, v + F.accel * dt) : Math.max(want, v - F.decel * dt);
    var step = Math.min(d, v * dt);
    p.v = v; p.x += dx / d * step; p.z += dz / d * step;
    return false;
  }
  function peerGait(o, ch, spd, ref){
    if (spd >= PEER_GAIT.on) o.walk = true; else if (spd < PEER_GAIT.off) o.walk = false;
    crossFadeTo(ch, o.walk ? 'Walk' : 'Idle', 0.22, false);
    if (ch.current) ch.current.setEffectiveTimeScale(o.walk ? Math.max(PEER_GAIT.tsMin, Math.min(PEER_GAIT.tsMax, spd / ref)) : 1);
  }
  function peerInfo(){   // 검수용(읽기 전용)
    return Object.keys(NET.peers).map(function(id){
      var p = NET.peers[id], ch = p.ch, c = ch && ch.current, idle = ch && ch.actions && ch.actions.Idle, pc = p.pet && p.pet.ch;
      return { uid: id, nickname: p.nickname, x: p.x, z: p.z, tx: p.tx, tz: p.tz, spd: p.spd || 0, moved: p.moved || 0, cur: c ? c.getClip().name : null, curTs: c ? c.getEffectiveTimeScale() : 0,
        curIdleWeight: idle ? idle.getEffectiveWeight() : 0, rotY: ch ? ch.root.rotation.y : null, yaw: p.yaw, state: p.state, snapped: p.snapped || 0, dist: Math.hypot(p.tx - p.x, p.tz - p.z),
        pet: p.pet ? { kind: p.pet.kind, cur: pc && pc.current ? pc.current.getClip().name : null, spd: p.pet.spd || 0 } : null };
    });
  }
  function updateNet(dt){
    var ids = Object.keys(NET.peers); if (!ids.length || !(dt > 1e-4)) return;
    for (var i = 0; i < ids.length; i++){
      var p = NET.peers[ids[i]]; if (!p.ch) continue;
      var px0 = p.x, pz0 = p.z, snap = peerFollow(p, dt); if (snap){ px0 = p.x; pz0 = p.z; }   // 바로 옮긴 프레임은 걸음이 아니다(Idle)
      var mdx = p.x - px0, mdz = p.z - pz0;
      p.moved = Math.hypot(mdx, mdz); p.spd = p.moved / dt;
      if (p.moved > 1e-5) p.yaw = Math.atan2(mdx, mdz);   // 14차 ③: 실제로 움직인 쪽을 본다 · 멈추면 마지막 방향 유지
      p.ch.root.position.set(p.x, 0.03, p.z);
      var diff = p.yaw - p.ch.root.rotation.y; diff = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      p.ch.root.rotation.y += diff * Math.min(1, 8 * dt);
      peerGait(p, p.ch, p.spd, PEER_GAIT.ref);
      if (p.ch.mixer) p.ch.mixer.update(dt);
      if (p.pet){
        if (p.pet.kind === '3d' && p.pet.ch){
          var ch = p.pet.ch;
          var tx = p.x - Math.sin(p.yaw) * 0.34 + Math.cos(p.yaw) * 0.16, tz = p.z - Math.cos(p.yaw) * 0.34 - Math.sin(p.yaw) * 0.16;
          var qx0 = ch.root.position.x, qz0 = ch.root.position.z;
          if (snap){ ch.root.position.x = qx0 = tx; ch.root.position.z = qz0 = tz; }   // 14차 ④: 주인과 함께 옮긴다
          var qdx = tx - qx0, qdz = tz - qz0, qk = Math.min(1, 4 * dt, PEER_FOLLOW.maxSpd * 1.4 * dt / (Math.hypot(qdx, qdz) || 1));   // 주인이 돌아설 때 펫 자리가 바뀌어도 휙 날지 않게 속도 상한
          ch.root.position.x += qdx * qk;
          ch.root.position.z += qdz * qk;
          ch.root.position.y = 0.03;
          ch.root.rotation.y = p.ch.root.rotation.y;
          p.pet.spd = Math.hypot(ch.root.position.x - qx0, ch.root.position.z - qz0) / dt;
          peerGait(p.pet, ch, p.pet.spd, PEER_GAIT.refDog);
          if (ch.mixer) ch.mixer.update(dt);
        } else if (p.pet.kind === 'bill' && p.pet.sp){
          p.pet.sp.position.set(p.x - 0.22, 0.40 + Math.sin(performance.now() / 600 + i) * 0.015, p.z + 0.16);
        }
      }
    }
    for (var j = 0; j < ids.length; j++){
      var q = NET.peers[ids[j]]; if (!q.tag || !q.ch) continue;
      _netV.set(q.x, 0.03 + HUMAN_H * 1.12, q.z).project(S.camera);
      var sx = (_netV.x * 0.5 + 0.5) * window.innerWidth, sy = (-_netV.y * 0.5 + 0.5) * window.innerHeight;
      if (_netV.z > 1 || _netV.z < -1 || sx < -60 || sx > window.innerWidth + 60 || sy < -40 || sy > window.innerHeight + 40){ q.tag.style.display = 'none'; continue; }
      q.tag.style.display = '';
      q.tag.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + (sy - 6).toFixed(1) + 'px) translate(-50%,-100%)';
    }
  }
  function acctDevId(){
    try { var k = 'naesaba_v4_acct_dev', v = sessionStorage.getItem(k); if (!v){ v = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem(k, v); } return v; } catch (e) { return 'd0'; }
  }
  function acctSt(){ if (!NET.ACCT) NET.ACCT = { dev: acctDevId(), moveTs: 0, lastPos: null, lastOut: '', lastSlots: '', lastProf: '', lastHello: 0, remote: null, remoteAt: 0, lastPeerSent: 0, lastPosSent: 0, trail: [], trailAt: 0, peerDirty: false, posDirty: false, other: false }; return NET.ACCT; }
  function acctSend(msg){
    try {
      if (!NET.loggedIn || !NET.user || !CHAT_RT.ws || CHAT_RT.ws.readyState !== 1) return;
      var A = acctSt(); msg.uid = NET.user.id; msg.dev = A.dev; msg.ts = Date.now();
      chatRtSend({ topic: CHAT_RT.topic, event: 'broadcast', payload: { type: 'broadcast', event: 'acct', payload: msg }, ref: null });
    } catch (e) {}
  }
  function acctSnapshot(){
    var A = acctSt(), o = { t: 'full', moveTs: A.moveTs || 0 };
    try { o.slots = (ST.data && ST.data.slots) || {}; o.del = (ST.data && ST.data.slotDel) || {}; } catch (e) {}
    try { o.coin = P2.coin | 0; o.exp = P2.exp | 0; o.level = P2.level | 0; o.owned = (NET.owned || []).slice(); } catch (e2) {}
    try { if (S.human && S.human.root){ o.x = +S.human.root.position.x.toFixed(2); o.z = +S.human.root.position.z.toFixed(2); o.y = +S.human.root.rotation.y.toFixed(3); } } catch (e3) {}
    try { if (typeof V37 !== 'undefined'){ o.o = V37.outfit; o.g = V37.gender; } } catch (e4) {}
    return o;
  }
  function acctMergeSlots(rs, rd){
    try {
      if (!rs || typeof rs !== 'object') return;
      if (!ST.data) stLoadLocal();
      if (!ST.data) return;
      if (!ST.data.slots) ST.data.slots = {};
      if (!ST.data.slotDel) ST.data.slotDel = {};
      var sl = ST.data.slots, sd = ST.data.slotDel, ch = false;
      if (rd && typeof rd === 'object') Object.keys(rd).forEach(function(k){ var t = +rd[k] || 0; if (!sd[k] || t > sd[k]) sd[k] = t; });
      Object.keys(rs).forEach(function(k){
        var rv = rs[k], lv = sl[k];
        if (!lv){ if (sd[k] && sd[k] > ((rv && rv.p) || 0)) return; sl[k] = rv; ch = true; }
        else if (rv && rv.p && lv && lv.p && rv.p < lv.p){ sl[k] = rv; ch = true; }   // 같은 칸 = 먼저 심은 쪽 유지
      });
      Object.keys(sd).forEach(function(k){ if (sl[k] && sd[k] > ((sl[k] && sl[k].p) || 0)){ delete sl[k]; ch = true; } });   // 수확한 칸이 되살아나지 않게
      if (ch){ try { localStorage.setItem('naesaba-v4-slots-backup', JSON.stringify(sl)); } catch (e) {} try { stSave(); } catch (e2) {} try { stApplyAll(); } catch (e3) {} }
    } catch (e) {}
  }
  function acctApplyProf(msg){
    try {
      if (typeof msg.coin === 'number') P2.coin = msg.coin | 0;
      if (typeof msg.exp === 'number'){ P2.exp = msg.exp | 0; P2.level = levelFromExp(P2.exp); }
      if (msg.level) P2.level = msg.level | 0;
      if (Array.isArray(msg.owned)){ NET.owned = msg.owned.slice(); if (NET.profile) NET.profile.owned_items = NET.owned.slice(); }
      if (NET.profile){ NET.profile.coins = P2.coin; NET.profile.exp = P2.exp; NET.profile.level = P2.level; }
      try { updateHud(); } catch (e) {}
      try { shopRender(); } catch (e2) {}
    } catch (e) {}
  }
  function acctApplyOutfit(msg){
    try {
      if (!msg.o || typeof V37 === 'undefined') return;
      V37.outfit = msg.o; if (msg.g) V37.gender = msg.g;
      if (typeof v37ApplyHero === 'function') v37ApplyHero(V37.gender, V37.outfit, true);
    } catch (e) {}
  }
  function acctApplyPos(msg){
    try {
      if (!S.human || !S.human.root) return;
      var A = acctSt();
      if (typeof msg.moveTs === 'number' && msg.moveTs <= (A.moveTs || 0)) return;
      if (S.tapActive || S.strolling) return;   // 이 기기가 직접 조작 중이면 그쪽 우선
      if (typeof msg.x !== 'number' || typeof msg.z !== 'number' || !isFinite(msg.x) || !isFinite(msg.z)) return;
      A.moveTs = msg.moveTs || Date.now();
      var gap = Math.hypot(msg.x - S.human.root.position.x, msg.z - S.human.root.position.z);
      A.remote = { x: msg.x, z: msg.z, yaw: typeof msg.y === 'number' ? msg.y : null, pace: Math.max(0.4, gap / 2) };   // 다음 위치가 올 때(2초)까지 고르게 걷는다
      A.remoteAt = Date.now();
      A.lastPos = { x: msg.x, z: msg.z, y: typeof msg.y === 'number' ? msg.y : 0 };
    } catch (e) {}
  }
  /* 같은 계정 다른 기기 위치로 부드럽게 따라간다 (순간이동 방지) */
  function acctInterp(dt){
    try {
      var A = NET.ACCT, T = A && A.remote; if (!T || !S.human || !S.human.root) return;
      if (S.tapActive || S.strolling){ A.remote = null; return; }   // 이 기기에서 움직이기 시작하면 따라가기 중단
      var dtt = Math.max(0, Math.min(0.05, dt || 0.033)), H = S.human.root;
      var dx = T.x - H.position.x, dz = T.z - H.position.z, d = Math.hypot(dx, dz);
      if (d < 0.012){ A.remote = null; return; }
      var k = Math.min(1, (T.pace || 1) * dtt / d); if (d > 5) k = 1;
      var nx = H.position.x + dx * k, nz = H.position.z + dz * k;
      H.position.x = nx; H.position.z = nz;
      if (T.yaw != null){ var diff = T.yaw - H.rotation.y; diff = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI; H.rotation.y += diff * Math.min(1, dtt * 10); }
      if (MOVE_ON && window.Movement){ try { Movement.teleport('human', nx, nz, H.rotation.y); } catch (e) {} }
    } catch (e) {}
  }
  function peerBroadcastApply(msg){
    try {
      if (!NET.loggedIn || !msg || !msg.uid || msg.uid === (NET.user && NET.user.id)) return;
      if (msg.dev && msg.dev === acctSt().dev) return;
      var ts = msg.ts || Date.now(); if (Date.now() - ts > 15000) return;
      if (typeof msg.x !== 'number' || typeof msg.z !== 'number' || !isFinite(msg.x) || !isFinite(msg.z)) return;
      var id = String(msg.uid), p = NET.peers[id];
      if (!p){
        NET.peers[id] = { uid: id, nickname: String(msg.nick || '봉사자'), level: msg.level || 1, x: msg.x, z: msg.z, tx: msg.x, tz: msg.z, yaw: msg.y || 0, root: null, ch: null, loading: true, lastSeen: ts, state: msg.st || 'idle', pet: null, petId: '', petEquip: null, tag: null };
        p = NET.peers[id]; peerLoad(id);
      }
      p.nickname = String(msg.nick || p.nickname); p.level = msg.level || p.level; p.lastSeen = ts; p.state = msg.st || p.state; p.bcAt = Date.now();
      if (Array.isArray(msg.tr)) peerPath(p, msg.tr);
      else { p.q = null; p.tx = msg.x; p.tz = msg.z; }
      if (p.tag) p.tag.textContent = 'Lv.' + p.level + ' ' + p.nickname;
    } catch (e) {}
  }
  function acctApply(msg){
    try {
      if (!msg) return;
      if (msg.t === 'peer'){ peerBroadcastApply(msg); return; }
      if (!NET.user || msg.uid !== NET.user.id) return;
      var A = acctSt(); if (msg.dev === A.dev) return;
      A.other = true;   // 같은 계정의 다른 기기가 있을 때만 'pos' 를 보낸다
      if (msg.ts && Math.abs(Date.now() - msg.ts) > 15000) return;
      if (msg.t === 'pos'){ acctApplyPos(msg); }
      else if (msg.t === 'outfit'){ if (msg.o){ A.lastOut = msg.o + '|' + (msg.g || ''); acctApplyOutfit(msg); } }
      else if (msg.t === 'prof'){ A.lastProf = [msg.coin, msg.exp, msg.level, (msg.owned || []).join(',')].join('|'); acctApplyProf(msg); }
      else if (msg.t === 'slots'){ acctMergeSlots(msg.slots, msg.del); try { A.lastSlots = JSON.stringify({ s: (ST.data && ST.data.slots) || {}, d: (ST.data && ST.data.slotDel) || {} }); } catch (e) {} }
      else if (msg.t === 'hello'){ if (Date.now() - A.lastHello > 1500){ A.lastHello = Date.now(); acctSend(acctSnapshot()); } }
      else if (msg.t === 'full'){
        if (msg.slots) acctMergeSlots(msg.slots, msg.del);
        acctApplyProf(msg); acctApplyOutfit(msg); acctApplyPos(msg);
        try { A.lastSlots = JSON.stringify({ s: (ST.data && ST.data.slots) || {}, d: (ST.data && ST.data.slotDel) || {} }); } catch (e) {}
        try { A.lastProf = [P2.coin, P2.exp, P2.level, (NET.owned || []).join(',')].join('|'); } catch (e) {}
        try { if (typeof V37 !== 'undefined') A.lastOut = V37.outfit + '|' + V37.gender; } catch (e) {}
      }
    } catch (e) {}
  }
  function acctTick(){
    try {
      if (!NET.loggedIn || !NET.user || !CHAT_RT.ws || CHAT_RT.ws.readyState !== 1) return;
      var A = acctSt(), now = Date.now();
      if (typeof V37 !== 'undefined'){
        var out = V37.outfit + '|' + V37.gender;
        if (out !== A.lastOut){ A.lastOut = out; acctSend({ t: 'outfit', o: V37.outfit, g: V37.gender }); }
      }
      try {
        var prof = [P2.coin, P2.exp, P2.level, (NET.owned || []).join(',')].join('|');
        if (prof !== A.lastProf){ A.lastProf = prof; acctSend({ t: 'prof', coin: P2.coin | 0, exp: P2.exp | 0, level: P2.level | 0, owned: (NET.owned || []).slice() }); }
      } catch (eP) {}
      try {
        var sls = (ST.data && ST.data.slots) || {}, sdl = (ST.data && ST.data.slotDel) || {};
        var sig = JSON.stringify({ s: sls, d: sdl });
        if (sig !== A.lastSlots){ A.lastSlots = sig; acctSend({ t: 'slots', slots: sls, del: sdl }); }
      } catch (eS) {}
    } catch (e) {}
  }
  function acctPosTick(){
    try {
      if (!NET.loggedIn || !NET.user || !CHAT_RT.ws || CHAT_RT.ws.readyState !== 1) return;
      var A = acctSt(), now = Date.now();
      if (A.remote){ A.trail = []; A.peerDirty = false; A.posDirty = false; return; }   // 다른 기기 따라가는 중 = 내 위치를 되보내지 않는다
      if (!S || !S.human || !S.human.root) return;
      var H = S.human.root, p = { x: +H.position.x.toFixed(2), z: +H.position.z.toFixed(2), y: +H.rotation.y.toFixed(3) };
      var moved = !A.lastPos || Math.hypot(p.x - A.lastPos.x, p.z - A.lastPos.z) > 0.012 || Math.abs(p.y - A.lastPos.y) > 0.05;
      if (moved){
        A.lastPos = p; A.moveTs = now;
        if (!A.peerDirty){ A.peerDirty = true; if (now - A.lastPeerSent > 2500) A.lastPeerSent = now; A.trailAt = now - 450; }
        if (!A.posDirty){ A.posDirty = true; if (now - A.lastPosSent > 2500) A.lastPosSent = now; }
        if (now - A.trailAt >= 450){ A.trailAt = now; A.trail.push([p.x, p.z]); if (A.trail.length > 6) A.trail.shift(); }
      }
      /* 위치는 2초에 한 번만, 움직였을 때만 보낸다 (무료 한도 초당 100개). 가만히 있는 사람은 5초 접속 확인이 알려 준다. */
      if (A.posDirty && now - A.lastPosSent >= 1900){
        A.posDirty = false; A.lastPosSent = now;
        if (A.other) acctSend({ t: 'pos', x: p.x, z: p.z, y: p.y, moveTs: A.moveTs });
      }
      if (A.peerDirty && now - A.lastPeerSent >= 1900){
        A.peerDirty = false; A.lastPeerSent = now;
        var tr = A.trail.slice(), last = tr[tr.length - 1];
        if (!last || last[0] !== p.x || last[1] !== p.z) tr.push([p.x, p.z]);
        A.trail = [];
        acctSend({ t: 'peer', x: p.x, z: p.z, y: p.y, tr: tr, nick: (NET.profile && NET.profile.nickname) || '', level: P2.level || 1, st: S.strolling ? 'stroll' : (S.tapActive ? 'walk' : 'idle') });
      }
    } catch (e) {}
  }
  function startRealtime(){
    if (NET.rtStarted || !NET.loggedIn) return;
    NET.rtStarted = true;
    try { v36PropsStart(); } catch (ePS) {}
    setInterval(function(){ if (!document.hidden){ presPoll(); } }, 5000);
    setInterval(function(){ if (!document.hidden) acctTick(); }, 650);
    setInterval(function(){ if (!document.hidden) acctPosTick(); }, 250);
    /* v4.25 (2026-12-29): 채팅은 실시간(Realtime)으로 새 글만 즉시 받는다. 10초마다 20개를 통째로 다시 받던 것을 없앴다.
       대비책: 실시간이 붙어 있으면 60초, 끊겼으면 15초마다 '새 글만' 확인 (보통 빈 응답이라 거의 0 바이트). */
    setInterval(function(){ if (document.hidden) return; var gap = CHAT_RT.ok ? 60000 : 15000; if (Date.now() - (NET.chatPolledAt || 0) >= gap) chatPoll(); }, 5000);
    chatRtStart();
    setInterval(function(){ if (!document.hidden) presSend(); }, 5000);
    setInterval(function(){ var s = NET.session; if (s && (netSessionExp(s) - Date.now() / 1000) <= 300) netRefresh(); }, 60000);   // 세션 만료 5분 전 자동 갱신
    document.addEventListener('visibilitychange', function(){
      if (!document.hidden){ if (w3pVisOK()){ presSend(); presPoll(); chatPoll(); if (!CHAT_RT.ws) chatRtStart(); } var s = NET.session; if (s && (netSessionExp(s) - Date.now() / 1000) <= 300) netRefresh(); }
      bgmVisibilitySync();   // v3.4 (06:21): 백그라운드 가면 OST 정지 · 돌아오면 (켜 둔 상태면) 자동 재개
    });
    window.addEventListener('pagehide', function(){ bgmPauseForBg(); });
    window.addEventListener('beforeunload', function(){ try { if (P2.bgm && P2.bgm.audio && !P2.bgm.audio.paused && P2.bgm.on) _bgmFadeTo(0, false, 60); } catch (eBu) {} });
    window.addEventListener('pageshow', function(){ bgmVisibilitySync(); });
    window.addEventListener('focus', function(){ var s = NET.session; if (s && (netSessionExp(s) - Date.now() / 1000) <= 300) netRefresh(); });
    window.addEventListener('online', function(){ if (!document.hidden && w3pVisOK()){ presSend(); presPoll(); chatPoll(); if (!CHAT_RT.ws) chatRtStart(); } });
  }
  /* v4.25 (2026-12-29): 처음 한 번만 최근 30분(최대 20개)을 받고, 그 뒤로는 마지막 글 이후 '새 글만' 받는다. */
  function chatPoll(force){
    if (NET.chatBusy) return;
    if (!force && w3pWait('chat')) return;
    NET.chatBusy = true; NET.chatPolledAt = Date.now();
    var _cutMs = Date.now() - 30 * 60 * 1000;   // v4.16 (36번): 30분 지난 채팅은 아예 안 받는다 (legacy v21ChatCutoff)
    var _sinceIso = new Date(Math.max(_cutMs, NET.chatSinceMs || 0)).toISOString();
    sbGet('chat_messages', 'select=id,user_id,nickname,content,created_at&order=created_at.desc&limit=20&created_at=gte.' + encodeURIComponent(_sinceIso)).then(function(rows){
      NET.chatBusy = false; w3pOK('chat');
      if (!Array.isArray(rows)) return;
      if (!chatApply(rows)) chatPrune();
    }, function(){ NET.chatBusy = false; w3pErr('chat', 10000); });
  }
  /* 새 글(폴링 또는 실시간)을 합치고 화면·말풍선·부모창에 반영. 새 글이 있으면 true */
  function chatApply(rows){
    if (!Array.isArray(rows) || !rows.length) return false;
    var byId = {};
    (NET.msgs || []).forEach(function(m){ byId[String(m.id)] = m; });
    var added = [];
    rows.forEach(function(m){
      if (!m || m.id == null) return;
      var k = String(m.id); if (byId[k]) return;
      byId[k] = m; added.push(m);
    });
    if (!added.length) return false;
    var now = Date.now();
    var arr = Object.keys(byId).map(function(k){ return byId[k]; })
      .filter(function(m){ var ts = Date.parse(m.created_at) || 0; return !ts || (now - ts) <= 30 * 60 * 1000; })
      .sort(function(a, b){ return (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0); })
      .slice(-20);
    arr.forEach(function(m){ var ts = Date.parse(m.created_at) || 0; if (ts > (NET.chatSinceMs || 0)) NET.chatSinceMs = ts; });
    NET.msgs = arr; renderChat();
    try { v4ChatLogRender(); } catch (eCL) {}
    if (EMBED) parentPost({ t: 'w3d:chat', msgs: arr.map(function(m){ return { id: m.id, user_id: String(m.user_id || ''), nickname: m.nickname || '봉사자', content: m.content || '', created_at: m.created_at }; }) });
    var myId = NET.user && NET.user.id;
    added.sort(function(a, b){ return (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0); }).forEach(function(m){
      var id = String(m.id); if (NET.seen[id]) return; NET.seen[id] = 1;
      var ts = Date.parse(m.created_at) || now; if (now - ts > 9000) return;
      var key = String(m.user_id) === myId ? 'human' : ('p:' + String(m.user_id));
      showBubble(key, String(m.content || '').slice(0, 40), 8000);
    });
    return true;
  }
  /* 새 글이 없을 때 30분 지난 글만 걷어 낸다 (예전엔 매 10초 통째 교체로 자연히 사라졌음) */
  function chatPrune(){
    var now = Date.now(), before = (NET.msgs || []).length;
    var arr = (NET.msgs || []).filter(function(m){ var ts = Date.parse(m.created_at) || 0; return !ts || (now - ts) <= 30 * 60 * 1000; });
    if (arr.length === before) return;
    NET.msgs = arr; renderChat();
    try { v4ChatLogRender(); } catch (eCL) {}
    if (EMBED) parentPost({ t: 'w3d:chat', msgs: arr.map(function(m){ return { id: m.id, user_id: String(m.user_id || ''), nickname: m.nickname || '봉사자', content: m.content || '', created_at: m.created_at }; }) });
  }
  function chatRtSend(o){ try { if (CHAT_RT.ws && CHAT_RT.ws.readyState === 1) CHAT_RT.ws.send(JSON.stringify(o)); } catch (e) {} }
  function chatRtStart(){
    if (CHAT_RT.ws || !NET.loggedIn || typeof WebSocket === 'undefined') return;
    try { if (new URLSearchParams(location.search).get('chatrt') === '0') return; } catch (eQ) {}
    var ws;
    try { ws = new WebSocket(SB_URL.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(SB_KEY) + '&vsn=1.0.0'); } catch (e) { return; }
    CHAT_RT.ws = ws; CHAT_RT.ok = false;
    ws.onopen = function(){
      CHAT_RT.tok = sbToken() || SB_KEY;
      var r = String(++CHAT_RT.ref); CHAT_RT.joinRef = r;
      chatRtSend({ topic: CHAT_RT.topic, event: 'phx_join', ref: r, join_ref: r, payload: {
        config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: 'INSERT', schema: 'public', table: 'chat_messages' }] },
        access_token: CHAT_RT.tok } });
      clearInterval(CHAT_RT.hb);
      CHAT_RT.hb = setInterval(function(){
        chatRtSend({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++CHAT_RT.ref) });
        var t = sbToken() || SB_KEY;   // 로그인 토큰이 갱신되면 실시간 쪽에도 알려 준다
        if (t !== CHAT_RT.tok){ CHAT_RT.tok = t; chatRtSend({ topic: CHAT_RT.topic, event: 'access_token', payload: { access_token: t }, ref: String(++CHAT_RT.ref), join_ref: CHAT_RT.joinRef }); }
      }, 25000);
    };
    ws.onmessage = function(ev){
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m || m.topic !== CHAT_RT.topic) return;
      if (m.event === 'phx_reply' && m.ref === CHAT_RT.joinRef){
        CHAT_RT.ok = !!(m.payload && m.payload.status === 'ok');
        if (CHAT_RT.ok){ CHAT_RT.retry = 0; chatPoll(true); try { acctSt().other = false; acctSend({ t: 'hello' }); acctTick(); } catch (eAc) {} }   // 붙는 사이 빈 틈만 새 글로 메운다 + 기기 동기화
        return;
      }
      if (m.event === 'broadcast'){
        var bp = m.payload || {}; if (bp.event === 'acct'){ acctApply(bp.payload || {}); }
        return;
      }
      if (m.event === 'postgres_changes'){
        var d = m.payload && m.payload.data; var rec = d && (d.record || d.new);
        if (rec && rec.id != null) chatApply([rec]);
        return;
      }
      if (m.event === 'phx_error' || m.event === 'phx_close' || (m.event === 'system' && m.payload && m.payload.status === 'error')) CHAT_RT.ok = false;
    };
    ws.onclose = function(){
      clearInterval(CHAT_RT.hb); CHAT_RT.ws = null; CHAT_RT.ok = false;
      if (!NET.loggedIn) return;
      var wait = Math.min(60000, 2000 * Math.pow(2, CHAT_RT.retry)); CHAT_RT.retry = Math.min(CHAT_RT.retry + 1, 6);
      clearTimeout(CHAT_RT.retryT);
      CHAT_RT.retryT = setTimeout(function(){ if (!document.hidden) chatRtStart(); }, wait);
    };
    ws.onerror = function(){ try { ws.close(); } catch (e) {} };
  }
  function renderChat(){
    var list = document.getElementById('chat-list'); if (!list) return;
    var arr = (NET.msgs || []).slice(-6);
    if (!arr.length){ list.innerHTML = '<div class="c-empty">' + (NET.loggedIn ? '첫 인사를 건네 보세요' : '로그인하면 채팅할 수 있어요') + '</div>'; return; }
    list.innerHTML = arr.map(function(m){
      return '<div class="c-line"><b>' + escAttr(m.nickname || '봉사자') + '</b> ' + escAttr(m.content || '') + '</div>';
    }).join('');
    list.scrollTop = list.scrollHeight;
  }
  function chatSend(){
    var inp = document.getElementById('chat-input'); if (!inp) return;
    var txt = String(inp.value || '').trim();
    if (w3dChatSend(txt)) inp.value = '';
  }
  // 2026-12-25: 홈페이지(부모) 실시간 채팅창에서 보낸 글도 같은 경로로 — 머리 위 말풍선 즉시 표시
  // v3.4 (보너스): '산책 기다리는 아이' 칩 → 그 아이 견사 문 앞(도달 가능한 바닥)으로 A* 로 부드럽게 이동
  function gotoKennelDog(info){
    info = info || {};
    var tx = null, tz = null;
    var name = String(info.name || '').trim();
    try {
      if (info.cell && L && L.cells){
        var c = null; for (var i = 0; i < L.cells.length; i++) if (L.cells[i].id === info.cell){ c = L.cells[i]; break; }
        if (c && c.kind === 'kennel' && ROSTER.kennels[c.id]){
          var kk0 = ROSTER.kennels[c.id];
          try { v49WalkToKennel(kk0); } catch (eK0) {}
          if (info.cell && typeof v35PickKennel === 'function' && ROSTER.kennels[info.cell]) v35PickKennel(ROSTER.kennels[info.cell]);
          toast(name ? (name + ' 기다리는 견사 쪽으로 이동할게요') : '기다리는 아이 견사 쪽으로 이동할게요');
          return true;
        } else if (c && c.kind === 'kennel'){
          var a = deg(c.axisU_deg || 0), top = (c.id || '').indexOf('-T') >= 0;
          var dHalf = wl(c.d) / 2 + 0.10;
          var side = top ? 1 : -1;
          tx = wx(c.center[0]) + (-Math.sin(a)) * dHalf * side;
          tz = wz(c.center[1]) + ( Math.cos(a)) * dHalf * side;
        } else if (c){
          tx = wx(c.center[0]); tz = wz(c.center[1]);
        }
      }
    } catch (e) {}
    if (tx == null || tz == null || !S.human) return false;
    v4EscortCancelEarly('visit');   // 14차 ①
    var gi = NAV.ready ? navNearestFree(tx, tz, 28, true) : -1;
    if (gi >= 0){ var gc = navCellXZ(gi); tx = gc.x; tz = gc.z; }
    startTapWalk(tx, tz);
    if (info.cell && typeof v35PickKennel === 'function' && ROSTER.kennels[info.cell]) v35PickKennel(ROSTER.kennels[info.cell]);   // v3.5: 이름표 1개 + 미니 카드
    toast(name ? (name + ' 기다리는 견사 쪽으로 이동할게요') : '기다리는 아이 견사 쪽으로 이동할게요');
    return true;
  }
  function w3dChatWait(){   // 연달아 보내기 막기 (1.4초) — 막혔으면 알려 주고 true
    if (Date.now() - NET.lastSend >= 1400) return false;
    (V4.chatOpen ? v4ToastNow : toast)('잠깐! 조금 천천히 보내요', null, 1900, 'chatwait'); return true;   // 자판이 올라와 있으면 바 위에
  }
  function w3dChatSend(text){
    var txt = String(text == null ? '' : text).trim().slice(0, 200); if (!txt) return false;
    if (!NET.loggedIn || !NET.user){ toast('로그인하고 채팅할 수 있어요'); parentPost({ t: 'w3d:needLogin' }); return false; }
    if (w3dChatWait()) return false;
    NET.lastSend = Date.now();
    sbPost('chat_messages', '', { user_id: NET.user.id, content: txt }, 'return=minimal').then(function(){
      showBubble('human', txt.slice(0, 40), 8000); if (!CHAT_RT.ok) chatPoll(true);
      try { v4ChatLogRender(); } catch (eCL2) {}
    }, function(){ toast('메시지를 보내지 못했어요'); });
    return true;
  }
