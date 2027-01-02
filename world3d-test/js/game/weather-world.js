/* world3d · js/game/weather-world.js — 시간·날씨·멀리 있는 것 처리
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function wxKindOf(code){
    code = Number(code) || 0;
    if (code === 0 || code === 1) return 'clear';
    if (code === 2 || code === 3) return 'cloudy';
    if (code === 45 || code === 48) return 'fog';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'thunder';
    return 'clear';
  }
  function wxRealMode(now){
    // v3.6 (16:52 지시): 시계 기준 — ~17:05 맑은 낮 · 17:05~17:35 은은한 살구빛 노을 · 17:35~ 깨끗한 파스텔 네이비 밤 (가로등·등불은 17:05부터)
    var t = now || Date.now(); var d = new Date(t); var m = d.getHours() * 60 + d.getMinutes();
    if (m >= 17 * 60 + 5 && m < 17 * 60 + 35) return 'dusk';
    if (m >= 17 * 60 + 35 || m < 6 * 60) return 'night';
    return 'day';
  }
  function syncTimeBtn(){
    var bt = document.getElementById('btn-time'); if (!bt) return;
    var m = S.time;
    var lb = WX.realtime ? ({ day: '실시간 낮', dusk: '실시간 노을', night: '실시간 밤' }[m] || '실시간') : (m === 'night' ? '밤 고정' : m === 'dusk' ? '노을 고정' : '낮 고정');
    bt.textContent = lb;
    bt.classList.toggle('on', m === 'night' || m === 'dusk');
    bt.setAttribute('aria-pressed', (m === 'night' || m === 'dusk') ? 'true' : 'false');
  }
  function applyTimeRealtime(){
    if (!WX.realtime) return;
    var m = wxRealMode();
    if (S.time !== m) applyTime(m);
    syncTimeBtn();
  }
  function cycleTime(){
    if (WX.realtime){ WX.realtime = false; WX.override = 'day'; applyTime('day'); }
    else if (WX.override === 'day'){ WX.override = 'night'; applyTime('night'); }
    else { WX.realtime = true; WX.override = null; applyTime(wxRealMode()); }
    syncTimeBtn();
    toast(WX.realtime ? '실시간 시간대로 돌아왔어요' : (WX.override === 'night' ? '밤 고정 — 한 번 더 누르면 실제 시간대로 돌아가요' : '낮 고정 — 한 번 더 누르면 밤, 또 누르면 실제 시간대로 돌아가요'));
  }
  function buildRain(){
    if (_rainPts) return;
    var N = Math.max(60, Math.round(420 * ((typeof V4Q !== 'undefined' && V4Q.particle) ? V4Q.particle : 1))), pos = new Float32Array(N * 3), sp = new Float32Array(N), rr = rng(7711);   /* 2026-12-28 최종: 저사양 비 입자 최소화 */
    for (var i = 0; i < N; i++){ pos[i * 3] = -17 + rr() * 34; pos[i * 3 + 1] = rr() * 8.5; pos[i * 3 + 2] = -13 + rr() * 26; sp[i] = 0.75 + rr() * 0.65; }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var m = new THREE.PointsMaterial({ color: 0xb9d6f2, size: 0.055 / Math.tan(S.camera.fov * Math.PI / 360), sizeAttenuation: true, transparent: true, opacity: 0.78, depthWrite: false });
    var pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; pts.visible = false; S.scene.add(pts);
    _rainPts = pts; _rainData = { sp: sp, N: N, t: 0 };
  }
  function updateRain(dt){
    if (!_rainPts || !_rainPts.visible || !_rainData) return;
    _rainData.t += dt;
    var arr = _rainPts.geometry.attributes.position.array, sp = _rainData.sp, N = _rainData.N, t = _rainData.t;
    for (var i = 0; i < N; i++){
      var k = i * 3;
      arr[k + 1] -= (5.2 + sp[i] * 2.2) * dt; arr[k] -= 0.9 * dt;
      if (arr[k + 1] < 0.02){ arr[k + 1] = 7.2 + sp[i] * 1.4; arr[k] = -17 + ((sp[i] * 61.7 + t * 0.13) % 1) * 34; }
    }
    _rainPts.geometry.attributes.position.needsUpdate = true;
  }
  function wxSoundOn(on){
    try {
      if (on){
        if (!WX.audio){
          var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
          WX.audio = v4AudioCtx() || new AC();   // 2026-12-29 v2: 오디오 엔진 하나만 (따로 두 개면 폰에서 더 불안정)
          WX.shared = (WX.audio === V4SFX.ctx);
          var len = WX.audio.sampleRate * 2, buf = WX.audio.createBuffer(1, len, WX.audio.sampleRate), d = buf.getChannelData(0);
          for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
          var src = WX.audio.createBufferSource(); src.buffer = buf; src.loop = true;
          var f = WX.audio.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.55;
          var g = WX.audio.createGain(); g.gain.value = 0;
          src.connect(f); f.connect(g); g.connect(WX.shared ? V4SFX.master : WX.audio.destination); src.start();
          WX.rainSrc = src; WX.rainGain = g;
        }
        if (WX.audio.state === 'suspended'){ var pr0 = WX.audio.resume(); if (pr0 && pr0.catch) pr0.catch(function(){}); }
        if (WX.rainGain){
          if (typeof v4SyncRainGain === 'function') v4SyncRainGain(700);   // v4.20 (86번): 0.09 → 0.03 × 마스터 볼륨
          else WX.rainGain.gain.setTargetAtTime(0.03, WX.audio.currentTime, 0.3);
        }
      } else if (WX.rainGain && WX.audio){
        if (typeof v4SyncRainGain === 'function') v4SyncRainGain(700);
        else WX.rainGain.gain.setTargetAtTime(0.0, WX.audio.currentTime, 0.25);
      }
    } catch (e) {}
  }
  function wxUpdateHud(){   // 2027-01-02: 게임 HUD(#v4-wx)에도 작게 표시 · 옛 #hud-wx 도 같이 갱신
    var t = '김포 ' + (WX_LABEL[WX.kind] || '맑음') + (WX.temp != null ? ' · ' + Math.round(WX.temp) + '°' : '');
    var el = document.getElementById('hud-wx'); if (el) el.textContent = t;
    var e2 = document.getElementById('v4-wx'); if (e2) e2.textContent = t;
  }
  function applyWeather(kind, silent){
    WX.kind = kind || 'clear';
    var isRain = (WX.kind === 'rain' || WX.kind === 'thunder');
    var isSnow = (WX.kind === 'snow');
    if (_rainPts) _rainPts.visible = isRain;
    if (_snowFlakes) _snowFlakes.visible = isSnow;
    /* 1단계 대개편 ① 동숲: 겨울 평면 눈 패치 숨김 — 봄 풀밭 위 흰 강아지가 또렷하게 (눈사람·눈 입자는 유지) */
    if (S.objects.winterSnow) S.objects.winterSnow.visible = false;
    if (isRain && DOGOUT.cur !== 'raincoat' && DOGOUT.manual !== true){ setCompanionOutfit('raincoat'); }
    else if (!isRain && DOGOUT.auto && DOGOUT.manual !== true){ DOGOUT.auto = false; setCompanionOutfit('base'); }
    wxSoundOn(isRain && WX.sound);
    wxUpdateHud();
    if (!silent) toast('날씨 — ' + (WX_LABEL[WX.kind] || '맑음') + (isRain ? ' · 노란 우비 · 빗소리' : isSnow ? ' · 함박눈' : ''));
    if (WX.kind === 'thunder' && !silent){ try { v4ThunderPlay(false); } catch (eTh0) {} }   /* 1단계 대개편: 천둥 ①↔③ */
  }
  function wxApplyStored(){
    var st = null; try { st = JSON.parse(localStorage.getItem(WX_KEY) || 'null'); } catch (e) {}
    if (st && isFinite(st.code)){ WX.code = st.code; WX.temp = st.temp; WX.isDay = !!st.isDay; WX.sunrise = st.sunrise || null; WX.sunset = st.sunset || null; WX.lastFetch = st.at || 0; WX.loaded = true; }
  }
  function wxFetch(){
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + WX.lat + '&longitude=' + WX.lon + '&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&timezone=Asia%2FSeoul&forecast_days=1';
    return fetch(url, { cache: 'no-store' }).then(function(r){ if (!r.ok) throw new Error('wx ' + r.status); return r.json(); }).then(function(j){
      if (!j || !j.current) return null;
      WX.code = j.current.weather_code; WX.temp = j.current.temperature_2m; WX.isDay = !!j.current.is_day;
      if (j.daily && j.daily.sunrise && j.daily.sunrise[0]) WX.sunrise = j.daily.sunrise[0] + '+09:00';
      if (j.daily && j.daily.sunset && j.daily.sunset[0]) WX.sunset = j.daily.sunset[0] + '+09:00';
      WX.loaded = true; WX.lastFetch = Date.now();
      try { localStorage.setItem(WX_KEY, JSON.stringify({ code: WX.code, temp: WX.temp, isDay: WX.isDay, sunrise: WX.sunrise, sunset: WX.sunset, at: WX.lastFetch })); } catch (e) {}
      applyWeather(wxKindOf(WX.code), true);
      applyTimeRealtime();
      return WX;
    }, function(){ return null; });
  }
  function v35InitWeather(){
    buildRain();
    wxApplyStored();
    if (WX.loaded){ applyWeather(wxKindOf(WX.code), true); }
    if (WX.realtime){ applyTime(wxRealMode()); syncTimeBtn(); }
    wxFetch();
    setInterval(function(){ if (!document.hidden){ wxFetch(); applyTimeRealtime(); } }, 15 * 60 * 1000);
    setInterval(function(){ if (!document.hidden) applyTimeRealtime(); }, 60 * 1000);
  }
  // v3.6 (#12): 견사 88마리 전부 흐릿한 실루엣 기본 표시 · 가까운 8마리만 선명한 리깅 3D + 이름 알약
  function v35Lod(){
    var tgt = S.controls ? S.controls.target : null; if (!tgt) return;
    if (ESCORT.guest && ESCORT.guest.coatRoot && window.PetCoats) PetCoats.keep(S.renderer, ESCORT.guest.coatRoot);   // 산책 나온 아이의 털무늬는 계속 쥐고 있는다
    var list = [];
    ROSTER.dogs.forEach(function(it){
      if (it.npc) return;
      if (it.kennel && it.kennel.guestOut) { if (it.sharp){ it.sharp.visible = false; } if (it.sil) it.sil.visible = false; return; }
      var d = Math.hypot(it.root.position.x - tgt.x, it.root.position.z - tgt.z);
      it._d = d;
      list.push(it);
    });
    list.sort(function(a, b){ return a._d - b._d; });
    // 선명한 3D: 가장 가까운 최대 8마리 (카메라 거리가 멀면 6마리)
    var camDist = S.camera ? S.camera.position.distanceTo(tgt) : 8;
    var sharpMax = camDist > 11 ? 6 : 8;
    var lim = camDist > 13 ? 2.6 : 4.2;
    var sharpN = 0;
    list.forEach(function(it, i){
      var wantSharp = sharpN < sharpMax && it._d <= lim && !!(ROSTER.types[it.type]);
      if (wantSharp){
        if (!it.sharp && !v35KennelMakeSharp(it)) wantSharp = false;
      }
      if (wantSharp) sharpN++;
      if (wantSharp && it.coatRoot && window.PetCoats && !PetCoats.keep(S.renderer, it.coatRoot)) wantSharp = false;   // 털무늬를 다 입힐 때까지는 흐린 모습 그대로 (색이 바뀌는 순간이 안 보이게) · 자리는 차지한 채
      if (wantSharp){
        it.lod = true;
        if (it.sharp) it.sharp.visible = true;
        if (it.sil) it.sil.visible = false;
      } else {
        it.lod = false;
        if (it.sharp) it.sharp.visible = false;
        if (it.sil) it.sil.visible = true;
      }
    });
    ROSTER.sharpN = sharpN; ROSTER.animCount = sharpN;
    ROSTER.sharpList = list.filter(function(it){ return it.lod; }).slice(0, sharpMax);
  }
  // v3.7 (#55/#56): 동물의 숲 정석 — 평소 이름표 0개 · 다가가거나 탭한 순간 딱 1개 고정 자리 알약(걷기 바운스 미추적 · 떨림 0%)
  function v35BuildNameTags(){
    var host = document.getElementById('nTags');
    if (!host) return;
    host.innerHTML = '';
    ROSTER.tags = []; ROSTER.pills = [];
    var el = document.createElement('div'); el.className = 'kpill'; el.id = 'namePill1'; el.style.display = 'none';
    host.appendChild(el);
    ROSTER.pill1 = el; ROSTER.dogPin = null; ROSTER.roomShowT = 0; ROSTER.roomCur = '';
  }
  function v36NearestNamedDog(now){
    var H = S.human && S.human.root.position; if (!H) return null;
    if (ROSTER.dogPin && now < ROSTER.dogPin.until) return ROSTER.dogPin.dog;
    var best = null, bd = 0.80;
    var consider = function(d){
      if (!d || !d.root || d.inside) return; if (d.kennel && d.kennel.guestOut) return;
      var dd = Math.hypot(H.x - d.root.position.x, H.z - d.root.position.z);
      if (dd < bd){ bd = dd; best = d; }
    };
    ROSTER.npcs.forEach(consider);
    if (S.dog) consider(S.dog);
    if (ESCORT && ESCORT.phase && ESCORT.phase !== 'idle' && ESCORT.guest) consider(ESCORT.guest);
    return best;
  }
  function v35UpdateNameTags(now){
    var pill = ROSTER.pill1; if (!pill) return;
    var W = window.innerWidth, H2 = window.innerHeight;
    var d = v36NearestNamedDog(now);
    if (!d){
      var k = (typeof v35ActiveKennel === 'function') ? v35ActiveKennel(now) : null;
      if (k && k.items && k.items[0]) d = k.items[0];   // 방에 가까우면 그 방 첫 번째 아이 1마리만
    }
    if (!d || !d.root){ pill.style.display = 'none'; return; }
    if (pill.textContent !== (d.name || '백구')) pill.textContent = d.name || '백구';
    // 고정 머리 높이 Y (root 기준 — 걷기 바운스 미추적) + translate3d 서브픽셀(반올림 0) → 떨림 0%
    _tagV.set(d.root.position.x, d.root.position.y + (d.height || DOG_H) * 1.15 + 0.04, d.root.position.z).project(S.camera);
    var sx = (_tagV.x * 0.5 + 0.5) * W, sy = (-_tagV.y * 0.5 + 0.5) * H2;
    if (_tagV.z > 1 || _tagV.z < -1 || sx < -60 || sx > W + 60 || sy < -30 || sy > H2 + 30){ pill.style.display = 'none'; return; }
    pill.style.display = '';
    pill.style.transform = 'translate3d(' + sx.toFixed(2) + 'px,' + sy.toFixed(2) + 'px,0) translate(-50%,-100%)';
  }
  function v36RoomDefs(){
    if (V36ROOMS) return V36ROOMS;
    V36ROOMS = [];
    var cells = (L && L.cells) || [];
    cells.forEach(function(c){
      if (c.kind === 'room' && c.center) V36ROOMS.push({ label: c.label || c.id, x: wx(c.center[0]), z: wz(c.center[1]), r: 0.72 });
    });
    var grp = { L: { x: 0, z: 0, n: 0 }, R: { x: 0, z: 0, n: 0 } };
    cells.forEach(function(c){ if (c.kind === 'kennel' && grp[c.group] && c.center){ grp[c.group].x += wx(c.center[0]); grp[c.group].z += wz(c.center[1]); grp[c.group].n++; } });
    if (grp.L.n) V36ROOMS.push({ label: '좌 견사', x: grp.L.x / grp.L.n, z: grp.L.z / grp.L.n, r: 1.55 });
    if (grp.R.n) V36ROOMS.push({ label: '우 견사', x: grp.R.x / grp.R.n, z: grp.R.z / grp.R.n, r: 1.55 });
    return V36ROOMS;
  }
  function v35Update(dt, now){
    v35UpdateNature(dt, now);
    V36WIND.uTime.value += dt;
    if (S.human) V36WIND.uB.value.set(S.human.root.position.x, 0, S.human.root.position.z);
    if (S.dog) V36WIND.uB2.value.set(S.dog.root.position.x, 0, S.dog.root.position.z);
    try { v36UpdateLabels(now); } catch (eLb) {}
    // NPC (운동장 야외 아이들) — 자기 자리 주변을 천천히 어슬렁
    ROSTER.npcs.forEach(function(n){
      if (!n.model) return;
      if (n.static) n.bob += dt;
      if (n.mixer) n.mixer.update(dt * 0.9);
      if (n.waitU > 0){ n.waitU -= dt * 1000; if (n.static) n.model.position.y = 0; return; }
      if (!n.tgt){
        var a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.5;
        n.tgt = { x: n.home.x + Math.cos(a) * r, z: n.home.z + Math.sin(a) * r };
        if (NAV.ready && (!navReachable(n.tgt.x, n.tgt.z) || v4WallBetween(n.root.position.x, n.root.position.z, n.tgt.x, n.tgt.z))) n.tgt = null;   // 벽 너머로는 안 간다
        n.waitU = 500;
        return;
      }
      var dx = n.tgt.x - n.root.position.x, dz = n.tgt.z - n.root.position.z, dd = Math.hypot(dx, dz);
      if (dd < 0.04){ n.tgt = null; n.waitU = 1600 + Math.random() * 3200; if (n.actions && n.actions['Idle'] && n.cur !== n.actions['Idle']){ n.cur.fadeOut(0.2); n.cur = n.actions['Idle']; n.cur.reset().fadeIn(0.2).play(); } return; }
      var st = Math.min(dd, 0.16 * dt);
      n.root.position.x += dx / dd * st; n.root.position.z += dz / dd * st;
      var yaw = Math.atan2(dx, dz); var diff = ((yaw - n.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      n.root.rotation.y += diff * Math.min(1, 6 * dt);
      if (n.static && n.model) n.model.position.y = Math.abs(Math.sin(n.bob * 7)) * 0.02;
      if (n.actions){ var want = n.actions['Walk'] || n.actions['Idle']; if (want && n.cur !== want){ if (n.cur) n.cur.fadeOut(0.2); n.cur = want; n.cur.reset().fadeIn(0.2).play(); } }
    });
    if (now >= ROSTER.lodT){ ROSTER.lodT = now + 450; v35Lod(); }
    if (now >= ROSTER.silT){ ROSTER.silT = now + 45; v35SilTick(); }
    // v3.6 (#12): 선명한 가까운 견사 아이 8마리만 리깅 걷기 애니메이션 · 나머지 80여마리는 흐릿한 실루엣 (정지)
    ROSTER.dogs.forEach(function(it){
      if (it.npc || !it.lod) return;
      if (it.mixer){ it.mixer.update(dt * 0.9); }
    });
    v35UpdateNameTags(now);
    v35UpdateEscort(dt);   // v4 QA Q9(12-28): 동행견 움직임은 updateStroll(걷기 중)·v35UpdateEscort(out/in/back)에서 각각 처리
    v35UpdateLeash(dt);
    v35UpdateKennelTags(now);
    v35LegendUpdate(now);
    v35PlaceV2();
    try { v37Update(dt, now); } catch (eV37) {}   // v3.8: 통합 바·잡초/들쥐/참새·팝업·장애물
  }
  function v36WindPatch(mat, scale, height, crop){   // crop = 심은 작물: 계절이 바뀌어도 제 색 그대로
    if (mat.__v36wind) return mat;
    var m = mat.clone(); m.__v36wind = true;
    var uInvH = { value: 1 / Math.max(0.05, height) };
    var uAmp = { value: 0.055 / Math.max(0.0001, scale) };
    m.onBeforeCompile = function(sh){
      sh.uniforms.uTime = V36WIND.uTime; sh.uniforms.uBrush = V36WIND.uB; sh.uniforms.uBrush2 = V36WIND.uB2;
      sh.uniforms.uInvH = uInvH; sh.uniforms.uAmp = uAmp; if (!crop) window.V4SEASON.shader(sh);
      sh.vertexShader = 'uniform float uTime; uniform vec3 uBrush; uniform vec3 uBrush2; uniform float uInvH; uniform float uAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        '{',
        '  vec4 wpos4 = modelMatrix * vec4(transformed, 1.0);',
        '  float hgt = clamp(transformed.y * uInvH, 0.0, 1.0);',
        '  float sw = sin(uTime * 1.7 + wpos4.x * 2.4 + wpos4.z * 1.9) * 0.055 + sin(uTime * 3.1 + wpos4.z * 4.1) * 0.018;',
        '  vec2 d1 = wpos4.xz - uBrush.xz; float l1 = length(d1);',
        '  vec2 d2 = wpos4.xz - uBrush2.xz; float l2 = length(d2);',
        '  vec2 bend = vec2(0.0);',
        '  if (l1 < 0.25) bend += (d1 / max(l1, 0.001)) * (1.0 - l1 / 0.25) * 0.24;',
        '  if (l2 < 0.25) bend += (d2 / max(l2, 0.001)) * (1.0 - l2 / 0.25) * 0.24;',
        '  transformed.x += (sw + bend.x) * hgt * uAmp;',
        '  transformed.z += (sw * 0.55 + bend.y) * hgt * uAmp;',
        '}'
      ].join('\n'));
    };
    m.customProgramCacheKey = function(){ return crop ? 'v36windcrop' : 'v36wind'; };
    m.needsUpdate = true;
    V36WIND.patched++;
    return m;
  }
  function v36WindScan(){
    if (!S.scene) return;
    S.scene.traverse(function(o){
      if (!o.userData || !o.userData.wind || o.userData.__windDone) return;
      o.userData.__windDone = true;
      var box = new THREE.Box3().setFromObject(o); var sz = box.getSize(new THREE.Vector3());
      var sc = 1; try { sc = o.getWorldScale(new THREE.Vector3()).x || 1; } catch (e) {}
      o.traverse(function(n){ if (n.isMesh && n.material && n.material.isMeshStandardMaterial){ var hh0 = sz.y / Math.max(0.0001, sc); if (n.isInstancedMesh && n.geometry){ if (!n.geometry.boundingBox) n.geometry.computeBoundingBox(); var gb0 = n.geometry.boundingBox; if (gb0) hh0 = Math.max(0.05, gb0.max.y - gb0.min.y); } n.material = v36WindPatch(n.material, sc, Math.max(0.05, hh0), o.userData.v36day != null); } });
    });
  }
  function v36ClayOverlay(cv){
    var img = V36CLAY.img; if (!img || !cv) return;
    var g = cv.getContext('2d');
    var tile = document.createElement('canvas'); tile.width = tile.height = 128;
    tile.getContext('2d').drawImage(img, 0, 0, 128, 128);
    var pat = g.createPattern(tile, 'repeat'); if (!pat) return;
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.06; g.fillStyle = pat; g.fillRect(0, 0, cv.width, cv.height); g.restore();   /* 1단계 대개편 ① 동숲: 초록 틴트 과다 방지 (0.30→0.06) */
  }
  function v36ApplyClay(){
    if (V36CLAY.done || !S.tex) return; V36CLAY.done = true;
    var tl = new THREE.TextureLoader();
    var load = function(name, cb){ tl.load('assets/clay/' + name + '.webp?v=' + ASSET_V, function(t){ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; cb(t); }, undefined, function(){}); };
    // ① 지면 캔버스에 잔디 클레이 질감을 'overlay' 로 은은하게 합성 — 잔디·흙길·논밭·물 전역에 부드러운 손맛
    load('grass', function(t){
      try {
        var tex = S.tex.ground, cv = tex && tex.image; if (!cv || !cv.getContext) return;
        V36CLAY.img = t.image;   // 14차 ⑤: 바닥을 다시 그릴 때 같은 질감을 또 입힌다
        v36ClayOverlay(cv);
        tex.needsUpdate = true;
      } catch (e0) {}
    });
    // ② 봉성포천 물결 클레이 타일
    load('river', function(t){ try { if (S.riverMat){ t.repeat.set(7, 7); S.riverMat.map = t; S.riverMat.color.set('#ffffff'); S.riverMat.opacity = 0.94; S.riverMat.needsUpdate = true; } } catch (e1) {} });
    // ③ 파란 지붕 창고 클레이 타일 (공유 재질)
    load('roof', function(t){ try { if (MATS && Object.keys(MATS).length){ Object.keys(MATS).forEach(function(k){ if (k.indexOf(PAL.blueRoof) === 0 && MATS[k] && MATS[k].isMeshStandardMaterial){ t.repeat.set(2, 2); MATS[k].map = t; MATS[k].color.set('#ffffff'); MATS[k].needsUpdate = true; } }); } } catch (e2) {} });
  }
  function v36SetupProps(){
    var i = 0;
    function next(){
      if (i >= V36PROPS.length){ v4GiveSync(); return; }   // 산 후원품은 본보기 소품이 다 온 뒤에 세운다
      var pd = V36PROPS[i++];
      loadGLB('assets/props_clay/' + pd[0] + '.glb').then(function(gltf){
        try {
          var m = gltf.scene.clone(true);
          m.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; if (o.material){ o.material = o.material.clone();
            // v3.7 (#40): 칙칙한 갈색 오브제(캣타워·밥그릇 스탠드)도 밝고 맑게
            if (pd[0] === 'prop_cat_tower' || pd[0] === 'prop_bowl_stand'){
              if (o.material.map) o.material.map = v36BrightMap(o.material.map, 'brightness(1.18) saturate(1.18) contrast(1.02)');
              o.material.color.setRGB(1.22, 1.16, 1.06);
              if (o.material.emissive){ o.material.emissive = new THREE.Color('#fff4de'); o.material.emissiveMap = o.material.map || null; o.material.emissiveIntensity = 0.12; }
            } else if (pd[0] === 'prop_feed_bag' || pd[0] === 'prop_blue_tank'){ o.material.color.setRGB(1.20, 1.14, 1.04); if (o.material.emissive) o.material.emissive = new THREE.Color('#fff4de'); o.material.emissiveIntensity = 0.10; }
            o.material.needsUpdate = true; } } });
          var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
          var wrap = new THREE.Group(); wrap.add(m);
          m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
          wrap.scale.setScalar(pd[4] / Math.max(0.001, sz.y));
          // v3.8 (#100): 도넛 방석·밥/물그릇 스탠드 기본 각도 = 견사 건물 각도(KB.ang)에 0.00° 평행·수직 정렬
          var _rdeg = (pd[0] === 'prop_donut_bed' || pd[0] === 'prop_bowl_stand') ? v37KBdeg() : pd[3];
          wrap.position.set(wx(pd[1]), 0.02, wz(pd[2])); wrap.rotation.y = deg(_rdeg);
          S.scene.add(wrap);
          try { v4AOAdd(wrap, Math.max(0.12, Math.max(sz.x, sz.z) * (pd[4] / Math.max(0.001, sz.y)) * 0.46), 0.9, { y: 0.016 }); } catch (eAO5) {}
          try { v36OpRegister(pd[0], wrap, _rdeg); } catch (eR) {}
        } catch (eP) {}
        setTimeout(next, 60);
      }, function(){ next(); });
    }
    setTimeout(next, 400);
  }
  function v36UpdateLabels(now){
    if (!V36LBL.list.length || now < V36LBL.t) return;
    V36LBL.t = now + 80;
    var tgt = S.controls ? S.controls.target : null; if (!tgt) return;
    var dist = S.camera.position.distanceTo(tgt);
    // 줌아웃(=멀리) 이면 보이고, 확대(=가까이) 하면 자동 페이드아웃
    var op = Math.max(0, Math.min(1, (dist - 5.2) / 3.4));
    op = op * op * (3 - 2 * op);
    for (var i = 0; i < V36LBL.list.length; i++){
      var it = V36LBL.list[i];
      if (it.mat.opacity !== op) it.mat.opacity = op;
      it.sp.visible = op > 0.01;
    }
  }
  function v36PosPayload(){
    var toMap = function(x, z){ return [ +(x * CO.ws + CO.cx).toFixed(1), +(z * CO.ws + CO.cy).toFixed(1) ]; };
    var out = { t: 'w3d:pos', human: S.human ? toMap(S.human.root.position.x, S.human.root.position.z) : null, dogs: [], legends: [], walking: !!(S.strolling || S.mode === 'Walk' || S.tapActive) };
    var addDog = function(d, walk){ if (d && d.root) out.dogs.push({ name: d.name || '백구', x: toMap(d.root.position.x, d.root.position.z), walking: !!walk }); };
    if (S.strolling){ addDog(S.edgeDog || S.strollGuest, true); }
    else addDog(S.dog, S.mode === 'Walk' || S.tapActive);
    try { (PLANTS && PLANTS.legends || []).forEach(function(r){ out.legends.push({ key: r.key, name: v35PlantLabel(r.key), x: toMap(r.x, r.z) }); }); } catch (eL) {}
    return out;
  }
  function v35AfterSetup(){
    if (V35_BAEKGU) { /* 백구 원본 (setupRoster 가 필요 시 사용) */ }
    v35SetupRoster();
    v35BuildNameTags();
    v35BuildLeash();
    v35InitWardrobeUI();
    v35RestoreLegends();
    try { v4FlowersRestore(); } catch (eFlR) {}   // 24번: 운동장에 놓은 꽃 복원
    v35InitWeather();
    v35NatureTone(S.time);
    try { v36ApplyClay(); } catch (eC) {}
    // v3.7 (#55): A안 거대 3D 방 라벨(V36LBL)은 평소 0개 — 방 이름은 가까이 가거나 탭할 때만 하단 1줄 토스트로 표시
    try { v36InitAvatar(); } catch (eAv) {}
    setTimeout(function(){ try { v36InitAvatar(); } catch (eAv) {} }, 2600);
    try { v36TestBarInit(); } catch (eBar) {}
    try { v36PropsStart(); } catch (ePS) {}
    try { v4PropsStart(); } catch (eP4) {}
    try { v4GsStart(); } catch (eGs) {}   // 공용 밭(모든 유저 공유) pull — 15초 간격   // v4 (2026-12-27): 공용 DB(app_config.world3d_props) 배치 pull — 30초 간격 · 1.8초 뒤 첫 pull
    setTimeout(function(){ try { v35SetupNature(); } catch (e) {} }, 900);
    setTimeout(function(){ try { v36SetupProps(); } catch (e) {} }, 1600);
    setTimeout(function(){ try { v36WindScan(); } catch (e) {} }, 2600);
    try { v37Init(); } catch (eV37) {}   // v3.8 (#63~#104) 통합 훅
  }
  function v35OnTime(mode){
    try { v35NatureTone(mode); } catch (e) {}
    try { syncTimeBtn(); } catch (e) {}
    try { v37OnTime(mode); } catch (e2) {}
  }
