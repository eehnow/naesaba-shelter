/* world3d · js/game/farm-poop.js — 똥 생성·저장·제거 (farm.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function poopOwners(){
    return ((typeof ROSTER !== 'undefined' && ROSTER.npcs) || []).filter(function(n){ return n && n.name && n.home && !n.visitor; });
  }
  /* 똥 자리 = 걸어서 닿고 눈에 보이는 바깥 땅 — 견사 칸·복도·방·화단·개천은 제외. 산책길 대부분이 정문 밖 논길이라 울타리 밖도 된다 */
  function v4PoopSpotOk(x, z){
    return !!(NAV.ready && navReachable(x, z) && !navSoftAt(x, z) && !v4KenAt(x, z, 0.02) && !v49InCorridor(x, z) && !v52RoomAt(x, z) && !v36InRiver(x, z));
  }
  function v4PoopSpotForOwner(ow){   // 운동장 아이 = 자기 자리 주변, 울타리를 안 나가고 닿는 곳 (12번 다 실패하면 null = 생성 안 함)
    try {
      for (var t = 0; t < 12; t++){
        var ang = Math.random() * Math.PI * 2, rr = 0.22 + Math.random() * 0.42;
        var x = ow.home.x + Math.cos(ang) * rr, z = ow.home.z + Math.sin(ang) * rr;
        if (v4PoopSpotOk(x, z) && v4InFence(x, z) && v4FenceReach(x, z)) return { x: x, z: z };
      }
    } catch (e) {}
    return null;
  }
  function v4PoopRepair(rec){   // 저장돼 있던 똥: 견사 안이면 없앤다(false) · 못 닿는 자리면 안쪽으로 옮긴다 (못 옮기면 false)
    if (!isFinite(rec.mx) || !isFinite(rec.my)) return false;
    var x = wx(rec.mx), z = wz(rec.my), sp = null;
    if (v4KenAt(x, z, 0.02)) return false;
    if (v4PoopSpotOk(x, z)) return true;
    poopOwners().forEach(function(o){ if (!sp && o.key === rec.ownerKey) sp = v4PoopSpotForOwner(o); });
    if (!sp) sp = v4FenceNearest(x, z, 60);
    if (!sp || !v4PoopSpotOk(sp.x, sp.z)) return false;
    rec.mx = sp.x * CO.ws + CO.cx; rec.my = sp.z * CO.ws + CO.cy;
    return true;
  }
  function findDogByKey(key){
    if (!key) return null;
    if (typeof ROSTER !== 'undefined' && ROSTER.dogs){ for (var r = 0; r < ROSTER.dogs.length; r++) if (ROSTER.dogs[r] && ROSTER.dogs[r].key === key) return ROSTER.dogs[r]; }
    if (S.dogs){ for (var i = 0; i < S.dogs.length; i++) if (S.dogs[i] && S.dogs[i].key === key) return S.dogs[i]; }
    if (S.dog && S.dog.key === key) return S.dog;
    return null;
  }
  function poopDelay(){ return POOP3.MIN_MS + Math.random() * (POOP3.MAX_MS - POOP3.MIN_MS); }
  function poopLoad(){
    var st = null; try { st = JSON.parse(localStorage.getItem(POOP3.KEY) || 'null'); } catch (e) {}
    if (!st || st.v !== 1 || !Array.isArray(st.live) || !st.cleaned || typeof st.cleaned !== 'object'){
      st = { v: 1, inited: false, nextAt: 0, live: [], cleaned: {}, seq: 1 };
    }
    if (!(st.seq > 0)) st.seq = 1;
    POOP3.ST = st; return st;
  }
  function poopSave(){ try { localStorage.setItem(POOP3.KEY, JSON.stringify(POOP3.ST)); } catch (e) {} }
  function poopState(){ return POOP3.ST || poopLoad(); }
  function poopSpawnModel(rec){
    var g = new THREE.Group();
    g.position.set(wx(rec.mx), 0, wz(rec.my));
    var m = P2.glb['poop'].scene.clone(true);
    prepProp(m);
    m.scale.setScalar(0.62);
    m.rotation.y = deg((rec.didx || 0) * 57 + 13);
    g.add(m);
    var hit = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), P2.hitMat);   // v4 수정: 똥 탭 판정 반지름 0.13 → 0.24 (넉넉한 히트 여유)
    hit.position.y = 0.16;
    g.add(hit);
    S.scene.add(g);
    var po = { id: rec.id, owner: rec.owner || '', ownerKey: rec.ownerKey || '', mx: rec.mx, my: rec.my,
      group: g, mesh: m, x: g.position.x, z: g.position.z, alive: true, dieT: -1, hit: hit };
    hit.userData.pick = { type: 'poop', ref: po };
    P2.poops.push(po); P2.pick.push(hit);
    return po;
  }
  function poopAddLive(mx, my, owner, now){
    var st = poopState();
    var rec = { id: 'p' + now.toString(36) + '_' + (st.seq++), mx: mx, my: my, owner: owner.name, ownerKey: owner.key, didx: (st.seq * 7) % 10, at: now };
    st.live.push(rec); poopSave();
    return poopSpawnModel(rec);
  }
  function poopRemove(po){   // 바닥·저장·탭 판정에서 내린다 (보상 없음)
    var st = poopState();
    po.alive = false; po.dieT = 0;
    st.live = st.live.filter(function(r){ return r.id !== po.id; });
    for (var i = P2.pick.length - 1; i >= 0; i--){
      if (P2.pick[i].userData.pick && P2.pick[i].userData.pick.ref === po) P2.pick.splice(i, 1);
    }
  }
  function poopSpawnOne(now){   // 운동장 아이 차례
    var st = poopState();
    if (st.live.length >= POOP3.MAX) return null;
    var ows = poopOwners(); if (!ows.length) return null;
    var liveXZ = st.live.map(function(r){ return { x: wx(r.mx), z: wz(r.my) }; });
    for (var t = 0; t < 12; t++){
      var ow = ows[(Math.random() * ows.length) | 0];
      var sp = v4PoopSpotForOwner(ow); if (!sp) continue;
      if (S.human && Math.hypot(sp.x - S.human.root.position.x, sp.z - S.human.root.position.z) < 0.55) continue;
      var bad = false; for (var i = 0; i < liveXZ.length; i++) if (Math.hypot(sp.x - liveXZ[i].x, sp.z - liveXZ[i].z) < 0.35) bad = true;
      if (bad) continue;
      var mx = sp.x * CO.ws + CO.cx, my = sp.z * CO.ws + CO.cy;
      st.nextAt = now + poopDelay();
      return poopAddLive(mx, my, ow, now);
    }
    return null;
  }
  function initPoop3(){
    var st = poopLoad();
    var now = Date.now();
    st.live = st.live.filter(function(rec){ return rec && rec.id && !st.cleaned[rec.id] && v4PoopRepair(rec); });   // 견사 안에 남아 있던 똥은 여기서 사라진다
    poopSave();
    // 살아있는 똥 복원 (원장에 이미 치운 id 는 절대 되살아나지 않는다)
    st.live.forEach(function(rec){ if (!rec || !rec.id || st.cleaned[rec.id]) return; if (!P2.poops.some(function(p){ return p.id === rec.id; })) poopSpawnModel(rec); });
    st.live = st.live.filter(function(rec){ return rec && rec.id && !st.cleaned[rec.id]; });
    if (!st.inited || !st.nextAt || st.nextAt < now - 24 * 3600000){
      st.inited = true;
      st.nextAt = now + poopDelay(); poopSave();
    }
  }
  function poopTick(now){
    var st = poopState(); if (!st || !P2.ready) return;
    var t = Date.now();
    if (t < st.nextAt) return;
    if (st.live.length >= POOP3.MAX){ st.nextAt = t + 5 * 60000; poopSave(); return; }   // 한도 꽉 차면 5분 뒤 재확인
    var po = poopSpawnOne(t);
    if (!po){ st.nextAt = t + 5 * 60000; poopSave(); }
  }
