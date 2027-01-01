/* world3d · js/ui/hud.js — 배경음·상단 표시·말풍선
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function initBgm(){
    try { localStorage.removeItem('naesaba-v4-world-bgm'); } catch (e) {}
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (eAs) {}   // 아이폰 무음 스위치에서도 음악 재생
    /* 음악 켜짐/꺼짐: 앱을 완전히 종료했다 새로 실행할 때만 켜짐. 새로고침·복귀·화면잠금 등은 사용자가 끈 상태 유지.
       sessionStorage 는 탭/앱 세션 동안만 남아 새로고침으로 지워지지 않고, 앱을 완전히 닫으면 지워진다. */
    var freshBgm = true, savedBgm = null;
    try {
      var nowB0 = Date.now(), alive0 = +(localStorage.getItem('naesaba-v4-bgm-alive') || 0);
      var seenB = sessionStorage.getItem('naesaba-v4-bgm-seen');
      savedBgm = sessionStorage.getItem('naesaba-v4-bgm-user');
      /* 같은 탭의 새로고침·back 은 4초 안에 다시 열린다(상태 유지), 앱을 완전히 껐다 켠 경우는 끊긴 시간이 길어 새 실행으로 본다.
         sessionStorage 가 앱 재실행 뒤에도 남아 있는 폰 브라우저에서도 '새 실행 = 켜짐'을 지키기 위함. */
      freshBgm = !seenB || !alive0 || (nowB0 - alive0 > 4000);
      sessionStorage.setItem('naesaba-v4-bgm-seen', '1');
      if (freshBgm) sessionStorage.setItem('naesaba-v4-bgm-user', '1');
      localStorage.setItem('naesaba-v4-bgm-alive', String(nowB0));
      setInterval(function(){ try { if (!document.hidden) localStorage.setItem('naesaba-v4-bgm-alive', String(Date.now())); } catch (eHb0) {} }, 1000);
    } catch (eS) { freshBgm = true; }
    P2.bgm.on = freshBgm || savedBgm !== '0';
    // v3.4 (#16): OST 알약 볼륨(% · naesaba_bgm_vol)을 게임 내 `<audio>.volume` 에 그대로 연결
    try { P2.bgm.vol = v4VolLoad() / 100; } catch (e) {}   // 2026-12-29 소리 다듬기: 화면 % = 슬라이더 위치 (기본 40%) · 실제 크기는 v4VolGain 곡선
    /* 2026-12-29 v2: 음악을 <audio> 가 아니라 미리 풀어 둔 버퍼로 오디오 엔진에서 직접 튼다.
       <audio> 를 엔진에 꽂는 방식(createMediaElementSource)은 폰(특히 아이폰)에서 지직거림이 알려진 문제라 뺐다.
       Web Audio 가 없는 옛 브라우저만 예전 <audio> 로 */
    var hasWA = !!(window.AudioContext || window.webkitAudioContext);
    var a = hasWA ? v4BgmPlayer('bgm.mp3') : new Audio('bgm.mp3');
    if (hasWA) P2.bgm.routed = true;
    a.loop = true; a.preload = 'auto'; a.volume = hasWA ? 1 : 0; a.muted = false;   // v4.16 (41번): 0 에서 부드럽게 페이드인
    try { a.setAttribute('playsinline', ''); } catch (e) {}
    P2.bgm.audio = a;
    a.addEventListener('error', function(){ P2.bgm.error = true; });
    var unlock = function(){
      if (!P2.bgm.on) return;
      var wasRunning = false; try { wasRunning = !V4SFX.ctx || V4SFX.ctx.state === 'running'; } catch (eRs0) {}
      try { v4AudioCtx(); } catch (eR0) {}   // 터치 안에서 오디오 엔진 깨우기 (폰이 멈춰 둔 경우 포함)
      if (a._src && !wasRunning){ try { a.pause(); } catch (ePz) {} }   // 멈춰 있던 엔진에서 시작된 소리는 정리하고 다시 시작
      if (a.paused || !a._src || !wasRunning){
        try { _bgmZero(); } catch (eU0) {}
        try { v4ApplyMaster(0.7); } catch (eM0) {}
        _bgmPlayGuarded(a, v4BgmDuck(), 700);   // 0.7초 페이드인 (v2: 크기는 마스터가 맡으니 여기선 음악 줄 1.0 — v1 은 볼륨을 두 번 곱하던 실수)
      }
    };
    ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function(ev){
      document.addEventListener(ev, unlock, { passive: true, capture: true });
    });
    try {
      if (/[?&]bgmdbg=1/.test(location.search)){
        var dbg = document.createElement('div'); dbg.id = 'v4bgmdbg';
        dbg.style.cssText = 'position:fixed;left:6px;bottom:70px;z-index:9999;font:11px/1.3 monospace;background:rgba(0,0,0,.75);color:#fff;padding:4px 6px;border-radius:6px;white-space:pre;pointer-events:none';
        document.body.appendChild(dbg);
        setInterval(function(){
          try {
            var c = V4SFX && V4SFX.ctx;
            dbg.textContent = 'on:' + (P2.bgm.on ? 1 : 0) + ' ctx:' + (c ? c.state : '-') + ' paused:' + (a.paused ? 1 : 0) + ' buf:' + (a._buf ? 1 : 0) + ' src:' + (a._src ? 1 : 0) + ' err:' + (P2.bgm.error ? 1 : 0) + ' vol:' + Math.round((P2.bgm.vol || 0) * 100);
          } catch (eD) {}
        }, 800);
      }
    } catch (eDbg) {}
    var btn = document.getElementById('btn-bgm');
    if (btn) btn.addEventListener('click', function(e){ e.stopPropagation(); var gb = document.getElementById('gearBtn'); if (gb) gb.click(); else setBgm(!P2.bgm.on); });   // v3.8 (#97): 음악 버튼 = 통일 볼륨 UI
    syncBgmBtn();
  }
  // v3.4 (2026-12-25 06:21): 앱이 백그라운드로 가면 음악 정지 · 다시 돌아오면 사용자가 BGM 켜 둔 상태(P2.bgm.on)일 때만 자동 재개
  function bgmPauseForBg(){
    try { localStorage.setItem('naesaba-v4-bgm-alive', String(Date.now())); } catch (eAl) {}
    try { _bgmGenCancel(); } catch (eG0) {}   /* 뒤늦게 끝나는 play() 무효화 */
    /* 2026-12-29: 소리를 한 번에 0 으로 끊으면 '틱' 팝이 난다 → 오디오 엔진에서 0.06초 램프로 0 → 0.09초 뒤 정지·엔진 쉬기
       (폰이 그보다 먼저 페이지를 얼리면 램프는 못 듣는다 — 코드로는 못 막는 부분) */
    var tok = ++V4VOL.bgTok; V4VOL.hideN++;
    try { if (BGM_FADE.raf){ cancelAnimationFrame(BGM_FADE.raf); BGM_FADE.raf = 0; } if (BGM_FADE.tm){ clearTimeout(BGM_FADE.tm); BGM_FADE.tm = 0; } } catch (eF0) {}
    try { v4OutFade(0, 0.06); } catch (eO0) {}
    try { v4RainPause(true); } catch (eR0) {}   // 빗소리도 같이 (짧은 램프 후 정지)
    var a = P2.bgm && P2.bgm.audio;
    try { if (a) P2.bgm.bgPaused = true; } catch (eB0) {}
    var stop = function(){
      if (tok !== V4VOL.bgTok) return;   // 그 사이 돌아왔으면 멈추지 않는다
      try { if (a){ if (!P2.bgm.routed){ try { a.volume = 0; } catch (eV) {} } if (!a.paused) a.pause(); } } catch (e1) {}
      try { var c = V4SFX.ctx; if (c && c.state === 'running' && document.hidden){ var sp = c.suspend(); if (sp && sp.catch) sp.catch(function(){}); } } catch (e2) {}
    };
    if (P2.bgm && P2.bgm.routed){ setTimeout(stop, 110); } else { stop(); }   // 옛 경로(<audio>.volume)는 숨김 상태에서 페이드가 안 돌아서 바로 멈춘다
  }
  function bgmVisibilitySync(){
    try {
      var a = P2.bgm.audio; if (!a) return;
      if (document.hidden){ bgmPauseForBg(); }
      else if (P2.bgm.on){
        try { localStorage.setItem('naesaba-v4-bgm-alive', String(Date.now())); } catch (eAl2) {}
        V4VOL.bgTok++;   // 나가는 중이던 정지 예약 취소
        if (V4VOL.resumedN === V4VOL.hideN) return;   // 복귀 이벤트(visibilitychange·pageshow)가 겹쳐 와도 play() 는 한 번만 (겹치면 앞 play 가 뒤 play 를 끊음)
        V4VOL.resumedN = V4VOL.hideN;
        try { v4AudioCtx(); } catch (eBvC) {}
        try { _bgmZero(); } catch (eBv0) {}
        try { v4ApplyMaster(0.72); } catch (eBvM) {}
        _bgmPlayGuarded(a, v4BgmDuck(), 720); P2.bgm.bgPaused = false;   // 복귀 = bgGen 토큰 가드 + 0.72초 페이드인
        try { v4RainResume(720); } catch (eBv2) {}   // 빗소리도 같이 부드럽게 복귀
      }
    } catch (e) {}
  }
  function _bgmPlayGuarded(a, targetVol, dur){
    if (!a) return null;
    if (!(P2 && P2.bgm && P2.bgm.on)) return null;   // 꺼짐 상태에서는 어떤 경로도 재생하지 않는다
    var gen = ++BGMGEN.n, pr = null;
    try { pr = a.play(); } catch (e0) {}
    if (pr && typeof pr.then === 'function'){
      pr.then(function(){ if (gen !== BGMGEN.n){ try { a.pause(); } catch (e1) {} return; } try { _bgmFadeTo(targetVol, false, dur); } catch (e2) {} }, function(){});
    } else { try { _bgmFadeTo(targetVol, false, dur); } catch (e3) {} }
    return gen;
  }
  function _bgmGenCancel(){ BGMGEN.n++; }
  /* 2026-12-29: 목표값 = 음악 줄(level 0~1, 보통 duck). 실제 크기(마스터 볼륨)는 V4SFX.out 이 따로 맡는다 */
  function v4BgmDuck(){ return (V4SOUND.duck == null) ? 1 : Math.max(0, Math.min(1, V4SOUND.duck)); }
  function _bgmZero(){
    var a = P2.bgm.audio; if (!a) return;
    if (P2.bgm.routed && V4SFX.bgmBus){ try { var g = V4SFX.bgmBus.gain, t = V4SFX.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0, t); } catch (e) {} }
    else { try { a.volume = 0; } catch (e2) {} }
  }
  function _bgmFadeRun(){
    var a = P2.bgm.audio; if (!a) return;
    var now = performance.now(), k = Math.min(1, (now - BGM_FADE.t0) / BGM_FADE.dur);
    var kc = k * k * (3 - 2 * k);   // v4.20 (86번): 선형 → 부드러운 곡선(실크) 페이드
    try { a.volume = Math.max(0, Math.min(1, BGM_FADE.from + (BGM_FADE.to - BGM_FADE.from) * kc)); } catch (e) {}
    if (k < 1){ BGM_FADE.raf = requestAnimationFrame(_bgmFadeRun); }
    else if (BGM_FADE.stopAfter){ BGM_FADE.stopAfter = false; try { a.pause(); } catch (e) {} }
  }
  function _bgmFadeTo(target, stopAfter, dur){
    var a = P2.bgm.audio; if (!a) return;
    if (BGM_FADE.raf){ cancelAnimationFrame(BGM_FADE.raf); BGM_FADE.raf = 0; }
    if (BGM_FADE.tm){ clearTimeout(BGM_FADE.tm); BGM_FADE.tm = 0; }
    target = Math.max(0, Math.min(1, Number(target) || 0)); dur = dur || 200;
    if (P2.bgm.routed && V4SFX.bgmBus && V4SFX.ctx){
      v4Ramp(V4SFX.bgmBus.gain, target, dur / 1000, V4SFX.ctx);
      if (stopAfter){ var tk = ++BGM_FADE.tok; BGM_FADE.tm = setTimeout(function(){ BGM_FADE.tm = 0; if (tk === BGM_FADE.tok){ try { a.pause(); } catch (eP) {} } }, dur + 80); }
      return;
    }
    target = target * v4Master();   // 옛 경로: <audio>.volume 하나에 크기까지 담는다
    BGM_FADE.from = a.volume; BGM_FADE.to = Math.max(0, Math.min(1, target));
    BGM_FADE.t0 = performance.now(); BGM_FADE.dur = dur || 200; BGM_FADE.stopAfter = !!stopAfter;
    if (Math.abs(BGM_FADE.to - BGM_FADE.from) < 0.004 && !stopAfter){ try { a.volume = BGM_FADE.to; } catch (e) {} return; }
    BGM_FADE.raf = requestAnimationFrame(_bgmFadeRun);
  }
  function setBgmVol(v){
    v = Number(v); if (!isFinite(v)) return P2.bgm.vol;
    v = Math.max(0, Math.min(1, v));
    P2.bgm.vol = v;
    try { if (!P2.bgm.routed && P2.bgm.audio && !P2.bgm.audio.paused) _bgmFadeTo(v4BgmDuck(), false, 240); } catch (e) {}   // 옛 경로만 (새 경로는 아래 마스터가 처리)
    try { v4VolSave(Math.round(v * 100)); } catch (e) {}   // 테스트 페이지 전용 키 (진짜 게임 저장값은 안 건드림)
    try { if (typeof v37SyncVolUI === 'function') v37SyncVolUI(); } catch (e2) {}
    try { v4ApplyMaster(0.05); } catch (e3) {}   /* 2026-12-30: 0.12 → 0.05초 (끄는 대로 바로 따라오게, 부드러운 곡선이라 튀지 않음) */   // [♪] = BGM + 빗소리 + 효과음 + 짖는 소리 마스터 볼륨
    return P2.bgm.vol;
  }
  function setBgm(on){
    P2.bgm.on = !!on;
    try { sessionStorage.setItem('naesaba-v4-bgm-seen', '1'); sessionStorage.setItem('naesaba-v4-bgm-user', P2.bgm.on ? '1' : '0'); } catch (eS) {}

    var a = P2.bgm.audio;
    if (P2.bgm.on){
      try { v4AudioCtx(); } catch (eR) {}
      if (a && !a.paused && a._src){ _bgmFadeTo(v4BgmDuck(), false, 650); }   // 2026-12-30: 끄는 페이드 도중 다시 켜면 그 자리에서 다시 올린다 (0 으로 뚝 → 팝 없게 · 멈춤 예약도 취소됨)
      else if (a){ a.muted = false; try { _bgmZero(); } catch (e) {} _bgmPlayGuarded(a, v4BgmDuck(), 650); }   // 0.65초 페이드인 (bgGen 토큰 가드) — 로딩 실패·소스 없음이면 다시 재생
      toast('소리를 켰어요');
    } else {
      try { _bgmGenCancel(); } catch (eG) {}   // 2026-12-30: 아직 불러오는 중인 음악이 뒤늦게 켜지지 않게
      if (a){ _bgmFadeTo(0, true, 600); }   // 0.6초 페이드아웃 후 정지
      toast('소리를 껐어요');
    }
    try { v4ApplyMaster(0.6); } catch (eM) {}   // [♪] = BGM + 빗소리 + SFX 일괄 음소거/볼륨
    syncBgmBtn();
  }
  function syncBgmBtn(){
    var b = document.getElementById('btn-bgm'); if (!b) return;
    b.classList.toggle('on', P2.bgm.on);
    b.setAttribute('aria-pressed', P2.bgm.on ? 'true' : 'false');
    b.textContent = P2.bgm.on ? 'BGM 켬' : 'BGM 끔';
  }
  function toast(msg){
    if (EMBED && window.parent !== window){ parentPost({ t: 'w3d:toast', msg: String(msg) }); return; }
    if (V4SC && V4SC.open){ v4scMsg(msg); return; }   // 통합 시트가 화면을 덮는 동안
    var el = document.getElementById('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function(){ el.classList.remove('show'); }, 1900);
  }
  function updateHud(){
    var c = document.getElementById('hud-coin'); if (c) c.querySelector('b').textContent = v4CoinShort(v4Coins());
    var e = document.getElementById('hud-exp'); if (e) e.querySelector('b').textContent = String(P2.exp);
    var lv = document.getElementById('hud-lv'); if (lv) lv.querySelector('b').textContent = String(P2.level || 1);          // v3.3
    if (EMBED) parentPost(w3dStatePayload());   // 2026-12-25: 홈페이지 헤더(Lv·코인) 동기화
  }
  function saveGame(){ if (typeof NET !== 'undefined' && NET.loggedIn) return; try { localStorage.setItem('naesaba-v4-world-p2', JSON.stringify({ coin: P2.coin, exp: P2.exp })); } catch (e) {} }   // v3.3: 로그인 중에는 서버(profiles)가 정본
  function loadGame(){
    try {
      var s = JSON.parse(localStorage.getItem('naesaba-v4-world-p2') || 'null');
      if (s){ P2.coin = s.coin | 0; P2.exp = s.exp | 0; }
    } catch (e) {}
    updateHud();
  }
  // v3.3: 보상은 netAward(로컬 반영 + 로그인 시 서버 저장 RPC) 로 통합
  function addReward(coin, exp, sim){ if (typeof netAward === 'function') return netAward(coin, exp, sim); P2.coin += coin || 0; P2.exp += exp || 0; updateHud(); saveGame(); }
  function bubbleAnchor(key){
    if (key && key.indexOf('p:') === 0){     // v3.3: 다른 접속자 말풍선 — 머리 위
      var pr = (typeof NET !== 'undefined' && NET.peers) ? NET.peers[key.slice(2)] : null;
      if (pr && pr.ch && pr.ch.root){
        var ptop = (typeof v37TopY === 'function') ? v37TopY(pr.ch.root) : null;
        return _bubV.set(pr.x, (ptop != null ? ptop : (0.03 + HUMAN_H * 1.10)) + 0.08, pr.z);
      }
      return null;
    }
    var bo = window.V4BOND && V4BOND.at(key); if (bo) return _bubV.set(bo.x, bo.y, bo.z);   // 몸이 안 보이는 아이의 대답 = 견사 위
    // v3.8 (#83): 모든 말풍선 = 실제 렌더링된 3D 메시 머리 상단 월드 좌표(Box3.max.y + 0.08) · 미로딩/화면 밖/null 이면 즉시 숨김
    return (typeof v37BubbleAnchor === 'function') ? v37BubbleAnchor(key) : null;
  }
  function v4LayoutSize(){
    var w = window.innerWidth || document.documentElement.clientWidth || 0, h = window.innerHeight || document.documentElement.clientHeight || 0;
    try { if (document.body && (document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port'))){ var t = w; w = h; h = t; } } catch (e) {}
    return { w: w, h: h };
  }
  /* v4.16 (20번): 둥근 사각형 + 부드러운 베지어 꼬리를 단일 연속 path 로 한 번에 그린다 */
  function v4DrawBubble(b){
    if (!b || !b.tx || !b.svg || !b.path) return;
    var tw = Math.max(12, Math.ceil(b.tx.offsetWidth)), th = Math.max(15, Math.ceil(b.tx.offsetHeight));
    var W = tw, boxH = th, tailH = 8.5, H = boxH + tailH;
    var r = Math.min(12, Math.max(4, boxH / 2 - 1.2)), x0 = 0.85, y0 = 0.85, yb = boxH - 0.85, cx = W / 2, tw2 = 6.5;
    var d = 'M ' + (x0 + r).toFixed(2) + ' ' + y0 +
      ' H ' + (W - x0 - r).toFixed(2) +
      ' A ' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + (W - x0).toFixed(2) + ' ' + (y0 + r).toFixed(2) +
      ' V ' + (yb - r).toFixed(2) +
      ' A ' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + (W - x0 - r).toFixed(2) + ' ' + yb.toFixed(2) +
      ' H ' + (cx + tw2 + 2.5).toFixed(2) +
      ' C ' + (cx + tw2 - 1).toFixed(2) + ' ' + (yb + 2.4).toFixed(2) + ' ' + (cx + 3.2).toFixed(2) + ' ' + (boxH + tailH * 0.52).toFixed(2) + ' ' + cx.toFixed(2) + ' ' + (boxH + tailH).toFixed(2) +
      ' C ' + (cx - 3.2).toFixed(2) + ' ' + (boxH + tailH * 0.52).toFixed(2) + ' ' + (cx - tw2 + 1).toFixed(2) + ' ' + (yb + 2.4).toFixed(2) + ' ' + (cx - tw2 - 2.5).toFixed(2) + ' ' + yb.toFixed(2) +
      ' H ' + (x0 + r).toFixed(2) +
      ' A ' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + x0 + ' ' + (yb - r).toFixed(2) +
      ' V ' + (y0 + r).toFixed(2) +
      ' A ' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + (x0 + r).toFixed(2) + ' ' + y0 + ' Z';
    b.path.setAttribute('d', d);
    b.svg.setAttribute('width', W.toFixed(2)); b.svg.setAttribute('height', H.toFixed(2));
    b.svg.setAttribute('viewBox', '0 0 ' + W.toFixed(2) + ' ' + H.toFixed(2));
  }
  function showBubble(key, text, dur, cls){
    if (!S.camera) return null;
    dur = dur || 2200;
    var b = null;
    for (var i = 0; i < P2.bubbles.length; i++) if (P2.bubbles[i].key === key){ b = P2.bubbles[i]; break; }
    if (!b){
      var el = document.createElement('div');
      el.className = 'bubble out';
      el.innerHTML = '<svg class="bub-svg" aria-hidden="true" focusable="false"><path d=""></path></svg><span class="bub-tx"></span>';
      var layer = document.getElementById('bubbles');
      if (!layer) return null;
      layer.appendChild(el);
      b = { key: key, el: el, svg: el.querySelector('.bub-svg'), path: el.querySelector('path'), tx: el.querySelector('.bub-tx') };
      P2.bubbles.push(b);
    }
    if (b.tx) b.tx.textContent = text; else b.el.textContent = text;
    b.el.className = 'bubble' + (cls ? ' ' + cls : '');
    b.el.style.display = '';
    try { v4DrawBubble(b); } catch (eDb) {}
    b.until = performance.now() + dur; b.edge = /edge/.test(cls || '');
    positionBubble(b);
    return b;
  }
  function positionBubble(b){
    var v = bubbleAnchor(b.key);
    if (!v || !S.camera){ b.el.style.display = 'none'; return; }
    _bubP.copy(v).project(S.camera);
    var ls = v4LayoutSize(), LW = ls.w || window.innerWidth, LH = ls.h || window.innerHeight;   // v4.16: CSS 가로(v4-land)/세로(v4-port) 회전 래퍼 좌표계
    var sx = (_bubP.x * 0.5 + 0.5) * LW;
    var sy = (-_bubP.y * 0.5 + 0.5) * LH;
    if (b.edge){   // 이름을 불렀을 때의 대답: 화면 밖이면 그쪽 가장자리에 붙여 보여 준다
      if (_bubP.z > 1){ sx = LW - sx; sy = LH; }
      var bw = b.el.offsetWidth / 2 + 8; sx = Math.max(bw, Math.min(LW - bw, sx)); sy = Math.max(b.el.offsetHeight + 74, Math.min(LH - 150, sy)); _bubP.z = 0;
    }
    if (_bubP.z > 1 || _bubP.z < -1 || sx < -80 || sx > LW + 80 || sy < -80 || sy > LH + 80){
      b.el.style.display = 'none'; return;
    }
    /* 말풍선은 사람+아이 가운데 더 높은 머리 위에 고정. 옆으로 피하지 않고 화면 가장자리만 안쪽으로 잡는다.
       사람 얼굴과 겹치면 위로만 올린다 (클로드 의견). */
    var ebw = b.el.offsetWidth || 60, ebh = b.el.offsetHeight || 30;
    sx = Math.max(ebw / 2 + 6, Math.min(LW - ebw / 2 - 6, sx));
    sy = Math.max(ebh + 10, Math.min(LH - 10, sy));
    if (b.key !== 'human' && S.human && S.human.root){
      try {
        var hp = S.human.root.position, hv = b._hv || (b._hv = new THREE.Vector3());
        hv.set(hp.x, hp.y + (S.human.height || 0.8) * 0.82, hp.z).project(S.camera);
        if (hv.z > -1 && hv.z < 1){
          var hx = (hv.x * 0.5 + 0.5) * LW, hy = (-hv.y * 0.5 + 0.5) * LH;
          var bl = sx - ebw / 2, br = sx + ebw / 2, bt = sy - 5 - ebh, bb = sy - 5;
          var fl = hx - 42, fr = hx + 42, ft = hy - 52, fb = hy + 48;
          if (bl < fr && br > fl && bt < fb && bb > ft) sy = Math.max(ebh + 10, ft - 6);   // 위로만
        }
      } catch (eBf) {}
    }
    b.el.style.display = '';
    b.el.style.transform = 'translate3d(' + Math.round(sx) + 'px,' + Math.round(sy - 5) + 'px,0) translate(-50%,-100%)';
  }
  function v4BubHash(str){ var h = 2166136261; str = String(str == null ? '' : str); for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function v4BubIsCat(d){ if (!d) return false; return d.kind === 'cat' || /cat/.test(String(d.type || '')) || d.key === 'leo' || d.key === 'jhope' || d.key === 'neo' || d.name === '레오' || d.name === '제이홉' || d.name === '네오'; }
  function v4BubTone(d){ if (window.V4BOND) return V4BOND.tone(d); if (v4BubIsCat(d)) return 'cat'; var ks = ['baby', 'lively', 'senior', 'gentle']; return ks[v4BubHash((d && (d.name || d.key)) || '') % 4]; }
  function v4BubPick(arr){
    if (!arr || !arr.length) return '';
    V4_BUB.seq++;
    var idx = (V4_BUB.seq * 7 + (V4_BUB.seq >> 2)) % arr.length;
    var tx = arr[idx];
    if (tx === V4_BUB.last && arr.length > 1){ V4_BUB.seq++; tx = arr[(idx + 1) % arr.length]; }
    V4_BUB.last = tx;
    return tx;
  }
  function v4BubPoolLine(d){ return v4BubPick(V4_BUB_POOLS[v4BubTone(d)] || V4_BUB_POOLS.lively); }
  function v4BubWalkLine(k){ var arr = (k < 0.34) ? V4_BUB_STAGE.early : (k < 0.70) ? V4_BUB_STAGE.mid : V4_BUB_STAGE.late; return v4BubPick(arr); }
  function v4BubThanks(d){ return v4BubPick(['고마워요 진심으로', '오늘도 고마워요', '사랑받아서 좋아', '곁에 있어 참 좋아요']); }
  function updateBubbles(now){
    for (var i = P2.bubbles.length - 1; i >= 0; i--){
      var b = P2.bubbles[i];
      if (now >= b.until){
        if (!b.gone){ b.gone = true; b.el.classList.add('out'); }
        if (now >= b.until + 280){ if (b.el.parentNode) b.el.parentNode.removeChild(b.el); P2.bubbles.splice(i, 1); }
      } else positionBubble(b);
    }
  }
