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
      c.target.set(S.human.root.position.x, 0.26, S.human.root.position.z);
    }
    setCameraRaw(c.target, c.theta, c.phi, d, instant);
    S.viewKey = key;
    // 13차 ①: 각도(yaw·틸트)는 고정한 채 위치만 캐릭터를 따라간다 (updateCamFollow · 어지러움 0)
  }
  function v4CamHeadLiftY(y, dist){   // 가까울수록 시선을 사람과 강아지 사이(약 0.34)로 아주 살짝만 올림 — 머리 높이(0.64)로 크게 올리지 않음
    var k = Math.max(0, Math.min(1, (8.0 - (dist || 99)) / 3.0));
    return y + Math.max(0, 0.36 - y) * k * 0.9;
  }
  function v4CamMinDist(){
    /* 최대 줌인 한계: 사람 키(HUMAN_H)가 화면 세로의 약 72% — 다리가 잘리기 전에 멈추고 강아지 얼굴도 함께 보인다 */
    try {
      var cam = S.camera, ctl = S.controls; if (!cam || !ctl) return 1.35;
      var d = cam.position.distanceTo(ctl.target); if (!(d > 1e-4)) return 1.35;
      var phi = Math.acos(Math.max(-1, Math.min(1, (cam.position.y - ctl.target.y) / d)));
      var f = THREE.MathUtils.degToRad(cam.fov || 9);
      var h = (typeof HUMAN_H === 'number' && HUMAN_H > 0) ? HUMAN_H : 0.8;
      return Math.max(0.9, h * Math.sin(phi) / (2 * Math.tan(f / 2) * 0.72));
    } catch (e) { return 1.35; }
  }
  function v4CamUserTouch(){ try { S.camUserAt = performance.now(); } catch (e) {} }
  function freeCamState(){
    try {
      var cam = S.camera, ctl = S.controls; if (!cam || !ctl) return null;
      return { dist: +cam.position.distanceTo(ctl.target).toFixed(3), min: +ctl.minDistance.toFixed(3), max: +ctl.maxDistance.toFixed(3),
        free: (typeof FREE !== 'undefined' && FREE.on) ? true : false, fov: +cam.fov.toFixed(1), fitRef: S.fitRef && +S.fitRef.toFixed(2), fullFit: S.fullFit && +S.fullFit.toFixed(2),
        cut: (typeof V4CUT !== 'undefined' && V4CUT.active) ? (V4CUT.phase || 'on') : '', zelda: (typeof V4ZELDA !== 'undefined' && V4ZELDA) ? +(V4ZELDA.blend || 0).toFixed(2) : 0,
        target: [+ctl.target.x.toFixed(2), +ctl.target.y.toFixed(2), +ctl.target.z.toFixed(2)], userAgoMs: S.camUserAt ? Math.round(performance.now() - S.camUserAt) : -1 };
    } catch (e) { return null; }
  }
  function v4CamDistMagnet(dt){
    /* 손 뗀 뒤 8초(기존 마그네틱) 지나면 거리도 기본값으로 천천히(약 3.3초에 95%) 복귀 */
    try {
      if (FREE.on || S.camDragging || (S.wheelZ && S.wheelZ.on) || S.cameraTween) return;
      if (typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel || V52.camT)) return;
      if (typeof V4CUT !== 'undefined' && V4CUT && V4CUT.active) return;
      if (performance.now() - (S.camUserAt || 0) < 8000) return;
      var cam = S.camera, ctl = S.controls; if (!cam || !ctl) return;
      var off = _zoomV.copy(cam.position).sub(ctl.target), len = off.length(); if (len < 1e-4) return;
      var fit = (S.fitRef && S.fitRef > 0) ? S.fitRef : len;
      var p = (typeof v4CampPreset === 'function') ? v4CampPreset() : null;
      var b = (typeof V4ZELDA !== 'undefined' && V4ZELDA) ? (V4ZELDA.blend || 0) : 0;
      var want = fit * (1 + ((p && p.dist ? p.dist : 1) - 1) * b);
      want = Math.max(ctl.minDistance, Math.min(ctl.maxDistance, want));
      var diff = want - len; if (Math.abs(diff) < 0.05) return;
      var k = 1 - Math.exp(-Math.max(0, Math.min(0.05, dt || 0.016)) * 0.9);
      off.setLength(len + diff * k); cam.position.copy(ctl.target).add(off);
    } catch (e) {}
  }
  function zoomBy(f){
    v4CamUserTouch();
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
        try { v4CamUserTouch(); if (V4CUT.active) v4CutHandToUser(); else v4CutUserTouched(); } catch (eCT) {}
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
        var nmin = Math.max(1.0, v4CamMinDist()), nmax = Math.max(fit0 * 1.25, full0 * 1.08);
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
      try { v4CamUserTouch(); if (CAMROT.pts > 1){ if (V4CUT.active) v4CutHandToUser(); else v4CutUserTouched(); } else if (V4CUT.active) v4CutUserRelease(); } catch (eCP) {}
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
        if (Math.hypot(dx, dy) > 5){ CAMROT.dragging = true; CAMROT.axis = 'free'; S.camDragging = true; S.cameraTween = null; try { v4CamUserTouch(); v4CutUserTouched(); v4CutStop(); } catch (eCD) {} }
        else return;
      }
      /* 일반·완전 자유 동일: 동시 사방팔방 (좌우 yaw 자유 · 위아래 pitch 4°~88°) — 차이는 손 뗀 뒤 마그네틱 복귀 여부만 */
      var ndF = CAMROT.baseDelta - dx * CAM_ROT_K;
      var basePhiD = deg(v4CamBasePhiDeg());
      var nphAbs = basePhiD + (CAMROT.baseDphi - dy * CAM_TILT_K);
      nphAbs = Math.max(deg(FREE_PITCH_MIN), Math.min(deg(FREE_PITCH_MAX), nphAbs));
      CAMROT.delta = ndF; CAMROT.dphi = nphAbs - deg(CAM_VIEW_PHI); try { if (window.V4ZELDA) V4ZELDA.lastUser = performance.now(); } catch (eLu) {}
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
    if (CAMROT.delta === 0 && CAMROT.dphi === 0){ CAMROT.vel = 0; return; }
    var rdt = Math.min(0.1, dt || 0.033);
    if (rdt <= 0) return;
    CAMROT.tSince = (CAMROT.tSince || 0) + rdt;   // v4.11: 손 뗀 뒤 흐른 시간 (프레임 dt 누적 · 테스트에서도 결정적)
    CAMROT.vel = 0;
    if (CAMROT.tSince < 8.0) return;   // 손 떼고 8초 여유 — 잠깐 자유 시점처럼 감상할 수 있게
    CAMROT.delta -= Math.round(CAMROT.delta / (Math.PI * 2)) * Math.PI * 2;   // 가장 가까운 기본 yaw
    var k = Math.exp(-rdt * 0.9);   // 아주 천천히 — τ≈1.1초 · 95%≈3.3초
    CAMROT.delta *= k; CAMROT.dphi *= k;
    if (Math.abs(CAMROT.delta) < 0.004) CAMROT.delta = 0;
    if (Math.abs(CAMROT.dphi) < 0.004) CAMROT.dphi = 0;
    applyCamRot(CAMROT.delta, CAMROT.dphi);
  }
  function updateCameraLimits(fit){
    var full = fullFitDist();
    var mn = Math.max(1.0, v4CamMinDist());   // 사람 전신+강아지 얼굴이 함께 보이는 최소 거리 (클로드 의견)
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
    var factor = kind === 'feed' ? 0.42 : kind === 'bond' ? 0.40 : (strong ? 0.36 : 0.75);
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
    { n: 1, name: '마을', phi: 48, fov: 10, dist: 0.90, fwd: 0, ty: 0.26, yaw: 0 },
    { n: 2, name: '넓은 들판', phi: 72, fov: 26, dist: 0.36, fwd: 2.4, ty: 0.85, yaw: 0 },
    { n: 3, name: '먼 지평선', phi: 82, fov: 38, dist: 0.28, fwd: 1.8, ty: 1.2, yaw: 0 },
    { n: 4, name: '뒤따라가기', phi: 75, fov: 45, dist: 0.20, fwd: 1.1, ty: 0.72, yaw: 0 },
    { n: 5, name: '신나게 달리기', phi: 70, fov: 55, dist: 0.22, fwd: 1.1, ty: 0.72, yaw: 0 },
    { n: 6, name: '위에서 보기', phi: 15, fov: 9, dist: 1.00, fwd: 0, ty: 0.26, yaw: 0 }
  ]; }
  function v4CampInit(){
    if (V4ZELDA.campInit) return; V4ZELDA.campInit = 1;
    try {
      var v = parseInt(localStorage.getItem('naesaba-v4-campreset'), 10); V4ZELDA.preset = (v >= 0 && v < 6) ? v : 2;
      V4ZELDA.autoYaw = localStorage.getItem('naesaba-v4-campyaw') === '1';   // 기본 OFF(멀미 방지) — 원할 때만 켜기
    } catch (e) { V4ZELDA.preset = 2; }
  }
  function v4CampPreset(){ v4CampInit(); var L = v4CampPresets(); var i = V4ZELDA.preset | 0; return L[Math.max(0, Math.min(L.length - 1, i))] || L[2]; }
  function v4CampSet(i){
    var L = v4CampPresets(); i = ((i % L.length) + L.length) % L.length;
    V4ZELDA.preset = i; try { localStorage.setItem('naesaba-v4-campreset', String(i)); } catch (e) {}
    v4ZeldaApplyBtn(); return L[i];
  }
  function v4CampBasePhiDeg(){ var p = v4CampPreset(); return CAM_VIEW_PHI + V4ZELDA.blend * (p.phi - CAM_VIEW_PHI); }
  function v4CamBaseTheta(){ var p = v4CampPreset(); return camHomeTheta() + V4ZELDA.blend * deg(p.yaw || 0); }
  function v4CamBasePhiDeg(){ return v4CampBasePhiDeg(); }
  function v4ZeldaEnabled(){ v4CampInit(); return true; }
  function v4ZeldaApplyBtn(){
    try { var b = document.getElementById('v4dCamName'); if (!b) return; var p = v4CampPreset(); b.textContent = p.n + '. ' + p.name; var yb = document.getElementById('v4dCampYaw'); if (yb){ yb.textContent = V4ZELDA.autoYaw ? '천천히 도는 회전 켬' : '천천히 도는 회전 끔'; yb.setAttribute('aria-checked', V4ZELDA.autoYaw ? 'true' : 'false'); yb.setAttribute('aria-pressed', V4ZELDA.autoYaw ? 'true' : 'false'); } } catch (e) {}
  }
  function v4ZeldaToggle(){ return true; }
  function v4CampYawToggle(){ v4CampInit(); V4ZELDA.autoYaw = !V4ZELDA.autoYaw; try { localStorage.setItem('naesaba-v4-campyaw', V4ZELDA.autoYaw ? '1' : '0'); } catch (e) {} v4ZeldaApplyBtn(); return V4ZELDA.autoYaw; }
  function v4ZeldaTick(dt){
    if (!S.human || !S.camera || !S.controls || !FENCE_POLY || !FENCE_POLY.length) return;
    var st = V4ZELDA; v4ZeldaEnabled();
    var H = S.human.root.position, inside = pipW(H.x, H.z, FENCE_POLY), fd = v4FenceDist(H.x, H.z);
    var nowZ = performance.now();
    if (!st.inited){
      st.inited = true;
      if (!inside){ st.want = true; st.blend = 1; st.prev = 0; st.prevF = 1; st.flipAt = nowZ; }
      else { st.want = false; st.blend = 0; st.prev = 0; st.prevF = 1; }
      st.cand = null; st.candAt = 0;
    }
    var cand = inside ? (fd >= st.HYST ? false : null) : (fd >= (st.ENTER_DIST || 0.35) ? true : null);
    if (cand === null){ st.cand = null; st.candAt = 0; }
    else if (cand === st.want){ st.cand = null; st.candAt = 0; }
    else {
      if (st.cand !== cand){ st.cand = cand; st.candAt = nowZ; }
      var settled = st.want ? (st.blend > 0.96) : (st.blend < 0.04);   // 현재 상태가 완전히 정착했을 때만 반대 상태로 전환
      var dwellNeed = cand ? (st.ENTER_DWELL || 250) : (st.DWELL || 1200);
      var coolNeed = cand ? 1200 : (st.COOLDOWN || 4000);
      if (nowZ - st.candAt >= dwellNeed && nowZ - (st.flipAt || 0) >= coolNeed && settled){
        st.want = cand; st.flipAt = nowZ; st.cand = null; st.candAt = 0;
      }
    }
    var block = S.camDragging || CAMROT.dragging || (S.wheelZ && S.wheelZ.on) || S.cameraTween || (typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel || V52.camT)) || (typeof V4CUT !== 'undefined' && V4CUT && V4CUT.active) || (typeof OP !== 'undefined' && OP && OP.drag) || (window.Map2dLive && Map2dLive.isOpen()) || document.hidden;
    if (block) return;
    var target = (st.on && st.want) ? 1 : 0;
    var diff = target - st.blend;
    if (Math.abs(diff) > 0.0008) st.blend += diff * (1 - Math.exp(-Math.max(0, Math.min(0.1, dt || 0.016)) * (target ? 2.8 : 2.2)));
    else st.blend = target;
    if (st.blend < 0.0005 && st.prev < 0.0005) return;
    var p = v4CampPreset(), cam = S.camera, ct = S.controls.target, b = st.blend;
    if (st.autoYaw !== false && (st.preset === 3 || st.preset === 4) && b > 0.9 && !S.camDragging && !CAMROT.dragging && nowZ - (st.lastUser || 0) > 2500) CAMROT.delta += 0.045 * Math.max(0, Math.min(0.1, dt || 0.016));
    applyCamRot(CAMROT.delta, CAMROT.dphi);
    var th = v4CamBaseTheta() + CAMROT.delta;
    var tx = H.x - Math.sin(th) * p.fwd * b, tz = H.z - Math.cos(th) * p.fwd * b, ty = 0.26 + (p.ty - 0.26) * b;
    try { ty = v4CamHeadLiftY(ty, cam.position.distanceTo(ct)); } catch (eTyl) {}
    var dx = tx - ct.x, dy = ty - ct.y, dz = tz - ct.z;
    ct.x = tx; ct.y = ty; ct.z = tz; cam.position.x += dx; cam.position.y += dy; cam.position.z += dz;
    var off = new THREE.Vector3().copy(cam.position).sub(ct), len = off.length();
    if (len > 1e-4){
      var fNow = 1 + (p.dist - 1) * b, fPrev = st.prevF || 1;
      var nd = Math.max(S.controls.minDistance || 2.6, Math.min(S.controls.maxDistance || 80, len * fNow / fPrev));
      off.setLength(nd); cam.position.copy(ct).add(off); st.prevF = fNow;
    }
    var fov = 9 + (p.fov - 9) * b;
    if (Math.abs(cam.fov - fov) > 0.01){ cam.fov = fov; cam.updateProjectionMatrix(); }
    if (cam.position.y < ct.y + 0.6) cam.position.y = ct.y + 0.6;
    st.prev = b;
  }

  /* ---------- 카메라 단일 프레임: 모든 카메라 이동을 이 한 곳에서 순서대로 처리 ---------- */
  function v4CameraFrame(dt){
    try { updateCamRubber(dt); } catch (e1) {}
    try { if (S.controls && S.camera && !S.camDragging) S.controls.minDistance = Math.max(1.0, v4CamMinDist()); } catch (eMd) {}   // 화각·각도가 바뀌면 최소 거리도 함께 갱신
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
    try { v4ZeldaTick(dt); } catch (e5) {}
    try { v4CamDistMagnet(dt); } catch (e5m) {}
    try { S.controls.update(); } catch (e6) {}
    try { S.camera.updateMatrixWorld(true); S.camera.matrixWorldInverse.copy(S.camera.matrixWorld).invert(); } catch (e7) {}
  }
