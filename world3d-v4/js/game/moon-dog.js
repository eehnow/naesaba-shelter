/* world3d-test · js/game/moon-dog.js — 황금빛 달빛 백구 (선물상자 보상)
   흰 백구 3D 모델에 코드로 금빛을 입힌 것. 상점에서 누르면 마당에 나오고, 다시 누르면 들어가요.
   · function 선언만 둡니다. rooms.js 의 매 프레임에서 v4MoonTick 을 부릅니다. */
'use strict';
  function v4MoonState(){
    return window.V4MOON || (window.V4MOON = { id: 'pet_legend_moon_baekgu', key: 'naesaba-v4-moondog', d: null, check: 0 });
  }
  function v4MoonOn(){ try { return localStorage.getItem(v4MoonState().key) === '1'; } catch (e) { return !!v4MoonState().mem; } }
  function v4MoonToggle(){
    var M = v4MoonState(), on = !v4MoonOn();
    M.mem = on; M.check = 0;
    try { localStorage.setItem(M.key, on ? '1' : '0'); } catch (e) {}
    toast(on ? '황금빛 달빛 백구가 마당에 왔어요' : '황금빛 달빛 백구가 집에 갔어요');
    if (on) v4scClose();   // 나온 모습이 바로 보이게 상점을 닫는다
  }
  function v4MoonFree(x, z, from){
    if (!NAV || !NAV.ready) return true;
    return navReachable(x, z) && !v4WallBetween(from.x, from.z, x, z);
  }
  function v4MoonSpot(){
    var h = S.human.root.position, o = [[0.6, 0.25], [-0.6, 0.25], [0, 0.65], [0, -0.65]];
    for (var i = 0; i < o.length; i++) if (v4MoonFree(h.x + o[i][0], h.z + o[i][1], h)) return { x: h.x + o[i][0], z: h.z + o[i][1] };
    return { x: h.x, z: h.z };
  }
  function v4MoonSpawn(){
    var M = v4MoonState(), p = v4MoonSpot();
    var d = M.d = { root: new THREE.Group(), home: p, tgt: null, waitU: 1200, mixer: null, actions: {}, cur: null, halo: null, height: v37DogH('baekgu'), dead: false, t: 0 };
    d.root.position.set(p.x, 0.03, p.z);
    S.scene.add(d.root);
    try { v4AOAdd(d.root, Math.max(0.13, d.height * 0.34), 0.95, { y: 0.02, kind: 'moon', ref: d }); } catch (eAO) {}
    var build = function(gltf){
      if (!gltf || d.dead || d.mixer) return;
      try {
        var src = v35CloneSkinned(gltf.scene);
        src.traverse(function(o){
          if (!o.isMesh || !o.material) return;
          o.castShadow = true; o.frustumCulled = false;
          var m = o.material.clone();   // 럭키와 재질을 나눠 쓰지 않게 복사
          if (m.color) m.color.setRGB(1.0, 0.84, 0.46);
          if (m.emissive){ m.emissive = new THREE.Color(0xffb423); m.emissiveMap = m.map || null; m.emissiveIntensity = 0.34; }
          m.needsUpdate = true; o.material = m;
        });
        var holder = new THREE.Group(); holder.add(src);
        var b0 = v37BoundsOf(holder).getSize(new THREE.Vector3());
        if (b0.x > b0.z * 1.12) src.rotation.y = V35_FACE;
        var b = v37BoundsOf(holder), sz = b.getSize(new THREE.Vector3());
        src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        holder.scale.setScalar(d.height / Math.max(0.001, sz.y));
        d.root.add(holder);
        d.mixer = new THREE.AnimationMixer(src);
        (gltf.animations || []).forEach(function(c){ d.actions[c.name] = d.mixer.clipAction(c); });
        if (d.actions['Idle']){ d.actions['Idle'].play(); d.cur = d.actions['Idle']; }
        // 부드러운 금빛 후광
        var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: window.V4TODAY.dot(), color: 0xffc94a, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
        halo.scale.set(d.height * 2.2, d.height * 2.2, 1); halo.position.y = d.height * 0.55;
        d.root.add(halo); d.halo = halo;
      } catch (eB) { window.__moonErr = String(eB && eB.stack || eB); }
    };
    if (V35_BAEKGU) build(V35_BAEKGU);
    else loadGLB('assets/pets_fix/baekgu_rigged_v5_seamfix.glb').then(function(g){ V35_BAEKGU = g; build(g); }, function(){ v4MoonRemove(); M.check = 5; });
  }
  function v4MoonRemove(){
    var M = v4MoonState(), d = M.d; if (!d) return;
    d.dead = true; M.d = null;
    try { v4AORemove(d.root); if (d.root.parent) d.root.parent.remove(d.root); if (d.halo) d.halo.material.dispose(); } catch (e) {}
  }
  function v4MoonAnim(d, name){
    var a = d.actions[name]; if (!a || d.cur === a) return;
    if (d.cur) d.cur.fadeOut(0.2);
    d.cur = a; a.reset().fadeIn(0.2).play();
  }
  function v4MoonTick(dt){
    var M = v4MoonState();
    M.check -= dt;
    if (M.check <= 0 && S.scene && S.human){   // 1초에 한 번: 켜 두었고 가진 아이일 때만 나온다
      M.check = 1;
      var want = v4MoonOn() && !!ownedBaseSet()[M.id];
      if (want && !M.d) v4MoonSpawn(); else if (!want && M.d) v4MoonRemove();
    }
    var d = M.d; if (!d || !d.mixer) return;
    d.mixer.update(dt * 0.9);
    d.t += dt;
    if (d.halo) d.halo.material.opacity = 0.36 + Math.sin(d.t * 1.8) * 0.08;
    if (d.waitU > 0){ d.waitU -= dt * 1000; return; }
    var p = d.root.position;
    if (!d.tgt){
      var a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.6;
      var tx = d.home.x + Math.cos(a) * r, tz = d.home.z + Math.sin(a) * r;
      if (v4MoonFree(tx, tz, p)) d.tgt = { x: tx, z: tz }; else d.waitU = 500;   // 벽 너머로는 안 간다
      return;
    }
    var dx = d.tgt.x - p.x, dz = d.tgt.z - p.z, dd = Math.hypot(dx, dz);
    if (dd < 0.04){ d.tgt = null; d.waitU = 1600 + Math.random() * 3200; v4MoonAnim(d, 'Idle'); return; }
    var st = Math.min(dd, 0.16 * dt);
    p.x += dx / dd * st; p.z += dz / dd * st;
    var diff = ((Math.atan2(dx, dz) - d.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    d.root.rotation.y += diff * Math.min(1, 6 * dt);
    v4MoonAnim(d, 'Walk');
  }
