/* world3d · js/game/characters.js → js/game/chars-pace.js — 산책 속도·동작 (characters.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4StrLog(list, cap, o){
    var t = 0; try { t = Movement.snapshot().time; } catch (e) {}
    o.t = t; list.push(o); if (list.length > cap) list.shift();
  }
  function v4PickW(tbl, ok){   // 가중치 추첨 (ok 가 거른 나머지 안에서)
    var ks = Object.keys(tbl).filter(function(k){ return tbl[k].w > 0 && ok(k); }), sum = 0, i;
    for (i = 0; i < ks.length; i++) sum += tbl[ks[i]].w;
    var r = Math.random() * sum;
    for (i = 0; i < ks.length - 1; i++){ r -= tbl[ks[i]].w; if (r < 0) break; }
    return ks[i];
  }
  function v4PaceOk(k){   // 합류 중에는 멈춤·달리기 금지 · 달리기 클립을 못 쓰는 옷(원피스 등)은 달리기 금지
    if (V4STR.join && (k === 'pause' || k === 'jog')) return false;
    return k !== 'jog' || v4AnimCheck('Run').ok;
  }
  function v4PaceNext(){
    var k = v4PickW(V4PACE, function(n){ return n !== V4STR.paceLast && v4PaceOk(n); }), d = V4PACE[k], left = d.min + Math.random() * (d.max - d.min);
    /* 멈춤 시간은 리듬 타이머가 끝낸다 — hold 는 넉넉히 잡고 끝날 때 endActs 로 내린다 */
    if (k === 'pause' && !Movement.hold({ dur: left + 5 })){ k = 'walk'; d = V4PACE.walk; left = d.min; }
    /* warm: 서 있다가 바로 뛰면 걸음 판정(0.22초) 동안 선 자세로 미끄러지므로 처음 0.5초는 걷기 속도 */
    V4STR.pace = { name: k, left: left, warm: V4STR.still0 ? 0.5 : 0, react: k === 'pause' && Math.random() < 0.6 ? V4PACE_REACT[(Math.random() * V4PACE_REACT.length) | 0] : '' };
    V4STR.paceLast = k; V4STR.still0 = k === 'pause';
    v4StrLog(V4STR.paceLog, 40, { name: k, speed: d.spd });
  }
  function v4PaceTick(dt, gd){   // true = 멈춤 중 (경로 추종·막힘 워치독을 쉬게 한다)
    var P = V4STR.pace;
    if (P) P.left -= dt;
    if (!P || P.left <= 0 || !v4PaceOk(P.name)){
      if (P && P.name === 'pause') Movement.endActs();
      v4PaceNext(); P = V4STR.pace;
    }
    if (P.name !== 'pause'){ if (P.warm > 0) P.warm -= dt; return false; }
    var d = Movement.get('dog'), h = Movement.get('human');
    if (P.react && gd && gd.ready && d && d.frameSpd < 0.05 && h.frameSpd < 0.05){   // 둘 다 멈춘 뒤에 강아지 동작 1번
      var nm = P.react, dur = Math.min(P.left, 1.4 + Math.random() * 0.8); P.react = '';
      if (dur >= 0.9){ try { if (v4ReactPlay(gd, nm, dur)) v4StrLog(V4STR.actLog, 30, { name: nm, by: 'pause' }); } catch (eR) {} }
    }
    return true;
  }
  /* 사람 산책 걸음 — 실제 이동 속도에 Walk 배속을 맞추고, 멈추면 Idle (발 미끄럼 0) */
  function v4StrollGait(){
    var H = S.human, a = Movement.get('human');
    if (!H || !a || V4ANIM.oneshot || V36_TOOL.anim) return;
    var walk = a.gait !== 'idle';
    if (a.gait === 'run' && v4AnimCheck('Run').ok && v4WrGait(H, 'run', a.frameSpd, 0.2)) return;   // 10차 ②: 달리기 리듬 = WR_Running_4
    if (walk && v4WrGait(H, 'walk', a.frameSpd, 0.2)) return;   // 7차: 랜덤 풀 (없으면 아래 기존 걸음)
    crossFadeTo(H, walk ? 'Walk' : 'Idle', 0.25, false);
    if (walk && H.actions['Walk']) H.actions['Walk'].setEffectiveTimeScale(Math.max(0.6, Math.min(2.2, a.frameSpd * 2.04)));
  }
  function v4StrollAct(name){
    var gd = ESCORT.guest, def = V4STR_ACTS[name];
    if (!def || !MOVE_ON || !S.strolling || S.strollPaused || !gd || !gd.ready || V4STR.act) return false;
    if (V4STR.pace && V4STR.pace.name === 'pause'){ Movement.endActs(); V4STR.pace = null; }   // 10차 ②: 멈춤 중에 응가 등 → 멈춤을 접고 동작으로
    if (!Movement.hold({ dur: def.dur + 0.4, face: name === 'greet' || name === 'rest' ? 'dog' : null })) return false;
    if (!Movement.act(name, { dur: def.dur, face: name === 'greet' ? 'human' : null })){ Movement.endActs(); return false; }
    V4STR.act = { name: name, on: false };
    return true;
  }
  function v4StrollActEnd(){
    var had = V4STR.act; V4STR.act = null; V4STR.pace = null; V4STR.still0 = true;   // 10차 ②: 동작·들르기 뒤에는 새 리듬을 뽑는다
    if (!MOVE_ON) return;
    try { Movement.endActs(); } catch (e0) {}
    if (had && had.on){
      try { for (var i = V4_REACT.act.length - 1; i >= 0; i--) if (V4_REACT.act[i].d === ESCORT.guest) v4ReactEnd(V4_REACT.act[i], i); } catch (e1) {}
      if (V4ANIM.oneshot && V4ANIM.oneshot.name === 'Petting') v4AnimEndOneShot(true);
    }
  }
  function v4StrollActTick(dt, gd){
    var A = V4STR.act, d = Movement.get('dog'), h = Movement.get('human');
    if (A){
      if (!Movement.actName()){ v4StrollActEnd(); V4STR.actIn = 14 + Math.random() * 12; return; }
      if (!A.on && d && d.frameSpd < 0.05 && h.frameSpd < 0.05){   // 둘 다 멈춘 뒤에 동작 시작
        A.on = true; var def = V4STR_ACTS[A.name];
        v4StrLog(V4STR.actLog, 30, { name: A.name, by: 'act' });
        if (!(def.clip && gd.actions && gd.actions[def.clip])){ try { v4ReactPlay(gd, def.react, def.dur - 0.7); } catch (eR) {} }
      }
      return;
    }
    if (V4STR.join || !d || !h || d.gait === 'idle' || h.gait === 'idle') return;   // 합류·정지 중에는 시간을 세지 않는다
    V4STR.actIn -= dt;
    if (V4STR.actIn > 0) return;
    var nm = v4PickW(V4STR_ACTS, function(k){ return k !== V4STR.actLast; });
    if (v4StrollAct(nm)) V4STR.actLast = nm; else V4STR.actIn = 3;
  }
  /* 1단계 코어(2026-12-29) + 2·3단계: 산책 컨트롤러 — transform 은 만지지 않고 Movement 스택에 앞쪽 지점·heel 상태만 넘긴다.
     · 일시정지(detour) 중에는 동행견 heel 한 곳만 굴린다 */
  function updateStrollMv(dt){
    if (v4WalkHeld()) return;
    var gd0 = (typeof ESCORT !== 'undefined' && ESCORT.phase === 'stroll' && ESCORT.guest) ? ESCORT.guest : null;
    if (S.strollPaused){
      if (gd0 && gd0.root) Movement.heel(gd0);   // 뒤 0.36 · 왼쪽 0.28 슬롯을 basisYaw 기준으로 추종 (사람은 탭 컨트롤러가 담당)
      if (!S.tapActive) v4StrollGait();          // 도착해 작업하는 동안 제자리걸음 0
      return;
    }
    S.strollBlend = 1;   // 표시·호환용 상태값 (위치 블렌드는 Movement 가 부드럽게 합류)
    var held = !!V4STR.act || v4PaceTick(dt, gd0);   // 개성 동작 중에는 리듬 타이머 정지
    if (!held) Movement.setStroll(S.strollDist, 0, 0.0, V4STR.pace.warm > 0 ? Math.min(V4PACE.walk.spd, V4PACE[V4STR.pace.name].spd) : V4PACE[V4STR.pace.name].spd, v4StrollTarget(dt));
    else V4STR.still = 0;
    if (gd0 && gd0.root){ Movement.heel(gd0); v4StrollActTick(dt, gd0); }
    v4StrollGait();
    S.edgeDog = gd0 || null;
    // v4 QA Q14(12-28): 산책 말풍선 — 20~35초에 1회 · 표시 3.2~3.8초
    if (gd0 && gd0.ready && typeof showBubble === 'function'){
      if (S._bubT == null) S._bubT = 0;
      if (S._bubGap == null) S._bubGap = V4_BUB_GAP.next();
      S._bubT += dt;
      if (S._bubT >= S._bubGap){
        S._bubT = 0; S._bubGap = V4_BUB_GAP.next();
        var _len = V49_LOOP.len || 1, _sd = ((S.strollDist % _len) + _len) % _len;
        try { if (V4_BUB.chat) showBubble('guest', v4BubWalkLine(_sd / _len), V4_BUB_GAP.dur(), 'happy'); } catch (eBubW) {}
      }
    }
  }
