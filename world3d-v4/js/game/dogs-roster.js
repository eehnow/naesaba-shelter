/* world3d · js/game/dogs-roster.js — 실루엣·변형·NPC 옷·명단 (dogs.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v35RawBounds(root){
    root.updateMatrixWorld(true);
    var bb = new THREE.Box3(), v = new THREE.Vector3(), any = false;
    root.traverse(function(o){
      if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      var pos = o.geometry.attributes.position;
      if (!pos || !pos.count) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      var gb = o.geometry.boundingBox;
      var xs = [gb.min.x, gb.max.x], ys = [gb.min.y, gb.max.y], zs = [gb.min.z, gb.max.z];
      for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++){
        v.set(xs[a], ys[b], zs[c]).applyMatrix4(o.matrixWorld);
        bb.expandByPoint(v); any = true;
      }
    });
    if (!any) bb.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1));
    return bb;
  }
  // v3.6 (#12): 흐릿한 실루엣 템플릿 — 스킨드 지오메트리를 바인드 포즈 정적 메시로 굳혀 반투명 회색 실루엣
  function v35SilTemplate(gltf){
    if (gltf.__sil) return gltf.__sil;
    var mat = new THREE.MeshBasicMaterial({ color: 0xb7c2bb, transparent: true, opacity: 0.34, depthWrite: false });
    var g = new THREE.Group();
    gltf.scene.updateMatrixWorld(true);
    var box = new THREE.Box3();
    gltf.scene.traverse(function(o){
      if (o.isMesh && o.geometry){
        var m = new THREE.Mesh(window.V4BATCH.lite(o.geometry, 16), mat);   // 12-30: 흐린 그림자에는 가벼운 모양
        m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld);
        m.castShadow = false; m.receiveShadow = false; m.frustumCulled = true;
        g.add(m);
      }
    });
    box = v35RawBounds(g);
    var sz = box.getSize(new THREE.Vector3());
    g.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    var wrap = new THREE.Group(); wrap.add(g);
    wrap.scale.setScalar(1 / Math.max(0.001, sz.y));   // 정규화 키 1 → 마리별 root.scale = height
    gltf.__sil = wrap;
    return wrap;
  }
  function v4CoatIro(h, type){
    if (type === 'bichon') return h % 41 === 0 ? 'rosegold' : (h % 37 === 0 ? 'lavender' : '');
    if (type === 'cat_chubby') return h % 43 === 0 ? 'opal' : (h % 37 === 0 ? 'rosegold' : (h % 31 === 0 ? 'lavender' : ''));
    return h % 47 === 0 ? 'opal' : (h % 41 === 0 ? 'gold' : (h % 37 === 0 ? 'mint' : (h % 31 === 0 ? 'pearl' : '')));
  }
  function v35VariantFor(name, type, kkey){
    var sk = v4DogSkinFor(name, kkey);
    if (sk && window.PetCoats) return { id: sk[1], seed: sk[2] >>> 0 };
    if (!window.PetCoats) return null;
    if (!V4COAT){
      V4COAT = {}; var last = [];
      Object.keys(KENNEL_ROSTER).forEach(function(k){
        KENNEL_ROSTER[k].forEach(function(nm){
          var ty = v35PetTypeFor(nm, k), h = v35Hash(nm + '|' + k), iro = v4CoatIro(h, ty), c = null;
          for (var t = 0; t < 6; t++){
            c = PetCoats.pick(ty, (h + t * 7919) >>> 0);
            if (!last.some(function(q){ return q[0] === ty && q[1] === c.id; })) break;
          }
          last.push([ty, c.id]); if (last.length > 4) last.shift();
          V4COAT[nm + '|' + k] = iro ? { id: 'iro_' + iro, seed: h, iro: 1 } : c;
        });
      });
    }
    return V4COAT[(name || '') + '|' + (kkey || '')] || PetCoats.pick(type, v35Hash((name || '') + '|' + (kkey || '')));
  }
  function v35ApplyVariant(root, type, variant){
    try { return !!(variant && window.PetCoats && PetCoats.wear(S.renderer, root, type, variant)); } catch (eCo) { return false; }
  }
  function v4NpcOutfit(item, n){
    if (!n || n.key === 'lucky') return;   // 럭키(baekgu)는 일단 제외
    var ids = V4_NPC_OUTFIT[n.key]; if (!ids || !ids.length || !item || !item.model) return;
    var sk = null; item.model.traverse(function(o){ if (!sk && o.isSkinnedMesh) sk = o; });
    if (!sk || !sk.skeleton) return;
    /* v4.11: pet_items 액세서리 지오메트리는 원본 펫 체형 기준이라 NPC 뼈대에 스킨드로 묶으면 발밑으로 벗어난다
       → NPC 의 Neck 뼈에 강체로 달고, 크기·위치는 NPC 홀더 스케일에 맞춰 목걸이/스카프처럼 보이게 */
    var neckBone = null;
    sk.skeleton.bones.forEach(function(b){ if (!neckBone && (b.name === 'Neck' || b.name === 'Neck1' || b.name === 'Head')) neckBone = b; });
    if (!neckBone) return;
    var scl = (item.model.scale ? item.model.scale.x : 1) || 1;
    ids.forEach(function(id){
      var meta = null; PET_ITEMS.forEach(function(it){ if (it.id === id) meta = it; }); if (!meta) return;
      var apply = function(gltf){
        if (!gltf || (item.npcOutfits && item.npcOutfits[id])) return;
        var srcM = gltf.scene.getObjectByProperty('isSkinnedMesh', true) || gltf.scene.getObjectByProperty('isMesh', true); if (!srcM) return;
        var mesh = new THREE.Mesh(srcM.geometry, srcM.material);
        mesh.frustumCulled = false; mesh.castShadow = true; mesh.name = 'npcitem_' + id;
        mesh.scale.setScalar(scl * 1.12);
        mesh.position.set(0, -0.10 * scl, -0.24 * scl);
        neckBone.add(mesh);
        item.npcOutfits = item.npcOutfits || {}; item.npcOutfits[id] = mesh;
      };
      if (P2.itemTpl[id]) apply(P2.itemTpl[id]);
      else v35LoadFile('assets/pet_items/' + id + '.glb', function(gltf){ P2.itemTpl[id] = P2.itemTpl[id] || gltf; apply(gltf); });
    });
  }
  function v35SetupRoster(){
    if (ROSTER.dogs.length) return;
    // ① 운동장 야외 아이들 — v3.6: 16체형 리깅본 사용 · 품종/이로치 텍스처 v2
    OUTDOOR_NPCS.forEach(function(n){
      var _npType = (n.type === 'pets16') ? n.model : (n.model === 'baekgu' ? 'baekgu' : 'cat_cheese');
      var item = { key: n.key, name: n.name, kind: n.kind, npc: true, root: new THREE.Group(), home: { x: wx(n.mx), z: wz(n.my) }, tgt: null, waitU: (n.key === 'mungkeu' ? 300 : 1500 + Math.random() * 2500), model: null, mixer: null, actions: null, cur: null, static: false, height: v37DogH(_npType), scaleK: 1, type: _npType, roam: n.roam || 0, modelKey: n.model, tint: n.tint, bob: Math.random() * 10 };   // v3.8 (#102): 체급 통일표
      item.root.position.set(item.home.x, 0.03, item.home.z);
      S.scene.add(item.root);
      try { v4AOAdd(item.root, Math.max(0.13, item.height * 0.34), 0.95, { y: 0.02, kind: 'npc', ref: item }); } catch (eAO1) {}
      // v3.7 (#56): 야외 NPC 탭 판정 — 탭하면 그 아이 이름 알약 1개 표시
      if (P2.hitMat && !item.npcHit){ var nh = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.24, item.height * 0.55), 10, 8), P2.hitMat); nh.position.set(0, item.height * 0.55, 0); nh.userData.pick = { type: 'dog', ref: item }; item.root.add(nh); P2.pick.push(nh); item.npcHit = nh; }
      // v3.8 (#84/#93): tint 는 v37ApplyNpcLook 에서 처리 (뭉크 딥 차콜)
      ROSTER.npcs.push(item); ROSTER.dogs.push(item);
      var apply = function(gltf){
        if (item.model) return;
        if (n.type === 'pets16' || n.type === 'rigged'){
          var src = v35CloneSkinned(gltf.scene);
          src.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
          var probe = new THREE.Group(); probe.add(src);
          src.position.set(0, 0, 0);
          var box = v37BoundsOf(probe); var sz = box.getSize(new THREE.Vector3());   // v3.8 (#67): 스킨드 실측 경계
          var faceFix = sz.x > sz.z * 1.12;
          var holder = new THREE.Group(); holder.add(src);
          if (faceFix) src.rotation.y = V35_FACE;
          var box2 = v37BoundsOf(holder); var sz2 = box2.getSize(new THREE.Vector3());
          src.position.set(-(box2.min.x + box2.max.x) / 2, -box2.min.y, -(box2.min.z + box2.max.z) / 2);
          holder.scale.setScalar(item.height / Math.max(0.001, sz2.y));
          item.root.add(holder); item.model = holder; item.static = false;
          var mixer = new THREE.AnimationMixer(src); var actions = {};
          (gltf.animations || []).forEach(function(c){ actions[c.name] = mixer.clipAction(c); });
          item.mixer = mixer; item.actions = actions; v4HybAttach(item, gltf, _npType);
          if (actions['Idle']){ actions['Idle'].play(); item.cur = actions['Idle']; }
          // v3.8 (#84): 야외 NPC 는 지정 품종·무늬 그대로 (이로치 변종 랜덤 덮어쓰기 금지)
          try { v37ApplyNpcLook(n, src); } catch (eLook) {}
          try { v36BrightenAnimal(item.root, n.key === 'semo' ? 'semo' : (n.key === 'mungkeu' ? 'none' : (n.kind === 'cat' ? 'cat' : 'dog'))); } catch (eBr) {}
          try { v4NpcOutfit(item, n); } catch (eNo) {}   // v4.11: 야외 NPC 옷 입히기 (럭키 제외)
        } else {
          var m = prepModel(gltf);
          var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
          var wrap2 = new THREE.Group(); wrap2.add(m);
          m.position.y -= box.min.y;
          m.position.x -= (box.min.x + box.max.x) / 2; m.position.z -= (box.min.z + box.max.z) / 2;
          wrap2.scale.setScalar(item.height / Math.max(0.001, sz.y));
          item.root.add(wrap2); item.model = wrap2;
          var mixer = new THREE.AnimationMixer(m); var actions = {};
          (gltf.animations || []).forEach(function(c){ actions[c.name] = mixer.clipAction(c); });
          item.mixer = mixer; item.actions = actions; item.static = false; v4HybAttach(item, gltf, _npType);
          if (actions['Idle']){ actions['Idle'].play(); item.cur = actions['Idle']; }
        }
      };
      if (n.model === 'baekgu'){
        if (V35_BAEKGU) apply(V35_BAEKGU); else loadGLB('assets/pets_fix/baekgu_rigged_v5_seamfix.glb').then(function(g){ V35_BAEKGU = g; apply(g); }, function(){});
      } else if (n.type === 'pets16') v35EnsureType(n.model, apply);
      else v35LoadFile(n.model, apply);
    });
    // ② 견사 아이들 — 2D v25.20 명단 규칙(1마리→1 / 2+→2 / 큰 방→3) · v3.6: 전부 흐릿한 실루엣 기본 + 가까운 8마리만 선명한 리깅 3D
    var cells = (L.cells || []).filter(function(c){ return c.kind === 'kennel'; });
    cells.forEach(function(c){
      if (c.id === 'R-B12' && KENNEL_ROSTER['R-B11'] && KENNEL_ROSTER['R-B11'].length) return;   // 큰 방 = R-B11 하나로 합쳐 3마리
      var all = KENNEL_ROSTER[c.id] || [];
      var names;
      if (c.id === 'R-B11') names = all.slice(0, 3);
      else if (all.length >= 2) names = all.slice(0, 2);
      else names = all.slice(0, 1);
      if (!names.length) names = ['백구'];
      var k = { id: c.id, full: c.full || (c.label + ' 견사') || c.id, names: names, allNames: all, cell: c, cx: wx(c.center[0]), cz: wz(c.center[1]), items: [], guestOut: false };
      var a = deg(c.axisU_deg || 0), top = (c.id || '').indexOf('-T') >= 0;
      var dHalf = wl(c.d) / 2, side = top ? 1 : -1;
      k.doorX = k.cx + (-Math.sin(a)) * dHalf * side; k.doorZ = k.cz + (Math.cos(a)) * dHalf * side;
      k.outX = k.cx; k.outZ = v49CorrZ(k.cx);   // v4.9: 견사 앞 = 복도 중심선 위 (예전 +0.46 은 맞은편 견사 안이었다)
      k.inX = k.cx - (-Math.sin(a)) * (dHalf - 0.34) * side; k.inZ = k.cz - (Math.cos(a)) * (dHalf - 0.34) * side;
      var offs = names.length === 1 ? [[0, -0.02]] : names.length === 2 ? [[-0.16, -0.06], [0.16, 0.14]] : [[-0.2, -0.08], [0.2, -0.06], [0, 0.2]];
      names.forEach(function(nm, i){
        var o = offs[i] || [0, 0];
        var ca = Math.cos(a), sa = Math.sin(a), Vx = -sa, Vz = ca;
        var p = { x: k.cx + ca * o[0] + Vx * o[1], z: k.cz + sa * o[0] + Vz * o[1] };
        var item = { key: 'k:' + c.id + ':' + i, name: nm, kennel: k, root: new THREE.Group(), kind: 'dog', inside: true, home: p, model: null, mixer: null, actions: null, cur: null, static: true, height: v37DogH(v35PetTypeFor(nm, c.id)), scaleK: 1, bob: Math.random() * 10, yaw: Math.random() * Math.PI * 2, idx: i, lod: false, sil: null, sharp: null, sharpT: 0, hasSil: false };   // v3.8 (#102): 체급 통일표
        item.root.position.set(p.x, 0.03, p.z); item.root.rotation.y = item.yaw;
        S.scene.add(item.root);
        try { v4AOAdd(item.root, Math.max(0.10, item.height * 0.34), 0.90, { y: 0.028, kind: 'kennel', ref: item }); } catch (eAO2) {}
        k.items.push(item); ROSTER.dogs.push(item);
        v35KennelDogInit(item);
      });
      ROSTER.kennels[c.id] = k;
    });
    // ③ 견사 탭 판정용 보이지 않는 박스 (P2.pick)
    Object.keys(ROSTER.kennels).forEach(function(id){
      var k = ROSTER.kennels[id], c = k.cell;
      var box = new THREE.Mesh(new THREE.BoxGeometry(wl(c.w) * 0.9, 0.42, wl(c.d) * 0.9), P2.hitMat);
      box.position.set(k.cx, 0.30, k.cz); box.rotation.y = -deg(c.axisU_deg || 0);
      box.userData.pick = { type: 'kennel', ref: k };
      S.scene.add(box); P2.pick.push(box);
    });
    v35BuildKennelTags();
    v35BuildSilQueue();
  }
