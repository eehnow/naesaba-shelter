/* world3d · js/game/yard.js — 운동장 기능 (강·문·이름·들쥐·잡초 등)
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v37PosedBounds(model){
    if (!model) return { h: 1, len: 1, minY: 0 };
    model.updateMatrixWorld(true);
    var bb = new THREE.Box3(), v = new THREE.Vector3(), any = false;
    var inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
    model.traverse(function(o){
      if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      var pos = o.geometry.attributes.position;
      if (o.isSkinnedMesh && (o.applyBoneTransform || o.boneTransform)){
        try { if (o.skeleton && o.skeleton.update) o.skeleton.update(); } catch (eSK) {}
        var fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform';
        var step = Math.max(1, Math.floor(pos.count / 1500));
        for (var i = 0; i < pos.count; i += step){
          v.fromBufferAttribute(pos, i);
          try { o[fn](i, v); } catch (eBT) { continue; }
          v.applyMatrix4(o.matrixWorld); v.applyMatrix4(inv);
          bb.expandByPoint(v); any = true;
        }
      } else {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        var gb = o.geometry.boundingBox;
        for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++){
          v.set(a ? gb.max.x : gb.min.x, b ? gb.max.y : gb.min.y, c ? gb.max.z : gb.min.z);
          v.applyMatrix4(o.matrixWorld); v.applyMatrix4(inv);
          bb.expandByPoint(v); any = true;
        }
      }
    });
    if (!any) bb.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1));
    var s = bb.getSize(new THREE.Vector3());
    return { h: Math.max(0.0001, s.y), len: Math.max(0.0001, Math.max(s.x, s.z)), minY: bb.min.y, minX: bb.min.x, maxX: bb.max.x, minZ: bb.min.z, maxZ: bb.max.z };
  }
  // 스킨드 메시 = 실제 포즈 정점(v37PosedBounds) · 정적 메시 = v35RawBounds
  function v37BoundsOf(root){
    var sk = false; root.traverse(function(o){ if (o.isSkinnedMesh) sk = true; });
    if (sk){
      var pb = v37PosedBounds(root);
      return new THREE.Box3(new THREE.Vector3(pb.minX, pb.minY, pb.minZ), new THREE.Vector3(pb.maxX, pb.minY + pb.h, pb.maxZ));
    }
    return v35RawBounds(root);
  }
  function v37KBdeg(){ if (typeof KB === 'undefined' || !KB) return 0; return ((-KB.ang * 180 / Math.PI) % 360 + 360) % 360; }
  function v37DogH(type){ var k = (V37_SCALE[type] != null) ? V37_SCALE[type] : 0.80; return V37_DOG_BASE * k; }
  function v37HeroList(g){ return V37.list[(g || V37.gender) === 'm' ? 'm' : 'f']; }
  function v37HeroFile(g, id){
    var L = V37.list[g === 'm' ? 'm' : 'f'];
    for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i][3];
    return g === 'm' ? 'm01_hoodie_skyblue' : 'f11_hoodie_skyblue';
  }
  function v37HeroLabel(id, g){ var L = v37HeroList(g); for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i][1] + ' · ' + L[i][2]; return id; }
  function v37HeroName(id, g){ var L = v37HeroList(g); for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i][1]; return id; }
  function v37HeroUrl(g, id){ return V37_CHARS_DIR + v37HeroFile(g, id) + '.glb'; }   /* 67번: 24벌 통합 폴더(개별 lazy load — 현재 착장 1벌만) */
  function v37HeroVer(g, id){ return V37_GLB_VER[v37HeroFile(g, id)] || 'p24f'; }
  function v37LoadHero(g, id){ return loadGLB(v37HeroUrl(g, id), v37HeroVer(g, id)); }
  function v37HeroHas(g, id){ var L = v37HeroList(g); for (var i = 0; i < L.length; i++) if (L[i][0] === id) return true; return false; }
  /* v4Trial — 월드 테스트 전용: 3D 스튜디오에서 고른 옷(파일 이름 → 의상 id). 고른 동안엔 이 옷만 보이고 세이브(avatar)엔 남기지 않는다 */
  function v4TrialHero(){
    var t = window.__w3dTrial && window.__w3dTrial.hero; if (!t) return null;
    var L = V37.list[t.g] || []; for (var i = 0; i < L.length; i++) if (L[i][3] === t.file) return { g: t.g, id: L[i][0] };
    return null;
  }
  function v4TrialReady(){
    var T = window.__w3dTrial; if (!T) return;
    var n = (T.notes || []).slice();
    if (T.hero && !v4TrialHero()) n.unshift('고른 옷은 아직 게임에 없어서 원래 옷으로 보여요');
    window.__w3dTrialToast = function(){ toast(n.length ? n.join(' · ') : '3D 스튜디오에서 고른 걸 보는 중이에요'); };
    if (n.length) window.__w3dTrialToast();
  }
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
  function v37ApplyHero(gender, outfit, silent){
    if (!S.human) return;
    var _th = v4TrialHero();   // v4Trial: 스튜디오 옷을 보는 동안은 그 옷 그대로(내 옷·세이브는 안 바뀜)
    if (_th){
      gender = _th.g; outfit = _th.id;
      if (!V37.busy && V37.gender === _th.g && V37.outfit === _th.id && S.human.gltf){ if (!silent) toast('스튜디오 옷을 보는 중이에요 — 위의 원래대로를 누르면 내 옷으로'); v37SyncHeroUI(); return; }
    }
    if (V37.busy){ V37.pend = { gender: gender, outfit: outfit, silent: silent }; return; }   // 2026-12-26: 빠른 연타 — 불러오는 중이면 마지막 요청을 대기했다가 이어서 적용
    var g = (gender === 'm' || gender === 'f') ? gender : V37.gender;
    var id = outfit || V37.outfit;
    if (!v37HeroHas(g, id)) id = 'hoodie_skyblue';
    V37.busy = true; V37.busyTo = { g: g, id: id };
    v37LoadHero(g, id).then(function(gltf){
      V37.busy = false; V37.busyTo = null;
      if (!S.human) return;
      var prev = S.human, o = prev.root;
      var ch = setupChar(gltf, { x: o.position.x, z: o.position.z, rotY: o.rotation.y, brighten: true }, HUMAN_H, false);
      ch.key = 'human';
      try { S.scene.remove(prev.root); v4AORemove(prev.root); } catch (e) {}   // 9차 ⑦: 발밑 그림자도 바로
      try { prev.mixer.stopAllAction(); } catch (e2) {}
      try { prev.root.traverse(function(o){ if (o.isMesh){ if (o.geometry) o.geometry.dispose(); if (o.material){ if (o.material.map) o.material.map.dispose(); o.material.dispose(); } } }); } catch (eD) {}
      S.human = ch;
      try { if (MOVE_ON) Movement.bindHuman(S.human.root); } catch (eMvHb) {}   // 1단계 코어: 외형 교체 시 새 사람 root 로 재바인딩
      V37.gender = g; V37.outfit = id;
      try { v4AnimOnHuman(ch, gltf); } catch (eAn0) {}   /* 2026-12-28 최종: anim_pack 11클립 재리타겟(안전 태그·리그 불일치 자동 스킵) */
      try { crossFadeTo(ch, (CLIP_MAP[S.mode] || CLIP_MAP.Idle).human, 0.01, true); applyTimescales(); } catch (e3) {}
      try { vCapeSync(); } catch (eCap) {}   /* 67번: 전설 케이프 의상이면 골드 망토 + 반짝이 */
      if (!_th && typeof ST !== 'undefined' && ST.data){ ST.data.avatar = { gender: V37.gender, outfit: V37.outfit, _ts: Date.now() }; try { stSave(); } catch (e4) {} }
      v37FillHeroUI(); v37SyncHeroUI();
      if (!silent) toast('입었어요 — ' + v37HeroLabel(id, g));
      if (V37.pend){
        var pq = V37.pend; V37.pend = null;
        var qg = (pq.gender === 'm' || pq.gender === 'f') ? pq.gender : V37.gender;
        var qo = pq.outfit || V37.outfit;
        if (qg !== V37.gender || qo !== V37.outfit) v37ApplyHero(qg, qo, pq.silent);
      }
    }, function(){ V37.busy = false; V37.busyTo = null; V37.pend = null; v4scRender(); toast('아바타를 불러오지 못했어요'); });
  }
  function v37SyncHeroUI(){
    var el = document.querySelectorAll('[data-v37o]');
    for (var i = 0; i < el.length; i++){
      var on = el[i].getAttribute('data-v37o') === V37.outfit && el[i].getAttribute('data-v37g') === V37.gender;
      el[i].classList.toggle('on', on); el[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var ge = document.querySelectorAll('[data-v37gen]');
    for (var j = 0; j < ge.length; j++){ var onG = ge[j].getAttribute('data-v37gen') === V37.gender; ge[j].classList.toggle('on', onG); ge[j].setAttribute('aria-pressed', onG ? 'true' : 'false'); }
    try { v37SyncMiniUI(); } catch (eM) {}
    try { v4scRender(); } catch (eSc) {}
  }
  function v37FillHeroUI(){
    var lb = document.getElementById('v37OutfitList'); if (!lb) return;
    if (lb.getAttribute('data-g') === V37.gender) return;
    lb.setAttribute('data-g', V37.gender);
    lb.innerHTML = '';
    v37HeroList(V37.gender).forEach(function(p){
      var b = document.createElement('button'); b.type = 'button'; b.className = 'w-item';
      var artId = ({ hoodie_skyblue: 'cloth_old_hoodie', coverall: 'outfit_suit', overalls_tee: 'cloth_maid_apron', shorts_tee: 'outfit_tshirt', volunteer_vest: 'outfit_vest' })[p[0]] || 'outfit_tshirt';
      /* 67번: 전 24벌 2D 모델 포즈 WebP 1:1 (work/thumbs_pose/webp24 → assets/thumbs_pose) */
      var _imgSrc = 'assets/thumbs_pose/' + V37.gender + '_' + p[0] + '.webp?v=p24';
      b.innerHTML = '<img src="' + _imgSrc + '" alt="" loading="lazy"><span>' + escAttr(p[1] + (p[2] === '일반' ? '' : ' · ' + p[2])) + '</span>';   // #86 노란 우비 등 등급 표기
      b.setAttribute('data-v37o', p[0]); b.setAttribute('data-v37g', V37.gender);
      b.addEventListener('click', function(){ v4WearTry(null, p[0]); });
      lb.appendChild(b);
    });
  }
  function v37BuildHeroUI(){
    var box = document.getElementById('w-v2'); if (!box) return;
    if (!box.__v37){
      box.__v37 = true;
      box.innerHTML = '';
      var gRow = document.createElement('div'); gRow.style.cssText = 'display:flex;gap:6px;width:100%;margin:2px 0 6px;justify-content:center';
      [['f', '여'], ['m', '남']].forEach(function(gg){
        var b = document.createElement('button'); b.type = 'button'; b.className = 'w-item';
        b.innerHTML = '<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><circle cx="20" cy="13" r="8" fill="#f5d3b3" stroke="#c99a72" stroke-width="2"/><path d="M9 37 q0 -15 11 -15 q11 0 11 15z" fill="' + (gg[0] === 'f' ? '#f2a8c6' : '#7fb3e0') + '" stroke="' + (gg[0] === 'f' ? '#c47496' : '#4f7fae') + '" stroke-width="2"/></svg><span>' + gg[1] + '</span>';
        b.setAttribute('data-v37gen', gg[0]); b.style.minWidth = '74px';
        b.addEventListener('click', function(){ v37ApplyHero(gg[0], null); });
        gRow.appendChild(b);
      });
      box.appendChild(gRow);
      var listBox = document.createElement('div'); listBox.id = 'v37OutfitList';
      listBox.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;width:100%;justify-content:center';
      box.appendChild(listBox);
    }
    v37FillHeroUI(); v37SyncHeroUI();
  }
  function v37InitHero(){
    try {
      var av = (typeof ST !== 'undefined' && ST.data && ST.data.avatar) || null;
      var g = null, o = null;
      if (av){ if (av.gender === 'm' || av.gender === 'f') g = av.gender; o = av.outfit || null; }
      if (!g && typeof NET !== 'undefined' && NET.profile && NET.profile.avatar_base) g = (NET.profile.avatar_base === 'boy') ? 'm' : 'f';
      if (!g) g = 'f';
      if (o && !v37HeroHas(g, o) && typeof V4_OLD_OUTFIT_MAP !== 'undefined' && V4_OLD_OUTFIT_MAP[o]){   /* 67번: 옛 구매/착장 id 하위호환 */
        var _mp = V4_OLD_OUTFIT_MAP[o]; if (v37HeroHas(_mp.g, _mp.id)){ g = _mp.g; o = _mp.id; }
      }
      if (!o || !v37HeroHas(g, o)) o = 'hoodie_skyblue';
      /* v4 QA Q12(12-28): 옛 착장 id가 남아 있으면 최신 24벌 id로 정리해 저장 */
      try {
        if (ST.data && (!ST.data.avatar || ST.data.avatar.gender !== g || ST.data.avatar.outfit !== o)){
          ST.data.avatar = { gender: g, outfit: o, _ts: Date.now() }; stSave();
        }
      } catch (eAvN) {}
      v37BuildHeroUI();
      try { vCapeSync(); } catch (eCap0) {}
      if (!S.human){ return; }
      if (g !== V37.gender || o !== V37.outfit){ v37ApplyHero(g, o, true); return; }
      v37SyncHeroUI();
    } catch (e) { try { v37BuildHeroUI(); } catch (e2) {} }
  }
  function v37BarOutfit(dir){
    var g = (V37.busy && V37.busyTo) ? V37.busyTo.g : V37.gender;
    var cur = (V37.busy && V37.busyTo) ? V37.busyTo.id : V37.outfit;
    var L = v37HeroList(g), i = 0;
    for (var k = 0; k < L.length; k++) if (L[k][0] === cur) i = k;
    do { i = (i + dir + L.length) % L.length; } while (!v4WearOwned(L[i][0]));   // 가진 옷만 넘겨 본다 (기본 옷은 늘 있다)
    v37ApplyHero(g, L[i][0], true); toast('의상 — ' + L[i][1] + ' · ' + L[i][2]);
  }
  function v4Outfits24(){
    var out = [];
    [['f', '여'], ['m', '남']].forEach(function(gg){
      var g = gg[0];
      v37HeroList(g).forEach(function(p){
        out.push({ id: 'of_' + g + '_' + p[0], g: g, gLabel: gg[1], oid: p[0], name: p[1], grade: p[2], file: p[3],
                   img: 'assets/thumbs_pose/' + g + '_' + p[0] + '.webp?v=p24' });
      });
    });
    return out;
  }
  function v4OutfitById(id){ var a = v4Outfits24(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function v4OutfitWearing(o){ return !!(o && V37.outfit === o.oid && V37.gender === o.g); }
  function vCapeMat(vc){
    /* 67번: 매트 골드 유지 + 은은한 황금빛 emissive 광택(전설 느낌) */
    return new THREE.MeshStandardMaterial({ color: 0xC6911F, metalness: 0.14, roughness: 0.68, emissive: new THREE.Color(0x6a4206), emissiveIntensity: 0.26, side: THREE.DoubleSide, vertexColors: !!vc });
  }
  function vCapeRemove(){
    if (VCAPE.group){
      if (VCAPE.group.parent) VCAPE.group.parent.remove(VCAPE.group);
      VCAPE.group.traverse(function(o){ if (o.isMesh || o.isPoints){ try { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); } catch (e) {} } });
      VCAPE.group = null;
    }
    VCAPE.spark = null;
  }
  function vCapeAdd(){
    if (!VCAPE.on) return false;   // 9차 ①
    vCapeRemove();
    if (!S.human || !S.human.model) return false;
    var model = S.human.model;
    var bone = model.getObjectByName('mixamorigSpine2') || model.getObjectByName('mixamorig:Spine2') || model.getObjectByName('mixamorigSpine1') || model.getObjectByName('mixamorig:Spine1');
    var neck = model.getObjectByName('mixamorigNeck') || model.getObjectByName('mixamorig:Neck');
    var hips = model.getObjectByName('mixamorigHips') || model.getObjectByName('mixamorig:Hips');
    if (!bone || !neck || !hips) return false;
    try { if (S.human.mixer) S.human.mixer.update(0.02); } catch (eM) {}
    S.human.root.updateMatrixWorld(true);
    var sc = (S.human.height || 0.80) / 1.80;
    var pNeck = new THREE.Vector3(); neck.getWorldPosition(pNeck);
    var pHips = new THREE.Vector3(); hips.getWorldPosition(pHips);
    var pSpine = new THREE.Vector3(); bone.getWorldPosition(pSpine);
    var cx = pSpine.x, cz = pSpine.z;            // 아래쪽(등) 중심
    var nx = pNeck.x, nz = pNeck.z;              // 67번: 위쪽(목) 중심 — 목·어깨 살 틈 최소화 밀착
    var yTop = pNeck.y + 0.020 * sc;             // 67번: 넥라인을 머리카락 끝(어깨선)에 딱 맞닿게 올림
    var yBot = pHips.y - 0.125 * sc;
    var Lc = yTop - yBot;
    /* 67번: 망토가 향할 '등 뒤' 방향을 양팔 뼈 실측으로 계산 — f_cape 180° 앞뒤 반전 자동 교정(여·남 공통) */
    var laB = model.getObjectByName('mixamorigLeftArm') || model.getObjectByName('mixamorig:LeftArm');
    var raB = model.getObjectByName('mixamorigRightArm') || model.getObjectByName('mixamorig:RightArm');
    var phi = 0, fwdX = 0, fwdZ = 1;
    if (laB && raB){
      var pLa = new THREE.Vector3(), pRa = new THREE.Vector3();
      laB.getWorldPosition(pLa); raB.getWorldPosition(pRa);
      var lx = pLa.x - pRa.x, lz = pLa.z - pRa.z, ll = Math.hypot(lx, lz) || 1;
      lx /= ll; lz /= ll;
      phi = Math.atan2(lz, lx);                  // θ=0(등 뒤) 회전각 — 등 뒤 방향 = (lz, -lx)
      fwdX = -lz; fwdZ = lx;                     // 정면 = left × up
    }
    /* 반지름 프로파일 [v, m] : 67번 목 밀착 */
    var RPROF = [[0.00, 0.079], [0.020, 0.158], [0.050, 0.230], [0.09, 0.272], [0.14, 0.298], [0.22, 0.316],
                 [0.33, 0.332], [0.45, 0.352], [0.60, 0.374], [0.76, 0.394], [0.89, 0.410], [1.00, 0.426]];
    var TPROF = [[0.00, 0.80], [0.03, 1.06], [0.06, 1.32], [0.10, 1.50], [0.16, 1.66], [0.26, 1.80], [0.42, 1.90],
                 [0.62, 1.97], [0.82, 2.02], [1.00, 2.06]];
    function prof(table, v){
      if (v <= table[0][0]) return table[0][1];
      for (var i = 1; i < table.length; i++){
        if (v <= table[i][0]){
          var t = (v - table[i - 1][0]) / (table[i][0] - table[i - 1][0]);
          t = t * t * (3 - 2 * t);
          return table[i - 1][1] * (1 - t) + table[i][1] * t;
        }
      }
      return table[table.length - 1][1];
    }

    var NU = 96, NV = 52;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array((NU + 1) * (NV + 1) * 3);
    var colr = new Float32Array((NU + 1) * (NV + 1) * 3);
    var idx = [];
    var k = 0;
    for (var j = 0; j <= NV; j++){
      var v = j / NV;
      var y = yTop - Lc * v;
      var thMax = prof(TPROF, v);
      var r0 = prof(RPROF, v) * sc;
      for (var i = 0; i <= NU; i++){
        var u = i / NU * 2 - 1;
        var th = u * thMax;
        var pleat = 0.68 * Math.sin(th * 5.2 + 0.30 + 0.45 * v) + 0.32 * Math.sin(th * 8.8 + 1.55 - 0.30 * v);
        var amp = (0.004 + 0.060 * Math.pow(v, 1.12)) * sc;
        var rr = r0 + pleat * amp;
        var mv = Math.min(1, v / 0.22); mv = mv * mv * (3 - 2 * mv);   // 67번: 목 중심 → 등(Spine) 중심으로 부드럽게 이동
        var bxc = nx + (cx - nx) * mv, bzc = nz + (cz - nz) * mv;
        var x = bxc + rr * Math.sin(th + phi);
        var z = bzc - rr * Math.cos(th + phi);
        var yy = y;
        yy -= 0.020 * sc * Math.cos(th * 0.85) * v * v;
        yy += 0.008 * sc * pleat * v * v;
        pos[k * 3] = x; pos[k * 3 + 1] = yy; pos[k * 3 + 2] = z;
        var kd = 0.5 + 0.5 * pleat;
        var shade = (0.30 + 0.70 * kd) * (1 - 0.05 * v);
        colr[k * 3] = shade; colr[k * 3 + 1] = shade; colr[k * 3 + 2] = shade;
        k++;
      }
    }
    for (var jj = 0; jj < NV; jj++){
      for (var ii = 0; ii < NU; ii++){
        var a0 = jj * (NU + 1) + ii, b0 = a0 + 1, c0 = a0 + (NU + 1), d0 = c0 + 1;
        idx.push(a0, c0, b0, b0, c0, d0);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    var mat = vCapeMat(true);
    var matTrim = vCapeMat(false);
    var grp = new THREE.Group(); grp.name = 'GOLD_CAPE';
    var sheet = new THREE.Mesh(geo, mat); sheet.name = 'capeSheet'; sheet.frustumCulled = false; sheet.castShadow = false; sheet.receiveShadow = false;
    grp.add(sheet);

    var bandGeo = new THREE.TorusGeometry(0.083 * sc, 0.012 * sc, 10, 30);
    var band = new THREE.Mesh(bandGeo, matTrim);
    band.rotation.x = Math.PI / 2;
    band.position.set(nx, yTop - 0.004 * sc, nz);
    band.castShadow = false; band.receiveShadow = false;
    grp.add(band);

    var claspGeo = new THREE.SphereGeometry(0.024 * sc, 18, 14);
    var clasp = new THREE.Mesh(claspGeo, matTrim);
    clasp.position.set(nx + fwdX * 0.086 * sc, yTop - 0.012 * sc, nz + fwdZ * 0.086 * sc);
    clasp.castShadow = false; clasp.receiveShadow = false;
    grp.add(clasp);

    /* 67번: 전설 케이프 반짝이 — 천 위를 천천히 스치는 미세 금가루 10개 (Points 1개 · 초경량 GPU) */
    var NS = (typeof V4Q !== 'undefined' && V4Q.tier === 'low') ? 4 : 10;   /* 2026-12-28 최종: 저사양 포인트 최소화 */
    var spPos = new Float32Array(NS * 3), spCol = new Float32Array(NS * 3), spPh = [];
    for (var si = 0; si < NS; si++){
      var sv = 0.08 + 0.80 * ((si * 0.6180339887) % 1);
      var su = (((si * 0.3819660113) % 1) * 2 - 1) * 0.86;
      var sth = su * prof(TPROF, sv) + phi;
      var sr = prof(RPROF, sv) * sc * 1.045;
      var smv = Math.min(1, sv / 0.22); smv = smv * smv * (3 - 2 * smv);
      var sbx = nx + (cx - nx) * smv, sbz = nz + (cz - nz) * smv;
      var sby = yTop - Lc * sv + 0.006 * sc;
      spPos[si * 3] = sbx + sr * Math.sin(sth); spPos[si * 3 + 1] = sby; spPos[si * 3 + 2] = sbz - sr * Math.cos(sth);
      spCol[si * 3] = 1; spCol[si * 3 + 1] = 0.92; spCol[si * 3 + 2] = 0.62;
      spPh.push({ ph: si * 1.37, sp: 0.55 + 0.35 * ((si * 0.37) % 1) });
    }
    var spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
    var spMat = new THREE.PointsMaterial({ size: 0.036 * (sc / 0.444), map: vCapeDotTex(), vertexColors: true, transparent: true, opacity: 1.0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    var spark = new THREE.Points(spGeo, spMat);
    spark.name = 'capeSpark'; spark.frustumCulled = false;
    grp.add(spark);
    VCAPE.spark = { pts: spark, n: NS, base: spPos.slice(0), ph: spPh, top: yTop, sc: sc };

    S.scene.add(grp);
    grp.updateMatrixWorld(true);
    bone.updateMatrixWorld(true);
    if (typeof bone.attach === 'function') bone.attach(grp); else { grp.parent.remove(grp); bone.add(grp); }
    VCAPE.group = grp;
    return true;
  }
  function vCapeSync(){   // 현재 입은 의상이 케이프면 Spine2 에 망토 attach, 아니면 제거
    if (!VCAPE.on){ vCapeRemove(); return; }   // 9차 ①
    if (V37.outfit === 'cape') vCapeAdd(); else vCapeRemove();
  }
  function vCapeSet(on){
    VCAPE.on = !!on;
    vCapeSync();
  }
  function vCapeDotTex(){
    if (VCAPE.dotTex) return VCAPE.dotTex;
    var c = document.createElement('canvas'); c.width = 32; c.height = 32;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,252,235,1)'); gr.addColorStop(0.42, 'rgba(255,228,140,0.92)'); gr.addColorStop(1, 'rgba(255,200,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    var tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; VCAPE.dotTex = tx; return tx;
  }
  function vCapeTick(dt, now){
    if (!VCAPE.on) return;   // 9차 ①
    if (!VCAPE.group || !VCAPE.spark) return;
    var sp = VCAPE.spark, pos = sp.pts.geometry.attributes.position, col = sp.pts.geometry.attributes.color;
    if (!pos || !col) return;
    var t = (now || 0) / 1000, arr = pos.array, carr = col.array, sc = sp.sc || 0.444;
    for (var i = 0; i < sp.n; i++){
      var p = sp.ph[i];
      var drift = ((t * 0.018 * p.sp + p.ph * 0.07) % 1);
      arr[i * 3] = sp.base[i * 3] + Math.sin(t * 0.8 + p.ph) * 0.010 * sc;
      arr[i * 3 + 1] = sp.base[i * 3 + 1] + (drift - 0.35) * 0.07 * sc;
      arr[i * 3 + 2] = sp.base[i * 3 + 2] + Math.cos(t * 0.65 + p.ph * 1.3) * 0.008 * sc;
      var tw = 0.55 + 0.45 * Math.sin(t * 1.9 * p.sp + p.ph * 2.1);
      var fade = Math.sin(Math.PI * drift);
      var b = Math.max(0.30, tw * (0.45 + 0.55 * fade));
      carr[i * 3] = b; carr[i * 3 + 1] = b * 0.90; carr[i * 3 + 2] = b * 0.55;
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }
  function v37FixNpcDefs(){
    if (typeof OUTDOOR_NPCS === 'undefined' || !OUTDOOR_NPCS.length) return;
    OUTDOOR_NPCS.forEach(function(n){
      if (n.key === 'lucky'){ n.model = 'baekgu'; n.type = 'rigged'; n.kind = 'dog'; }
      else if (n.key === 'semo'){ n.model = 'golden_retriever'; n.type = 'pets16'; n.kind = 'dog'; }
      else if (n.key === 'leo'){ n.model = 'assets/pets_fix/cat_cheese_rigged_v4_stretchfix.glb'; n.type = 'rigged'; n.kind = 'cat'; }
      else if (n.key === 'jhope'){ n.model = 'assets/pets_fix/cat_cheese_rigged_v4_stretchfix.glb'; n.type = 'rigged'; n.kind = 'cat'; n.variantTex = 'cat_mackerel'; }
      else if (n.key === 'neo'){ n.model = 'cat_chubby'; n.type = 'pets16'; n.kind = 'cat'; n.variantTex = 'cat_caramel'; }
      else if (n.key === 'mungkeu'){ n.model = 'pyrenees_chow'; n.type = 'pets16'; n.kind = 'dog'; n.tint = 'charcoal'; }
    });
    var hasM = false; OUTDOOR_NPCS.forEach(function(n){ if (n.key === 'mungkeu') hasM = true; });
    if (!hasM) OUTDOOR_NPCS.push({ key: 'mungkeu', name: '뭉크', kind: 'dog', type: 'pets16', model: 'pyrenees_chow', mx: 335, my: 320, scale: 1.0, tint: 'charcoal', roam: 0.5 });
  }
  function v37ApplyNpcLook(n, root){
    // #84: 제이홉 = 고등어 태비 (cat_cheese UV 아틀라스에 cat_mackerel 텍스처) · 뭉크 = 딥 차콜
    if (!root) return;
    // 공유 재질(견사 아이와 같은 SkinnedMesh 재질)을 건드리지 않도록 NPC 전용으로 복제
    root.traverse(function(o){ if (o.isMesh && o.material && !o.material.__v37c){ o.material = o.material.clone(); o.material.__v37c = 1; } });
    if (n.key === 'jhope'){
      var uvMat = 'cat_cheese_v4_material';
      var tex = null; try { tex = ROSTER.texCache['__mackerel'] || null; } catch (e0) {}
      var apply = function(t){
        if (!t) return;
        root.traverse(function(o){ if (o.isMesh && o.material && o.material.name === uvMat){ o.material = o.material.clone(); o.material.map = t; o.material.color.setRGB(1, 1, 1); if (o.material.emissive) o.material.emissiveIntensity = 0; o.material.needsUpdate = true; } });
      };
      if (tex) apply(tex);
      else {
        var tl = new THREE.TextureLoader();
        tl.load(V37_NPC_TEX.jhope + '?v=' + ASSET_V, function(t){ t.flipY = false; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; try { ROSTER.texCache['__mackerel'] = t; } catch (e1) {} apply(t); }, undefined, function(){});
      }
      return;
    }
    if (n.key === 'mungkeu'){
      // 딥 차콜(검정) 털 — 원본 텍스처 위에 그레이스케일·어둡게
      root.traverse(function(o){
        if (o.isMesh && o.material && o.material.map){
          if (o.material.map && !o.material.__v37ch){ o.material = o.material.clone(); o.material.map = v36BrightMap(o.material.map, 'grayscale(1) brightness(0.42) contrast(1.12)'); o.material.__v37ch = 1; }
          o.material.color.setRGB(0.92, 0.92, 0.96);
          if (o.material.emissive) o.material.emissiveIntensity = 0;
          o.material.needsUpdate = true;
        }
      });
    }
  }
  function v37InRiver(x, z){ if (!V37RIV && L && L.river && L.river.polygon) V37RIV = L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }); return !!(V37RIV && pipW(x, z, V37RIV)); }
  function v37InCell(x, z, pad){
    if (!L) return null; pad = pad || 0.1;
    var i, c, a, ca, sa, dx, dz;
    var cells = L.cells || [];
    for (i = 0; i < cells.length; i++){ c = cells[i]; if (!c.center || !c.w || !c.d || c.axisU_deg == null) continue; a = deg(c.axisU_deg); ca = Math.cos(a); sa = Math.sin(a); dx = x - wx(c.center[0]); dz = z - wz(c.center[1]); if (Math.abs(dx * ca + dz * sa) <= wl(c.w) / 2 + pad && Math.abs(-dx * sa + dz * ca) <= wl(c.d) / 2 + pad) return c.id || true; }
    var ex = L.extras || [];
    for (i = 0; i < ex.length; i++){ c = ex[i]; if (!c.center || !c.w || !c.d || c.axisU_deg == null) continue; a = deg(c.axisU_deg); ca = Math.cos(a); sa = Math.sin(a); dx = x - wx(c.center[0]); dz = z - wz(c.center[1]); if (Math.abs(dx * ca + dz * sa) <= wl(c.w) / 2 + pad && Math.abs(-dx * sa + dz * ca) <= wl(c.d) / 2 + pad) return c.id || true; }
    return null;
  }
  function v37InBed(x, z, pad){
    if (!P2.beds || !P2.beds.length) return false; pad = pad || 0.08;
    for (var i = 0; i < P2.beds.length; i++){
      var b = P2.beds[i], a = deg(b.rot || 0), ca = Math.cos(a), sa = Math.sin(a), dx = x - b.center[0], dz = z - b.center[1];
      if (Math.abs(dx * ca + dz * sa) <= b.w / 2 + pad && Math.abs(-dx * sa + dz * ca) <= b.d / 2 + pad) return true;
    }
    return false;
  }
  function v37GroundOK(x, z, tree, needReach){
    if (!CO) return false;
    if (Math.abs(x) > CO.W / 2 - 0.5 || Math.abs(z) > CO.D / 2 - 0.5) return false;
    if (v37InRiver(x, z)) return false;
    if (v37InBed(x, z, tree ? 0.2 : 0.05)) return false;
    if (v37InCell(x, z, 0.1)) return false;
    if (FENCE_POLY && pipW(x, z, FENCE_POLY) && tree) return false;
    if (needReach && NAV.ready && !navReachable(x, z)) return false;
    return true;
  }
  function v37BuildObst(){
    V37OBST = [];
    if (typeof OP !== 'undefined' && OP && OP.props){
      Object.keys(OP.props).forEach(function(k){
        var pr = OP.props[k]; if (!pr || !pr.mesh || pr.legend) return;
        var r = 0.16;
        if (pr.hit && pr.hit.geometry && pr.hit.geometry.parameters){ var p = pr.hit.geometry.parameters; r = Math.max(0.12, Math.min(0.5, Math.max(p.width || 0.2, p.depth || 0.2) * 0.42)); }
        V37OBST.push({ x: pr.mesh.position.x, z: pr.mesh.position.z, r: r });
      });
    }
    (COLL.circs || []).forEach(function(c){ V37OBST.push({ x: c.x, z: c.z, r: c.r }); });
  }
  function v37KennelDist(k, x, z){
    var c = k.cell; if (!c) return Math.hypot(x - k.doorX, z - k.doorZ);
    var a = deg(c.axisU_deg || 0), ca = Math.cos(a), sa = Math.sin(a); var dx = x - k.cx, dz = z - k.cz;
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    var du = Math.max(0, Math.abs(u) - wl(c.w) / 2), dv = Math.max(0, Math.abs(v) - wl(c.d) / 2);
    return Math.hypot(du, dv);
  }
  function v37ActiveKennel(now){
    if (now < ROSTER.muteUntil) return null;
    if (ROSTER.pinKey && now < ROSTER.pinUntil) return ROSTER.kennels[ROSTER.pinKey] || null;
    var H = S.human && S.human.root.position; if (!H) return null;
    var best = null, bd = 0.46;
    Object.keys(ROSTER.kennels).forEach(function(id){
      var k = ROSTER.kennels[id]; if (k.guestOut) return;
      var d = v37KennelDist(k, H.x, H.z);
      if (d < bd){ bd = d; best = k; }
    });
    return best;
  }
  function v37BarEl(){ return document.getElementById('roomBar'); }
  function v37BarShowHtml(html, mode, opts){
    var el = v37BarEl(); if (!el) return;
    el.innerHTML = html; el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
    V37BAR.open = true; V37BAR.mode = mode; V37BAR.t = performance.now();
    var H = S.human && S.human.root.position; V37BAR.hx = H ? H.x : 0; V37BAR.hz = H ? H.z : 0;
    clearTimeout(V37BAR.hideT);
    var ms = (opts && opts.ms) || 0;
    if (ms > 0) V37BAR.hideT = setTimeout(function(){ if (V37BAR.mode === mode) v37HideBar(); }, ms);
  }
  function v37HideBar(){
    var el = v37BarEl(); if (!el) return;
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); el.innerHTML = '';
    V37BAR.open = false; V37BAR.mode = null; V37BAR.k = null; V37BAR.dog = null; V37BAR.slot = null;
    clearTimeout(V37BAR.hideT);
    try { if (typeof V37PLOT !== 'undefined') V37PLOT.slot = null; } catch (e0) {}
  }
  function v37ShowBar(k, dog){
    if (!v37BarEl()) return;
    var h = '';
    if (k){
      var g = (k.cell && k.cell.group === 'R') ? '우견사 ' : '좌견사 ';
      var lb = (k.cell && k.cell.label) ? k.cell.label : k.id;
      h += '<span class="rb-room">' + escAttr(g + lb) + '</span>';
      var names = (k.names && k.names.length) ? k.names : [k.items && k.items[0] ? k.items[0].name : ''];
      names.forEach(function(nm){ if (!nm) return; h += '<button type="button" class="rb-chip" data-rb="walk" data-name="' + escAttr(nm) + '">' + escAttr(nm) + (names.length === 1 ? ' 산책' : '') + '</button>'; });
      h += '<button type="button" class="rb-x" data-rb="close" aria-label="닫기">✕</button>';
      V37BAR.k = k; V37BAR.dog = null; V37BAR.slot = null;
      v37BarShowHtml(h, 'kennel', { ms: 12000 });
    } else if (dog){
      h += '<span class="rb-room">' + escAttr(dog.name || '강아지') + '</span>';
      h += '<button type="button" class="rb-chip" data-rb="pet">쓰다듬기</button>';
      h += '<button type="button" class="rb-x" data-rb="close" aria-label="닫기">✕</button>';
      V37BAR.k = null; V37BAR.dog = dog; V37BAR.slot = null;
      v37BarShowHtml(h, 'dog', { ms: 12000 });
    }
  }
  function v37BindBar(){
    var el = v37BarEl(); if (!el || el.__v37) return; el.__v37 = true;
    el.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-rb],[data-pp]') : null; if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var pp = b.getAttribute('data-pp');
      if (pp){
        var slot = V37BAR.slot;
        if (pp === 'close' || !slot){ v37HideBar(); ROSTER.pinKey = null; ROSTER.pinUntil = 0; return; }
        v37HideBar();
        if (pp === 'harvest'){ v4HarvestAsk(slot); return; }
        // #94/#95: 제자리 즉시 실행 ❌ → 실제 그 식물/밭 앞까지 걸어간 뒤 모션
        var pBar = { slot: slot, act: pp, until: performance.now() + 90000 };   // 멀리서 눌러도 걸어갈 시간 충분히
        S.pendingPlot = walkToPlot(slot) ? pBar : null;
        return;
      }
      var a = b.getAttribute('data-rb');
      if (a === 'close'){ v37HideBar(); ROSTER.pinKey = null; ROSTER.pinUntil = 0; return; }
      if (a === 'walk'){ var nm = b.getAttribute('data-name'); var k = V37BAR.k; v37HideBar(); if (k) v35EscortStart(k.id, nm); return; }
      if (a === 'pet'){ var d = V37BAR.dog; if (d) v4TapDog(d); return; }
    });
  }
  function v37UpdateBar(now){
    if (!V37BAR.open) return;
    var H = S.human && S.human.root.position; if (!H){ v37HideBar(); return; }
    if (V37BAR.mode === 'kennel' && V37BAR.k){
      if (v37KennelDist(V37BAR.k, H.x, H.z) > 1.8) v37HideBar();
    } else if (V37BAR.mode === 'dog' && V37BAR.dog && V37BAR.dog.root){
      if (Math.hypot(H.x - V37BAR.dog.root.position.x, H.z - V37BAR.dog.root.position.z) > 2.0) v37HideBar();
    } else if (V37BAR.mode === 'plot' || V37BAR.mode === 'prop'){
      if (Math.hypot(H.x - V37BAR.hx, H.z - V37BAR.hz) > 0.6) v37HideBar();   // #106: 다른 곳으로 걸어가면 자연스럽게 닫힘
    }
  }
  function v37GradeOf(k){
    if (V37GRADE[k]) return V37GRADE[k];
    if (k.indexOf('lg_') === 0 || /ult_/.test(k)) return '전설';
    if (k.indexOf('nat3_') === 0) return /tree|bush|shrub/.test(k) ? '희귀' : '일반';
    if (k.indexOf('snowcap_') === 0) return '일반';
    if (v4PropBase(k) !== k) return v37GradeOf(v4PropBase(k));
    return '일반';
  }
  function v37PropName(k){
    return opLabel(v4PropBase(k));
  }
  function v37ShowPropInfo(key){
    if (!v37BarEl() || !key) return;
    var gr = v37GradeOf(key);
    var html = (gr && gr !== '일반' ? '<span class="rb-lv">' + escAttr(gr) + '</span>' : '')
      + '<span class="rb-tx"><b>' + escAttr(v37PropName(key)) + '</b></span>'
      + '<button type="button" class="rb-x" data-rb="close" aria-label="닫기">✕</button>';
    V37BAR.k = null; V37BAR.dog = null; V37BAR.slot = null;
    v37BarShowHtml(html, 'prop', { ms: 20000 });   // #106: 가만히 읽을 땐 충분히(20초) 머무름 — 다른 탭·이동·✕ 로 바로 닫힘
  }
  /* v4 QA Q17(12-28): 화단 한 칸의 '심었나' 판정 한 곳으로 통일 — 빈 밭에 물을 주거나 새싹이 생기는 오판 0 */
  function v4PlotPlanted(slot){
    try {
      var rec = v36RecOf(slot); if (!rec || !rec.p) return false;
      var day = v36DayOf(rec); if (!isFinite(day) || day <= 0) return false;
      return true;
    } catch (e) { return false; }
  }
  function v37PlotBarRefresh(slot){
    try { if (typeof V37BAR !== 'undefined' && V37BAR.open && V37BAR.mode === 'plot' && (!slot || V37BAR.slot === slot)) v37ShowPlotPop(slot || V37BAR.slot); } catch (e) {}
  }
  function v37DoPlotAct(slot, act){
    if (!slot || !S.human) return;
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번): 다른 동작 중 농사 모션 금지
    var rec = v36RecOf(slot), day = v36DayOf(rec);
    var planted = v4PlotPlanted(slot);
    if (act === 'plant'){
      if (rec && planted && day > 0){ toast('이미 식물이 자라고 있어요'); return; }
      if (v4Seeds() <= 0){ toast('씨앗이 없어요 — 산책하고 똥을 치우면 씨앗이 나와요'); return; }
      v4TakeSeed(1);
      v4PlantNow(slot);
      return;
    }
    if (act === 'water'){
      /* v4 QA Q17(12-28): 빈 화단(심긴 씨앗 없음)에서는 물주기 차단 — 새싹이 생기지 않는다 */
      if (!rec || !planted || day <= 0){ toast('심은 식물이 없어요 — 먼저 씨앗을 심어 주세요'); v37PlotBarRefresh(slot); return; }
      if (day >= 7){ toast('다 자란 식물이에요 — 수확해 주세요'); return; }
      if (!rec.w) rec.w = [];
      var dk = dayKey();
      if (rec.w.indexOf(dk) >= 0){ toast('오늘은 이미 물을 줬어요 · 내일 또 줘요'); return; }
      var _wDone = function(){
        if (v36RecOf(slot) !== rec || rec.w.indexOf(dk) >= 0) return;   // 그 사이 바뀐 밭 · 이미 준 물 = 지급 0
        rec.w.push(dk); v36SaveSlot(slot); addReward(0, 2);
        toast('물을 줬어요! 내일 또 줘요');
        v36SyncSlot(slot);
        v37PlotBarRefresh(slot);
      };
      if (MOVE_ON){ if (!v4WorkBegin('water:' + slot.id, 2.4, _wDone)) return; mvFaceTo(slot.x, slot.z); }   // 3차 모션: 물을 다 준 뒤 1회 지급
      waterFx(slot);
      try { v4Sfx('clean'); } catch (eS2) {}
      if (!MOVE_ON) _wDone();
      return;
    }
    if (act === 'harvest'){
      if (!rec || day < 7){ toast('아직 다 자라지 않았어요'); return; }
      if (MOVE_ON && !v4WorkBegin('harvest:' + slot.id, 2.2, function(){ if (v36RecOf(slot) === rec && v36DayOf(rec) >= 7) v4HarvestNow(slot, rec); })) return;   // 3차 모션: 삽질이 끝난 뒤 1회 지급
      try { v36PlayTool('harvest', slot, 2.2); } catch (eTh) {}
      if (!MOVE_ON) v4HarvestNow(slot, rec);
      return;
    }
  }
  function v4HarvestNow(slot, rec){
    var legendHit = false;
    try { legendHit = (typeof v35Harvest === 'function') ? v35Harvest(slot) : false; } catch (e) {}
    if (!legendHit){
      var sp = slot.species || (rec && rec.sp);
      try { v4PlantSeen(sp); } catch (ePsn) {}   // 2차 패치: 도감 식물 탭 기록
      slot.rec = null; slot.day = 0;
      setSlotStage(slot, 0);
      addReward(10, 5);
      var _flAdd = false; try { _flAdd = !!(sp && v4FlowerAdd(sp)); } catch (eFlA) {}   // 24번: 수확한 꽃은 꽃 주머니에
      toast('수확 완료! ' + v4WonTx(10) + ' · +5 경험치' + (sp ? ' · ' + v35PlantLabel(sp) : '') + (_flAdd ? ' · 꽃 주머니에 담았어요' : ''));
      sparkleAt(slot.x, 0.28, slot.z);
      try { v4Sfx('coin'); } catch (eS3) {}
      try { var _nbk = nearestDogTo(slot.x, slot.z); if (_nbk) v37BarkFor(_nbk); } catch (eB) {}
    }
  }
  function v4PlantNow(slot){
    if (!slot) return;
    if (!ST.data) stLoadLocal();
    var legUse = false;
    if ((ST.data.legendSeeds || 0) > 0){ legUse = true; ST.data.legendSeeds = (ST.data.legendSeeds || 0) - 1; }
    slot.rec = { p: Date.now(), w: [], sp: null, nb: 1 }; slot.day = 1;
    if (legUse){
      var ults = (typeof PLANT_SETS !== 'undefined' && PLANT_SETS.ult) ? PLANT_SETS.ult : [];
      slot.rec.lsp = ults.length ? ults[(Math.random() * ults.length) | 0] : null;
    } else if (Math.random() < LEGEND_SEED_P){
      try { v4GiveLegendSeed(); } catch (eLs) {}
    }
    setSlotStage(slot, 1);
    addReward(0, 2);
    toast(legUse ? '전설의 씨앗을 심었어요! 다 자라면 전설 식물이 돼요' : '새싹을 심었어요! 하루에 한 단계씩 자라요 · 남은 씨앗 ' + v4Seeds() + '알');
    /* v4 QA Q17(12-28): 심는 즉시 상태 갱신·시각 피드백·도구 모션 확실히 */
    try { sparkleAt(slot.x, 0.16, slot.z); } catch (eSp0) {}
    try { v37PlotBarRefresh(slot); } catch (eRb0) {}
    try { v36PlayTool('plant', slot, 1.1); } catch (eT) {}
    try { v4Sfx('dig'); } catch (eS4) {}
  }
  function v37PlotBedName(slot){
    var bed = slot && slot.bed; if (!bed) return '';
    var id = String(bed.name || bed.id || ''), m = /^([A-Z])-?(\d+)$/.exec(id), n = m ? +m[2] : 0;
    if (bed.kind === 'flower') return '화단 ' + (n || id) + '번';
    var side = m ? ({ L: '왼쪽 ', R: '오른쪽 ', W: '아래 ' }[m[1]] || '') : '';
    return '텃밭 ' + side + (n || id) + '번';
  }
  function v37ClosePlotPop(){ if (V37BAR.open && V37BAR.mode === 'plot') v37HideBar(); V37PLOT.slot = null; }
  function v37ShowPlotPop(slot){
    if (!slot || !v37BarEl()) return;
    V37PLOT.slot = slot; V37BAR.k = null; V37BAR.dog = null; V37BAR.slot = slot;
    var rec = v36RecOf(slot), day = v36DayOf(rec), h = '';
    var bedTx = escAttr(v37PlotBedName(slot));
    var planted = v4PlotPlanted(slot);
    if (!rec || !planted || !isFinite(day) || day <= 0){
      var sdN = 0; try { sdN = v4Seeds(); } catch (eSd0) {}
      h = '<span class="rb-tx"><b>빈 밭</b>' + (bedTx ? '<span class="rb-sub">' + bedTx + '</span>' : '') + '<span class="rb-sub">씨앗 주머니 ' + sdN + '알</span></span>' +
          '<button type="button" class="rb-btn" data-pp="plant">' + (sdN > 0 ? ('씨앗 심기 (' + sdN + '알)') : '씨앗 심기') + '</button>' +
          '<button type="button" class="rb-x" data-pp="close" aria-label="닫기">✕</button>';
    } else {
      var spKey = slot.species || (rec && rec.sp) || null;
      var spName = spKey ? v35PlantLabel(spKey) : '새싹';
      var left = Math.max(0, 7 - day);
      var watered = !!(rec.w && rec.w.indexOf(dayKey()) >= 0);
      if (day >= 7){
        h = '<span class="rb-tx"><b>' + escAttr(spName) + '</b><span class="rb-sub">다 자랐어요</span></span>' +
            '<button type="button" class="rb-btn" data-pp="harvest">수확하기</button>';
      } else {
        h = '<span class="rb-tx"><b>' + escAttr(spName) + ' (' + left + '일 남음)</b>' +
            (watered ? '<span class="rb-sub">오늘 물 줬어요</span>' : (bedTx ? '<span class="rb-sub">' + bedTx + '</span>' : '')) + '</span>';
        if (!watered) h += '<button type="button" class="rb-btn" data-pp="water">물 주기</button>';
      }
      h += '<button type="button" class="rb-x" data-pp="close" aria-label="닫기">✕</button>';
    }
    v37BarShowHtml(h, 'plot', { ms: 20000 });   // #106: 가만히 읽을 땐 충분히(20초) 머무름 — 다른 탭·이동·✕ 로 바로 닫힘
  }
  function v37BindPlotPop(){}   // #106: 별도 plotPop 바 폐지 — v37BindBar 가 data-pp 까지 처리
  function v37UpdatePlotPop(now){}   // #106: 자동 닫힘은 v37BarShowHtml 의 hideT 타이머가 담당
  function v37DeletedList(){ try { var a = JSON.parse(localStorage.getItem(V37DEL_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function v37IsDeleted(key){ return v37DeletedList().indexOf(key) >= 0; }
  function v37MarkDeleted(key){ try { var a = v37DeletedList(); if (a.indexOf(key) < 0){ a.push(key); localStorage.setItem(V37DEL_KEY, JSON.stringify(a.slice(-500))); } } catch (e) {} }
  function v37RotHide(){
    clearTimeout(V36ROT.hideT); V36ROT.pr = null;
    ['opRotBtn', 'opDupBtn', 'opDelBtn', 'opRotDeg'].forEach(function(id){ var e = document.getElementById(id); if (e) e.classList.remove('on'); });
  }
  function v37OpDup(pr){
    if (!pr || !CO) return null;
    var n = 1, key = 'dup_' + n + '_' + pr.key;
    while (OP.props[key]){ n++; key = 'dup_' + n + '_' + pr.key; }
    var placed = null;
    for (var k = 0; k < 8 && !placed; k++){
      var ang = deg(pr.rotDeg || 0) + k * Math.PI / 4;
      var x = pr.x + Math.cos(ang) * 0.65, z = pr.z + Math.sin(ang) * 0.65;
      if (Math.abs(x) > CO.W / 2 - 0.7 || Math.abs(z) > CO.D / 2 - 0.7) continue;
      if (v36DropBad(key, x, z)) continue;
      placed = { x: x, z: z };
    }
    if (!placed) placed = { x: pr.x + 0.65, z: pr.z };   // #82: 바로 옆 +0.65 wu
    var clone = pr.mesh.clone(true);
    clone.position.set(placed.x, pr.mesh.position.y, placed.z);
    clone.rotation.copy(pr.mesh.rotation); clone.scale.copy(pr.mesh.scale);
    S.scene.add(clone);
    v36OpRegister(key, clone, pr.rotDeg);
    var np = OP.props[key];
    if (np){ np.x = placed.x; np.z = placed.z; np.rotDeg = pr.rotDeg; np.mesh.position.set(placed.x, pr.mesh.position.y, placed.z); np.mesh.rotation.y = deg(pr.rotDeg); v36SyncHit(np); }
    rebuildPropColliders(); opSave(); if (NAV.ready) navBuild();
    toast(v37PropName(pr.key) + ' 복제 (' + placed.x.toFixed(2) + ', ' + placed.z.toFixed(2) + ')');
    if (np) v36RotBtnShow(np, 2200);
    return key;
  }
  function v37OpDel(pr){
    if (!pr) return false;
    if (pr.key === 'watering_can_static' || pr.protected){ toast('꼭 필요한 건물·소품은 지울 수 없어요'); return false; }
    if (pr.hit && pr.hit.parent && pr.hit.parent.userData && pr.hit.parent.userData.v36hit) S.scene.remove(pr.hit.parent);
    else if (pr.hit && pr.hit.parent) pr.hit.parent.remove(pr.hit);
    if (pr.mesh && pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
    var i1 = OP_PROPS.indexOf(pr.key); if (i1 >= 0) OP_PROPS.splice(i1, 1);
    delete OP.props[pr.key];
    v37MarkDeleted(pr.key);
    v37RotHide();
    rebuildPropColliders(); opSave(); if (NAV.ready) navBuild();
    toast(v37PropName(pr.key) + ' 삭제');
    return true;
  }
  function v37BindOpMini(){
    var rb = document.getElementById('opRotBtn');
    if (rb && !rb.__v37){
      rb.__v37 = true;
      rb.addEventListener('pointerdown', function(e){
        e.stopPropagation(); e.preventDefault();
        var pr = V36ROT.pr; if (!pr) return;
        V37ROTDRAG.id = e.pointerId; V37ROTDRAG.y0 = e.clientY; V37ROTDRAG.rot0 = pr.rotDeg; V37ROTDRAG.moved = false;
        try { rb.setPointerCapture(e.pointerId); } catch (er) {}
        clearTimeout(V36ROT.hideT);
      });
      rb.addEventListener('pointermove', function(e){
        if (V37ROTDRAG.id !== e.pointerId) return;
        var pr = V36ROT.pr; if (!pr) return;
        var dy = V37ROTDRAG.y0 - e.clientY;
        /* v4.19 (64번): 회전 버튼을 누른 채 드래그 = V37ROTDRAG 1° 단위 슬라이드 정밀 조절 (위로 +1° · 아래로 −1°) */
        if (!V37ROTDRAG.moved && Math.abs(dy) < 5) return;
        V37ROTDRAG.moved = true;
        var nd = v4Norm(V37ROTDRAG.rot0 + Math.round(dy));
        if (nd !== pr.rotDeg){
          pr.rotDeg = nd;
          pr.mesh.rotation.y = deg(pr.rotDeg); v36SyncHit(pr);
          if (OP.drag) OP.drag.srot = pr.rotDeg;
          v36RotBtnPlace(pr);
          var dg = document.getElementById('opRotDeg'); if (dg) dg.textContent = v4RelDisp(pr.rotDeg) + '°';
        }
      });
      var end = function(e){
        if (V37ROTDRAG.id !== e.pointerId) return;
        V37ROTDRAG.id = null;
        var pr = V36ROT.pr; if (!pr) return;
        if (V37ROTDRAG.moved){
          V37ROTDRAG.suppressT = performance.now();   // v4.19 (64번): 1° 드래그 직후 버튼 click 이 90° 로 덮어쓰지 않게
          pr.t = Date.now();
          try { v4PropSave(pr.key); } catch (eSv) {}   // v4.19 (64번): 1° 값 그대로 공용 DB 저장 (v36PropsSync + opSave + app_config push)
          rebuildPropColliders(); if (NAV.ready) navBuild();
          v36RotBtnShow(pr, 2200);
          v4Toast(v37PropName(pr.key) + ' · ' + v4RelDisp(pr.rotDeg) + '° (1° 정밀 조절)', null, 1600, 'rotdrag:' + pr.key);
        } else {
          e.preventDefault(); e.stopPropagation();
          v36RotBtnTap();
        }
      };
      rb.addEventListener('pointerup', end);
      rb.addEventListener('pointercancel', function(e){ if (V37ROTDRAG.id === e.pointerId){ V37ROTDRAG.id = null; v36RotBtnShow(V36ROT.pr, 2200); } });
      rb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); });
    }
    var db = document.getElementById('opDupBtn');
    if (db && !db.__v37){
      db.__v37 = true;
      db.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
      db.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (typeof adminAllowed === 'function' && !adminAllowed()) return; v37OpDup(V36ROT.pr); });
    }
    var xb = document.getElementById('opDelBtn');
    if (xb && !xb.__v37){
      xb.__v37 = true;
      xb.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
      xb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (typeof adminAllowed === 'function' && !adminAllowed()) return; v37OpDel(V36ROT.pr); });
    }
  }
  function v37FixGate(){
    if (typeof GATE === 'undefined' || !GATE || !GATE.doors || !GATE.doors.length) return;
    var segs = GATE.segs || [];
    if (segs.length >= 2){
      GATE.center = { x: (segs[0].ax + segs[1].ax) / 2, z: (segs[0].az + segs[1].az) / 2 };
      GATE.halfLen = Math.hypot(segs[0].bx - segs[0].ax, segs[0].bz - segs[0].az);
    } else GATE.halfLen = 0.8;
    GATE.pass = true; GATE.open = 1;
    GATE.doors.forEach(function(d){
      d.autoDir = false; d.noAutoClose = true; d.openRate = 3.6; d.closeRate = 3.2;
      d.ang = deg(107); d.cur = 1; d.target = 1; d.nudge = 0;   // v4.16 (19번): 바깥쪽 ~107° 활짝 개방 고정
      var len = d.gateLen || 0.8;
      try {
        d.root.updateWorldMatrix(true, false);
        var hp = new THREE.Vector3().setFromMatrixPosition(d.root.matrixWorld);
        d.hx = hp.x; d.hz = hp.z; d.ready = true;
        var best = d.dir, bestScore = -1e9;
        [1, -1].forEach(function(sg){
          // 루트(g)가 회전(ry)돼 있으므로 실제 문짝 끝점은 루트 회전까지 더한 각도로 계산
          var angW = d.root.rotation.y + d.base + sg * d.ang;
          var axW = d.hx, azW = d.hz;
          var tx2 = axW + len * Math.cos(angW), tz2 = azW - len * Math.sin(angW);
          var inside = (FENCE_POLY && pipW(tx2, tz2, FENCE_POLY)) ? 1 : 0;
          var score = (inside === 0 ? 100 : 0);   // 바깥쪽을 향하는 쪽을 고른다 (관통 불가 · 운동장 안쪽을 막지 않음)
          if (score > bestScore){ bestScore = score; best = sg; }
        });
        d.dir = best;
        if (d.leaf) d.leaf.rotation.y = d.base + d.dir * d.ang;
      } catch (e) {}
    });
    v37SyncGateCols();
    try { if (NAV.ready) navBuild(); } catch (eNav) {}
  }
  /* v4.16 (19번): 항상-열림 문짝 2개를 실제 충돌 세그먼트로 등록 (관통 0% · 끼임 0%) */
  function v37SyncGateCols(){
    if (typeof COLL === 'undefined' || !COLL || typeof GATE === 'undefined' || !GATE) return 0;
    for (var i = COLL.segs.length - 1; i >= 0; i--) if (COLL.segs[i] && COLL.segs[i].gate) COLL.segs.splice(i, 1);
    var n = 0;
    (GATE.doors || []).forEach(function(d){
      if (!d.ready || !d.leaf) return;
      var len = d.gateLen || 0.8;
      var angW = d.root.rotation.y + d.base + d.dir * d.ang;
      var bx = d.hx + len * Math.cos(angW), bz = d.hz - len * Math.sin(angW);
      COLL.segs.push({ ax: d.hx, az: d.hz, bx: bx, bz: bz, tag: 'gate', gate: true });
      n++;
    });
    return n;
  }
  function v37GateToggle(){
    if (typeof GATE === 'undefined' || !GATE || !GATE.doors || !GATE.doors.length) return;
    var nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (GATE.lockUntil && nowMs < GATE.lockUntil) return;   // 2026-12-26: 연속 터치·중복 진입 락(0.45초)
    GATE.lockUntil = nowMs + 450;
    var fullyOpen = true; GATE.doors.forEach(function(d){ if (d.target < 0.5 || d.cur < 0.95) fullyOpen = false; });
    var wantOpen = !fullyOpen;   // 완전히 열려 있을 때만 닫기 · 닫힘/여는 중이면 탭 1번에 즉시 열기
    GATE.doors.forEach(function(d){ d.target = wantOpen ? 1 : 0; d.hold = !wantOpen; });
    GATE.pass = wantOpen;        // 애니메이션과 분리 — 누르는 즉시 통과 가능
    toast(wantOpen ? '정문을 열었어요 — 직접 닫을 때까지 열려 있어요' : '정문을 닫았어요');
  }
  function v37GateUnder(cx, cy, propKey){
    // 2026-12-26: 이 터치가 정문 히트박스에 닿는지 (똥·들쥐·잡초 우선권 유지 — 그것들은 정문보다 먼저)
    if (typeof GATE === 'undefined' || !GATE || !GATE.pick || !S.camera) return false;
    v4PointerNdc(cx, cy, _ndc);   // v4 수정: CSS 가로 회전(v4-land) 보정 포함
    _ray.setFromCamera(_ndc, S.camera);
    var pri = v37PriHits();
    if (pri.length && _ray.intersectObjects(pri, false).length) return false;
    var gh = _ray.intersectObject(GATE.pick, false);
    if (!gh.length) return false;
    /* v4 QA Q8(12-28): 정문 히트박스가 커서 바로 옆 작은 덤불(자연물)·소품의 롱프레스 편집을 가로채지 않게
       — 광선이 소품에 정문보다 먼저 닿으면(소품이 더 가까우면) 정문 우선을 해제 */
    if (propKey && OP.props && OP.props[propKey] && OP.props[propKey].hit){
      var ph = _ray.intersectObject(OP.props[propKey].hit, false);
      if (ph.length && ph[0].distance < gh[0].distance - 0.02) return false;
    }
    return true;
  }
  function v37SetupGatePick(){
    if (!P2.hitMat || !GATE || !GATE.center) return;
    if (P2.pick.some(function(m){ return m.userData && m.userData.pick && m.userData.pick.type === 'gate'; })) return;
    var segs = GATE.segs || []; if (!segs.length) return;
    var dx = segs[0].bx - segs[0].ax, dz = segs[0].bz - segs[0].az, len = Math.hypot(dx, dz) || 0.8;
    var ry = Math.atan2(-dz, dx);
    // 2026-12-26: 정문 터치 히트박스 확대 — 문짝(2.54 wu)+문틀 여유 0.36 · 높이 1.5 · 앞뒤 1.1 wu
    var box = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.9, len * 2 + 0.36), 1.5, 1.1), P2.hitMat);
    box.position.set(GATE.center.x, 0.75, GATE.center.z); box.rotation.y = ry;
    box.userData.pick = { type: 'gate', ref: null };
    S.scene.add(box); P2.pick.push(box); GATE.pick = box;
  }
  function v37TopY(root){
    if (!root) return null;
    var key = root, _tnow = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    /* v4 QA Q14(12-28): 말풍선 머리 높이 캐시를 0.9초마다 다시 실측 — 걷기·스켕에 따라 머리 높이가 변해도 말풍선이 빙 떠내리지 않게 */
    if (_v37TopCache && _v37TopCache.has(key)){ var _cc = _v37TopCache.get(key); if (_cc && (_tnow - _cc.t) < 900) return _cc.y; }
    var top = -1e9, any = false, v = new THREE.Vector3();
    try {
      root.updateMatrixWorld(true);
      root.traverse(function(o){
        if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        var pos = o.geometry.attributes.position;
        if (o.isSkinnedMesh && (o.applyBoneTransform || o.boneTransform)){
          var fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform';
          var step = Math.max(1, Math.floor(pos.count / 90));
          for (var i = 0; i < pos.count; i += step){
            v.fromBufferAttribute(pos, i);
            try { o[fn](i, v); } catch (e0) { continue; }
            v.applyMatrix4(o.matrixWorld); if (v.y > top) top = v.y; any = true;
          }
        } else {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          var gb = o.geometry.boundingBox;
          for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++){
            v.set(a ? gb.max.x : gb.min.x, b ? gb.max.y : gb.min.y, c ? gb.max.z : gb.min.z).applyMatrix4(o.matrixWorld);
            if (v.y > top) top = v.y; any = true;
          }
        }
      });
    } catch (e) {}
    var res = any ? top : null;
    if (_v37TopCache) _v37TopCache.set(key, { y: res, t: _tnow });
    return res;
  }
  function v37InvalidateTop(root){ if (_v37TopCache && root) _v37TopCache['delete'](root); }
  function v37BubbleAnchor(key){
    var root = null, fbY = null;
    if (key === 'human' && S.human){ root = S.human.root; }
    else if (key === 'guest' && typeof ESCORT !== 'undefined' && ESCORT.guest){ root = ESCORT.guest.root; }
    else if (S.dogs){ for (var i = 0; i < S.dogs.length; i++){ if (S.dogs[i] && S.dogs[i].key === key){ root = S.dogs[i].root; break; } } }
    if (!root && typeof ROSTER !== 'undefined' && ROSTER.dogs){ for (var r = 0; r < ROSTER.dogs.length; r++){ var rd = ROSTER.dogs[r]; if (rd && rd.key === key){ root = rd.root; break; } } }
    if (!root || !root.parent) return null;   // 대상 미로딩/제거 → 말풍선 즉시 숨김 (#83)
    var top = v37TopY(root);
    if (top == null){ return null; }
    return _bubV.set(root.position.x, top + 0.08, root.position.z);
  }
  function v37BarkKindFor(d){
    if (!d) return 'dog_medium';
    var nm = d.name || '', tp = d.type || '';
    if (nm === '뭉크' || tp === 'pyrenees_chow' || tp === 'husky_malamute' || tp === 'mix_large_floppy') return 'dog_large';
    if (tp === 'cat_chubby') return (nm === '네오' || nm === '제이홉') ? 'cat_chubby' : 'cat_normal';
    if (tp === 'cat_cheese' || d.kind === 'cat') return 'cat_normal';
    if (tp === 'maltese' || tp === 'pome_spitz' || tp === 'papillon' || tp === 'poodle' || tp === 'welsh_corgi' || tp === 'dachshund' || tp === 'mix_small' || tp === 'mix_small_prick' || tp === 'bichon') return 'dog_small';
    return 'dog_medium';
  }
  function v37BarkFile(kind){
    return kind === 'dog_small' ? 'lofi_dog_1_small' : kind === 'dog_large' ? 'lofi_dog_3_large' : kind === 'cat_normal' ? 'lofi_cat_1_normal' : kind === 'cat_chubby' ? 'lofi_cat_2_chubby' : 'lofi_dog_2_medium';
  }
  function v37PlayBark(kind, force){
    try {
      var now = performance.now();
      if (!force && now - V37BARK.last < V37BARK.cool) return false;
      V37BARK.last = now;
      var f = v37BarkFile(kind || 'dog_medium');
      if (v4Master() <= 0.0001 || document.hidden) return false;   // 음소거면 아예 안 튼다
      var ctxB = v4AudioCtx();
      if (ctxB){ v4BarkBuf(ctxB, f); return true; }   // 2026-12-29 v2: 엔진에서 버퍼로 (볼륨 하나 · 크기 맞춤 · 앞 소리는 0.03초 페이드로 끊기)
      var a = V37BARK.sounds[f];
      if (!a){ a = new Audio('assets/sounds/' + f + '.mp3'); a.preload = 'auto'; V37BARK.sounds[f] = a; }
      Object.keys(V37BARK.sounds).forEach(function(k){ var s = V37BARK.sounds[k]; if (s !== a){ try { s.pause(); s.currentTime = 0; } catch (e1) {} } });
      try { a.pause(); a.currentTime = 0; } catch (e2) {}
      a.volume = Math.max(0, Math.min(1, v4Master() * (V4VOL.TRIM_FILE[f] == null ? 1 : V4VOL.TRIM_FILE[f])));   // 옛 브라우저: <audio>.volume
      var p = a.play(); if (p && p.catch) p.catch(function(){});
      return true;
    } catch (e) { return false; }
  }
  function v37BarkFor(d){ if (!d) return; v37PlayBark(v37BarkKindFor(d)); }
  function v37CritterWrap(gltf, sizeMax){
    var m = gltf.scene.clone(true);
    m.traverse(function(o){ if (o.isMesh){ o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
    var wrap = new THREE.Group(); wrap.add(m);
    m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    wrap.scale.setScalar(sizeMax / Math.max(sz.x, sz.y, sz.z, 0.001));
    S.scene.add(wrap);
    return wrap;
  }
  function v37RandomGroundPoint(needReach){
    if (!CO) return null;
    for (var i = 0; i < 90; i++){
      var x = (Math.random() * 2 - 1) * (CO.W / 2 - 1.0), z = (Math.random() * 2 - 1) * (CO.D / 2 - 1.0);
      if (!v37GroundOK(x, z, false, false)) continue;
      if (needReach && NAV.ready && !navReachable(x, z)) continue;
      return { x: x, z: z };
    }
    return null;
  }
  function v37WeedStore(){
    try { if (typeof ST !== 'undefined' && ST.data){ if (!ST.data.weeds || ST.data.weeds.v !== 1) ST.data.weeds = { v: 1, day: '', pulled: [] }; return ST.data.weeds; } } catch (e) {}
    return null;
  }
  function v37WeedDayStart(){
    var st = v37WeedStore(); var dk = dayKey();
    V37CRIT.weeds.forEach(function(w){ if (w.wrap && w.wrap.parent) w.wrap.parent.remove(w.wrap); });
    V37CRIT.weeds = V4DECO.slice(); V37CRIT.weedSpots = [];
    if (!st){ V37CRIT.weedDay = dk; return; }
    if (st.day !== dk){ st.day = dk; st.pulled = []; try { stSave(); } catch (e) {} }
    V37CRIT.weedDay = dk;
    var r = rng((v35Hash('weed|' + dk) || 1) >>> 0);
    var spots = [];
    for (var t = 0; t < 600 && spots.length < 20; t++){   // #76: 상한 20개 캡
      var x = -13.8 + r() * 27.6, z = -10.4 + r() * 20.8;
      if (!v37GroundOK(x, z, false, true)) continue;
      if (NAV.ready && !navReachable(x, z)) continue;
      var ok = true; for (var q = 0; q < spots.length; q++) if (Math.hypot(x - spots[q].x, z - spots[q].z) < 0.6){ ok = false; break; }
      if (ok) spots.push({ x: x, z: z, i: spots.length });
    }
    V37CRIT.weedSpots = spots;
    v35LoadFile('assets/nature3/nat_small_weed.glb', function(g1){
      v35LoadFile('assets/nature3/nat_tall_weed.glb', function(g2){
        spots.forEach(function(s){
          var id = dk + ':' + s.i;
          var tall = (s.i % 4 === 0);
          var wrap = v37CritterWrap(tall ? g2 : g1, tall ? 0.24 : 0.17);
          wrap.rotation.y = (v35Hash(id) % 360) * Math.PI / 180;
          wrap.userData.wind = 1;
          V37CRIT.weeds.push({ id: id, wrap: v4WeedStem(wrap, s.x, 0.03, s.z), x: s.x, z: s.z, y: 0.10, r: 0.15, pulled: false });
        });
        try { v36WindScan(); } catch (eW) {}
      });
    });
  }
  function v4WeedDecoAdd(d){ d.deco = true; d.id = d.key; d.pulled = false; V4DECO.push(d); V37CRIT.weeds.push(d); }
  function v4OnRoad(x, z){ if (!_roadW) _roadW = DIRT_ROADS.map(function(p){ return [wx(p[0]), wz(p[1])]; }); return pipW(x, z, _roadW); }
  function v4WeedSpot(w){   // 다시 자랄 빈자리: 길·건물·화단·강·후원품·다른 풀·사람 곁이 아닌 곳
    var near = function(o, d){ return Math.hypot(o.x - p.x, o.z - p.z) < d; }, open = function(q){ return v37GroundOK(p.x + q[0] * w.r, p.z + q[1] * w.r, false, false); }, H = S.human && S.human.root.position, p;
    for (var i = 0; i < 40; i++){
      p = v37RandomGroundPoint(true); if (!p) return null;
      if (!v4PoopSpotOk(p.x, p.z) || v4OnRoad(p.x, p.z) || (H && near(H, 1.5)) || ![[1, 1], [1, -1], [-1, 1], [-1, -1]].every(open)) continue;
      if (V37CRIT.weeds.some(function(o){ return o !== w && !o.pulled && near(o, o.r + w.r + 0.2); })) continue;
      if (OP_PROPS.some(function(k){ var o = OP.props[k]; return o && !o.stored && !o.picked && near(o, w.r + 0.45); })) continue;
      return p;
    }
    return null;
  }
  function v4WeedRegrow(w){
    if (V37CRIT.weeds.indexOf(w) < 0) return;   // 날이 바뀌어 새로 깔린 뒤
    var p = v4WeedSpot(w) || { x: w.x, z: w.z };
    if (w.deco) w.show(true, p);
    else { w.x = p.x; w.z = p.z; w.wrap.position.set(p.x, 0.03, p.z); S.scene.add(w.wrap); P2.fx.push({ obj: w.wrap, t: 0, dur: 0.42, from: 0.10, to: 1, kind: 'scale' }); }
    w.pulled = false;
  }
  function v4WeedStem(o, x, y, z){   // 뽑히는 한 포기 (크기 1 상자에 담아 뿅 줄어든다)
    var g = new THREE.Group(); o.position.set(0, 0, 0); o.visible = true; g.add(o); g.position.set(x, y, z); S.scene.add(g);
    return g;
  }
  function v4WeedDecoProp(pr){   // 운영자가 옮길 수 있는 풀 — 자리는 늘 화면의 소품을 따라간다
    if (!pr || !/nat3_\d+_nat_/.test(pr.key) || /tree|fallen_log|moss_rock|pebbles/.test(pr.key)) return;
    var P = pr.mesh.position, b = new THREE.Box3().setFromObject(pr.mesh).getSize(new THREE.Vector3());
    var d = pr.weed = { key: pr.key, pr: pr, y: b.y / 2, r: Math.max(b.x, b.y, b.z) / 2,
      show: function(on, p){ pr.picked = !on; if (p){ P.x = p.x; P.z = p.z; v36SyncHit(pr); } v4PropVis(pr, on && !pr.stored); },
      copy: function(){ return v4WeedStem(pr.mesh.clone(true), P.x, P.y, P.z); } };
    ['x', 'z'].forEach(function(k){ Object.defineProperty(d, k, { get: function(){ return P[k]; } }); });
    v4WeedDecoAdd(d);
  }
  function v4WeedDecoBelt(list, inst, tp){   // 흙길 가장자리 풀 (InstancedMesh 한 줄 = 한 포기)
    list.forEach(function(e, i){
      var m = new THREE.Matrix4(), s = e.s / Math.max(tp.sx, tp.sy, tp.sz); inst.getMatrixAt(i, m);
      var d = { key: 'b' + V4NATBELT.indexOf(e), x: e.x, z: e.z, y: 0.03 + tp.sy * s / 2, r: e.s / 2,
        show: function(on, p){ if (p) m.setPosition(d.x = p.x, 0.03, d.z = p.z); inst.setMatrixAt(i, on ? m : new THREE.Matrix4().makeScale(0, 0, 0)); inst.instanceMatrix.needsUpdate = true; },
        copy: function(){ var o = new THREE.Mesh(tp.geo, tp.mat); o.rotation.y = deg(e.r); o.scale.setScalar(s); return v4WeedStem(o, d.x, 0.03, d.z); } };
      v4WeedDecoAdd(d);
    });
  }
  function v4WeedUp(w){ return !w.pulled && !(w.pr && (w.pr.stored || OP.props[w.key] !== w.pr)); }
  function v4WeedAuto(){ return (V37CRIT.weeds || []).filter(function(w){ return !w.deco && !w.pulled; }); }
  /* 톡 한 자리(_ray)의 풀 — px = 손끝 여유(화면 점) · far = 그보다 앞에 있는 것만 */
  function v4WeedAt(px, far){
    if (V52.active || V52.kennel) return null;   // 방·견사 안을 보는 중
    var best = null, bs = 1, R = _ray.ray, k = px * 2 * Math.tan(S.camera.fov * Math.PI / 360) / (S.camera.zoom * v4LayoutSize().h);
    V37CRIT.weeds.forEach(function(w){
      if (!v4WeedUp(w)) return;
      _hitV.set(w.x, w.y, w.z); var t = _hitV.sub(R.origin).dot(R.direction); if (t <= 0 || t > far) return;
      var s = R.distanceToPoint(_hitV.set(w.x, w.y, w.z)) / Math.max(w.r, k * t);
      if (s < bs){ bs = s; best = w; }
    });
    return best;
  }
  function v4WeedTap(w){   // 풀을 톡 → 바로 안내 (운영자의 두 번 톡 회전은 v4PropTap 이 먼저 본다)
    if (w.pr) return v4PropTap(w.pr.key);
    return v4WeedAsk(w);
  }
  function v4WeedAsk(w){ if (!v4FeedIsOpen()) v4ToastNow('잡초 뽑기 ›', function(){ v4WeedGo(w); }, 4000, 'weed:' + w.id); return true; }
  function v4WeedGo(w){   // 안내를 톡 → 바로 그 풀을 뽑으러
    if (!v4WeedUp(w) || !S.human) return;
    var sp = v4WorkSpot(w), x = sp.x, z = sp.z;   // 풀 바로 앞에 서서
    if (NAV.ready && !navReachable(x, z)){ var i = navNearestFree(w.x, w.z, 90, true), c = i >= 0 && navCellXZ(i); if (c){ x = c.x; z = c.z; } }   // 강 건너·울타리 너머 풀은 갈 수 있는 가장 가까운 자리에서
    w.at = { x: x, z: z };
    if (S.strolling){ v4StrollDetourGo('weed', w, x, z); return; }
    v4EscortCancelEarly('weed');
    if (!v4EscortActive() && v4HardBusy()) return;
    S.pendingWeed = w; startTapWalk(x, z, true);
  }
  function v37TapWeed(w){
    if (!w || w.pulled || !S.human) return;
    v4EscortCancelEarly('weed');   // 14차 ①
    var H = S.human.root.position;
    if (Math.hypot(H.x - w.x, H.z - w.z) > 0.5){ S.pendingWeed = w; v4WorkGo(w); if (V4GDRUN.act !== 'weed') toast('잡초한테 걸어가는 중...'); return; }
    v37PullWeed(w, false);
  }
  function v37PullWeed(w, walked){
    if (!w || w.pulled) return;
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번): 산책·동행·이동·다른 동작 중에는 딴짓 금지
    if (MOVE_ON && !v4WorkBegin('weed:' + w.id, V4PULL_T + v4WorkTurn(w), function(){ v37WeedDone(w); })) return;   // 뽑히는 순간 1회 지급
    if (S.human) mvFaceTo(w.x, w.z);   // 1단계 코어: Movement 작업 응시
    try { v36PlayTool('weed', w, 1.55); } catch (eT) {}
    if (!MOVE_ON) v37WeedDone(w);
  }
  function v37WeedDone(w){
    if (w.pulled) return;
    w.pulled = true;
    setTimeout(function(){ v4WeedRegrow(w); }, V4WEED_BACK + Math.random() * V4WEED_BACK);
    if (!(V36_TOOL.anim && V36_TOOL.anim.target === w)){ if (w.deco) w.show(false); else if (w.wrap && w.wrap.parent) w.wrap.parent.remove(w.wrap); }   // 손에 들려 있으면 동작이 끝날 때 v4WorkClear 가 치운다
    var got = '잡초를 뽑았어요! ' + v4WonTx(5) + ' · +5 XP';
    addReward(5, 5, true);
    try { v4Sfx('weed'); } catch (eSwd) {}   /* 1단계 대개편: 잡초 퐁! = 09_lofi_pop #1 */
    sparkleAt(w.x, 0.16, w.z);
    if (typeof v4Toast === 'function') v4Toast(got, null, 3000, 'weeddone'); else toast(got);   // v4.16 (34번): 3초 유지
    showBubble('human', '쏙!', 1100);
  }
  function v37SpawnMouse(gltf, idx){
    var p = v37RandomGroundPoint(true) || { x: 2.2 + idx * 0.5, z: 2.4 };
    var wrap = v37CritterWrap(gltf, 0.13);
    wrap.position.set(p.x, 0.03, p.z);
    var hit = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), P2.hitMat); hit.position.set(p.x, 0.11, p.z);
    var rec = { alive: true, wrap: wrap, hit: hit, x: p.x, z: p.z, tx: p.x, tz: p.z, wait: 0.5 + Math.random() * 1.5, bob: Math.random() * 9, sp: 0.46 };
    hit.userData.pick = { type: 'mouse', ref: rec };
    S.scene.add(hit); P2.pick.push(hit);
    return rec;
  }
  function v37SpawnSparrow(gltf, idx){
    var p = v37RandomGroundPoint(true) || { x: -1 + idx, z: 2 };
    var wrap = v37CritterWrap(gltf, 0.16);
    wrap.position.set(p.x, 0.05, p.z);
    return { wrap: wrap, x: p.x, z: p.z, tx: p.x, tz: p.z, wait: 0.4 + Math.random() * 1.5, bob: Math.random() * 9, sp: 0.62, hop: 0 };
  }
  function v37TapMouse(m){
    if (!m || !m.alive || !S.human) return;
    v4EscortCancelEarly('mouse');   // 14차 ①
    var H = S.human.root.position;
    if (Math.hypot(H.x - m.x, H.z - m.z) > 0.55){ S.pendingMouse = m; v4WorkGo(m); toast('들쥐를 쫓아가는 중...'); return; }
    v37CatchMouse(m, false);
  }
  function v37CatchMouse(m, walked){
    if (!m || !m.alive) return;
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번)
    if (MOVE_ON && !v4WorkBegin('mouse', 0.5 + v4WorkTurn(m), function(){ v37MouseDone(m); })) return;   // 두 손에 잡힌 순간 1회 지급
    m.wait = 3;   // 잡히는 동안 제자리
    mvFaceTo(m.x, m.z);
    try { v36PlayTool('mouse', m, 1.35); } catch (eT) {}
    if (!MOVE_ON) v37MouseDone(m);
  }
  function v37MouseDone(m){
    if (!m.alive) return;
    m.alive = false; if (m.wrap && !(V36_TOOL.anim && V36_TOOL.anim.target === m)) m.wrap.visible = false;   // 손에 들려 있으면 v4WorkClear 가 치운다
    if (m.hit){ m.hit.visible = false; var i = P2.pick.indexOf(m.hit); if (i >= 0) P2.pick.splice(i, 1); }
    addReward(15, 15, true);   // 하루 한도 없음 — 들쥐는 18~33초마다 다시 나온다
    sparkleAt(m.x, 0.14, m.z);
    v4Toast('들쥐를 잡았어요! ' + v4WonTx(15) + ' · +15 XP', null, 3000, 'mousedone');
    showBubble('human', '잡았다!', 1400, 'happy');
    V37CRIT.mouseNext = performance.now() + 18000 + Math.random() * 15000;
  }
  function v37InitCritters(){
    if (V37CRIT.ready || !P2.ready) return;
    V37CRIT.ready = true;
    try { v37WeedDayStart(); } catch (e0) {}
    for (var i = 0; i < 2; i++){
      (function(idx){
        v35LoadFile('assets/nature3/nat_field_mouse.glb', function(gltf){
          if (V37CRIT.mice.length <= idx) V37CRIT.mice[idx] = v37SpawnMouse(gltf, idx);
        });
      })(i);
    }
    for (var s = 0; s < 2; s++){
      (function(idx){
        v35LoadFile('assets/nature3/nat_sparrow.glb', function(gltf){
          if (V37CRIT.sparrows.length <= idx) V37CRIT.sparrows[idx] = v37SpawnSparrow(gltf, idx);
        });
      })(s);
    }
  }
  function v37UpdateCritters(dt, now){
    if (!V37CRIT.ready) return;
    V37CRIT.t += dt;
    if (dayKey() !== V37CRIT.weedDay) try { v37WeedDayStart(); } catch (eW) {}
    for (var i = 0; i < V37CRIT.mice.length; i++){
      var m = V37CRIT.mice[i]; if (!m || !m.alive) continue;
      if (m.wait > 0 || m === S.pendingMouse || (V4DETOUR.active && V4DETOUR.data === m)) m.wait -= dt;   // 잡으러 가는 들쥐는 그 자리에 얼어붙는다
      else {
        var dx = m.tx - m.x, dz = m.tz - m.z, dd = Math.hypot(dx, dz);
        if (dd < 0.06){ var np = v37RandomGroundPoint(true); if (np){ m.tx = np.x; m.tz = np.z; } m.wait = 0.15 + Math.random() * 1.1; }
        else {
          var st = Math.min(dd, m.sp * dt);
          m.x += dx / dd * st; m.z += dz / dd * st;
          if (m.wrap) m.wrap.rotation.y = Math.atan2(dx, dz);
        }
      }
      m.bob += dt * 11;
      if (m.wrap) m.wrap.position.set(m.x, 0.03 + Math.abs(Math.sin(m.bob)) * 0.012, m.z);
      if (m.hit) m.hit.position.set(m.x, 0.11, m.z);
    }
    if (now > (V37CRIT.mouseNext || 0)){
      var aliveN = 0; V37CRIT.mice.forEach(function(mm){ if (mm && mm.alive) aliveN++; });
      if (aliveN < 2){
        for (var j = 0; j < V37CRIT.mice.length; j++){
          var mm = V37CRIT.mice[j]; if (mm && !mm.alive){
            var p2 = v37RandomGroundPoint(true); if (!p2) break;
            mm.alive = true; mm.x = p2.x; mm.z = p2.z; mm.tx = p2.x; mm.tz = p2.z; mm.wait = 0.8;
            if (mm.wrap) mm.wrap.visible = true;
            if (mm.hit){ mm.hit.visible = true; if (P2.pick.indexOf(mm.hit) < 0) P2.pick.push(mm.hit); }
            break;
          }
        }
      }
      V37CRIT.mouseNext = now + 18000 + Math.random() * 15000;
    }
    for (var s = 0; s < V37CRIT.sparrows.length; s++){
      var b = V37CRIT.sparrows[s]; if (!b || !b.wrap) continue;
      b.bob += dt;
      if (b.wait > 0){ b.wait -= dt; b.wrap.position.y = 0.04 + Math.sin(b.bob * 3.2) * 0.008; b.hop = 0; }
      else {
        var ddx = b.tx - b.x, ddz = b.tz - b.z, d2 = Math.hypot(ddx, ddz);
        if (d2 < 0.08){ var np2 = v37RandomGroundPoint(true); if (np2){ b.tx = np2.x; b.tz = np2.z; } b.wait = 0.4 + Math.random() * 1.6; b.hop = 0; }
        else {
          var st2 = Math.min(d2, b.sp * dt);
          b.x += ddx / d2 * st2; b.z += ddz / d2 * st2;
          b.wrap.rotation.y = Math.atan2(ddx, ddz);
          b.wrap.rotation.z = Math.sin(b.bob * 2.6) * 0.08;
          b.hop = Math.abs(Math.sin(b.bob * 7.5)) * 0.05;   // #103: 총총/낮게 날아 이동
        }
        b.wrap.position.set(b.x, 0.05 + (b.hop || 0), b.z);
      }
    }
  }
  function v37OnHumanArriveExtra(){
    if (!S.human) return;
    var H = S.human.root.position;
    if (S.pendingWeed){ var w = S.pendingWeed; S.pendingWeed = null; if (v4WeedUp(w) && [w, w.at || w].some(function(p){ return Math.hypot(H.x - p.x, H.z - p.z) < w.r + 0.7; })) v37PullWeed(w, true); }   // 가다가 다른 곳을 톡 했으면 그만둔 것
    if (S.pendingMouse){ var m = S.pendingMouse; S.pendingMouse = null; if (m && m.alive) v37CatchMouse(m, true); }
    v4PetArrive();   // 12-30: 쓰다듬기 · 간식
    if (S.pendingGift){ S.pendingGift = null; if (v4GiftDist() < 1.35) v4GiftTapNow(); }   // 13차 ⑧
    if (S.pendingPlot){
      var p = S.pendingPlot; S.pendingPlot = null;
      if (p && p.slot){
        var pst = null; try { pst = v4NearestPlotStand(p.slot); } catch (ePP0) {}
        if (!pst || Math.hypot(H.x - pst.x, H.z - pst.z) < 0.9) v37DoPlotAct(p.slot, p.act);   // 그 밭 앞에 닿았을 때만 실행
      }
    }
    if (S.pendingPlotLook){ var pl = S.pendingPlotLook; S.pendingPlotLook = null; if (Math.hypot(H.x - pl.x, H.z - pl.z) < 0.7) v4PlotToast(pl.slot); }   // 다른 곳을 톡 해서 샜으면 안내하지 않는다
    if (S.pendingPropAct){ try { v4PropActOnArrive(); } catch (ePa) {} }
  }
  function v37TapDog(d){
    if (!d || !d.root) return;
    if (d.room52){ if (typeof v52TapRoomDog === 'function') v52TapRoomDog(d); return; }   // v52: 방 안 아이
    ROSTER.dogPin = { dog: d, until: performance.now() + 6000 };
    v37ShowBar(null, d);
    v37BarkFor(d);   // 아이 탭 → 로우파이 울음 (1.5s 쿨다운)
    v4PetGo(d, 'pet');
  }
  function v37TapPoop(po){
    if (!po || !po.alive || !S.human) return;
    var pdd = Math.hypot(S.human.root.position.x - po.x, S.human.root.position.z - po.z);
    if (pdd > 0.15 && pdd < 0.34) v36StartPoopClean(po);
    else { S.pendingPoop = po; v4WorkGo(po); toast((po.owner || '아이') + ' 똥한테 걸어가는 중...'); }
  }
  function v37ReadVolPct(){
    try { if (P2 && P2.bgm && isFinite(P2.bgm.vol)) return Math.max(0, Math.min(100, Math.round(P2.bgm.vol * 100))); } catch (e) {}
    return v4VolLoad();
  }
  function v37SyncVolUI(){
    var sl = document.getElementById('gpVol'); var pct = v37ReadVolPct();
    if (sl){ if (String(sl.value) !== String(pct)) sl.value = String(pct); }
    var tx = document.getElementById('gpVolTx'); if (tx) tx.textContent = pct + '%';
    var mb = document.getElementById('gpMute'); if (mb){ mb.textContent = P2.bgm.on ? '소리 켬' : '음소거'; mb.classList.toggle('on', P2.bgm.on); }
  }
  function v37SetVol(pct, save){
    pct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    setBgmVol(pct / 100);   // 저장은 setBgmVol 이 새 키로
    v37SyncVolUI();
    return pct;
  }
  function v37SetTextSize(size){
    V37_TXT.size = (size === 'big') ? 'big' : 'normal';
    document.body.classList.toggle('bigtext', V37_TXT.size === 'big');
    try { localStorage.setItem('naesaba-v4-world-txtsize', V37_TXT.size); } catch (e) {}
    v37SyncGearUI();
  }
  function v37InitTextSize(){
    try {
      var s = localStorage.getItem('naesaba-v4-world-txtsize'); if (s === 'big'){ V37_TXT.size = 'big'; document.body.classList.add('bigtext'); }
    } catch (e) {}
  }
  function v37SyncGearUI(){
    var ar = document.getElementById('gpAutoRet'); if (ar){ ar.textContent = V37_AUTORET.on ? '켬' : '끔'; ar.classList.toggle('on', V37_AUTORET.on); }
    var t1 = document.getElementById('gpTx'), t2 = document.getElementById('gpTxBig');
    if (t1){ t1.classList.toggle('on', V37_TXT.size !== 'big'); }
    if (t2){ t2.classList.toggle('on', V37_TXT.size === 'big'); }
    var tm = document.querySelectorAll('#gearPanel [data-time], #v36mini [data-time]');
    for (var i = 0; i < tm.length; i++) tm[i].classList.toggle('on', !WX.realtime && WX.override === tm[i].getAttribute('data-time'));
    var fc = document.getElementById('gpFreeCam'); if (fc){ fc.textContent = FREE.on ? 'ON' : 'OFF'; fc.classList.toggle('on', !!FREE.on); }
    var ge = document.getElementById('gpGender'); if (ge) ge.textContent = V37.gender === 'm' ? '남' : '여';
    var ob = document.getElementById('gpOutfitNow'); if (ob) ob.textContent = v37HeroLabel(V37.outfit, V37.gender).replace(' · ', ' ');
    v37SyncVolUI();
    try { v37SyncMiniUI(); } catch (eM) {}
  }
  function v37OnTime(mode){ try { v37SyncGearUI(); } catch (e) {} }
  function v37SetTimeMode(mode){
    mode = (mode === 'dusk' || mode === 'night') ? mode : 'day';
    WX.realtime = false; WX.override = mode; applyTime(mode); syncTimeBtn();
    v37SyncGearUI();
    toast(mode === 'dusk' ? '초저녁(노을)' : mode === 'night' ? '한밤중' : '낮');
  }
  function v37InitGear(){
    if (!document.getElementById('v37gearCss')){ var st = document.createElement('style'); st.id = 'v37gearCss'; st.textContent = V37_CSS; document.head.appendChild(st); }
    /* #105 (2026-12-26): embed 에서는 ⚙ 설정 버튼을 바깥 래퍼(test-v36/index.html) 구석으로 옮겼다 — 안쪽에는 아이콘 버튼을 만들지 않고 패널만 둔다. */
    if (!EMBED && !document.getElementById('gearBtn')){
      var b = document.createElement('button'); b.id = 'gearBtn'; b.type = 'button'; b.setAttribute('aria-label', '설정'); b.setAttribute('title', '설정');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
      document.body.appendChild(b);
      b.addEventListener('click', function(e){ e.stopPropagation(); v37SetGearPanel(!(p && p.classList.contains('on'))); });
    }
    if (!document.getElementById('gearPanel')){
      var p = document.createElement('div'); p.id = 'gearPanel'; p.setAttribute('aria-hidden', 'true');
      p.innerHTML = ''
        + '<div class="gp-head"><span>설정</span><button type="button" class="gp-close">닫기</button></div>'
        + '<div class="gp-row"><span class="gp-lbl">배경음·효과음</span><button type="button" id="gpMute" class="gp-btn">소리 켬</button><input type="range" id="gpVol" class="gp-slider" min="0" max="100" step="1" value="40" aria-label="볼륨 (%)"><b class="gp-val" id="gpVolTx">40%</b></div>'
        + '<div class="gp-row"><span class="gp-lbl">화면 자동 복귀</span><button type="button" id="gpAutoRet" class="gp-btn">끔</button><span style="font-size:11px;opacity:.72">자석 복귀 ON/OFF</span></div>'
        + '<div class="gp-row"><span class="gp-lbl">글씨 크기</span><button type="button" id="gpTx" class="gp-btn">보통</button><button type="button" id="gpTxBig" class="gp-btn">크게</button></div>'
        + '<details id="gpTest" open><summary>테스트 도구 (test-v36)</summary>'
        + '<div class="gp-testrow">동작 <button type="button" class="gp-btn" data-pose="Idle">대기</button><button type="button" class="gp-btn" data-pose="Walk">걷기</button><button type="button" class="gp-btn" data-pose="Run">뛰기</button></div>'
        + '<div class="gp-testrow">코디 <button type="button" class="gp-btn" id="gpOutfitPrev">◀ 옷</button><button type="button" class="gp-btn" id="gpOutfitNext">옷 ▶</button><button type="button" class="gp-btn" id="gpGender">여</button><span id="gpOutfitNow" style="font-size:11px;opacity:.8"></span></div>'
        + '<div class="gp-testrow">동물 <button type="button" class="gp-btn" id="gpDogPrev">◀</button><button type="button" class="gp-btn" id="gpDogNext">▶</button></div>'
        + '<div class="gp-testrow">동물 옷 <button type="button" class="gp-btn" id="gpPetPrev">◀</button><button type="button" class="gp-btn" id="gpPetNext">▶</button><span id="gpPetNow" style="font-size:11px;opacity:.8"></span></div>'
        + '<div class="gp-testrow">시간대 <button type="button" class="gp-btn" data-time="day">낮</button><button type="button" class="gp-btn" data-time="dusk">초저녁(노을)</button><button type="button" class="gp-btn" data-time="night">한밤중</button></div>'
        + '<div class="gp-testrow">자유 카메라 <button type="button" class="gp-btn" id="gpFreeCam">ON</button></div>'
        + '</details>';
      document.body.appendChild(p);
      p.addEventListener('click', function(e){
        e.stopPropagation();
        var t = e.target; if (!t || !t.closest) return;
        if (t.closest('.gp-close')){ v37SetGearPanel(false); return; }
        var pose = t.closest('[data-pose]'); if (pose){ v36BarPose(pose.getAttribute('data-pose')); return; }
        var tm = t.closest('[data-time]'); if (tm){ v37SetTimeMode(tm.getAttribute('data-time')); return; }
        if (t.closest('#gpMute')){ setBgm(!P2.bgm.on); v37SyncVolUI(); return; }
        if (t.closest('#gpAutoRet')){ V37_AUTORET.on = !V37_AUTORET.on; v37SyncGearUI(); toast(V37_AUTORET.on ? '화면 자동 복귀 ON' : '화면 자동 복귀 OFF — 각도 그대로 유지'); return; }
        if (t.closest('#gpTx')){ v37SetTextSize('normal'); return; }
        if (t.closest('#gpTxBig')){ v37SetTextSize('big'); return; }
        if (t.closest('#gpOutfitPrev')){ v37BarOutfit(-1); v37SyncGearUI(); return; }
        if (t.closest('#gpOutfitNext')){ v37BarOutfit(1); v37SyncGearUI(); return; }
        if (t.closest('#gpGender')){ v37ApplyHero(V37.gender === 'f' ? 'm' : 'f', null); v37SyncGearUI(); return; }
        if (t.closest('#gpDogPrev')){ v36BarDog(-1); return; }
        if (t.closest('#gpDogNext')){ v36BarDog(1); return; }
        if (t.closest('#gpPetPrev')){ v37PetCycle(-1); return; }
        if (t.closest('#gpPetNext')){ v37PetCycle(1); return; }
        if (t.closest('#gpFreeCam')){ toggleFreeCam(); v37SyncGearUI(); return; }
      });
      p.addEventListener('input', function(e){ if (e.target && e.target.id === 'gpVol') v37SetVol(e.target.value); });
      p.addEventListener('change', function(e){ if (e.target && e.target.id === 'gpVol') v37SetVol(e.target.value); });
    }
    v37SyncGearUI();
  }
  function v37SetGearPanel(on){
    var p = document.getElementById('gearPanel'); if (!p) return false;
    on = !!on;
    p.classList.toggle('on', on); p.setAttribute('aria-hidden', on ? 'false' : 'true');
    var b = document.getElementById('gearBtn'); if (b) b.classList.toggle('on', on);
    if (on) v37SyncGearUI();
    try { v37GearOverlay(on); } catch (eO) {}
    try { if (EMBED) parentPost({ t: 'w3d:gearState', on: on }); } catch (eP) {}
    return on;
  }
  function v37InitGearVol(){
    // 2026-12-29: 저장값이 없으면 기본 40% (= 예전 10% 보다 약 5dB 작게)
    try { if (!isFinite(P2.bgm.vol)) setBgmVol(v4VolLoad() / 100); } catch (e) {}
    v37SyncVolUI();
  }
  function v37CloseTransient(){
    try { v37RotHide(); } catch (e0) {}
    try { v37HideBar(); } catch (e1) {}
    try { v37ClosePlotPop(); } catch (e2) {}
    try { v4PropBarHide(); } catch (e3) {}   // v4: 빈 땅 탭 → 소품 액션 바 닫기
    try { V4PROP.lastKey = ''; V4PROP.lastT = 0; } catch (e4) {}
    ROSTER.pinKey = null; ROSTER.pinUntil = 0;
  }
  // 2026-12-26: 설정 패널이 열려 있는 동안만 바깥 래퍼의 채팅·전체화면 버튼을 잠시 숨김 (패널 위로 덮지 않게) — 닫으면 원상복구
  function v37GearOverlay(on){
    try {
      if (!(EMBED && window.parent && window.parent !== window)) return;
      var pd = parent.document;
      for (var i = 0; i < V37_MINI_OVER.length; i++){
        var o = pd.getElementById(V37_MINI_OVER[i]); if (!o) continue;
        if (on){ if (o.style.visibility !== 'hidden'){ o.setAttribute('data-v36-vis', o.style.visibility || ''); o.style.visibility = 'hidden'; } }
        else if (o.style.visibility === 'hidden'){ o.style.visibility = o.getAttribute('data-v36-vis') || ''; o.removeAttribute('data-v36-vis'); }
      }
    } catch (e) {}
  }
  function v37MiniDogName(){ var d = V36BAR.dogs[V36BAR.di] || ['', '백구']; return d[1]; }
  function v37MiniPetName(){
    if (V37PETO.i < 0) return '기본';
    var ti = Math.floor(V37PETO.i / 3), oi = V37PETO.i % 3;
    return (V37_PET_T[V37PETO.types[ti]] || V37PETO.types[ti]) + '·' + (V37_PET_O[V37PETO.outfits[oi]] || V37PETO.outfits[oi]);
  }
  function v37MiniPlace(){
    var el = document.getElementById('v36mini'); if (!el) return;
    var b = 6, vh = window.innerHeight || document.documentElement.clientHeight || 0;
    try {
      if (EMBED && window.parent && window.parent !== window){
        var pd = parent.document, fr = pd.getElementById('w3dFrame');
        if (fr){
          var frr = fr.getBoundingClientRect();
          for (var i = 0; i < V37_MINI_OVER.length; i++){
            var o = pd.getElementById(V37_MINI_OVER[i]); if (!o) continue;
            var cs = parent.getComputedStyle(o); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.01) continue;
            var r = o.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
            if (r.right < frr.left || r.left > frr.right) continue;   /* #105: 사이드바(가로 전체화면)처럼 iframe 밖 요소는 제외 */
            var top = r.top - frr.top;
            if (top > vh * 0.35) b = Math.max(b, Math.ceil(vh - top + 4));
          }
        }
      } else {
        var c = document.getElementById('controls');
        if (c){ var cs2 = getComputedStyle(c); if (cs2.display !== 'none' && cs2.visibility !== 'hidden'){ var cr = c.getBoundingClientRect(); if (cr.width > 4 && cr.height > 4 && cr.top > vh * 0.6) b = Math.max(b, Math.ceil(vh - cr.top + 4)); } }
      }
    } catch (e) {}
    document.documentElement.style.setProperty('--v37mb', b + 'px');
    document.documentElement.style.setProperty('--v37mh', (el.offsetHeight || 0) + 'px');
  }
  function v37SyncMiniUI(){
    var el = document.getElementById('v36mini'); if (!el) return;
    var q = function(s){ return el.querySelector(s); };
    var gf = q('[data-mb="gen-f"]'), gm = q('[data-mb="gen-m"]');
    if (gf) gf.classList.toggle('on', V37.gender !== 'm');
    if (gm) gm.classList.toggle('on', V37.gender === 'm');
    var on = q('#mbOutfit'); if (on) on.textContent = v37HeroName(V37.outfit, V37.gender);
    var dn = q('#mbDog'); if (dn) dn.textContent = v37MiniDogName();
    var pn = q('#mbPet'); if (pn) pn.textContent = v37MiniPetName();
    var pi = q('[data-mb="pose-idle"]'), pw = q('[data-mb="pose-walk"]'), pr = q('[data-mb="pose-run"]');
    if (pi && pw){ var pose = window.__v36barPose || 'Idle'; pi.classList.toggle('on', pose !== 'Walk' && pose !== 'Run'); pw.classList.toggle('on', pose === 'Walk'); if (pr) pr.classList.toggle('on', pose === 'Run'); }
    var fc = q('#freeCamBarBtn'); if (fc) fc.classList.toggle('on', !!FREE.on);
    var tm = el.querySelectorAll('[data-time]');
    for (var i = 0; i < tm.length; i++) tm[i].classList.toggle('on', !WX.realtime && WX.override === tm[i].getAttribute('data-time'));
    v37MiniPlace();
  }
  function v37TestBarSetOpen(on){
    on = !!on; V36TEST.open = on;
    var wrap = document.getElementById('v36mini'); if (wrap) wrap.classList.toggle('on', on);
    var tg = document.getElementById('v36TestToggle'); if (tg){ tg.classList.toggle('on', on); tg.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    try { v37MiniPlace(); } catch (eP) {}
    if (on){ try { v37SyncMiniUI(); } catch (eS) {} }
    return on;
  }
  function v37MiniBarInit(){
    if (!document.getElementById('v36miniCss')){ var st = document.createElement('style'); st.id = 'v36miniCss'; st.textContent = V37_MINI_CSS; document.head.appendChild(st); }
    if (document.getElementById('v36mini')){ v37SyncMiniUI(); return; }
    if (!document.getElementById('v36TestToggle')){
      var tg = document.createElement('button'); tg.id = 'v36TestToggle'; tg.type = 'button'; tg.setAttribute('aria-expanded', 'false'); tg.setAttribute('aria-controls', 'v36mini'); tg.setAttribute('aria-label', '테스트 도구 열기/닫기');
      tg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M18 7h2M4 17h3M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="9.5" cy="17" r="2.2"/></svg><span>테스트</span>';
      tg.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v37TestBarSetOpen(!V36TEST.open); });
      document.body.appendChild(tg);
    }
    var wrap = document.createElement('div'); wrap.id = 'v36mini'; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', 'test-v36 테스트 도구');
    var mk = function(txt, attr, val){ var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (attr) b.setAttribute(attr, val); return b; };
    var grp = function(label){ var g = document.createElement('span'); g.className = 'mb-grp'; if (label){ var s = document.createElement('span'); s.className = 'mb-lb'; s.textContent = label; g.appendChild(s); } wrap.appendChild(g); return g; };
    var g1 = grp('캐릭'); g1.appendChild(mk('여', 'data-mb', 'gen-f')); g1.appendChild(mk('남', 'data-mb', 'gen-m'));
    var g2 = grp('옷'); g2.appendChild(mk('◀', 'data-mb', 'out-prev')); var nm = document.createElement('span'); nm.className = 'mb-name'; nm.id = 'mbOutfit'; g2.appendChild(nm); g2.appendChild(mk('▶', 'data-mb', 'out-next'));
    var g3 = grp('동물'); g3.appendChild(mk('◀', 'data-mb', 'dog-prev')); var dn = document.createElement('span'); dn.className = 'mb-name'; dn.id = 'mbDog'; g3.appendChild(dn); g3.appendChild(mk('▶', 'data-mb', 'dog-next'));
    var g4 = grp('동물옷'); g4.appendChild(mk('◀', 'data-mb', 'pet-prev')); var pn = document.createElement('span'); pn.className = 'mb-name'; pn.id = 'mbPet'; g4.appendChild(pn); g4.appendChild(mk('▶', 'data-mb', 'pet-next'));
    var g5 = grp(''); g5.appendChild(mk('대기', 'data-mb', 'pose-idle')); g5.appendChild(mk('걷기', 'data-mb', 'pose-walk')); g5.appendChild(mk('뛰기', 'data-mb', 'pose-run'));
    var g6 = grp('시간'); g6.appendChild(mk('낮', 'data-time', 'day')); g6.appendChild(mk('노을', 'data-time', 'dusk')); g6.appendChild(mk('밤', 'data-time', 'night'));
    var g7 = grp(''); var fb = mk('자유캠 ON', 'data-mb', 'freecam'); fb.id = 'freeCamBarBtn'; g7.appendChild(fb);
    wrap.addEventListener('click', function(e){
      e.stopPropagation();
      var t = e.target; if (!t || !t.closest) return; var b = t.closest('button'); if (!b) return;
      var mb = b.getAttribute('data-mb'), dt = b.getAttribute('data-time');
      if (dt){ v37SetTimeMode(dt); return; }
      if (mb === 'gen-f'){ v37ApplyHero('f', null); v37SyncMiniUI(); return; }
      if (mb === 'gen-m'){ v37ApplyHero('m', null); v37SyncMiniUI(); return; }
      if (mb === 'out-prev'){ v37BarOutfit(-1); v37SyncMiniUI(); return; }
      if (mb === 'out-next'){ v37BarOutfit(1); v37SyncMiniUI(); return; }
      if (mb === 'dog-prev'){ v36BarDog(-1); return; }
      if (mb === 'dog-next'){ v36BarDog(1); return; }
      if (mb === 'pet-prev'){ v37PetCycle(-1); return; }
      if (mb === 'pet-next'){ v37PetCycle(1); return; }
      if (mb === 'pose-idle'){ v36BarPose('Idle'); v37SyncMiniUI(); return; }
      if (mb === 'pose-walk'){ v36BarPose('Walk'); v37SyncMiniUI(); return; }
      if (mb === 'pose-run'){ v36BarPose('Run'); v37SyncMiniUI(); return; }
      if (mb === 'freecam'){ toggleFreeCam(); v37SyncMiniUI(); return; }
    });
    document.body.appendChild(wrap);
    wrap.classList.toggle('on', !!V36TEST.open);   /* #105: 기본 = 접힘(숨김) */
    var place = function(){ try { v37MiniPlace(); } catch (eP) {} };
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', function(){ setTimeout(place, 60); setTimeout(place, 400); });
    setTimeout(place, 0); setTimeout(place, 300); setTimeout(place, 1200);
    try {
      if (EMBED && window.parent && window.parent !== window && window.parent.ResizeObserver){
        var ro = new window.parent.ResizeObserver(place);
        for (var k = 0; k < V37_MINI_OVER.length; k++){ var oo = parent.document.getElementById(V37_MINI_OVER[k]); if (oo) ro.observe(oo); }
      }
    } catch (eR) {}
    v37SyncMiniUI();
  }
  function v37AddWingBulbs(parent, HV, archU, tag){
    try {
      if (!parent || !archU || !archU.length) return;
      var gl = 0.05, K = GH_ARCH_BASE + GH_ARCH_LEGK * HV - gl, b = GH_ARCH_BRATIO * HV;
      var topY = gl + K + b;
      parent.updateMatrixWorld(true);
      [Math.min.apply(null, archU), Math.max.apply(null, archU)].forEach(function(u, i){
        var mat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff7dd', emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.12, roughness: 0.4, metalness: 0 }), 'bulb4');
        put(parent, new THREE.SphereGeometry(0.055, 12, 10), mat, u, topY - 0.14, 0, 0, false, false);
        put(parent, new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), M(PAL.arch), u, topY - 0.05, 0, 0, false, false);
        var w = new THREE.Vector3(u, 0, 0).applyMatrix4(parent.matrixWorld);
        addPool(w.x, w.z, 0.82, 'bulb4');
      });
    } catch (e) {}
  }
  function v37PetOutfit(key, type, outfit){
    var n = null; ROSTER.npcs.forEach(function(x){ if (x.key === key) n = x; }); if (!n) return false;
    var url = 'assets/pets16_outfits_rigged_v1/' + type + '_' + outfit + '.glb';
    v35LoadFile(url, function(gltf){
      try {
        var src = prepModel(gltf);
        var holder = new THREE.Group(); holder.add(src);
        var b0 = v37BoundsOf(holder); var sz0 = b0.getSize(new THREE.Vector3());
        if (sz0.x > sz0.z * 1.12) src.rotation.y = V35_FACE;
        var b = v37BoundsOf(holder); var sz = b.getSize(new THREE.Vector3());
        src.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        holder.scale.setScalar(n.height / Math.max(0.001, sz.y));
        if (n.model && n.model.parent) n.model.parent.remove(n.model);
        if (n.mixer){ try { n.mixer.stopAllAction(); } catch (e0) {} }
        n.root.add(holder); n.model = holder; n.static = false;
        var mixer = new THREE.AnimationMixer(src); var actions = {};
        (gltf.animations || []).forEach(function(c){ actions[c.name] = mixer.clipAction(c); });
        n.mixer = mixer; n.actions = actions;
        if (actions['Idle']){ actions['Idle'].play(); n.cur = actions['Idle']; }
        n.type = type; n.modelKey = type + '_' + outfit;
        V37PETO.cur = type + '_' + outfit;
        try { v37InvalidateTop(n.root); } catch (e1) {}
        var el = document.getElementById('gpPetNow'); if (el) el.textContent = type + ' · ' + outfit;
        try { v37SyncMiniUI(); } catch (eM) {}
      } catch (e) { toast('동물 의상 적용 실패'); }
    });
    return true;
  }
  function v37PetCycle(dir){
    var total = V37PETO.types.length * V37PETO.outfits.length;
    V37PETO.i = ((V37PETO.i + dir) % total + total) % total;
    var ti = Math.floor(V37PETO.i / 3), oi = V37PETO.i % 3;
    v37PetOutfit(V37PETO.key, V37PETO.types[ti], V37PETO.outfits[oi]);
    toast('동물 의상 — ' + V37PETO.types[ti] + ' · ' + V37PETO.outfits[oi] + ' (' + (V37PETO.i + 1) + '/' + total + ')');
    return V37PETO.i;
  }
  function v37Init(){
    try {   // v3.8 (#78): 입체 눈더미 장식(SphereGeometry snowCap) 전수 운영자 롱프레스 이동·↻ 회전 등록
      var wg = S.objects && S.objects.winterSnow;
      if (wg){ var ci = 0; wg.children.forEach(function(c){ if (c.isMesh && c.geometry && c.geometry.type === 'SphereGeometry'){ v36OpRegister('snowcap_' + (ci++), c, 0, { adminOnly: true }); } }); }
    } catch (eSc) {}
    try { v37FixNpcDefs(); } catch (e0) {}
    try { v37BindBar(); } catch (e1) {}
    try { v37BindPlotPop(); } catch (e2) {}
    try { v37BindOpMini(); } catch (e3) {}
    try { v37InitGear(); } catch (e4) {}
    try { v37InitGearVol(); } catch (e5) {}
    try { v37InitTextSize(); } catch (e6) {}
    try { v37InitHero(); } catch (e7) {}
    try { v37InitCritters(); } catch (e8) {}
    try { v37FixGate(); } catch (e9) {}
    try { v37SetupGatePick(); } catch (e10) {}
    try { v4SetupShedPick(); } catch (e11) {}   // v4 (2026-12-27): 파란 창고 탭 판정
  }
  function v37Update(dt, now){
    try { v37UpdateBar(now); } catch (e0) {}
    try { v37UpdateCritters(dt, now); } catch (e1) {}
    try { v37UpdatePlotPop(now); } catch (e2) {}
    try { vCapeTick(dt, now); } catch (eCapT) {}
    try { if (V37OBST_T < now){ V37OBST_T = now + 400; v37BuildObst(); } } catch (e3) {}
    try {
      if (S.pendingPlot && now > S.pendingPlot.until){ S.pendingPlot = null; }
      if (S.pendingWeed && S.pendingWeed.pulled) S.pendingWeed = null;
      if (S.pendingMouse && !S.pendingMouse.alive) S.pendingMouse = null;
      if (S.pendingGift && now > S.pendingGift.until && !S.tapActive) S.pendingGift = null;
    } catch (e4) {}
  }
