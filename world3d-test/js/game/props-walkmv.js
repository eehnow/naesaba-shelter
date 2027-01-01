/* world3d · js/game/props-walkmv.js — 이동 속도 보정 (props.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4TapPace(remain, dt, underStroll, goal){
    var P = TAPPACE, st = S.tapStam;
    var tNow = performance.now();
    var same = !!(st && goal && Math.hypot(goal.x - st.gx, goal.z - st.gz) <= 0.3);
    if (!same){
      var idle = st && goal && S.tapCarry ? Math.max(0, (tNow - st.at) / 1000) : 1e9;
      st = S.tapStam = { run: Math.max(0, (st ? st.run : 0) - idle), rest: Math.max(0, (st ? st.rest : 0) - idle), gx: goal ? goal.x : 0, gz: goal ? goal.z : 0 };
      S.tapCarry = false;
    } else {
      // 같은 곳을 다시 톡 했을 때: 서 있던 시간만큼 숨이 돌아온다 (달리는 프레임 간격 0.12초 이하는 무시)
      var gap = Math.max(0, (tNow - st.at) / 1000 - 0.12);
      if (gap > 0){ st.run = Math.max(0, st.run - gap); st.rest = Math.max(0, st.rest - gap); }
    }
    st.at = tNow;
    var canRun = v4AnimCheck('Run').ok, want, phase;
    if (st.rest > 0) st.rest = Math.max(0, st.rest - dt);
    if (remain <= P.slowIn){ phase = 'slow'; want = Math.min(TAPMOVE.speed, Math.max(0.16, remain * 3.0)); }
    else if (remain >= P.runFrom && canRun && st.rest <= 0){ phase = 'run'; want = underStroll ? P.withDog : TAPMOVE.jog; }
    else { phase = st.rest > 0 ? 'breather' : 'brisk'; want = P.brisk; }
    if (phase === 'run'){ st.run += dt; if (st.run >= P.runMax){ st.run = 0; st.rest = P.breather; } }
    if (!underStroll){
      if (ESCORT.phase === 'back') want = Math.min(want, 0.72);
      else if (ESCORT.phase === 'out') want = Math.min(want, 0.98);
    }
    return { want: want, canRun: canRun, phase: (phase === 'run' && want <= 0.95) ? 'brisk' : phase };
  }
  function updateTapWalkMv(dt){
    if (v4WalkHeld()){ v4StrollGait(); return; }   // 걷던 길은 그대로 두고 서 있는 모습만
    if (S.strolling && !S.strollPaused) return;
    if (!S.human || (!S.tapActive && !S.tapTarget)) return;
    var H = S.human, T = TAPMOVE;
    var MVH = Movement.get('human');
    var moving = false, jogging = false;
    var underStroll = !!S.strolling;
    if (S.escape && S.tapActive && S.tapTarget){
      var es = S.escape, ex0 = H.root.position.x, ez0 = H.root.position.z;
      var edx = es.tx - ex0, edz = es.tz - ez0, ed = Math.hypot(edx, edz);
      if (ed <= 0.07){
        S.escape = null; S.unstuck = null; S.blockT = 0; S.trapN = 0; S.stuck = null;
        var _ego = S.escapeGoal || S.tapGoal || S.tapTarget;
        /* 5차 패치: 들르는 중의 내부 재경로는 새 탭이 아니다 — 똥·텃밭 등 하려던 일(kind)을 그대로 둔다 */
        var _inD = underStroll && V4DETOUR.active;
        if (_ego){ if (_inD) S._v4NoDetour = true; try { startTapWalk(_ego.x, _ego.z, S.escapeNoMode); } catch (eEs0) {} finally { if (_inD) S._v4NoDetour = false; } }
      } else {
        Movement.setTap({ tx: es.tx, tz: es.tz, want: 0.95, free: true, R: COLL.R, underStroll: underStroll });
        S.tapHumanSpd = 0.95; moving = true;
        if (!v4WrGait(H, 'walk', MVH ? MVH.frameSpd : 0.95, 0.15)) crossFadeTo(H, 'Walk', 0.15, false);
      }
    } else if (S.tapActive && S.tapTarget){
      var dx = S.tapTarget.x - H.root.position.x, dz = S.tapTarget.z - H.root.position.z;
      var dist = Math.hypot(dx, dz);
      var lastLeg = !S.tapRoute || S.tapRi >= S.tapRoute.length - 1;
      var arrive = lastLeg ? T.arrive : 0.11;
      if (dist <= arrive){
        S.tapRi = (S.tapRi || 0) + 1;
        if (S.tapRoute && S.tapRi < S.tapRoute.length){ S.tapTarget = S.tapRoute[S.tapRi]; S.tapHumanSpd *= 0.6; jogging = !!MVH && MVH.speed > 0.95; }   // 10차 ③: 경유지를 지나는 프레임에 달리기 → 걷기로 깜빡이지 않게
        else { S.tapTarget = null; S.tapHumanSpd = 0; S.bypass = false; S._arriving = true; try { v35OnHumanArrive(); } catch (e) {} S._arriving = false; }
        S.stuck = null;
        if (!S.tapTarget) Movement.endTap();   // 도착: tap 작업 내림 (아래 stroll 이 있으면 그대로 유지)
        if (S.strolling && !S.strollPaused) return;   // 5차 패치: 도착 즉시 산책 재개 — 아래 대기(Idle) 전환으로 멈칫하지 않게
      } else {
        var goal = S.tapGoal || S.tapTarget;
        var remain = Math.hypot(goal.x - H.root.position.x, goal.z - H.root.position.z);
        var pace = v4TapPace(remain, dt, underStroll, goal), want = pace.want;
        S.tapRun = { remain: +remain.toFixed(3), want: +want.toFixed(3), canRun: pace.canRun, phase: pace.phase };
        if (S.unstuck){
          var us = S.unstuck;
          if (us.phase === 'pause'){
            us.t += dt;
            var curS0 = MVH ? (MVH.speed || 0) : (S.tapHumanSpd || 0);
            S.tapHumanSpd = Math.max(0, curS0 * Math.max(0, 1 - dt * 16));
            Movement.setTap({ tx: H.root.position.x, tz: H.root.position.z, want: 0, R: COLL.R, underStroll: underStroll });
            moving = false;
            if (us.t >= 0.30){
              us.phase = 'slide'; us.t = 0; us.fx = H.root.position.x; us.fz = H.root.position.z;
              Movement.slide({ fx: us.fx, fz: us.fz, tx: us.tx, tz: us.tz, dur: 0.42,
                onDone: function(){ S.unstuck = null; S.blockT = 0; S.stuck = null; try { reRouteHuman(); } catch (eRR) {} } });
            }
          } else {
            S.tapHumanSpd = 0.08; moving = true;   // slide 는 Movement.tick 이 진행·완료 처리
          }
        } else {
          Movement.setTap({ tx: S.tapTarget.x, tz: S.tapTarget.z, want: want, R: COLL.R, underStroll: underStroll, quick: !!S.tapJoystick });
          var movedNow = MVH ? (MVH.lastMove || 0) : 0;
          var curSpd = MVH ? (MVH.speed || 0) : 0;
          var expectMv = curSpd * dt;
          if (expectMv > 1e-4 && movedNow < expectMv * 0.45){
            S.blockT = (S.blockT || 0) + dt;
          } else {
            S.blockT = Math.max(0, (S.blockT || 0) - dt * 1.5);
            S.trapN = 0;
          }
          S.tapHumanSpd = curSpd;
          moving = (MVH ? (MVH.frameSpd || 0) : 0) > 0.03;
          jogging = curSpd > 0.95;
          if ((S.blockT || 0) > 0.24){
            var esc = pickUnstuckSpot(H.root.position.x, H.root.position.z);
            if (esc){
              S.unstuck = { phase: 'pause', t: 0, tx: esc.x, tz: esc.z };
              S.blockT = 0; S.bypass = false;
            } else {
              S.blockT = 0;
              S.trapN = (S.trapN || 0) + 1;
              if (S.trapN >= 2 && NAV.ready){
                var ti = navNearestFree(H.root.position.x, H.root.position.z, 140, true);
                if (ti >= 0){
                  var tc = navCellXZ(ti);
                  S.escape = { tx: tc.x, tz: tc.z };
                  S.escapeGoal = S.tapGoal || S.tapTarget; S.escapeNoMode = true;
                  S.trapN = 0; S.unstuck = null;
                }
              }
            }
          }
        }
      }
    }
    // ── 사람 발자취(Breadcrumb) — 0.17 wu 간격 ──
    if (!S.crumbs) S.crumbs = [];
    var cr = S.crumbs;
    var hpx = H.root.position.x, hpz = H.root.position.z;
    var lastC = cr.length ? cr[cr.length - 1] : null;
    if (!lastC || Math.hypot(hpx - lastC.x, hpz - lastC.z) >= 0.17){
      cr.push({ x: hpx, z: hpz });
      if (cr.length > 90) cr.shift();
    }
    // ── 사람 애니메이션 (기존 규칙 그대로 · 실제 이동 여부는 Movement.frameSpd 기준) ──
    var hMoved = (MVH && S.tapTarget) ? (MVH.frameSpd > 0.03) : false;   // 도착한 프레임부터 Idle (제자리걸음 0)
    if (!window.__v36barPose && !(V4ANIM.oneshot && !S.tapTarget)){      // 도착해서 막 시작한 작업 모션은 덮지 않는다
      var _runC = (jogging && hMoved && !V4ANIM.oneshot) ? v4AnimRunClipName() : null;
      if (!(hMoved && v4WrGait(H, jogging ? 'run' : 'walk', MVH.frameSpd, 0.2)))   // 7차: 랜덤 풀 (없으면 기존 걸음)
        crossFadeTo(H, hMoved ? (_runC || ((jogging && H.actions['Jog']) ? 'Jog' : 'Walk')) : 'Idle', 0.2, false);
      V4ANIM.runOn = !!_runC;
    }
    if (H.actions['Walk'] && !H.actions['Jog'] && !S.strolling && !V4ANIM.runOn){ var _ts = Math.max(0.85, Math.min(2.4, (S.tapHumanSpd || 0.64) / 0.50)); H.actions['Walk'].setEffectiveTimeScale(_ts); }
    if (H.actions['Walk'] && underStroll && hMoved) H.actions['Walk'].setEffectiveTimeScale(Math.max(0.6, Math.min(2.2, MVH.frameSpd * 2.04)));   // 산책 중 탭: 실제 속도에 맞춤
    if (H.actions['Jog']) H.actions['Jog'].setEffectiveTimeScale(1.0);
    if (V4ANIM.runOn && H.actions['Run']) H.actions['Run'].setEffectiveTimeScale(1.0);
    if (!S.tapTarget){
      S.tapWait = (S.tapWait || 0) + dt;
      S.tapActive = false; S.tapRoute = null; S.tapWait = 0;
      S.mode = 'Idle'; updateUI();
    } else S.tapWait = 0;
  }
