/* world3d · js/game/wb-night.js — 겨울 눈·조명·도시 불빛 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function initNightInteriors(){
    var mats = [
      [M(PAL.floor), '#ffecc4', 'room'],       // 견사 칸 바닥 · 판넬 방 바닥 · 대형방 바닥
      [M(PAL.slab), '#ffecc4', 'room'],        // 견사동·사무실동·창고·싱크대·파란지붕 창고 슬래브
      [M(PAL.corridor), '#ffecc4', 'room'],    // 견사 복도 바닥
      [M('#f8f1df'), '#ffecc4', 'room'],       // 사무실동 복도 강조 바닥
      [panelMat(), '#ffe9bb', 'roomWall']      // 샌드위치 판넬 벽(창고·싱크대·견사 저판·사무실동 방벽)
    ];
    mats.forEach(function(m){
      if (!m || !m[0]) return;
      m[0].emissive = new THREE.Color(m[1]);
      m[0].emissiveIntensity = 0;
      regEmis(m[0], m[2]);
    });
  }
  // v3.4 (#9): 운동장 드문드문 눈 패치 + 아주 가벼운 눈 입자(Points 1개)
  function buildWinterSnow(layout){
    if (!WINTER || !L || !CO) return;
    var grp = new THREE.Group(); grp.name = 'winterSnow';
    grp.visible = false;   /* 1단계 대개편 ① 동숲: 평면 눈 패치 숨김 — 봄 풀밭 위 흰 강아지 또렷하게 (운영자 등록용 그룹은 유지) */
    S.scene.add(grp);
    S.objects.winterSnow = grp;
    // ① 눈 패치 — 바깥(강변·밭)까지 살짝, 경계 안쪽에만 드물게
    var rnd = rng(20261225);
    var FPW = L.fence.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; });
    function inFence(x, z){ return pipW(x, z, FPW); }
    var placed = [];
    var scN = 0;   // v3.8 (#78): 입체 눈더미 장식 등록 카운터
    var tries = 0;
    var RIVW = (L.river && L.river.polygon) ? L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }) : null;   // v3.6 (#30): 봉성포천 위 눈 전면 제거
    while (placed.length < 26 && tries++ < 400){
      var rx = -14.0 + rnd() * 28.0, rz = -10.6 + rnd() * 21.2;   // v3.8 (#73): 월드 경계 안쪽에만 배치(바깥 공중 눈 0)
      if (RIVW && pipW(rx, rz, RIVW)) continue;
      if (!inFence(rx, rz)) { if (rx > -14.2 && rx < 14.2 && rz > -10.8 && rz < 10.8 && rnd() < 0.35) {} else continue; }   // v3.8 (#73): 경계 밖 공중 눈 제거
      // 건물·밭 안은 피한다
      var bad = false;
      (L.cells || []).forEach(function(c){ if (bad) return; var cw = wl(c.w) / 2 + 0.05, cd = wl(c.d) / 2 + 0.05; var a = deg(c.axisU_deg); var dx = rx - wx(c.center[0]), dz = rz - wz(c.center[1]); var u = dx * Math.cos(a) + dz * Math.sin(a), v = -dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(u) < cw && Math.abs(v) < cd) bad = true; });
      if (bad) continue;
      (L.gardens || []).forEach(function(pl){ if (bad) return; var rr = polyRect(pl.poly, pl.rot || 0); if (Math.hypot(rx - wx(rr.center[0]), rz - wz(rr.center[1])) < Math.max(wl(rr.w), wl(rr.d)) * 0.5 + 0.08) bad = true; });
      if (bad) continue;
      for (var j = 0; j < placed.length; j++) if (Math.hypot(rx - placed[j].x, rz - placed[j].z) < 0.95) { bad = true; break; }
      if (bad) continue;
      placed.push({ x: rx, z: rz });
      var pr = 0.26 + rnd() * 0.40;
      var geo = new THREE.CircleGeometry(pr, 14);
      var m = new THREE.Mesh(geo, snowMat());
      m.rotation.x = -Math.PI / 2; m.rotation.z = rnd() * Math.PI;
      m.scale.y = 0.55 + rnd() * 0.35;              // (평면 회전 후 local y = 월드 z) 타원 느낌
      m.position.set(rx, 0.026 + rnd() * 0.004, rz);
      m.renderOrder = 1; m.receiveShadow = true;
      grp.add(m);
      // 가장자리에 작은 눈 더미 1개 — v3.8 (#78): 운영자 0.5초 롱프레스 이동·↻ 회전 대상 등록
      snowCap(grp, rx + (rnd() - 0.5) * pr, 0.045, rz + (rnd() - 0.5) * pr, 0.10 + rnd() * 0.08, 0.5);   // v3.8 (#78): 등록은 opInit 이후 v37Init 에서 (OP.props 초기화 뒤)
    }
    // ② 눈 입자 — 160개 · Points 1개(드로우콜 1) · 가볍게 천천히 흩날림
    var N = Math.max(24, Math.round(160 * ((typeof V4Q !== 'undefined' && V4Q.particle) ? V4Q.particle : 1))), pos = new Float32Array(N * 3), seeds = new Float32Array(N);   /* 2026-12-28 최종: 저사양 눈 입자 최소화 */
    var rr = rng(9912);
    for (var i = 0; i < N; i++){
      pos[i * 3] = -16 + rr() * 32;
      pos[i * 3 + 1] = 0.3 + rr() * 7.0;
      pos[i * 3 + 2] = -12 + rr() * 24;
      seeds[i] = rr();
    }
    var fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var fm = new THREE.PointsMaterial({ color: 0xffffff, map: window.V4TODAY.dot(), size: 0.15 / Math.tan(S.camera.fov * Math.PI / 360), sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false });
    var pts = new THREE.Points(fg, fm);
    pts.frustumCulled = false; pts.renderOrder = 6;
    pts.visible = false; S.scene.add(pts);   // 눈 오는 날에만 켠다 (숨긴 눈 패치 묶음에 들어 있어 안 보이던 것)
    _snowFlakes = pts; _snowData = { seeds: seeds, N: N, t: 0 };
  }
  function updateSnow(dt){
    if (!_snowFlakes || !_snowData) return;
    _snowData.t += dt;
    var arr = _snowFlakes.geometry.attributes.position.array, sd = _snowData.seeds, N = _snowData.N, t = _snowData.t;
    for (var i = 0; i < N; i++){
      var k = i * 3;
      arr[k + 1] -= (0.32 + sd[i] * 0.38) * dt;
      arr[k] += Math.sin(t * 0.7 + sd[i] * 31.4) * 0.12 * dt;
      arr[k + 2] += Math.cos(t * 0.5 + sd[i] * 17.3) * 0.08 * dt;
      if (arr[k + 1] < 0.05){ arr[k + 1] = 6.8 + sd[i] * 0.6; arr[k] = -16 + ((sd[i] * 97.13 + t * 0.05) % 1) * 32; }
    }
    _snowFlakes.geometry.attributes.position.needsUpdate = true;
  }
  function buildLights(layout){
    var lt = layout.lights;
    initGreenhouseWing(layout);   // (already inited by buildGreenhouseWing, idempotent)
    initNightInteriors();         // v3.0(item8): 모든 실내 은은한 야간 발광
    buildStreetlamp(lt.streetlamp);
    buildArchHood(lt.archL, 'archL');
    buildArchHood(lt.archR, 'archR');
    buildWindows(lt, layout);
    buildWindowPlan();            // v3.2: 실측 창문 계획 (빨간 6 · 보라 7)
  }
  /* v3.8 (#107): 모바일 GPU 일시 끊김·탭 복귀·메모리 압박으로 WebGL 컨텍스트가 소실되면 검정(반전) 화면이 남는다.
     · lost  → 기본 동작(영구 소실)을 막고(e.preventDefault) 루프만 멈춰 복구 대기
     · restored → three.js 가 GL 상태를 다시 올린 뒤 리사이즈·그림자 갱신·재렌더·루프 재시작 */
