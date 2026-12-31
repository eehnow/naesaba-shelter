/* world3d · js/game/characters.js → js/game/chars-load.js — 리사이즈·모델 불러오기·밝기 (characters.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37ResizeSoon(){
    // 2026-12-26: 회전/전체화면 전환 직후 레이아웃이 늦게 잡히는 기기를 위해 0·80·260·600ms 재계산
    try { if (EMBED && window.parent && window.parent !== window){ document.body.classList.toggle('w3d-parent-fsrot', !!window.parent.document.body.classList.contains('fs-rot')); } } catch (ePR) {}
    try { onResize(); } catch (e0) {}
    try { v37MiniPlace(); } catch (e1) {}
    setTimeout(function(){ try { onResize(); } catch (e2) {} try { v37MiniPlace(); } catch (e3) {} }, 80);
    setTimeout(function(){ try { onResize(); } catch (e4) {} try { v37MiniPlace(); } catch (e5) {} }, 260);
    setTimeout(function(){ try { onResize(); } catch (e6) {} try { v37MiniPlace(); } catch (e7) {} }, 600);
  }
  function onResize(){
    if (!S.renderer) return;
    var w = window.innerWidth || document.documentElement.clientWidth || 0, h = window.innerHeight || document.documentElement.clientHeight || 0;
    if (document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port')){ var w0 = w; w = h; h = w0; }   // v4.9: CSS 가로/세로 회전
    if (w < 1 || h < 1) return;
    S.renderer.setPixelRatio(v4QualityDpr());   /* 2026-12-28 최종: 자동 3단계 DPR */
    S.renderer.setSize(w, h, false);
    S.camera.aspect = w / h;
    S.camera.updateProjectionMatrix();
    if (S.controls && S.camera && S.camerasReady) {
      if (typeof v52OnResize === 'function' && v52OnResize()){ S.controls.update(); return; }   // v52: 방 안에서는 방 시점 거리를 화면 비율에 맞춰 다시
      if (typeof v4KbLocked === 'function' && v4KbLocked()){
        updateCameraLimits(S.fitRef || fitDist(S.viewKey));   // v4.16 (35번): 채팅 키보드 중에는 cam.dist 고정 — 줌 순간이동 0
      } else {
        var newFit = fitDist(S.viewKey);
        if (S.fitRef > 0) {
          var off = S.camera.position.clone().sub(S.controls.target).multiplyScalar(newFit / S.fitRef);
          S.camera.position.copy(S.controls.target).add(off);
        }
        S.fitRef = newFit;
        updateCameraLimits(newFit);
        S.controls.update();
      }
    }
  }
  /* v4.9: 백그라운드 → 복귀 때 Chrome 이 잠깐 끊는 소켓 때문에 생기는 'Failed to fetch' 대응 —
     실패하면 800ms → 1800ms 간격으로 2번 더 조용히 다시 시도한다 · 탭이 숨김/오프라인이면 돌아올 때까지 기다렸다 시도 */
  function v49Sleep(ms){ return new Promise(function(res){ setTimeout(res, ms); }); }
  function v49WaitVisibleOnline(){
    return new Promise(function(res){
      var fin = false, t0 = null;
      var done = function(){ if (fin) return; if (document.hidden || (typeof navigator !== 'undefined' && navigator.onLine === false)) return; fin = true; cleanup(); res(); };
      var cleanup = function(){ try { document.removeEventListener('visibilitychange', done); window.removeEventListener('online', done); window.removeEventListener('focus', done); } catch (e) {} if (t0) clearTimeout(t0); };
      try { document.addEventListener('visibilitychange', done); window.addEventListener('online', done); window.addEventListener('focus', done); } catch (e) {}
      t0 = setTimeout(function(){ if (!fin){ fin = true; cleanup(); res(); } }, 8000);
      done();
    });
  }
  function v49Retry(fn, tries){
    tries = (tries == null) ? 2 : tries;
    return new Promise(function(resolve, reject){
      var attempt = 0;
      function run(){
        Promise.resolve().then(fn).then(resolve, function(err){
          if (attempt >= tries){ reject(err); return; }
          attempt++;
          var wait = attempt === 1 ? 800 : 1800;
          var waitP = (document.hidden || (typeof navigator !== 'undefined' && navigator.onLine === false)) ? v49WaitVisibleOnline().then(function(){ return v49Sleep(120); }) : v49Sleep(wait);
          waitP.then(run);
        });
      }
      run();
    });
  }
  function loadGLB(url, ver){
    var u = url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + (ver || ((url && url.indexOf('pets_fix/') >= 0) ? 'sf3' : ASSET_V));   // 1단계 대개편: 동물 수정본(pets_fix/)은 ?v=sf3 · 나머지는 ASSET_V
    function once(){
      return new Promise(function(resolve, reject){
        var loader = new THREE.GLTFLoader();
        // v3.5: Meshopt(EXT_meshopt_compression) + KHR_mesh_quantization 압축 GLB 디코더
        if (typeof window.MeshoptDecoder !== 'undefined' && loader.setMeshoptDecoder) loader.setMeshoptDecoder(window.MeshoptDecoder);
        loader.load(u, resolve, undefined, reject);
      });
    }
    return v49Retry(once, 2);
  }
  function prepModel(gltf){
    var model = gltf.scene;
    model.traverse(function(o){
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = true;
        o.receiveShadow = false;
        if (o.material) {
          o.material.side = THREE.FrontSide;
          if (o.material.map) o.material.map.anisotropy = Math.min(8, S.renderer.capabilities.getMaxAnisotropy());
        }
      }
    });
    return model;
  }
  function brightenMap(map, filter, emis){
    try {
      var img = map.image;
      if (!img || !img.width) return map;
      var c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      var g = c.getContext('2d');
      try { g.filter = filter; } catch (e) {}
      g.drawImage(img, 0, 0);
      var t = new THREE.CanvasTexture(c);
      t.encoding = map.encoding; t.flipY = map.flipY;
      t.wrapS = map.wrapS; t.wrapT = map.wrapT;
      t.needsUpdate = true;
      return t;
    } catch (e) { return map; }
  }
  function v36BrightMap(map, flt){
    if (!map) return map;
    var k = (map.uuid || '') + '|' + flt;
    if (V36BL.cache[k]) return V36BL.cache[k];
    var t = brightenMap(map, flt);
    V36BL.cache[k] = t;
    return t;
  }
  function v36BrightenAnimal(root, kind){
    if (!root) return;
    if (kind === 'none') return;
    // v3.8 (#64/#84): 세모 = 과한 밝기 제거(원본 톤 · emissive 0) + 하얀 래브라도 크림 화이트 톤(노란 채도만 낮춤) · 다른 동물은 #40 유지
    var flt = kind === 'semo' ? 'brightness(1.22) saturate(0.18) contrast(1.0)' : 'brightness(1.06) saturate(1.08) contrast(1.03)';
    var emi = kind === 'semo' ? 0 : 0.03;   /* 1단계 대개편 ① 동숲: emissive 0.08→0.03 — 과노출 제거, 흰 털은 순백 유지 */
    root.traverse(function(o){
      if (!o.isMesh || !o.material) return;
      var m = o.material;
      // v3.8 (#64/#84): 세모는 공유 텍스처를 덮지 않고 원본(__v36map0)에서 매번 크림 화이트 톤으로 다시 필터
      if (m.map){ if (!m.__v36map0) m.__v36map0 = m.map; if (kind === 'semo'){ m.map = v36BrightMap(m.__v36map0, flt); } else if (!m.__v36bl){ m.map = v36BrightMap(m.__v36map0, flt); m.__v36bl = 1; } }
      try { if (m.color) m.color.multiplyScalar(kind === 'semo' ? 1.0 : 1.0); } catch (e0) {}
      if (m.emissive){ if (emi > 0){ m.emissive = new THREE.Color('#fff6e6'); if (m.map) m.emissiveMap = m.map; m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, emi); } else { m.emissiveIntensity = 0; } }
      m.needsUpdate = true;
    });
  }
