/* world3d · js/game/characters.js — 카메라·캐릭터·산책 동선
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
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
    if (MOVE_ON){ try { if (typeof v4RoutePick === 'function') v4RoutePick(); } catch (eRpk) {} }   // 어느 경로로 산책을 시작하든 구역 추첨(밖 93%)을 한 곳에서 보장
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
