/* world3d · js/game/dogs-load.js — 스킨·타입 로딩·베이크·하이브리드 (dogs.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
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
