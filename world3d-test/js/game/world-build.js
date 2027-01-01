/* world3d · js/game/world-build.js — 렌더러 초기화·시간 적용 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function initRenderer(){
    var stageEl = document.getElementById('stage');
    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    stageEl.appendChild(cv);
    cv.addEventListener('webglcontextlost', onWebGLContextLost, false);   // v3.8 (#107)
    cv.addEventListener('webglcontextrestored', onWebGLContextRestored, false);   // v3.8 (#107)
    var ctx = null;
    var kinds = ['webgl2', 'webgl', 'experimental-webgl'];
    var optsList = [{ antialias: true, alpha: false, powerPreference: 'default' }, { antialias: false }];
    for (var o = 0; o < optsList.length && !ctx; o++) {
      for (var k = 0; k < kinds.length && !ctx; k++) {
        try { ctx = cv.getContext(kinds[k], optsList[o]); } catch (e) {}
      }
    }
    if (!ctx) throw new Error('WebGL 비활성');
    S.renderer = new THREE.WebGLRenderer({ canvas: cv, context: ctx, antialias: true, alpha: false });
    S.renderer.setPixelRatio(v4QualityDpr());   /* 2026-12-28 최종: 자동 3단계 DPR(저 1.0 · 중 1.5 · 고 2.0) · 수동 존중 */
    S.renderer.setSize(window.innerWidth, window.innerHeight, false);
    S.renderer.outputEncoding = THREE.sRGBEncoding;
    S.renderer.toneMapping = THREE.NoToneMapping;
    S.renderer.toneMappingExposure = 1.0;
    S.renderer.shadowMap.enabled = !!V4Q.shadow;   /* 2026-12-28 최종: 저사양 그림자 OFF */
    S.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    S.renderer.shadowMap.autoUpdate = false;   // v3.7 (#46): 수동 갱신 — animate 에서 V4Q.shadowEvery 프레임마다 needsUpdate (8차)
    S.renderer.shadowMap.needsUpdate = true;

    S.scene = new THREE.Scene();
    S.scene.background = new THREE.Color(0xd2e8ec);
    S.scene.fog = new THREE.Fog(new THREE.Color(0xcfe9f1), V4HZ.near, V4HZ.far);   // 11차 ⑤: 판 끝부터 옅어지는 안개 (거리는 v4HzFog 가 화면마다 맞춘다)
    S.scene.onBeforeRender = v4HzFog;

    // narrow FOV + long distance → 원본 도면(map_3d_v23)과 같은 직교에 가까운 시점
    S.camera = new THREE.PerspectiveCamera(9, window.innerWidth / window.innerHeight, 0.1, 600);   // near 1 → 0.1: 최대 줌인(전신 86% 거리 ≈1.2~1.6wu)에서 카메라가 사람 몸을 뚫고 클리핑되던 문제 수정
    S.clock = new THREE.Clock();

    var hemi = new THREE.HemisphereLight(0xfffbf0, 0xcdb58c, 0.42);   /* 1단계 대개편 ① 동숲: ambient 낮춤 */
    S.scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff6e2, 0.95);   /* 1단계 대개편 ① 동숲: 진한 방향 햇살 */
    sun.position.set(-8, 16, 11);
    sun.castShadow = true;
    if (!V4Q.shadow){ sun.userData.v4qCast = true; sun.castShadow = false; }   // 8차: 저사양 시작 → 중·고로 바꾸면 v4QualityApply 가 되살린다 (빛 상태가 바뀌어야 재질도 그림자용으로 다시 준비됨)
    sun.shadow.mapSize.set(1024, 1024);   // v3.7 (#46): 2048→1024 (1/4 비용) — 맥북 M4 Pro 팬 발열 P0 해결
    sun.shadow.camera.left = -13; sun.shadow.camera.right = 13;
    sun.shadow.camera.top = 11; sun.shadow.camera.bottom = -11;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 2.6;
    S.scene.add(sun);
    S.scene.add(sun.target);
    sun.target.position.set(0, 0, 0);
    // 부드러운 전면 필 (카메라 쪽 +Z, 그림자 없음) — 얼굴·옷·백구·운동장 화사하게
    var fill = new THREE.DirectionalLight(0xffe9cc, 0.18);
    fill.position.set(2.5, 6, 15);
    S.scene.add(fill);
    var fillTarget = new THREE.Object3D(); fillTarget.position.set(0, 0.4, 0); S.scene.add(fillTarget); fill.target = fillTarget;
    // 뒤쪽 림 필 (하늘빛)
    var rim = new THREE.DirectionalLight(0xdcefff, 0.11);
    rim.position.set(7, 9, -12);
    S.scene.add(rim);
    S.lights.hemi = hemi; S.lights.sun = sun; S.lights.fill = fill; S.lights.rim = rim;
  }
  function applyTime(mode){
    S.time = mode;
    var T = MOOD[mode];
    var night = mode === 'night';
    S.scene.background = night ? S.tex.skyNight : S.tex.skyDay;
    if (S.scene.fog) S.scene.fog.color.set(T.fogColor);
    if (V4HZ.hills) V4HZ.hills.material.color.set(T.hillTint);
    S.lights.hemi.color.set(T.hemiSky);
    S.lights.hemi.groundColor.set(T.hemiGround);
    S.lights.hemi.intensity = T.hemi;
    S.lights.sun.color.set(T.sunColor);
    S.lights.sun.intensity = T.sun;
    S.lights.sun.position.set(T.sunPos[0], T.sunPos[1], T.sunPos[2]);
    S.lights.fill.color.set(T.fillColor);
    S.lights.fill.intensity = T.fill;
    S.lights.fill.position.set(T.fillPos[0], T.fillPos[1], T.fillPos[2]);
    S.lights.rim.color.set(T.rimColor);
    S.lights.rim.intensity = T.rim;
    S.lights.rim.position.set(T.rimPos[0], T.rimPos[1], T.rimPos[2]);
    S.renderer.toneMappingExposure = T.exposure;

    // v3.0 (2026-12-24 item6): 사무실동 아치등 2개(hoodL=archL · hoodR=archR) 밤 점등 —
    //   구조·위치·각도·곡선 암은 v2.8 그대로 두고, 키 매핑 누락으로 꺼져 있던 내부 발광(emissiveIntensity)·따뜻한 PointLight·바닥 빛 번짐을
    //   MOOD.night 의 'arch' 값에 연결한다 (낮 = 발광 0.12 · 빛 0 · 번짐 0 / 밤 = 발광 2.8 · 빛 0.9 · 번짐 0.34).
    function glowKind(kind){ return (kind === 'archL' || kind === 'archR') ? 'arch' : kind; }
    S.glow.pools.forEach(function(p){
      var k = T.pool[glowKind(p.key)];
      if (k != null){ p.mat.opacity = k; p.mat.visible = k > 0; }   // 꺼진 빛은 그리지 않는다
    });
    S.glow.emis.forEach(function(e){
      var k = T.emis[glowKind(e.kind)];
      if (k != null) e.mat.emissiveIntensity = k;
    });
    S.glow.points.forEach(function(p){
      var k = T.point[glowKind(p.kind)];
      if (k != null) p.light.intensity = k;
    });

    document.body.classList.toggle('night', night);
    document.body.classList.toggle('dusk', mode === 'dusk');
    var bt = document.getElementById('btn-time');
    if (bt) { bt.classList.toggle('on', night || mode === 'dusk'); bt.setAttribute('aria-pressed', (night || mode === 'dusk') ? 'true' : 'false'); }
    if (typeof v35OnTime === 'function') v35OnTime(mode);   // v3.5: 구름 색조·반딧불이·시간 칩 문구
  }
