/* world3d · js/ui/sound.js — 소리
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  /* v2 (2026-12-29 저녁): 100% 가 v1 의 절반 크기 (0.35 → 0.175, 약 -6dB). 기본 40% 는 예전 10% 의 약 1/4 */
  function v4VolGain(pos){ pos = Math.max(0, Math.min(1, Number(pos) || 0)); return pos * pos * V4VOL.TRIM; }
  function v4VolLoad(){
    try {
      var s = localStorage.getItem(V4VOL.KEY);
      if (s !== null && s !== ''){ var n = parseInt(s, 10); if (isFinite(n)){ n = Math.max(0, Math.min(100, n)); if (n > 0 && n <= 50){ n = V4VOL.DEF; try { localStorage.setItem(V4VOL.KEY, String(n)); } catch (e0) {} } return n; } }
      var o = localStorage.getItem(V4VOL.OLD);   // 진짜 게임의 예전 값 → 위치로 옮김 (기본값 10 은 새 기본 40)
      if (o !== null && o !== ''){ var on = parseInt(o, 10); if (isFinite(on) && on !== 10) return Math.max(0, Math.min(100, Math.round(Math.sqrt(Math.max(0, on) / 100 / V4VOL.MIG) * 100))); }
    } catch (e) {}
    return V4VOL.DEF;
  }
  function v4VolSave(pct){   // 끄는 동안 매번 쓰지 않고 0.3초 뒤 한 번만
    V4VOL.savePct = Math.max(0, Math.min(100, Math.round(pct)));
    if (V4VOL.saveT) return;
    V4VOL.saveT = setTimeout(function(){ V4VOL.saveT = 0; try { localStorage.setItem(V4VOL.KEY, String(V4VOL.savePct)); } catch (e) {} }, 300);
  }
  function v4Master(){ try { return (P2 && P2.bgm && P2.bgm.on) ? v4VolGain(P2.bgm.vol) : 0; } catch (e) { return 0; } }
  /* 소리 크기 바꾸기는 전부 이 함수 하나로: setTargetAtTime (지금 값에서 부드럽게 따라감).
     · 지금 값을 읽어서 다시 쓰지 않는다 (아이폰은 읽은 값이 실제와 달라 '뚝' 튐 → 지직)
     · 직선 램프를 중간에 취소하지 않는다 (취소 순간 값이 튐) */
  function v4Ramp(param, target, sec, ctx){
    try {
      var t = ctx.currentTime;
      param.cancelScheduledValues(t);
      param.setTargetAtTime(Math.max(0, target), t, Math.max(0.004, (sec || 0.05) / 4));   // sec 뒤 약 98% 도달
    } catch (e) { try { param.value = Math.max(0, target); } catch (e2) {} }
  }
  function v4OutFade(target, sec){ try { if (V4SFX.out && V4SFX.ctx) v4Ramp(V4SFX.out.gain, target, sec, V4SFX.ctx); } catch (e) {} }
  function v4AudioCtx(){
    try {
      if (!V4SFX.ctx){
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
        var ctx = null;
        try { ctx = new AC({ latencyHint: 'balanced' }); } catch (eL) { ctx = new AC(); }   // 버퍼를 조금 넉넉히 → 폰이 바쁠 때 끊김(지직) 줄이기
        V4SFX.ctx = ctx;
        var out = ctx.createGain(); out.gain.value = document.hidden ? 0 : v4Master(); out.connect(ctx.destination); V4SFX.out = out;      // 마스터 (볼륨·음소거·나갈 때 페이드)
        var g = ctx.createGain(); g.gain.value = (V4SOUND.sfxScale || 1); g.connect(out); V4SFX.master = g;                                 // 효과음 줄 (예전 이름 그대로)
        var b = ctx.createGain(); b.gain.value = 0; b.connect(out); V4SFX.bgmBus = b;                                                       // 음악 줄 (페이드·덕킹)
      }
      if (V4SFX.ctx.state !== 'running' && !document.hidden){ var p = V4SFX.ctx.resume(); if (p && p.catch) p.catch(function(){}); }   // suspended · 아이폰 interrupted 둘 다
      return V4SFX.ctx;
    } catch (e) { return null; }
  }
  function v4LoadBuf(ctx, url){
    var e = V4BUF[url];
    if (e && (e.p || (e.badAt && Date.now() - e.badAt < 60000))) return e.p || Promise.reject(new Error('recent fail'));
    e = V4BUF[url] = { p: null, buf: null, badAt: 0 };
    e.p = fetch(url).then(function(r){ if (!r.ok) throw new Error('audio ' + r.status); return r.arrayBuffer(); })
      .then(function(ab){ return new Promise(function(ok, no){ ctx.decodeAudioData(ab, ok, no); }); })
      .then(function(buf){ e.buf = buf; return buf; });
    e.p.catch(function(){ e.p = null; e.badAt = Date.now(); });
    return e.p;
  }
  /* 배경음악 플레이어 — <audio> 와 같은 모양(play·pause·paused)이라 나머지 코드는 그대로 */
  function v4BgmPlayer(url){
    var P = { paused: true, muted: false, loop: true, preload: 'auto', volume: 1, currentTime: 0, _src: null, _buf: null, _t0: 0, _off: 0, _ls: {} };
    P.setAttribute = function(){};
    P.addEventListener = function(t, f){ (P._ls[t] = P._ls[t] || []).push(f); };
    P._start = function(){
      var ctx = V4SFX.ctx; if (!ctx || !P._buf || P._src || P.paused) return;
      var s = ctx.createBufferSource(); s.buffer = P._buf; s.loop = true; s.connect(V4SFX.bgmBus);
      var off = (P._off || 0) % P._buf.duration; s.start(0, off);
      P._src = s; P._t0 = ctx.currentTime - off;
    };
    P.play = function(){
      var ctx = v4AudioCtx(); if (!ctx) return Promise.reject(new Error('no audio'));
      P.paused = false;
      if (P._buf){ P._start(); return Promise.resolve(); }
      return v4LoadBuf(ctx, url).then(function(buf){ P._buf = buf; P._start(); }, function(err){ P.error = err; (P._ls.error || []).forEach(function(f){ try { f(); } catch (e) {} }); throw err; });
    };
    P.pause = function(){   // 부르는 쪽이 먼저 음악 줄을 0 으로 내려 둔다 (그래서 여기서 끊어도 소리 없음)
      if (P._src){
        try { var ctx = V4SFX.ctx; P._off = (ctx.currentTime - P._t0) % P._buf.duration; } catch (e0) {}
        var old = P._src; P._src = null;
        try { old.stop(); } catch (e1) {} try { old.disconnect(); } catch (e2) {}
      }
      P.paused = true;
    };
    try { fetch(url, { cache: 'force-cache' }).catch(function(){}); } catch (eF) {}   // 미리 받아 두기 (풀기는 첫 터치 때)
    return P;
  }
  function v4BarkBuf(ctx, f){
    var url = 'assets/sounds/' + f + '.mp3', trim = (V4VOL.TRIM_FILE[f] == null ? 1 : V4VOL.TRIM_FILE[f]);
    v4LoadBuf(ctx, url).then(function(buf){
      if (v4Master() <= 0.0001 || document.hidden) return;
      var prev = V4BARK.cur;
      if (prev){ try { v4Ramp(prev.g.gain, 0, 0.03, ctx); prev.s.stop(ctx.currentTime + 0.05); } catch (eP) {} }
      var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = trim; s.connect(g); g.connect(V4SFX.master); s.start();
      V4BARK.cur = { s: s, g: g };
      s.onended = function(){ if (V4BARK.cur && V4BARK.cur.s === s) V4BARK.cur = null; };
    }, function(){});
  }
  function v4BgmRoute(){ return !!(P2.bgm && P2.bgm.routed); }   // v2: <audio> 를 엔진에 꽂지 않는다 (호환용으로만 남김)
  function v4SfxNoise(ctx){
    if (V4SFX.noiseBuf && V4SFX.noiseBuf._sr === ctx.sampleRate) return V4SFX.noiseBuf;
    var len = Math.floor(ctx.sampleRate * 2.0), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    buf._sr = ctx.sampleRate; V4SFX.noiseBuf = buf; return buf;
  }
  function v4SfxTanh(drive){
    var n = 1024, c = new Float32Array(n), k = Math.tanh(drive) || 1;
    for (var i = 0; i < n; i++){ var x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * drive) / k; }
    return c;
  }
  function v4SfxBus(ctx, cutoff, drive){
    var sh = ctx.createWaveShaper(); sh.curve = v4SfxTanh(drive); try { sh.oversample = '2x'; } catch (e0) {}
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 0.7;
    var out = ctx.createGain(); out.gain.value = 0.9;
    sh.connect(lp); lp.connect(out); out.connect(V4SFX.master || ctx.destination);
    return sh;
  }
  function v4SfxLofiPop(ctx){
    try {
      var t0 = ctx.currentTime + 0.01, dur = 0.09, atk = 0.005, rel = 0.04;
      var bus = v4SfxBus(ctx, 1800, 1.15);
      var osc = ctx.createOscillator(); osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, t0); osc.frequency.exponentialRampToValueAtTime(560, t0 + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.85, t0 + atk);
      g.gain.exponentialRampToValueAtTime(0.30, t0 + dur - rel); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(bus); osc.start(t0); osc.stop(t0 + dur + 0.02);
      return true;
    } catch (e) { return false; }
  }
  function v4SfxLofiGift(ctx){
    try {
      var t0 = ctx.currentTime + 0.02, bus = v4SfxBus(ctx, 1250, 1.22);
      var notes = [[0.00, 0.24, 523, 0.50, 0.16], [0.10, 0.26, 659, 0.48, 0.18], [0.20, 0.28, 784, 0.48, 0.20], [0.30, 0.46, 1046, 0.52, 0.34]];
      for (var i = 0; i < notes.length; i++){
        var n = notes[i], st = t0 + n[0], d = n[1], f = n[2], amp = n[3], rel = n[4];
        var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(f, st);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime(amp, st + 0.008);
        g.gain.exponentialRampToValueAtTime(amp * 0.45, st + Math.max(0.02, d - rel)); g.gain.linearRampToValueAtTime(0.0001, st + d);
        osc.connect(g); g.connect(bus); osc.start(st); osc.stop(st + d + 0.03);
      }
      return true;
    } catch (e) { return false; }
  }
  /* 천둥 ① 먼 저음 콰르릉 — dur 3.2s · lp 160→220Hz · crack 900Hz 0.25s */
  function v4ThunderFar(ctx){
    try {
      var t0 = ctx.currentTime + 0.03, dur = 3.2;
      var out = ctx.createGain(); out.gain.value = 0.9; out.connect(V4SFX.master || ctx.destination);
      var src = ctx.createBufferSource(); src.buffer = v4SfxNoise(ctx); src.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(160, t0); lp.frequency.setValueAtTime(160, t0 + dur * 0.55); lp.frequency.linearRampToValueAtTime(220, t0 + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.85, t0 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.45, t0 + 0.65); g.gain.exponentialRampToValueAtTime(0.16, t0 + 1.9); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(lp); lp.connect(g); g.connect(out); src.start(t0); src.stop(t0 + dur + 0.05);
      var cs = ctx.createBufferSource(); cs.buffer = v4SfxNoise(ctx); cs.loop = true;
      var cb = ctx.createBiquadFilter(); cb.type = 'bandpass'; cb.frequency.value = 900; cb.Q.value = 0.9;
      var cg = ctx.createGain(), ct = t0 + 0.38;
      cg.gain.setValueAtTime(0.0001, ct); cg.gain.exponentialRampToValueAtTime(0.22, ct + 0.025); cg.gain.exponentialRampToValueAtTime(0.0001, ct + 0.25);
      cs.connect(cb); cb.connect(cg); cg.connect(out); cs.start(ct); cs.stop(ct + 0.27);
      return true;
    } catch (e) { return false; }
  }
  /* 천둥 ③ 멀리서 굴러오는 천둥 — dur 4.5s · 4 staggered bursts */
  function v4ThunderRoll(ctx){
    try {
      var t0 = ctx.currentTime + 0.03, dur = 4.5;
      var out = ctx.createGain(); out.gain.setValueAtTime(0.9, t0); out.gain.setValueAtTime(0.9, t0 + dur - 1.3); out.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      out.connect(V4SFX.master || ctx.destination);
      var bursts = [[0.0, 0.26, 1.9], [0.55, 0.40, 1.8], [1.15, 0.50, 1.9], [1.85, 0.45, 2.3]];
      for (var gi = 0; gi < bursts.length; gi++){
        var s0 = t0 + bursts[gi][0], pk = bursts[gi][1], bd = bursts[gi][2];
        var src = ctx.createBufferSource(); src.buffer = v4SfxNoise(ctx); src.loop = true;
        try { src.playbackRate.value = 0.8 + gi * 0.07; } catch (ePr) {}
        var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
        lp.frequency.setValueAtTime(130 + gi * 80, s0); lp.frequency.linearRampToValueAtTime(180, s0 + bd);
        var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, s0); g.gain.linearRampToValueAtTime(pk, s0 + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, s0 + bd);
        src.connect(lp); lp.connect(g); g.connect(out); src.start(s0); src.stop(Math.min(t0 + dur, s0 + bd + 0.05));
      }
      return true;
    } catch (e) { return false; }
  }
  function v4ThunderPlay(force){
    try {
      if (!force && !(typeof WX !== 'undefined' && WX && WX.sound)) return false;
      var m = v4Master(); if (m <= 0.0001 || document.hidden) return false;
      var ctx = v4AudioCtx(); if (!ctx) return false;
      /* 크기는 엔진 마스터(V4SFX.out)가 이미 맞춰 둠 — 여기서 다시 곱하지 않는다 */
      var variant = (V4SFX.thunderAlt % 2 === 0) ? 1 : 3;
      V4SFX.thunderAlt++;
      var ok = (variant === 1) ? v4ThunderFar(ctx) : v4ThunderRoll(ctx);
      V4SFX.thunderAt = performance.now();
      V4SFX.log.push({ v: variant, ok: !!ok, t: Date.now() }); if (V4SFX.log.length > 20) V4SFX.log.shift();
      return ok;
    } catch (e) { return false; }
  }
  function v4SfxFileRaw(f){
    if (!f.raw){
      f.raw = fetch(f.url).then(function(r){ if (!r.ok) throw new Error('sfx ' + r.status); return r.arrayBuffer(); });
      f.raw.catch(function(){ f.raw = null; f.badAt = Date.now(); });
    }
    return f.raw;
  }
  function v4SfxFile(ctx, key, onStart){
    var f = V4SFX_FILES[key], done = false;
    var log = function(src){ V4SFX.fileLog.push({ k: key, src: src, t: Date.now() }); if (V4SFX.fileLog.length > 20) V4SFX.fileLog.shift(); };
    var alt = function(){ if (done) return; done = true; log('synth'); f.alt(ctx); if (onStart) onStart(f.altSec); };
    var play = function(){
      if (done) return; done = true; log('file');
      var src = ctx.createBufferSource(); src.buffer = f.buf;
      var tg = ctx.createGain(); tg.gain.value = (f.trim == null ? 1 : f.trim); src.connect(tg); tg.connect(V4SFX.master); src.start();   // 파일마다 크기 맞춤
      if (onStart) onStart(Math.min(0.4, f.buf.duration));
    };
    if (f.buf){ play(); return; }
    if (f.badAt && Date.now() - f.badAt < 60000){ alt(); return; }   // 방금 실패한 파일은 1분 동안 다시 요청하지 않는다
    try {
      v4SfxFileRaw(f).then(function(ab){ return new Promise(function(ok, no){ ctx.decodeAudioData(ab.slice(0), ok, no); }); })
        .then(function(buf){ f.buf = buf; play(); }).catch(function(){ f.badAt = f.badAt || Date.now(); alt(); });
      setTimeout(alt, 400);
    } catch (e) { alt(); }
  }
  function v4Sfx(kind){
    try {
      var m = v4Master(); if (m <= 0.0001 || document.hidden) return false;
      var ctx = v4AudioCtx(); if (!ctx) return false;
      /* 크기는 엔진 마스터(V4SFX.out)가 이미 맞춰 둠 — 여기서 다시 곱하지 않는다 */
      V4SFX.last = kind; V4SFX.lastAt = Date.now();
      if (kind === 'poop' || kind === 'pop' || kind === 'weed'){ v4SfxFile(ctx, 'pop'); return true; }
      if (kind === 'giftbox'){ v4SfxFile(ctx, 'pop', function(sec){ setTimeout(function(){ if (v4Master() > 0.0001 && !document.hidden) v4SfxFile(ctx, 'cozy'); }, sec * 1000); }); return true; }   // 상자 열기 2단: 퐁 → 포근한 멜로디
      if (kind === 'gift'){ return v4SfxLofiGift(ctx); }
      var t = ctx.currentTime;
      var pats = {
        coin: [[880, 0, .07], [1320, .07, .12]], levelup: [[523, 0, .1], [659, .1, .1], [784, .2, .2]],
        dig: [[260, 0, .06], [200, .09, .08]], clean: [[520, 0, .08], [480, .09, .08]],
        click: [[660, 0, .035]]
      };
      var pat = pats[kind] || pats.click;
      for (var i = 0; i < pat.length; i++){
        var o = ctx.createOscillator(), gn = ctx.createGain();
        o.type = (kind === 'dig') ? 'triangle' : 'sine'; o.frequency.value = pat[i][0];
        var st = t + pat[i][1], en = st + pat[i][2];
        try { gn.gain.setValueAtTime(0.0001, st); gn.gain.exponentialRampToValueAtTime(0.22, st + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, en); } catch (eG) { gn.gain.value = 0.15; }
        o.connect(gn); gn.connect(V4SFX.master); o.start(st); o.stop(en + 0.02);
      }
      return true;
    } catch (e) { return false; }
  }
  function v4SyncRainGain(ms){
    try {
      if (typeof WX === 'undefined' || !WX || !WX.audio || !WX.rainGain) return;
      var isRain = (WX.kind === 'rain' || WX.kind === 'thunder');
      var want = (isRain && WX.sound && !document.hidden) ? (0.03 * (WX.shared ? 1 : v4Master()) * (V4SOUND.duck == null ? 1 : V4SOUND.duck)) : 0;   // 같은 엔진이면 크기는 마스터가
      v4Ramp(WX.rainGain.gain, want, Math.max(0.03, (ms == null ? 700 : ms) / 1000), WX.audio);
    } catch (e) {}
  }
  function v4RainPause(now){
    try {
      if (typeof WX === 'undefined' || !WX || !WX.rainGain) return;
      if (WX.audio){
        var tok = ++V4VOL.rainTok;
        v4Ramp(WX.rainGain.gain, 0, 0.06, WX.audio);   // 2026-12-29: 0 으로 뚝 → 0.06초 페이드 후 엔진 쉬기 (팝 줄이기)
        if (WX.shared) return;   // 같은 엔진이면 쉬기는 bgmPauseForBg 가 맡는다
        setTimeout(function(){ try { if (tok === V4VOL.rainTok && WX.audio.state === 'running'){ var p = WX.audio.suspend(); if (p && p.catch) p.catch(function(){}); } } catch (e1) {} }, 90);
      }
    } catch (e) {}
  }
  function v4RainResume(ms){
    try {
      if (typeof WX === 'undefined' || !WX || !WX.audio) return;
      V4VOL.rainTok++;   // 쉬기 예약 취소
      if (WX.audio.state !== 'running'){ var p = WX.audio.resume(); if (p && p.catch) p.catch(function(){}); }
      v4SyncRainGain(ms || 700);
    } catch (e) {}
  }
  function v4ApplyMaster(sec){
    var d = (sec == null) ? 0.12 : sec;
    try { if (!document.hidden) v4OutFade(v4Master(), d); } catch (e) {}   // 숨겨진 동안엔 올리지 않는다 (돌아올 때 올림)
    try { if (V4SFX.master) V4SFX.master.gain.value = (V4SOUND.sfxScale || 1); } catch (e0) {}
    try { v4SyncRainGain(Math.max(30, d * 1000)); } catch (e1) {}
    try { Object.keys(V37BARK.sounds || {}).forEach(function(k){ var a = V37BARK.sounds[k]; if (a && !a.__v4src) a.volume = Math.max(0, Math.min(1, v4Master() * (V4VOL.TRIM_FILE[k] == null ? 1 : V4VOL.TRIM_FILE[k]))); }); } catch (e2) {}
  }
  function v4Duck(f, ms){
    V4SOUND.duck = (f == null) ? 1 : Math.max(0, Math.min(1, f));
    try { var a = P2.bgm && P2.bgm.audio; if (a && P2.bgm.on && !a.paused && !document.hidden) _bgmFadeTo(V4SOUND.duck, false, ms || 700); } catch (e) {}
    try { v4SyncRainGain(ms || 700); } catch (e2) {}
  }
