/* world3d · js/game/yard-anim.js — 히어로 동작 애니메이션·걷기/달리기 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4AnimMeta(name){ var m = V4ANIM.meta && V4ANIM.meta[name]; return m || V4ANIM_CLIPS[name] || null; }
  function v4AnimOutfitInfo(){
    var g = (typeof V37 !== 'undefined' && V37 && V37.gender === 'm') ? 'm' : 'f';
    var id = (typeof V37 !== 'undefined' && V37) ? V37.outfit : '';
    var kind = 'pants';
    if (g === 'f'){ if (id === 'dress') kind = 'dress'; else if (id === 'cardigan') kind = 'skirt'; }
    return { g: g, outfit: id, kind: kind };
  }
  function v4AnimHasAction(name){ return !!(S.human && S.human.actions && S.human.actions[name]); }
  function v4AnimCheck(name){
    var info = v4AnimOutfitInfo(), meta = v4AnimMeta(name);
    if (!meta) return { ok: false, reason: 'no_meta', name: name, kind: info.kind, outfit: info.outfit };
    if (info.kind === 'dress' && meta.dress_safe === false) return { ok: false, reason: 'dress_safe', name: name, kind: info.kind, outfit: info.outfit };
    if (info.kind === 'skirt' && meta.skirt_safe === false) return { ok: false, reason: 'skirt_safe', name: name, kind: info.kind, outfit: info.outfit };
    if (!v4AnimHasAction(name)){
      var pack = S.human && S.human.__animPack;
      var why = (V4ANIM.state === 'ready') ? ((pack && pack.reason) || 'no_action') : ('pack_' + V4ANIM.state);
      return { ok: false, reason: why, name: name, kind: info.kind, outfit: info.outfit };
    }
    return { ok: true, reason: 'ok', name: name, kind: info.kind, outfit: info.outfit };
  }
  function v4AnimAttach(ch, gltf){
    if (!V4ANIM.pack || !ch || !gltf || !gltf.scene) return { ok: false, reason: 'not_ready' };
    if (ch.__animPack && (ch.__animPack.ok || ch.__animPack.reason === 'rig_mismatch')) return ch.__animPack;
    try {
      var pb = {}, ob = {}, hipsName = null;
      V4ANIM.pack.scene.traverse(function(o){ if (o.isBone){ pb[o.name] = 1; if (!hipsName && /hips$/i.test(o.name || '')) hipsName = o.name; } });
      gltf.scene.traverse(function(o){ if (o.isBone) ob[o.name] = 1; });
      var missing = []; for (var k in pb) if (!ob[k]) missing.push(k);
      if (missing.length){
        ch.__animPack = { ok: false, reason: 'rig_mismatch', missing: missing.slice(0, 5), missingN: missing.length };
        return ch.__animPack;
      }
      var bone = hipsName ? gltf.scene.getObjectByName(hipsName) : null;
      var saved = bone ? bone.position.clone() : null;
      if (bone && ch.hipsRest){ bone.position.set(ch.hipsRest[0], ch.hipsRest[1], ch.hipsRest[2]); }   // 리타겟은 rest Hips 기준
      var clips;
      try { clips = retargetAnimPack(V4ANIM.pack, gltf); }
      finally { if (bone && saved) bone.position.copy(saved); }
      var names = [];
      for (var nm in clips){
        try { var act = ch.mixer.clipAction(clips[nm]); ch.actions[nm] = act; names.push(nm); }
        catch (eC){ V4ANIM.errors.push('action:' + nm + ':' + (eC && eC.message || eC)); }
      }
      ch.__animPack = { ok: true, clips: names };
      return ch.__animPack;
    } catch (e){
      V4ANIM.errors.push('retarget:' + (e && e.message || e));
      ch.__animPack = { ok: false, reason: 'retarget_error', error: String(e && e.message || e) };
      return ch.__animPack;
    }
  }
  function v4AnimOnHuman(ch, gltf){
    V4ANIM.oneshot = null; V4ANIM.runOn = false;
    /* 아바타 교체 시 손뼈를 다시 찾는다 — 도구는 쓸 때 새 손으로 옮겨 쥔다(v4ToolPut) */
    try { if (typeof V36_TOOL !== 'undefined'){ V36_TOOL.hand = {}; V36_TOOL.anim = null; v36HideTools(); } } catch (eHT0) {}
    if (!ch) return null;
    if (gltf) ch.gltf = gltf;
    try { ch.footRuler = makeFootRuler(ch.model); } catch (eFR) {}   // 신발 자: 옷을 불러온 기본 자세에서 한 번만
    v4WrOnHuman(ch);   // 7차: 걷기·달리기 풀도 새 의상에 다시 붙인다
    if (V4ANIM.state === 'ready') return v4AnimAttach(ch, gltf || ch.gltf);
    return null;
  }
  function v4AnimPackKick(){
    if (V4ANIM.state === 'loading' || V4ANIM.state === 'ready') return V4ANIM.state;
    V4ANIM.state = 'loading'; V4ANIM.tried++;
    try {
      loadGLB('assets/anim/anim_pack.glb', V4ANIM.version).then(function(gltf){
        V4ANIM.pack = gltf;
        try { var ex = gltf.asset && gltf.asset.extras; V4ANIM.meta = (ex && ex.clips) || null; } catch (eM2) { V4ANIM.meta = null; }
        V4ANIM.state = 'ready'; V4ANIM.loadedAt = Date.now();
        if (S.human){ try { v4AnimAttach(S.human, S.human.gltf); } catch (eA3) { V4ANIM.errors.push('attach:' + (eA3 && eA3.message || eA3)); } }
      }, function(err){
        V4ANIM.state = 'error'; V4ANIM.errors.push('load:' + (err && (err.message || err.type) || 'error'));
      });
    } catch (e0) { V4ANIM.state = 'error'; V4ANIM.errors.push('kick:' + (e0 && e0.message || e0)); }
    return V4ANIM.state;
  }
  function v4AnimPlayOnce(name, durMs, opts){
    opts = opts || {};
    if (!S.human) return null;
    if (V36_TOOL.anim && !opts.work) return null;   // 도구 절차 모션 중이면 양보
    if (!S._arriving && typeof v4ActionBusy === 'function' && v4ActionBusy() && !opts.force) return null;
    var chk = v4AnimCheck(name);
    if (!chk.ok) return null;
    var H = S.human, act = H.actions[name];
    var meta = v4AnimMeta(name) || {}, full = meta.duration || 1.5;
    var dur = opts.hold ? (durMs || 1800) / 1000 : Math.max(0.5, Math.min((durMs || 1800) / 1000, full));   // 9차 ⑨: hold = 클립 끝 자세를 durMs 동안 유지
    if (V4ANIM.oneshot) v4AnimEndOneShot(false);
    var prev = H.current;
    if (prev && prev !== act && prev.isRunning()) prev.fadeOut(0.16);
    act.reset(); act.enabled = true;
    act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true;
    act.setEffectiveWeight(1); act.setEffectiveTimeScale(opts.timeScale || 1);
    act.fadeIn(0.14); act.play();
    H.current = act;
    var _osId = ++V4ANIM.seq;
    v4StrLog(V4STR.oneshotLog, 30, { name: name });
    V4ANIM.oneshot = { id: _osId, name: name, t0: performance.now(), until: performance.now() + dur * 1000, dur: dur, opts: opts };
    setTimeout(function(){ if (V4ANIM.oneshot && V4ANIM.oneshot.id === _osId){ try { v4AnimEndOneShot(true); } catch (eOs) {} } }, Math.round(dur * 1000) + 40);   /* 프레임이 느린 기기에서도 확실히 복귀 */
    if (opts.target && opts.target.x != null && opts.face !== false){
      try { mvFaceTo(opts.target.x, opts.target.z); } catch (eTg) {}   // 1단계 코어: Movement 작업 응시
    }
    if (opts.sfx){ try { v4Sfx(opts.sfx); } catch (eSx) {} }
    return { ok: true, name: name, dur: dur };
  }
  function v4AnimEndOneShot(restore){
    var os = V4ANIM.oneshot; if (!os) return;
    V4ANIM.oneshot = null;
    if (restore === false || !S.human) return;
    var H = S.human;
    var act = H.actions && H.actions[os.name];
    if (act && act.isRunning()){ try { act.fadeOut(0.18); } catch (eF) {} }
    try { if (H.model) H.model.rotation.x = 0; } catch (eR) {}
    try {
      var moving = !!(S.tapActive || S.strolling || S.mode === 'Walk');
      if (MOVE_ON && window.Movement && !S.tapActive && (S.strolling || v4EscortActive())){ var _mh = Movement.get('human'); moving = !!(_mh && _mh.frameSpd > 0.08); }
      var nm = moving ? (CLIP_MAP[S.strolling ? 'Stroll' : 'Walk'] || CLIP_MAP.Walk).human : (CLIP_MAP[S.mode] || CLIP_MAP.Idle).human;
      if (!H.actions[nm]) nm = 'Idle';
      if (H.current !== H.actions[nm]) crossFadeTo(H, nm, 0.2, false);
      applyTimescales();
    } catch (eC2) {}
  }
  function v4AnimTick(dt, now){
    var os = V4ANIM.oneshot;
    if (!os) return;
    var moving = !!(S.tapActive || S.strolling || S.mode === 'Walk');
    if (MOVE_ON && window.Movement && !S.tapActive && (S.strolling || v4EscortActive())){   // 산책 중 작업·눈맞춤처럼 실제로 멈춰 있으면 동작을 끝까지 보여 준다
      var _mh = Movement.get('human'); moving = !!(_mh && _mh.frameSpd > 0.08 && now > (os.t0 || 0) + 300);   // 도착 직후 0.3초는 감속 중
    }
    if ((V36_TOOL.anim && V36_TOOL.anim.os !== os.id) || moving){ v4AnimEndOneShot(true); return; }
    if (now >= os.until){ v4AnimEndOneShot(true); }
  }
  function v4AnimRunClipName(){
    return null;   // 10차 ①: anim_pack Run 은 다리가 겹쳐 제외 — 뛰기는 WR_Running_4 가 맡는다 (V4ANIM_CLIPS.Run 은 v4AnimCheck('Run') 판정용으로 유지)
  }
  function v4WrPass(key){
    var c = V4WR_CLIPS[key];
    return c.knee[0] >= 0.110 && c.knee[1] >= 0.045 && c.knee[2] === 0 && c.slip[V4WR.gate] <= 0.08;
  }
  function v4WrTs(v, spd, kind){ var L = V4WR_TS[kind]; return Math.max(L[0], Math.min(L[1], spd / v)); }
  /* 동행 짝: 두 클립 다 통과 · 산책 속도에서 배속이 범위 안 · 보폭 비 0.70~1.40 → 강아지 클립 이름 (없으면 null) */
  function v4WrPair(key, type, g){
    var c = V4WR_CLIPS[key], d = V4WR_DOG[type], names = ['Walk', 'Trot'], spd = 0.55, L = V4WR_TS.walk, i, nm, ts, r;
    if (!d || !v4WrPass(key)) return null;
    ts = spd / c.v[g]; if (ts < L[0] || ts > L[1]) return null;
    for (i = 0; i < 2; i++){
      nm = names[i]; ts = spd / d[nm][0]; r = (c.v[g] * c.dur) / (d[nm][0] * (nm === 'Walk' ? 1.25 : 0.8));
      if (d[nm][1] <= 0.08 && ts >= L[0] && ts <= L[1] && r >= 0.70 && r <= 1.40) return nm;
    }
    return null;
  }
  function v4WrPool(kind, g, dogType){   // dogType 이 있으면 짝이 있는 클립만
    return Object.keys(V4WR_CLIPS).filter(function(k){
      var c = V4WR_CLIPS[k];
      return c.kind === kind && (c.g === 'a' || c.g === g) && v4WrPass(k) && (!dogType || !!v4WrPair(k, dogType, g));
    });
  }
  function v4WrAttach(ch, gltf){
    if (!V4WR.pack || !ch || !gltf || ch.__wr) return;
    ch.__wr = 'rig_mismatch';
    var ob = {}, hips = null, ok = true;
    gltf.scene.traverse(function(o){ if (o.isBone){ ob[o.name] = 1; if (!hips && /hips$/i.test(o.name || '')) hips = o; } });
    V4WR.pack.scene.traverse(function(o){ if (o.isBone && !ob[o.name]) ok = false; });
    if (!ok || !hips) return;   // 비-mixamorig 의상은 기존 걸음 그대로
    var saved = hips.position.clone(), clips;
    if (ch.hipsRest) hips.position.fromArray(ch.hipsRest);   // 리타겟은 rest Hips 기준 (v4AnimAttach 와 같은 규칙)
    try { clips = retargetAnimPack(V4WR.pack, gltf); } finally { hips.position.copy(saved); }
    Object.keys(V4WR_CLIPS).forEach(function(k){ if (clips[k]){ clips[k].name = 'WR_' + k; ch.actions['WR_' + k] = ch.mixer.clipAction(clips[k]); } });
    ch.__wr = 'ok';
    v4WrGround(ch);
  }
  /* 걷기·달리기 클립을 이 옷의 신발에 맞춰 바닥에 놓는다(ground_clip.js — 3D 스튜디오와 같은 규칙). 옷마다 한 번, 쉬는 틈에 하나씩 만들어 바꿔 끼우고
     매 프레임 계산은 없다. 아직 안 만든 클립은 원래 모션으로 걷고, 재생 중인 클립은 멈춘 뒤에 바꾼다. */
  function v4WrGround(ch){
    if (!ch.footRuler) return;
    var keys = Object.keys(V4WR_CLIPS).filter(function(k){
      var c = V4WR_CLIPS[k]; return k === V4WR.fix.walk || k === V4WR.fix.run || (v4WrPass(k) && (c.g === 'a' || c.g === V37.gender)); });
    ch.wrGrounded = [];
    (function step(){
      setTimeout(function(){
        if (S.human !== ch || !keys.length) return;
        var k = keys.shift(), old = ch.actions['WR_' + k], clip;
        if (old && old.isRunning()) keys.push(k);
        else if (old) try {
          clip = groundClip(ch.footRuler, old.getClip());
          ch.mixer.uncacheAction(old.getClip());
          ch.actions['WR_' + k] = ch.mixer.clipAction(clip);
          ch.wrGrounded.push(k);
        } catch (e) { V4WR.errors.push('ground:' + k + ':' + (e && e.message || e)); }
        step();
      }, 150);
    })();
  }
  function v4WrOnHuman(ch){ V4WR.sel = null; try { v4WrAttach(ch, ch.gltf); } catch (e) { V4WR.errors.push('attach:' + (e && e.message || e)); } }
  function v4WrKick(){   // lazy load 1회 — 쓸 클립이 하나도 없으면 받지 않는다
    if (!MOVE_ON || V4WR.state !== 'idle') return;
    if (!V4WR.fix.walk && !V4WR.fix.run && !Object.keys(V4WR_CLIPS).some(v4WrPass)) return;
    V4WR.state = 'loading';
    var _twr = window.__w3dTrial && window.__w3dTrial.wr;   // v4Trial: 게임 묶음에 없는 걸음을 골랐으면 스튜디오 묶음(같은 뼈대)으로
    loadGLB((_twr && _twr.pack) || 'assets/anim/walkrun_pack.glb', (_twr && _twr.pack && _twr.ver) || 'p8').then(function(g){ V4WR.pack = g; V4WR.state = 'ready'; if (S.human) v4WrOnHuman(S.human); },
      function(e){ V4WR.state = 'error'; V4WR.errors.push('load:' + (e && (e.message || e.type) || 'error')); });
  }
  /* 사람 걸음 1프레임: 섰다가 새로 움직일 때만 걷기·달리기를 1개씩 뽑고, 배속은 매 프레임 실제 속도로. false = 기존 걸음을 쓰라는 뜻 */
  function v4WrGait(H, kind, spd, fade){
    if (H.__wr !== 'ok') return false;
    if (kind === 'run' && !v4AnimCheck('Run').ok) kind = 'walk';   // 10차 ③: dress_safe 준수 — 원피스는 달리기 클립 0
    var duo = (S.strolling && ESCORT.guest) ? ESCORT.guest.type : '', s = V4WR.sel, pool, c;
    if (!s || s.duo !== duo || H.current === H.actions['Idle']) s = V4WR.sel = { duo: duo };
    if (s[kind] == null){
      pool = V4WR_CLIPS[V4WR.fix[kind]] ? [V4WR.fix[kind]] : v4WrPool(kind, V37.gender, kind === 'run' ? '' : duo);   // 10차 ②: 동행 짝 조건은 걷기에만 (달리기는 짝이 없어 풀이 비었다)
      s[kind] = pool.length ? pool[(Math.random() * pool.length) | 0] : '';
    }
    if (!s[kind]) return false;
    c = V4WR_CLIPS[s[kind]];
    crossFadeTo(H, 'WR_' + s[kind], fade, false);
    H.actions['WR_' + s[kind]].setEffectiveTimeScale(v4WrTs(c.v[V37.gender], spd, c.kind));
    return true;
  }
  /* 동행견 보통 걸음 — 실측 v 로 배속. Walk 배속이 상한을 넘는(발이 끌리는) 속도면 보폭이 큰 Trot 으로 */
  function v4WrGuest(g, dt){
    var d = g && V4WR_DOG[g.type], a = Movement.get('dog'), A = g && g.actions, spd, nm, act;
    if (!d || !a || !g.mixer || !A || !A['Walk']) return false;
    spd = a.frameSpd || 0;
    nm = (A['Trot'] && spd / d.Walk[0] > (g.cur === A['Trot'] ? 1.6 : 1.9)) ? 'Trot' : 'Walk';
    act = A[nm];
    if (g.cur !== act){
      if (g.cur) g.cur.fadeOut(0.18);
      act.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.18).play();
      g.cur = act;
    }
    act.setEffectiveTimeScale(v4WrTs(d[nm][0], spd, 'walk'));
    g.mixer.update(dt);
    return true;
  }
  function v4WrInfo(){
    var H = S.human, o = { gate: V4WR.gate, state: V4WR.state, errors: V4WR.errors.slice(), rig: H ? H.__wr || '' : '', grounded: H ? H.wrGrounded || [] : [], fix: V4WR.fix, sel: V4WR.sel,
      cur: H && H.current ? H.current.getClip().name : null, ts: H && H.current ? +H.current.getEffectiveTimeScale().toFixed(3) : 0, pools: {}, pairs: [] };
    ['m', 'f'].forEach(function(g){
      ['walk', 'run'].forEach(function(k){ o.pools[g + '_' + k] = v4WrPool(k, g); });
      Object.keys(V4WR_DOG).forEach(function(t){ v4WrPool('walk', g, t).forEach(function(k){ o.pairs.push([g, k, t, v4WrPair(k, t, g)]); }); });
    });
    return o;
  }
