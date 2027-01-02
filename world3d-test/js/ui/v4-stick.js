/* world3d-test · js/ui/v4-stick.js — 디아블로 이모탈(3)·원신(4) 프리셋용 초투명 가상 조이스틱
   · function 선언만 둡니다. v4StickInit() 은 touch.js v4WorldInit 에서 부릅니다.
   · 조작: 링을 누르거나 드래그 = 그 방향으로 바로 이동 / 가운데를 길게 누른 후 드래그 = 위치 이동 / 길게 누르기(썸) 후 드래그·두 손가락 핀치 = 크기 조절
   · 위치·크기는 프리셋(3·4)별로 localStorage 에 저장. */
'use strict';
  var V4STK = { init: 0, el: null, ring: null, thumb: null, pid: null, mode: '', t0: 0, lp: 0, x0: 0, y0: 0,
    cx: 0, cy: 0, r: 56, sx: 0, sy: 0, vx: 0, vy: 0, moving: false, cfgIdx: -1, pts: {},
    keys: {}, keyInit: 0, keyMoving: false };
  function v4StickKey(){ return 'naesaba-v4-stick-0'; }   // 카메라 스타일과 상관없이 조이스틱 자리는 하나
  function v4StickViewSize(){   // 2027-01-02: 가로 전체화면(v4-land·v4-port 회전 포함) 실제 그리는 영역 크기
    try { var ls = v4LayoutSize(); if (ls && ls.w > 0 && ls.h > 0) return ls; } catch (e) {}
    return { w: window.innerWidth || 390, h: window.innerHeight || 800 };
  }
  function v4StickClamp(){   // 회전·크기 변경 뒤에도 조이스틱이 화면 안에 남게
    var ls = v4StickViewSize(), r = Math.max(30, Math.min(120, V4STK.r || 56)), pad = 4;
    V4STK.r = r;
    if (!isFinite(V4STK.cx)) V4STK.cx = ls.w * 0.24;
    if (!isFinite(V4STK.cy)) V4STK.cy = ls.h * 0.68;
    V4STK.cx = Math.max(r + pad, Math.min(ls.w - r - pad, V4STK.cx));
    V4STK.cy = Math.max(r + pad, Math.min(ls.h - r - pad, V4STK.cy));
  }
  function v4StickLoad(idx){
    var ls = v4StickViewSize();
    var d = { x: Math.round(ls.w * 0.24), y: Math.round(ls.h * 0.68), r: 56 };   // 기본 위치를 조금 위로 (토스트 안 가리게)
    try { var j = JSON.parse(localStorage.getItem(v4StickKey(idx)) || 'null'); if (j && isFinite(j.x)){ d.x = +j.x; d.y = +j.y; } } catch (e) {}
    try { var gs = parseFloat(localStorage.getItem('naesaba-v4-stick-size')); if (isFinite(gs)) d.r = Math.max(30, Math.min(120, gs)); } catch (e2) {}   // 크기는 메뉴 설정값
    d.x = Math.max(d.r + 4, Math.min(ls.w - d.r - 4, d.x)); d.y = Math.max(d.r + 4, Math.min(ls.h - d.r - 4, d.y));
    return d;
  }
  function v4StickSave(idx, d){ try { localStorage.setItem(v4StickKey(idx), JSON.stringify({ x: Math.round(d.x), y: Math.round(d.y), r: Math.round(d.r) })); } catch (e) {} }
  function v4StickApply(){
    var e = V4STK.el; if (!e) return;
    v4StickClamp();
    var s = V4STK.r * 2;
    e.style.width = s + 'px'; e.style.height = s + 'px';
    e.style.left = Math.round(V4STK.cx - V4STK.r) + 'px'; e.style.top = Math.round(V4STK.cy - V4STK.r) + 'px';
    var tr = V4STK.r * 0.46, th = V4STK.thumb;
    if (th){ th.style.width = tr * 2 + 'px'; th.style.height = tr * 2 + 'px'; th.style.transform = 'translate(' + (V4STK.vx * V4STK.r * 0.55).toFixed(1) + 'px,' + (V4STK.vy * V4STK.r * 0.55).toFixed(1) + 'px)'; }
  }
  function v4StickModal(){
    try {
      if (typeof V4 !== 'undefined' && V4 && (V4.sheetOpen || V4.chatOpen)) return true;   // 메뉴(≡) 열려 있을 때는 조이스틱 크기 조절을 보며 할 수 있게 숨기지 않음
      if (window.V4SHARE && V4SHARE.active) return true;
      if (typeof v4FeedIsOpen === 'function' && v4FeedIsOpen()) return true;
      if (typeof V52 !== 'undefined' && V52 && V52.kennel) return true;   // 방 안에서도 조이스틱으로 걸어 나온다 (견사 들여다보기만 숨김)
      if (window.Map2dLive && Map2dLive.isOpen()) return true;
      if (document.body && (document.body.classList.contains('v4-sheet-open') || document.body.classList.contains('v4-chat-open') || document.body.classList.contains('no-ui'))) return true;
    } catch (e) {}
    return false;
  }
  /* 방향 = 조이스틱 가운데 → 손가락. 크게 벗어나도 각도는 그대로 */
  function v4StickAim(ev){
    var lim = V4STK.r * 0.85, vx = (ev.clientX - V4STK.ox) / lim, vy = (ev.clientY - V4STK.oy) / lim, m = Math.hypot(vx, vy);
    if (m > 1){ vx /= m; vy /= m; }
    V4STK.vx = vx; V4STK.vy = vy; v4StickApply();
  }
  function v4StickInit(){
    if (V4STK.init) return; V4STK.init = 1;
    var e = document.getElementById('v4stick'); if (!e) return;
    V4STK.el = e; V4STK.ring = document.getElementById('v4stick-ring'); V4STK.thumb = document.getElementById('v4stick-thumb');
    e.addEventListener('pointerdown', function(ev){
      ev.preventDefault(); ev.stopPropagation();
      try { v4AudioCtx(); } catch (eA) {}
      V4STK.pid = ev.pointerId; V4STK.x0 = ev.clientX; V4STK.y0 = ev.clientY; V4STK.t0 = performance.now();
      V4STK.mode = 'drag'; V4STK.sx = V4STK.cx; V4STK.sy = V4STK.cy; V4STK.moved = false;
      var rc = e.getBoundingClientRect(); V4STK.ox = rc.left + rc.width / 2; V4STK.oy = rc.top + rc.height / 2;
      try { e.setPointerCapture(ev.pointerId); } catch (eP) {}
      clearTimeout(V4STK.lp);
      /* 가운데 손잡이 밖을 누르면 끌 필요 없이 그 방향으로 바로 간다 */
      if (Math.hypot(ev.clientX - V4STK.ox, ev.clientY - V4STK.oy) > V4STK.r * 0.34){ V4STK.moved = true; v4StickAim(ev); return; }
      V4STK.lp = setTimeout(function(){   // 길게 누르면 = 조이스틱 자체를 옮기는 모드 (크기 조절 아님)
        if (V4STK.pid !== ev.pointerId) return;
        V4STK.mode = 'move'; V4STK.moved = true; V4STK.vx = 0; V4STK.vy = 0; v4StickApply();
        e.classList.add('adj');
      }, 500);
    });
    e.addEventListener('pointermove', function(ev){
      if (V4STK.pid !== ev.pointerId) return;
      var dx = ev.clientX - V4STK.x0, dy = ev.clientY - V4STK.y0;
      if (V4STK.mode === 'drag' && !V4STK.moved && Math.hypot(dx, dy) > 6){ V4STK.moved = true; clearTimeout(V4STK.lp); }
      if (V4STK.mode === 'move'){
        V4STK.cx = V4STK.sx + dx; V4STK.cy = V4STK.sy + dy; v4StickApply(); return;
      }
      if (V4STK.mode === 'drag' && V4STK.moved) v4StickAim(ev);
      try { ev.preventDefault(); } catch (e0) {}
    });
    function endStick(ev){
      if (V4STK.pid !== ev.pointerId) return;
      clearTimeout(V4STK.lp);
      if (V4STK.mode === 'move'){
        var d = { x: V4STK.cx, y: V4STK.cy, r: V4STK.r }; v4StickSave(V4STK.cfgIdx, d);
      }
      V4STK.pid = null; V4STK.mode = ''; V4STK.vx = 0; V4STK.vy = 0; V4STK.moved = false;
      e.classList.remove('adj'); v4StickApply();
      if (V4STK.moving){ V4STK.moving = false; v4StickStopMove(); }
    }
    e.addEventListener('pointerup', endStick); e.addEventListener('pointercancel', endStick);
    e.addEventListener('contextmenu', function(ev){ ev.preventDefault(); });
    var sl = document.getElementById('v4dStickSize');
    if (sl){
      try { var gs0 = parseFloat(localStorage.getItem('naesaba-v4-stick-size')); if (isFinite(gs0)) sl.value = Math.max(30, Math.min(120, gs0)); } catch (e3) {}
      var applySize = function(){ var v = Math.max(30, Math.min(120, parseFloat(sl.value) || 56)); V4STK.r = v; try { localStorage.setItem('naesaba-v4-stick-size', String(v)); } catch (e4) {} v4StickApply(); };
      sl.addEventListener('input', applySize); sl.addEventListener('change', applySize);
    }
    try { v4KeyInit(); } catch (eK) {}   // 2027-01-02: WASD 키보드 이동
  }
  function v4KeyTyping(e){
    var t = e && e.target; if (!t) return false;
    var tag = String(t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || !!t.isContentEditable;
  }
  function v4KeyInit(){
    if (V4STK.keyInit) return; V4STK.keyInit = 1;
    window.addEventListener('keydown', function(e){
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var c = e.code; if (c !== 'KeyW' && c !== 'KeyA' && c !== 'KeyS' && c !== 'KeyD') return;
      if (v4KeyTyping(e) || v4StickModal()) return;
      V4STK.keys[c] = true;
      try { e.preventDefault(); } catch (e0) {}
    });
    window.addEventListener('keyup', function(e){
      var c = e.code; if (c === 'KeyW' || c === 'KeyA' || c === 'KeyS' || c === 'KeyD') V4STK.keys[c] = false;
    });
    window.addEventListener('blur', function(){ V4STK.keys = {}; });
  }
  function v4KeyMoveTick(dt){
    if (!V4STK.el) return;
    var K = V4STK.keys || {}, kx = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), ky = (K.KeyS ? 1 : 0) - (K.KeyW ? 1 : 0);
    var hasK = !!(kx || ky), mag = Math.hypot(V4STK.vx, V4STK.vy), joy = mag > 0.2;
    if (joy) return;   // 조이스틱을 미는 동안은 키보드 이동을 잠시 쉰다
    if (!hasK || V4STK.el.hidden || v4StickModal() || !S.human || !S.human.root || S.tapBlock){
      if (!hasK && V4STK.keyMoving){ V4STK.keyMoving = false; v4StickStopMove(); }
      else if (V4STK.keyMoving && (V4STK.el.hidden || v4StickModal() || !S.human || !S.human.root)){ V4STK.keyMoving = false; v4StickStopMove(); }
      if (!hasK && mag <= 0.2) V4STK.lock = null;
      return;
    }
    var l = Math.hypot(kx, ky) || 1; kx /= l; ky /= l;
    if (S.strolling && !S.strollPaused && !(typeof V4DETOUR !== 'undefined' && V4DETOUR.active)){
      try {
        if (MOVE_ON) v4StrollActEnd();
        V4STR.join = null;
        V4DETOUR.active = true; V4DETOUR.kind = 'walk'; V4DETOUR.data = null; V4DETOUR.phase = 'go'; V4DETOUR.startedAt = performance.now();
        S.strollPaused = true; S.tapRoute = null; S.tapTarget = null; S.tapActive = false; V4STK.strollHold = true;
      } catch (eSp) {}
    }
    if (S.strolling && !S.strollPaused) return;
    try {
      var cam = S.camera, ct = S.controls.target;
      var th = Math.atan2(cam.position.x - ct.x, cam.position.z - ct.z);
      th = v4StickHeading(th, kx, ky, true);
      var wx = Math.cos(th) * kx + Math.sin(th) * ky;
      var wz = -Math.sin(th) * kx + Math.cos(th) * ky;
      var wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
      var H = S.human.root.position, tx = H.x + wx * 2.8, tz = H.z + wz * 2.8;
      S.tapActive = true; S.tapJoystick = true; S.tapRoute = [{ x: tx, z: tz }]; S.tapRi = 0; S.tapGoal = { x: tx, z: tz }; S.tapTarget = { x: tx, z: tz };
      S.pendingMouse = null; S.tapHumanSpd = 0.98; S.stuck = null; S.blockT = 0;
      if (MOVE_ON && window.Movement) Movement.setTap({ tx: tx, tz: tz, want: 0.98, R: COLL.R, underStroll: false, quick: true });
      if (S.mode !== 'Walk'){ S.mode = 'Walk'; try { applyMode(); } catch (e1) {} try { updateUI(); } catch (e2) {} }
      V4STK.keyMoving = true;
    } catch (eMv) {}
  }
  function v4StickStopMove(){
    try {
      if (S.tapActive && S.tapTarget && S.tapJoystick){ S.tapActive = false; S.tapTarget = null; S.tapGoal = null; S.tapRoute = null; S.tapJoystick = false; }
      if (MOVE_ON && window.Movement) Movement.endTap();
      if (V4STK.strollHold){
        V4STK.strollHold = false;
        if (S.strolling && typeof v4DetourResume === 'function'){ try { v4DetourResume(); return; } catch (eDr) {} }   // 조이스틱을 떼면 그 자리에서 다시 랜덤 산책
      }
      if (S.mode === 'Walk'){ S.mode = 'Idle'; try { applyMode(); } catch (e) {} try { updateUI(); } catch (e2) {} }
    } catch (e) {}
  }
  /* 돌려 본 화면이 저절로 돌아오는 동안에는 걷던 방향 그대로. 엄지를 바꾸거나 오른손으로 다시 돌리면 새 화면 기준 */
  function v4StickHeading(th, ax, ay, moving){
    var jx = ax == null ? V4STK.vx : ax, jy = ay == null ? V4STK.vy : ay, mv = moving == null ? V4STK.moving : moving;
    var a = Math.atan2(jx, jy), lk = V4STK.lock, drag = typeof CAMROT !== 'undefined' && CAMROT.dragging;
    if (lk && (drag || Math.abs(Math.atan2(Math.sin(a - lk.a), Math.cos(a - lk.a))) > 0.35)) lk = V4STK.lock = null;
    var roomTurn = typeof V52 !== 'undefined' && V52 && V52.camT && mv;   // 방을 드나들며 화면이 도는 동안에도 걷던 방향 그대로
    if (!lk && !drag && ((typeof CAMROT !== 'undefined' && CAMROT.back) || roomTurn)) lk = V4STK.lock = { th: V4STK.lastTh != null && mv ? V4STK.lastTh : th, a: a };
    return (V4STK.lastTh = lk ? lk.th : th);
  }
  function v4StickTick(dt){
    if (!V4STK.el) return;
    var idx = (typeof V4ZELDA !== 'undefined' && V4ZELDA) ? (V4ZELDA.preset | 0) : -1;
    var b = (typeof V4ZELDA !== 'undefined' && V4ZELDA) ? (V4ZELDA.blend || 0) : 0;
    var show = idx >= 0 && !v4StickModal();   // 모든 카메라 스타일에서 조이스틱 (견사·방 안 등 제외)
    if (!show){
      if (!V4STK.el.hidden) V4STK.el.hidden = true;
      if (V4STK.moving){ V4STK.moving = false; V4STK.vx = 0; V4STK.vy = 0; V4STK.mode = ''; V4STK.pid = null; v4StickApply(); v4StickStopMove(); }
      return;
    }
    if (V4STK.el.hidden) V4STK.el.hidden = false;
    if (V4STK.cfgIdx !== idx){
      V4STK.cfgIdx = idx; var d = v4StickLoad(idx);
      V4STK.cx = d.x; V4STK.cy = d.y; V4STK.r = d.r; V4STK.vx = 0; V4STK.vy = 0; v4StickApply();
      try { var slNow = document.getElementById('v4dStickSize'); if (slNow) slNow.value = Math.round(V4STK.r); } catch (eSl) {}
    } else {
      var lsNow = v4StickViewSize();   // 2027-01-02: 가로/세로 전환·전체화면 크기 변경 때 화면 안으로 다시 맞춤
      if (V4STK.lw !== lsNow.w || V4STK.lh !== lsNow.h){ V4STK.lw = lsNow.w; V4STK.lh = lsNow.h; v4StickApply(); }
    }
    var mag = Math.hypot(V4STK.vx, V4STK.vy);
    if (mag > 0.2 && S.strolling && !S.strollPaused && !(typeof V4DETOUR !== 'undefined' && V4DETOUR.active)){
      /* 산책 중 조이스틱을 움직이면 그때부터 유저 조작 — 잠시 산책 자동 이동을 멈추고(동행견은 heel 로 따라옴) 뗄 때 다시 산책 */
      try {
        if (MOVE_ON) v4StrollActEnd();
        V4STR.join = null;
        V4DETOUR.active = true; V4DETOUR.kind = 'walk'; V4DETOUR.data = null; V4DETOUR.phase = 'go'; V4DETOUR.startedAt = performance.now();
        S.strollPaused = true; S.tapRoute = null; S.tapTarget = null; S.tapActive = false; V4STK.strollHold = true;
      } catch (eSp) {}
    }
    if (mag > 0.2 && S.human && S.human.root && !S.tapBlock && !(S.strolling && !S.strollPaused)){
      try {
        var cam = S.camera, ct = S.controls.target;
        var th = Math.atan2(cam.position.x - ct.x, cam.position.z - ct.z);
        th = v4StickHeading(th);
        var wx = Math.cos(th) * V4STK.vx + Math.sin(th) * V4STK.vy;
        var wz = -Math.sin(th) * V4STK.vx + Math.cos(th) * V4STK.vy;
        var wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
        var H = S.human.root.position, tx = H.x + wx * 2.8, tz = H.z + wz * 2.8;   // 멀리 목표 = 뻑뻑함 줄임
        S.tapActive = true; S.tapJoystick = true; S.tapRoute = [{ x: tx, z: tz }]; S.tapRi = 0; S.tapGoal = { x: tx, z: tz }; S.tapTarget = { x: tx, z: tz };
        S.pendingMouse = null; S.tapHumanSpd = 0.98; S.stuck = null; S.blockT = 0;
        if (MOVE_ON && window.Movement) Movement.setTap({ tx: tx, tz: tz, want: 0.98, R: COLL.R, underStroll: false, quick: true });
        if (S.mode !== 'Walk'){ S.mode = 'Walk'; try { applyMode(); } catch (e1) {} try { updateUI(); } catch (e2) {} }
        V4STK.moving = true;
      } catch (eMv) {}
    } else if (V4STK.moving){
      V4STK.moving = false; v4StickStopMove();
    }
    if (mag <= 0.2) V4STK.lock = null;
  }
