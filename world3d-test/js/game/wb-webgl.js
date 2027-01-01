/* world3d · js/game/wb-webgl.js — WebGL 오류·복구·품질 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function onWebGLContextLost(e){
    try { if (e && e.preventDefault) e.preventDefault(); } catch (e1) {}
    S.ctxLost = true;
    if (V36LOOP) V36LOOP.running = false;
    try { toast('3D 화면이 잠시 멈췄어요. 복구하는 중이에요'); } catch (e2) {}
    ctxNotice(true, '3D 화면을 복구하는 중이에요…');
    try {
      clearTimeout(ctxNotice._timer);
      ctxNotice._timer = setTimeout(function(){ if (S.ctxLost) ctxNotice(true, '화면이 돌아오지 않아요. 잠시 후 다시 열어 주세요'); }, 8000);
    } catch (e3) {}
  }
  /* 복구되는 동안 화면 하단에 남아 있는 안내 띠(토스트는 1.9초 뒤 사라지므로 별도) */
  function ctxNotice(show, text){
    try {
      var el = document.getElementById('ctxNotice');
      if (!el){
        el = document.createElement('div'); el.id = 'ctxNotice';
        el.style.cssText = 'position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:40;padding:8px 14px;border-radius:999px;background:rgba(31,42,36,.88);color:#fff;font-size:12px;font-weight:700;line-height:1.3;text-align:center;max-width:calc(100vw - 24px);box-shadow:0 3px 12px rgba(0,0,0,.25);pointer-events:none;display:none';
        document.body.appendChild(el);
      }
      if (show){ el.textContent = text || '3D 화면을 복구하는 중이에요…'; el.style.display = 'block'; }
      else el.style.display = 'none';
    } catch (e) {}
  }
  function v4CanvasBlank(cv, pts){   // 찍어 본 점이 모두 투명하거나 새까만가 · 못 읽으면 null
    try {
      if (!cv || !cv.getContext) return null;
      if (!cv.width || !cv.height) return true;
      var g = cv.getContext('2d'); if (!g) return null;
      for (var i = 0; i < pts.length; i++){
        var d = g.getImageData((cv.width * pts[i][0]) | 0, (cv.height * pts[i][1]) | 0, 1, 1).data;
        if (d[3] > 0 && (d[0] + d[1] + d[2]) > 0) return false;
      }
      return true;
    } catch (e) { return null; }
  }
  function v4TexRedraw(tex, make, after){   // 새로 그려 원래 캔버스에 옮긴다(텍스처·재질 참조 그대로 → 메모리 누수 0) · 원래 캔버스가 못 쓰게 됐으면 캔버스만 바꾼다
    var nt = make(), src = nt.image, cv = tex.image, ok = false;
    try {
      if (cv && cv.getContext && cv.width === src.width && cv.height === src.height){
        var g = cv.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.drawImage(src, 0, 0); g.restore();
        ok = v4CanvasBlank(cv, V4GH_G) === false;
      }
    } catch (e0) {}
    if (!ok) tex.image = src;
    if (after){ try { after(tex.image); } catch (e1) {} }
    tex.needsUpdate = true;
    try { nt.dispose(); if (ok) src.width = src.height = 0; } catch (e2) {}   // 임시 캔버스 메모리 바로 반납
  }
  function v4GroundHeal(reason){   // → 이번에 다시 그렸으면 true
    try {
      if (!S.tex || !S.tex.ground || !L) return false;
      var t = Date.now(); if (V4GH.lastHealAt && t - V4GH.lastHealAt < 1500) return false;   // 연달아 울리는 복귀 이벤트는 한 번만
      V4GH.checks++;
      var did = false;
      if (v4CanvasBlank(S.tex.ground.image, V4GH_G) === true){
        v4TexRedraw(S.tex.ground, function(){ return paintGround(L); }, v36ClayOverlay);
        if (S.groundMat) S.groundMat.needsUpdate = true;
        did = true;
      }
      [['skyDay', function(){ return makeSkyTexture('day'); }], ['skyNight', function(){ return makeSkyTexture('night'); }], ['pool', makePoolTexture]].forEach(function(o){
        var tx = S.tex[o[0]]; if (tx && v4CanvasBlank(tx.image, V4GH_C) === true){ v4TexRedraw(tx, o[1]); did = true; }
      });
      if (!did) return false;
      if (S.scene) S.scene.background = S.time === 'night' ? S.tex.skyNight : S.tex.skyDay;
      V4GH.heals++; V4GH.lastHealAt = t; V4GH.lastReason = String(reason || '');
      if (S.ready && S.renderer && !S.ctxLost){
        if (S.renderer.shadowMap) S.renderer.shadowMap.needsUpdate = true;
        S.renderer.render(S.scene, S.camera);
      }
      return true;
    } catch (e) { return false; }
  }
  function v4SceneTexHeal(){
    try {
      if (!S.scene) return;
      var seen = [], n = 0;
      S.scene.traverse(function(o){
        if (!o || !o.material) return; var ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(function(m){
          if (!m || seen.indexOf(m) >= 0) return; seen.push(m);
          ['map', 'alphaMap', 'emissiveMap', 'normalMap'].forEach(function(k){ var t = m[k]; if (t && t.needsUpdate !== true){ t.needsUpdate = true; n++; } });
          m.needsUpdate = true;
        });
      });
      try { if (window.PetCoats && PetCoats.reset) PetCoats.reset(); } catch (eP) {}
      finalTexts = n;
    } catch (e) {}
  }
  var finalTexts = 0;
  function v4GroundHealSoon(reason){   // 바로 한 번 + 조금 뒤 한 번 더(복귀 직후에는 아직 멀쩡해 보이다 비는 기기가 있다)
    if (!S.ready || document.hidden) return;
    if (/visible|pageshow|focus|online|ctx/.test(String(reason || ''))) { try { v4SceneTexHeal(); } catch (eT) {} }
    v4GroundHeal(reason);
    clearTimeout(V4GH.soon); V4GH.soon = setTimeout(function(){ if (!document.hidden) v4GroundHeal(reason + '+'); }, 120);
  }
  function v4GroundInfo(){   // 검수용(읽기 전용)
    var gt = S.tex && S.tex.ground, cv = gt && gt.image;
    return { w: cv ? cv.width : 0, h: cv ? cv.height : 0, blank: v4CanvasBlank(cv, V4GH_G), checks: V4GH.checks, heals: V4GH.heals, lastHealAt: V4GH.lastHealAt, lastReason: V4GH.lastReason,
      texVersion: gt ? gt.version : 0, skyBlank: S.tex && S.tex.skyDay ? (v4CanvasBlank(S.tex.skyDay.image, V4GH_C) || v4CanvasBlank(S.tex.skyNight.image, V4GH_C)) : null, poolBlank: S.tex && S.tex.pool ? v4CanvasBlank(S.tex.pool.image, V4GH_C) : null };
  }
  function onWebGLContextRestored(){
    S.ctxLost = false;
    try { clearTimeout(ctxNotice._timer); ctxNotice(false); } catch (e0) {}
    try { if (S.renderer && S.renderer.shadowMap) S.renderer.shadowMap.needsUpdate = true; } catch (e1) {}
    try { onResize(); } catch (e2) {}
    if (window.PetCoats) PetCoats.reset();   // 털무늬 다시 굽기
    v4GroundHealSoon('ctx');   // 14차 ⑤
    try {
      if (S.ready && !document.hidden){
        V36LOOP.last = 0; try { S.clock.getDelta(); } catch (e3) {}
        try { S.renderer.render(S.scene, S.camera); } catch (e4) {}
        if (!V36LOOP.running) requestAnimationFrame(animate);
      }
    } catch (e5) {}
    try { toast('3D 화면을 복구했어요'); } catch (e6) {}
  }
  function v4QSlow(){ var v = 0; try { v = +localStorage.getItem(V4QW.KEY) || 0; } catch (e) {} return Date.now() - v < 14 * 86400000; }
  function v4LightMode(){ var m = ''; try { m = localStorage.getItem('naesaba-v4-light'); } catch (e) {} return (m === 'on' || m === 'off') ? m : 'auto'; }
  function v4LightSet(m){   // 설정의 가벼운 모드: 자동 · 켬 · 끔 — 바로 적용
    try { localStorage.setItem('naesaba-v4-light', m); } catch (e) {}
    v4QualityApply();
  }
  function v4QWatch(gap){
    if (V4QW.done || V4Q.manual || V4Q.tier === 'low' || v4LightMode() === 'off') return;
    if (V4QW.wait > 0){ V4QW.wait -= gap; return; }                       // 처음 여는 동안은 재지 않는다
    if (gap > 1500){ V4QW.t = V4QW.n = 0; return; }                         // 잠깐 멈춘 것(다른 앱·불러오기)은 뺀다
    V4QW.t += gap; V4QW.n++; if (V4QW.t < 5000) return;
    V4QW.bad = V4QW.t / V4QW.n > 42 ? V4QW.bad + 1 : 0; V4QW.t = V4QW.n = 0;
    if (V4QW.bad < 3) return;
    V4QW.done = true; try { localStorage.setItem(V4QW.KEY, String(Date.now())); } catch (e) {}
    v4QualityApply(); V4HZ.far = V4HZ.near + Math.min(90, V4HZ.far - V4HZ.near);
  }
  function v4QualityDetect(){
    var raw = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    var mem = (typeof navigator !== 'undefined' && navigator.deviceMemory != null) ? Number(navigator.deviceMemory) : null;
    var cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? Number(navigator.hardwareConcurrency) : null;
    var manual = null; try { manual = localStorage.getItem(V4Q_KEY); } catch (e) {}
    if (manual !== 'low' && manual !== 'mid' && manual !== 'high') manual = null;
    var tier, src;
    if (manual){ tier = manual; src = 'manual'; }
    else if ((mem !== null && mem <= 3) || (cores !== null && cores <= 4)){ tier = 'low'; src = 'auto'; }
    else if (mem !== null && mem >= 8 && cores !== null && cores >= 8){ tier = 'high'; src = 'auto'; }
    else { tier = 'mid'; src = 'auto'; }
    if (!manual && tier !== 'low' && v4QSlow()){ tier = 'low'; src = 'slow'; }   // 지난번에 버거웠던 폰은 처음부터 가볍게
    var light = v4LightMode();   // 가벼운 모드: 켬 = 낮은 화질 · 끔 = 느려도 낮추지 않음
    if (light === 'on'){ tier = 'low'; src = 'light'; }
    else if (light === 'off' && !manual && tier === 'low'){ tier = 'mid'; src = 'light-off'; }
    window.V4LIGHT_ON = light === 'on' || (light === 'auto' && tier === 'low');
    V4Q.tier = tier; V4Q.manual = !!manual; V4Q.src = src; V4Q.mem = mem; V4Q.cores = cores; V4Q.rawDpr = raw;
    V4Q.particle = (tier === 'low') ? 0.25 : 1;
    V4Q.shadow = (tier !== 'low');
    V4Q.shadowEvery = (tier === 'high') ? 1 : ((tier === 'mid') ? 2 : 0);   // 8차: 그림자 맵 갱신 간격(프레임) — 고 매 프레임 · 중 2프레임 · 저 갱신 없음
    return V4Q;
  }
  function v4QualityDpr(){
    if (!V4Q.applied && V4Q.src === 'auto') v4QualityDetect();
    var cap = (V4Q.tier === 'low') ? 1.0 : ((V4Q.tier === 'high') ? 2.0 : 1.5);
    var raw = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    V4Q.rawDpr = raw;
    V4Q.dpr = Math.min(raw, cap);
    if (V4Q.tier === 'low') V4Q.dpr = 1.0;
    return V4Q.dpr;
  }
  function v4QualityApply(tier){
    if (tier){ if (tier !== 'low' && tier !== 'mid' && tier !== 'high') return V4Q; try { localStorage.setItem(V4Q_KEY, tier); } catch (e) {} }
    v4QualityDetect();
    if (S.renderer){
      try { S.renderer.setPixelRatio(v4QualityDpr()); } catch (e1) {}
      try { S.renderer.shadowMap.enabled = !!V4Q.shadow; S.renderer.shadowMap.needsUpdate = true; } catch (e2) {}
    }
    /* 8차: 저사양에서 끈 빛만 표시해 두었다가 중·고로 돌아오면 되살린다 (원래 그림자가 없던 빛은 그대로) */
    try { if (S.scene) S.scene.traverse(function(o){
      if (!o.isLight || !o.shadow) return;
      if (!V4Q.shadow){ if (o.castShadow){ o.userData.v4qCast = true; o.castShadow = false; } }
      else if (o.userData.v4qCast){ o.userData.v4qCast = false; o.castShadow = true; }
    }); } catch (e3) {}
    V4Q.applied = true;
    return V4Q;
  }
