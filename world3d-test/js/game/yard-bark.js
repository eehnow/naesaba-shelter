/* world3d · js/game/yard-bark.js — 꼭대기 높이·말풍선·짖기·들쥐 위치 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37TopY(root){
    if (!root) return null;
    var key = root, _tnow = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    /* v4 QA Q14(12-28): 말풍선 머리 높이 캐시를 0.9초마다 다시 실측 — 걷기·스켕에 따라 머리 높이가 변해도 말풍선이 빙 떠내리지 않게 */
    if (_v37TopCache && _v37TopCache.has(key)){ var _cc = _v37TopCache.get(key); if (_cc && (_tnow - _cc.t) < 900) return _cc.y; }
    var top = -1e9, any = false, v = new THREE.Vector3();
    try {
      root.updateMatrixWorld(true);
      root.traverse(function(o){
        if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        var pos = o.geometry.attributes.position;
        if (o.isSkinnedMesh && (o.applyBoneTransform || o.boneTransform)){
          var fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform';
          var step = Math.max(1, Math.floor(pos.count / 90));
          for (var i = 0; i < pos.count; i += step){
            v.fromBufferAttribute(pos, i);
            try { o[fn](i, v); } catch (e0) { continue; }
            v.applyMatrix4(o.matrixWorld); if (v.y > top) top = v.y; any = true;
          }
        } else {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          var gb = o.geometry.boundingBox;
          for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++){
            v.set(a ? gb.max.x : gb.min.x, b ? gb.max.y : gb.min.y, c ? gb.max.z : gb.min.z).applyMatrix4(o.matrixWorld);
            if (v.y > top) top = v.y; any = true;
          }
        }
      });
    } catch (e) {}
    var res = any ? top : null;
    if (_v37TopCache) _v37TopCache.set(key, { y: res, t: _tnow });
    return res;
  }
  function v37InvalidateTop(root){ if (_v37TopCache && root) _v37TopCache['delete'](root); }
  function v37BubbleAnchor(key){
    var root = null, fbY = null;
    if (key === 'human' && S.human){ root = S.human.root; }
    else if (key === 'guest' && typeof ESCORT !== 'undefined' && ESCORT.guest){ root = ESCORT.guest.root; }
    else if (S.dogs){ for (var i = 0; i < S.dogs.length; i++){ if (S.dogs[i] && S.dogs[i].key === key){ root = S.dogs[i].root; break; } } }
    if (!root && typeof ROSTER !== 'undefined' && ROSTER.dogs){ for (var r = 0; r < ROSTER.dogs.length; r++){ var rd = ROSTER.dogs[r]; if (rd && rd.key === key){ root = rd.root; break; } } }
    if (!root || !root.parent) return null;   // 대상 미로딩/제거 → 말풍선 즉시 숨김 (#83)
    var top = v37TopY(root);
    if (top == null){ return null; }
    var bx = root.position.x, bz = root.position.z, by = top + 0.08;
    /* 사람과 아이가 가까이 있으면 좌우는 둘 사이 가운데, 높이는 '사람 머리 바로 조금 위' (클로드 의견) */
    if (key !== 'human' && S.human && S.human.root && S.human.root.parent && S.human.root !== root){
      try {
        var H = S.human.root.position, hd = Math.hypot(root.position.x - H.x, root.position.z - H.z);
        if (hd < 2.2){
          var ht = v37TopY(S.human.root);
          bx = (root.position.x + H.x) / 2; bz = (root.position.z + H.z) / 2;
          by = (ht == null ? top : ht) + 0.10;
        }
      } catch (eHb) {}
    }
    return _bubV.set(bx, by, bz);
  }
  function v37BarkKindFor(d){
    if (!d) return 'dog_medium';
    var nm = d.name || '', tp = d.type || '';
    if (nm === '뭉크' || tp === 'pyrenees_chow' || tp === 'husky_malamute' || tp === 'mix_large_floppy') return 'dog_large';
    if (tp === 'cat_chubby') return (nm === '네오' || nm === '제이홉') ? 'cat_chubby' : 'cat_normal';
    if (tp === 'cat_cheese' || d.kind === 'cat') return 'cat_normal';
    if (tp === 'maltese' || tp === 'pome_spitz' || tp === 'papillon' || tp === 'poodle' || tp === 'welsh_corgi' || tp === 'dachshund' || tp === 'mix_small' || tp === 'mix_small_prick' || tp === 'bichon') return 'dog_small';
    return 'dog_medium';
  }
  function v37BarkFile(kind){
    return kind === 'dog_small' ? 'lofi_dog_1_small' : kind === 'dog_large' ? 'lofi_dog_3_large' : kind === 'cat_normal' ? 'lofi_cat_1_normal' : kind === 'cat_chubby' ? 'lofi_cat_2_chubby' : 'lofi_dog_2_medium';
  }
  function v37PlayBark(kind, force){
    try {
      var now = performance.now();
      if (!force && now - V37BARK.last < V37BARK.cool) return false;
      V37BARK.last = now;
      var f = v37BarkFile(kind || 'dog_medium');
      if (v4Master() <= 0.0001 || document.hidden) return false;   // 음소거면 아예 안 튼다
      var ctxB = v4AudioCtx();
      if (ctxB){ v4BarkBuf(ctxB, f); return true; }   // 2026-12-29 v2: 엔진에서 버퍼로 (볼륨 하나 · 크기 맞춤 · 앞 소리는 0.03초 페이드로 끊기)
      var a = V37BARK.sounds[f];
      if (!a){ a = new Audio('assets/sounds/' + f + '.mp3'); a.preload = 'auto'; V37BARK.sounds[f] = a; }
      Object.keys(V37BARK.sounds).forEach(function(k){ var s = V37BARK.sounds[k]; if (s !== a){ try { s.pause(); s.currentTime = 0; } catch (e1) {} } });
      try { a.pause(); a.currentTime = 0; } catch (e2) {}
      a.volume = Math.max(0, Math.min(1, v4Master() * (V4VOL.TRIM_FILE[f] == null ? 1 : V4VOL.TRIM_FILE[f])));   // 옛 브라우저: <audio>.volume
      var p = a.play(); if (p && p.catch) p.catch(function(){});
      return true;
    } catch (e) { return false; }
  }
  function v37BarkFor(d){ if (!d) return; v37PlayBark(v37BarkKindFor(d)); }
  function v37CritterWrap(gltf, sizeMax){
    var m = gltf.scene.clone(true);
    m.traverse(function(o){ if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
    var wrap = new THREE.Group(); wrap.add(m);
    m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    wrap.scale.setScalar(sizeMax / Math.max(sz.x, sz.y, sz.z, 0.001));
    S.scene.add(wrap);
    return wrap;
  }
  function v37RandomGroundPoint(needReach){
    if (!CO) return null;
    for (var i = 0; i < 90; i++){
      var x = (Math.random() * 2 - 1) * (CO.W / 2 - 1.0), z = (Math.random() * 2 - 1) * (CO.D / 2 - 1.0);
      if (!v37GroundOK(x, z, false, false)) continue;
      if (needReach && NAV.ready && !navReachable(x, z)) continue;
      return { x: x, z: z };
    }
    return null;
  }
