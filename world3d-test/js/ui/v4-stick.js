/* world3d-test · js/ui/v4-stick.js — 디아블로 이모탈(3)·원신(4) 프리셋용 초투명 가상 조이스틱
   · function 선언만 둡니다. v4StickInit() 은 touch.js v4WorldInit 에서 부릅니다.
   · 조작: 안쪽 드래그 = 캐릭터 이동 / 길게 누르기(링) 후 드래그 = 위치 이동 / 길게 누르기(썸) 후 드래그·두 손가락 핀치 = 크기 조절
   · 위치·크기는 프리셋(3·4)별로 localStorage 에 저장. */
'use strict';
  var V4STK = { init: 0, el: null, ring: null, thumb: null, pid: null, mode: '', t0: 0, lp: 0, x0: 0, y0: 0,
    cx: 0, cy: 0, r: 56, sx: 0, sy: 0, vx: 0, vy: 0, moving: false, cfgIdx: -1, pts: {} };
  function v4StickKey(idx){ return 'naesaba-v4-stick-' + (idx | 0); }
  function v4StickLoad(idx){
    var d = { x: Math.round((window.innerWidth || 390) * 0.24), y: Math.round((window.innerHeight || 800) * 0.78), r: 56 };
    try { var j = JSON.parse(localStorage.getItem(v4StickKey(idx)) || 'null'); if (j && isFinite(j.r)){ d.x = +j.x; d.y = +j.y; d.r = Math.max(30, Math.min(120, +j.r)); } } catch (e) {}
    return d;
  }
  function v4StickSave(idx, d){ try { localStorage.setItem(v4StickKey(idx), JSON.stringify({ x: Math.round(d.x), y: Math.round(d.y), r: Math.round(d.r) })); } catch (e) {} }
  function v4StickApply(){
    var e = V4STK.el; if (!e) return;
    var s = V4STK.r * 2;
    e.style.width = s + 'px'; e.style.height = s + 'px';
    e.style.left = Math.round(V4STK.cx - V4STK.r) + 'px'; e.style.top = Math.round(V4STK.cy - V4STK.r) + 'px';
    var tr = V4STK.r * 0.46, th = V4STK.thumb;
    if (th){ th.style.width = tr * 2 + 'px'; th.style.height = tr * 2 + 'px'; th.style.transform = 'translate(' + (V4STK.vx * V4STK.r * 0.55).toFixed(1) + 'px,' + (V4STK.vy * V4STK.r * 0.55).toFixed(1) + 'px)'; }
  }
  function v4StickModal(){
    try {
      if (typeof V4 !== 'undefined' && V4 && (V4.sheetOpen || V4.chatOpen || V4.drawerOpen)) return true;
      if (window.V4SHARE && V4SHARE.active) return true;
      if (typeof v4FeedIsOpen === 'function' && v4FeedIsOpen()) return true;
      if (typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel)) return true;
      if (window.Map2dLive && Map2dLive.isOpen()) return true;
      if (document.body && (document.body.classList.contains('v4-sheet-open') || document.body.classList.contains('v4-chat-open') || document.body.classList.contains('no-ui'))) return true;
    } catch (e) {}
    return false;
  }
  function v4StickInit(){
    if (V4STK.init) return; V4STK.init = 1;
    var e = document.getElementById('v4stick'); if (!e) return;
    V4STK.el = e; V4STK.ring = document.getElementById('v4stick-ring'); V4STK.thumb = document.getElementById('v4stick-thumb');
    e.addEventListener('pointerdown', function(ev){
      ev.preventDefault(); ev.stopPropagation();
      try { v4AudioCtx(); } catch (eA) {}
      var rect = e.getBoundingClientRect(), cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      var d = Math.hypot(ev.clientX - cx, ev.clientY - cy), nearThumb = d <= V4STK.r * 0.46 + 6;
      V4STK.pid = ev.pointerId; V4STK.x0 = ev.clientX; V4STK.y0 = ev.clientY; V4STK.t0 = performance.now();
      V4STK.mode = 'drag'; V4STK.sx = V4STK.cx; V4STK.sy = V4STK.cy; V4STK.sr = V4STK.r; V4STK.nearThumb = nearThumb; V4STK.moved = false;
      try { e.setPointerCapture(ev.pointerId); } catch (eP) {}
      clearTimeout(V4STK.lp);
      V4STK.lp = setTimeout(function(){
        if (V4STK.pid !== ev.pointerId || V4STK.moved) return;
        V4STK.mode = nearThumb ? 'size' : 'move'; V4STK.vx = 0; V4STK.vy = 0; v4StickApply();
        e.classList.add('adj');
      }, 380);
    });
    e.addEventListener('pointermove', function(ev){
      if (V4STK.pid !== ev.pointerId) return;
      var dx = ev.clientX - V4STK.x0, dy = ev.clientY - V4STK.y0;
      if (!V4STK.moved && Math.hypot(dx, dy) > 8){ V4STK.moved = true; clearTimeout(V4STK.lp); }
      if (V4STK.mode === 'move'){
        V4STK.cx = V4STK.sx + dx; V4STK.cy = V4STK.sy + dy; v4StickApply(); return;
      }
      if (V4STK.mode === 'size'){
        V4STK.r = Math.max(30, Math.min(120, V4STK.sr - dy * 0.5)); v4StickApply(); return;
      }
      if (V4STK.mode === 'drag' && V4STK.moved){
        var lim = V4STK.r * 0.85;
        V4STK.vx = Math.max(-1, Math.min(1, dx / lim)); V4STK.vy = Math.max(-1, Math.min(1, dy / lim));
        v4StickApply();
      }
      try { ev.preventDefault(); } catch (e0) {}
    });
    function endStick(ev){
      if (V4STK.pid !== ev.pointerId) return;
      clearTimeout(V4STK.lp);
      if (V4STK.mode === 'move' || V4STK.mode === 'size'){
        var d = { x: V4STK.cx, y: V4STK.cy, r: V4STK.r }; v4StickSave(V4STK.cfgIdx, d);
      }
      V4STK.pid = null; V4STK.mode = ''; V4STK.vx = 0; V4STK.vy = 0; V4STK.moved = false;
      e.classList.remove('adj'); v4StickApply();
      if (V4STK.moving){ V4STK.moving = false; v4StickStopMove(); }
    }
    e.addEventListener('pointerup', endStick); e.addEventListener('pointercancel', endStick);
    /* 두 손가락 핀치 = 크기 조절 */
    e.addEventListener('touchstart', function(ev){ if (ev.touches && ev.touches.length === 2){ ev.preventDefault(); V4STK.pinch = Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY); V4STK.pinchR = V4STK.r; clearTimeout(V4STK.lp); V4STK.pid = null; V4STK.mode = ''; } }, { passive: false });
    e.addEventListener('touchmove', function(ev){
      if (ev.touches && ev.touches.length === 2 && V4STK.pinch){ ev.preventDefault(); var dd = Math.hypot(ev.touches[0].clientX - ev.touches[1].clientX, ev.touches[0].clientY - ev.touches[1].clientY); V4STK.r = Math.max(30, Math.min(120, V4STK.pinchR * dd / (V4STK.pinch || 1))); v4StickApply(); }
    }, { passive: false });
    e.addEventListener('touchend', function(ev){
      if (ev.touches && ev.touches.length < 2 && V4STK.pinch){ V4STK.pinch = 0; v4StickSave(V4STK.cfgIdx, { x: V4STK.cx, y: V4STK.cy, r: V4STK.r }); V4STK.vx = 0; V4STK.vy = 0; V4STK.moving = false; v4StickStopMove(); v4StickApply(); }
    });
  }
  function v4StickStopMove(){
    try {
      if (S.tapActive && S.tapTarget && S.tapJoystick){ S.tapActive = false; S.tapTarget = null; S.tapGoal = null; S.tapRoute = null; S.tapJoystick = false; }
      if (MOVE_ON && window.Movement) Movement.endTap();
      if (S.mode === 'Walk'){ S.mode = 'Idle'; try { applyMode(); } catch (e) {} try { updateUI(); } catch (e2) {} }
    } catch (e) {}
  }
  function v4StickTick(dt){
    if (!V4STK.el) return;
    var idx = (typeof V4ZELDA !== 'undefined' && V4ZELDA) ? (V4ZELDA.preset | 0) : -1;
    var b = (typeof V4ZELDA !== 'undefined' && V4ZELDA) ? (V4ZELDA.blend || 0) : 0;
    var show = (idx >= 0 && idx <= 2) && !v4StickModal();   // 1 마을·2 이모탈·3 원신 모두 조이스틱 (견사·방 안 등 제외)
    if (!show){
      if (!V4STK.el.hidden) V4STK.el.hidden = true;
      if (V4STK.moving){ V4STK.moving = false; V4STK.vx = 0; V4STK.vy = 0; V4STK.mode = ''; V4STK.pid = null; v4StickApply(); v4StickStopMove(); }
      return;
    }
    if (V4STK.el.hidden) V4STK.el.hidden = false;
    if (V4STK.cfgIdx !== idx){
      V4STK.cfgIdx = idx; var d = v4StickLoad(idx);
      V4STK.cx = d.x; V4STK.cy = d.y; V4STK.r = d.r; V4STK.vx = 0; V4STK.vy = 0; v4StickApply();
    }
    var mag = Math.hypot(V4STK.vx, V4STK.vy);
    if (mag > 0.2 && S.human && S.human.root && !S.strolling && !S.tapBlock){
      try {
        var cam = S.camera, ct = S.controls.target;
        var th = Math.atan2(cam.position.x - ct.x, cam.position.z - ct.z);
        var wx = Math.cos(th) * V4STK.vx + Math.sin(th) * V4STK.vy;
        var wz = -Math.sin(th) * V4STK.vx + Math.cos(th) * V4STK.vy;
        var wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
        var H = S.human.root.position, tx = H.x + wx * 2.8, tz = H.z + wz * 2.8;   // 멀리 목표 = 뻑뻑함 줄임
        S.tapActive = true; S.tapJoystick = true; S.tapRoute = [{ x: tx, z: tz }]; S.tapRi = 0; S.tapGoal = { x: tx, z: tz }; S.tapTarget = { x: tx, z: tz };
        S.tapHumanSpd = 0.98; S.stuck = null; S.blockT = 0;
        if (MOVE_ON && window.Movement) Movement.setTap({ tx: tx, tz: tz, want: 0.98, R: COLL.R, underStroll: false });
        if (S.mode !== 'Walk'){ S.mode = 'Walk'; try { applyMode(); } catch (e1) {} try { updateUI(); } catch (e2) {} }
        V4STK.moving = true;
      } catch (eMv) {}
    } else if (V4STK.moving){
      V4STK.moving = false; v4StickStopMove();
    }
  }
