/* world3d · js/game/dogs.js — 아이 명단 배치·목줄·에스코트·이름표
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v35Hash(s){ var h = 2166136261; for (var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function v4DogSkinFor(name, kkey){
    var T = (typeof V4_DOG_SKINS !== 'undefined') ? V4_DOG_SKINS : null; if (!T) return null;
    var nm = String(name || '').replace(/\/.*$/, '');
    return T[nm + '|' + (kkey || '')] || T[nm] || null;
  }
  function v35PetTypeFor(name, kkey){
    var sk = v4DogSkinFor(name, kkey); if (sk) return sk[0];
    if (name.indexOf('세모') >= 0) return 'golden_retriever';
    if (name.indexOf('비숑') >= 0) return 'bichon';
    if (name.indexOf('푸들') >= 0) return 'poodle';
    if (name.indexOf('포메') >= 0) return 'pome_spitz';
    if (name.indexOf('코기') >= 0) return 'welsh_corgi';
    if (name.indexOf('말티') >= 0) return 'maltese';
    if (name.indexOf('닥스') >= 0) return 'dachshund';
    if (name.indexOf('허스키') >= 0) return 'husky_malamute';
    if (name.indexOf('냥') >= 0 || name.indexOf('고등어') >= 0 || name.indexOf('치즈') >= 0 || name.indexOf('삼색') >= 0) return 'cat_chubby';
    return PET16_TYPES[v35Hash(name + '|' + (kkey || '')) % PET16_TYPES.length];
  }
  function v35TypeUrl(type){ return type === 'bichon' ? 'assets/pets_fix/bichon_rigged_v4_stretchfix.glb' : (type === 'maltese' ? 'assets/pets_fix/maltese_normalfix.glb' : ('assets/pets16_rigged_v1/' + type + '.glb')); }   /* 1단계 대개편: 수정본 9종(maltese_normalfix 포함) */
  function v35EnsureType(type, cb){
    if (ROSTER.types[type]){ cb(ROSTER.types[type]); return; }
    if (ROSTER.loading[type]){ ROSTER.loading[type].push(cb); return; }
    ROSTER.loading[type] = [cb];
    loadGLB(v35TypeUrl(type)).then(function(g){
      ROSTER.types[type] = g;
      (ROSTER.loading[type] || []).forEach(function(f){ try { f(g); } catch (e) {} });
      delete ROSTER.loading[type];
    }, function(){ delete ROSTER.loading[type]; });
  }
  function v35LoadFile(url, cb){
    if (ROSTER.files[url]){ cb(ROSTER.files[url]); return; }
    if (ROSTER.loading[url]){ ROSTER.loading[url].push(cb); return; }
    ROSTER.loading[url] = [cb];
    loadGLB(url).then(function(g){
      ROSTER.files[url] = g;
      (ROSTER.loading[url] || []).forEach(function(f){ try { f(g); } catch (e) {} });
      delete ROSTER.loading[url];
    }, function(){ delete ROSTER.loading[url]; });
  }
  // v3.6 (#13/#15): 스킨드 메시 복제 — 뼈대를 이름으로 다시 묶는다 (여러 마리 동시 표시용)
  function v35CloneSkinned(src){
    var clone = src.clone(true);
    var nMap = {}; clone.traverse(function(o){ if (o.isBone) nMap[o.name] = o; });
    var srcMeshes = []; src.traverse(function(o){ if (o.isSkinnedMesh) srcMeshes.push(o); });
    var clMeshes = []; clone.traverse(function(o){ if (o.isSkinnedMesh) clMeshes.push(o); });
    for (var i = 0; i < clMeshes.length; i++){
      var sm = srcMeshes[i], cm = clMeshes[i]; if (!sm || !cm || !sm.skeleton) continue;
      var bones = sm.skeleton.bones.map(function(b){ return nMap[b.name] || b; });
      var sk = new THREE.Skeleton(bones, sm.skeleton.boneInverses);
      cm.bind(sk, sm.bindMatrix);
    }
    return clone;
  }
  /* 하이브리드 굽기용 클론 — 원본 스킨드 클론 + 루트 초기화 + 최저 발 위치를 y=0 으로 lift */
  function v4BakeClone(sceneObj){
    var c = v35CloneSkinned(sceneObj);
    c.position.set(0, 0, 0); c.quaternion.identity();
    c.updateWorldMatrix(true, true);
    var minY = Infinity, i, b, y;
    for (i = 0; i < V4HYB_DOG.pawNames.length; i++){
      b = c.getObjectByName(V4HYB_DOG.pawNames[i]);
      if (b){ y = b.getWorldPosition(new THREE.Vector3()).y; if (y < minY) minY = y; }
    }
    if (isFinite(minY) && Math.abs(minY) > 1e-5){ c.position.y = -minY; c.updateWorldMatrix(true, true); }
    return c;
  }
  /* hybridGallop.js 이식 — src(백구 v5) 클립의 회전과 Hips 높이를 dst 리그 뼈 이름에 월드 델타로 굽는다.
     frontRoots 를 비우면 '백구 v5 전체' 클립. onWarn(str) 로 짝 없는 뼈를 모은다. */
  function v4BakeHybridGallop(o){
    var srcScene = o.src, srcClip = o.srcClip, dstScene = o.dst, dstClip = o.dstClip;
    var frontRoots = o.frontRoots || [], pawNames = o.pawNames || V4HYB_DOG.pawNames, map = o.map || {};
    var hipsName = o.hipsName || 'Hips';
    var followBody = (o.followBody == null) ? 0.3 : o.followBody;
    var phase = o.phase || 0, fps = o.fps || 30, onWarn = o.onWarn || null;
    var s = v4BakeClone(srcScene), d = v4BakeClone(dstScene), f = v4BakeClone(dstScene);

    var bones = [];
    d.traverse(function(obj){ if (obj.isBone) bones.push(obj); });   /* 부모가 항상 먼저 */
    function by(root, n){ var b = root.getObjectByName(n); if (!b) throw new Error('bone not found: ' + n); return b; }
    function wq(obj){ return obj.getWorldQuaternion(new THREE.Quaternion()); }
    function wp(obj){ return obj.getWorldPosition(new THREE.Vector3()); }

    var front = {};
    frontRoots.forEach(function(n){ by(d, n).traverse(function(b){ front[b.name] = 1; }); });

    var rest = new Map();
    bones.forEach(function(b){
      var sb = s.getObjectByName(map[b.name] || b.name);
      if (!sb && !front[b.name]){ var msg = 'src에 없는 뼈(고정됨): ' + b.name; if (onWarn) onWarn(msg); try { console.warn('[v4 hybrid] ' + msg); } catch (eCw) {} }
      rest.set(b.name, { sb: sb, srcW: sb ? wq(sb) : null, dstW: wq(b), local: b.quaternion.clone() });
    });

    var sHips = by(s, map[hipsName] || hipsName), dHips = by(d, hipsName);
    var sHipsRest = wp(sHips), dHipsRest = wp(dHips);
    var ratio = dHipsRest.y / sHipsRest.y;
    var pawRestY = Math.min.apply(null, pawNames.map(function(n){ return wp(by(d, n)).y; }));

    var mixS = new THREE.AnimationMixer(s), mixF = new THREE.AnimationMixer(f);
    mixS.clipAction(srcClip).play();
    mixF.clipAction(dstClip).play();

    var n = Math.ceil(srcClip.duration * fps);
    var times = []; for (var ti = 0; ti <= n; ti++) times.push((ti / n) * srcClip.duration);
    var tmpV = new THREE.Vector3();

    function pass(lift){
      var quats = new Map(), hipsPos = [];
      bones.forEach(function(b){ quats.set(b.name, []); });
      var minPaw = Infinity;
      for (var i = 0; i <= n; i++){
        var u = i / n;
        mixS.setTime(u * srcClip.duration);
        mixF.setTime(((u + phase) % 1) * dstClip.duration);
        s.updateWorldMatrix(true, true);
        f.updateWorldMatrix(true, true);
        for (var bi = 0; bi < bones.length; bi++){
          var b = bones[bi], r = rest.get(b.name);
          if (b === dHips){
            var p = wp(sHips).sub(sHipsRest).multiplyScalar(ratio).add(dHipsRest);
            p.y += lift;
            b.parent.updateWorldMatrix(true, false);
            b.position.copy(b.parent.worldToLocal(p));
            hipsPos.push(b.position.x, b.position.y, b.position.z);
          }
          if (front[b.name]){
            var fb = f.getObjectByName(b.name);
            if (frontRoots.indexOf(b.name) >= 0){
              var keep = wq(fb);                                        /* 원본 모델 공간 방향 */
              var follow = wq(b.parent).multiply(fb.quaternion);        /* 가슴 따라가기 */
              keep.slerp(follow, followBody);
              b.quaternion.copy(wq(b.parent).invert().multiply(keep));
            } else {
              b.quaternion.copy(fb.quaternion);
            }
          } else if (r.sb){
            var w = wq(r.sb).multiply(r.srcW.clone().invert()).multiply(r.dstW);   /* 월드 델타 */
            b.quaternion.copy(wq(b.parent).invert().multiply(w));
          } else {
            b.quaternion.copy(r.local);
          }
          var qa = b.quaternion;
          quats.get(b.name).push(qa.x, qa.y, qa.z, qa.w);
        }
        d.updateWorldMatrix(true, true);
        for (var pi = 0; pi < pawNames.length; pi++){ var py = wp(by(d, pawNames[pi])).y; if (py < minPaw) minPaw = py; }
      }
      return { quats: quats, hipsPos: hipsPos, minPaw: minPaw };
    }

    var out = pass(0);
    var lift = Math.max(0, pawRestY - out.minPaw);   /* 클립 전체에 상수 보정 */
    if (lift > 0) out = pass(lift);

    /* 회전 + Hips 위치만 (다른 position/scale 트랙 금지) */
    var tracks = bones.map(function(b){
      return new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times.slice(), out.quats.get(b.name));
    });
    tracks.push(new THREE.VectorKeyframeTrack(dHips.name + '.position', times.slice(), out.hipsPos));
    return { clip: new THREE.AnimationClip(o.name || 'GallopHybrid', srcClip.duration, tracks), ratio: ratio, lift: lift, keys: n + 1, minPaw: out.minPaw, pawRestY: pawRestY };
  }
  function v4HybLoad(){
    if (V4HYB.state === 'loading' || V4HYB.state === 'ready' || V4HYB.tried >= 3) return;
    V4HYB.state = 'loading'; V4HYB.tried++;
    loadGLB('assets/baekgu_rigged_v5.glb').then(function(g){
      var gal = null;
      (g.animations || []).forEach(function(c){ if (c.name === 'Gallop') gal = c; });
      if (!gal){ V4HYB.state = 'error'; V4HYB.err = '백구 v5 Gallop 클립 없음'; return; }
      V4HYB.gltf = g; V4HYB.gallop = gal; V4HYB.state = 'ready'; V4HYB.err = null;
      v4HybPump();
    }, function(e){ V4HYB.state = 'error'; V4HYB.err = String((e && (e.message || e.type)) || e); });
  }
  /* 모델 1개 굽기 — 결과는 gltf 단위로 캐시 (실패해도 이유만 남기고 기존 폴백 사용) */
  function v4HybRec(gltf, type){
    var id = gltf.scene.uuid, rec = V4HYB.recs[id];
    if (rec) return rec;
    var by = {}; (gltf.animations || []).forEach(function(c){ by[c.name] = c; });
    rec = { type: type || '', status: '', clip: null, reason: '', warns: [], ms: 0 };
    if (by['Sniff'] && by['Gallop']){ rec.status = 'native'; rec.reason = '백구 v5 리그 자체 모델 — 원본 Gallop 그대로 사용'; }
    else if (!by['Gallop']){ rec.status = 'failed'; rec.reason = 'Gallop 클립 없음'; }
    else {
      if (V4HYB.state !== 'ready') return null;
      var t0 = performance.now();
      try {
        var hb = v4BakeHybridGallop({ name: 'GallopHybrid', src: V4HYB.gltf.scene, srcClip: V4HYB.gallop, dst: gltf.scene, dstClip: by['Gallop'],
          frontRoots: V4HYB_DOG.frontRoots, pawNames: V4HYB_DOG.pawNames, map: {}, hipsName: 'Hips', followBody: V4HYB_DOG.followBody,
          phase: V4HYB_DOG.phase, fps: V4HYB_DOG.fps, onWarn: function(m){ rec.warns.push(m); } });
        rec.clip = hb.clip; rec.status = 'ok'; rec.lift = +hb.lift.toFixed(3); rec.ratio = +hb.ratio.toFixed(3); rec.dur = +hb.clip.duration.toFixed(3);
      } catch (eB) {
        rec.status = 'failed'; rec.reason = String((eB && eB.message) || eB);
        try { console.warn('[v4 hybrid] 굽기 실패(' + rec.type + '): ' + rec.reason); } catch (eCw) {}
      }
      rec.ms = Math.round(performance.now() - t0);
    }
    V4HYB.recs[id] = rec;
    return rec;
  }
  function v4HybApply(own, rec){
    own.hybrid = rec.status;
    if (rec.status === 'ok' && own.mixer && own.actions && !own.actions['GallopHybrid']) own.actions['GallopHybrid'] = own.mixer.clipAction(rec.clip);
  }
  /* 강아지 mixer 를 만든 직후 호출 — 아직 못 구웠으면 줄을 세우고, 한 번에 1종씩 나눠 굽는다(끊김 방지).
     urgent = 산책 동행견(먼저 굽는다) */
  function v4HybAttach(own, gltf, type, urgent){
    try {
      if (!own || !own.mixer || !own.actions || !gltf || !gltf.scene) return;
      var known = V4HYB.recs[gltf.scene.uuid];
      if (known){ v4HybApply(own, known); return; }
      own.hybrid = 'pending';
      V4HYB.wait[urgent ? 'unshift' : 'push']({ own: own, gltf: gltf, type: type });
      if (V4HYB.state === 'ready') v4HybPump(); else v4HybLoad();
    } catch (eH) {}
  }
  function v4HybPump(){
    if (V4HYB.pumping) return;
    V4HYB.pumping = true;
    setTimeout(function(){
      V4HYB.pumping = false;
      var w = V4HYB.wait.shift(); if (!w) return;
      if (!w.own.dead){ var rec = v4HybRec(w.gltf, w.type); if (rec) v4HybApply(w.own, rec); }
      if (V4HYB.wait.length) v4HybPump();
    }, 30);
  }
  /* 빠른 이동 클립 — GallopHybrid → (v5 자체 모델 · 굽기 실패) Gallop → Trot → Walk.
     아직 굽는 중(pending)인 짧은 순간에는 깨진 원본 Gallop 대신 기존 폴백(Trot)을 쓴다 */
  function v4FastClipName(g){
    var a = g && g.actions; if (!a) return null;
    if (a['GallopHybrid']) return 'GallopHybrid';
    if (a['Gallop'] && g.hybrid !== 'pending') return 'Gallop';
    return a['Trot'] ? 'Trot' : (a['Walk'] ? 'Walk' : null);
  }
  /* 갤럽 재생 배속 — 실제 속도에 맞춤(느릴 때 헛발질 0) · Trot/Walk 폴백은 기존 1.25x */
  function v4FastTs(name, speed){
    return (name === 'GallopHybrid' || name === 'Gallop') ? Math.max(0.80, Math.min(1.25, 0.85 + ((speed || 0.98) - 0.625) * 0.189)) : 1.25;
  }
  function v4HybInfo(){
    var o = { state: V4HYB.state, err: V4HYB.err, ok: 0, native: 0, failed: 0, pending: V4HYB.wait.length, list: [] };
    Object.keys(V4HYB.recs).forEach(function(k){
      var r = V4HYB.recs[k]; o[r.status]++;
      o.list.push({ type: r.type, status: r.status, reason: r.reason, ms: r.ms, lift: r.lift, dur: r.dur, warns: r.warns.length });
    });
    return o;
  }
  // v3.6 (#15): bbox 2배 정규화 큐브 버그 수정 — 지오메트리 원본 정점에서 직접 실측 (스킨드 메시의 이중 스케일 bbox 무시)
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
  function v35KennelDogInit(item){
    item.type = v35PetTypeFor(item.name, item.kennel.id);
    item.variant = v35VariantFor(item.name, item.type, item.kennel.id);
  }
  // 견사 88마리 실루엣을 백그라운드에서 한 마리씩 지연 생성 (첫 로딩 부담 0)
  function v35BuildSilQueue(){
    ROSTER.silQueue = [];
    ROSTER.dogs.forEach(function(it){ if (!it.npc && !it.hasSil) ROSTER.silQueue.push(it); });
  }
  function v35SilTick(){
    if (!ROSTER.silQueue.length) return;
    // 한 번에 최대 6마리까지 · 아직 타입 로딩 중이면 백그라운드로 미리 받아 둔다
    for (var step = 0; step < 6 && ROSTER.silQueue.length; step++){
      var it = ROSTER.silQueue[0];
      if (it.kennel && it.kennel.guestOut){ ROSTER.silQueue.shift(); continue; }
      var tpl = ROSTER.types[it.type];
      if (!tpl){ v35EnsureType(it.type, function(){}); break; }   // 로딩 중 — 다음 틱에 재시도
      ROSTER.silQueue.shift();
      try {
        var sil = v35SilTemplate(tpl).clone(true);
        sil.scale.setScalar(it.height);
        sil.visible = true;
        it.root.add(sil); it.sil = sil; it.hasSil = true;
        ROSTER.silReady++;
      } catch (e) {}
    }
    // 다음에 필요한 타입을 미리 백그라운드 로딩 (첫 로딩 필수 에셋 외에는 천천히)
    if (ROSTER.silQueue.length){
      for (var q = 0; q < ROSTER.silQueue.length; q++){
        var qt = ROSTER.silQueue[q].type;
        if (!ROSTER.types[qt] && !ROSTER.loading[qt]){ v35EnsureType(qt, function(){}); break; }
      }
    }
  }
  // 가까운 아이만 선명한 리깅 3D (최대 8마리) — 스킨드 복제 + Idle 걷기 + 품종/이로치 텍스처
  function v35KennelMakeSharp(it){
    if (it.sharp) return true;
    var tpl = ROSTER.types[it.type]; if (!tpl) return false;
    var src = v35CloneSkinned(tpl.scene);
    src.traverse(function(o){ if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    var holder = new THREE.Group(); holder.add(src);
    var b0 = v37BoundsOf(holder); var sz0 = b0.getSize(new THREE.Vector3());   // v3.8 (#67): 스킨드 실측 경계
    if (sz0.x > sz0.z * 1.12) src.rotation.y = V35_FACE;
    var b = v37BoundsOf(holder); var sz = b.getSize(new THREE.Vector3());
    src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    holder.scale.setScalar(it.height / Math.max(0.001, sz.y));
    holder.visible = false;
    it.root.add(holder);
    var mixer = new THREE.AnimationMixer(src); var actions = {};
    (tpl.animations || []).forEach(function(c){ actions[c.name] = mixer.clipAction(c); });
    if (actions['Idle']){ actions['Idle'].play(); it.cur = actions['Idle']; }
    it.sharp = holder; it.mixer = mixer; it.actions = actions; it.static = false; v4HybAttach(it, tpl, it.type);
    it.coatRoot = src;
    if (v35ApplyVariant(src, it.type, it.variant)){ if (it.variant.iro) ROSTER.irochi++; }
    else try { v36BrightenAnimal(src, it.type === 'cat_chubby' ? 'cat' : 'dog'); } catch (eBr) {}   // v3.7 (#40): 무늬를 못 입히는 기기는 원래 털 그대로
    ROSTER.sharpReady++;
    return true;
  }
  function v35BuildKennelTags(){
    var tags = document.getElementById('kTags');
    if (tags && !document.getElementById('kTag1')){
      var p = document.createElement('div'); p.id = 'kTag1'; p.className = 'ktag'; p.style.display = 'none'; tags.appendChild(p);
    }
    var card = document.getElementById('kCard');
    if (card && !card.__v35){
      card.__v35 = true;
      card.addEventListener('click', function(e){
        var b = e.target.closest ? e.target.closest('[data-kc]') : null; if (!b) return;
        var a = b.getAttribute('data-kc');
        if (a === 'close'){ ROSTER.pinKey = null; ROSTER.pinUntil = 0; ROSTER.muteUntil = performance.now() + 3000; card.classList.remove('on'); card.setAttribute('aria-hidden', 'true'); return; }
        if (a === 'walk'){ var kid = b.getAttribute('data-k'); ROSTER.pinKey = null; ROSTER.pinUntil = 0; v35EscortStart(kid); return; }
      });
    }
  }
  function v35ActiveKennel(now){ return v37ActiveKennel(now); }   // v3.8 (#68): 문·벽 어느 쪽으로 다가가도 감지
  function v35WalkBarInfo(){
    var walking = S.strolling || (typeof ESCORT !== 'undefined' && ESCORT.phase && ESCORT.phase !== 'idle');
    if (!walking) return null;
    var k = (typeof ESCORT !== 'undefined' && ESCORT.k) ? ESCORT.k : null;
    var g = (typeof ESCORT !== 'undefined' && ESCORT.guest) || S.strollGuest || S.edgeDog || null;
    var nm = (g && g.name) ? g.name : (k && k.names && k.names[0]) ? k.names[0] : '아이';
    var room = k ? String(k.full || k.id) : '';
    var ph = (typeof ESCORT !== 'undefined' && ESCORT.phase) || '';
    var tail = ph === 'go' ? ' 데리러 가는 중' : ph === 'back' ? ' 데려다주는 중' : ph === 'out' ? ' 나오는 중' : ' 산책 중';
    return { text: (room ? room + ' · ' : '') + nm + tail };
  }
  function v35UpdateKennelTags(now){
    var pill = document.getElementById('kTag1'), card = document.getElementById('kCard'), rt = document.getElementById('roomToast');
    if (pill) pill.style.display = 'none';
    if (card){ card.classList.remove('on'); card.setAttribute('aria-hidden', 'true'); }
    if (rt){ rt.classList.remove('on'); rt.setAttribute('aria-hidden', 'true'); }
    var wb = v35WalkBarInfo();
    if (wb){
      if (_wb && _wbTx){ if (_wbTx.textContent !== wb.text) _wbTx.textContent = wb.text; _wb.classList.add('on'); _wb.setAttribute('aria-hidden', 'false'); }
      v37HideBar();
      ROSTER.tagCount = 0; ROSTER.tagKey = null;
      return;
    } else if (_wb && _wb.classList.contains('on')){ _wb.classList.remove('on'); _wb.setAttribute('aria-hidden', 'true'); }
    // v3.8 (#68~#70): 방·아이 알약/토스트/카드 전부 폐지 → 화면 하단 중앙 1줄 통합 바(#roomBar) 하나만
    var k = v37ActiveKennel(now);
    if (k){
      ROSTER.tagCount = 1; ROSTER.tagKey = k.id;
      if (!V37BAR.open) v37ShowBar(k, null);
    } else { ROSTER.tagCount = 0; ROSTER.tagKey = null; }
  }
  function v35PickKennel(k){
    if (!k) return false;
    ROSTER.pinKey = k.id; ROSTER.pinUntil = performance.now() + 9000; ROSTER.muteUntil = 0;
    return true;
  }
  function v35BuildLeash(){
    if (LEASH.mesh) return;
    var TS = LEASH.TS, RS = LEASH.RS, N = (TS + 1) * (RS + 1);
    var pos = new Float32Array(N * 3), idx = [];
    for (var i = 0; i < TS; i++) for (var j = 0; j < RS; j++){
      var a = i * (RS + 1) + j, b = a + 1, c = a + (RS + 1), d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    var m = new THREE.MeshStandardMaterial({ color: '#d24b34', roughness: 0.62, metalness: 0.04 });
    var mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.visible = false; mesh.renderOrder = 5; mesh.name = 'leash';
    S.scene.add(mesh); LEASH.mesh = mesh;
  }
  function v35LeashEnds(){
    // v4.11: 백구 삭제 — 목줄은 '실제로 산책 데려 나온 그 강아지'(ESCORT.guest / S.edgeDog / S.strollGuest) 한 마리에만
    var _eph2 = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT.phase : 'idle';
    var _eg2 = (typeof ESCORT !== 'undefined' && ESCORT && _eph2 !== 'idle' && _eph2 !== 'go') ? ESCORT.guest : null;
    var H = S.human, D = _eg2 || S.strollGuest || S.edgeDog || null;
    if (!H || !D || !D.root) return false;
    if (!v4GuestLeashReady(D)) return false;   // v4.16 (49번): 미생성/투명/종료된 강아지 위에는 목줄을 걸지 않는다
    var hand = H.handBone || (H.handBone = (typeof v36HandBone === 'function' ? v36HandBone('R') : null) || (H.model ? H.model.getObjectByName('RightHand') : null));
    if (hand){ H.root.updateMatrixWorld(true); hand.getWorldPosition(_lA); _lA.y -= 0.015; }
    else _lA.set(H.root.position.x + Math.sin(H.root.rotation.y) * 0.2 + Math.cos(H.root.rotation.y) * 0.16, 0.40, H.root.position.z + Math.cos(H.root.rotation.y) * 0.2 - Math.sin(H.root.rotation.y) * 0.16);
    var neck = D.neckBone || (D.model ? (D.neckBone = D.model.getObjectByName('Neck') || D.model.getObjectByName('Neck1') || D.model.getObjectByName('Head')) : null);
    if (neck){
      try { D.root.updateMatrixWorld(true); } catch (eMM) {}
      neck.getWorldPosition(_lB); _lB.y += 0.03;
    } else {
      var bh = (D.height || 0.45);
      _lB.set(D.root.position.x, D.root.position.y + bh * 0.78, D.root.position.z);   // v4.11: 목/가슴 높이 정확히 (머리 윗점 아님)
    }
    V37LEASH.target = (D.name || D.key || 'guest');
    V37LEASH.bpos = [+_lB.x.toFixed(2), +_lB.y.toFixed(2), +_lB.z.toFixed(2)];
    V37LEASH.hpos = [+_lA.x.toFixed(2), +_lA.y.toFixed(2), +_lA.z.toFixed(2)];
    V37LEASH.bone = neck ? (neck.name || 'bone') : 'fallback';
    return true;
  }
  function v4LeashBlocked(a, b){   // 손 ↔ 목 사이를 충돌 선분(견사·운동장 펜스·벽)이 가로막는가
    for (var i = 0; i < COLL.segs.length; i++){
      var s = COLL.segs[i];
      if (s.tag !== 'river' && segCross(a.x, a.z, b.x, b.z, s.ax, s.az, s.bx, s.bz)) return true;
    }
    return false;
  }
  function v35UpdateLeash(dt){
    if (!LEASH.mesh) v35BuildLeash();
    if (!LEASH.mesh) return;
    // v3.8 (#66): 산책 동행견(ESCORT.guest) 우선 — 동행 중 목줄 상시 표시(깜빡임 0%) · 손↔목 거리 최대 0.60 wu 고정
    var _eph = (typeof ESCORT !== 'undefined' && ESCORT) ? ESCORT.phase : 'idle';
    /* 5차 패치: 견사 문 밖에서 나란히 산책할 때(stroll)만 목줄 — 마중(out)·데려다주기(back·in)는 펜스를 사이에 두므로 끔 */
    var D = (_eph === 'stroll' && S.strolling) ? (ESCORT.guest || null) : null;
    // v4.16 (49번): 실제 모델이 보이고 불투명할 때만 표시 (고아 목줄 0)
    var show = !!(S.human && D && !(D.trick && D.trick.name));
    if (show && !v4GuestLeashReady(D)) show = false;
    if (show){ if (!v35LeashEnds()) show = false; }
    var MAXD = 0.60;
    if (show && (Math.hypot(_lB.x - _lA.x, _lB.z - _lA.z) > MAXD * 1.8 || v4LeashBlocked(_lA, _lB))) show = false;   // 너무 멀거나 펜스·벽이 가로막으면 끔 (당김도 함께)
    if (show){
      var ddx = _lB.x - _lA.x, ddz = _lB.z - _lA.z, ddh = Math.hypot(ddx, ddz);
      if (MOVE_ON && window.Movement){
        /* 1단계 코어: 직접 쓰기 대신 Movement 에 넘긴다 — commit 이 강아지 이동 뒤에 같은 한계(0.60)로 당김 */
        try { Movement.setLeash({ on: true, ax: _lA.x, az: _lA.z, bx: _lB.x, bz: _lB.z, max: MAXD }); } catch (eLc0) {}
      } else if (ddh > MAXD && D && D.root){
        var pull = ddh - MAXD;   // v3.8: 손 쪽으로 당김 (이전 부호 반대 → 강아지를 멀리 밀어내던 버그 수정)
        D.root.position.x -= ddx / ddh * pull; D.root.position.z -= ddz / ddh * pull;
        _lB.x -= ddx / ddh * pull; _lB.z -= ddz / ddh * pull;
      }
      var _d2 = Math.hypot(_lB.x - _lA.x, _lB.z - _lA.z); V37LEASH.d = _d2; if (_d2 > V37LEASH.max){ V37LEASH.max = _d2; V37LEASH.info = (D && (D.key || D.name)) + ' a=' + _lA.x.toFixed(1) + ',' + _lA.z.toFixed(1) + ' b=' + _lB.x.toFixed(1) + ',' + _lB.z.toFixed(1) + ' d=' + _d2.toFixed(1) + ' root=' + (D && D.root ? (D.root.position.x.toFixed(1) + ',' + D.root.position.z.toFixed(1)) : '?') + ' neck=' + (D && D.neckBone ? D.neckBone.name : 'none') + ' model=' + (D && D.model ? 'y' : 'n'); }
    }
    LEASH.visible = !!show;
    LEASH.mesh.visible = !!show;
    if (!show){ if (MOVE_ON && window.Movement){ try { Movement.setLeash(null); } catch (eLc1) {} } return; }
    LEASH.visibleFrames++;
    var TS = LEASH.TS, RS = LEASH.RS;
    var arr = LEASH.mesh.geometry.attributes.position.array;
    var dist = _lA.distanceTo(_lB);
    var sag = Math.min(0.18, 0.045 + dist * 0.10);
    _lP.copy(_lA).add(_lB).multiplyScalar(0.5); _lP.y -= sag;
    var vi = 0;
    for (var i = 0; i <= TS; i++){
      var t = i / TS, u = 1 - t;
      var px = u * u * _lA.x + 2 * u * t * _lP.x + t * t * _lB.x;
      var py = u * u * _lA.y + 2 * u * t * _lP.y + t * t * _lB.y;
      var pz = u * u * _lA.z + 2 * u * t * _lP.z + t * t * _lB.z;
      var tx = 2 * u * (_lP.x - _lA.x) + 2 * t * (_lB.x - _lP.x);
      var ty = 2 * u * (_lP.y - _lA.y) + 2 * t * (_lB.y - _lP.y);
      var tz = 2 * u * (_lP.z - _lA.z) + 2 * t * (_lB.z - _lP.z);
      _lT.set(tx, ty, tz); if (_lT.lengthSq() < 1e-8) _lT.set(0, -1, 0); _lT.normalize();
      _lN.set(0, 1, 0).cross(_lT); if (_lN.lengthSq() < 1e-6) _lN.set(1, 0, 0); _lN.normalize();
      _lBn.copy(_lT).cross(_lN).normalize();
      var r = 0.0105;
      for (var j = 0; j <= RS; j++){
        var ang = j / RS * Math.PI * 2, ca = Math.cos(ang) * r, sa = Math.sin(ang) * r;
        arr[vi++] = px + _lN.x * ca + _lBn.x * sa;
        arr[vi++] = py + _lN.y * ca + _lBn.y * sa;
        arr[vi++] = pz + _lN.z * ca + _lBn.z * sa;
      }
    }
    LEASH.mesh.geometry.attributes.position.needsUpdate = true;
    LEASH.mesh.geometry.computeVertexNormals();
  }
  function v49CorrZ(x){ return V49CORR.z0 + (x - V49CORR.x0) * V49CORR.m; }
  function v49InCorridor(x, z){
    return x >= V49CORR.xMin && x <= 7.32 && Math.abs(z - v49CorrZ(x)) <= 0.34;
  }
  function v49CollR(x, z, R){
    var base = R || COLL.R;
    if (typeof v52Narrow === 'function' && v52Narrow(x, z)) return Math.min(base, V52_NARROW_R);   // v52: 사무실동 실내·문 통로는 좁은 반지름
    if (V4PK.k && v4InKennelNarrow(V4PK.k, x, z)) return Math.min(base, V49CORR.rIn);   // 6차 패치: 똥 치우러 들어간 그 견사 안
    if ((V4KW.k && v4InKennelNarrow(V4KW.k, x, z)) || (V4KW.from && v4InKennelNarrow(V4KW.from, x, z))) return Math.min(base, V49CORR.rIn);   // 11차 ⑥: 바닥을 톡 해서 들어간(나오는) 그 견사 안
    return v49InCorridor(x, z) ? Math.min(base, V49CORR.rIn) : base;
  }
  function v49KennelStand(k){ return k.room52 ? { x: V52.rooms[k.room52].inSpot.x, z: V52.rooms[k.room52].inSpot.z } : { x: k.cx, z: v49CorrZ(k.cx) }; }   // 12차 ①: 실내 방은 방 안 도착 자리
  function v49MouthOut(){   // 복도 동쪽 출구 바깥 — 실제로 걸어 다닐 수 있는(도달 가능) 첫 자리
    for (var x = 6.95; x <= 8.4; x += 0.05){
      var z = v49CorrZ(x);
      if (NAV.ready ? navReachable(x, z) : navFree(x, z)) return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
    }
    var np = (NAV.ready && typeof navNearestFree === 'function') ? navNearestFree(7.4, v49CorrZ(7.4), 30, true) : -1;
    if (np >= 0){ var c = navCellXZ(np); return { x: c.x, z: c.z }; }
    return { x: 7.4, z: v49CorrZ(7.4) };
  }
  function v49CorridorLeg(fromX, toX){
    var a = Math.max(V49CORR.xMin, Math.min(V49CORR.xMax, fromX));
    var b = Math.max(V49CORR.xMin, Math.min(V49CORR.xMax, toX));
    var out = [], n = Math.max(1, Math.ceil(Math.abs(b - a) / 1.0)), i;
    for (i = 0; i <= n; i++){
      var x = a + (b - a) * (i / n);
      out.push({ x: Math.round(x * 1000) / 1000, z: Math.round(v49CorrZ(x) * 1000) / 1000 });
    }
    return out;
  }
  function v49WestOut(){ return { x: -8.72, z: Math.round(v49CorrZ(-8.72) * 100) / 100 }; }
  function v49MidOut(){ return { x: V49_MID_X, z: Math.round(v49CorrZ(V49_MID_X) * 100) / 100 }; }
  function v49SideOf(k){
    var cx = (k && isFinite(k.cx)) ? Number(k.cx) : 0;
    var dMid = Math.abs(cx - V49_MID_X);
    var dW = Math.abs(cx - V49CORR.xMin), dE = Math.abs(cx - V49CORR.xMouth);
    if (dW + V49_END_MARGIN < dMid && dW <= dE){              // 왼쪽 끝이 충분히 가깝다
      if (!MOVE_ON) return 'w';
      var _wa = v49ApproachOf('w');                          // 3차 모션: 서쪽 틈은 담으로 막힌 자리(가장 가까운 길이 담 밖) → 중앙 입구로 (담 모서리에 끼임 0)
      return (FENCE_POLY && pipW(_wa.x, _wa.z, FENCE_POLY)) ? 'w' : 'm';
    }
    if (dE + V49_END_MARGIN < dMid && dE < dW) return 'e';    // 오른쪽 끝이 충분히 가깝다
    return 'm';                                                // 기본 = 중앙 메인 입구
  }
  function v49ApproachOf(side){
    var wo = (side === 'w') ? v49WestOut() : (side === 'm') ? v49MidOut() : v49MouthOut();
    if (!NAV.ready) return wo;
    var idx = navNearestFree(wo.x, wo.z, 80, true);
    if (idx < 0) return wo;
    var c = navCellXZ(idx);
    return { x: c.x, z: c.z };
  }
  function v49PathLen(pts){ var L = 0; for (var i = 0; i < (pts || []).length - 1; i++) L += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z); return L; }
  function v49YardStart(){ return { x: 5.35, z: 0.15 }; }   // 산책 출발/도착 — 코스 북동쪽(출구 가깝고 넓은 운동장)
  function v49PlanToMouth(fx, fz){
    var mo = v49MouthOut();
    var r = NAV.ready ? planRoute(fx, fz, mo.x, mo.z) : null;
    if (!r || !r.length) r = [{ x: mo.x, z: mo.z }];
    return { route: r, mouth: mo };
  }
  // 현재 위치 → (운동장 A*) → 입구 → 통로 중심선 → 견사 앞
  function v49BuildRouteTo(k, fx, fz, side){
    if (side === 'e'){
      var pm = v49PlanToMouth(fx, fz);
      return pm.route.concat(v49CorridorLeg(V49CORR.xMouth, k.cx));
    }
    var wo = (side === 'w') ? v49WestOut() : v49MidOut(), ap = v49ApproachOf(side);
    var r = NAV.ready ? planRoute(fx, fz, ap.x, ap.z) : null;
    if (!r || !r.length) r = [{ x: ap.x, z: ap.z }];
    var lastP = r[r.length - 1];
    if (Math.hypot(lastP.x - wo.x, lastP.z - wo.z) > 0.05) r = r.concat([wo]);
    return r.concat(v49CorridorLeg(side === 'w' ? V49CORR.xMin : V49_MID_X, k.cx));
  }
  function v49RouteToKennelFrom(k, fx, fz, forceSide){
    if (v49InCorridor(fx, fz)) return v49CorridorLeg(fx, k.cx);
    if (forceSide) return v49BuildRouteTo(k, fx, fz, forceSide);
    var rm = v49BuildRouteTo(k, fx, fz, 'm'), lm = v49PathLen(rm);
    var s0 = v49SideOf(k);
    if (s0 === 'm') return rm;
    var re = v49BuildRouteTo(k, fx, fz, s0), le = v49PathLen(re);
    return (le + V49_END_WIN < lm) ? re : rm;   // 양끝은 실제 경로가 확실히 짧을 때만
  }
  function v49RouteToKennel(k){
    var H0 = S.human ? S.human.root.position : { x: 0, z: 0 };
    return v49RouteToKennelFrom(k, H0.x, H0.z);
  }
  // 견사 앞 → 통로 중심선 → 입구 → (운동장 A*) → 산책 시작 자리
  function v49BuildRouteFrom(k, side, ys){
    if (side === 'e'){
      var mo = v49MouthOut();
      var leg = v49CorridorLeg(k.cx, V49CORR.xMouth);
      var yard = NAV.ready ? planRoute(mo.x, mo.z, ys.x, ys.z) : null;
      if (!yard || !yard.length) yard = [{ x: ys.x, z: ys.z }];
      return leg.concat(yard);
    }
    var legM = v49CorridorLeg(k.cx, side === 'w' ? V49CORR.xMin : V49_MID_X);
    var woM = (side === 'w') ? v49WestOut() : v49MidOut(), apM = v49ApproachOf(side);
    var yardM = NAV.ready ? planRoute(apM.x, apM.z, ys.x, ys.z) : null;
    if (!yardM || !yardM.length) yardM = [{ x: ys.x, z: ys.z }];
    return legM.concat([woM], yardM);
  }
  /* 3차 모션: 구역 동선이 정해졌으면 통로 출구 바로 앞까지만 '나가기'로 걷고, 거기서부터 천천히 함께 산책한다 */
  function v4RouteOutTo(k){
    if (k.room52) return v52EscOut(k);   // 12차 ①
    if (!V4ROUTE.on) return v49RouteFromKennel(k);
    var side = 'm', s0 = v49SideOf(k), g = V49_LOOP.pts[0];
    if (s0 !== 'm' && v49PathLen(v49BuildRouteFrom(k, s0, g)) + V49_END_WIN < v49PathLen(v49BuildRouteFrom(k, 'm', g))) side = s0;
    return v49BuildRouteFrom(k, side, v49ApproachOf(side));
  }
  function v49RouteFromKennel(k, forceSide){
    var ys = v49YardStart();
    if (k.room52) return v52EscLeg(S.human.root.position, ys);   // 12차 ①: 방에서 사람이 걸어 나오는 길
    if (forceSide) return v49BuildRouteFrom(k, forceSide, ys);
    var rm = v49BuildRouteFrom(k, 'm', ys), lm = v49PathLen(rm);
    var s0 = v49SideOf(k);
    if (s0 === 'm') return rm;
    var re = v49BuildRouteFrom(k, s0, ys), le = v49PathLen(re);
    return (le + V49_END_WIN < lm) ? re : rm;
  }
  // 사람: 경유점 배열로 바로 걷기 (startTapWalk 의 커스텀 경로 판)
  function v49StartRoute(pts, noMode){
    if (!S.human || !pts || !pts.length) return null;
    if (S.strolling) stopStroll(true);
    if (MOVE_ON) v4WorkCancel();
    S.tapRoute = pts; S.tapRi = 0;
    S.tapGoal = pts[pts.length - 1];
    S.tapTarget = pts[0];
    S.tapActive = true; S.tapHumanSpd = 0; S.tapDogSpd = 0;
    S.stuck = null; S.bypass = false; S.blockT = 0; S.unstuck = null;
    if (!noMode){ S.mode = 'Walk'; updateUI(); }
    return pts;
  }
  function v49WalkToKennel(k){   // 견사 탭 → 통로 코스로 걸어간다 (산책 시작 아님)
    if (!k) return null; v4EscortCancelEarly('visit'); if (v52EscWaiting()) v52EscCancel(); v49StartRoute(v49RouteToKennel(k), true); return v49KennelStand(k);
  }
  function v4WalkRewardFinish(k, guestName, walkId){   // v4.9: 산책 완료 보상 — v3 doWalk 와 같은 규칙(1시간 쿨타임 · +1 코인/+2 경험치 · 50/100/200/300회 마일스톤)
    var C0 = w3dCareExt(); if (C0) return C0.walkReward(k, guestName, walkId);
    try {
      if (!ST.data) stLoadLocal();
      var nm = guestName || ((k && k.names && k.names[0]) ? k.names[0] : '아이');
      var left = 0; try { left = careLeft('walk'); } catch (e0) { left = 0; }
      if (left > 0){
        V4WALK.lastReward = { granted: false, left: left, at: Date.now() };
        toast('산책 완료! 다음 산책 보상까지 ' + fmtLeft(left));
        return V4WALK.lastReward;
      }
      var c = ST.data.care;
      c.walkUsed = (c.walkUsed || 0) + 1; c.walkLast = Date.now(); c.walks = (c.walks || 0) + 1;
      try { stSave(); } catch (e1) {}
      try { netAward(1, 2); } catch (e2) {}
      V4WALK.rewarded++;
      V4WALK.lastReward = { granted: true, coin: 1, exp: 2, walks: c.walks, at: Date.now() };
      toast('산책 완료! ' + nm + '랑 산책 · ' + v4WonTx(1) + ' · 경험치 +2' + v4WalkSeedTx());
      var n = c.walks;
      if (CARE.milestones.indexOf(n) >= 0 && (c.shared || []).indexOf(n) < 0){ c.shared = (c.shared || []).concat([n]); stSave(); openShareCard(n, true); }
      return V4WALK.lastReward;
    } catch (eW) { return null; }
  }
  function v4KenGuest(k, name){   // 이 견사에서 데리고 나올 그 아이 — 앞에 나와 있으면 그 아이, 안쪽에 있어 안 보이는 아이(견사마다 2~3마리만 그린다)면 같은 규칙으로 만든 정보
    var i, a = (k && k.items) || [];
    for (i = 0; i < a.length; i++) if (a[i].name === name) return a[i];
    if (!name || !k || k.room52 || (k.names || []).concat(k.allNames || []).indexOf(name) < 0) return null;
    var ty = v35PetTypeFor(name, k.id);
    return { name: name, kind: 'dog', kennel: k, type: ty, height: v37DogH(ty) };
  }
  function v35MakeGuest(k, name){
    var first = v4KenGuest(k, name) || k.items[0]; if (!first) return null;
    var guest = { key: 'guest', name: first.name, kind: (first.kind === 'cat' ? 'cat' : 'dog'), root: new THREE.Group(), height: first.height || DOG_H, type: first.type, static: false, model: null, mixer: null, actions: null, cur: null, bob: 0, ready: false, dead: false };
    var _tp = window.__w3dTrial && window.__w3dTrial.pet;   // v4Trial — 월드 테스트 전용: 3D 스튜디오에서 고른 몸·무늬·걸음으로 보이기 (이름·기록은 데려온 그 아이 그대로)
    if (_tp){ guest.type = _tp.type; guest.kind = _tp.kind; guest.height = v37DogH(_tp.type); guest.trial = true; window.__w3dTrial.guest = guest; }
    guest.root.position.set(k.cx, 0, k.cz);
    guest.root.visible = true;
    S.scene.add(guest.root);
    try { v4AOAdd(guest.root, Math.max(0.13, (first.height || DOG_H) * 0.34), 0.95, { y: 0.02, kind: 'guest', ref: guest }); } catch (eAO3) {}
    var build = function(gltf){
      if (!gltf || guest.dead || guest.model) return;
      try {
        // v4.16 (48/49번): 투명·정적 원인(정적 clone) 제거 — 항상 스킨드 리깅 클론 + Idle/Walk + 불투명/가시 보장
        var src = v35CloneSkinned(gltf.scene);
        src.traverse(function(o){
          if (o.isMesh){
            o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; o.visible = true;
            if (o.material){
              var mm = o.material;
              if (mm.transparent || mm.depthWrite === false || (mm.opacity != null && mm.opacity < 0.999)){
                mm = mm.clone(); mm.transparent = false; mm.opacity = 1; mm.depthWrite = true; mm.alphaTest = 0; mm.needsUpdate = true; o.material = mm;
              }
            }
          }
        });
        var holder = new THREE.Group(); holder.add(src); holder.visible = true;
        var b0 = v37BoundsOf(holder); var sz0 = b0.getSize(new THREE.Vector3());
        if (sz0.x > sz0.z * 1.12) src.rotation.y = V35_FACE;
        var b = v37BoundsOf(holder); var sz = b.getSize(new THREE.Vector3());
        src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        holder.scale.setScalar(guest.height / Math.max(0.001, sz.y));
        holder.position.y = 0;
        guest.root.add(holder); guest.model = holder;
        var mixer = new THREE.AnimationMixer(src), actions = {};
        (gltf.animations || []).forEach(function(cl){ try { actions[cl.name] = mixer.clipAction(cl); } catch (ec) {} });
        guest.mixer = mixer; guest.actions = actions;
        if (guest.trial){ try { window.__w3dTrial.dressPet(src, actions); } catch (eTp) {} } else v4HybAttach(guest, gltf, guest.type, true);
        if (actions['Idle']){ actions['Idle'].reset().play(); guest.cur = actions['Idle']; }
        else if (actions['Walk']){ actions['Walk'].reset().play(); guest.cur = actions['Walk']; }
        guest.coatRoot = src;
        if (first.name === '세모' || !v35ApplyVariant(src, guest.type, guest.trial ? window.__w3dTrial.pet.coat : (first.variant || v35VariantFor(first.name, first.type, k.id)))) try { v36BrightenAnimal(guest.root, first.name === '세모' ? 'semo' : (guest.kind === 'cat' ? 'cat' : 'dog')); } catch (eBr) {}
        guest.ready = true;
      } catch (eG0) {}
    };
    if (guest.trial) v35LoadFile(_tp.url, build);
    else if (first.type && first.type !== 'bichon') v35EnsureType(first.type, build);
    else v35LoadFile('assets/pets_fix/bichon_rigged_v4_stretchfix.glb', build);
    return guest;
  }
  /* v4.16 (48번): 동행견 걷기/서기 애니메이션 공통 헬퍼 (speed > 0.05 일 때 Walk 재생 · static 폴백은 바운스)
     3차 모션: 빠른 이동(fast) = GallopHybrid → Gallop → Trot 1.25x → Walk 1.25x (v4FastClipName) · 느린 산책은 Walk 유지 */
  function v35GuestAnim(g, moving, dt, fast){
    if (!g) return;
    if (g.mixer){
      var act = null, fastNm = null;
      if (g.actions){
        fastNm = (fast && moving) ? v4FastClipName(g) : null;
        if (fastNm) act = g.actions[fastNm];
        else if (!moving && V4STR.act && V4STR.act.on && g === ESCORT.guest && g.actions[V4STR_ACTS[V4STR.act.name].clip]) act = g.actions[V4STR_ACTS[V4STR.act.name].clip];   // 3차 모션: 냄새 맡기·앉기 전용 클립(v5 계열)
        else act = (moving && g.actions['Walk']) ? g.actions['Walk'] : (g.actions['Idle'] || g.actions['Walk'] || null);
      }
      var ts = fastNm ? v4FastTs(fastNm, (MOVE_ON && window.Movement && Movement.get('dog')) ? Movement.get('dog').frameSpd : 0.98) : (moving ? 1.25 : 1.0);   /* Walk · Trot 1.25x · Gallop 은 실제 속도에 맞춤 */
      if (act && g.cur !== act){
        try { if (g.cur) g.cur.fadeOut(0.18); } catch (e0) {}
        try { act.reset(); act.setLoop(THREE.LoopRepeat, Infinity); act.setEffectiveTimeScale(ts); act.fadeIn(0.18).play(); } catch (e1) {}
        g.cur = act;
      } else if (act && g.cur === act){
        try { act.setEffectiveTimeScale(ts); } catch (e2) {}
      }
      try { g.mixer.update(dt); } catch (e3) {}
    } else if (g.model){
      if (moving){ g.bob += dt * 9; g.model.position.y = Math.abs(Math.sin(g.bob)) * 0.035; }
      else g.model.position.y = 0;
    }
  }
  /* v4.16 (49번): 실제로 모델이 있고 · 보이고 · 불투명할 때만 목줄을 표시한다 (목줄 고아 0) */
  function v4GuestLeashReady(g){
    if (!g || !g.root || !g.model || g.dead) return false;
    if (!g.root.visible || !g.root.parent) return false;
    if (!g.model.visible) return false;
    var sc = g.root.scale; if (sc && (Math.abs(sc.x) < 0.05 || Math.abs(sc.y) < 0.05)) return false;
    var cnt = 0, maxOp = 0;
    try { g.model.traverse(function(o){ if (o.isMesh && o.visible){ cnt++; var op = (o.material && o.material.opacity != null) ? o.material.opacity : 1; if (op > maxOp) maxOp = op; } }); } catch (e) {}
    return cnt > 0 && maxOp >= 0.85;
  }
  function v35EscortStart(kId, guestName){
    if (ESCORT.phase !== 'idle' || S.strolling) return false;
    if (typeof V36_TOOL !== 'undefined' && V36_TOOL.anim){ V36_TOOL.anim = null; try { v36HideTools(); } catch (eTh) {} }   // v4.16 (48번): 도구 동작 중이면 정리하고 출발
    ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    var k = null;
    if (kId && ROSTER.kennels[kId]) k = ROSTER.kennels[kId];
    else if (kId && V52.rooms[kId]){   // 12차 ①: 꼬물이방·쪼꼬미방·고양이방·사무실 — 그 아이가 있을 때만, 방 안으로 걸어 들어가기 시작
      k = v52EscK(kId, guestName); if (!k || !v52EscWalkIn(k)) return false;
    } else {
      // 가장 가까운 견사 (비어 있지 않은 곳)
      var H = S.human && S.human.root.position; var bd = 1e9;
      Object.keys(ROSTER.kennels).forEach(function(id){ var kk = ROSTER.kennels[id]; if (kk.guestOut || !kk.items.length) return; var d = H ? Math.hypot(H.x - kk.cx, H.z - kk.cz) : 0; if (d < bd){ bd = d; k = kk; } });
    }
    if (!k){ if (!S.strolling) startStrollPlain(); return false; }
    /* v4 QA Q7(12-28): 대기열 이름 = 실제로 데려올 그 아이(k.items — k.names 와 순서가 다를 수 있음)로 통일
       — 시작 때 다른 이름, 완료 때 다른 이름이 섞여 대기열에 남던 버그 제거 */
    var _gItem = v4KenGuest(k, guestName) || (k.items && k.items[0]) || null;
    var _gName = (_gItem && _gItem.name) || guestName || (k.names && k.names[0]) || '아이';
    guestName = _gName;
    ESCORT.phase = 'go'; ESCORT.k = k; ESCORT.t = 0; ESCORT.guestName = guestName; ESCORT.waitOut = 0;
    /* ② 대기열 등록은 아이 ID 기준(견사 k.id 금지) · walkId 를 ESCORT 에 보관해 완료·보상·낮잠 권한을 한 이벤트로 묶는다 */
    ESCORT.queued = V52ESC.queued = !!v4CareFindDog((_gItem && _gItem.id) || '', _gName);   // 12차 ① · 14차 ①(모든 견사): 원래 대기열에 있던 아이면 취소해도 남긴다
    try { var _ce = v4CareAdd('walk', { dogId: v4CareDogKey((_gItem && _gItem.id) || '', _gName), name: _gName, room: k.id }); ESCORT.walkId = (_ce && (_ce.walkId || _ce.id)) || ''; } catch (eCa0) { ESCORT.walkId = ''; }
    try { v37BarkFor(_gItem); } catch (eBk) {}   // 로우파이 울음 — 산책 시작 1회
    ROSTER.pinKey = null; ROSTER.pinUntil = 0; ROSTER.muteUntil = 0;
    S.mode = 'Walk'; updateUI();
    if (k.room52){ toast(guestName + ' 데리러 ' + v4Ro(k.full) + ' 들어가는 중...'); return true; }   // 12차 ①: 이미 걷기 시작했다
    v49StartRoute(v49RouteToKennel(k), true);   // v4.9: 보호소 안쪽 통로 → 견사 앞 (담 밖 직선 질주 0)
    toast((guestName || k.names[0]) + ' 견사 안쪽 통로로 들어가는 중...');
    return true;
  }
  function v35EscortBringOut(){
    var k = ESCORT.k; if (!k) { ESCORT.phase = 'idle'; return; }
    var guest = v35MakeGuest(k, ESCORT.guestName); if (!guest){ ESCORT.phase = 'idle'; startStrollPlain(); return; }
    k.guestOut = true;
    k.items.forEach(function(it){ it.root.visible = false; });
    ESCORT.guest = guest;
    ROSTER.guest = guest;
    guest.root.position.set(k.cx, 0, k.cz);
    var stand = v49KennelStand(k);
    if (MOVE_ON) v4RoutePick();             // 3차 모션: 견사에서 만나는 순간 = 산책 시작 → 구역 추첨
    var outRoute = v4RouteOutTo(k);         // 견사 앞 → 통로 → 출구 → 산책 시작 자리
    // v4.16 (48번): 견사 안(cx) → 문 안쪽(in) → 문(door) → 복도 중심선 → 동쪽 출구 → 운동장 (순간이동 0)
    ESCORT.path = [{ x: k.cx, z: k.cz }, { x: k.inX, z: k.inZ }, { x: k.doorX, z: k.doorZ }].concat(outRoute);
    ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    ESCORT.phase = 'out';
    if (k.room52){ outRoute = v52EscLeg(S.human.root.position, v49YardStart()); V52ESC.goal = outRoute[outRoute.length - 1]; }   // 12차 ①: 사람은 방 안 선 자리에서 바로 문으로
    // 사람도 같은 통로로 함께 걸어 나온다 (3차 모션: 문 앞 마중 인사 → 함께 출발)
    ESCORT.greet = MOVE_ON ? { t: 0, on: false, route: outRoute } : null;
    if (!MOVE_ON) v49StartRoute(outRoute, false);
    showBubble('human', '같이 나가자!', 1600, 'happy');   // v4.16 (47번): '나와~' 교정
  }
  function v4EscortPreMeet(){ return !S.strolling && (ESCORT.phase === 'go' || ESCORT.phase === 'out'); }
  function v4EscortMate(d){   // 지금 데리러 가는(데리고 나오는) 바로 그 아이 — 쓰다듬기·꼬리 흔들기는 취소 사유가 아니다
    return !!(d && ESCORT.k && (d === ESCORT.guest || (d.name === ESCORT.guestName && (ESCORT.k.items || []).indexOf(d) >= 0)));
  }
  function v4EscortCancelEarly(why){
    if (S._arriving || !v4EscortPreMeet()) return false;
    var k = ESCORT.k, g = ESCORT.guest, wid = ESCORT.walkId, queued = ESCORT.queued;
    if (g){
      g.dead = true;   // 늦게 로드되는 모델 빌드 차단
      try { if (g.root && g.root.parent) g.root.parent.remove(g.root); v4AORemove(g.root); } catch (e0) {}
    }
    if (k){ (k.items || []).forEach(function(it){ it.root.visible = true; }); k.guestOut = false; }
    ESCORT.phase = 'idle'; ESCORT.k = null; ESCORT.guest = null; ESCORT.path = null; ESCORT.guestName = null; ESCORT.greet = null; ESCORT.walkId = ''; ESCORT.queued = false;
    ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    ROSTER.guest = null; S.edgeDog = null; S.strollGuest = null; V52ESC.goal = null;
    LEASH.visible = false; if (LEASH.mesh) LEASH.mesh.visible = false; V37LEASH.d = 0; V37LEASH.target = null;
    S.tapActive = false; S.tapTarget = null; S.tapRoute = null; S.tapGoal = null; S.stuck = null; S.escape = null; S.unstuck = null; S.blockT = 0; S.tapHumanSpd = 0;
    if (MOVE_ON){ try { Movement.unbindDog(); Movement.clearHuman(); v4RouteBase(); } catch (e1) {} }
    S.mode = 'Idle'; applyMode(); updateUI();
    if (wid && !queued){   // 이번에 새로 넣은 산책 대기열만 지운다 (원래 있던 아이는 그대로)
      var q = v4CareQueue();
      for (var i = q.length - 1; i >= 0; i--) if (q[i] && (q[i].walkId === wid || q[i].id === wid)) q.splice(i, 1);
      v4CareSave();
    }
    V4ESC_C.n++; V4ESC_C.last = String(why || ''); V4ESC_C.at = Date.now();
    v4SyncWalkBtn();
    /* 접은 산책의 안내는 내리고, 새 동작이 아무 안내도 띄우지 않을 때만 취소 안내를 보여 준다 */
    var old = function(key, text){ return /^(?:careadd:|vcwalk$)/.test(key) || /(?:견사 안쪽 통로로|데리러 .*) 들어가는 중/.test(text); }, tEl = v4Dom('v4toast');
    V4TQ.list = V4TQ.list.filter(function(t){ return !old(t.key, t.text); });
    if (V4.toastKey && old(V4.toastKey, tEl ? tEl.textContent : '')) v4HideToast();
    var seen = function(){ var m = window.Map2dLive; return V4.toastKey + '|' + V4TQ.list.length + '|' + (m && m.isOpen() ? m.probe().toast : ''); }, seen0 = seen();
    if (why !== 'pick') setTimeout(function(){ if (seen() === seen0) v4Toast('산책은 다음에 가요', null, 1600, 'escpre'); }, 0);   // 아이만 바꿔 고른 것이면 산책은 그대로 간다
    return true;
  }
  function v35EscortReturn(){
    if (ESCORT.phase === 'idle' || !ESCORT.k) return false;
    var k = ESCORT.k;
    if (k.room52 && ESCORT.phase === 'go'){ v52EscCancel(); v4WalkStop(); return true; }   // 12차 ①
    if (S.strolling) stopStrollPlain();
    if (typeof V4DETOUR !== 'undefined' && V4DETOUR.active){ try { v4DetourResume(); } catch (eDt) {} }   // 12차 보완: 산책 중 잠깐 들르는(detour) 도중 복귀를 부르면 도착 이벤트를 detour 가 먹고 고착되던 것
    if (ESCORT.phase === 'go' && !ESCORT.guest){   // v3.8: 데리러 가는 중 취소 — 손님 없는 'in' 고착 방지
      ESCORT.phase = 'idle'; ESCORT.k = null; ESCORT.path = null; ESCORT.guestName = null; ESCORT.guest = null; ROSTER.guest = null; ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.walkId = '';
      if (S.tapActive){ S.tapActive = false; S.tapTarget = null; S.tapRoute = null; }
      S.mode = 'Idle'; applyMode(); updateUI();
      return true;
    }
    if (ESCORT.phase === 'in'){ return false; }   // 이미 견사 안으로 들어가는 중 — 끝날 때까지
    ESCORT.greet = null; ESCORT.phase = 'back'; ESCORT.waitOut = 0; ESCORT.bubBackT = 0; ESCORT.bubT = 0;
    S.mode = 'Walk'; updateUI();
    v49StartRoute(v49RouteToKennel(k), true);      // 같은 안쪽 통로로 되돌아간다
    toast((ESCORT.guestName || k.names[0]) + ' 다시 데려다주는 중...');
    return true;
  }
  function v35EscortAtKennelOut(){
    var k = ESCORT.k; if (!k) { ESCORT.phase = 'idle'; return; }
    var g = ESCORT.guest;
    var stand = v49KennelStand(k);
    var sx = (g && g.root) ? g.root.position.x : stand.x;
    var sz = (g && g.root) ? g.root.position.z : stand.z;
    // v4.16 (48번): 순간이동 금지 — 지금 자리 → (복도· 가까운 입구·A*) → 문(door) → 안(in) → 칸 중심(cx)
    // v4 QA(12-28): 돌아갈 때도 대상 아의 방 기준 더 가까운 입구(좌·우)로
    var path = [{ x: sx, z: sz }];
    if (k.room52){   // 12차 ①: 아직 방 밖이면 문으로 들어와서, 이미 들어왔으면 바로 제자리로
      if (v52RoomAt(sx, sz) !== k.room52) path = path.concat(v52EscLeg({ x: sx, z: sz }, { x: k.doorX, z: k.doorZ }), [{ x: k.inX, z: k.inZ }]);
      path.push({ x: k.cx, z: k.cz }); ESCORT.path = path; ESCORT.t = 0; ESCORT.phase = 'in'; ESCORT.bubT = 0;
      return;
    }
    path = path.concat(v49RouteToKennelFrom(k, sx, sz));
    path.push({ x: k.doorX, z: k.doorZ }); path.push({ x: k.inX, z: k.inZ }); path.push({ x: k.cx, z: k.cz });
    ESCORT.path = path;
    ESCORT.t = 0; ESCORT.phase = 'in'; ESCORT.bubT = 0;
  }
  function v35EscortFinishIn(){
    var k = ESCORT.k;
    var _pay = !MOVE_ON || (ESCORT.phase === 'in' && !!ESCORT.guest && Movement.work.once(ESCORT.walkId ? 'walk:' + ESCORT.walkId : ''));   // 3차 모션: 견사 안까지 데려다준 산책만 · 산책 1번당 정확히 1회
    var _gWalkName = (ESCORT.guest && ESCORT.guest.name) || ESCORT.guestName || '';   // v4 QA Q7(12-28): 실제로 산책한 그 아이 이름
    var _gWalkId = ESCORT.walkId || '';   // ② 완료 이벤트(walkId) — 대기열 삭제·낮잠 1회 권한·코인 지급을 한 번만
    if (ESCORT.guest){
      ESCORT.guest.dead = true;   // v4.16 (49번): 늦게 로드되는 비동기 모델 빌드 차단
      if (ESCORT.guest.root && ESCORT.guest.root.parent) ESCORT.guest.root.parent.remove(ESCORT.guest.root);
      v4AORemove(ESCORT.guest.root);   // 9차 ⑦
    }
    if (k){
      k.guestOut = false;
      k.items.forEach(function(it){ it.root.visible = true; });
    }
    ESCORT.guest = null; ESCORT.greet = null; ROSTER.guest = null; ESCORT.k = null; ESCORT.phase = 'idle'; ESCORT.path = null; ESCORT.guestName = null; ESCORT.walkId = ''; ESCORT.t = 0; ESCORT.waitOut = 0; ESCORT.bubOut = 0; ESCORT.bubT = 0; ESCORT.bubBackT = 0;
    if (MOVE_ON){ try { Movement.unbindDog(); } catch (eMvU) {} }   // movement.js: 동행견 액터 해제
    S.edgeDog = null; S.strollGuest = null;
    // v4.16 (49번): 종료 즉시 목줄 고아 숨김
    try { LEASH.visible = false; if (LEASH.mesh) LEASH.mesh.visible = false; V37LEASH.d = 0; V37LEASH.target = null; } catch (eLh) {}
    S.mode = 'Idle'; applyMode(); updateUI();
    try { v4CareFinishWalk(_gWalkName, _gWalkId); } catch (eCf) {}
    if (_pay) try { v4WalkRewardFinish(k, _gWalkName, _gWalkId); } catch (eR) {}          // v4.9: 산책 완료 보상 (코인 · 경험치)
    try { if (k){ v49StartRoute(v49RouteFromKennel(k), false); V4DOORF.out = { side: v4SideOf(k), route: S.tapRoute }; } } catch (eOut) {}   // 사람도 같은 통로로 밖으로 걸어 나온다 (9차 ⑧: 그동안 반대쪽 통로 문 닫힘)
  }
  function v35OnHumanArrive(){
    if (typeof V4DETOUR !== 'undefined' && V4DETOUR.active){ try { v4DetourArrive(); } catch (eDv) {} return; }
    if (ESCORT.phase === 'back' && S.pendingGift && v4GiftDist() < 1.35){ S.pendingGift = null; v4GiftTapNow(); }   // 데려다주는 길에 들러 연 선물
    if (S.pendingPoop){
      var po0 = S.pendingPoop; S.pendingPoop = null;
      if (po0.alive && S.human && Math.hypot(S.human.root.position.x - po0.x, S.human.root.position.z - po0.z) < 0.6) v36StartPoopClean(po0);
      if (ESCORT.phase === 'back' && v4WorkBusy()) return;   // 데려다주는 길: 다 치운 뒤 v35UpdateEscortMv 가 견사로 다시 걷게 한다
    }
    /* 3차 모션: 데리러 가거나 데려다주는 길에 다른 곳을 톡 했다면 — 그 자리에서 견사까지 걸어간 뒤 이어서 진행 (순간이동 0) */
    if (MOVE_ON && (ESCORT.phase === 'go' || ESCORT.phase === 'back') && ESCORT.k){
      var _st = v49KennelStand(ESCORT.k), _hp = S.human.root.position;
      if (Math.hypot(_hp.x - _st.x, _hp.z - _st.z) > 0.6){ v49StartRoute(v49RouteToKennel(ESCORT.k), true); return; }
    }
    if (ESCORT.phase === 'go'){ v35EscortBringOut(); return; }
    if (ESCORT.phase === 'back'){ v35EscortAtKennelOut(); return; }
    try { v37OnHumanArriveExtra(); } catch (e37) {}
  }
  function v35UpdateEscort(dt){
    if (MOVE_ON) return v35UpdateEscortMv(dt);   // 1단계 코어: transform 쓰기는 Movement.tick 만 기록
    if (ESCORT.phase === 'out' || ESCORT.phase === 'in'){
      var g = ESCORT.guest;
      if (!g){ if (ESCORT.phase === 'in'){ v35EscortFinishIn(); } return; }   // v3.8: 손님 없는 'in' 고착 자동 종료
      if (!ESCORT.path) return;
      var spd = (ESCORT.phase === 'out' ? 0.98 : 0.62) * dt;
      ESCORT.t += spd;
      var path = ESCORT.path, total = 0, segs = [];
      for (var i = 0; i < path.length - 1; i++){ var l = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z); segs.push(l); total += l; }
      var d = Math.min(ESCORT.t, total), acc = 0, pos = path[path.length - 1], dirx = 0, dirz = 1;
      for (var s = 0; s < segs.length; s++){
        if (d <= acc + segs[s] || s === segs.length - 1){
          var k2 = segs[s] > 1e-5 ? Math.min(1, (d - acc) / segs[s]) : 1;
          pos = { x: path[s].x + (path[s + 1].x - path[s].x) * k2, z: path[s].z + (path[s + 1].z - path[s].z) * k2 };
          dirx = path[s + 1].x - path[s].x; dirz = path[s + 1].z - path[s].z;
          break;
        }
        acc += segs[s];
      }
      var moving = ESCORT.t < total;
      g.root.position.set(pos.x, 0, pos.z);   // v4.16 (48번): 발바닥 y=0 바닥 접지 — 스케이트·공중 끌림 0
      if (Math.hypot(dirx, dirz) > 1e-4) g.root.rotation.y = Math.atan2(dirx, dirz);
      v35GuestAnim(g, moving, dt, ESCORT.phase === 'out');
      // v4 QA Q14(12-28): 산책 출발 때 한마디만(간격 규칙과 별개로 1회 · 2.0초) — 반복 멘트는 updateStroll 의 20~35초 규칙에 맡김
      ESCORT.bubT = (ESCORT.bubT || 0) + dt;
      if (g.ready && !ESCORT.bubOut){ ESCORT.bubOut = 1; try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.1), 2000, 'happy'); } catch (eB0) {} }
      if (ESCORT.t >= total){
        if (ESCORT.phase === 'out'){
          // 사람이 운동장 시작 자리에 도착하면 산책 시작 (최대 6초만 기다림)
          var H1 = S.human && S.human.root.position;
          var gEnd = path[path.length - 1];
          var humanNear = H1 && Math.hypot(H1.x - gEnd.x, H1.z - gEnd.z) < 1.2;
          if (!humanNear && S.tapActive){ ESCORT.waitOut = (ESCORT.waitOut || 0) + dt; if (ESCORT.waitOut < 6) return; }
          ESCORT.waitOut = 0; ESCORT.phase = 'stroll'; ESCORT.t = 0;
          g.root.position.y = 0;
          S.edgeDog = g; S.strollGuest = g;
          startStrollPlain();
          toast(g.name + '랑 산책 시작! (목줄을 잡았어요)');
          try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.2), V4_BUB_GAP.dur(), 'happy'); } catch (eB2) {}
          S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        } else {
          v35EscortFinishIn();
        }
      }
    } else if (ESCORT.phase === 'back' && ESCORT.guest && S.human){
      // 사람 뒤를 따라 걸어온다 (같은 통로 코스)
      var g2 = ESCORT.guest, Hh = S.human.root;
      var fx = Hh.position.x - Math.sin(Hh.rotation.y) * 0.42 + Math.cos(Hh.rotation.y) * 0.12;
      var fz = Hh.position.z - Math.cos(Hh.rotation.y) * 0.42 - Math.sin(Hh.rotation.y) * 0.12;
      var ddx = fx - g2.root.position.x, ddz = fz - g2.root.position.z, dd = Math.hypot(ddx, ddz);
      var moving2 = false;
      if (dd > 0.04){
        var st = Math.min(dd, Math.max(0.55, dd * 3.4) * dt);
        g2.root.position.x += ddx / dd * st; g2.root.position.z += ddz / dd * st;
        g2.root.rotation.y = Math.atan2(ddx, ddz);
        moving2 = st > 0.05 * dt;
      }
      g2.root.position.y = 0;
      // 복도 안에서는 통로 중심선 밖으로 벽을 뚫지 않게
      if (v49InCorridor(g2.root.position.x, g2.root.position.z)){
        var cz2 = v49CorrZ(g2.root.position.x);
        g2.root.position.z += (cz2 - g2.root.position.z) * Math.min(1, dt * 8);
      }
      v35GuestAnim(g2, moving2 || dd > 0.06, dt);
      ESCORT.bubBackT = (ESCORT.bubBackT || 0) + dt;   // v4 QA Q14: 돌아가는 길 반복 말풍선 제거 — 20~35초 규칙은 stroll 에서만
    }
  }
  /* 1단계 코어(2026-12-29): 에스코트 컨트롤러 — 나가기(out)/들어가기(in)는 경로 위 지점을 Movement.escortTarget 으로,
     돌아가기(back)는 Movement.heel(뒤 0.36 · 왼쪽 0.28 · 통로에선 발자취 추종)로 넘긴다.
     · 즉시 rotation.y = atan2 (각속도 0) 덮어쓰기 삭제 → approachYaw 제한 회전
     · v35GuestAnim 은 Movement.tick 이 프레임당 1회 호출 (mixer.update 중복 0) */
  /* 마중 — 아이가 사람 쪽으로 천천히 돌아보며 꼬리를 흔들고, 사람은 마주 본다 (1.8초 · 순간이동·급회전 0).
     먼저 다른 곳을 톡 하면 인사를 줄이고 바로 따라 나선다 */
  function v4EscortGreet(g, dt){
    var G = ESCORT.greet, H = S.human.root.position, p = g.root.position;
    G.t += dt;
    Movement.escortTarget(g, { tx: p.x, tz: p.z, dirYaw: Math.atan2(H.x - p.x, H.z - p.z), speed: 0, moving: true, maxYaw: 2.2 });
    if (!G.on && g.ready){
      G.on = true; G.t = Math.min(G.t, 0.2); V4STR.greets++; Movement.noteAct('welcome');
      if (!S.tapActive) mvFaceTo(p.x, p.z);
      try { v4ReactPlay(g, 'wag', 1.6); } catch (e0) {}
      if (window.V4BOND){ if (V4_BUB.chat){ ESCORT.bubOut = 1; showBubble('guest', V4BOND.line(g, 'walk'), 4200, 'happy bond'); } V4BOND.prep(g.type); }
    }
    if (G.t < (g.ready ? 1.8 : 2.5) && !S.tapActive) return true;
    var rt = G.route; ESCORT.greet = null; ESCORT.t = 0;
    if (!S.tapActive){ if (V4ANIM.oneshot) v4AnimEndOneShot(true); v49StartRoute(rt, false); }
    return false;
  }
  function v35UpdateEscortMv(dt){
    if (v4WalkHeld()) return;
    if (ESCORT.phase === 'out' || ESCORT.phase === 'in'){
      var g = ESCORT.guest;
      if (!g){ if (ESCORT.phase === 'in'){ v35EscortFinishIn(); } return; }
      if (!ESCORT.path) return;
      if (ESCORT.phase === 'out' && ESCORT.greet && v4EscortGreet(g, dt)) return;   // 3차 모션: 문 앞 마중
      var spdW = (ESCORT.phase === 'out' ? 0.98 : 0.62);
      ESCORT.t += spdW * dt;
      var path = ESCORT.path, total = 0, segs = [];
      for (var i = 0; i < path.length - 1; i++){ var l = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z); segs.push(l); total += l; }
      var d = Math.min(ESCORT.t, total), acc = 0, pos = path[path.length - 1], dirx = 0, dirz = 1;
      for (var s = 0; s < segs.length; s++){
        if (d <= acc + segs[s] || s === segs.length - 1){
          var k2 = segs[s] > 1e-5 ? Math.min(1, (d - acc) / segs[s]) : 1;
          pos = { x: path[s].x + (path[s + 1].x - path[s].x) * k2, z: path[s].z + (path[s + 1].z - path[s].z) * k2 };
          dirx = path[s + 1].x - path[s].x; dirz = path[s + 1].z - path[s].z;
          break;
        }
        acc += segs[s];
      }
      var moving = ESCORT.t < total;
      Movement.escortTarget(g, { tx: pos.x, tz: pos.z, dirYaw: Math.atan2(dirx, dirz), speed: spdW, fast: ESCORT.phase === 'out', moving: moving });
      ESCORT.bubT = (ESCORT.bubT || 0) + dt;
      if (g.ready && !ESCORT.bubOut){ ESCORT.bubOut = 1; try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.1), 2000, 'happy'); } catch (eB0) {} }
      if (ESCORT.t >= total){
        if (ESCORT.phase === 'out'){
          // 사람이 운동장 시작 자리에 도착하면 산책 시작 (최대 6초만 기다림)
          var H1 = S.human && S.human.root.position;
          var gEnd = path[path.length - 1];
          var humanNear = H1 && Math.hypot(H1.x - gEnd.x, H1.z - gEnd.z) < 1.2;
          if (!humanNear && S.tapActive){ ESCORT.waitOut = (ESCORT.waitOut || 0) + dt; if (ESCORT.waitOut < 6) return; }
          ESCORT.waitOut = 0; ESCORT.phase = 'stroll'; ESCORT.t = 0;
          S.edgeDog = g; S.strollGuest = g;
          startStrollPlain();
          toast(g.name + '랑 산책 시작! (목줄을 잡았어요)');
          try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(0.2), V4_BUB_GAP.dur(), 'happy'); } catch (eB2) {}
          S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        } else {
          v35EscortFinishIn();
        }
      }
    } else if (ESCORT.phase === 'back' && ESCORT.guest && S.human){
      Movement.heel(ESCORT.guest);   // 사람 뒤 슬롯 추종 (통로 발자취·중심선 보정 포함 · 단일 기록)
      if (ESCORT.k && !S.tapActive && !S.tapTarget && !v4WorkBusy()) v49StartRoute(v49RouteToKennel(ESCORT.k), true);   // 똥을 치우느라 멈췄으면 이어서 데려다준다
      ESCORT.bubBackT = (ESCORT.bubBackT || 0) + dt;
    }
  }
