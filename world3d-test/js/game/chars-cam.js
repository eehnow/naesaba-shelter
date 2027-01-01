/* world3d · js/game/characters.js → js/game/chars-cam.js — 카메라 각도·줌·회전 (characters.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function getCamAngles(key){
    var c = CAMS[key] || CAMS.home;
    return {
      target: new THREE.Vector3(c.target[0], c.target[1], c.target[2]),
      theta: THREE.MathUtils.degToRad(c.theta),
      phi: THREE.MathUtils.degToRad(c.phi),
      pad: c.pad || 1.012
    };
  }
  function fitDistRaw(target, theta, phi, pad){
    var cam = S.camera;
    var ls = v4LayoutSize(), aspect = (ls.w || 1) / (ls.h || 1);   // 13차 ③: CSS 가로/세로 회전(v4-land · v4-port)이면 실제 그리는 비율로
    var vHalf = THREE.MathUtils.degToRad(cam.fov) / 2;
    var hHalf = Math.atan(Math.tan(vHalf) * aspect);
    var tv = Math.tan(vHalf), th = Math.tan(hHalf);
    var dir = new THREE.Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
    var tmp = cam.clone();
    tmp.position.copy(target).addScaledVector(dir, 100);
    tmp.lookAt(target);
    tmp.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(tmp.matrixWorld).invert();
    var W = CO.W / 2 + 0.15, D = CO.D / 2 + 0.15;
    var pts = [];
    [-W, W].forEach(function(x){ [-D, D].forEach(function(z){ [-0.9, 2.4].forEach(function(y){ pts.push(new THREE.Vector3(x, y, z)); }); }); });
    var dist = 4;
    pts.forEach(function(p){
      var q = p.clone().applyMatrix4(inv);
      var need = 100 + q.z + Math.max(Math.abs(q.x) / th, Math.abs(q.y) / tv);
      if (need > dist) dist = need;
    });
    return dist * (pad || 1.012);
  }
  function fitDist(key){
    var c = getCamAngles(key);
    var d = fitDistRaw(c.target, c.theta, c.phi, c.pad);
    /* v4: 세로(좁은 폭) 화면에서 운동장·건물·길·아이들이 여유 있게 보이도록 기본 거리를 1.3~1.4배로 */
    try {
      var ls = v4LayoutSize(), asp = (ls.w || 1) / (ls.h || 1);   // 13차 ③
      if (asp < 0.9) d *= 0.88;   // 모바일 세로: 기본 화면을 12% 더 가까이 (작은 화면에서 잘 보이게)
    } catch (e0) {}
    return d;
  }
  function setCamera(key, instant){
    var c = getCamAngles(key);
    var d = fitDist(key);
    S.followActive = (key === 'home' && !Q.get('cam'));   // 13차 ①: 홈 시점 = 캐릭터를 늘 화면 중앙에 · 검수용 시점(?cam= · wide/top45/detail)은 추적 해제
    CAMROT.delta = 0; CAMROT.dphi = 0; CAMROT.dragging = false;   // v3.4: 회전 델타 리셋 (12차 ④: 틸트도 — 이제 손 뗀 각도가 저절로 돌아오지 않는다)
    S.fitRef = d; updateCameraLimits(d);   // v3.1: 직전 클로즈업의 maxDistance 에 카메라가 묶이지 않도록 먼저 한계 갱신
    if (key === 'home' && S.human && !Q.get('cam')){
      // #12: 첫 진입·시점 초기화는 캐릭터를 화면 정중앙에 (target = 캐릭터)
      c.target.set(S.human.root.position.x, 0.38, S.human.root.position.z);
    }
    setCameraRaw(c.target, c.theta, c.phi, d, instant);
    S.viewKey = key;
    // 13차 ①: 각도(yaw·틸트)는 고정한 채 위치만 캐릭터를 따라간다 (updateCamFollow · 어지러움 0)
  }
  function zoomBy(f){
    if (!S.controls || !S.camera) return false;
    var t = S.controls.target;
    var off = _zoomV.copy(S.camera.position).sub(t);
    var len = off.length();
    if (len < 1e-4) return false;
    var nd = Math.max(S.controls.minDistance, Math.min(S.controls.maxDistance, len * f));
    off.setLength(nd);
    S.camera.position.copy(t).add(off);
    S.controls.update();
    return true;
  }
  function setCameraRaw(target, theta, phi, dist, instant){
    if (typeof V52 !== 'undefined' && V52 && V52.camT){ V52.camT = null; if (!V52.active && !V52.kennel) V52.camSave = null; }   // 12차 ④: 방 시점 전환 중이면 새 시점이 우선
    var pos = new THREE.Vector3(
      target.x + dist * Math.sin(phi) * Math.sin(theta),
      target.y + dist * Math.cos(phi),
      target.z + dist * Math.sin(phi) * Math.cos(theta)
    );
    if (instant) {
      S.camera.position.copy(pos);
      S.controls.target.copy(target);
      S.controls.update();
      S.cameraTween = null;
    } else {
      S.cameraTween = {
        t: 0, dur: 0.55,
        fromPos: S.camera.position.clone(), toPos: pos,
        fromTarget: S.controls.target.clone(), toTarget: target.clone()
      };
    }
  }
  function initControls(){
    S.controls = new THREE.OrbitControls(S.camera, S.renderer.domElement);
    S.controls.enableDamping = false;
    S.controls.dampingFactor = 0.085;
    S.controls.enablePan = false;                 // v3.4: 팬 없음 — 타깃은 캐릭터(줌아웃 시 중앙 보정)
    S.controls.screenSpacePanning = false;
    S.controls.enableRotate = false;              // v3.4: OrbitControls 회전 OFF — 좌우 살짝 회전은 initCamRot 이 담당
    S.controls.rotateSpeed = 0.62;
    S.controls.zoomSpeed = 0.85;
    S.controls.panSpeed = 0.7;
    // #10: 위/아래 틸트 고정(50°, 45~52° 3/4 쿼터뷰) — polar 를 한 값으로 고정
    S.controls.minPolarAngle = deg(FREE_PITCH_MIN);   // 일반·완전 자유 모두 위아래 자유 (차이는 손 떼면 마그네틱 복귀 여부만)
    S.controls.maxPolarAngle = deg(FREE_PITCH_MAX);
    S.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };  // 핀치 = 줌만(팬 OFF)
    S.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    S.controls.addEventListener('start', function(){ S.cameraTween = null; });
    S.controls.addEventListener('end', function(){});
    applyRotLock();   // v3.4: 기본 = 고무줄 회전(살짝 돌리고 손 떼면 복귀) · 핀치/휠 줌
    initCamRot();
    /* 맥 터치패드 핀치·휠 줌: 이벤트마다 즉시 튀지 않게 목표 거리만 바꾸고 프레임마다 부드럽게 따라간다 */
    try {
      window.addEventListener('wheel', function(e){
        if (!S.renderer || e.target !== S.renderer.domElement) return;
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var d = Number(e.deltaY) || 0;
        if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= 400;
        d = Math.max(-120, Math.min(120, d));
        try { if (V4CUT.active) v4CutHandToUser(); else v4CutUserTouched(); CAMROT.tSince = 0; if (window.V4ZELDA) V4ZELDA.lastUser = performance.now(); } catch (eCT) {}
        var z = S.wheelZ || (S.wheelZ = { target: 0, on: false });
        if (!z.on){ z.target = S.camera.position.distanceTo(S.controls.target); z.on = true; }
        var f = Math.exp(d * (e.ctrlKey ? 0.006 : 0.0018));
        var lo = S.controls.minDistance, hi = S.controls.maxDistance;
        z.target = Math.max(lo, Math.min(hi, z.target * f));
      }, { passive: false, capture: true });
    } catch (eW) {}
  }
  function v4WheelZoomTick(dt){
    var z = S && S.wheelZ; if (!z || !z.on || !S.controls || !S.camera) return;
    var ct = S.controls.target, off = new THREE.Vector3().copy(S.camera.position).sub(ct), cur = off.length();
    if (cur < 1e-4) return;
    var lo = S.controls.minDistance, hi = S.controls.maxDistance;
    z.target = Math.max(lo, Math.min(hi, z.target));
    var diff = z.target - cur;
    if (Math.abs(diff) < (z.slow ? 0.015 : 0.08)){ z.on = false; return; }
    var k = 1 - Math.exp(-Math.max(0, Math.min(0.05, dt || 0.033)) * (z.slow ? 2.8 : 9));
    off.setLength(Math.max(lo, Math.min(hi, cur + diff * k)));
    S.camera.position.copy(ct).add(off);
  }
  function applyRotLock(){
    if (!ROTLOCK.on) CAMROT.dragging = false;
    var b = document.getElementById('btn-rotlock');
    if (b){ b.classList.toggle('on', ROTLOCK.on); b.setAttribute('aria-pressed', ROTLOCK.on ? 'true' : 'false'); b.textContent = ROTLOCK.on ? '회전 잠금' : '자유 시점'; }
  }
  function setRotLock(on, silent){
    ROTLOCK.on = !!on;
    applyRotLock();
    if (!silent) toast(ROTLOCK.on ? '고무줄 시점 — 좌우로 살짝 돌리고 손 떼면 원래 각도로 돌아와요' : '자유 시점 — 좌우로 크게 돌릴 수 있어요 (위아래는 고정)');
    return ROTLOCK.on;
  }
  function toggleRotLock(){ return setRotLock(!ROTLOCK.on); }
  function applyFreeCam(on, silent){
    FREE.on = !!on;
    try {
      if (S.controls){
        S.controls.minPolarAngle = deg(FREE_PITCH_MIN);
        S.controls.maxPolarAngle = deg(FREE_PITCH_MAX);
      }
      if (FREE.on){ updateCameraLimits(S.fitRef || fitDist(S.viewKey)); }
      else {
        /* 자유 시점 끌 때 거리 한계가 갑자기 조여 카메라가 튀지 않게: 지금 거리를 유지한 채 1.9초에 걸쳐 부드럽게 기본 거리로 */
        var fit0 = S.fitRef || fitDist(S.viewKey || 'home'), full0 = fullFitDist();
        var nmin = Math.max(2.6, fit0 * 0.14), nmax = Math.max(fit0 * 1.25, full0 * 1.08);
        if (S.controls && S.camera){
          var cur = S.camera.position.distanceTo(S.controls.target);
          S.controls.minDistance = Math.min(nmin, cur);
          S.controls.maxDistance = Math.max(nmax, cur);
          var want = Math.max(nmin, Math.min(nmax, cur));
          if (Math.abs(want - cur) > 0.02) S.wheelZ = { target: want, on: true, slow: true };
          if (S._freeSettleT) clearTimeout(S._freeSettleT);
          S._freeSettleT = setTimeout(function(){ if (!FREE.on && S.controls){ S._freeSettleT = 0; updateCameraLimits(S.fitRef || fitDist(S.viewKey || 'home')); } }, 1900);
        } else updateCameraLimits(fit0);
        CAMROT.tSince = 0; CAMROT.vel = 0;
        if (S.controls && CAMROT.dphi){
          S.controls.minPolarAngle = Math.min(S.controls.minPolarAngle, deg(v4CamBasePhiDeg()) + CAMROT.dphi);
          S.controls.maxPolarAngle = Math.max(S.controls.maxPolarAngle, deg(v4CamBasePhiDeg()) + CAMROT.dphi);
        }
      }
    } catch (e) {}
    var b = document.getElementById('btn-freecam');
    if (b){ b.classList.toggle('on', FREE.on); b.setAttribute('aria-pressed', FREE.on ? 'true' : 'false'); }
    var b2 = document.getElementById('freeCamBarBtn');
    if (b2){ b2.style.background = FREE.on ? 'rgba(120,220,170,.95)' : 'rgba(255,255,255,.16)'; b2.style.color = FREE.on ? '#0f2d20' : '#fff'; b2.textContent = FREE.on ? '자유캠 ON' : '자유캠 OFF'; b2.classList.toggle('on', !!FREE.on); }
    var b3 = document.getElementById('v4dFreeCam');   // 13차 ②: [≡] 메뉴 토글
    if (b3){ b3.textContent = FREE.on ? '자유 시점 끄기' : '자유 시점 켜기'; b3.setAttribute('aria-label', FREE.on ? '자유 시점 끄기' : '자유 시점 켜기'); b3.setAttribute('aria-checked', FREE.on ? 'true' : 'false'); b3.setAttribute('aria-pressed', FREE.on ? 'true' : 'false'); }
    if (!silent) toast(FREE.on ? '완전 자유 시점 ON — 손을 떼도 돌린 각도 그대로 (360° · 거리 자유)' : '완전 자유 시점 OFF — 손 떼고 8초 뒤 기본 각도로 천천히 돌아와요');
    return FREE.on;
  }
  function toggleFreeCam(){ return applyFreeCam(!FREE.on); }
  function camHomeTheta(){ return getCamAngles('home').theta; }
  function fullFitDist(){
    // 보호소 전체(맵 경계 W/2·D/2 + 여유)가 홈 틸트·기본 각도에서 한 화면에 들어오는 거리
    var t = new THREE.Vector3(0, 0.25, 0.20);
    return fitDistRaw(t, camHomeTheta(), deg(CAM_VIEW_PHI), 1.06);
  }
  // 지금 카메라의 수평 회전각(theta)을 유지한 채 delta 만큼 돌린다 (y·반지름 유지 → 틸트 고정)
  function applyCamRot(delta, dphi){
    var ctl = S.controls, cam = S.camera; if (!ctl || !cam) return;
    var t = ctl.target;
    var dx = cam.position.x - t.x, dy = cam.position.y - t.y, dz = cam.position.z - t.z;
    var r = Math.sqrt(dx * dx + dy * dy + dz * dz); if (r < 1e-5) return;
    var th = v4CamBaseTheta() + delta;
    var basePhi = deg(v4CamBasePhiDeg());
    var ph = ((typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel)) ? deg(V52.camPhi) : basePhi) + (dphi || 0);   // v52: 방 안 시점은 살짝 더 위에서 내려다봄

    var sp = Math.sin(ph);
    cam.position.x = t.x + r * sp * Math.sin(th);
    cam.position.y = t.y + r * Math.cos(ph);
    cam.position.z = t.z + r * sp * Math.cos(th);
    cam.lookAt(t);
  }
  function initCamRot(){
    var el = S.renderer.domElement;
    el.addEventListener('pointerdown', function(e){
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (OP && (OP.drag || (OP.on && OP.pressKey))) return;       // 운영자 소품 끌기 중에는 회전 금지
      CAMROT.pts = (CAMROT.pts || 0) + 1;
      try { if (CAMROT.pts > 1){ if (V4CUT.active) v4CutHandToUser(); else v4CutUserTouched(); } else if (V4CUT.active) v4CutUserRelease(); } catch (eCP) {}
      if (CAMROT.pts === 1){
        CAMROT.pid = e.pointerId; var _lp0 = v4LocalPt(e.clientX, e.clientY); CAMROT.x0 = _lp0.x; CAMROT.y0 = _lp0.y;
        CAMROT.baseDelta = CAMROT.delta; CAMROT.baseDphi = CAMROT.dphi; CAMROT.dragging = false; CAMROT.axis = null;
        CAMROT.vel = 0; CAMROT.moveT = 0; CAMROT.lastDelta = CAMROT.baseDelta; CAMROT.tSince = 0;
      } else { CAMROT.pid = null; CAMROT.dragging = false; CAMROT.axis = null; S.camDragging = false; }        // 두 손가락(핀치)이면 회전 아님 (13차 ①: 돌리다 핀치로 바꿔도 추적이 멈춘 채 남지 않게)
    });
    el.addEventListener('pointermove', function(e){
      if (CAMROT.pid !== e.pointerId) return;
      if (OP && (OP.drag || (OP.on && OP.pressKey))) return;
      if (V52.camT){ var _lpT = v4LocalPt(e.clientX, e.clientY); CAMROT.x0 = _lpT.x; CAMROT.y0 = _lpT.y; CAMROT.baseDelta = CAMROT.delta; CAMROT.baseDphi = CAMROT.dphi; return; }   // 12차 ④: 방 시점으로 바뀌는 0.8초 동안은 회전을 쉬고, 끝난 자리부터 이어 돌린다
      var _lp1 = v4LocalPt(e.clientX, e.clientY); var dx = _lp1.x - CAMROT.x0, dy = _lp1.y - CAMROT.y0;   // v4.20: 가로 전체화면(v4-land/port)에서도 세로와 동일한 한 벌 로직
      if (!CAMROT.dragging){
        if (Math.hypot(dx, dy) > 5){ CAMROT.dragging = true; CAMROT.axis = 'free'; S.camDragging = true; S.cameraTween = null; try { v4CutUserTouched(); v4CutStop(); } catch (eCD) {} }
        else return;
      }
      /* 일반·완전 자유 동일: 동시 사방팔방 (좌우 yaw 자유 · 위아래 pitch 4°~88°) — 차이는 손 뗀 뒤 마그네틱 복귀 여부만.
         dphi 는 현재 기본각(basePhi) 기준 상대값 — 밖 프리셋(phi 82° 등)에서도 두 번 더해지지 않게 */
      var ndF = CAMROT.baseDelta - dx * CAM_ROT_K;
      var basePhiD = deg(v4CamBasePhiDeg());
      var nphAbs = basePhiD + CAMROT.baseDphi - dy * CAM_TILT_K;
      nphAbs = Math.max(deg(FREE_PITCH_MIN), Math.min(deg(FREE_PITCH_MAX), nphAbs));
      CAMROT.delta = ndF; CAMROT.dphi = nphAbs - basePhiD; try { if (window.V4ZELDA) V4ZELDA.lastUser = performance.now(); } catch (eLu) {}
      CAMROT.vel = 0; CAMROT.tSince = 0;
      applyCamRot(CAMROT.delta, CAMROT.dphi);
      try { e.preventDefault(); } catch (err) {}
    }, { passive: false });
    function up(e){
      if (e.pointerId != null && CAMROT.pts > 0) CAMROT.pts--;
      if (CAMROT.pid === e.pointerId){
        CAMROT.pid = null;
        if (CAMROT.dragging){
          CAMROT.dragging = false; S.camDragging = false; CAMROT.vel = 0;
        }
        CAMROT.tSince = 0;   // 13차 ②: 손 뗀 시점 — 2.0초 뒤 마그네틱 복귀 시작
      }
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  // 13차 ②: 마그네틱 — 손으로 ±720° 까지 돌리고, 손을 떼면 2.0초 여유 뒤 가장 가까운 기본 각도(2π 배수)로 천천히 돌아온다. 관성 없음.
  function updateCamRubber(dt){
    if (FREE.on){ CAMROT.vel = 0; return; }   // 완전 자유 시점 ON = 복귀 0%
    if (CAMROT.dragging) return;              // 돌리는 동안에는 절대 뺏지 않는다
    if (V52.camT){ CAMROT.tSince = 0; return; }   // 방·견사 시점 전환(0.8초)과 겹치지 않게 — 끝난 뒤부터 센다
    var hasRot = CAMROT.delta !== 0 || CAMROT.dphi !== 0;
    var hasDist = true;   // 거리도 같은 알고리즘: 8초 마그네틱이 지나면 기본 거리(밖이면 프리셋 거리)로 천천히 복귀
    if (!hasRot && !hasDist){ CAMROT.vel = 0; return; }
    var rdt = Math.min(0.1, dt || 0.033);
    if (rdt <= 0) return;
    CAMROT.tSince = (CAMROT.tSince || 0) + rdt;   // v4.11: 손 뗀 뒤 흐른 시간 (프레임 dt 누적 · 테스트에서도 결정적)
    CAMROT.vel = 0;
    if (CAMROT.tSince < 8.0) return;   // 손 떼고 8초 여유 — 잠깐 자유 시점처럼 감상할 수 있게
    var k = Math.exp(-rdt * 0.9);   // 아주 천천히 — τ≈1.1초 · 95%≈3.3초
    if (hasRot){
      CAMROT.delta -= Math.round(CAMROT.delta / (Math.PI * 2)) * Math.PI * 2;   // 가장 가까운 기본 yaw
      CAMROT.delta *= k; CAMROT.dphi *= k;
      if (Math.abs(CAMROT.delta) < 0.004) CAMROT.delta = 0;
      if (Math.abs(CAMROT.dphi) < 0.004) CAMROT.dphi = 0;
      applyCamRot(CAMROT.delta, CAMROT.dphi);
    }
    /* 사용자가 당기거나 줄인 거리도 8초 뒤 기본 거리(밖이면 프리셋 거리)로 천천히 복귀 — 안·밖 같은 알고리즘 */
    if (hasDist && !S.camDragging && !(S.wheelZ && S.wheelZ.on) && !S.cameraTween && !(typeof V4CUT !== 'undefined' && V4CUT && V4CUT.active) && !(typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel))){
      try {
        var fitR = S.fitRef || 0;
        if (fitR > 0 && typeof v4CamBaseView === 'function'){
          var bvD = v4CamBaseView(), wantD = fitR * bvD.distFactor;
          wantD = Math.max(S.controls.minDistance || 2.6, Math.min(S.controls.maxDistance || 80, wantD));
          var offR = _zoomV.copy(S.camera.position).sub(S.controls.target), curR = offR.length();
          if (curR > 1e-4){
            offR.setLength(curR + (wantD - curR) * (1 - k));
            S.camera.position.copy(S.controls.target).add(offR);
          }
        }
      } catch (eDm) {}
    }
  }
  function v4CamMinDist(){
    /* 모든 줌 공통 최대 줌인 한계: 사람 전신(머리~발)이 화면 세로 약 86% 안에 들어오는 거리 — 전신/동물이 화면 밖으로 안 잘림 */
    try {
      var cam = S.camera, ctl = S.controls; if (!cam || !ctl) return 1.35;
      var d = cam.position.distanceTo(ctl.target); if (!(d > 1e-4)) return 1.35;
      var phi = Math.acos(Math.max(-1, Math.min(1, (cam.position.y - ctl.target.y) / d)));
      var f = THREE.MathUtils.degToRad(cam.fov || 9);
      var h = (typeof HUMAN_H === 'number' && HUMAN_H > 0) ? HUMAN_H : 0.8;
      return Math.max(0.9, h * Math.sin(phi) / (2 * Math.tan(f / 2) * 0.86));
    } catch (e) { return 1.35; }
  }
  function updateCameraLimits(fit){
    var full = fullFitDist(), mn = v4CamMinDist();   // 모든 줌(안·밖·자유·프리셋) 같은 최소 거리
    if (FREE.on){
      S.controls.minDistance = mn;
      S.controls.maxDistance = Math.max(full * 1.9, 80);       // 월드 전체 조망까지
    } else {
      S.controls.minDistance = mn;
      S.controls.maxDistance = Math.max(fit * 1.25, full * 1.08);   // #12 최대 줌아웃 = 보호소 전체 한 화면 (가로 전체화면 여유 포함)
    }
    S.fullFit = full;
  }

  /* ---------- 액션 클로즈업 (쓰다듬기·간식 = 70% 1.5초 · 심기·물·잡초·수확 = 85% 짧게) ---------- */
  var _cutV = null;
  function v4CutEnabled(){ V4CUT.init = 1; return true; }   // 테스트 페이지: 액션 클로즈업 항상 켜짐(설정 토글 제거)
  function v4CutApplyBtn(){
    try {
      var b = document.getElementById('v4dCloseup'); if (!b) return;
      var on = v4CutEnabled();
      b.textContent = on ? '액션 클로즈업 켬' : '액션 클로즈업 끔';
      b.setAttribute('aria-checked', on ? 'true' : 'false'); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    } catch (e) {}
  }
  function v4CutToggle(){ return true; }
  function v4CutUserTouched(){ try { V4CUT.lastUser = performance.now(); } catch (e) {} }
  function v4CutStop(){ if (!V4CUT.active) return; V4CUT.active = false; V4CUT.phase = ''; V4CUT.t = 0; }
  /* 손가락(핀치)·휠이 시작되면 클로즈업을 즉시 완전히 끝내고 사용자가 맞춘 거리를 그대로 둔다 (out 보간 없음)
     그 장면(쓰다듬기·간식 등) 동안에는 클로즈업을 다시 시작하지 않는다 */
  function v4CutHandToUser(){
    var pn = performance.now();
    V4CUT.lastUser = pn; V4CUT.coolUntil = pn + 15000;
    try { V4CUT.userLockScene = (typeof V4PET !== 'undefined' && V4PET && V4PET.cur) ? V4PET.cur : null; } catch (eLk) { V4CUT.userLockScene = null; }
    if (!V4CUT.userLockScene) V4CUT.userLockUntil = pn + 15000;
    v4CutStop();
  }
  function v4CutStart(kind){
    if (!v4CutEnabled()) return false;
    var pnLk = performance.now();
    if (V4CUT.userLockScene){
      try { if (typeof V4PET !== 'undefined' && V4PET && V4PET.cur && V4PET.cur === V4CUT.userLockScene) return false; } catch (eLk2) {}
      V4CUT.userLockScene = null;
    }
    if (V4CUT.userLockUntil && pnLk < V4CUT.userLockUntil) return false;
    if (!S.controls || !S.camera || S.cameraTween) return false;
    if (typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel || V52.camT)) return false;
    if (S.camDragging || (S.wheelZ && S.wheelZ.on) || (typeof OP !== 'undefined' && OP && OP.drag)) return false;
    if (typeof Q !== 'undefined' && Q.get && Q.get('cam')) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    var strong = kind !== 'light';
    var pn = performance.now();
    if (V4CUT.active){
      if (!strong) return false;
      var curA = S.camera.position.distanceTo(S.controls.target);
      if (!(curA > 0.01)) return false;
      if (V4CUT.phase === 'out'){
        var fitA = (S.fitRef && S.fitRef > 0) ? S.fitRef : curA;
        var toA = Math.max((S.controls.minDistance || 2.6), Math.min((S.controls.maxDistance || 80), Math.min(curA * 0.98, fitA * 0.70)));
        V4CUT.phase = 'in'; V4CUT.t = 0; V4CUT.from = curA; V4CUT.to = toA; V4CUT.fromOut = curA;
      } else if (V4CUT.phase === 'hold'){ V4CUT.t = 0; }
      V4CUT.holdT = 15.0; V4CUT.coolUntil = pn + 15000;
      return true;
    }
    if (kind !== 'feed' && pn - (V4CUT.lastUser || 0) < 1800) return false;
    if (kind !== 'feed' && kind !== 'bond' && pn < (V4CUT.coolUntil || 0)) return false;
    var cur = S.camera.position.distanceTo(S.controls.target);
    if (!(cur > 0.01)) return false;
    var fit = (S.fitRef && S.fitRef > 0) ? S.fitRef : cur;
    var factor = kind === 'feed' ? 0.50 : kind === 'bond' ? 0.50 : (strong ? 0.50 : 0.75);
    var want = Math.min(cur * 0.98, fit * factor);
    var lo = (S.controls.minDistance || 2.6), hi = (S.controls.maxDistance || 80);
    want = Math.max(lo, Math.min(hi, want));
    if (want >= cur * 0.97) return false;
    V4CUT.active = true; V4CUT.phase = 'in'; V4CUT.t = 0;
    V4CUT.from = cur; V4CUT.to = want; V4CUT.fromOut = cur;
    V4CUT.holdT = kind === 'feed' ? 30.0 : kind === 'bond' ? 22.0 : (strong ? 15.0 : 0.8);
    V4CUT.durInCur = kind === 'bond' ? 2.0 : (kind === 'light' ? 1.2 : V4CUT.durIn);
    V4CUT.lastKind = kind || 'strong';
    V4CUT.coolUntil = pn + 15000;
    return true;
  }
  function v4CutUserRelease(){
    if (!V4CUT.active) return;
    V4CUT.coolUntil = performance.now(); V4CUT.lastUser = 0;
    v4CutEarlyEnd();
  }
  function v4CutEarlyEnd(){
    if (V4CUT.active && V4CUT.phase !== 'out'){ V4CUT.phase = 'out'; V4CUT.t = 0; try { V4CUT.fromOut = S.camera.position.distanceTo(S.controls.target); } catch (e) {} }
  }
  function v4CutTick(dt){
    if (!V4CUT.active) return;
    if (!S.controls || !S.camera || S.cameraTween){ v4CutStop(); return; }
    if (typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel)){ v4CutStop(); return; }
    if (S.camDragging || (S.wheelZ && S.wheelZ.on)){ v4CutStop(); return; }
    var ct = S.controls.target, cam = S.camera;
    if (!_cutV) _cutV = new THREE.Vector3();
    _cutV.copy(cam.position).sub(ct);
    var cur = _cutV.length(); if (cur < 1e-4){ v4CutStop(); return; }
    V4CUT.t += Math.max(0, Math.min(0.1, dt || 0.016));
    var want = cur;
    if (V4CUT.phase === 'in'){
      var durInV = V4CUT.durInCur || V4CUT.durIn;
      var u = Math.min(1, V4CUT.t / durInV); u = 1 - Math.pow(1 - u, 3);
      want = V4CUT.from + (V4CUT.to - V4CUT.from) * u;
      if (V4CUT.t >= durInV){ V4CUT.phase = 'hold'; V4CUT.t = 0; }
    } else if (V4CUT.phase === 'hold'){
      want = V4CUT.to;
      if (V4CUT.t >= V4CUT.holdT){ V4CUT.phase = 'out'; V4CUT.t = 0; V4CUT.fromOut = cur; }
    } else {
      var u2 = Math.min(1, V4CUT.t / V4CUT.durOut); var e = u2 * u2 * (3 - 2 * u2);
      want = V4CUT.fromOut + (V4CUT.from - V4CUT.fromOut) * e;
      if (V4CUT.t >= V4CUT.durOut){ want = V4CUT.from; v4CutStop(); }
    }
    var lo = S.controls.minDistance || 2.6, hi = S.controls.maxDistance || 80;
    _cutV.setLength(Math.max(lo, Math.min(hi, want)));
    cam.position.copy(ct).add(_cutV);
  }

  /* ---------- 울타리 밖 젤다 뷰: 고정 회전(요·롤 없음) · 낮은 시선 · 살짝 넓은 화각 · 경계 히스테리시스 1.2wu(≈2.4m) ---------- */
  function v4FenceDist(x, z){
    if (!FENCE_POLY || !FENCE_POLY.length) return 0;
    var best = 1e9, n = FENCE_POLY.length;
    for (var i = 0; i < n; i++){
      var a = FENCE_POLY[i], b = FENCE_POLY[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1];
      var t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      var d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)); if (d < best) best = d;
    }
    return best;
  }
  function v4CampPresets(){ return [
    /* 2 디아블로 이모탈 · 4 로블록스 */
    { n: 2, name: '디아블로 이모탈', phi: 48, fov: 32, dist: 0.33, fwd: 0, ty: 0.38, yaw: 0 },
    { n: 4, name: '로블록스', phi: 66, fov: 70, dist: 0.33, fwd: 0, ty: 0.38, yaw: 0, defPct: 5 }
  ]; }
  function v4CampInit(){
    if (V4ZELDA.campInit) return; V4ZELDA.campInit = 1;
    try {
      var v = parseInt(localStorage.getItem('naesaba-v4-campreset7'), 10); V4ZELDA.preset = (v >= 0 && v < 2) ? v : 0;   // 2 이모탈·4 로블록스, 기본 2 이모탈
      if (!V4ZELDA.baseFit && S && S.fitRef) V4ZELDA.baseFit = S.fitRef;
      try { localStorage.removeItem('naesaba-v4-campyaw'); } catch (eAy) {}   // 천천히 도는 회전 기능 삭제
    } catch (e) { V4ZELDA.preset = 2; }
  }
  function v4CampPreset(){ v4CampInit(); var L = v4CampPresets(); var i = V4ZELDA.preset | 0; return L[Math.max(0, Math.min(L.length - 1, i))] || L[0]; }
  /* 프리셋마다 '처음 초기 설정 수치'를 한 번 계산해 기억해 두고, 프리셋을 바꾸면 그 수치 그대로 딱 되돌린다 */
  var V4CAM_DEF_PCT = 15;   // 기본 줌 위치: 0(최대 줌인)~100(최대 줌아웃) 기준 15%
  function v4CampDefs(){
    v4CampInit();
    if (!V4ZELDA.baseFit || !V4ZELDA.defs){
      var fit0 = S.fitRef || (typeof fitDist === 'function' ? fitDist(S.viewKey || 'home') : 0) || 46.7;
      V4ZELDA.baseFit = fit0;
      var full = (typeof fullFitDist === 'function') ? fullFitDist() : fit0 * 4;
      var mx = Math.max(fit0 * 1.25, full * 1.08);
      var L = v4CampPresets(); V4ZELDA.defs = {};
      for (var i = 0; i < L.length; i++){
        var mn = Math.max(0.9, 0.8 * Math.sin(deg(L[i].phi)) / (2 * Math.tan(deg(L[i].fov) / 2) * 0.86));   // 최대 줌인 거리(전신 86%)
        var pctI = (L[i].defPct != null) ? L[i].defPct : V4CAM_DEF_PCT;
        var want = mn + (pctI / 100) * (mx - mn);   // 0~100 스케일 (로블록스 5%, 나머지 15%)
        V4ZELDA.defs[i] = { fov: L[i].fov, phi: L[i].phi, dist: want, distFactor: want / fit0, theta: camHomeTheta() + deg(L[i].yaw || 0) };
      }
    }
    return V4ZELDA.defs;
  }
  function v4CampResetView(){
    var cam = S.camera, ctl = S.controls, H = S.human && S.human.root && S.human.root.position; if (!cam || !ctl || !H) return;
    CAMROT.delta = 0; CAMROT.dphi = 0; CAMROT.vel = 0; CAMROT.tSince = 0; CAMROT.dragging = false; S.camDragging = false;
    if (S.wheelZ) S.wheelZ.on = false;
    try { v4CutStop(); } catch (eC) {}
    var defs = v4CampDefs(), i = V4ZELDA.preset | 0, df = defs[i] || defs[0];
    S.fitRef = V4ZELDA.baseFit;
    ctl.target.set(H.x, 0.38, H.z);
    if (i === 1){ V4ZELDA.baseTheta = S.human.root.rotation.y + Math.PI; df.theta = V4ZELDA.baseTheta; }   // 4 로블록스: 시작은 캐릭터 등 뒤에서
    else V4ZELDA.baseTheta = null;
    var pr = deg(df.phi);
    cam.position.set(H.x + df.dist * Math.sin(pr) * Math.sin(df.theta), 0.38 + df.dist * Math.cos(pr), H.z + df.dist * Math.sin(pr) * Math.cos(df.theta));
    cam.fov = df.fov; cam.updateProjectionMatrix();
    try { updateCameraLimits(V4ZELDA.baseFit); } catch (eL) {}
    V4ZELDA.prevF = df.distFactor || 1; V4ZELDA.prev = 1; V4ZELDA.lastUser = performance.now();
    try { ctl.update(); cam.updateMatrixWorld(true); } catch (eU) {}
  }
  function v4CampSet(i){
    var L = v4CampPresets(); i = ((i % L.length) + L.length) % L.length;
    V4ZELDA.preset = i; try { localStorage.setItem('naesaba-v4-campreset7', String(i)); } catch (e) {}
    try { v4CampResetView(); } catch (eRv) {}   // 프리셋을 바꾸면 스와이프·줌 등 조작값을 모두 초기화(처음 상태)
    v4ZeldaApplyBtn(); return L[i];
  }
  function v4CampBasePhiDeg(){ return v4CampPreset().phi; }
  function v4CamBaseTheta(){
    var i = V4ZELDA.preset | 0;
    if (i === 1 && V4ZELDA.baseTheta != null) return V4ZELDA.baseTheta;   // 4 로블록스 = 시작할 때 캐릭터 등 뒤 (그 뒤 스와이프로만 회전)
    return camHomeTheta();
  }
  /* 카메라 알고리즘은 하나 — 안(마을)은 기본값, 밖 프리셋은 시작점(기본값)만 다르다 */
  function v4CamBaseView(){
    v4CampInit();
    var p = v4CampPreset(), b = 1, i = V4ZELDA.preset | 0;
    /* 모든 공간에서 선택한 프리셋 하나로 동작 (밖으로 나갈 때 자동으로 바뀌던 것 제거) */
    var th = v4CamBaseTheta();   // 로블록스는 시작 시 캐릭터 등 뒤, 나머지는 기본 방향
    var df = (typeof v4CampDefs === 'function') ? v4CampDefs() : null; var fac = (df && df[i]) ? df[i].distFactor : (p.dist || 1);
    return { b: 1, phi: p.phi, fov: p.fov, fwd: 0, ty: 0.38, distFactor: fac, theta: th };
  }
  function v4CamBasePhiDeg(){ return v4CampBasePhiDeg(); }
  function v4ZeldaEnabled(){ v4CampInit(); return true; }
  function v4ZeldaApplyBtn(){ try { var b = document.getElementById('v4dCamName'); if (!b) return; var p = v4CampPreset(); b.textContent = p.n + '. ' + p.name; } catch (e) {} }
  function v4ZeldaToggle(){ return true; }
  function v4ZeldaTick(dt){
    if (!S.human || !S.camera || !S.controls || !FENCE_POLY || !FENCE_POLY.length) return;
    var st = V4ZELDA; v4ZeldaEnabled();
    var H = S.human.root.position;
    var nowZ = performance.now();
    if (!st.inited){ st.inited = true; try { v4CampResetView(); } catch (eInit) {} }   // 첫 프레임은 기억한 기본 줌(20%)으로 확실히 시작
    st.want = true; st.blend = 1;   // 밖으로 나갈 때 자동 전환 제거 — 선택한 프리셋을 모든 공간에서 그대로
    var block = S.camDragging || CAMROT.dragging || (S.wheelZ && S.wheelZ.on) || S.cameraTween || (typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel || V52.camT)) || (typeof V4CUT !== 'undefined' && V4CUT && V4CUT.active) || (typeof OP !== 'undefined' && OP && OP.drag) || (window.Map2dLive && Map2dLive.isOpen()) || document.hidden;
    if (block) return;
    var target = (st.on && st.want) ? 1 : 0;
    var diff = target - st.blend;
    if (Math.abs(diff) > 0.0008) st.blend += diff * (1 - Math.exp(-Math.max(0, Math.min(0.1, dt || 0.016)) * (target ? 2.8 : 2.2)));
    else st.blend = target;
    var cam = S.camera, ct = S.controls.target, b = 1, bv = v4CamBaseView();
    applyCamRot(CAMROT.delta, CAMROT.dphi);   // 회전은 하나의 알고리즘(기본각 + 사용자 delta/dphi)
    if (Math.abs(bv.distFactor - (st.prevF || 1)) > 1e-6){   // 프리셋 전환 중에만 기본 거리 배율을 부드럽게 맞춤 (조작 거리는 그대로)
      var off = new THREE.Vector3().copy(cam.position).sub(ct), len = off.length();
      if (len > 1e-4){
        var nd = Math.max(S.controls.minDistance || 2.6, Math.min(S.controls.maxDistance || 80, len * bv.distFactor / (st.prevF || 1)));
        off.setLength(nd); cam.position.copy(ct).add(off);
      }
      st.prevF = bv.distFactor;
    }
    if (Math.abs(cam.fov - bv.fov) > 0.01){ cam.fov = bv.fov; cam.updateProjectionMatrix(); }
    if (cam.position.y < ct.y + 0.6) cam.position.y = ct.y + 0.6;
    st.prev = b;
  }

  /* ---------- 카메라 단일 프레임: 모든 카메라 이동을 이 한 곳에서 순서대로 처리 ---------- */
  var _v4CamClampP = null;
  /* 4 로블록스 뷰: 로블록스 기본 카메라처럼 캐릭터~카메라 사이 벽/건물이 가리면 카메라를 벽 앞으로 당겨 가림 없게 */
  function v4CamWallH(tag){
    tag = String(tag || '');
    if (tag.indexOf('furn') === 0 || tag.indexOf('bed') === 0 || tag.indexOf('plot') === 0) return 0.25;
    if (tag === 'fence') return 1.15;
    if (tag.indexOf('kennel') === 0 || tag.indexOf('ext') === 0) return 1.45;
    if (tag.indexOf('kennel ') === 0) return 1.45;
    return 2.6;
  }
  function v4RobloxCamClamp(){
    try {
      if ((V4ZELDA.preset | 0) !== 1) return;   // 로블록스 프리셋만
      if (typeof COLL === 'undefined' || !COLL.segs || !COLL.segs.length || !S.camera || !S.controls) return;
      var ct = S.controls.target, cam = S.camera;
      var ox = ct.x, oz = ct.z, dx = cam.position.x - ox, dz = cam.position.z - oz, L = Math.hypot(dx, dz);
      if (L < 1e-4) return;
      var best = 1, bestWall = null, i, seg;
      for (i = 0; i < COLL.segs.length; i++){
        seg = COLL.segs[i]; var ex = seg.bx - seg.ax, ez = seg.bz - seg.az, den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) continue;
        var t = ((seg.ax - ox) * ez - (seg.az - oz) * ex) / den;
        if (t <= 0.02 || t >= best) continue;
        var u = ((seg.ax - ox) * dz - (seg.az - oz) * dx) / den;
        if (u < 0 || u > 1) continue;
        var yAt = ct.y + (cam.position.y - ct.y) * t;
        if (yAt > v4CamWallH(seg.tag)) continue;   // 카메라가 벽 위로 넘어 보면 가림 아님
        best = t;
      }
      if (best < 0.98){
        if (!_v4CamClampP) _v4CamClampP = new THREE.Vector3();
        _v4CamClampP.copy(cam.position);
        var off = _zoomV.copy(cam.position).sub(ct), len = off.length();
        var want = Math.max((S.controls.minDistance || 0.9), len * best - 0.12);
        if (want < len){ off.setLength(want); cam.position.copy(ct).add(off); }
      }
    } catch (e) {}
  }
  function v4CameraFrame(dt){
    try { if (_v4CamClampP) { S.camera.position.copy(_v4CamClampP); _v4CamClampP = null; } } catch (eRst) {}
    try { updateCamRubber(dt); } catch (e1) {}
    try { v4ZeldaTick(dt); } catch (e5) {}
    try { if (typeof v4StickTick === 'function') v4StickTick(dt); } catch (eStk) {}
    try { if (S.controls && S.camera && !S.camDragging) S.controls.minDistance = v4CamMinDist(); } catch (eMd) {}   // 화각·각도에 맞춰 최소 거리 갱신(모든 줌 공통)
    var tw = S.cameraTween;
    if (tw){
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      var e = 1 - Math.pow(1 - tw.t, 3);
      S.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
      S.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
      if (tw.t >= 1) S.cameraTween = null;
    } else if (S.followOn !== false){
      try { updateCamFollow(dt); } catch (e2) {}
    }
    try { v4WheelZoomTick(dt); } catch (e3) {}
    try { v4CutTick(dt); } catch (e4) {}
    try { S.controls.update(); } catch (e6) {}
    try { v4RobloxCamClamp(); } catch (eCl) {}
    try { S.camera.updateMatrixWorld(true); S.camera.matrixWorldInverse.copy(S.camera.matrixWorld).invert(); } catch (e7) {}
  }
