/* world3d · js/game/characters.js — 카메라·캐릭터·산책 동선
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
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
      if (asp < 0.9) d *= 1.02 + Math.min(0.16, (0.9 - asp) * 0.16);   // v4.11: 세로 390×844 → 약 1.09배 넓게 (여유 있는 기본 뷰 · 과한 크롭 0)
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
    S.controls.enableDamping = true;
    S.controls.dampingFactor = 0.085;
    S.controls.enablePan = false;                 // v3.4: 팬 없음 — 타깃은 캐릭터(줌아웃 시 중앙 보정)
    S.controls.screenSpacePanning = false;
    S.controls.enableRotate = false;              // v3.4: OrbitControls 회전 OFF — 좌우 살짝 회전은 initCamRot 이 담당
    S.controls.rotateSpeed = 0.62;
    S.controls.zoomSpeed = 0.85;
    S.controls.panSpeed = 0.7;
    // #10: 위/아래 틸트 고정(50°, 45~52° 3/4 쿼터뷰) — polar 를 한 값으로 고정
    S.controls.minPolarAngle = deg(CAM_VIEW_PHI - 26);   // v3.6 (#5): 위아래 스와이프 잠금 해제 — 기준 50° ±26° 안에서만, 손 떼면 50° 로 마그네틱 복귀
    S.controls.maxPolarAngle = deg(CAM_VIEW_PHI + 26);
    S.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };  // 핀치 = 줌만(팬 OFF)
    S.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    S.controls.addEventListener('start', function(){ S.cameraTween = null; });
    S.controls.addEventListener('end', function(){});
    applyRotLock();   // v3.4: 기본 = 고무줄 회전(살짝 돌리고 손 떼면 복귀) · 핀치/휠 줌
    initCamRot();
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
        S.controls.minPolarAngle = deg(FREE.on ? FREE_PITCH_MIN : CAM_VIEW_PHI - 26);
        S.controls.maxPolarAngle = deg(FREE.on ? FREE_PITCH_MAX : CAM_VIEW_PHI + 26);
      }
      updateCameraLimits(S.fitRef || fitDist(S.viewKey));
      if (!FREE.on){   // 13차 ②: 끄는 순간 튀지 않게 — 지금 각도에서 2초 뒤 천천히 복귀 (틸트 한계도 지금 각도까지 넓혀 두고, 다 돌아오면 updateCamRubber 가 되돌린다)
        CAMROT.tSince = 0; CAMROT.vel = 0;
        if (S.controls && CAMROT.dphi){
          S.controls.minPolarAngle = Math.min(S.controls.minPolarAngle, deg(CAM_VIEW_PHI) + CAMROT.dphi);
          S.controls.maxPolarAngle = Math.max(S.controls.maxPolarAngle, deg(CAM_VIEW_PHI) + CAMROT.dphi);
        }
      }
    } catch (e) {}
    var b = document.getElementById('btn-freecam');
    if (b){ b.classList.toggle('on', FREE.on); b.setAttribute('aria-pressed', FREE.on ? 'true' : 'false'); }
    var b2 = document.getElementById('freeCamBarBtn');
    if (b2){ b2.style.background = FREE.on ? 'rgba(120,220,170,.95)' : 'rgba(255,255,255,.16)'; b2.style.color = FREE.on ? '#0f2d20' : '#fff'; b2.textContent = FREE.on ? '자유캠 ON' : '자유캠 OFF'; b2.classList.toggle('on', !!FREE.on); }
    var b3 = document.getElementById('v4dFreeCam');   // 13차 ②: [≡] 메뉴 토글
    if (b3){ b3.textContent = FREE.on ? '완전 자유 시점 켬' : '완전 자유 시점 끔'; b3.setAttribute('aria-checked', FREE.on ? 'true' : 'false'); b3.setAttribute('aria-pressed', FREE.on ? 'true' : 'false'); }
    if (!silent) toast(FREE.on ? '완전 자유 시점 ON — 손을 떼도 돌린 각도 그대로 (360° · 거리 자유)' : '완전 자유 시점 OFF — 손 떼고 2초 뒤 기본 각도로 천천히 돌아와요');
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
    var th = camHomeTheta() + delta;
    var ph = ((typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel)) ? deg(V52.camPhi) : deg(CAM_VIEW_PHI)) + (dphi || 0);   // v52: 방 안 시점은 살짝 더 위에서 내려다봄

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
        if (FREE.on){
          if (Math.hypot(dx, dy) > 5){ CAMROT.dragging = true; CAMROT.axis = 'free'; S.camDragging = true; S.cameraTween = null; }
          else return;
        } else if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.15){ CAMROT.dragging = true; CAMROT.axis = 'x'; S.camDragging = true; S.cameraTween = null; }
        else if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx) * 1.15){ CAMROT.dragging = true; CAMROT.axis = 'y'; S.camDragging = true; S.cameraTween = null; }   // v3.6 (#5): 위아래 스와이프 잠금 해제
        else return;
      }
      if (FREE.on){
        // v3.7 (#59): 모든 방향 동시 자유 — 좌우 yaw ±∞(360°) · 위아래 pitch 4°~88° · 손 떼도 그 각도 그대로
        var ndF = CAMROT.baseDelta - dx * CAM_ROT_K;
        var nphAbs = deg(CAM_VIEW_PHI) + (CAMROT.baseDphi - dy * CAM_TILT_K);
        nphAbs = Math.max(deg(FREE_PITCH_MIN), Math.min(deg(FREE_PITCH_MAX), nphAbs));
        CAMROT.delta = ndF; CAMROT.dphi = nphAbs - deg(CAM_VIEW_PHI);
        applyCamRot(CAMROT.delta, CAMROT.dphi);
      } else if (CAMROT.axis === 'y'){
        var nph = Math.max(-CAM_TILT_LIM, Math.min(CAM_TILT_LIM, CAMROT.baseDphi - dy * CAM_TILT_K));   // v3.6 (14:20 지시): 위로 슬라이드 → 위(하늘/멀리) 보기 · 아래로 → 아래(내려다보기)
        CAMROT.dphi = nph; CAMROT.vel = 0; CAMROT.tSince = 0; applyCamRot(CAMROT.delta, nph);
      } else {
        var lim = ROTLOCK.on ? CAM_ROT_LIM : Math.PI * 2;
        var nd = Math.max(-lim, Math.min(lim, CAMROT.baseDelta - dx * CAM_ROT_K));   // v3.6 (14:20 지시): 오른쪽 슬라이드 → 오른쪽 보기 · 왼쪽 → 왼쪽 보기
        CAMROT.vel = 0; CAMROT.tSince = 0;   // 13차 ②: 관성 없음 · 돌리는 동안에는 절대 뺏지 않는다
        CAMROT.delta = nd; applyCamRot(nd, CAMROT.dphi);
      }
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
    if (CAMROT.tSince < 2.0) return;   // 손 떼고 2.0초 여유
    CAMROT.delta -= Math.round(CAMROT.delta / (Math.PI * 2)) * Math.PI * 2;   // 가장 가까운 기본 yaw
    var k = Math.exp(-rdt * 1.9);   // 천천히 — τ≈0.53초 · 95%≈1.6초
    CAMROT.delta *= k; CAMROT.dphi *= k;
    if (Math.abs(CAMROT.delta) < 0.004) CAMROT.delta = 0;
    if (Math.abs(CAMROT.dphi) < 0.004){ CAMROT.dphi = 0; S.controls.minPolarAngle = deg(CAM_VIEW_PHI - 26); S.controls.maxPolarAngle = deg(CAM_VIEW_PHI + 26); }
    applyCamRot(CAMROT.delta, CAMROT.dphi);
  }
  function updateCameraLimits(fit){
    var full = fullFitDist();
    if (FREE.on){
      S.controls.minDistance = FREE_MIN_DIST;                 // v3.7 (#59): 초근접 얼굴 클로즈업까지
      S.controls.maxDistance = Math.max(full * 1.9, 80);       // 월드 전체 조망까지
    } else {
      S.controls.minDistance = Math.max(2.6, fit * 0.14);
      S.controls.maxDistance = Math.max(fit * 1.25, full * 1.02);   // #12 최대 줌아웃 = 보호소 전체 한 화면
    }
    S.fullFit = full;
  }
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
  function setupChar(gltf, cfg, targetSize, byLength){
    var model = prepModel(gltf);
    // v3.8 (#67): 양자화 스킨드 GLB는 Box3.setFromObject 가 2배로 부풀려 백구가 절반 크기로 나옴 → 실제 포즈 정점으로 실측
    var _v37bb = (typeof v37PosedBounds === 'function') ? v37PosedBounds(model) : null;
    var box = _v37bb ? null : new THREE.Box3().setFromObject(model);
    var sz = box ? box.getSize(new THREE.Vector3()) : null;
    var rawH = _v37bb ? _v37bb.h : sz.y;
    var rawLen = _v37bb ? _v37bb.len : Math.max(sz.x, sz.z);
    // v2.7 (2026-12-24 사용자 확정 — work/naesaba-3d-ratio-cmp/REPORT.md · SELECTED.md):
    //   사람 = 생동감 UP 색감 (sat 1.27 · 명도 1.22 · hue −3°), 백구 = 새 dogGrade 분기 (sat 1.60 · hue −9°)
    if (cfg.brighten) {
      model.traverse(function(o){
        if (o.isMesh && o.material && o.material.map) {
          var m = o.material;
          m.map = brightenMap(m.map, 'brightness(1.22) saturate(1.27) contrast(1.05) hue-rotate(-3deg)');
          m.color.setRGB(1.03, 1.01, 0.99);
          m.emissive = new THREE.Color('#fff6ec');
          m.emissiveMap = m.map;
          m.emissiveIntensity = 0.13;
          m.roughness = Math.max(0.55, Math.min(1, m.roughness != null ? m.roughness : 0.9));
          m.needsUpdate = true;
        }
      });
    }
    if (cfg.dogGrade) {
      var dogSoft = cfg.dogGrade === 'soft';   // v3.1: 흑구(올블랙)는 과채도 없이 은은하게만 보정
      model.traverse(function(o){
        if (o.isMesh && o.material && o.material.map) {
          var m = o.material;
          m.map = brightenMap(m.map, dogSoft ? 'brightness(1.16) saturate(1.10) contrast(1.04)' : 'brightness(1.14) saturate(1.60) contrast(1.08) hue-rotate(-9deg)');
          m.color.setRGB(1.06, 1.02, 0.95);
          m.emissive = new THREE.Color('#fff6ea');
          m.emissiveMap = m.map;
          m.emissiveIntensity = dogSoft ? 0.10 : 0.15;
          m.roughness = Math.max(0.55, Math.min(1, m.roughness != null ? m.roughness : 0.9));
          m.needsUpdate = true;
        }
      });
    }
    model.position.y -= (_v37bb ? _v37bb.minY : box.min.y);
    var root = new THREE.Group();
    root.add(model);
    var raw = byLength ? rawLen : rawH;          // 진돗개 = 몸길이(가로 최대변) 기준 실측 비율
    var scale = targetSize / raw;
    root.scale.setScalar(scale);
    root.position.set(cfg.x, 0.03, cfg.z);
    root.rotation.y = cfg.rotY || 0;
    S.scene.add(root);
    var mixer = new THREE.AnimationMixer(model);
    var actions = {};
    gltf.animations.forEach(function(clip){
      var a = mixer.clipAction(clip);
      actions[clip.name] = a;
    });
    var _hipsRest = null; model.traverse(function(o){ if (!_hipsRest && o.isBone && /hips$/i.test(o.name || '')) _hipsRest = [o.position.x, o.position.y, o.position.z]; });
    try { v4AOAdd(root, targetSize * (byLength ? 0.36 : 0.27), 0.95, { kind: 'char' }); } catch (eAO) {}   /* 1단계 대개편 ① 동숲: 발밑 둥근 AO */
    return { root: root, model: model, gltf: gltf, hipsRest: _hipsRest, mixer: mixer, actions: actions, current: null, height: targetSize, rawH: rawH, rawLen: rawLen, blendFrom: null };
  }
  function crossFadeTo(ch, name, duration, restart){
    var next = ch.actions[name];
    if (!next) return;
    if (ch.current === next && !restart) return;
    if (ch.current && ch.current !== next && ch.current.isRunning()) ch.current.fadeOut(duration);
    next.reset(); next.enabled = true;
    next.setLoop(THREE.LoopRepeat, Infinity); next.clampWhenFinished = false;   // v3.1: 트릭(LoopOnce) 뒤에도 반복 클립으로 복귀
    next.setEffectiveWeight(1); next.setEffectiveTimeScale(1);
    next.fadeIn(duration); next.play();
    ch.current = next;
  }
  function applyMode(){
    if (!S.human) return;
    var m = CLIP_MAP[S.mode] || CLIP_MAP.Idle;
    crossFadeTo(S.human, m.human, 0.24, false);
    if (S.dog) crossFadeTo(S.dog, m.dog, 0.24, false);   // v4.11: 따라다니는 백구 삭제 — 동행견(ESCORT.guest)만
    applyTimescales();
  }
  function applyTimescales(){
    if (!S.human) return;
    var strolling = S.strolling;
    if (S.human.actions['Walk']) S.human.actions['Walk'].setEffectiveTimeScale(strolling ? 1.12 : 1.35);   // v3.6: 새 Walk 0.70 s 클립 — 아장아장 보폭에 맞춤
    if (S.dog && S.dog.actions['Walk']) S.dog.actions['Walk'].setEffectiveTimeScale(strolling ? 1.55 : 1.0);
  }
  function setMode(mode){
    if (S.strolling) S.strolling = false;
    if (MOVE_ON){ try { Movement.clearHuman(); } catch (eMvM) {} }   // movement.js: 산책·탭 작업 스택 비움
    S.tapTarget = null; S.tapActive = false; S.tapHumanSpd = 0; S.tapDogSpd = 0;   // v3.0(item7): 버튼 조작 시 탭 이동 취소
    S.mode = (mode === 'Walk') ? 'Walk' : 'Idle';
    applyMode();
    updateUI();
  }
  function toggleStroll(){
    if (S.strolling) stopStroll(); else startStroll();
  }
  function startStroll(){
    // v3.5: 순간이동 금지 — 견사 문 앞까지 직접 걸어가 데리고 나온 뒤 함께 산책 (동행 모션)
    if (typeof v35EscortStart === 'function' && ESCORT.phase === 'idle' && !S.strolling){ if (v35EscortStart(null)) return; }
    startStrollPlain();
  }
  function startStrollPlain(){
    if (S.strolling || !S.human) return;
    S.tapTarget = null; S.tapActive = false; S.tapHumanSpd = 0; S.tapDogSpd = 0;   // v3.0(item7): 산책 시작 시 탭 이동 취소
    if (!S.strollEver){ S.strollEver = true; S.strollDist = v49LoopNearestS(S.human.root.position.x, S.human.root.position.z); }   // v4.9: 코스에 가장 가까운 자리에서 자연스럽게 합류
    S.strolling = true; S.strollBlend = 0; S.mode = 'Walk'; S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
    S.human.blendFrom = { x: S.human.root.position.x, z: S.human.root.position.z, yaw: S.human.root.rotation.y };
    if (S.dog) S.dog.blendFrom = { x: S.dog.root.position.x, z: S.dog.root.position.z, yaw: S.dog.root.rotation.y };
    if (MOVE_ON){ try { v4StrollReset(); Movement.beginStroll(S.strollDist, 0, 0.0, V49_LOOP.speed || 0.55, v4StrollTarget(0)); } catch (eMvS) {} }   // movement.js: 사람 스택에 산책 경로 올리기
    applyMode();
    updateUI();
  }
  function stopStroll(skipReturn){
    // v3.5: 동행 강아지가 있으면 견사 문 앞까지 직접 데려다 준다 (순간이동 0)
    if (!skipReturn && typeof ESCORT !== 'undefined' && ESCORT.phase === 'stroll' && ESCORT.guest){ v35EscortReturn(); return; }
    stopStrollPlain();
  }
  function stopStrollPlain(){
    if (!S.strolling) return;
    if (MOVE_ON) v4StrollActEnd();
    S.strolling = false; S.mode = 'Idle';
    if (MOVE_ON) v4RouteBase();   // 구역 동선 → 기본 코스로 되돌림
    if (typeof S !== 'undefined'){ S.edgeDog = null; }
    if (MOVE_ON){ try { Movement.clearHuman(); } catch (eMvE) {} }   // movement.js: 산책 작업 내림(아래가 비면 대기)
    applyMode();
    updateUI();
  }
  function updateUI(){
    var bw = document.getElementById('btn-walk'), bi = document.getElementById('btn-idle'), bs = document.getElementById('btn-stroll');
    if (!bw) return;
    var walkOn = S.mode === 'Walk';
    bw.classList.toggle('on', walkOn); bw.setAttribute('aria-pressed', walkOn ? 'true' : 'false');
    var idleOn = S.mode === 'Idle';
    bi.classList.toggle('on', idleOn); bi.setAttribute('aria-pressed', idleOn ? 'true' : 'false');
    bs.classList.toggle('on', !!S.strolling); bs.setAttribute('aria-pressed', S.strolling ? 'true' : 'false');
  }
  function v49Chaikin(pts, iter){
    var p = pts.slice();
    for (var k = 0; k < iter; k++){
      var q = [];
      for (var i = 0; i < p.length; i++){
        var a = p[i], b = p[(i + 1) % p.length];
        q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      p = q;
    }
    return p;
  }
  function initStrollPath(){
    var sm = v49Chaikin(V49_LOOP_BASE, 1), pts = [], i;
    for (i = 0; i < sm.length; i++){
      if (NAV.ready && !navReachable(sm[i][0], sm[i][1])) continue;   // 지도·울타리 변화에도 막힌 자리는 코스에서 뺀다
      pts.push({ x: sm[i][0], z: sm[i][1] });
    }
    if (pts.length < 4){
      pts = [{ x: 1.2, z: -0.4 }, { x: 5.2, z: -0.4 }, { x: 5.4, z: 1.6 }, { x: 2.8, z: 2.4 }, { x: 1.2, z: 1.4 }];
    }
    var cum = [0], total = 0;
    for (i = 0; i < pts.length; i++){
      var a = pts[i], b = pts[(i + 1) % pts.length];
      total += Math.hypot(b.x - a.x, b.z - a.z);
      cum.push(total);
    }
    V49_LOOP.pts = pts; V49_LOOP.cum = cum; V49_LOOP.len = Math.max(0.5, total);
    PATH = V49_LOOP; PATH_LEN = V49_LOOP.len;
    S.strollDist = 0; S.strollBlend = 0; S.strollEver = false;
  }
  function v49LoopNearestS(x, z){
    var pts = V49_LOOP.pts, n = pts.length; if (!n) return 0;
    var best = 0, bd = 1e9;
    for (var i = 0; i < n; i++){
      var a = pts[i], b = pts[(i + 1) % n];
      var dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-9;
      var t = ((x - a.x) * dx + (z - a.z) * dz) / L2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      var px = a.x + dx * t, pz = a.z + dz * t;
      var dd = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dd < bd){ bd = dd; best = V49_LOOP.cum[i] + Math.sqrt(L2) * t; }
    }
    return best;
  }
  function v49LoopPos(s, out){
    var pts = V49_LOOP.pts, n = pts.length, len = V49_LOOP.len || 1;
    s = ((s % len) + len) % len;
    var i = 0;
    while (i < n - 1 && V49_LOOP.cum[i + 1] <= s) i++;
    var a = pts[i], b = pts[(i + 1) % n];
    var segL = (V49_LOOP.cum[i + 1] - V49_LOOP.cum[i]) || 1e-6;
    var t = (s - V49_LOOP.cum[i]) / segL;
    out.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t);
  }
  function pathPos(s, out){ v49LoopPos(s, out); }
  function placeOnPath(ch, dist, lane, ahead, blend){
    pathPos(dist, _p1);
    pathPos(dist + 0.06, _p2);
    _tan.subVectors(_p2, _p1); _tan.y = 0;
    if (_tan.lengthSq() < 1e-10) _tan.set(1, 0, 0);
    _tan.normalize();
    var nx = _tan.z, nz = -_tan.x;
    var tx = _p1.x + nx * lane + _tan.x * ahead;
    var tz = _p1.z + nz * lane + _tan.z * ahead;
    var targetYaw = Math.atan2(_tan.x, _tan.z);
    if (blend < 1 && ch.blendFrom) {
      var bp = ch.blendFrom;
      var d = targetYaw - bp.yaw;
      d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ch.root.position.set(bp.x + (tx - bp.x) * blend, 0.03, bp.z + (tz - bp.z) * blend);
      ch.root.rotation.y = bp.yaw + d * blend;
    } else {
      ch.root.position.set(tx, 0.03, tz);
      ch.root.rotation.y = targetYaw;
    }
  }
  function updateStroll(dt){
    if (MOVE_ON) return updateStrollMv(dt);   // 1단계 코어: transform 쓰기는 Movement.tick 한 곳만
    var gd0 = (typeof ESCORT !== 'undefined' && ESCORT.phase === 'stroll' && ESCORT.guest) ? ESCORT.guest : null;
    if (S.strollPaused){   // v4 QA Q9(12-28): 공동 작업 detour 중에도 동행견이 사람을 따라 걷는다 (제자리 멈춤·끌림 0)
      if (gd0 && gd0.root && gd0.ready && S.human){
        var Hh0 = S.human.root;
        var fx0 = Hh0.position.x - Math.sin(Hh0.rotation.y) * 0.42 + Math.cos(Hh0.rotation.y) * 0.14;
        var fz0 = Hh0.position.z - Math.cos(Hh0.rotation.y) * 0.42 - Math.sin(Hh0.rotation.y) * 0.14;
        var ddx0 = fx0 - gd0.root.position.x, ddz0 = fz0 - gd0.root.position.z, dd0 = Math.hypot(ddx0, ddz0), mv0 = false;
        if (dd0 > 0.05){
          var st0 = Math.min(dd0, Math.max(0.55, dd0 * 3.4) * dt);
          gd0.root.position.x += ddx0 / dd0 * st0; gd0.root.position.z += ddz0 / dd0 * st0;
          gd0.root.rotation.y = Math.atan2(ddx0, ddz0); mv0 = st0 > 0.02 * dt;
        }
        gd0.root.position.y = 0;
        v35GuestAnim(gd0, mv0 || dd0 > 0.08, dt);
      }
      return;
    }
    S.strollDist += (V49_LOOP.speed || 0.55) * dt;
    S.strollBlend = Math.min(1, S.strollBlend + dt / 0.55);
    var k = S.strollBlend, e = k * k * (3 - 2 * k);
    var lane = V49_LOOP.lane || 0.20;
    placeOnPath(S.human, S.strollDist, lane, 0.0, e);
    // 동행 강아지(견사에서 데려온 아이) 또는 백구가 같은 길을 나란히 걷는다
    var gd = gd0;
    if (gd && gd.root){
      var _gx0 = gd.root.position.x, _gz0 = gd.root.position.z;
      gd.blendFrom = gd.blendFrom || { x: _gx0, z: _gz0, yaw: gd.root.rotation.y };
      placeOnPath(gd, S.strollDist, -lane, 0.22, e); gd.root.position.y = 0;   // v4.16 (48번): y=0 접지
      /* v4 QA Q9(12-28): 실제 이동 거리로 Walk/Idle 판정·재생 속도 동기화 — 가만히 서서 끌리거나 발이 미끄러지지 않게 */
      var _gspd = dt > 1e-4 ? Math.hypot(gd.root.position.x - _gx0, gd.root.position.z - _gz0) / dt : 0;
      v35GuestAnim(gd, _gspd > 0.08, dt);
      if (gd.actions && gd.actions['Walk']){
        try { gd.actions['Walk'].setEffectiveTimeScale(Math.max(0.75, Math.min(2.4, _gspd / 0.44))); } catch (eTs0) {}
      }
    }
    S.edgeDog = gd || null;
    // v4 QA Q14(12-28): 산책 말풍선 — v24.7/v24.8 원래 규칙 복원: 20~35초에 1회 · 표시 3.2~3.8초 (기존 5.4초마다 3초는 너무 잦음)
    if (gd && gd.ready && typeof showBubble === 'function'){
      if (S._bubT == null) S._bubT = 0;
      if (S._bubGap == null) S._bubGap = V4_BUB_GAP.next();
      S._bubT += dt;
      if (S._bubT >= S._bubGap){
        S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        var _len = V49_LOOP.len || 1, _sd = ((S.strollDist % _len) + _len) % _len;
        try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(_sd / _len), V4_BUB_GAP.dur(), 'happy'); } catch (eBubW) {}
      }
    }
  }
  function v4PolyCum(pts, closed){
    var cum = [0], t = 0, n = closed ? pts.length : pts.length - 1;
    for (var i = 0; i < n; i++){ var a = pts[i], b = pts[(i + 1) % pts.length]; t += Math.hypot(b.x - a.x, b.z - a.z); cum.push(t); }
    return { pts: pts, cum: cum, len: t };
  }
  function v4RouteBuild(ways){
    var w = [], i, k;
    for (i = 0; i < ways.length; i++) if (navReachable(ways[i][0], ways[i][1]) && !v36InRiver(ways[i][0], ways[i][1])) w.push({ x: ways[i][0], z: ways[i][1] });
    if (w.length < 4) return null;
    var pts = [];
    for (i = 0; i < w.length; i++){
      var a = w[i], b = w[(i + 1) % w.length], seg = planRoute(a.x, a.z, b.x, b.z);
      if (!seg || !seg.length) return null;
      pts.push(a);
      for (k = 0; k < seg.length - 1; k++) pts.push({ x: seg[k].x, z: seg[k].z });
    }
    /* 모서리 다듬기 — 다듬은 점이 길을 벗어나면 원래 모서리를 그대로 쓴다 */
    var sm = [];
    for (i = 0; i < pts.length; i++){
      var pv = pts[(i + pts.length - 1) % pts.length], c = pts[i], nx = pts[(i + 1) % pts.length];
      var q1 = { x: c.x * 0.75 + pv.x * 0.25, z: c.z * 0.75 + pv.z * 0.25 }, q2 = { x: c.x * 0.75 + nx.x * 0.25, z: c.z * 0.75 + nx.z * 0.25 };
      if (navReachable(q1.x, q1.z) && navReachable(q2.x, q2.z) && navLine(q1, q2)){ sm.push(q1); sm.push(q2); } else sm.push(c);
    }
    var o = v4PolyCum(sm, true);
    if (o.len < 4) return null;
    for (var d = 0; d < o.len; d += 0.12){   // 봉선포천 위 0 · 도달 불가 0 확인
      for (i = 0; i < sm.length - 1 && o.cum[i + 1] < d; i++);
      var p = sm[i], q = sm[(i + 1) % sm.length], f = (d - o.cum[i]) / ((o.cum[i + 1] - o.cum[i]) || 1);
      if (v36InRiver(p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f)) return null;
    }
    return o;
  }
  /* 구역 추첨 → 동선 교체 (V49_LOOP 자리에 끼워 넣어 말풍선·저장·복귀 코드가 그대로 동작) */
  function v4RoutePick(){
    V4ROUTE.on = false;
    if (!MOVE_ON || !NAV.ready) return null;
    var zone = V4ROUTE.force || Movement.pickZone(), list = V4ROUTE.ways[zone].slice();
    while (list.length){
      var v = list.splice((Math.random() * list.length) | 0, 1)[0], o = v4RouteBuild(v.p);
      if (!o){ if (V4ROUTE.fail.length < 20) V4ROUTE.fail.push(v.n); continue; }
      if (Math.random() < 0.5) o = v4PolyCum(o.pts.slice().reverse(), true);
      V49_LOOP.pts = o.pts; V49_LOOP.cum = o.cum; V49_LOOP.len = o.len; V49_LOOP.lane = 0; PATH_LEN = o.len;
      V4ROUTE.on = true; V4ROUTE.zone = zone; V4ROUTE.name = v.n; V4ROUTE.hist[zone]++;
      return V4ROUTE;
    }
    v4RouteBase();
    return null;
  }
  function v4RouteBase(){   // 기본 운동장 코스로 복귀
    if (V49_LOOP.lane === 0.20 && !V4ROUTE.on) return;
    var d = S.strollDist, b = S.strollBlend, e = S.strollEver;
    V4ROUTE.on = false; V4ROUTE.zone = ''; V4ROUTE.name = ''; V49_LOOP.lane = 0.20;
    initStrollPath();
    S.strollDist = d; S.strollBlend = b; S.strollEver = e;
  }
  function v4StrollReset(){
    V4STR.join = null; V4STR.js = 0; V4STR.still = 0; V4STR.fails = 0; V4STR.act = null; V4STR.actIn = 9 + Math.random() * 7;
    V4STR.pace = null; V4STR.paceLast = ''; V4STR.still0 = true;
    var H = S.human.root.position; S.strollDist = v49LoopNearestS(H.x, H.z);
  }
  function v4LoopPt(s){
    v49LoopPos(s, _strP); v49LoopPos(s + 0.06, _strQ);
    var tx = _strQ.x - _strP.x, tz = _strQ.z - _strP.z, l = Math.hypot(tx, tz) || 1, ln = V49_LOOP.lane || 0; tx /= l; tz /= l;
    return { x: _strP.x + tz * ln, z: _strP.z - tx * ln, tx: 0, tz: 0 };
  }
  function v4JoinPt(s){
    var j = V4STR.join, i = 0; while (i < j.pts.length - 2 && j.cum[i + 1] <= s) i++;
    var a = j.pts[i], b = j.pts[i + 1], f = Math.min(1, (s - j.cum[i]) / ((j.cum[i + 1] - j.cum[i]) || 1));
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, tx: 0, tz: 0 };
  }
  function v4StrollJoin(H, skip){
    S.strollDist = v49LoopNearestS(H.x, H.z) + (skip || 0);
    var g = v4LoopPt(S.strollDist), r = planRoute(H.x, H.z, g.x, g.z);
    if (!r || !r.length) r = [{ x: g.x, z: g.z }];
    V4STR.join = v4PolyCum([{ x: H.x, z: H.z }].concat(r), false); V4STR.js = 0; V4STR.joins++;
  }
  /* 지금 따라갈 앞쪽 지점 — 사람이 가까워진 만큼만 앞으로 나아간다 */
  function v4StrollTarget(dt){
    var H = S.human.root.position, p, k;
    var hold = Movement.get('human'), moving = hold && hold.frameSpd > 0.05;
    if (!V4STR.join){
      p = v4LoopPt(S.strollDist);
      if (Math.hypot(p.x - H.x, p.z - H.z) > 0.9) v4StrollJoin(H, 0);
    }
    V4STR.still = moving ? 0 : V4STR.still + dt;
    if (V4STR.still > 1.4){   // 막힘 워치독: 길을 다시 찾고, 계속 막히면 조금 앞에서 합류
      V4STR.still = 0; V4STR.fails++; v4StrollJoin(H, V4STR.fails > 1 ? 0.8 * V4STR.fails : 0);
    } else if (moving && V4STR.fails && !V4STR.join) V4STR.fails = 0;
    if (V4STR.join){
      for (k = 0; k < 12; k++){
        p = v4JoinPt(V4STR.js);
        if (V4STR.js >= V4STR.join.len || Math.hypot(p.x - H.x, p.z - H.z) >= V4STR_AHEAD) break;
        V4STR.js = Math.min(V4STR.join.len, V4STR.js + 0.03);
      }
      if (V4STR.js < V4STR.join.len || Math.hypot(p.x - H.x, p.z - H.z) > V4STR_AHEAD) return p;
      V4STR.join = null;
    }
    for (k = 0; k < 6; k++){
      p = v4LoopPt(S.strollDist);
      if (Math.hypot(p.x - H.x, p.z - H.z) >= V4STR_AHEAD) break;
      S.strollDist += 0.02;
    }
    return p;
  }
  function v4StrLog(list, cap, o){
    var t = 0; try { t = Movement.snapshot().time; } catch (e) {}
    o.t = t; list.push(o); if (list.length > cap) list.shift();
  }
  function v4PickW(tbl, ok){   // 가중치 추첨 (ok 가 거른 나머지 안에서)
    var ks = Object.keys(tbl).filter(function(k){ return tbl[k].w > 0 && ok(k); }), sum = 0, i;
    for (i = 0; i < ks.length; i++) sum += tbl[ks[i]].w;
    var r = Math.random() * sum;
    for (i = 0; i < ks.length - 1; i++){ r -= tbl[ks[i]].w; if (r < 0) break; }
    return ks[i];
  }
  function v4PaceOk(k){   // 합류 중에는 멈춤·달리기 금지 · 달리기 클립을 못 쓰는 옷(원피스 등)은 달리기 금지
    if (V4STR.join && (k === 'pause' || k === 'jog')) return false;
    return k !== 'jog' || v4AnimCheck('Run').ok;
  }
  function v4PaceNext(){
    var k = v4PickW(V4PACE, function(n){ return n !== V4STR.paceLast && v4PaceOk(n); }), d = V4PACE[k], left = d.min + Math.random() * (d.max - d.min);
    /* 멈춤 시간은 리듬 타이머가 끝낸다 — hold 는 넉넉히 잡고 끝날 때 endActs 로 내린다 */
    if (k === 'pause' && !Movement.hold({ dur: left + 5 })){ k = 'walk'; d = V4PACE.walk; left = d.min; }
    /* warm: 서 있다가 바로 뛰면 걸음 판정(0.22초) 동안 선 자세로 미끄러지므로 처음 0.5초는 걷기 속도 */
    V4STR.pace = { name: k, left: left, warm: V4STR.still0 ? 0.5 : 0, react: k === 'pause' && Math.random() < 0.6 ? V4PACE_REACT[(Math.random() * V4PACE_REACT.length) | 0] : '' };
    V4STR.paceLast = k; V4STR.still0 = k === 'pause';
    v4StrLog(V4STR.paceLog, 40, { name: k, speed: d.spd });
  }
  function v4PaceTick(dt, gd){   // true = 멈춤 중 (경로 추종·막힘 워치독을 쉬게 한다)
    var P = V4STR.pace;
    if (P) P.left -= dt;
    if (!P || P.left <= 0 || !v4PaceOk(P.name)){
      if (P && P.name === 'pause') Movement.endActs();
      v4PaceNext(); P = V4STR.pace;
    }
    if (P.name !== 'pause'){ if (P.warm > 0) P.warm -= dt; return false; }
    var d = Movement.get('dog'), h = Movement.get('human');
    if (P.react && gd && gd.ready && d && d.frameSpd < 0.05 && h.frameSpd < 0.05){   // 둘 다 멈춘 뒤에 강아지 동작 1번
      var nm = P.react, dur = Math.min(P.left, 1.4 + Math.random() * 0.8); P.react = '';
      if (dur >= 0.9){ try { if (v4ReactPlay(gd, nm, dur)) v4StrLog(V4STR.actLog, 30, { name: nm, by: 'pause' }); } catch (eR) {} }
    }
    return true;
  }
  /* 사람 산책 걸음 — 실제 이동 속도에 Walk 배속을 맞추고, 멈추면 Idle (발 미끄럼 0) */
  function v4StrollGait(){
    var H = S.human, a = Movement.get('human');
    if (!H || !a || V4ANIM.oneshot || V36_TOOL.anim) return;
    var walk = a.gait !== 'idle';
    if (a.gait === 'run' && v4AnimCheck('Run').ok && v4WrGait(H, 'run', a.frameSpd, 0.2)) return;   // 10차 ②: 달리기 리듬 = WR_Running_4
    if (walk && v4WrGait(H, 'walk', a.frameSpd, 0.2)) return;   // 7차: 랜덤 풀 (없으면 아래 기존 걸음)
    crossFadeTo(H, walk ? 'Walk' : 'Idle', 0.25, false);
    if (walk && H.actions['Walk']) H.actions['Walk'].setEffectiveTimeScale(Math.max(0.6, Math.min(2.2, a.frameSpd * 2.04)));
  }
  function v4StrollAct(name){
    var gd = ESCORT.guest, def = V4STR_ACTS[name];
    if (!def || !MOVE_ON || !S.strolling || S.strollPaused || !gd || !gd.ready || V4STR.act) return false;
    if (V4STR.pace && V4STR.pace.name === 'pause'){ Movement.endActs(); V4STR.pace = null; }   // 10차 ②: 멈춤 중에 응가 등 → 멈춤을 접고 동작으로
    if (!Movement.hold({ dur: def.dur + 0.4, face: name === 'greet' || name === 'rest' ? 'dog' : null })) return false;
    if (!Movement.act(name, { dur: def.dur, face: name === 'greet' ? 'human' : null })){ Movement.endActs(); return false; }
    V4STR.act = { name: name, on: false };
    return true;
  }
  function v4StrollActEnd(){
    var had = V4STR.act; V4STR.act = null; V4STR.pace = null; V4STR.still0 = true;   // 10차 ②: 동작·들르기 뒤에는 새 리듬을 뽑는다
    if (!MOVE_ON) return;
    try { Movement.endActs(); } catch (e0) {}
    if (had && had.on){
      try { for (var i = V4_REACT.act.length - 1; i >= 0; i--) if (V4_REACT.act[i].d === ESCORT.guest) v4ReactEnd(V4_REACT.act[i], i); } catch (e1) {}
      if (V4ANIM.oneshot && V4ANIM.oneshot.name === 'Petting') v4AnimEndOneShot(true);
    }
  }
  function v4StrollActTick(dt, gd){
    var A = V4STR.act, d = Movement.get('dog'), h = Movement.get('human');
    if (A){
      if (!Movement.actName()){ v4StrollActEnd(); V4STR.actIn = 14 + Math.random() * 12; return; }
      if (!A.on && d && d.frameSpd < 0.05 && h.frameSpd < 0.05){   // 둘 다 멈춘 뒤에 동작 시작
        A.on = true; var def = V4STR_ACTS[A.name];
        v4StrLog(V4STR.actLog, 30, { name: A.name, by: 'act' });
        if (!(def.clip && gd.actions && gd.actions[def.clip])){ try { v4ReactPlay(gd, def.react, def.dur - 0.7); } catch (eR) {} }
      }
      return;
    }
    if (V4STR.join || !d || !h || d.gait === 'idle' || h.gait === 'idle') return;   // 합류·정지 중에는 시간을 세지 않는다
    V4STR.actIn -= dt;
    if (V4STR.actIn > 0) return;
    var nm = v4PickW(V4STR_ACTS, function(k){ return k !== V4STR.actLast; });
    if (v4StrollAct(nm)) V4STR.actLast = nm; else V4STR.actIn = 3;
  }
  /* 1단계 코어(2026-12-29) + 2·3단계: 산책 컨트롤러 — transform 은 만지지 않고 Movement 스택에 앞쪽 지점·heel 상태만 넘긴다.
     · 일시정지(detour) 중에는 동행견 heel 한 곳만 굴린다 */
  function updateStrollMv(dt){
    if (v4WalkHeld()) return;
    var gd0 = (typeof ESCORT !== 'undefined' && ESCORT.phase === 'stroll' && ESCORT.guest) ? ESCORT.guest : null;
    if (S.strollPaused){
      if (gd0 && gd0.root) Movement.heel(gd0);   // 뒤 0.36 · 왼쪽 0.28 슬롯을 basisYaw 기준으로 추종 (사람은 탭 컨트롤러가 담당)
      if (!S.tapActive) v4StrollGait();          // 도착해 작업하는 동안 제자리걸음 0
      return;
    }
    S.strollBlend = 1;   // 표시·호환용 상태값 (위치 블렌드는 Movement 가 부드럽게 합류)
    var held = !!V4STR.act || v4PaceTick(dt, gd0);   // 개성 동작 중에는 리듬 타이머 정지
    if (!held) Movement.setStroll(S.strollDist, 0, 0.0, V4STR.pace.warm > 0 ? Math.min(V4PACE.walk.spd, V4PACE[V4STR.pace.name].spd) : V4PACE[V4STR.pace.name].spd, v4StrollTarget(dt));
    else V4STR.still = 0;
    if (gd0 && gd0.root){ Movement.heel(gd0); v4StrollActTick(dt, gd0); }
    v4StrollGait();
    S.edgeDog = gd0 || null;
    // v4 QA Q14(12-28): 산책 말풍선 — 20~35초에 1회 · 표시 3.2~3.8초
    if (gd0 && gd0.ready && typeof showBubble === 'function'){
      if (S._bubT == null) S._bubT = 0;
      if (S._bubGap == null) S._bubGap = V4_BUB_GAP.next();
      S._bubT += dt;
      if (S._bubT >= S._bubGap){
        S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        var _len = V49_LOOP.len || 1, _sd = ((S.strollDist % _len) + _len) % _len;
        try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(_sd / _len), V4_BUB_GAP.dur(), 'happy'); } catch (eBubW) {}
      }
    }
  }
