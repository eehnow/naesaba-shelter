/* world3d-test · js/game/chars-cam.js — 카메라 한 벌 (2027-01-01 새로 짬 · 동숲 · 원신 · 디아블로 이모탈 · 로블록스)
   · 밖에서는 매 프레임 '스타일 + 줌 + 돌린 각도' 세 가지만으로 카메라 자리를 새로 계산합니다 (카메라 위치를 되읽지 않음).
   · 줌은 손댄 그대로 남습니다 (자동으로 되돌아가지 않음). 방·견사 안은 rooms-*.js 가 그대로 맡습니다.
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
    S.followActive = (key === 'home' && !Q.get('cam'));   // 검수용 시점(?cam= · wide/top45/detail)은 추적 해제
    CAMROT.delta = 0; CAMROT.dphi = 0; CAMROT.dragging = false; CAMROT.back = null;
    S.fitRef = d; updateCameraLimits(d);
    S.viewKey = key;
    if (key === 'home' && v4CampResetView()) return;   // 홈 시점 = 고른 카메라 스타일의 기본값
    setCameraRaw(c.target, c.theta, c.phi, d, instant);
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

  /* ---------- 4가지 스타일 ---------- */
  var CAMRIG = { zoom: 1, zoomTo: 1, wall: 1, wallTo: 1, wallV: 0, wallHold: 0, lift: 0, liftTo: 0, liftV: 0, tall: false, lastX: null, lastZ: null, lastDrag: 0 };
  var CAM_SPAN_MIN = 1.1, CAM_SPAN_MAX = 65;   // 화면 세로에 보이는 월드 높이(wu)의 최소·최대 (사람 키 0.8 · 맵 29×22)
  /* 값 조절은 여기 한 곳에서만: span = 기본 줌에서 화면 세로에 보이는 높이(작을수록 가까움) · phi = 바로 위(0°)에서 잰 각도 · fov = 화각
     spin: peek = 살짝 돌렸다 손 떼면 복귀 / free = 돌린 그대로 / none = 고정 */
  function v4CampPresets(){ return [
    { id: 'animal',  name: '포근뷰',           span: 5.5, phi: 45, fov: 30, ty: 0.40, spin: 'peek' },
    { id: 'diablo',  name: '하늘뷰', span: 9.0, phi: 38, fov: 32, ty: 0.38, spin: 'peek' },
    { id: 'roblox',  name: '자유뷰',       span: 3.8, phi: 68, fov: 70, ty: 0.55, spin: 'free', behind: true, wall: true },
    { id: 'genshin', name: '따라가기뷰',           span: 2.8, phi: 74, fov: 50, ty: 0.60, spin: 'free', behind: true, follow: true, wall: true }
  ]; }
  function v4CampInit(){
    if (V4ZELDA.campInit) return; V4ZELDA.campInit = 1;
    var id = 'animal';
    try {
      id = localStorage.getItem('naesaba-cam') || (localStorage.getItem('naesaba-v4-campreset7') === '1' ? 'roblox' : 'animal');   // 예전에 고른 값 이어받기
    } catch (e) {}
    var L = v4CampPresets(); V4ZELDA.preset = 0;
    for (var i = 0; i < L.length; i++) if (L[i].id === id) V4ZELDA.preset = i;
  }
  function v4CampPreset(){ v4CampInit(); var L = v4CampPresets(); return L[V4ZELDA.preset | 0] || L[0]; }
  function v4CamIndoor(){ return !!(typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel || V52.camT)); }
  function v4CamBaseTheta(){ return V4ZELDA.baseTheta != null ? V4ZELDA.baseTheta : camHomeTheta(); }
  function v4CamBasePhiDeg(){ return v4CampPreset().phi; }
  function v4CamBaseSpan(){
    if (!(typeof v4KbLocked === 'function' && v4KbLocked())){ var ls = v4LayoutSize(); CAMRIG.tall = (ls.w || 1) < (ls.h || 1); }   // 채팅 키보드가 떠도 줌 유지
    return v4CampPreset().span * (CAMRIG.tall ? 1.4 : 1);   // 세로 폰은 좌우가 좁아서 조금 더 멀리
  }
  function v4CamSpanDist(span){ return span / (2 * Math.tan(deg(v4CampPreset().fov) / 2)); }
  function v4CamBaseDist(){ return v4CamSpanDist(v4CamBaseSpan()); }
  function v4CamClampZoom(z){ var b = v4CamBaseSpan(); return Math.max(CAM_SPAN_MIN / b, Math.min(CAM_SPAN_MAX / b, z)); }
  function v4CamDist(){ return v4CamBaseDist() * v4CamClampZoom(CAMRIG.zoom); }
  function v4CamRigOn(){ return !!(S.human && S.human.root && S.camera && S.controls && S.followActive && S.followOn !== false && !v4CamIndoor()); }
  function v4CamPlace(){
    var p = v4CampPreset(), cam = S.camera, ct = S.controls.target, H = S.human.root.position;
    if (Math.abs(cam.fov - p.fov) > 0.01){ cam.fov = p.fov; cam.updateProjectionMatrix(); }
    var d = v4CamDist(), th = v4CamBaseTheta() + CAMROT.delta, ph = Math.max(deg(10), Math.min(deg(88), deg(p.phi) + CAMROT.dphi));
    S.controls.minDistance = 0.5; S.controls.maxDistance = 500;
    ct.set(H.x, p.ty, H.z);
    cam.position.set(ct.x + d * Math.sin(ph) * Math.sin(th), ct.y + d * Math.cos(ph), ct.z + d * Math.sin(ph) * Math.cos(th));
    cam.lookAt(ct);
  }
  /* 스타일의 처음 상태로 (스타일 바꿈 · 첫 진입 · 시점 초기화) */
  function v4CampResetView(){
    var H = S.human && S.human.root; if (!S.camera || !S.controls || !H || Q.get('cam')) return false;
    var p = v4CampPreset();
    CAMRIG.zoom = CAMRIG.zoomTo = 1; v4CamWallReset(); CAMRIG.away = false; CAMRIG.glide = null; CAMRIG.lastX = null;
    CAMROT.delta = 0; CAMROT.dphi = 0; CAMROT.vel = 0; CAMROT.tSince = 0; CAMROT.back = null; CAMROT.dragging = false; S.camDragging = false;
    v4CutStop();
    V4ZELDA.baseTheta = p.behind ? H.rotation.y + Math.PI : null;   // 원신·로블록스 = 캐릭터 등 뒤에서 시작
    if (v4CamIndoor()){ S.camera.fov = p.fov; S.camera.updateProjectionMatrix(); try { v52OnResize(); } catch (e) {} return true; }   // 방 안에서는 방 시점 그대로, 화각만 바꿈
    S.cameraTween = null; S.followActive = true;
    v4CamPlace();
    try { S.controls.update(); S.camera.updateMatrixWorld(true); } catch (eU) {}
    return true;
  }
  function v4CampSet(i){
    var L = v4CampPresets(); i = ((i % L.length) + L.length) % L.length;
    v4CampInit(); V4ZELDA.preset = i; try { localStorage.setItem('naesaba-cam', L[i].id); } catch (e) {}
    v4CampResetView(); v4ZeldaApplyBtn(); return L[i];
  }
  function v4CampPick(id){ var L = v4CampPresets(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return v4CampSet(i); }
  function v4ZeldaApplyBtn(){
    try {
      var p = v4CampPreset(), L = v4CampPresets(), n = document.getElementById('v4dCamName'), no = document.getElementById('v4dCamNo');
      if (n) n.textContent = p.name;
      if (no) no.textContent = (L.findIndex(function(x){ return x.id === p.id; }) + 1) + '/' + L.length;   // L은 새로 만든 목록이라 id로 찾아야 함(indexOf는 늘 0/4)
    } catch (e) {}
  }
  function v4ZeldaToggle(){ return true; }

  /* ---------- 줌 : 버튼·휠·두 손가락 모두 이 함수 하나 ---------- */
  function zoomBy(f){
    if (!S.controls || !S.camera) return false;
    if (v4CamIndoor()){
      var off = _zoomV.copy(S.camera.position).sub(S.controls.target), len = off.length();
      if (len < 1e-4) return false;
      off.setLength(Math.max(S.controls.minDistance, Math.min(S.controls.maxDistance, len * f)));
      S.camera.position.copy(S.controls.target).add(off);
      S.controls.update();
      return true;
    }
    if (V4CUT.active) v4CutHandToUser();
    CAMRIG.zoomTo = v4CamClampZoom(CAMRIG.zoomTo * f);
    return true;
  }
  function initControls(){
    S.controls = new THREE.OrbitControls(S.camera, S.renderer.domElement);
    /* OrbitControls 는 '바라보는 점'만 담는 그릇 — 회전·줌·팬은 아래 initCamRot 한 곳에서만 */
    S.controls.enableDamping = false;
    S.controls.enablePan = false;
    S.controls.enableRotate = false;
    S.controls.enableZoom = false;
    S.controls.minPolarAngle = deg(FREE_PITCH_MIN);
    S.controls.maxPolarAngle = deg(FREE_PITCH_MAX);
    applyRotLock();
    initCamRot();
    try {
      window.addEventListener('wheel', function(e){
        if (!S.renderer || e.target !== S.renderer.domElement) return;
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var d = Number(e.deltaY) || 0;
        if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= 400;
        d = Math.max(-120, Math.min(120, d));
        if (V4CUT.active) v4CutHandToUser(); else v4CutUserTouched();
        zoomBy(Math.exp(d * (e.ctrlKey ? 0.006 : 0.0018)));
      }, { passive: false, capture: true });
    } catch (eW) {}
  }
  function applyRotLock(){
    var b = document.getElementById('btn-rotlock');
    if (b){ b.classList.toggle('on', ROTLOCK.on); b.setAttribute('aria-pressed', ROTLOCK.on ? 'true' : 'false'); b.textContent = ROTLOCK.on ? '회전 잠금' : '자유 시점'; }
  }
  function setRotLock(on){ ROTLOCK.on = !!on; applyRotLock(); return ROTLOCK.on; }
  function toggleRotLock(){ return setRotLock(!ROTLOCK.on); }
  function applyFreeCam(){ FREE.on = false; return false; }   // 따로 있던 '자유 시점' 모드는 없앰 — 로블록스 스타일이 자유 회전
  function toggleFreeCam(){ v4CampPick('roblox'); return false; }
  function camHomeTheta(){ return getCamAngles('home').theta; }
  function fullFitDist(){
    // 보호소 전체(맵 경계 W/2·D/2 + 여유)가 홈 틸트·기본 각도에서 한 화면에 들어오는 거리
    var t = new THREE.Vector3(0, 0.25, 0.20);
    return fitDistRaw(t, camHomeTheta(), deg(CAM_VIEW_PHI), 1.06);
  }

  /* ---------- 회전 ---------- */
  function applyCamRot(delta, dphi){
    var ctl = S.controls, cam = S.camera; if (!ctl || !cam) return;
    if (!v4CamIndoor()){ if (v4CamRigOn()) v4CamPlace(); return; }
    var t = ctl.target;
    var dx = cam.position.x - t.x, dy = cam.position.y - t.y, dz = cam.position.z - t.z;
    var r = Math.sqrt(dx * dx + dy * dy + dz * dz); if (r < 1e-5) return;
    var th = V52.camTheta + delta, ph = deg(V52.camPhi) + (dphi || 0);
    cam.position.set(t.x + r * Math.sin(ph) * Math.sin(th), t.y + r * Math.cos(ph), t.z + r * Math.sin(ph) * Math.cos(th));
    cam.lookAt(t);
  }
  /* 손 뗀 뒤 복귀: 동숲·디아블로 = 2초 뒤 2.5초 동안 끈끈하게 / 방·견사 안 = 8초 뒤 천천히 / 원신·로블록스 = 돌린 그대로 */
  function updateCamRubber(dt){
    if (CAMROT.dragging || (typeof V52 !== 'undefined' && V52.camT)) return;
    var indoor = v4CamIndoor();
    if (!indoor && v4CampPreset().spin !== 'peek'){ CAMROT.back = null; return; }
    if (!CAMROT.delta && !CAMROT.dphi){ CAMROT.back = null; return; }
    var rdt = Math.max(0, Math.min(0.1, dt || 0.033));
    CAMROT.tSince = (CAMROT.tSince || 0) + rdt;
    if (indoor && CAMROT.tSince < 8) return;
    if (!indoor && CAMROT.tSince < 2){ CAMROT.back = null; return; }   // 손을 떼도 2초는 돌려 본 화면 그대로
    CAMROT.delta -= Math.round(CAMROT.delta / (Math.PI * 2)) * Math.PI * 2;
    if (indoor){ var k = Math.exp(-rdt * 0.9); CAMROT.delta *= k; CAMROT.dphi *= k; }
    else {   // 그 다음 2.5초 동안 끈끈하게 — 아주 천천히 출발해 살며시 제자리
      var b = CAMROT.back || (CAMROT.back = { d: CAMROT.delta, p: CAMROT.dphi, t: 0,
        dur: 2.5 + Math.max(0, Math.abs(CAMROT.delta) - deg(35)) / deg(145) });   // 많이 돌렸으면 조금 더 길게 (반 바퀴 = 3.5초)
      b.t = Math.min(1, b.t + rdt / b.dur);
      var e = 1 - b.t * b.t * b.t * (b.t * (b.t * 6 - 15) + 10);
      CAMROT.delta = b.d * e; CAMROT.dphi = b.p * e;
    }
    if (Math.abs(CAMROT.delta) < 0.004) CAMROT.delta = 0;
    if (Math.abs(CAMROT.dphi) < 0.004) CAMROT.dphi = 0;
    applyCamRot(CAMROT.delta, CAMROT.dphi);
  }
  /* 원신: 걸어가면 카메라가 천천히 등 뒤로. 조이스틱은 화면 기준이라, 옆·뒤로 밀 때는 돌리지 않는다 (빙글빙글 방지) */
  /* 방·견사 시점(똥 치우기 등)에서 돌아올 때 툭 튀지 않고 1.2초 미끄러져 온다 */
  function v4CamGlide(dt){
    var g = CAMRIG.glide; if (!g) return;
    g.t = Math.min(1, g.t + Math.max(0, Math.min(0.05, dt || 0.033)) / 1.2);
    var e = g.t * g.t * (3 - 2 * g.t), cam = S.camera, ct = S.controls.target;
    cam.position.lerpVectors(g.pos, cam.position.clone(), e); ct.lerpVectors(g.tgt, ct.clone(), e); cam.lookAt(ct);
    if (g.t >= 1) CAMRIG.glide = null;
  }
  function v4CamFollowHeading(dt){
    var H = S.human.root.position, lx = CAMRIG.lastX, lz = CAMRIG.lastZ; CAMRIG.lastX = H.x; CAMRIG.lastZ = H.z;
    if (lx == null || !(dt > 0) || V4ZELDA.baseTheta == null) return;
    var dx = H.x - lx, dz = H.z - lz, m = Math.hypot(dx, dz);
    if (m < 0.1 * dt || m > 0.5) return;   // 서 있음 · 순간이동
    if (CAMROT.dragging || performance.now() - CAMRIG.lastDrag < 1500) return;
    var stick = typeof V4STK !== 'undefined' && V4STK.moving;
    var diff = Math.atan2(dx, dz) + Math.PI - (v4CamBaseTheta() + CAMROT.delta);
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (stick || Math.abs(diff) > deg(150)) return;   // 조이스틱은 화면 기준 — 카메라가 따라 돌면 시계바늘처럼 빙글 돈다
    V4ZELDA.baseTheta += diff * (1 - Math.exp(-dt * 1.5));
  }
  /* 한 손가락 끌기 = 돌리기 · 두 손가락 = 줌. 같은 곳에서 처리해 서로 부딪히지 않는다 */
  function initCamRot(){
    var el = S.renderer.domElement, pts = {}, gap0 = 0;
    function count(){ return Object.keys(pts).length; }
    function gap(){ var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    el.addEventListener('pointerdown', function(e){
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (OP && OP.drag) return;   // 소품을 끄는 중에만 카메라 손대지 않음 (소품 위에서 시작한 쓸기도 화면 돌리기)
      if (e.isPrimary) pts = {};   // 놓친 손가락 기록 청소
      pts[e.pointerId] = v4LocalPt(e.clientX, e.clientY);
      CAMRIG.lastDrag = performance.now(); CAMROT.dragging = false; S.camDragging = false; CAMROT.tSince = 0;
      if (count() === 1){
        CAMROT.pid = e.pointerId; CAMROT.x0 = pts[e.pointerId].x; CAMROT.y0 = pts[e.pointerId].y;
        CAMROT.baseDelta = CAMROT.delta; CAMROT.baseDphi = CAMROT.dphi;
        if (V4CUT.active && !v4ShareBusy()) v4CutUserRelease();
      } else {
        CAMROT.pid = null; gap0 = count() === 2 ? gap() : 0;
        if (V4CUT.active) v4CutHandToUser(); else v4CutUserTouched();
      }
    });
    el.addEventListener('pointermove', function(e){
      if (!pts[e.pointerId]) return;
      if (OP && (OP.drag || (OP.on && OP.pressKey))) return;
      var q = pts[e.pointerId] = v4LocalPt(e.clientX, e.clientY);
      if (count() >= 2){
        var g = gap();
        if (gap0 > 8 && g > 8){ zoomBy(gap0 / g); CAMRIG.zoom = CAMRIG.zoomTo; }
        gap0 = g; return;
      }
      if (CAMROT.pid !== e.pointerId) return;
      if (V52.camT){ CAMROT.x0 = q.x; CAMROT.y0 = q.y; CAMROT.baseDelta = CAMROT.delta; CAMROT.baseDphi = CAMROT.dphi; return; }
      var dx = q.x - CAMROT.x0, dy = q.y - CAMROT.y0;
      if (!CAMROT.dragging){
        if (Math.hypot(dx, dy) <= 5) return;
        CAMROT.dragging = true; S.camDragging = true; S.cameraTween = null;
        /* 벽 때문에 올려다보던 각도는 손이 이어받는다 — 끄는 동안 벽이 손가락과 싸우지 않게 */
        if (!v4CamIndoor()){ CAMROT.baseDphi -= CAMRIG.lift; CAMRIG.lift = CAMRIG.liftTo = CAMRIG.liftV = 0; }
      }
      CAMRIG.lastDrag = performance.now(); CAMROT.tSince = 0;
      var indoor = v4CamIndoor(), p = v4CampPreset();
      if (!indoor && p.spin === 'none') return;
      var nd = CAMROT.baseDelta - dx * CAM_ROT_K;
      if (!indoor && p.spin === 'peek'){ CAMROT.delta = nd; CAMROT.dphi = Math.max(-Math.min(deg(35), deg(p.phi - 10)), Math.min(deg(35), CAMROT.baseDphi - dy * CAM_ROT_K)); }   // 동숲: 위아래도 좌우만큼 (±35도)
      else {
        var base = indoor ? deg(V52.camPhi) : deg(p.phi);
        var lo = indoor ? deg(FREE_PITCH_MIN) : deg(10), hi = indoor ? deg(FREE_PITCH_MAX) : deg(88);
        CAMROT.delta = nd;
        CAMROT.dphi = Math.max(lo, Math.min(hi, base + CAMROT.baseDphi - dy * CAM_ROT_K)) - base;   // 위아래도 좌우와 같은 손맛
      }
      applyCamRot(CAMROT.delta, CAMROT.dphi);
      try { e.preventDefault(); } catch (err) {}
    }, { passive: false });
    function up(e){
      if (!pts[e.pointerId]) return;
      delete pts[e.pointerId]; gap0 = 0;
      if (CAMROT.pid === e.pointerId || !count()){ CAMROT.pid = null; CAMROT.dragging = false; S.camDragging = false; CAMROT.tSince = 0; }
    }
    window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    window.addEventListener('blur', function(){ pts = {}; gap0 = 0; CAMROT.pid = null; CAMROT.dragging = false; S.camDragging = false; });
  }
  function v4CamMinDist(){
    /* 방·견사 안 최대 줌인: 사람 전신이 화면 세로 약 86% 안에 */
    try {
      var h = (typeof HUMAN_H === 'number' && HUMAN_H > 0) ? HUMAN_H : 0.8;
      return Math.max(0.9, h / (2 * Math.tan(deg(S.camera.fov || 9) / 2) * 0.86));
    } catch (e) { return 1.35; }
  }
  function updateCameraLimits(fit){
    if (!S.controls) return;
    S.controls.minDistance = v4CamMinDist();
    S.controls.maxDistance = Math.max(500, (fit || 0) * 2);
    try { S.fullFit = fullFitDist(); } catch (e) {}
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
    if (V4CUT.active && v4CamRigOn() && CAMRIG.wall > 0.999 && CAMRIG.lift < 0.001){   // 지금 보이는 거리를 그대로 사용자 줌으로
      var dn = v4CamDist(), cur0 = S.camera.position.distanceTo(S.controls.target);
      if (dn > 0 && cur0 > 0) CAMRIG.zoom = CAMRIG.zoomTo = v4CamClampZoom(CAMRIG.zoom * cur0 / dn);
    }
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
    if (S.camDragging || (typeof OP !== 'undefined' && OP && OP.drag)) return false;
    if (typeof Q !== 'undefined' && Q.get && Q.get('cam')) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    var strong = kind !== 'light';
    var pn = performance.now();
    if (V4CUT.active){
      if (!strong) return false;
      var curA = S.camera.position.distanceTo(S.controls.target);
      if (!(curA > 0.01)) return false;
      if (V4CUT.phase === 'out'){
        var fitA = v4CamIndoor() ? curA : v4CamBaseDist();
        var toA = Math.max((S.controls.minDistance || 0.5), Math.min((S.controls.maxDistance || 80), Math.min(curA * 0.98, fitA * 0.70)));
        V4CUT.phase = 'in'; V4CUT.t = 0; V4CUT.from = curA; V4CUT.to = toA; V4CUT.fromOut = curA;
      } else if (V4CUT.phase === 'hold'){ V4CUT.t = 0; }
      V4CUT.holdT = 15.0; V4CUT.coolUntil = pn + 15000;
      return true;
    }
    if (kind !== 'feed' && pn - (V4CUT.lastUser || 0) < 1800) return false;
    if (kind !== 'feed' && kind !== 'bond' && pn < (V4CUT.coolUntil || 0)) return false;
    var cur = S.camera.position.distanceTo(S.controls.target);
    if (!(cur > 0.01)) return false;
    var fit = v4CamIndoor() ? cur : v4CamBaseDist();
    var factor = kind === 'feed' ? 0.50 : kind === 'bond' ? 0.50 : (strong ? 0.50 : 0.75);
    var want = Math.min(cur * 0.98, fit * factor);
    var lo = (S.controls.minDistance || 0.5), hi = (S.controls.maxDistance || 80);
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
      if (V4CUT.t >= V4CUT.holdT){ V4CUT.phase = 'out'; V4CUT.t = 0; V4CUT.fromOut = V4CUT.to; }   // 지금 화면의 거리에서 출발
    } else {
      var u2 = Math.min(1, V4CUT.t / V4CUT.durOut); var e = u2 * u2 * (3 - 2 * u2);
      var back = v4CamRigOn() ? cur : V4CUT.from;   // 밖에서는 지금 스타일의 거리로, 실내는 시작한 거리로
      want = V4CUT.fromOut + (back - V4CUT.fromOut) * e;
      if (V4CUT.t >= V4CUT.durOut){ want = back; v4CutStop(); }
    }
    var lo = S.controls.minDistance || 0.5, hi = S.controls.maxDistance || 80;
    _cutV.setLength(Math.max(lo, Math.min(hi, want)));
    cam.position.copy(ct).add(_cutV);
  }

  /* ---------- 벽 가림 ---------- */
  /* 원신·로블록스: 판넬 벽·창고·건물처럼 속이 안 보이는 것만 카메라를 움직인다. 울타리·견사 철창·바깥 견사·강·가구는 무시 (어지럼 방지)
     벽 높이(wu): 판넬 방 1.15 · 큰 방 1.2 · 파란 창고 1.0. 0 = 가리지 않음 */
  function v4CamSolidH(tag){
    tag = String(tag || '');
    if (tag === 'bigroom') return 1.2;
    if (tag === 'blueshed') return 1.0;
    return /^(office|wc|cat|kkomul|jjokomi|mungkeu|sink)$|^wh /.test(tag) ? 1.15 : 0;
  }
  var CAM_AIM_Y = 0.4, CAM_NEAR = 1.8, CAM_TOP_PHI = 18;
  function v4CamWallClamp(dt){
    try {
      if (!v4CampPreset().wall || !v4CamRigOn()){ v4CamWallReset(); return; }
      if (typeof COLL === 'undefined' || !COLL.segs) return;
      var ct = S.controls.target, cam = S.camera;
      var off = _zoomV.copy(cam.position).sub(ct), len = off.length();
      if (len < 1e-4) return;
      var full = v4CamDist(), ph0 = Math.acos(Math.max(-1, Math.min(1, off.y / len))), th = Math.atan2(off.x, off.z);
      var reach = full * Math.sin(ph0), sx = Math.sin(th), sz = Math.cos(th);
      var step = Math.max(0, Math.min(0.05, dt || 0.033));
      if (CAMROT.dragging){ CAMRIG.wallV = CAMRIG.liftV = 0; CAMRIG.wallHold = 0; }   // 손으로 돌리는 동안엔 그대로 — 벽은 손 뗀 뒤에
      else {
        var near = reach, high = 0, i, seg;
        for (i = 0; i < COLL.segs.length; i++){
          seg = COLL.segs[i]; var wallH = v4CamSolidH(seg.tag); if (!wallH) continue;
          var ex = seg.bx - seg.ax, ez = seg.bz - seg.az, den = sx * ez - sz * ex;
          if (Math.abs(den) < 1e-9) continue;
          var h = ((seg.ax - ct.x) * ez - (seg.az - ct.z) * ex) / den;   // 캐릭터에서 벽까지 가로 거리
          if (h <= 0.02 || h >= near) continue;
          var u = ((seg.ax - ct.x) * sz - (seg.az - ct.z) * sx) / den;
          if (u < 0 || u > 1) continue;
          if (CAM_AIM_Y + h / Math.tan(ph0) > wallH) continue;   // 벽 너머로 보이면 가림 아님
          near = h; high = wallH;
        }
        /* 먼저 앞으로 당기고, 벽이 아주 가까우면 가까이 붙는 대신 위에서 내려다본다 */
        var to = 1, lift = 0;
        if (high){
          var d = (near - 0.12) / Math.sin(ph0), dmin = Math.min(full, CAM_NEAR);
          if (d < dmin){ d = dmin; lift = Math.max(0, ph0 - Math.max(deg(CAM_TOP_PHI), Math.atan(near / (high - CAM_AIM_Y)))); }
          to = Math.min(1, d / full);
        }
        /* 가릴 땐 바로 목표를 잡고, 풀릴 땐 0.8초 트인 뒤에 — 들락날락 방지 */
        if (to < CAMRIG.wallTo - 0.002 || lift > CAMRIG.liftTo + 0.01){ CAMRIG.wallTo = Math.min(to, CAMRIG.wallTo); CAMRIG.liftTo = Math.max(lift, CAMRIG.liftTo); CAMRIG.wallHold = 0; }
        else if (to > CAMRIG.wallTo + 0.002 || lift < CAMRIG.liftTo - 0.01){ CAMRIG.wallHold += step; if (CAMRIG.wallHold > 0.8){ CAMRIG.wallTo = to; CAMRIG.liftTo = lift; } }
        else CAMRIG.wallHold = 0;
        /* 천천히 출발해 천천히 멈추는 한 번의 움직임 */
        var w = (CAMRIG.wallTo < CAMRIG.wall || CAMRIG.liftTo > CAMRIG.lift) ? 3.2 : 2.2;
        CAMRIG.wallV += (w * w * (CAMRIG.wallTo - CAMRIG.wall) - 2 * w * CAMRIG.wallV) * step;
        CAMRIG.wall = Math.min(1, CAMRIG.wall + CAMRIG.wallV * step);
        CAMRIG.liftV += (w * w * (CAMRIG.liftTo - CAMRIG.lift) - 2 * w * CAMRIG.liftV) * step;
        CAMRIG.lift = Math.max(0, CAMRIG.lift + CAMRIG.liftV * step);
      }
      /* 벽이 없으면 거리는 안 건드림 (돌아오는 미끄럼 유지) */
      var want = CAMRIG.wall < 0.999 ? Math.min(len, full * CAMRIG.wall) : len, ph = Math.max(Math.min(ph0, deg(CAM_TOP_PHI)), ph0 - CAMRIG.lift);
      if (want > len - 1e-4 && ph > ph0 - 1e-4) return;
      cam.position.set(ct.x + want * Math.sin(ph) * sx, ct.y + want * Math.cos(ph), ct.z + want * Math.sin(ph) * sz);
      cam.lookAt(ct);
    } catch (e) {}
  }
  function v4CamWallReset(){ CAMRIG.wall = CAMRIG.wallTo = 1; CAMRIG.wallV = CAMRIG.wallHold = CAMRIG.lift = CAMRIG.liftTo = CAMRIG.liftV = 0; }

  /* ---------- 카메라 단일 프레임: 모든 카메라 이동을 이 한 곳에서 순서대로 ---------- */
  function v4CameraFrame(dt){
    if (!V4ZELDA.inited && S.human && S.controls){ V4ZELDA.inited = true; try { v4CampResetView(); } catch (eInit) {} }
    try { updateCamRubber(dt); } catch (e1) {}
    try { if (typeof v4StickTick === 'function') v4StickTick(dt); } catch (eStk) {}
    try { if (typeof v4KeyMoveTick === 'function') v4KeyMoveTick(dt); } catch (eKy) {}
    var tw = S.cameraTween;
    if (tw){
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      var e = 1 - Math.pow(1 - tw.t, 3);
      S.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
      S.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
      if (tw.t >= 1) S.cameraTween = null;
    } else if (v4CamRigOn()){
      try {
        CAMRIG.zoom += (CAMRIG.zoomTo - CAMRIG.zoom) * (1 - Math.exp(-Math.max(0, Math.min(0.05, dt || 0.033)) * 12));
        if (v4CampPreset().follow) v4CamFollowHeading(dt);
        if (CAMRIG.away){ CAMRIG.away = false; CAMRIG.glide = { t: 0, pos: S.camera.position.clone(), tgt: S.controls.target.clone() }; }
        v4CamPlace(); v4CamGlide(dt);
      } catch (e2) {}
    } else if (S.controls && v4CamIndoor() && !S.camDragging){
      try { S.controls.minDistance = v4CamMinDist(); } catch (eMd) {}
    }
    if (v4CamIndoor()){ CAMRIG.away = true; CAMRIG.glide = null; }
    try { v4CutTick(dt); } catch (e4) {}
    try { S.controls.update(); } catch (e6) {}
    try { v4CamWallClamp(dt); } catch (eCl) {}
    try { S.camera.updateMatrixWorld(true); S.camera.matrixWorldInverse.copy(S.camera.matrixWorld).invert(); } catch (e7) {}
    try { if (typeof v4SeeThroughTick === 'function') v4SeeThroughTick(dt); } catch (e8) {}   // 가리는 나무·창살·작은 물건 비치게
  }
