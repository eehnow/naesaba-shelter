/* world3d · js/game/yard.js — 운동장 기능 (강·문·이름·들쥐·잡초 등)
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v37AddWingBulbs(parent, HV, archU, tag){
    try {
      if (!parent || !archU || !archU.length) return;
      var gl = 0.05, K = GH_ARCH_BASE + GH_ARCH_LEGK * HV - gl, b = GH_ARCH_BRATIO * HV;
      var topY = gl + K + b;
      parent.updateMatrixWorld(true);
      archU.forEach(function(u, i){   // 2027-01-02: 양 끝만 → 뼈대 아치 꼭지점마다 전구
        var mat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff7dd', emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.12, roughness: 0.4, metalness: 0 }), 'bulb4');
        put(parent, new THREE.SphereGeometry(0.055, 12, 10), mat, u, topY - 0.14, 0, 0, false, false);
        put(parent, new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), M(PAL.arch), u, topY - 0.05, 0, 0, false, false);
        var w = new THREE.Vector3(u, 0, 0).applyMatrix4(parent.matrixWorld);
        addPool(w.x, w.z, 0.82, 'bulb4');
      });
    } catch (e) {}
  }
  function v37PetOutfit(key, type, outfit){
    var n = null; ROSTER.npcs.forEach(function(x){ if (x.key === key) n = x; }); if (!n) return false;
    var url = 'assets/pets16_outfits_rigged_v1/' + type + '_' + outfit + '.glb';
    v35LoadFile(url, function(gltf){
      try {
        var src = prepModel(gltf);
        var holder = new THREE.Group(); holder.add(src);
        var b0 = v37BoundsOf(holder); var sz0 = b0.getSize(new THREE.Vector3());
        if (sz0.x > sz0.z * 1.12) src.rotation.y = V35_FACE;
        var b = v37BoundsOf(holder); var sz = b.getSize(new THREE.Vector3());
        src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        holder.scale.setScalar(n.height / Math.max(0.001, sz.y));
        if (n.model && n.model.parent) n.model.parent.remove(n.model);
        if (n.mixer){ try { n.mixer.stopAllAction(); } catch (e0) {} }
        n.root.add(holder); n.model = holder; n.static = false;
        var mixer = new THREE.AnimationMixer(src); var actions = {};
        (gltf.animations || []).forEach(function(c){ actions[c.name] = mixer.clipAction(c); });
        n.mixer = mixer; n.actions = actions;
        if (actions['Idle']){ actions['Idle'].play(); n.cur = actions['Idle']; }
        n.type = type; n.modelKey = type + '_' + outfit;
        V37PETO.cur = type + '_' + outfit;
        try { v37InvalidateTop(n.root); } catch (e1) {}
        var el = document.getElementById('gpPetNow'); if (el) el.textContent = type + ' · ' + outfit;
        try { v37SyncMiniUI(); } catch (eM) {}
      } catch (e) { toast('동물 의상 적용 실패'); }
    });
    return true;
  }
  function v37PetCycle(dir){
    var total = V37PETO.types.length * V37PETO.outfits.length;
    V37PETO.i = ((V37PETO.i + dir) % total + total) % total;
    var ti = Math.floor(V37PETO.i / 3), oi = V37PETO.i % 3;
    v37PetOutfit(V37PETO.key, V37PETO.types[ti], V37PETO.outfits[oi]);
    toast('동물 의상 — ' + V37PETO.types[ti] + ' · ' + V37PETO.outfits[oi] + ' (' + (V37PETO.i + 1) + '/' + total + ')');
    return V37PETO.i;
  }
  function v37Init(){
    try {   // v3.8 (#78): 입체 눈더미 장식(SphereGeometry snowCap) 전수 운영자 롱프레스 이동·↻ 회전 등록
      var wg = S.objects && S.objects.winterSnow;
      if (wg){ var ci = 0; wg.children.forEach(function(c){ if (c.isMesh && c.geometry && c.geometry.type === 'SphereGeometry'){ v36OpRegister('snowcap_' + (ci++), c, 0, { adminOnly: true }); } }); }
    } catch (eSc) {}
    try { v37FixNpcDefs(); } catch (e0) {}
    try { v37BindBar(); } catch (e1) {}
    try { v37BindPlotPop(); } catch (e2) {}
    try { v37BindOpMini(); } catch (e3) {}
    try { v37InitGear(); } catch (e4) {}
    try { v37InitGearVol(); } catch (e5) {}
    try { v37InitTextSize(); } catch (e6) {}
    try { v37InitHero(); } catch (e7) {}
    try { v37InitCritters(); } catch (e8) {}
    try { v37FixGate(); } catch (e9) {}
    try { v37SetupGatePick(); } catch (e10) {}
    try { v4SetupShedPick(); } catch (e11) {}   // v4 (2026-12-27): 파란 창고 탭 판정
  }
  function v37Update(dt, now){
    try { v37UpdateBar(now); } catch (e0) {}
    try { v37UpdateCritters(dt, now); } catch (e1) {}
    try { v37UpdatePlotPop(now); } catch (e2) {}
    try { vCapeTick(dt, now); } catch (eCapT) {}
    try { if (V37OBST_T < now){ V37OBST_T = now + 400; v37BuildObst(); } } catch (e3) {}
    try {
      if (S.pendingPlot && now > S.pendingPlot.until){ S.pendingPlot = null; }
      if (S.pendingWeed && S.pendingWeed.pulled) S.pendingWeed = null;
      if (S.pendingMouse && (!S.pendingMouse.alive || (!S.tapActive && !(typeof V4DETOUR !== 'undefined' && V4DETOUR.active && V4DETOUR.data === S.pendingMouse)))) S.pendingMouse = null;   // 2027-01-02: 쫓아가지 않는데 pending 남아 들쥐가 얼지 않게
      if (S.pendingGift && now > S.pendingGift.until && !S.tapActive) S.pendingGift = null;
    } catch (e4) {}
  }
