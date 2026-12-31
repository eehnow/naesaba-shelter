/* world3d · js/game/rooms-move.js — 방 틱·고양이 자리·아이/가구 배치·API (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v52Tick(dt, now){
    if (!V52.inited || !S.human || !S.camera) return;
    dt = dt || 0.016; if (dt > 0.1) dt = 0.1;
    var hp = S.human.root.position;
    // 1) 위치로 방 진입 · 이탈 판정 (문 통로로만 들어오고 나간다)
    if (!V52.active){
      if (!V52.exiting){
        var inId = v52RoomAt(hp.x, hp.z);
        if (inId) v52Enter(inId);
      }
    } else {
      var rm = V52.rooms[V52.active], l = v52W2L(hp.x, hp.z);
      if (Math.abs(l.u - rm.u) > rm.w / 2 + 0.03 || Math.abs(l.v - rm.v) > rm.d / 2 + 0.03) v52LeaveRoom();
    }
    // 2) 앞벽 페이드 (0.2초에 0↔1)
    for (var i = 0; i < V52CUT.mats.length; i++){
      var en = V52CUT.mats[i];
      var want = (V52.active && en.rooms.indexOf(V52.active) >= 0) ? 0 : 1;
      if (en.cur !== want){
        var step = dt / 0.2;
        en.cur = (en.cur < want) ? Math.min(want, en.cur + step) : Math.max(want, en.cur - step);
        v52ApplyCut(en);
      }
    }
    // 3) 카메라 트윈 · 견사 시점
    v52KennelTick(dt);
    v52CamStep(dt);
  }
  function v52CatSpots(n){
    var cols = [-0.46, -0.22, 0.02, 0.24], rows = [-0.56, -0.28, 0.0, 0.28, 0.56], out = [];
    for (var i = 0; i < n; i++){
      var r = Math.floor(i / cols.length) % rows.length, c = i % cols.length;
      out.push({ u: cols[c] + ((i * 37 % 5) - 2) * 0.012, v: rows[r] + ((i * 13 % 5) - 2) * 0.012 });
    }
    return out;
  }
  function v52SilFront(id){
    if (!ROSTER || !ROSTER.silQueue || !ROSTER.silQueue.length) return;
    var arr = V52.dogs[id] || []; if (!arr.length) return;
    var mine = [];
    for (var i = ROSTER.silQueue.length - 1; i >= 0; i--){ if (arr.indexOf(ROSTER.silQueue[i]) >= 0) mine.unshift(ROSTER.silQueue.splice(i, 1)[0]); }
    for (var j = 0; j < mine.length; j++) ROSTER.silQueue.unshift(mine[mine.length - 1 - j]);
  }
  function v52BuildRoomDogs(){
    if (V52.dogsBuilt || !V52.inited || !ROSTER) return false;
    if (typeof V4DOGS === 'undefined' || !V4DOGS || !V4DOGS.rows || !V4DOGS.rows.length) return false;
    var rows = V4DOGS.rows, total = 0;
    V52.order.forEach(function(id){
      var rm = V52.rooms[id]; if (!rm) return;
      var arr = rows.filter(function(d){ return String(d.room || '') === id; });
      var spots = (id === 'cat') ? v52CatSpots(arr.length) : (rm.spots || []);
      var items = [];
      arr.forEach(function(d, i){
        var sp = spots[i] || { u: rm.u + ((i % 3) - 1) * 0.14, v: rm.v };
        var spU = Array.isArray(sp) ? sp[0] : sp.u, spV = Array.isArray(sp) ? sp[1] : sp.v;
        var type = (id === 'cat') ? 'cat_chubby' : v35PetTypeFor(d.name, id);
        var h = v37DogH(type);
        var w = v52L2W(spU, spV);
        var yaw = ((v35Hash(d.name || ('n' + i)) % 100) / 100 - 0.5) * 1.3;
        var item = { key: 'r52:' + id + ':' + i, name: d.name, id: d.id || '', room52: id, room: id, kind: (id === 'cat' ? 'cat' : 'dog'),
          root: new THREE.Group(), home: { x: w.x, z: w.z }, tgt: null, waitU: 0, model: null, mixer: null, actions: null, cur: null,
          static: true, height: h, scaleK: 1, type: type, variant: null, bob: Math.random() * 10, idx: i,
          lod: false, sil: null, sharp: null, sharpT: 0, hasSil: false, inside: true };
        item.root.position.set(w.x, 0.03, w.z); item.root.rotation.y = yaw;
        S.scene.add(item.root);
        if (P2.hitMat){
          var nh = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.16, item.height * 0.60), 10, 8), P2.hitMat);
          nh.position.set(0, item.height * 0.55, 0);
          nh.userData.pick = { type: 'dog', ref: item };
          item.root.add(nh); P2.pick.push(nh); item.hit = nh;
        }
        items.push(item); ROSTER.dogs.push(item); ROSTER.silQueue.push(item);
        try { v35EnsureType(type, function(){}); } catch (eT) {}
        total++;
      });
      V52.dogs[id] = items;
    });
    if (total){ V52.dogsBuilt = true; try { if (V52.active) v52ShowBar(V52.active); } catch (eB) {} }
    return total > 0;
  }
  function v52BuildFurniture(){
    if (V52.furnBuilt || !GW || !S.scene) return;
    var g = groupAt(S.scene, wx(GW.cx), wz(GW.cy), -GW.ang);
    g.name = 'v52rooms';
    S.scene.add(g);
    var wood = M('#c89a6a', { roughness: 0.85 }), woodD = M('#a87a4f', { roughness: 0.85 }), woodL = M('#d8b184', { roughness: 0.85 });
    var cream = M('#f6e4c8', { roughness: 0.95 }), pinkM = M('#f3c3c0', { roughness: 0.95 }), mint = M('#bfe0cf', { roughness: 0.95 });
    var sky = M('#cddff0', { roughness: 0.95 }), slate = M('#5f6b78', { roughness: 0.6 }), white = M('#fffdf8', { roughness: 0.7 });
    var rose = M('#e79a94', { roughness: 0.9 }), warm = M('#f2cf98', { roughness: 0.95 }), leaf = M('#8fc58c', { roughness: 0.9 });
    var F0 = 0.034;
    function P(geo, mat, u, y, v, ry, cast){ return put(g, geo, mat, u, F0 + y, v, ry || 0, cast === true, true); }
    function cyl(rt, rb, h, seg){ return new THREE.CylinderGeometry(rt, rb, h, seg || 10); }
    function bedCushion(u, v, w, d, mat, ry){
      P(rboxGeo(w, 0.04, d, Math.min(w, d) * 0.34), mat, u, 0, v, ry || 0);
      P(rboxGeo(w * 0.82, 0.03, d * 0.34, 0.015), white, u, 0.016, v + d * 0.16, ry || 0);
    }
    function catTower(u, v, h1, h2, matA, matB){
      P(rboxGeo(0.22, 0.035, 0.22, 0.02), cream, u, 0, v);
      P(cyl(0.022, 0.026, h1, 8), woodD, u, 0.035 + h1 / 2, v);
      P(rboxGeo(0.20, 0.028, 0.20, 0.02), matA, u, 0.035 + h1, v);
      P(cyl(0.02, 0.022, h2, 8), woodD, u + 0.05, 0.063 + h1 + h2 / 2, v - 0.03);
      P(rboxGeo(0.15, 0.026, 0.15, 0.02), matB, u + 0.05, 0.063 + h1 + h2, v - 0.03);
    }
    // ── 고양이방 (u -0.69..0.50, v -0.92..0.92 · 문 = 서벽 v0) ──
    catTower(-0.55, -0.74, 0.34, 0.20, warm, pinkM);
    catTower(0.37, 0.74, 0.22, 0.16, mint, sky);
    bedCushion(-0.46, 0.68, 0.17, 0.15, pinkM, 0.15);
    bedCushion(0.38, -0.58, 0.16, 0.15, sky, -0.12);
    P(rboxGeo(0.12, 0.008, 0.24, 0.02), mint, 0.40, 0, 0.02);
    P(cyl(0.036, 0.03, 0.022, 12), white, 0.40, 0.008 + 0.011, -0.05);
    P(cyl(0.036, 0.03, 0.022, 12), white, 0.40, 0.008 + 0.011, 0.09);
    P(cyl(0.02, 0.024, 0.22, 8), woodD, 0.30, 0.11, 0.30);
    P(rboxGeo(0.12, 0.022, 0.12, 0.02), warm, 0.30, 0.222, 0.30);
    // ── 쪼꼬미방 (u -2.50..-1.16, v 0.24..0.92 · 문 = 북벽) ──
    P(rboxGeo(0.96, 0.008, 0.34, 0.04), mint, -1.83, 0.001, 0.52);
    bedCushion(-2.36, 0.66, 0.20, 0.13, pinkM, 0.1);
    bedCushion(-1.30, 0.66, 0.20, 0.13, sky, -0.1);
    P(rboxGeo(0.09, 0.26, 0.26, 0.015), woodL, -1.22, 0, 0.50);
    P(rboxGeo(0.095, 0.02, 0.27, 0.008), woodD, -1.22, 0.26, 0.50);
    P(rboxGeo(0.05, 0.06, 0.04, 0.01), rose, -1.22, 0.28, 0.45);
    P(rboxGeo(0.05, 0.05, 0.04, 0.01), warm, -1.22, 0.28, 0.53);
    P(cyl(0.055, 0.045, 0.09, 10), wood, -2.42, 0.045, 0.38);
    P(new THREE.SphereGeometry(0.026, 10, 8), rose, -2.42, 0.115, 0.38);
    // ── 꼬물이방 (위·아래 거울) ──
    P(rboxGeo(0.96, 0.008, 0.34, 0.04), sky, -1.83, 0.001, -0.52);
    bedCushion(-2.36, -0.66, 0.20, 0.13, sky, -0.1);
    bedCushion(-1.30, -0.66, 0.20, 0.13, pinkM, 0.1);
    P(rboxGeo(0.09, 0.26, 0.26, 0.015), woodL, -1.22, 0, -0.50);
    P(rboxGeo(0.095, 0.02, 0.27, 0.008), woodD, -1.22, 0.26, -0.50);
    P(rboxGeo(0.05, 0.06, 0.04, 0.01), mint, -1.22, 0.28, -0.45);
    P(rboxGeo(0.05, 0.05, 0.04, 0.01), rose, -1.22, 0.28, -0.53);
    P(cyl(0.055, 0.045, 0.09, 10), wood, -2.42, 0.045, -0.38);
    P(new THREE.SphereGeometry(0.026, 10, 8), mint, -2.42, 0.115, -0.38);
    // ── 사무실 (u 0.50..1.815, v -0.92..0.92 · 문 = 동벽 v0 · 남서 변기칸 주의) ──
    P(rboxGeo(0.66, 0.008, 0.44, 0.03), cream, 1.26, 0.001, 0.08);
    var dkU = 1.24, dkV = -0.70;
    P(rboxGeo(0.74, 0.032, 0.30, 0.012), woodL, dkU, 0.21, dkV);
    [[-0.33, -0.11], [0.33, -0.11], [-0.33, 0.11], [0.33, 0.11]].forEach(function(o){
      P(rboxGeo(0.03, 0.21, 0.03, 0.008), woodD, dkU + o[0], 0, dkV + o[1]);
    });
    P(rboxGeo(0.24, 0.15, 0.022, 0.008), slate, dkU, 0.242, dkV - 0.10);            // 모니터
    P(rboxGeo(0.05, 0.04, 0.03, 0.008), slate, dkU, 0.242, dkV - 0.075);            // 모니터 받침
    P(rboxGeo(0.18, 0.012, 0.055, 0.006), white, dkU, 0.242, dkV + 0.05);           // 키보드
    P(cyl(0.02, 0.018, 0.04, 10), rose, dkU + 0.29, 0.262, dkV + 0.04);             // 머그컵
    P(rboxGeo(0.07, 0.008, 0.09, 0.004), white, dkU - 0.29, 0.242, dkV + 0.04);     // 서류
    // 의자
    P(rboxGeo(0.15, 0.03, 0.15, 0.02), slate, dkU, 0.115, -0.40);
    P(cyl(0.02, 0.02, 0.115, 8), slate, dkU, 0.0575, -0.40);
    P(rboxGeo(0.14, 0.02, 0.14, 0.02), slate, dkU, 0, -0.40);
    P(rboxGeo(0.15, 0.14, 0.025, 0.01), slate, dkU, 0.14, -0.335);
    // 서벽 책장
    P(rboxGeo(0.13, 0.42, 0.46, 0.015), wood, 0.60, 0, -0.52);
    P(rboxGeo(0.135, 0.02, 0.47, 0.008), woodD, 0.60, 0.14, -0.52);
    P(rboxGeo(0.135, 0.02, 0.47, 0.008), woodD, 0.60, 0.28, -0.52);
    P(rboxGeo(0.05, 0.12, 0.03, 0.008), rose, 0.60, 0.30, -0.66);
    P(rboxGeo(0.05, 0.10, 0.03, 0.008), mint, 0.60, 0.30, -0.60);
    P(rboxGeo(0.05, 0.12, 0.03, 0.008), sky, 0.60, 0.30, -0.54);
    P(rboxGeo(0.05, 0.09, 0.03, 0.008), warm, 0.60, 0.30, -0.48);
    // 화분
    P(cyl(0.06, 0.048, 0.09, 10), wood, 0.63, 0.045, -0.84);
    P(new THREE.SphereGeometry(0.062, 10, 8), leaf, 0.63, 0.15, -0.84);
    P(new THREE.SphereGeometry(0.045, 10, 8), leaf, 0.59, 0.22, -0.82);
    P(new THREE.SphereGeometry(0.04, 10, 8), leaf, 0.67, 0.20, -0.86);
    // 남쪽 창 아래 긴 의자
    P(rboxGeo(0.46, 0.10, 0.18, 0.03), woodL, 1.30, 0, 0.62);
    P(rboxGeo(0.44, 0.05, 0.17, 0.025), mint, 1.30, 0.10, 0.62);
    P(rboxGeo(0.44, 0.16, 0.045, 0.02), mint, 1.30, 0.14, 0.71);
    V52.furnBuilt = true;
  }
  function v52AddDoorPicks(){
    if (!P2.hitMat) return;
    function add(id, u, v, r){
      var w = v52L2W(u, v);
      var m = new THREE.Mesh(new THREE.SphereGeometry(r || 0.24, 10, 8), P2.hitMat);
      m.position.set(w.x, 0.42, w.z);
      m.userData.pick = { type: 'roomdoor', ref: id };
      S.scene.add(m); P2.pick.push(m);
    }
    var rm = V52.rooms.jjokomi; if (rm) add('jjokomi', rm.doorPos, rm.v - rm.d / 2, 0.24);
    rm = V52.rooms.kkomul; if (rm) add('kkomul', rm.doorPos, rm.v + rm.d / 2, 0.24);
    rm = V52.rooms.cat; if (rm) add('cat', rm.u - rm.w / 2, rm.doorPos, 0.26);
    rm = V52.rooms.office; if (rm){ add('office', rm.u + rm.w / 2, rm.doorPos, 0.24); add('office', 2.485, 0, 0.28); }
  }
  function v52Api(){
    return {
      state: function(){
        var bar = document.getElementById('v52room');
        return { inited: V52.inited, active: V52.active, kennel: V52.kennel ? V52.kennel.id : '', kennelCut: { n: V52KEN.cut.length, cur: +V52KEN.cur.toFixed(2) }, force: V4DOORF.force ? V4DOORF.force.tag : '', exiting: !!V52.exiting, dogsBuilt: !!V52.dogsBuilt, camPhi: V52.camPhi,
          camT: V52.camT ? { t: +V52.camT.t.toFixed(2), dur: V52.camT.dur } : null,
          cut: V52CUT.mats.map(function(en){ return { rooms: en.rooms.slice(), cur: +en.cur.toFixed(3), op: +en.mat.opacity.toFixed(3), tr: !!en.mat.transparent, n: en.meshes.length }; }),
          bar: bar ? { hidden: !!bar.hidden, on: bar.classList.contains('on'), name: (document.getElementById('v52room-name') || {}).textContent || '', cnt: (document.getElementById('v52room-cnt') || {}).textContent || '' } : null,
          camDist: S.camera ? +S.camera.position.distanceTo(S.controls.target).toFixed(2) : null,
          tgt: S.controls ? [+S.controls.target.x.toFixed(2), +S.controls.target.y.toFixed(2), +S.controls.target.z.toFixed(2)] : null,
          followActive: !!S.followActive,
          lim: S.controls ? [S.controls.minDistance, S.controls.maxDistance] : null,
          ovl: (typeof V4OVL !== 'undefined') ? V4OVL.list.slice() : null,
          pushed: (typeof V4OVL !== 'undefined') ? !!V4OVL.pushed : null,
          silQueue: (typeof ROSTER !== 'undefined' && ROSTER.silQueue) ? ROSTER.silQueue.length : -1, silReady: (typeof ROSTER !== 'undefined') ? ROSTER.silReady : -1,
          sharpN: (typeof ROSTER !== 'undefined') ? ROSTER.sharpN : -1, silN: (typeof ROSTER !== 'undefined') ? (ROSTER.dogs || []).filter(function(d){ return d.hasSil; }).length : -1 };
      },
      rooms: function(){
        var o = {};
        V52.order.forEach(function(id){
          var r = V52.rooms[id]; if (!r) return;
          o[id] = { id: r.id, name: r.name, u: +r.u.toFixed(4), v: +r.v.toFixed(4), w: +r.w.toFixed(4), d: +r.d.toFixed(4),
            doorSide: r.doorSide, doorPos: r.doorPos, doorW: r.doorW, camPhi: r.camPhi || 48,
            c: r.c.map(function(x){ return +x.toFixed(3); }),
            doorOut: [+r.doorOut.x.toFixed(3), +r.doorOut.z.toFixed(3)], doorIn: [+r.doorIn.x.toFixed(3), +r.doorIn.z.toFixed(3)],
            inSpot: [+r.inSpot.x.toFixed(3), +r.inSpot.z.toFixed(3)], exitSpot: [+r.exitSpot.x.toFixed(3), +r.exitSpot.z.toFixed(3)],
            prompts: (r.prompts || []).map(function(p){ return [+p.x.toFixed(3), +p.z.toFixed(3)]; }), count: v52Count(id) };
        });
        return o;
      },
      dogs: function(id){
        return (V52.dogs[id] || []).map(function(it){ return { key: it.key, name: it.name, x: +it.root.position.x.toFixed(3), z: +it.root.position.z.toFixed(3), h: +it.height.toFixed(2), hasSil: !!it.hasSil, sharp: !!it.sharp, lod: !!it.lod, type: it.type, hit: !!it.hit }; });
      },
      enter: function(id){ return v52GoEnter(id); },
      buildDogs: function(){ try { return v52BuildRoomDogs(); } catch (e) { return 'ERR ' + (e && e.stack || e); } },
      exit: function(){ return v52Exit(); },
      enterKennel: function(id){ return v52KennelEnter(ROSTER.kennels[id]); },
      tapKennel: function(id){ v4TapKennel(ROSTER.kennels[id]); return V52.kennel ? V52.kennel.id : ''; },
      doorTap: v52DoorTap,
      roomAt: function(x, z){ return v52RoomAt(x, z); },
      local: function(x, z){ var l = v52W2L(x, z); return { u: +l.u.toFixed(3), v: +l.v.toFixed(3) }; },
      narrow: function(x, z){ return v52Narrow(x, z); },
      l2w: function(u, v){ var p = v52L2W(u, v); return [p.x, p.z]; },
      tick: function(dt){ v52Tick(dt || 0.05, performance.now()); return window.__world.v52.state(); },
      tapDog: function(name){
        var d = null; V52.order.forEach(function(id){ (V52.dogs[id] || []).forEach(function(it){ if (it.name === name) d = it; }); });
        if (d) v52TapRoomDog(d); return !!d;
      },
      near: function(x, z, bd){ var r = v52NearBest(x, z, bd || 99); return r ? { d: +r.d.toFixed(3), key: r.best.key, text: r.best.text } : null; },
      furn: function(){ return V52_FURN.map(function(f){ return { u: f[0], v: f[1], w: f[2], d: f[3], tag: f[4] }; }); },
      furnSegs: function(){ return COLL.segs.filter(function(s){ return String(s.tag || '').indexOf('furn ') === 0; }).length; }
    };
  }
