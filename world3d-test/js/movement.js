/* world3d-v4 · js/movement.js — 사람·동행견 이동/회전 단일 기록자 (1단계 코어 2026-12-29 · 2·3단계 산책/개성 동작/보상 장부)
   ── 원칙 ──────────────────────────────────────────────────────────────
   · 살아있는 사람·동행견의 root.position.xz / root.rotation.y 는 Movement.tick(dt) 한 곳에서만 기록한다.
   · 산책·에스코트·detour·탭 이동 컨트롤러는 스택에 상태만 올리고(push / pop / replaceTop) transform 은 만지지 않는다.
   · 스택 맨 위 1개만 실행된다. 끼어들기 = push, 끝나면 pop(아래 상태로 자연 복귀 · 좌표 스냅 없음), 단계 전환 = replaceTop.
   · 회전은 approachYaw(±π 최단각 · maxYaw 제한)만 쓴다 — 즉시 rotation.y 덮어쓰기(1프레임 180° 반전) 금지.
   · 이동은 가속/감속 후 기존 collideMove / v49CollR / riverHit 를 그대로 호출하고,
     충돌로 막힌 뒤의 실제 변위 (nx-px, nz-pz)/dt 로 frameSpd · basisYaw · gait 를 계산한다.
   · 같은 프레임에 두 번 쓰면(writeCount > 1) 두 번째 쓰기는 버리고 probe 에 남긴다.
   · 밖에서 root 를 몰래 바꾸면 다음 tick 첫머리에 stats.external 로 잡는다.
   · 빌드 없는 ES5 IIFE · window.Movement · 롤백은 index.html 의 ?move=0 (window.MOVEMENT_ON = false).
   ── 2·3단계 ────────────────────────────────────────────────────────────
   · Routes : 산책 구역 추첨(정문 밖 흙길·논길 80 · 운동장 10 · 보호소 나머지 5 · 논/밭/화단 5 · 봉성포천 0). 좌표·길찾기는 index.html 이 맡는다.
   · stroll : 컨트롤러가 준 앞쪽 지점(pt)을 따라간다 — 벽·하천 충돌을 그대로 통과시켜 정문·논길에서도 뚫고 지나가지 않는다.
   · hold / act : 산책 위에 잠깐 올리는 멈춤(사람)·개성 동작(강아지: 냄새 맡기·휴식·인사). 감속해서 멈추고 천천히 돌아본다.
   · Work   : 작업 보상 장부 — begin → (동작 끝) → 1회 지급. 중간에 cancel 하면 지급 0 · 같은 키 중복 시작 거절.
*/
(function (root) {
  'use strict';

  var VERSION = 'mv4.0';

  /* ── 설정 (1 wu = 2 m · 기존 V49_LOOP.speed 0.55 wu/s · TAPMOVE.speed 0.64 wu/s 와 같은 단위) ── */
  var CFG = {
    human: {
      walk: 0.55, tap: 0.64, jog: 1.42,
      accel: 4.0, decel: 7.0,
      maxYawWalk: 3.6, maxYawRun: 5.0, maxYawWork: 1.8,
      maxYawStick: 20.0, accelStick: 16.0,   // 조이스틱 = 누른 쪽으로 바로 돌고 바로 출발
      idleEnter: 0.08, walkEnter: 0.16, runEnter: 1.05, runExit: 0.85,
      hold: 0.22, stop: 0.02, R: 0.24, basisYawRate: 3.2
    },
    dog: {
      accel: 4.5, decel: 8.0,
      maxYawWalk: 4.5, maxYawGallop: 6.5, maxYawWork: 2.0,
      idleEnter: 0.08, walkEnter: 0.16, gallopEnter: 0.90, gallopExit: 0.70,
      hold: 0.18, stop: 0.03, R: 0.20, basisYawRate: 6.0,
      minWalk: 0.16, catchupErr: 0.85, catchupMul: 1.35, catchupMax: 1.6, catchupFloor: 0.55   // 12-29: 1.15 → 1.6 — 산책 중 탭하면 사람이 1.18 로 달리므로 아이가 뒤처져 목줄에 끌려가지 않게
    },
    heel: { behind: 0.36, left: 0.28,       // 사람 basisYaw 기준 뒤 0.36 · 왼쪽 0.28 (빗변 ~0.46)
      gain: 2.4,                             // 슬롯 오차 1 wu 당 더하는 속도(wu/s)
      accel: 2.2, decel: 3.0,                // 산책 추종 가감속(wu/s²) — 급출발·급정지 0
      basisK: 6, basisRate: 2.6,             // 슬롯 방향 평활(1/s) · 최대 회전(rad/s) — 모퉁이에서 슬롯이 휙 돌지 않게
      yawK: 8, turnMin: 0.35, fwdMin: 0.25,  // 회전 평활(1/s) · 크게 돌 때/사람보다 앞섰을 때 남기는 속도 비율
      space: 0.42, spaceK: 6,                // 사람과 이보다 가까우면 비켜서는 거리 · 세기(1/s)
      restIn: 0.05, restOut: 0.14 },         // 사람이 멈췄을 때 쉬기 시작/다시 움직이기 거리(히스테리시스)
    leash: { anchorK: 10, dead: 0.01, k: 12, vMax: 1.0, hard: 0.02 },   // 8차: 손 앵커 평활(1/s) · 데드존 · 당김 감쇠(1/s) · 당김 최대속도(wu/s) · 절대 상한 여유(0.60+0.35)
    hold: { decel: 1.9, yaw: 1.5 },         // 산책 중 멈춤: 감속도(wu/s²) · 돌아보는 각속도(rad/s)
    stall: { t: 0.6, moved: 0.02, err: 0.35,   // 14차 ②: 이만큼(초) 동안 이만큼(wu)도 못 움직였는데 목표가 이보다 멀면 '끼임'
      check: 0.12, push: 0.03, stepLen: 0.09,  // 직선이 막혔는지 살피는 간격(초) · 충돌 보정이 이보다 크면 막힘 · 훑는 간격(wu)
      trail: 80, see: 48, near: 0.10,          // 기억할 발자취 수(약 9.6 wu) · 한 번에 훑는 발자취 수 · 경유점 도착 거리
      floor: 0.50,                             // 우회할 때 최저 걸음 속도
      far: 0.70, back: 0.55,                   // 사람과 이보다 멀 때만 우회 시작 · 이 안으로 들어오면 바로 끝 (붙어 있으면 막힌 것이 아니다)
      slowT: 1.5, slowMoved: 0.10,             // 제자리에서 떨기만 하는 경우: 이만큼(초) 동안 이만큼(wu) 안에서만 맴돌면 끼임
      retry: 1.0, gain: 0.05, cool: 1.5 },     // 우회 중 이 시간(초)마다 남은 길이 이만큼(wu) 줄어야 계속 · 아니면 버리고 이만큼(초) 평소 heel 로만
    strollYaw: 2.6,                          // 산책 중 사람 최대 각속도(rad/s) — 모퉁이에서 휙 돌지 않게
    bigJump: 0.15,                           // 한 프레임 이동이 이보다 크면 순간이동으로 기록
    yawSlack: 0.03                           // Δyaw 허용 여유(rad)
  };

  var enabled = true;
  var hooks = {};
  var human = null;      // 사람 액터
  var dog = null;        // 동행견 액터 (ESCORT.guest)
  var leash = null;      // 목줄 한계(0.60) 클램프 요청 — v35UpdateLeash 가 넣고 commit 이 강아지 이동에 적용
  var anchor = null;     // 8차: 평활된 손 앵커 { ox, oz(사람 기준), x, z(월드), of(대상 강아지) } — 목줄이 꺼지거나 대상이 바뀌면 새로 시작
  var time = 0;
  var lastTick = { dt: 0, t: 0 };

  var stats = {
    frames: 0, ticks: 0,
    yawJumps: 0, flutter: 0, moonwalk: 0, doubleWrite: 0, writeMax: 0,
    external: 0, riverHits: 0, riverBlocks: 0, bigJumps: 0, collisionPush: 0,
    transitions: 0, guestAnimCalls: 0, holds: 0, acts: 0, actKinds: {},
    leashPulls: 0, leashHard: 0, leashMaxOver: 0, leashD: null,
    stalls: 0, stallFixes: 0, stallTrail: 0, stallWay: 0, stallDrops: 0, stallSamples: [],   // 14차 ②: 끼임 감지 · 풀린 횟수(발자취로 / 경유점으로) · 우회를 버린 횟수
    yawSamples: [], flutterSamples: [], moonSamples: [], externalSamples: [],
    riverSamples: [], bigJumpSamples: [], pushSamples: [], doubleSamples: [], transitionLog: []
  };

  /* ── 수학 헬퍼 ── */
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function wrapPi(a){ a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; }
  function approachYaw(cur, want, maxYaw, dt){
    var d = wrapPi(want - cur), m = maxYaw * dt;
    if (Math.abs(d) <= m) return cur + d;
    return cur + (d < 0 ? -m : m);
  }
  function pushSample(arr, obj, cap){ if (arr.length < (cap || 20)) arr.push(obj); }

  /* ── 액터 ── */
  function makeActor(kind, rootObj, extra){
    var sp = CFG[kind];
    return {
      kind: kind, root: rootObj, extra: extra || null,
      speed: 0, frameSpd: 0, moved: 0, lastMove: 0,
      basisYaw: rootObj.rotation.y,
      gait: 'idle', gaitAge: 0, prevGait: 'idle', lastChangeAt: 0,
      stack: [], face: null, trail: [],
      writes: 0, maxYawApplied: sp.maxYawWalk,
      moonN: 0,
      cx: rootObj.position.x, cz: rootObj.position.z, cy: rootObj.rotation.y
    };
  }
  function topOf(a){ return (a && a.stack.length) ? a.stack[a.stack.length - 1] : null; }
  function replaceTopOf(a, task){ if (a.stack.length) a.stack[a.stack.length - 1] = task; else a.stack.push(task); return task; }
  function findTask(a, id){ for (var i = 0; i < a.stack.length; i++) if (a.stack[i] && a.stack[i].id === id) return a.stack[i]; return null; }

  function bindHuman(rootObj){
    if (!rootObj || !rootObj.position) return null;
    human = makeActor('human', rootObj, null);
    return human;
  }
  function bindDog(guest){
    if (!guest || !guest.root) return null;
    if (dog && dog.extra === guest && dog.root === guest.root) return dog;
    dog = makeActor('dog', guest.root, guest);
    if (hooks.groundY){ try { dog.root.position.y = hooks.groundY('dog'); } catch (e) {} }
    return dog;
  }
  function unbindDog(){ dog = null; setLeash(null); }

  /* 목줄 한계 요청 — v35UpdateLeash 가 매 프레임 손(A)·목(B) 좌표와 최대 거리를 넣어 주면
     commit 이 강아지 이동 뒤에 B 도 같이 이동한다고 보고 초과분만큼 사람 쪽으로 당긴다 (단일 기록 유지) */
  function setLeash(req){ leash = (req && req.on) ? req : null; if (!leash){ anchor = null; stats.leashD = null; } }

  /* 8차: 손 앵커 평활 — 걸을 때 팔 흔들림만 걸러 낸다.
     손의 월드 좌표가 아니라 '사람 몸 기준 손 위치'를 평활하므로 사람이 걸어도 앵커가 뒤로 처지지 않는다.
     사람이 이번 프레임에 움직이기 전에 anchorTick, 움직인 뒤에 anchorPlace 를 부른다 (목줄 메쉬는 실제 손 본 그대로) */
  function anchorTick(dt){
    if (!leash || !dog){ anchor = null; return; }
    var hx = human ? human.root.position.x : 0, hz = human ? human.root.position.z : 0;
    var ox = leash.ax - hx, oz = leash.az - hz;
    if (!anchor || anchor.of !== dog) anchor = { ox: ox, oz: oz, x: leash.ax, z: leash.az, of: dog };
    var k = 1 - Math.exp(-CFG.leash.anchorK * dt);
    anchor.ox += (ox - anchor.ox) * k; anchor.oz += (oz - anchor.oz) * k;
  }
  function anchorPlace(){
    if (!anchor) return;
    anchor.x = anchor.ox + (human ? human.root.position.x : 0); anchor.z = anchor.oz + (human ? human.root.position.z : 0);
  }
  /* 8차: 목줄 당김 — 데드존 밖 초과분만 지수 감쇠로 부드럽게, 절대 상한(hardCap)을 넘으면 그 안으로 즉시.
     당긴 자리도 벽·펜스 충돌과 하천 검사를 지난다 */
  function leashPull(a, px, pz, nx, nz, nyaw, dt){
    var L = CFG.leash, hardCap = leash.max + L.hard;
    var ldx = leash.bx + (nx - px) - anchor.x, ldz = leash.bz + (nz - pz) - anchor.z, ld = Math.hypot(ldx, ldz);
    var over = ld - leash.max, pull = 0, hard = false;
    if (over > stats.leashMaxOver) stats.leashMaxOver = over;
    if (over > L.dead){
      /* 뒤로 끌려가는 모양(문워크) 방지 — 등지고 돌고 있을 때는 당기지 않고 선회를 기다린다 (옆을 볼수록 약하게 → 경계에서 깜빡임 0) */
      var fwd = -(Math.sin(nyaw) * ldx + Math.cos(nyaw) * ldz) / ld;
      if (fwd > 0) pull = Math.min(over * (1 - Math.exp(-L.k * dt)), L.vMax * dt) * Math.min(1, fwd / 0.3);
      if (ld - pull > hardCap){ pull = ld - hardCap; hard = true; }
    }
    stats.leashD = ld;
    if (!(pull > 0)) return [nx, nz];
    var qx = nx - ldx / ld * pull, qz = nz - ldz / ld * pull;
    var rr = collideAt(a, nx, nz, qx, qz, CFG.dog.R); qx = rr[0]; qz = rr[1];
    if (riverHit(qx, qz)) return [px, pz];
    if (hard) stats.leashHard++; else stats.leashPulls++;
    stats.leashD = Math.hypot(leash.bx + (qx - px) - anchor.x, leash.bz + (qz - pz) - anchor.z);
    return [qx, qz];
  }

  /* 목줄은 길이가 하나다: 아이가 걸리면 사람이 기다린다. 아이 쪽으로 가는 건 언제든 된다 */
  function leashHold(a, px, pz, nx, nz, dt){
    var want = Math.hypot(nx - px, nz - pz);
    a.tautSpd = 0;
    if (leash && leash.on && anchor && dog){
      var cx = leash.bx - anchor.ox, cz = leash.bz - anchor.oz;   // 목줄이 닿는 원의 가운데
      var lim = Math.max(leash.max, Math.hypot(px - cx, pz - cz)), far = Math.hypot(nx - cx, nz - cz);
      if (far > lim + 1e-6){
        var qx = cx + (nx - cx) / far * lim, qz = cz + (nz - cz) / far * lim;
        var rr = collideAt(a, px, pz, qx, qz, CFG.human.R);
        if (Math.hypot(rr[0] - qx, rr[1] - qz) > 0.02){ qx = px; qz = pz; }
        a.tautSpd = want / dt; nx = qx; nz = qz;
      }
    }
    var held = a.tautSpd > 0.1 && Math.hypot(nx - px, nz - pz) < want * 0.6;
    a.tautT = held ? (a.tautT || 0) + dt : Math.max(0, (a.tautT || 0) - 2 * dt);
    return [nx, nz];
  }
  /* 걸린 아이 풀기: 잠깐 기다려도 안 풀리면 돌아서 곁으로 오고, 그래도 안 되면 살짝 빠져나온다 (영영 걸림 0) */
  function comeStep(a, dt){
    if (!leash || !anchor || !human){ a.caughtT = 0; a.coming = false; return null; }
    if (a.extra && a.extra.trick){ a.caughtT = 0; a.coming = false; return null; }   // 볼일·재롱 중에는 사람이 기다린다
    var p = a.root.position, px = p.x, pz = p.z, hp = human.root.position;
    var D = Math.hypot(hp.x - px, hp.z - pz), over = Math.hypot(leash.bx - anchor.x, leash.bz - anchor.z) - leash.max;
    var caught = (human.tautT || 0) > 0.4 || over > 0.08;
    a.caughtT = caught || a.coming ? (a.caughtT || 0) + dt : Math.max(0, (a.caughtT || 0) - 2 * dt);
    if (a.coming && D < 0.5){ a.coming = false; a.caughtT = 0; human.tautT = 0; }
    else if (a.caughtT > 0.8) a.coming = true;
    if (!a.coming) return null;
    var slip = a.caughtT > 2.5, tx = hp.x, tz = hp.z;
    if (!slip && lineBlocked(px, pz, tx, tz)){ var v = pickVia(a, px, pz, false); if (v && v.pts.length){ var q = v.pts[0]; if (Math.hypot(q.x - px, q.z - pz) < 0.1 && v.pts[1]) q = v.pts[1]; tx = q.x; tz = q.z; } }
    var dx = tx - px, dz = tz - pz, l = Math.hypot(dx, dz), step = Math.min(l, 0.9 * dt);
    var nx = px, nz = pz, yaw = a.root.rotation.y;
    if (l > 1e-4){ nx = px + dx / l * step; nz = pz + dz / l * step; yaw = approachYaw(yaw, Math.atan2(dx, dz), CFG.dog.maxYawWalk, dt); }
    if (!slip){ var rr = collideAt(a, px, pz, nx, nz, CFG.dog.R); nx = rr[0]; nz = rr[1]; }
    if (riverHit(nx, nz)){ nx = px; nz = pz; }
    a.speed = Math.hypot(nx - px, nz - pz) / dt; a.maxYawApplied = CFG.dog.maxYawWalk;
    return { x: nx, z: nz, yaw: yaw, y: hooks.groundY ? hooks.groundY('dog') : null };
  }

  /* ── 하드 클램프: 봉선포천(하천) ── */
  function riverHit(x, z){
    if (!hooks.riverHit) return false;
    try { return !!hooks.riverHit(x, z); } catch (e) { return false; }
  }
  function slotBlocked(x, z, R){
    if (riverHit(x, z)) return true;
    if (hooks.hasColl && hooks.hasColl() && hooks.collide){
      try {
        var rr = hooks.collide(x, z, x, z, hooks.collR ? hooks.collR(x, z, R) : R);
        if (Math.hypot(rr[0] - x, rr[1] - z) > 0.03) return true;
      } catch (e) {}
    }
    if (hooks.inCorridor && hooks.inCorridor(x, z) && hooks.corrZ){
      try { if (Math.abs(hooks.corrZ(x) - z) > 0.14) return true; } catch (e2) {}
    }
    return false;
  }

  /* ── 걸음 상태(gait) — 문턱 히스테리시스 + 최소 체류 시간(hold) ──
     · 다음 단계 후보가 hold(사람 0.22s · 개 0.18s) 이상 계속되어야 전이한다 → 단일 프레임 속도 튐으로 인한 떨림 0
     · 전이 간격도 hold 이상으로 강제(최소 체류 시간 미만 전이 0) */
  function updateGait(a, spd, dt){
    var C = CFG[a.kind], g = a.gait, next = g;
    if (a.kind === 'human'){
      if (g === 'run') next = (spd < C.runExit) ? 'walk' : 'run';
      else if (g === 'walk') next = (spd < C.idleEnter) ? 'idle' : (spd >= C.runEnter ? 'run' : 'walk');
      else next = (spd >= C.walkEnter) ? (spd >= C.runEnter ? 'run' : 'walk') : 'idle';
    } else {
      if (g === 'gallop') next = (spd < C.gallopExit) ? 'walk' : 'gallop';
      else if (g === 'walk') next = (spd < C.idleEnter) ? 'idle' : (spd >= C.gallopEnter ? 'gallop' : 'walk');
      else next = (spd >= C.walkEnter) ? (spd >= C.gallopEnter ? 'gallop' : 'walk') : 'idle';
    }
    if (next !== g){
      if (a.pendGait === next) a.pendAge = (a.pendAge || 0) + dt;
      else { a.pendGait = next; a.pendAge = 0; }
      if (a.pendAge >= C.hold - 1e-9 && (a.gaitAge || 0) >= C.hold - 1e-9){
        var held = a.lastChangeAt ? (time - a.lastChangeAt) : 999;
        stats.transitions++;
        if (a.lastChangeAt && held < C.hold - 1e-6){
          stats.flutter++;
          pushSample(stats.flutterSamples, { t: +time.toFixed(2), kind: a.kind, from: g, to: next, held: +held.toFixed(3), hold: C.hold });
        }
        pushSample(stats.transitionLog, { t: +time.toFixed(2), kind: a.kind, from: g, to: next }, 40);
        if (stats.transitionLog.length >= 40) stats.transitionLog.shift();
        a.prevGait = g; a.gait = next; a.gaitAge = 0; a.lastChangeAt = time; a.pendGait = null; a.pendAge = 0;
      }
    } else { a.pendGait = null; a.pendAge = 0; }
    a.gaitAge = (a.gaitAge || 0) + dt;
  }

  /* ── 단일 기록 커밋 ── */
  function commit(a, nx, nz, nyaw, y, dt){
    if (a.writes > 0){
      stats.doubleWrite++;
      pushSample(stats.doubleSamples, { t: +time.toFixed(2), kind: a.kind, writes: a.writes + 1 });
      return false;
    }
    var p = a.root.position;
    var px = p.x, pz = p.z, pyaw = a.root.rotation.y;
    /* 목줄 한계(0.60 wu): 손 ↔ 목 거리가 넘으면 사람 쪽으로 당긴다 — 구 v35UpdateLeash 의 직접 쓰기를 여기로 옮김 */
    if (a.kind === 'dog' && leash && leash.on && anchor){ var lp = leashPull(a, px, pz, nx, nz, nyaw, dt); nx = lp[0]; nz = lp[1]; }
    if (a.kind === 'human'){ var lh = leashHold(a, px, pz, nx, nz, dt); nx = lh[0]; nz = lh[1]; }
    p.x = nx; p.z = nz;
    if (y != null) p.y = y;
    a.root.rotation.y = nyaw;
    a.writes = a.writes + 1;

    var mdx = nx - px, mdz = nz - pz, moved = Math.hypot(mdx, mdz);
    a.moved = moved; a.lastMove = moved;
    var spd = dt > 1e-4 ? moved / dt : 0;
    a.frameSpd = spd;

    /* basisYaw: 실제 변위가 문턱을 넘을 때만 갱신, 정지 시 동결 — 이동 중에는 제한된 속도로 부드럽게 따라간다
       (사람이 급히 돌아설 때 heel 슬롯이 순식간에 반대쪽으로 튀지 않게 · Claude 안 frameYaw 2.5 계열) */
    if (spd > CFG[a.kind].idleEnter && moved > 1e-6){
      var bWant = Math.atan2(mdx, mdz);
      a.basisYaw = approachYaw(a.basisYaw, bWant, (a.kind === 'human' ? CFG.human.basisYawRate : CFG.dog.basisYawRate), dt);
    }

    /* Δyaw 점프 검사 */
    var dyaw = Math.abs(wrapPi(nyaw - pyaw));
    var lim = (a.maxYawApplied != null ? a.maxYawApplied : CFG[a.kind].maxYawWalk) * dt + CFG.yawSlack;
    if (dyaw > lim + 1e-9){
      stats.yawJumps++;
      pushSample(stats.yawSamples, { t: +time.toFixed(2), kind: a.kind, dyaw: +dyaw.toFixed(4), limit: +lim.toFixed(4), dt: +dt.toFixed(3) });
    }

    /* 한 프레임 순간이동 검사 — collideMove 가 밀어낸 것(좀은 통로 반지름 전환 등)은 collisionPush 로 따로 센다 */
    if (moved > CFG.bigJump){
      if (a.pushFrame){
        stats.collisionPush++;
        pushSample(stats.pushSamples, { t: +time.toFixed(2), kind: a.kind, moved: +moved.toFixed(4), x: +nx.toFixed(2), z: +nz.toFixed(2) });
      } else {
        stats.bigJumps++;
        pushSample(stats.bigJumpSamples, { t: +time.toFixed(2), kind: a.kind, moved: +moved.toFixed(4), x: +nx.toFixed(2), z: +nz.toFixed(2) });
      }
    }

    /* 문워크: 속력 > 0.25 && dot(forward, vel) < -0.25 가 2프레임 연속 */
    if (spd > 0.25 && moved > 1e-6){
      var fx = Math.sin(nyaw), fz = Math.cos(nyaw);
      var dot = (fx * mdx + fz * mdz) / moved;
      if (dot < -0.25){
        a.moonN++;
        if (a.moonN === 2){
          stats.moonwalk++;
          pushSample(stats.moonSamples, { t: +time.toFixed(2), kind: a.kind, spd: +spd.toFixed(3), dot: +dot.toFixed(3) });
        }
      } else a.moonN = 0;
    } else a.moonN = 0;

    /* 봉선포천 침범 검사(하드 클램프를 뚫었을 때만 0 이 아님) */
    if (riverHit(nx, nz)){
      stats.riverHits++;
      pushSample(stats.riverSamples, { t: +time.toFixed(2), kind: a.kind, x: +nx.toFixed(3), z: +nz.toFixed(3) });
    }

    updateGait(a, spd, dt);

    a.cx = p.x; a.cz = p.z; a.cy = a.root.rotation.y;

    /* 동행견 애니메이션은 여기 한 번만 (v35GuestAnim 1회 · mixer.update 중복 0) */
    if (a.kind === 'dog' && a.extra && hooks.guestAnim){
      /* 갤럽 모션은 사람도 빠를 때(또는 견사에서 달려 나올 때)만 — 느린 산책에서 잠깐 따라잡을 때는 Walk 배속으로 */
      var tp = topOf(a), fastG = a.gait === 'gallop' && !(tp && tp.id !== 'escortPath' && human && human.frameSpd < 0.8);
      try { hooks.guestAnim(a.extra, a.gait !== 'idle', dt, fastG); stats.guestAnimCalls++; } catch (eA) {}
    }
    return true;
  }

  /* ── 외부에서 몰래 바꾼 transform 탐지 ── */
  function checkExternal(a){
    var p = a.root.position, y = a.root.rotation.y;
    if (Math.abs(p.x - a.cx) > 1e-4 || Math.abs(p.z - a.cz) > 1e-4 || Math.abs(wrapPi(y - a.cy)) > 1e-4){
      stats.external++;
      pushSample(stats.externalSamples, { t: +time.toFixed(2), kind: a.kind, dx: +(p.x - a.cx).toFixed(4), dz: +(p.z - a.cz).toFixed(4), dyaw: +wrapPi(y - a.cy).toFixed(4) });
      a.cx = p.x; a.cz = p.z; a.cy = y;
    }
  }

  /* 벽·울타리 충돌(있을 때만) — 산책·멈춤이 함께 쓴다 */
  function collideAt(a, px, pz, nx, nz, R){
    if (!(hooks.hasColl && hooks.hasColl() && hooks.collide)) return [nx, nz];
    if (hooks.collR){ try { R = hooks.collR(px, pz, R); } catch (eR) {} }
    var rr = hooks.collide(px, pz, nx, nz, R);
    if (Math.hypot(rr[0] - nx, rr[1] - nz) > 0.1) a.pushFrame = true;
    return rr;
  }

  /* ── 태스크별 1프레임 계산 ── */
  function idleStep(a, dt, work){
    var sp = CFG[a.kind];
    a.speed = 0;
    var p = a.root.position, yaw = a.root.rotation.y;
    if (a.face){
      var dx = a.face.x - p.x, dz = a.face.z - p.z;
      if (dx * dx + dz * dz > 1e-6){
        a.maxYawApplied = sp.maxYawWork;
        yaw = approachYaw(yaw, Math.atan2(dx, dz), sp.maxYawWork, dt);
      }
    } else {
      a.maxYawApplied = 0;   // lockYaw: 대기·작업 중 회전 드리프트 0
    }
    return { x: p.x, z: p.z, yaw: yaw, y: null };
  }

  /* 2단계: 산책 중 잠깐 멈춤(사람 hold) · 개성 동작(강아지 act)
     — 걷던 방향으로 부드럽게 감속해 멈춘 뒤 필요하면 face 쪽을 천천히 돌아본다 (순간 정지·급회전 0) */
  function brakeStep(a, decel, dt){   // 보던 방향으로 감속만 — 다 멈추면 a.speed = 0
    var p = a.root.position, px = p.x, pz = p.z, yaw = a.root.rotation.y, nx = px, nz = pz;
    a.speed = Math.max(0, Math.min(a.speed, a.frameSpd + 0.05) - decel * dt);
    a.maxYawApplied = CFG.hold.yaw;
    if (a.speed > 0.01){
      nx = px + Math.sin(yaw) * a.speed * dt; nz = pz + Math.cos(yaw) * a.speed * dt;
      var rr = collideAt(a, px, pz, nx, nz, CFG[a.kind].R); nx = rr[0]; nz = rr[1];
      if (riverHit(nx, nz)){ nx = px; nz = pz; a.speed = 0; }
    } else a.speed = 0;
    return { x: nx, z: nz, yaw: yaw, y: null };
  }
  function holdStep(a, t, dt){
    t.t = (t.t || 0) + dt;
    var out = brakeStep(a, CFG.hold.decel, dt), px = out.x, pz = out.z, yaw = out.yaw;
    if (!a.speed){
      var f = (t.face === 'human') ? (human && human.root.position) : (t.face === 'dog') ? (dog && dog.root.position) : t.face;
      if (f && Math.hypot(f.x - px, f.z - pz) > 0.02) yaw = approachYaw(yaw, Math.atan2(f.x - px, f.z - pz), CFG.hold.yaw, dt);
    }
    if (t.t >= t.dur){ t.done = true; if (t.onDone){ try { t.onDone(); } catch (eO) {} } }
    out.yaw = yaw; return out;
  }

  /* 기존 V49_LOOP 경로 추종 (사람 산책) — 컨트롤러가 이번 프레임 s 를 넣어 준다
     · 진행 방향(목표 쪽)을 향해 approachYaw · 등지고 있으면 제자리 선회 우선(문워크 0) */
  function strollStep(a, t, dt){
    var sp = CFG[a.kind];
    var p = a.root.position, px = p.x, pz = p.z;
    var smp = null;
    if (t.pt) smp = t.pt;   // 2단계: 컨트롤러가 준 앞쪽 지점(합류 길 · 구역 동선 공통)
    else { try { smp = hooks.loopSample ? hooks.loopSample(t.s) : null; } catch (e) { smp = null; } }
    if (!smp){ a.speed = 0; a.maxYawApplied = 0; return { x: px, z: pz, yaw: a.root.rotation.y, y: null }; }
    /* 왼쪽 법선 = (tz, -tx) */
    var lane = t.lane || 0, ahead = t.ahead || 0;
    var gx = smp.x + smp.tz * lane + smp.tx * ahead;
    var gz = smp.z - smp.tx * lane + smp.tz * ahead;
    var dx = gx - px, dz = gz - pz, dist = Math.hypot(dx, dz);
    var vmax = t.speed || sp.walk;
    var targetSpd = vmax;   // 경로 점은 계속 움직인다 — 도착 판정으로 속도를 0 으로 끊으면 걸음이 끊긴다(걷기↔대기 떨림)
    a.speed = clamp(a.speed + clamp(targetSpd - a.speed, -sp.decel * dt, sp.accel * dt), 0, 10);
    var yaw = a.root.rotation.y;
    var wantYaw = dist > 1e-6 ? Math.atan2(dx, dz) : yaw;
    var yawErr = Math.abs(wrapPi(wantYaw - yaw));
    var maxY = (a.speed > 0.9) ? sp.maxYawRun : (t.pt ? CFG.strollYaw : sp.maxYawWalk);
    if (dist > 1e-4 && yawErr > 0.005) yaw = approachYaw(yaw, wantYaw, maxY, dt);
    yawErr = Math.abs(wrapPi(wantYaw - yaw));
    var face = Math.cos(yawErr);
    if (face < 0) face = 0;
    if (yawErr > 2.1) face = 0;
    var step = Math.min(dist, a.speed * dt) * face;
    var nx = px, nz = pz;
    if (dist > 1e-6 && step > 0){ nx = px + dx / dist * step; nz = pz + dz / dist * step; }
    if (t.pt){ var rs = collideAt(a, px, pz, nx, nz, sp.R); nx = rs[0]; nz = rs[1]; }
    if (riverHit(nx, nz)){ nx = px; nz = pz; a.speed = 0; }
    a.maxYawApplied = maxY;
    return { x: nx, z: nz, yaw: yaw, y: hooks.groundY ? hooks.groundY('human') : null };
  }

  /* 탭 이동(사람) — 목표까지 가속/감속 + 충돌 + 부드러운 회전 + 문워크 금지 */
  function tapStep(a, t, dt){
    var sp = CFG[a.kind];
    var p = a.root.position, px = p.x, pz = p.z;
    var dx = t.tx - px, dz = t.tz - pz, dist = Math.hypot(dx, dz);
    var yaw = a.root.rotation.y;
    var maxY = (a.speed > 0.95) ? sp.maxYawRun : sp.maxYawWalk;
    var wantYaw = dist > 1e-6 ? Math.atan2(dx, dz) : yaw;
    var yawErr = Math.abs(wrapPi(wantYaw - yaw));
    var turn = maxY;
    if (t.quick){ maxY = sp.maxYawStick; turn = Math.min(maxY, yawErr * 20 + 2); }   // 끝은 부드럽게
    if (dist > 1e-4 && yawErr > 0.005) yaw = approachYaw(yaw, wantYaw, turn, dt);
    yawErr = Math.abs(wrapPi(wantYaw - yaw));
    /* 등지고 있으면(yawErr > 2.1) 제자리 선회 우선 → 뒷걸음(문워크) 0. cos² 로 앞을 볼수록 가속 */
    var face = Math.cos(yawErr);
    if (face < 0) face = 0;
    if (yawErr > 2.1) face = 0;
    var want = t.want || 0;
    var targetSpd = (dist > 1e-4) ? want * face * face : 0;
    a.speed = clamp(a.speed + clamp(targetSpd - a.speed, -sp.decel * dt, (t.quick ? sp.accelStick : sp.accel) * dt), 0, 10);
    var step = (face > 0.001) ? Math.min(dist, a.speed * dt) : 0;
    var nx = px, nz = pz;
    if (dist > 1e-6 && step > 0){ nx = px + dx / dist * step; nz = pz + dz / dist * step; }
    if (!t.free && hooks.hasColl && hooks.hasColl() && hooks.collide){
      var R = (t.R || sp.R);
      if (hooks.collR){ try { R = hooks.collR(px, pz, R); } catch (eR) {} }
      var rr = hooks.collide(px, pz, nx, nz, R);
      if (Math.hypot(rr[0] - nx, rr[1] - nz) > 0.1) a.pushFrame = true;
      nx = rr[0]; nz = rr[1];
    }
    if (riverHit(nx, nz)){ nx = px; nz = pz; a.speed = 0; }
    /* 도착해 멈춰 있을 때 작업 응시(face) 요청이 있으면 최대 작업 회전속도로 천천히 돌린다 */
    if (a.face && dist <= 0.06 && Math.hypot(nx - px, nz - pz) < 1e-5){
      var fx = a.face.x - nx, fz = a.face.z - nz;
      if (fx * fx + fz * fz > 1e-6){
        a.maxYawApplied = sp.maxYawWork;
        yaw = approachYaw(yaw, Math.atan2(fx, fz), sp.maxYawWork, dt);
        return { x: nx, z: nz, yaw: yaw, y: hooks.groundY ? hooks.groundY('human') : null };
      }
    }
    a.maxYawApplied = maxY;
    return { x: nx, z: nz, yaw: yaw, y: hooks.groundY ? hooks.groundY('human') : null };
  }

  /* 끼어들기 탈출 슬라이드 — 짧은 거리(0.10~0.24)를 충돌 무시하고 부드럽게 비켜 준다(회전 잠금) */
  function slideStep(a, t, dt){
    t.t = (t.t || 0) + dt;
    var dur = t.dur || 0.42;
    var k = Math.min(1, t.t / dur), e = k * k * (3 - 2 * k);
    var nx = t.fx + (t.tx - t.fx) * e, nz = t.fz + (t.tz - t.fz) * e;
    if (riverHit(nx, nz)){ nx = t.fx; nz = t.fz; }
    var moved = Math.hypot(nx - a.root.position.x, nz - a.root.position.z);
    a.speed = dt > 1e-4 ? moved / dt : 0;
    a.maxYawApplied = 0;   // lockYaw
    if (k >= 1){
      t.done = true;
      if (t.onDone){ try { t.onDone(); } catch (eO) {} }
    }
    return { x: nx, z: nz, yaw: a.root.rotation.y, y: hooks.groundY ? hooks.groundY(a.kind) : null };
  }

  /* 견사 마중 나가기/들어가기 — 컨트롤러가 넘긴 경로 위 지점으로 일정 속도로 따라간다 */
  function escortStep(a, t, dt){
    var sp = CFG.dog;
    var p = a.root.position, px = p.x, pz = p.z;
    var dx = t.tx - px, dz = t.tz - pz, dist = Math.hypot(dx, dz);
    var speed = t.speed || 0.62;
    if (human && human.tautSpd) speed = Math.max(speed, Math.min(1.5, human.tautSpd * 1.1));
    var step = Math.min(dist, speed * dt);
    var nx = px, nz = pz;
    if (dist > 1e-6 && step > 0){ nx = px + dx / dist * step; nz = pz + dz / dist * step; }
    if (riverHit(nx, nz)){ nx = px; nz = pz; }
    var moved = Math.hypot(nx - px, nz - pz);
    var yaw = a.root.rotation.y;
    var maxY = t.maxYaw || (t.fast ? sp.maxYawGallop : sp.maxYawWalk);
    var wantYaw = dist > 1e-5 ? Math.atan2(dx, dz) : (t.dirYaw != null ? t.dirYaw : yaw);
    if (moved > 1e-6) yaw = approachYaw(yaw, wantYaw, maxY, dt);
    else if (t.dirYaw != null && t.moving !== false) yaw = approachYaw(yaw, t.dirYaw, maxY, dt);
    /* 넓은 각이면 이동을 줄여 선회를 먼저(문워크 0) — 경로 위 지점은 그대로 따라간다 */
    if (moved > 1e-6){
      var yawErr2 = Math.abs(wrapPi(wantYaw - yaw));
      var fc = Math.cos(yawErr2); if (fc < 0) fc = 0; if (yawErr2 > 2.1) fc = 0;
      if (fc < 0.999 && dist > 1e-6){ nx = px + dx / dist * step * fc; nz = pz + dz / dist * step * fc; moved = Math.hypot(nx - px, nz - pz); }
    }
    a.speed = moved / dt;
    a.maxYawApplied = maxY;
    return { x: nx, z: nz, yaw: yaw, y: hooks.groundY ? hooks.groundY('dog') : null };
  }

  /* ── 14차 ②: 울타리·정문 기둥에 막힌 강아지 우회 ──
     한 자리에서 실제로 못 움직일 때만 끼어들어 '지금 갈 점'만 바꿔 준다 — 이동·회전·충돌·기록은 heelStep → commit 그대로(단일 기록자).
     1차 = 사람이 실제로 지나간 발자취 가운데 지금 곧장 보이는 가장 최근 점 (사람이 지나간 길이므로 정문 틈을 반드시 지난다)
     2차 = index.html 길찾기(hooks.dogRoute) 경유점 — 발자취가 안 보이거나 발자취로도 못 풀 때 */
  function dogR(x, z){ var R = CFG.dog.R; if (hooks.collR){ try { R = hooks.collR(x, z, R); } catch (e) {} } return R; }
  function narrowAt(x, z){ return dogR(x, z) < CFG.dog.R - 1e-6; }   // 견사 복도 · 문 안쪽처럼 좁은 반지름을 쓰는 자리
  function lineBlocked(x0, z0, x1, z1){
    var S = CFG.stall, d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / S.stepLen));
    var col = hooks.hasColl && hooks.hasColl() && hooks.collide, px = x0, pz = z0;
    for (var i = 1; i <= n; i++){
      var nx = x0 + (x1 - x0) * i / n, nz = z0 + (z1 - z0) * i / n;
      if (riverHit(nx, nz)) return true;
      if (col){
        var R = Math.min(dogR(px, pz), dogR(nx, nz));   // 실제 이동과 같은 반지름(복도·문은 좁은 값) — 표본이 문턱을 건너뛰어도 좁은 쪽으로
        var rr = hooks.collide(px, pz, nx, nz, R);
        if (Math.hypot(rr[0] - nx, rr[1] - nz) > S.push) return true;
      }
      px = nx; pz = nz;
    }
    return false;
  }
  function trailPoint(a, px, pz){   // 곧장 보이는 가장 최근 발자취 (오래된 점부터 밟으면 되돌아가므로 최근 점 우선)
    var T = a.trail, lo = Math.max(0, T.length - CFG.stall.see);
    for (var i = T.length - 1; i >= lo; i--){
      if (Math.hypot(T[i].x - px, T[i].z - pz) < CFG.stall.near) return null;   // 이미 그 발자취 위인데 더 최근 점이 안 보인다 → 2차로
      if (!lineBlocked(px, pz, T[i].x, T[i].z)) return T[i];
    }
    return null;
  }
  /* 우회 길은 늘 '사람'을 향한다(슬롯은 복도 안쪽·벽 너머에 놓일 수 있다).
     복도·문 안쪽을 지나는 점은 고르지 않는다 */
  function pickVia(a, px, pz, skipTrail){
    var h = human.root.position;
    var c = skipTrail ? null : trailPoint(a, px, pz);
    if (c && !narrowAt(c.x, c.z)) return { kind: 'trail', pts: [{ x: c.x, z: c.z }], i: 0 };
    var r = null; try { r = hooks.dogRoute ? hooks.dogRoute(px, pz, h.x, h.z) : null; } catch (eD) { r = null; }
    if (!r || !r.length) return null;
    for (var i = 0; i < r.length; i++) if (narrowAt(r[i].x, r[i].z)) return null;
    return { kind: 'way', pts: r, i: 0 };
  }
  function viaLeft(v, px, pz){   // 지금 우회 길의 남은 거리
    var d = 0, x = px, z = pz;
    for (var i = v.i; i < v.pts.length; i++){ d += Math.hypot(v.pts[i].x - x, v.pts[i].z - z); x = v.pts[i].x; z = v.pts[i].z; }
    return d;
  }
  function setVia(st, v, px, pz){ st.via = v; st.left = v ? viaLeft(v, px, pz) : 0; st.left0 = st.left; st.leftT = 0; }
  function dropVia(st){ st.via = null; st.cool = CFG.stall.cool; st.t = 0; st.slow = 0; stats.stallDrops++; }
  function stallWatch(a, tx, tz, err, dt){   // → 이번 프레임에 갈 우회점 또는 null
    var S = CFG.stall, p = a.root.position, px = p.x, pz = p.z, hp = human.root.position, st = a.stall;
    var D = Math.hypot(hp.x - px, hp.z - pz);
    if (!st) st = a.stall = { x: px, z: pz, t: 0, sx: px, sz: pz, slow: 0, chk: 0, via: null, left: 0, left0: 0, leftT: 0, cool: 0 };
    if (D <= S.back){   // 사람 곁이면 우회할 일이 없다
      if (st.via) fixed(st);
      st.t = 0; st.slow = 0; st.x = st.sx = px; st.z = st.sz = pz;
      return null;
    }
    if (st.cool > 0) st.cool -= dt;
    var trying = err > S.err && !a.rest;
    if (Math.hypot(px - st.x, pz - st.z) > S.moved){ st.x = px; st.z = pz; st.t = 0; }
    else if (!trying) st.t = 0;
    else if ((a.yawOff || 0) < 0.6) st.t += dt;   // 제자리에서 도는 중은 끼임이 아니다
    if (!trying || Math.hypot(px - st.sx, pz - st.sz) > S.slowMoved){ st.sx = px; st.sz = pz; st.slow = 0; } else st.slow += dt;
    st.chk -= dt;
    var due = st.chk <= 0; if (due) st.chk = S.check;
    if (!st.via){
      /* 실제로 못 움직일 때만 시작한다 — 벽을 타고 미끄러져 들어가는 중(직선은 막혀 보여도 나아가는 중)에는 평소 heel 이 더 잘 지나간다.
         견사 복도·문 안쪽이 끼어 있으면(사람 또는 강아지) 우회하지 않는다: 우회 길이 복도 안으로 끌고 들어가지 않게 */
      var frozen = st.t >= S.t;
      if (D <= S.far || st.cool > 0 || !(frozen || st.slow >= S.slowT)) return null;
      if (narrowAt(px, pz) || narrowAt(hp.x, hp.z)) return null;
      setVia(st, pickVia(a, px, pz, false), px, pz);
      stats.stalls++;
      pushSample(stats.stallSamples, { t: +time.toFixed(2), why: frozen ? 'stall' : 'slow', by: st.via ? st.via.kind : '', x: +px.toFixed(2), z: +pz.toFixed(2), err: +err.toFixed(2) }, 10);
      st.t = 0; st.slow = 0;
      if (!st.via){ dropVia(st); return null; }
    } else if (due){
      if (!lineBlocked(px, pz, tx, tz) || (st.via.kind === 'way' && !lineBlocked(px, pz, hp.x, hp.z))){ fixed(st); return null; }   // 곧은 길이 다시 열렸다 → 평소 heel 로
      if (st.via.kind === 'trail'){   // 나아갈수록 더 최근 발자취가 보인다
        var c = trailPoint(a, px, pz), q = st.via.pts[0];
        if (c && (c.x !== q.x || c.z !== q.z)) setVia(st, { kind: 'trail', pts: [{ x: c.x, z: c.z }], i: 0 }, px, pz);
      }
    }
    var v = st.via;
    while (v.i < v.pts.length && Math.hypot(v.pts[v.i].x - px, v.pts[v.i].z - pz) < S.near) v.i++;
    st.leftT += dt;
    if (v.i >= v.pts.length){   // 다 왔는데 아직 막혀 있으면 다음 길을 고른다 (제자리에서 되풀이하지 않게 나아간 만큼만)
      if (st.left0 < S.near * 2){ dropVia(st); return null; }
      setVia(st, pickVia(a, px, pz, v.kind === 'trail'), px, pz);
    } else if (st.leftT >= S.retry){   // 남은 길이 줄지 않는다 → 발자취였으면 길찾기로 한 번, 그것도 아니면 버리고 평소 heel 로
      var left = viaLeft(v, px, pz);
      if (left > st.left - S.gain){ if (v.kind === 'trail') setVia(st, pickVia(a, px, pz, true), px, pz); else st.via = null; }
      else { st.left = left; st.leftT = 0; }
    }
    if (!st.via){ dropVia(st); return null; }
    return st.via.pts[Math.min(st.via.i, st.via.pts.length - 1)];
  }
  function fixed(st){ stats.stallFixes++; if (st.via.kind === 'trail') stats.stallTrail++; else stats.stallWay++; st.via = null; st.t = 0; st.slow = 0; }

  /* 동행견 heel — 사람의 basisYaw 기준 뒤 0.36 · 왼쪽 0.28 슬롯을 따라간다 (사람 먼저 갱신된 이번 프레임 기준) */
  function heelStep(a, t, dt){
    var sp = CFG.dog, hl = CFG.heel;
    var p = a.root.position, px = p.x, pz = p.z;
    if (!human){ a.speed = 0; a.maxYawApplied = 0; return { x: px, z: pz, yaw: a.root.rotation.y, y: null }; }
    var hp = human.root.position;
    var basis = (human.basisYaw != null) ? human.basisYaw : human.root.rotation.y;
    /* 8차: 슬롯 방향을 평활한다 — 사람 진행각의 프레임별 미세한 흔들림이 강아지 머리로 옮지 않게 */
    if (a.heelBasis == null) a.heelBasis = basis;
    var bErr = Math.abs(wrapPi(basis - a.heelBasis));
    a.heelBasis = basis = approachYaw(a.heelBasis, basis, Math.min(hl.basisRate, bErr * hl.basisK), dt);
    var s = Math.sin(basis), c = Math.cos(basis);
    /* 뒤 0.36 · 왼쪽 0.28 (왼쪽 = (cos yaw, -sin yaw)) */
    var sx = hp.x - s * hl.behind + c * hl.left;
    var sz = hp.z - c * hl.behind - s * hl.left;

    /* 사람 발자취 — 좁은 통로·문에서 옆자리가 막히면 따라가며 통로 중심으로 붙인다 */
    var trail = a.trail;
    var lastT = trail.length ? trail[trail.length - 1] : null;
    if (!lastT || Math.hypot(hp.x - lastT.x, hp.z - lastT.z) > 0.12){
      trail.push({ x: hp.x, z: hp.z });
      if (trail.length > CFG.stall.trail) trail.shift();   // 14차 ②: 막혔을 때 되밟을 수 있게 길게 기억한다(평소 추종에는 쓰지 않는다)
    }
    while (trail.length > 1 && Math.hypot(px - trail[0].x, pz - trail[0].z) < 0.16) trail.shift();

    var tx = sx, tz = sz, ux = s, uz = c;   // u = 사람을 따라 나아가는 방향
    if (slotBlocked(sx, sz, sp.R)){
      var ddx = hp.x - px, ddz = hp.z - pz, dd = Math.hypot(ddx, ddz);
      if (dd > 0.05){ tx = hp.x - ddx / dd * hl.behind; tz = hp.z - ddz / dd * hl.behind; ux = ddx / dd; uz = ddz / dd; }
      else { tx = hp.x - s * hl.behind; tz = hp.z - c * hl.behind; }
      if (hooks.inCorridor && hooks.inCorridor(tx, tz) && hooks.corrZ){
        try { tz = hooks.corrZ(tx); } catch (eC) {}
      }
    } else if (trail.length > 1 && Math.hypot(hp.x - trail[trail.length - 1].x, hp.z - trail[trail.length - 1].z) > 0.05){
      /* 통로에서 막혔던 순간이 지나면 발자취를 비운다 */
      a.trailTrailT = (a.trailTrailT || 0) + dt;
    }

    /* 8차: 목표는 슬롯 그대로 두고 목줄은 commit 의 부드러운 당김에 맡긴다 (손 흔들림이 목표점으로 옮지 않게).
       원하는 속도 = 사람 속도(진행 방향) + 슬롯 오차 × gain → 슬롯에 닿으면 사람과 같은 속도·방향이 되어
       몇 mm 짜리 오차 방향으로 머리가 홱홱 돌지 않는다 */
    var dx = tx - px, dz = tz - pz, err = Math.hypot(dx, dz);
    var lead = Math.max(human.frameSpd || 0, human.tautSpd || 0), still = lead < 0.1;   // 사람이 기다리는 중이면 가려던 속도로 따라잡는다
    var vx = ux * lead + dx * hl.gain, vz = uz * lead + dz * hl.gain;
    if (!still){   // 사람보다 앞섰으면 되돌아가지 말고 천천히 걸으며 기다린다
      var fw = vx * ux + vz * uz, fwLow = lead * hl.fwdMin;
      if (fw < fwLow && err < sp.catchupErr){ vx += ux * (fwLow - fw); vz += uz * (fwLow - fw); }
    }
    /* 사람이 되돌아올 때 겹치지 않게 비켜선다 — 멀어지는 쪽 + 제 자리(왼쪽) 쪽으로 */
    var ax = px - hp.x, az = pz - hp.z, ad = Math.hypot(ax, az);
    var near = ad < hl.space && ad > 1e-4;
    if (near){
      var rep = (hl.space - ad) * hl.spaceK;
      vx += (ax / ad + (still ? 0 : c)) * rep; vz += (az / ad - (still ? 0 : s)) * rep;
    }
    var want = Math.hypot(vx, vz), vmax;
    if (err > sp.catchupErr) vmax = Math.min(sp.catchupMax, Math.max(sp.catchupFloor, lead * sp.catchupMul));
    else {
      vmax = Math.max(sp.minWalk, want);
      if (lead < 0.8) vmax = Math.min(vmax, sp.gallopEnter - 0.04);   // 사람이 천천히 걸으면 강아지도 Walk 유지 (걷기↔갤럽 들락날락 0)
    }
    a.rest = still && err <= (a.rest ? hl.restOut : hl.restIn);   // 사람이 멈추면 슬롯 근처에서 쉰다 — 문턱 하나로 들락날락하지 않게
    /* 14차 ②: 울타리·정문 기둥에 막혀 있으면 우회점 쪽으로 걷는다 (열리면 바로 위의 평소 목표로 복귀) */
    var via = stallWatch(a, tx, tz, err, dt);
    if (via){
      vx = via.x - px; vz = via.z - pz; want = Math.hypot(vx, vz); err = Math.max(err, want); near = false; a.rest = false;
      vmax = Math.min(sp.catchupMax, Math.max(CFG.stall.floor, lead * sp.catchupMul));
      if (lead < 0.8) vmax = Math.min(vmax, sp.gallopEnter - 0.04);
    }
    var yaw = a.root.rotation.y;
    var maxY = (a.speed > 0.9) ? sp.maxYawGallop : sp.maxYawWalk;
    var wantYaw = want > 1e-4 ? Math.atan2(vx, vz) : yaw;
    var yawErr = Math.abs(wrapPi(wantYaw - yaw));
    if (!a.rest) yaw = approachYaw(yaw, wantYaw, Math.min(maxY, yawErr * hl.yawK * (near ? 2 : 1)), dt);
    yawErr = a.yawOff = Math.abs(wrapPi(wantYaw - yaw));
    /* 크게 돌 때는 속도를 '목표'로만 낮춘다 — 이동은 늘 보고 있는 방향이므로 뒷걸음(문워크)·제자리 급정지가 없다 */
    var face = Math.max(still ? 0 : hl.turnMin, Math.cos(yawErr));
    var fast = lead >= 0.8;
    a.speed = Math.min(a.speed, a.frameSpd + 0.3);   // 벽에 막혔다 풀릴 때 튀어 나가지 않게
    a.speed = clamp(a.speed + clamp((a.rest ? 0 : vmax * face) - a.speed, -(fast ? sp.decel : hl.decel) * dt, (fast || near ? sp.accel : hl.accel) * dt), 0, 10);
    var step = a.speed * dt; if (still || via) step = Math.min(step, via ? want : err);
    var nx = px + Math.sin(yaw) * step, nz = pz + Math.cos(yaw) * step;
    if (hooks.hasColl && hooks.hasColl() && hooks.collide){
      var R = sp.R;
      if (hooks.collR){ try { R = hooks.collR(px, pz, R); } catch (eR) {} }
      var rr = hooks.collide(px, pz, nx, nz, R);
      if (Math.hypot(rr[0] - nx, rr[1] - nz) > 0.1) a.pushFrame = true;
      nx = rr[0]; nz = rr[1];
    }
    if (hooks.inCorridor && hooks.inCorridor(nx, nz) && hooks.corrZ){
      /* 통로 중심선 보정도 한 프레임 0.04 wu 씩만 (통로에 막 들어설 때 순간이동 방지) */
      try { var cz = hooks.corrZ(nx); var czd = (cz - nz) * Math.min(1, dt * 8); if (czd > 0.04) czd = 0.04; else if (czd < -0.04) czd = -0.04; nz += czd; } catch (eC2) {}
    }
    if (riverHit(nx, nz)){ nx = px; nz = pz; a.speed = 0; }
    a.maxYawApplied = maxY;
    return { x: nx, z: nz, yaw: yaw, y: hooks.groundY ? hooks.groundY('dog') : null };
  }

  /* ── 액터 1명 실행 ── */
  function runActor(a, dt, halt){
    if (halt){ a.pushFrame = false; var b = brakeStep(a, CFG[a.kind].decel, dt); commit(a, b.x, b.z, b.yaw, b.y, dt); return; }   // 제자리에 멈춤 — 하던 일(스택)은 그대로 두고, 풀리면 이어서 한다
    while (a.stack.length && topOf(a).done) a.stack.pop();
    var t = topOf(a);
    a.pushFrame = false;
    var out = a.kind === 'dog' ? comeStep(a, dt) : null;
    if (out){ commit(a, out.x, out.z, out.yaw, out.y, dt); return; }
    if (!t) out = idleStep(a, dt, false);
    else if (t.id === 'stroll') out = strollStep(a, t, dt);
    else if (t.id === 'tap') out = tapStep(a, t, dt);
    else if (t.id === 'slide') out = slideStep(a, t, dt);
    else if (t.id === 'escortPath') out = escortStep(a, t, dt);
    else if (t.id === 'heel') out = heelStep(a, t, dt);
    else if (t.id === 'hold' || t.id === 'act') out = holdStep(a, t, dt);
    else if (t.id === 'work') out = idleStep(a, dt, true);
    else out = idleStep(a, dt, false);
    commit(a, out.x, out.z, out.yaw, out.y, dt);
  }

  /* ── 프레임 1회 진입점 ── */
  function tick(dt, halt){   // halt = 이번 프레임은 둘 다 그 자리에 멈춰 기다린다
    if (!enabled) return;
    dt = Math.min(Math.max(dt || 0, 0), 0.05);
    if (!(dt > 0)) return;
    time += dt;
    stats.frames++;
    lastTick = { dt: dt, t: time };
    anchorTick(dt);
    if (human){ human.writes = 0; checkExternal(human); runActor(human, dt, halt); }   // 사람 먼저
    anchorPlace();
    if (dog){ dog.writes = 0; checkExternal(dog); runActor(dog, dt, halt); }           // 강아지는 이번 프레임 사람 위치·basisYaw 를 읽는다
    var wm = Math.max(human ? human.writes : 0, dog ? dog.writes : 0);
    if (wm > stats.writeMax) stats.writeMax = wm;
    stats.ticks++;
  }

  /* ── 외부 API ── */
  function beginStroll(s, lane, ahead, speed, pt){
    if (!human) return;
    var t = findTask(human, 'stroll');
    if (!t){ human.stack.length = 0; t = { id: 'stroll' }; human.stack.push(t); }
    else {
      /* 기존 stroll 을 맨 위로 */
      var i = human.stack.indexOf(t);
      if (i >= 0 && i < human.stack.length - 1){ human.stack.splice(i, 1); human.stack.push(t); }
      else if (i < human.stack.length - 1){ human.stack.length = i + 1; }
    }
    t.s = s; t.lane = lane; t.ahead = ahead; t.speed = speed; t.pt = pt || null; t.done = false;
    human.face = null;
  }
  function setStroll(s, lane, ahead, speed, pt){
    if (!human) return;
    var t = topOf(human);
    if (t && t.id === 'stroll'){ t.s = s; t.lane = lane; t.ahead = ahead; t.speed = speed; t.pt = pt || null; return; }
    if (t && t.id === 'hold' && !t.done) return;   // 잠깐 멈춘 동안에는 그대로 둔다(끝나면 pop 되어 산책으로 복귀)
    beginStroll(s, lane, ahead, speed, pt);
  }
  function setTap(opts){
    if (!human || !opts) return;
    var t = topOf(human);
    if (t && t.id === 'tap'){
      if (Math.hypot(opts.tx - t.tx, opts.tz - t.tz) > 0.05) human.face = null;
      t.tx = opts.tx; t.tz = opts.tz; t.want = opts.want; t.free = !!opts.free; t.R = opts.R; t.quick = !!opts.quick;
      return;
    }
    var want = { id: 'tap', tx: opts.tx, tz: opts.tz, want: opts.want, free: !!opts.free, R: opts.R, quick: !!opts.quick };
    if (opts.underStroll && t && t.id === 'stroll'){ human.stack.push(want); human.face = null; return; }
    if (opts.underStroll && t && (t.id === 'work' || t.id === 'hold')){ replaceTopOf(human, want); human.face = null; return; }   // 작업 취소 → 탭 이동
    human.stack.length = 0; human.stack.push(want); human.face = null;
  }
  function endTap(){
    if (!human) return;
    var t = topOf(human);
    if (t && (t.id === 'tap' || t.id === 'slide')) human.stack.pop();
  }
  function slide(opts){
    if (!human || !opts) return;
    human.face = null;
    replaceTopOf(human, { id: 'slide', fx: opts.fx, fz: opts.fz, tx: opts.tx, tz: opts.tz, dur: opts.dur || 0.42, t: 0, onDone: opts.onDone, done: false });
  }
  function pushWork(){
    if (!human) return;
    replaceTopOf(human, { id: 'work', lock: true });
    human.face = null;
  }
  function popToStroll(){
    if (!human) return;
    while (human.stack.length > 1) human.stack.pop();
    if (human.stack.length === 1 && human.stack[0].id !== 'stroll') human.stack.length = 0;
    human.face = null;
  }
  function clearHuman(){
    if (!human) return;
    human.stack.length = 0; human.face = null; human.trail = [];
  }
  function faceTo(kind, x, z){
    var a = kind === 'dog' ? dog : human;
    if (!a) return false;
    a.face = { x: x, z: z };
    return true;
  }
  function heel(guest){
    if (!guest || !guest.root) return;
    var d = bindDog(guest);
    if (!d) return;
    var t = topOf(d);
    if (t && (t.id === 'heel' || (t.id === 'act' && !t.done))) return;   // 개성 동작은 시간이 다 되면 스스로 내려와 heel 로 돌아간다
    d.stack.length = 0; d.stack.push({ id: 'heel' });
  }
  function escortTarget(guest, opts){
    if (!guest || !guest.root || !opts) return;
    var d = bindDog(guest);
    if (!d) return;
    var t = topOf(d);
    if (!t || t.id !== 'escortPath'){ d.stack.length = 0; t = { id: 'escortPath' }; d.stack.push(t); }
    t.tx = opts.tx; t.tz = opts.tz; t.dirYaw = opts.dirYaw; t.speed = opts.speed; t.fast = !!opts.fast; t.moving = opts.moving !== false; t.maxYaw = opts.maxYaw || 0;
  }
  /* 산책 위에 멈춤 / heel 위에 개성 동작을 올린다 — 아래 상태가 맞을 때만(true/false) */
  function hold(opts){
    var t = topOf(human);
    if (!t || t.id !== 'stroll') return false;
    human.stack.push({ id: 'hold', dur: opts.dur || 2, t: 0, face: opts.face || null, onDone: opts.onDone, done: false });
    human.face = null; stats.holds++;
    return true;
  }
  function act(name, opts){
    var t = topOf(dog);
    if (!t || t.id !== 'heel') return false;
    opts = opts || {};
    dog.stack.push({ id: 'act', name: name, dur: opts.dur || 2, t: 0, face: opts.face || null, onDone: opts.onDone, done: false });
    dog.face = null; noteAct(name);
    return true;
  }
  function noteAct(name){ stats.acts++; stats.actKinds[name] = (stats.actKinds[name] || 0) + 1; }
  /* 끼어들기(탭 이동·귀가): 멈춤·개성 동작만 내리고 아래 산책/heel 은 그대로 둔다 */
  function endActs(){
    var h = topOf(human), d = topOf(dog), n = 0;
    if (h && h.id === 'hold'){ human.stack.pop(); n++; }
    if (d && d.id === 'act'){ dog.stack.pop(); n++; }
    return n;
  }
  function actName(){ var d = topOf(dog); return (d && d.id === 'act' && !d.done) ? d.name : null; }

  /* ── 산책 구역 추첨 ── */
  var ROUTE_W = { gate: 0.93, yard: 0.04, shelter: 0.01, field: 0.02 };
  function pickZone(r){
    if (r == null) r = Math.random();
    var acc = 0, last = 'yard';
    for (var k in ROUTE_W){ acc += ROUTE_W[k]; last = k; if (r < acc - 1e-9) return k; }
    return last;
  }

  /* ── 보상 장부 ──
     begin(key, {dur, grant}) : 이미 다른 작업이 진행 중이거나 같은 키면 false
     tick(dt)                 : 동작 시간이 다 되면 grant() 를 정확히 1번 부른다(먼저 비우고 부름 → 재진입 중복 0)
     cancel()                 : 보상 없이 취소 */
  var work = { cur: null, begun: 0, granted: 0, cancelled: 0, blocked: 0, once: {}, onceN: 0, log: [] };
  function workLog(ev, key){ work.log.push({ t: +time.toFixed(2), ev: ev, key: key }); if (work.log.length > 30) work.log.shift(); }
  function workBegin(key, opts){
    if (work.cur){ work.blocked++; workLog('blocked', key); return false; }
    work.cur = { key: key, t: 0, dur: opts.dur || 1, grant: opts.grant };
    work.begun++; workLog('begin', key);
    return true;
  }
  function workTick(dt){
    var w = work.cur; if (!w) return;
    w.t += Math.max(0, dt || 0);
    if (w.t < w.dur) return;
    work.cur = null; work.granted++; workLog('grant', w.key);
    try { w.grant(); } catch (eG) { if (root.console) root.console.warn('[movement] 작업 보상 처리 실패:', eG && eG.message || eG); }
  }
  function workCancel(){
    if (!work.cur) return false;
    work.cancelled++; workLog('cancel', work.cur.key); work.cur = null;
    return true;
  }
  /* 산책 완료처럼 id 가 있는 보상 — 같은 id 는 두 번째부터 false */
  function grantOnce(id){
    if (!id) return true;
    if (work.once[id]){ work.blocked++; workLog('blocked', id); return false; }
    if (++work.onceN > 200){ work.once = {}; work.onceN = 1; }
    work.once[id] = 1; work.granted++; workLog('grant', id);
    return true;
  }
  function workState(){
    return { active: work.cur ? work.cur.key : null, t: work.cur ? +work.cur.t.toFixed(2) : 0, dur: work.cur ? work.cur.dur : 0,
      begun: work.begun, granted: work.granted, cancelled: work.cancelled, blocked: work.blocked, log: work.log.slice(-12) };
  }

  function teleport(kind, x, z, yaw){
    var a = kind === 'dog' ? dog : human;
    if (!a) return false;
    var p = a.root.position;
    p.x = x; p.z = z;
    if (yaw != null) a.root.rotation.y = yaw; else yaw = a.root.rotation.y;
    a.cx = x; a.cz = z; a.cy = yaw;
    a.speed = 0; a.frameSpd = 0; a.moved = 0; a.lastMove = 0; a.basisYaw = yaw;
    a.gait = 'idle'; a.gaitAge = 0; a.moonN = 0; a.face = null; a.trail = []; a.heelBasis = null; a.rest = false; a.stall = null;
    if (a.kind === 'human'){ a.stack.length = 0; }
    return true;
  }

  /* ── 진단 프로브 ── */
  function snap(a){
    if (!a) return null;
    var t = topOf(a);
    return {
      x: +a.root.position.x.toFixed(3), z: +a.root.position.z.toFixed(3),
      yaw: +a.root.rotation.y.toFixed(3), basisYaw: +a.basisYaw.toFixed(3),
      speed: +a.speed.toFixed(3), frameSpd: +a.frameSpd.toFixed(3), moved: +a.moved.toFixed(4),
      gait: a.gait, gaitAge: +a.gaitAge.toFixed(3), state: t ? t.id : 'idle',
      stack: a.stack.map(function (k) { return k.id; }),
      stall: (a.stall && a.stall.via) ? a.stall.via.kind : null,
      writes: a.writes, maxYaw: a.maxYawApplied, face: a.face ? true : false
    };
  }
  function snapshot(){
    return {
      on: !!enabled, version: VERSION, time: +time.toFixed(3), frames: stats.frames,
      lastDt: lastTick.dt,
      stats: {
        frames: stats.frames, ticks: stats.ticks,
        yawJumps: stats.yawJumps, flutter: stats.flutter, moonwalk: stats.moonwalk,
        doubleWrite: stats.doubleWrite, writeMax: stats.writeMax, external: stats.external,
        riverHits: stats.riverHits, riverBlocks: stats.riverBlocks, bigJumps: stats.bigJumps, collisionPush: stats.collisionPush,
        transitions: stats.transitions, guestAnimCalls: stats.guestAnimCalls,
        holds: stats.holds, acts: stats.acts, actKinds: JSON.parse(JSON.stringify(stats.actKinds)),
        leashPulls: stats.leashPulls, leashHard: stats.leashHard, leashMaxOver: +stats.leashMaxOver.toFixed(4), leashD: stats.leashD == null ? null : +stats.leashD.toFixed(4),
        stalls: stats.stalls, stallFixes: stats.stallFixes, stallTrail: stats.stallTrail, stallWay: stats.stallWay, stallDrops: stats.stallDrops
      },
      stallSamples: stats.stallSamples.slice(0, 10),
      work: workState(), act: actName(),
      samples: {
        yaw: stats.yawSamples.slice(0, 5), flutter: stats.flutterSamples.slice(0, 5), moon: stats.moonSamples.slice(0, 5),
        external: stats.externalSamples.slice(0, 5), river: stats.riverSamples.slice(0, 5),
        bigJump: stats.bigJumpSamples.slice(0, 5), push: stats.pushSamples.slice(0, 5), double: stats.doubleSamples.slice(0, 5)
      },
      transitions: stats.transitionLog.slice(-12),
      human: snap(human), dog: snap(dog)
    };
  }
  function reset(){
    stats.frames = 0; stats.ticks = 0; stats.yawJumps = 0; stats.flutter = 0; stats.moonwalk = 0;
    stats.doubleWrite = 0; stats.writeMax = 0; stats.external = 0; stats.riverHits = 0; stats.riverBlocks = 0;
    stats.bigJumps = 0; stats.collisionPush = 0; stats.transitions = 0; stats.guestAnimCalls = 0;
    stats.holds = 0; stats.acts = 0; stats.actKinds = {};
    stats.leashPulls = 0; stats.leashHard = 0; stats.leashMaxOver = 0; stats.leashD = null;
    stats.stalls = 0; stats.stallFixes = 0; stats.stallTrail = 0; stats.stallWay = 0; stats.stallDrops = 0; stats.stallSamples.length = 0;
    stats.yawSamples.length = 0; stats.flutterSamples.length = 0; stats.moonSamples.length = 0;
    stats.externalSamples.length = 0; stats.riverSamples.length = 0; stats.bigJumpSamples.length = 0;
    stats.pushSamples.length = 0; stats.doubleSamples.length = 0; stats.transitionLog.length = 0;
    if (human) human.moonN = 0;
    if (dog) dog.moonN = 0;
  }

  function init(h){
    hooks = h || {};
    enabled = (root.MOVEMENT_ON !== false);
    return true;
  }
  function setEnabled(on){
    enabled = !!on;
    if (!enabled){ if (human) clearHuman(); dog = null; workCancel(); }
    return enabled;
  }

  var API = {
    version: VERSION, CFG: CFG, stats: stats,
    init: init, setEnabled: setEnabled,
    isOn: function () { return !!enabled && root.MOVEMENT_ON !== false; },
    bindHuman: bindHuman, bindDog: bindDog, unbindDog: unbindDog,
    beginStroll: beginStroll, setStroll: setStroll, setTap: setTap, endTap: endTap,
    slide: slide, pushWork: pushWork, popToStroll: popToStroll, clearHuman: clearHuman,
    faceTo: faceTo, heel: heel, escortTarget: escortTarget, teleport: teleport, setLeash: setLeash,
    hold: hold, act: act, noteAct: noteAct, endActs: endActs, actName: actName,
    routeWeights: ROUTE_W, pickZone: pickZone,
    work: { begin: workBegin, tick: workTick, cancel: workCancel, once: grantOnce, state: workState, busy: function () { return !!work.cur; } },
    tick: tick, reset: reset, snapshot: snapshot, probe: snapshot,
    get: function (kind) { return kind === 'dog' ? dog : human; },
    heelSlot: function () {
      if (!human) return null;
      var basis = human.basisYaw != null ? human.basisYaw : human.root.rotation.y;
      var s = Math.sin(basis), c = Math.cos(basis);
      return { x: human.root.position.x - s * CFG.heel.behind + c * CFG.heel.left, z: human.root.position.z - c * CFG.heel.behind - s * CFG.heel.left };
    },
    riverHit: riverHit,
    approachYaw: approachYaw
  };

  root.Movement = API;
  root.__mvProbe = {
    on: (root.MOVEMENT_ON !== false),
    reset: reset,
    snapshot: snapshot,
    stats: stats,
    actors: function () { return { human: snap(human), dog: snap(dog) }; },
    cfg: CFG
  };
})(typeof window !== 'undefined' ? window : this);
