/* world3d · js/game/farm-tools.js — 도구 들기·밭일 동작 (farm.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4WorkOf(kind){ return V4WORK[kind === 'poop' && v4ToolPicks().clean === 'broom' ? 'sweep' : kind]; }
  function v36HandBone(side){
    var H = S.human; if (!H) return null;
    if (V36_TOOL.hand[side] && V36_TOOL.hand[side].parent) return V36_TOOL.hand[side];
    var names = side === 'L' ? ['LeftHand', 'mixamorig:LeftHand', 'mixamorigLeftHand', 'HandL', 'Hand_L', 'L_Hand'] : ['RightHand', 'mixamorig:RightHand', 'mixamorigRightHand', 'HandR', 'Hand_R', 'R_Hand'];
    var b = null;
    for (var i = 0; i < names.length && !b; i++) b = H.model.getObjectByName(names[i]);
    if (!b) H.model.traverse(function(o){ if (!b && o.isBone && names.indexOf(o.name) >= 0) b = o; });
    if (!b && side === 'R'){ H.model.traverse(function(o){ if (!b && o.isBone && /hand/i.test(o.name)) b = o; }); }
    if (!b){ H.model.traverse(function(o){ if (!b && o.isBone && /hand/i.test(o.name)) b = o; }); }
    V36_TOOL.hand[side] = b || null;
    return b;
  }
  function v4WorkTurn(o){   // 그쪽으로 돌아서는 데 걸리는 시간 (mvFaceTo = 초당 1.8 라디안)
    var R = S.human.root, a = Math.atan2(o.x - R.position.x, o.z - R.position.z) - R.rotation.y;
    return MOVE_ON ? Math.max(0, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) - 0.25) / 1.8 : 0;
  }
  function v4ToolQuat(ax, face, out){   // y축 = 도구가 뻗는 쪽, z축 = 날이 보는 쪽
    var y = ax.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(), x = y.clone().cross(z);
    return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  function v4ToolLoad(key){   // 한 번만 받아서 계속 쓴다 (옷을 갈아입어도 그대로)
    if (V36_TOOL.tpl[key]) return;
    var df = V4TOOLDEF[key], g = V36_TOOL.tpl[key] = new THREE.Group(); g.visible = false;
    loadGLB('assets/tools/' + key + '.glb').then(function(gltf){
      var m = gltf.scene;
      m.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
      v4ToolTint(key, m);   // 상점에서 산 색
      var box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3()), V = function(a){ return new THREE.Vector3(a[0], a[1], a[2]); };
      m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2).sub(V(df.grip));   // 쥐는 곳을 원점으로
      var turn = new THREE.Group(); turn.add(m); v4ToolQuat(V(df.ax), V(df.face), turn.quaternion).invert();
      g.userData.max = Math.max(sz.x, sz.y, sz.z); g.add(turn);
    }, function(){ delete V36_TOOL.tpl[key]; });
  }
  /* 도구를 손에 쥐여 준다: at = 손바닥(월드), ax · face = 도구가 향할 쪽(월드) */
  function v4ToolPut(side, key, at, ax, face){
    var g = V36_TOOL.tpl[key], b = v36HandBone(side); if (!g || !g.userData.max || !b) return;
    if (g.parent !== b) b.add(g);
    b.updateWorldMatrix(true, false);
    g.scale.setScalar(S.human.height * V4TOOLDEF[key].len / g.userData.max / b.getWorldScale(_pv1).x);
    b.getWorldQuaternion(_pq1).invert(); g.quaternion.copy(_pq1.multiply(v4ToolQuat(ax, face, _pq2)));
    b.worldToLocal(g.position.copy(at));
    g.visible = true;
  }
  function v36HideTools(){
    Object.keys(V36_TOOL.tpl).forEach(function(k){ V36_TOOL.tpl[k].visible = false; });
  }
  function v36PlayTool(kind, target, dur, onDone){   // kind = V4WORK 의 작업 이름
    if (!S._arriving && v4ActionBusy()) return null;   // v4.16 (48번): 다른 동작 중 호미질·삽질 금지
    var wk = v4WorkOf(kind), ta = { kind: kind, t: 0, dur: dur || 1.2, done: false, onDone: onDone, target: target || null, p: { low: !!wk.kneel }, max: wk.bend, lean: 0, turn: 0 };
    if (target && V4WORK_HAND[kind]) ta.t = -v4WorkTurn(target);   // 돌아서는 동안은 음수 — 마주 본 뒤에 손을 뻗는다
    if (V36_TOOL.live) v4WorkClear(V36_TOOL.live);
    V36_TOOL.live = V36_TOOL.anim = ta;
    if (kind === 'weed' && target && target.deco){ target.wrap = target.copy(); target.show(false); }   // 심어 둔 풀은 숨기고, 똑같이 생긴 그 한 포기를 뽑는다
    ta.obj = target && (kind === 'poop' ? target.group : target.wrap) || null;   // 손에 들 진짜 물건
    if (ta.obj){ ta.p0 = ta.obj.position.clone(); ta.s0 = ta.obj.scale.clone(); ta.r0 = ta.obj.rotation.clone(); }
    v36HideTools();
    if (wk.R) v4ToolLoad(wk.R);
    if (wk.L) v4ToolLoad(wk.L);
    if (S.human && target && target.x != null){
      mvFaceTo(target.x, target.z);   // 1단계 코어: 즉시 덮어쓰기 대신 Movement 작업 응시(최대 1.8 rad/s) · ?move=0 이면 기존 즉시 회전
    }
    try { v4Sfx('dig'); } catch (eSfx) {}
    v4ToolSpark(target);
    return ta;
  }
  /* 3차 모션: 작업 보상 장부 — 시작하면 잠그고, 동작이 끝난 순간 1번만 지급. 중간에 다른 곳을 톡 하면 보상 없이 취소.
     ?move=0 에서는 false 를 돌려 기존 즉시 처리로 간다 */
  function v4WorkBegin(key, dur, grant){ return !!(MOVE_ON && window.Movement && Movement.work.begin(key, { dur: dur, grant: grant })); }
  function v4WorkBusy(){ return !!(MOVE_ON && window.Movement && Movement.work.busy()); }
  function v4WorkCancel(){
    if (!v4WorkBusy()) return false;
    Movement.work.cancel();
    try { if (P2.water){ P2.water.can.visible = false; if (P2.drops) P2.drops.forEach(function(d){ d.visible = false; }); P2.water = null; } } catch (e0) {}
    try { if (V36_TOOL.anim){ V36_TOOL.anim = null; v36HideTools(); } } catch (e1) {}
    try { if (V4ANIM.oneshot) v4AnimEndOneShot(false); } catch (e2) {}
    try { if (S.human && S.human.model) S.human.model.rotation.x = 0; } catch (e3) {}
    return true;
  }
  function v36StartPoopClean(po){
    if (!po || !po.alive) return;
    if (!v4PoopCleanOk(po)) return;   // 6차 패치: 울타리 밖·견사 밖에서는 치울 수 없다
    v4EscortCancelEarly('poop');   // 14차 ①
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번): 산책·동행·이동 중 똥 치우기 진입 금지 (목줄 고아 원인 차단)
    if (MOVE_ON && !v4WorkBegin('poop:' + po.id, 1.8 + v4WorkTurn(po), function(){ if (po.alive) cleanPoop(po); })) return;   // 3차 모션: 쓰레받기에 담아 든 뒤 1회 지급 · 이미 작업 중이면 무시
    if (S.human){ mvFaceTo(po.x, po.z); }   // 1단계 코어: Movement 작업 응시(즉시 반전 0)
    S.tapActive = false; S.tapTarget = null;
    if (S.mode !== 'Idle'){ S.mode = 'Idle'; applyMode(); updateUI(); }
    /* 1단계 대개편 C5-2: 톡! 1.5초 — 0.5초 반짝임(팝!) + 1.0초 선물 공개(+3 코인 · 고마워 말풍선 1.5초) · 실패/꽝/제한 문구 0% */
    if (po._loveT){ clearTimeout(po._loveT); po._loveT = 0; }
    try { sparkleAt(po.x, 0.14, po.z); } catch (eSp0) {}
    v36PlayTool('poop', po, 2.3, null);
    if (!MOVE_ON) po._loveT = setTimeout(function(){ po._loveT = 0; if (po.alive) cleanPoop(po); }, 500);
  }
  /* 작업 자세 — v4PetTick 에서 부른다(자리·방향이 정해진 뒤). 덧입힌 자세는 다음 프레임에 걷어 낸다.
     동작이 끝나거나 취소되면 어디서 멈췄든 v4WorkClear 한 곳에서 정리한다 */
  function v4WorkClear(ta){
    var o = ta.obj, tg = ta.target;
    if (S.human && S.human.model) S.human.model.rotation.x = 0;
    if (ta.os && V4ANIM.oneshot && V4ANIM.oneshot.id === ta.os) v4AnimEndOneShot(true);
    if (!o) return;
    if (ta.kind === 'weed' && (tg.pulled || tg.deco)){ if (o.parent) o.parent.remove(o); if (!tg.pulled) tg.show(true); return; }
    if (ta.kind === 'mouse' && !tg.alive) o.visible = false;
    if (ta.kind === 'poop' && !tg.alive) return;
    o.position.copy(ta.p0); o.scale.copy(ta.s0); o.rotation.copy(ta.r0);   // 취소 = 제자리로
  }
  function v4WorkCarry(){   // 똥을 치우러 가는 동안 호미와 쓰레받기를 들고 걷는다
    var po = S.pendingPoop && S.tapActive ? S.pendingPoop : V4DETOUR.active && V4DETOUR.kind === 'poop' && V4DETOUR.phase === 'go' ? V4DETOUR.data : null;
    return po && po.alive ? v4WorkOf('poop') : null;
  }
  function v4WorkPose(dt){
    var ta = V36_TOOL.anim, H = S.human, last = V36_TOOL.live;
    if (last && last !== ta){ V36_TOOL.live = null; v4WorkClear(last); }
    var cr = !H ? null : ta ? (ta.t < 0 && v4WorkOf(ta.kind).L ? v4WorkOf(ta.kind) : null) : v4WorkCarry();
    if (V36_TOOL.carry && !cr && !ta) v36HideTools();
    V36_TOOL.carry = !!cr;
    var B = (ta || cr) ? v4PetBones() : null; if (!B) return;
    var R = H.root, ry = R.rotation.y, h = H.height, up = V4PET_UP, f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(-f.z, 0, f.x);   // rt = 오른쪽
    var dir = function(a, b, c){ return new THREE.Vector3().addScaledVector(f, a).addScaledVector(rt, b).addScaledVector(up, c); };   // 앞 · 오른쪽 · 위
    var at = function(a, b, c){ return dir(a * h, b * h, c * h).add(R.position); };   // 사람 기준 자리 (키 = 1)
    if (cr){
      v4ToolLoad(cr.R); v4ToolLoad(cr.L);
      [['R', B.fore, B.hand, cr.R, cr.R === 'tool_broom' ? dir(0.75, 0.1, -0.45) : dir(0.55, 0.1, -0.8), dir(-0.5, 0, -0.5)], ['L', B.lfore, B.lhand, cr.L, dir(0.15, -0.05, -1), dir(1, 0, 0)]].forEach(function(q){
        if (!q[1] || !q[2]) return;
        var a = q[1].getWorldPosition(new THREE.Vector3()), b = q[2].getWorldPosition(new THREE.Vector3());
        v4ToolPut(q[0], q[3], b.clone().addScaledVector(b.clone().sub(a), 0.45), q[4], q[5]);
      });
      return;
    }
    var wk = v4WorkOf(ta.kind), tg = ta.target, t = ta.t, D = 0.32, k;
    if (wk.kneel && !ta.os && !ta.stand){   // 무릎 꿇기 = 심기 동작의 첫 자세 (쓰다듬기와 같은 방법)
      if (v4AnimPlayOnce('PlantAPlant', 60000, { hold: true, force: true, work: true, timeScale: 0.001 })){ ta.os = V4ANIM.oneshot.id; k = H.actions.PlantAPlant; k.stopFading(); k.fadeIn(0.3); }
      else ta.stand = true;
    }
    if (tg && tg.x != null) D = Math.max(0.24, Math.min(0.42, Math.hypot(tg.x - R.position.x, tg.z - R.position.z) / h));
    var o = ta.obj, w = v4Smooth(t / 0.2) * (1 - v4Smooth((t - ta.dur + 0.25) / 0.25)), hold = v4PoseHold([B.spine, B.head, B.arm, B.fore, B.hand, B.larm, B.lfore, B.lhand]);
    var right = function(T){ return v4PetReach(ta, B, T, w, dt); };
    var left = function(T){ return B.larm && B.lfore && B.lhand ? v4ArmReach(B.larm, B.lfore, B.lhand, T, w, rt.clone().negate()) : T; };
    var both = function(T, gap){ var a = right(T.clone().addScaledVector(rt, gap * h)), b = left(T.clone().addScaledVector(rt, -gap * h)); return a.lerp(b, 0.5); };
    var ease = function(a, d){ return v4Smooth((t - a) / d); }, mid;
    var rise = wk.pose === 'pull' ? ease(V4PULL_T, 0.22) : wk.pose === 'grab' ? ease(0.5, 0.3) : 0;   // 잡은 뒤에는 허리를 편다
    if (wk.bend) ta.max = Math.max(0.05, wk.bend * (1 - rise));
    ta.lean = Math.min(ta.lean, (ta.max || (wk.kneel ? 0.6 : 0.22)) * w);
    if (wk.pose === 'dig'){
      var r = (1 + Math.cos(t * 9)) / 2, palm = right(at(0.24, 0.10, 0.40 + 0.07 * r));   // r: 1 = 떠올림 · 0 = 찌름
      var a = Math.acos(Math.max(0.3, Math.min(0.96, (palm.y - R.position.y) / (h * V4TOOLDEF.tool_shovel.len * 0.88)))) + 0.35 * r;   // 날 끝이 땅에 닿는 기울기
      v4ToolPut('R', wk.R, palm, dir(Math.sin(a), 0, -Math.cos(a)), up);
    } else if (wk.pose === 'pull'){
      var gy = Math.max(0.12, Math.min(0.34, (tg && tg.y || 0) * 1.1 / h)), big = tg && tg.r ? Math.min(1, 0.17 / tg.r) : 1;   // 큰 풀은 조금 위를 잡고, 들면 품에 들어갈 만큼 작아진다
      var tug = t < 0.32 || t > V4PULL_T ? 0 : Math.abs(Math.sin((t - 0.32) / (V4PULL_T - 0.32) * Math.PI * 2)), pop = ease(V4PULL_T, 0.16);
      mid = both(at(D - 0.02 * tug, 0, gy + 0.035 * tug).lerp(at(0.27, 0, 0.44), pop), 0.035);
      H.model.rotation.x = -0.24 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - V4PULL_T) / 0.55)));   // 뽑힌 반동으로 뒤로 휘청
      if (o){
        o.position.copy(ta.p0); o.scale.set(ta.s0.x * (1 - 0.12 * tug), ta.s0.y * (1 + 0.3 * tug), ta.s0.z * (1 - 0.12 * tug));
        if (pop > 0){ mid.y -= 0.07 * h; o.position.lerp(mid, pop); o.scale.multiplyScalar((1 + (big - 1) * pop) * Math.max(0.01, 1 - ease(ta.dur - 0.3, 0.22))); }
      }
    } else if (wk.pose === 'grab'){
      k = rise;
      mid = both(at(D, 0, 0.09).lerp(at(0.27, 0, 0.44), k), 0.05 - 0.015 * ease(0.2, 0.15));
      if (o){
        o.position.copy(ta.p0).lerp(at(D, 0, 0.02), ease(0.05, 0.3));
        if (k > 0){ mid.y -= 0.05 * h; o.position.lerp(mid, k); o.rotation.z = 0.28 * Math.sin(t * 26) * k; o.scale.copy(ta.s0).multiplyScalar(Math.max(0.01, 1 - ease(ta.dur - 0.3, 0.22))); }
      }
    } else if (wk.pose === 'pick'){
      k = (1 - Math.cos(t / ta.dur * Math.PI * 6)) / 2;   // 세 번 따서 품으로
      both(at(0.24, 0, 0.42).lerp(at(D, 0, 0.26), k), 0.05);
    } else {   // scoop: 왼손 쓰레받기를 옆에 대고, 오른손 호미로 긁어 담아 들어 올린다
      var rake = ease(0.55, 0.55), lift = ease(1.2, 0.4), pw = V4TOOLDEF[wk.L].len * 0.30;
      var pan = at(D, -0.17 - 0.12 * (1 - ease(0.1, 0.35)), 0.01 + 0.16 * lift), tilt = 0.45 * lift;
      var bl = at(D, 0.12 - 0.17 * rake, 0.02 + 0.10 * (1 - ease(0.25, 0.25)) + 0.12 * lift), broom = wk.R === 'tool_broom', gax = dir(0.30, -0.45, -0.84).normalize();
      var pr = right(broom ? at(0.22, 0.24, 0.46 + 0.10 * lift) : bl.clone().addScaledVector(gax, -0.17 * h)), pax = dir(0, -Math.sin(tilt), -Math.cos(tilt)), pl = left(pan.clone().addScaledVector(pax, -V4TOOLDEF[wk.L].len * 0.94 * h));
      if (broom){ ta.lean = ta.max * w; gax = bl.clone().sub(pr).normalize(); }   // 빗자루는 끝이 늘 쓸 자리를 향한다
      v4ToolPut('R', wk.R, pr, gax, broom ? dir(0, -1, 0) : dir(0.1, -0.8, -0.5));
      v4ToolPut('L', wk.L, pl, pax, dir(0, 1, 0));
      if (o){ mid = pl.clone().addScaledVector(pax, V4TOOLDEF[wk.L].len * 0.90 * h); mid.y += 0.01; k = Math.max(rake, lift); o.position.copy(ta.p0).lerp(mid, k); if (tg.alive) o.scale.setScalar(1 - 0.58 * k); else o.scale.multiplyScalar(0.42); }   // 쓰레받기에 들어갈 만큼 작아진다
    }
    hold();
  }
  /* 똥·잡초·들쥐 바로 앞 자리 — 그 위에 올라서지 않게 사람 쪽부터 둘레를 돌며 찾는다 */
  function v4WorkSpot(o){
    var far = Math.max(V4WORK_R, (o.r || 0) + 0.08);
    var H = S.human.root.position, base = Math.atan2(H.x - o.x, H.z - o.z), off = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1];
    for (var i = 0; i < off.length; i++){
      var x = o.x + Math.sin(base + off[i]) * far, z = o.z + Math.cos(base + off[i]) * far;
      if (NAV.ready && !navReachable(x, z)) continue;
      if (!COLL.segs.some(function(g){ return segCross(x, z, o.x, o.z, g.ax, g.az, g.bx, g.bz); })) return { x: x, z: z };
    }
    return { x: o.x, z: o.z };
  }
  function v4WorkGo(o){ var p = v4WorkSpot(o); return startTapWalk(p.x, p.z, true); }
