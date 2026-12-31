/* world3d · js/ui/touch.js — 터치·가까이 가면 뜨는 안내·초기 연결
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v4WalkActive(){
    return !!(S.strolling || (typeof ESCORT !== 'undefined' && ESCORT.phase && ESCORT.phase !== 'idle'));
  }
  /* 아이를 고르는 동안(검색창이 열려 있는 동안)에는 가던 산책을 그 자리에서 멈춘다 — 안 고르고 닫으면 하던 산책을 그대로 이어 간다.
     따로 켜고 끄는 값이 없으므로 어떻게 닫아도 멈춘 채로 남지 않는다 · 산책 시간도 그동안은 세지 않는다 */
  function v4WalkHeld(){ return MOVE_ON && V4PICK.on && v4WalkActive(); }
  function v4WalkToggle(){
    /* 발바닥 = '우리 아이 고르기' 탭 열기 (산책은 고른 뒤 버튼으로 시작) */
    try { v4OpenWalkSheet(); } catch (eW) {}
    v4SyncWalkBtn();
    return true;
  }
  function v4WalkAutoTick(now){
    try { v4WalkQueueTick(now); } catch (eWq) {}   /* 산책 대기열 — 한 마리 끝나면 다음 아이 자동 출발 */
    if (!S.strolling) V4WALKT.hi = false;
    else if (!V4WALKT.hi && ESCORT.guest && ESCORT.guest.ready && !V4PICK.on) V4WALKT.hi = (V4ACT.on && V4ACT.src !== v4WalkBtns) || v4WalkAct();   // 함께 걷기 시작하면 할 수 있는 행동을 한 번 보여 준다
    if (!S.strolling && !(MOVE_ON && ESCORT.phase === 'out')){ V4WALKT.ms = 0; V4WALKT.last = 0; return; }   // 3차 모션: 견사에서 만난 순간부터 산책 시간
    var d = V4WALKT.last ? now - V4WALKT.last : 0; V4WALKT.last = now;
    if (S.strollPaused || v4WalkHeld()) return;
    V4WALKT.ms += Math.max(0, Math.min(1000, d));
    if (V4WALKT.ms < V4WALKT.MS || !S.strolling) return;
    V4WALKT.ms = 0;
    stopStroll();
  }
  function v4SyncWalkBtn(){
    var on = v4WalkActive();
    var b = v4Dom('v4-walk-btn');
    if (b && b.__on !== on){
      b.__on = on;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', on ? '산책 중' : '산책');
    }
    var g = v4Dom('v4-garden-btn'), gon = !!v4GardenDoing();
    if (g && g.__on !== gon){ g.__on = gon; g.classList.toggle('on', gon); }
  }
  function v4Rotate(){
    if (V4.rot.busy) return;
    V4.rot.busy = true;
    var inScreenLand = window.innerWidth > window.innerHeight;
    var wasRot = false; try { wasRot = document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port'); } catch (eW0) {}
    try {
      if (inScreenLand){
        document.body.classList.remove('v4-land');
        document.body.classList.toggle('v4-port');
      } else {
        document.body.classList.remove('v4-port');
        document.body.classList.toggle('v4-land');
      }
    } catch (e0) {}
    var nowRot = false; try { nowRot = document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port'); } catch (eW1) {}
    // v4.16 (25번): 가로 전체화면에 들어가면 History 엔트리 1개 추가 → 뒤로가기로 먼저 세로 복귀
    if (nowRot && !wasRot && !V4LANDHIST.pushed){
      try { history.pushState({ v4rot: 1 }, ''); V4LANDHIST.pushed = true; } catch (eH0) {}
    } else if (!nowRot && wasRot && V4LANDHIST.pushed){
      V4LANDHIST.pushed = false; V4LANDHIST.skip++;
      try { history.back(); } catch (eH1) {}
    }
    var fire = function(){ try { window.dispatchEvent(new Event('resize')); } catch (eR) {} try { if (typeof v4ChatViewportFix === 'function') v4ChatViewportFix(); } catch (eVf) {} };
    fire();
    setTimeout(fire, 90);
    setTimeout(fire, 340);
    setTimeout(function(){ V4.rot.busy = false; }, 260);
  }
  /* v4.16 (43번): 다른 유저 탭 — 그 유저 쪽으로 걸어가고 즉시 연한 토스트 */
  function v4TapPeer(pr){
    if (!pr || !pr.ch || !S.human) return;
    var hx = S.human.root.position.x, hz = S.human.root.position.z;
    var px = pr.x, pz = pr.z;
    var dx = px - hx, dz = pz - hz, dd = Math.hypot(dx, dz) || 1;
    var nick = pr.nickname || '봉사자';
    v4ToastNow(nick + ' 님 · 인사하기 ›', function(){ v4ChatToggle(true); }, 4000, 'peertap:' + (pr.uid || nick), true);
    if (dd > 0.5){
      v4EscortCancelEarly('peer');   // 14차 ①
      var tx = px - dx / dd * 0.46, tz = pz - dz / dd * 0.46;
      try {
        if (NAV.ready && !(navFree(tx, tz) && navReachable(tx, tz))){
          var ni = navNearestFree(tx, tz, 40, true);
          if (ni >= 0){ var nc = navCellXZ(ni); tx = nc.x; tz = nc.z; }
        }
      } catch (ePn) {}
      startTapWalk(tx, tz, true);
      V4.lastNear = 'peer:' + (pr.uid || nick);
    }
  }
  function v4TapDog(d){
    if (!d || !d.root) return;
    if (v4FeedIsOpen()) return;
    if (!v4EscortMate(d)) v4EscortCancelEarly('pet');   // 14차 ①: 데리러 가는 그 아이가 아니면
    var _escG = (typeof ESCORT !== 'undefined' && ESCORT.guest) ? ESCORT.guest : null;
    try { v37BarkFor(d); } catch (e) {}
    if (v4PetGo(d, 'pet')){
      if (d.npc && !S.strolling){   // 걸어가는 동안 피드 안내 1줄 — 다 쓰다듬으면 같은 자리에 '간식 주기'
        var nmN = d.name || '아이';
        V4.lastNear = 'dog:' + (d.key || nmN);
        v4ToastNow(nmN + ' · 피드 보기 ›', function(){ v4GoFeedByName(nmN); }, 4000, 'dog:' + (d.key || nmN));
      }
      return;
    }
    /* 다가갈 수 없을 때(견사 안 · 데리러 가는 중 · 막힌 자리): 그 자리에서 반응만 */
    if (d.inside) petDog(d);
    else { v4ReactPlay(d, 'wag', 1.6); showBubble(d === _escG ? 'guest' : d.key, '기분 좋아!', 1500, 'happy'); }
    v4ToastNow((d.name || '아이') + ' 쓰다듬었어요', null, 4000, 'petstroll');
  }
  function v4PetBad(d){ return !d || !d.root || !d.root.parent || !d.actions || !!d.inside || !!d.room52; }   // 견사·방 안 아이는 벽 너머라 표시만
  /* 머리 모양 실측(품종마다 1번): 머리뼈에 붙은 정점에서 이마→뒤통수 선 · 입 · 가운데를 머리뼈 기준 좌표로 */
  function v4PetHead(d){
    var bone = (v4Rig(d) || {}).head, h = V4PET.head[d.type]; if (!bone || h) return bone ? h : null;
    d.root.updateMatrixWorld(true);
    var ry = d.root.rotation.y, sn = Math.sin(ry), cs = Math.cos(ry), v = new THREE.Vector3(), P = [], x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9;
    (d.model || d.root).traverse(function(o){
      if (!o.isSkinnedMesh || !o.skeleton) return;
      var bi = {}, n = 0; o.skeleton.bones.forEach(function(b, i){ for (var q = b; q; q = q.parent) if (q === bone){ bi[i] = 1; n++; break; } });
      if (!n) return;
      o.skeleton.update();
      var g = o.geometry.attributes, fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform', w = new THREE.Vector4(), s = new THREE.Vector4();
      for (var i = 0; i < g.position.count; i++){
        w.fromBufferAttribute(g.skinWeight, i); s.fromBufferAttribute(g.skinIndex, i);
        if ((bi[s.x] ? w.x : 0) + (bi[s.y] ? w.y : 0) + (bi[s.z] ? w.z : 0) + (bi[s.w] ? w.w : 0) < 0.6 * (w.x + w.y + w.z + w.w)) continue;
        v.fromBufferAttribute(g.position, i); o[fn](i, v); v.applyMatrix4(o.matrixWorld);
        var dx = v.x - d.root.position.x, dz = v.z - d.root.position.z, X = dx * cs - dz * sn, Z = dx * sn + dz * cs;   // 아이 기준 좌우 · 앞뒤
        P.push(X, v.y, Z); x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); y0 = Math.min(y0, v.y);
      }
    });
    if (P.length < 90) return null;
    var cx = (x0 + x1) / 2, mid = (x1 - x0) * 0.14, N = 9, top = [], i, k;
    for (k = 0; k < N; k++) top.push(-1e9);
    for (i = 0; i < P.length; i += 3) if (Math.abs(P[i] - cx) < mid){ k = Math.min(N - 1, ((P[i + 2] - z0) / (z1 - z0) * N) | 0); if (P[i + 1] > top[k]) top[k] = P[i + 1]; }
    var best = 0; for (k = 1; k < N; k++) if (top[k] > top[best]) best = k;
    var W = function(X, Y, Z){ return bone.worldToLocal(new THREE.Vector3(d.root.position.x + X * cs + Z * sn, Y, d.root.position.z - X * sn + Z * cs)); }, zAt = function(k){ return z0 + (k + 0.5) / N * (z1 - z0); };
    var line = [];   // 이마 쪽(정수리 앞 1칸) → 뒤통수 쪽(정수리 뒤 2칸)
    for (k = Math.min(N - 1, best + 1); k >= Math.max(0, best - 2); k--) if (top[k] > -1e8) line.push(W(cx, top[k], zAt(k)));
    var mz = -1e9, my = 0; for (i = 0; i < P.length; i += 3) if (Math.abs(P[i] - cx) < mid && P[i + 2] > mz){ mz = P[i + 2]; my = P[i + 1]; }
    var c = W(cx, (y0 + top[best]) / 2, zAt(best));
    h = { line: line, mouth: W(cx, my - (my - y0) * 0.35, mz), front: W(cx, my - (my - y0) * 0.35, mz + 0.05), c: c, r: (x1 - x0) / 2 };
    if (!d.trick && d.type) V4PET.head[d.type] = h;
    return h;
  }
  function v4PetPt(d, p){ var b = d._v4rig.head; b.updateWorldMatrix(true, false); return b.localToWorld(p.clone()); }   // 머리뼈 기준 점 → 지금 월드 자리
  /* 설 자리: 아이가 사람 쪽으로 반쯤 돌아본 자세(DELTA) 기준으로 머리 옆(간식은 입 앞) — 막혀 있으면 아이 둘레를 돌며 찾는다 */
  function v4PetPlan(c){
    var d = c.d, hd = v4PetHead(d), H = S.human.root.position, D = d.root.position.clone(), yaw = d.root.rotation.y; if (!hd) return null;
    var treat = c.kind === 'treat', pc = v4PetPt(d, treat ? hd.mouth : hd.c), h = Math.max(0.02, Math.hypot(pc.x - D.x, pc.z - D.z)), topY = v4PetPt(d, hd.line[Math.min(1, hd.line.length - 1)]).y;
    var low = topY < V4PET.LOW, R = treat ? (low ? 0.185 : 0.215) : low ? hd.r * 0.55 + 0.165 : hd.r + 0.14, turn = !d.trick, i, s;
    var mv = d === ESCORT.guest && MOVE_ON ? Movement.get('dog') : null, br = mv ? mv.frameSpd * mv.frameSpd / 3.8 : 0; D.x += Math.sin(yaw) * br; D.z += Math.cos(yaw) * br;   // 걷던 아이가 멈춰 설 자리
    var base = Math.atan2(H.x - D.x, H.z - D.z);
    var tryAt = function(phi, sg){
      var del = treat ? 0.6 : V4PET.DELTA, psi = yaw, sd = h * Math.sin(del); if (sd > R * 0.95) del = Math.asin(R * 0.95 / h);
      if (turn) psi = phi - sg * del;
      var r = h * Math.cos(del) + Math.sqrt(Math.max(0, R * R - h * h * Math.sin(del) * Math.sin(del))), x = D.x + Math.sin(phi) * r, z = D.z + Math.cos(phi) * r;
      if (NAV.ready && !navReachable(x, z)) return null;
      var hx = D.x + Math.sin(psi) * h, hz = D.z + Math.cos(psi) * h;
      for (var q = 0; q < COLL.segs.length; q++){ var g = COLL.segs[q]; if (segCross(x, z, hx, hz, g.ax, g.az, g.bx, g.bz)) return null; }
      return { x: x, z: z, yaw: psi, side: sg, low: low };
    };
    if (!turn){ for (s = 0; s < 2; s++){ var sg0 = (Math.sin(base - yaw) >= 0) === !s ? 1 : -1, p0 = tryAt(yaw + sg0 * V4PET.DELTA, sg0); if (p0) return p0; } return null; }
    var near = Math.sin(base - yaw) >= 0 ? 1 : -1, off = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1];
    for (i = 0; i < off.length; i++) for (s = 0; s < 2; s++){ var p = tryAt(base + off[i], s ? -near : near); if (p) return p; }
    return null;
  }
  function v4PetHold(d){   // 기다리는 동안 제자리 — 걷던 동작은 대기로
    if (d === ESCORT.guest) return;
    d.tgt = null; d.waitU = Math.max(d.waitU || 0, 600);
  }
  function v4PetClip(d, nm){ var a = d.actions && d.actions[nm]; if (!a || d.trick || d === ESCORT.guest || d.cur === a) return; if (d.cur) d.cur.fadeOut(0.2); d.cur = a; a.reset().fadeIn(0.2).play(); }
  function v4PetGo(d, kind){   // kind = 'pet' | 'treat' · 갈 수 없으면 false
    if (v4PetBad(d) || !S.human || (ESCORT.guest && !S.strolling) || (S.strolling && !MOVE_ON)) return false;
    var o = V4PET.cur; if (o && o.d === d && o.kind === kind) return true;   // 같은 아이 연타 = 하던 그대로
    if (o) v4PetEnd(true);
    if (d.trick && d.npc && (kind === 'treat' || /^R_/.test(d.trick.name))) v4NpcTrickStop(d);
    if (V4_SIT.active) v4SitEnd();
    var c = { d: d, kind: kind, phase: 'go', t: 0, tries: 0, human: S.human, lean: 0, w: 0 }, p = v4PetPlan(c);
    if (!p) return false;
    for (var i = V4_REACT.act.length - 1; i >= 0; i--) if (V4_REACT.act[i].d === d) v4ReactEnd(V4_REACT.act[i], i);
    V4PET.cur = c; v4PetHold(d); if (window.V4BOND) V4BOND.prep(d.type);
    v4PetWalk(c, p);
    return true;
  }
  function v4PetWalk(c, p){
    c.p = p; c.phase = 'go'; c.t = 0; c.on = false;
    if (S.strolling){
      v4StrollDetourGo('pet', c, p.x, p.z);
      if (c.d === ESCORT.guest && MOVE_ON) Movement.act('pet', { dur: 60, face: { x: c.d.root.position.x + Math.sin(p.yaw), z: c.d.root.position.z + Math.cos(p.yaw) } });
    } else startTapWalk(p.x, p.z, true);
    var rt = S.tapRoute, n = rt ? rt.length - 1 : -1;   // 길찾기는 칸(0.12) 가운데에서 끝난다 → 마지막 점만 정확한 자리로
    if (n >= 0 && Math.hypot(rt[n].x - p.x, rt[n].z - p.z) < 0.3){ rt[n] = { x: p.x, z: p.z }; S.tapGoal = rt[n]; if (S.tapRi === n) S.tapTarget = rt[n]; }
  }
  function v4PetArrive(){   // 도착 — 그새 아이가 조금 움직였으면 다시 맞춰 선다(2번까지)
    var c = V4PET.cur; if (!c || c.phase !== 'go') return;
    var H = S.human.root.position, p = v4PetPlan(c);
    if (p && c.tries < 2 && Math.hypot(p.x - H.x, p.z - H.z) > 0.09){ c.tries++; v4PetWalk(c, p); return; }
    c.phase = 'do'; c.t = 0;
    var hd = v4PetHead(c.d), gp = v4PetPt(c.d, c.kind === 'treat' ? hd.mouth : hd.c), fa = Math.atan2(gp.x - H.x, gp.z - H.z) + (c.turn = c.p.low ? 0.15 : 0.4);
    mvFaceTo(H.x + Math.sin(fa), H.z + Math.cos(fa));   // 몸을 살짝 틀어 오른쪽 어깨를 아이 쪽으로 (고개는 아이를 본다)
    if (V36_TOOL.anim){ V36_TOOL.anim = null; v36HideTools(); if (S.human.model) S.human.model.rotation.x = 0; }   // 심심해서 하던 호미질은 내려놓고
    var os = c.p.low && v4AnimPlayOnce('PlantAPlant', 60000, { hold: true, force: true, timeScale: 0.001 });   // 무릎 꿇기 = 심기 동작의 첫 자세 · 큰 아이는 선 채로(대기 자세)
    c.os = os ? V4ANIM.oneshot.id : 0;
    if (os){ var a = S.human.actions.PlantAPlant; a.stopFading(); a.fadeIn(0.35); }
  }
  function v4PetStart(c){   // 둘 다 마주 본 뒤 — 아이 반응 시작
    c.on = true; c.t = 0;
    var k = v4ReactPlay(c.d, c.kind === 'treat' ? 'munch' : 'petted', c.kind === 'treat' ? V4PET.TREAT_T : V4PET.PET_T);
    if (k) k.side = c.p.side;
    showBubble(c.d === ESCORT.guest ? 'guest' : c.d.key, c.kind === 'treat' ? '킁킁, 맛있는 냄새!' : window.V4BOND ? V4BOND.line(c.d, 'pet') : v4BubIsCat(c.d) ? '그르릉~' : '기분 좋아!', c.kind === 'treat' ? 1800 : 3800, 'happy bond');
  }
  function v4PetEnd(cancel){
    var c = V4PET.cur; if (!c) return; V4PET.cur = null;
    var d = c.d, gst = d === ESCORT.guest;
    if (c.food) c.food.visible = false;
    if (c.my != null && c.human.model) c.human.model.position.y = c.my;
    if (c.os && V4ANIM.oneshot && V4ANIM.oneshot.id === c.os) v4AnimEndOneShot(true);
    if (gst && MOVE_ON && Movement.actName() === 'pet') Movement.endActs();
    if (V4DETOUR.active && V4DETOUR.data === c && !cancel) v4DetourResume();
    if (cancel || !d.root.parent) return;
    if (!gst) d.waitU = 1200;
    var key = gst ? 'guest' : d.key, nm = v4NameSay(d.name) || '아이';
    if (c.kind === 'treat'){
      v4TreatYum(d);
      v4Toast(nm + '에게 간식 줬어요', null, 2000, 'dog:' + (d.key || nm));
    } else {
      if (window.V4BOND && V4BOND.react(d, 'pet')){}   // 말투(성격)에 맞는 동작 3~4개 중 하나
      else if (gst || !d.npc) v4ReactPlay(d, 'wag', 1.6); else petDog(d);
      v4PetAsk(d, nm);
    }
  }
  function v4PetAsk(d, nm){   // 쓰다듬은 뒤 '간식주기' — 누를 때만 준다 (할 일 알약 · 못 띄우는 화면이면 눌리는 토스트)
    if (S.strolling && d === ESCORT.guest && v4WalkAct(nm + (v4HasBatchim(nm) ? '이가' : '가') + ' 좋아해요')) return;   // 산책 중 = 산책 알약에 간식주기가 있다
    var go = function(){ if (!v4PetGo(d, 'treat')) v4TreatDog(d); }, key = 'dog:' + (d.key || nm);
    if (typeof v4ActShow === 'function' && v4ActShow(nm + (v4HasBatchim(nm) ? '이가' : '가') + ' 좋아해요', [['간식주기', go]])){ if (V4.toastKey === key) v4HideToast(); return; }
    if (V4.toastKey && V4.toastKey !== key) v4ToastOff();
    v4Toast(nm + '에게 간식주기 ›', go, 6000, key);
  }
  /* 뼈를 월드 축 기준으로 a 라디안 돌린다 */
  function v4BoneSpin(b, axis, a){
    if (!b || !a) return;
    b.parent.updateWorldMatrix(true, false); b.updateWorldMatrix(false, false);
    b.getWorldQuaternion(_pq2); _pq1.setFromAxisAngle(axis, a); _pq2.premultiply(_pq1);
    b.parent.getWorldQuaternion(_pq1); _pq1.invert(); b.quaternion.copy(_pq2.premultiply(_pq1));
    b.updateWorldMatrix(false, true);
  }
  function v4PetBones(){
    var B = v4PourBones(); if (!B) return null;
    if (B.petModel !== B.model){ B.petModel = B.model; B.spine = B.head = B.larm = B.lfore = B.lhand = null; B.shin = []; B.model.traverse(function(o){ if (!o.isBone) return; var n = o.name.replace(/^mixamorig:?/, ''); if (n === 'Spine') B.spine = o; else if (n === 'Head') B.head = o; else if (/^(Left|Right)(LowerLeg|Leg)$/.test(n)) B.shin.push(o); else if (/^Left(Upper)?Arm$/.test(n)) B.larm = o; else if (/^Left(Fore|Lower)Arm$/.test(n)) B.lfore = o; else if (n === 'LeftHand') B.lhand = o; }); }
    return B.arm && B.fore && B.hand ? B : null;
  }
  /* 오른손 바닥을 월드 지점 T 에 댄다: 모자라는 만큼 허리를 숙이고(c.lean) 어깨·팔꿈치를 풀어 맞춘다. 돌려주는 값 = 실제 손바닥 자리 */
  function v4PetReach(c, B, T, w, dt){
    var R = S.human.root, ry = R.rotation.y, f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(-f.z, 0, f.x);   // rt = 오른쪽
    v4BoneSpin(B.spine, rt, -c.lean); v4BoneSpin(B.head, rt, c.max ? c.lean * 0.5 : c.p.low ? c.lean * 0.55 - 0.12 * w : c.lean * 1.2 - 0.10 * w); v4BoneSpin(B.head, V4PET_UP, -c.turn * 0.8 * w);
    var P = v4ArmReach(B.arm, B.fore, B.hand, T, w, rt), miss = P.miss, top = c.max || (c.p.low ? 0.6 : 0.22);
    c.lean = Math.max(0, Math.min(top, c.lean + (w > 0.05 ? miss * (c.max ? 26 : 14) : -c.lean * 8) * dt));
    c.miss = Math.max(0, miss);
    return P;
  }
  /* 한 팔을 월드 지점 T 까지 뻗는다 (out = 팔꿈치가 벌어지는 쪽). 돌려주는 값 = 실제 손바닥 자리, miss = 모자란 길이 */
  function v4ArmReach(arm, fore, hand, T, w, out){
    var A = new THREE.Vector3(), E = new THREE.Vector3(), W = new THREE.Vector3();
    arm.getWorldPosition(A); fore.getWorldPosition(E); hand.getWorldPosition(W);
    var a = A.distanceTo(E), b = E.distanceTo(W), palm = b * 0.55;
    var to = T.clone().sub(A).normalize(), hd = to.clone().addScaledVector(V4PET_UP, -0.25).normalize(), G = T.clone().addScaledVector(hd, -palm);
    var D = G.clone().sub(A), len = D.length(), miss = len - (a + b) * 0.985; D.normalize();
    len = Math.min(len, (a + b) * 0.995);
    var ca = Math.max(-1, Math.min(1, (a * a + len * len - b * b) / (2 * a * len))), pole = new THREE.Vector3(0, -1, 0).addScaledVector(out, 0.7); pole.addScaledVector(D, -pole.dot(D)).normalize();
    var u = D.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(1 - ca * ca));
    v4AimBone(arm, fore, u, w);
    fore.getWorldPosition(E);
    v4AimBone(fore, hand, A.clone().addScaledVector(D, len).sub(E).normalize(), w);
    fore.getWorldPosition(E); hand.getWorldPosition(W);
    var d0 = W.clone().sub(E).normalize();   // 손은 아래팔 방향으로 뻗어 있다 → 손목만 목표 쪽으로 꺾는다
    var ax = d0.clone().cross(hd), an = Math.asin(Math.min(1, ax.length())); if (an > 0.01) v4BoneSpin(hand, ax.normalize(), Math.min(0.9, an) * w);
    W.addScaledVector(d0.lerp(hd, w).normalize(), palm); W.miss = miss;
    return W;
  }
  /* 간식: 강아지 = 뼈다귀 과자, 고양이 = 물고기 과자 (코드로 만든 작은 모양 1개씩 · 내려받기 0) */
  function v4PetFood(cat){
    var k = cat ? 'fish' : 'bone'; if (V4PET.food[k]) return V4PET.food[k];
    var g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: cat ? '#f2a56b' : '#e0a860', roughness: 0.85, emissive: cat ? '#8a4a20' : '#7a5020', emissiveIntensity: 0.22 });
    var add = function(geo, x, y, z, sx, sy, sz){ var o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; }, ball = new THREE.SphereGeometry(1, 12, 9);
    if (cat){
      add(ball, 0, 0, 0.006, 0.013, 0.019, 0.032);
      var tail = add(new THREE.CylinderGeometry(0.4, 1, 1, 3), 0, 0, -0.034, 0.02, 0.018, 0.008); tail.rotation.x = Math.PI / 2;
      var eye = new THREE.MeshBasicMaterial({ color: '#4a2c18' }); [-1, 1].forEach(function(s){ var e = new THREE.Mesh(ball, eye); e.position.set(s * 0.0115, 0.005, 0.022); e.scale.setScalar(0.003); g.add(e); });
    } else {
      add(new THREE.CylinderGeometry(1, 1, 1, 10), 0, 0, 0, 0.0105, 0.05, 0.0105).rotation.x = Math.PI / 2;
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function(q){ add(ball, 0, q[0] * 0.0105, q[1] * 0.027, 0.0125, 0.0135, 0.0135); });
    }
    g.visible = false; S.scene.add(g);
    return (V4PET.food[k] = g);
  }
  function v4PoseHold(list){   // 덧입히기 전 자세를 적어 두고, 덧입힌 뒤 돌려주는 함수를 부르면 다음 프레임에 걷어 낸다
    var bones = list.filter(Boolean), base = bones.map(function(b){ return b.quaternion.clone(); });
    return function(){ bones.forEach(function(b, i){ V4PET.left.push({ b: b, base: base[i], last: b.quaternion.clone() }); }); };
  }
  function v4PetTick(dt){   // Movement.tick 다음 — 사람·아이 자리가 정해진 뒤에 손을 맞춘다
    var L0 = V4PET.left, i;   // 지난 프레임에 덧입힌 자세를 걷어 낸다 (멈춘 동작은 믹서가 뼈를 다시 쓰지 않는다)
    for (i = 0; i < L0.length; i++) if (v4QuatClose(L0[i].b.quaternion, L0[i].last)) L0[i].b.quaternion.copy(L0[i].base);
    V4PET.left = [];
    try { v4WorkPose(dt); } catch (eWk) { window.__petErr = String(eWk && eWk.stack || eWk); }
    v4PetGuestHit();
    var c = V4PET.cur; if (!c) return;
    var d = c.d, gst = d === ESCORT.guest, R = S.human && S.human.root;
    if (!d.root.parent || S.human !== c.human || (!gst && ESCORT.guest && !S.strolling)){ v4PetEnd(true); return; }
    c.t += dt; v4PetHold(d);
    if (!gst && !d.trick){   // 아이가 제자리에서 사람 쪽으로 돌아본다
      var df = ((c.p.yaw - d.root.rotation.y + Math.PI * 3) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      d.root.rotation.y += Math.max(-2.6 * dt, Math.min(2.6 * dt, df));
      v4PetClip(d, Math.abs(df) > 0.12 ? 'Walk' : 'Idle');
    }
    if (c.phase === 'go'){
      var gone = S.strolling ? V4DETOUR.data !== c : (!S.tapActive || !S.tapGoal || Math.hypot(S.tapGoal.x - c.p.x, S.tapGoal.z - c.p.z) > 0.35);
      if (gone && c.t > 0.1) v4PetEnd(true);   // 다른 데를 톡 했다
      return;
    }
    if (S.tapActive || P2.water || V36_TOOL.anim || (S.strolling && V4DETOUR.data !== c) || (V4ANIM.oneshot ? V4ANIM.oneshot.id : 0) !== c.os){ v4PetEnd(true); return; }
    if (!c.on){
      var ya = c.p.yaw - d.root.rotation.y; if (!d.trick && Math.cos(ya) < 0.97 && c.t < 2) return;   // 아이가 마저 돌아볼 때까지
      v4PetStart(c);
    }
    var treat = c.kind === 'treat', T0 = treat ? V4PET.TREAT_T : V4PET.PET_T, t = c.t, B = v4PetBones(), hd = v4PetHead(d), hb = d._v4rig.head;
    if (t >= T0 || !B || !hd){ v4PetEnd(false); return; }
    var kneel = c.p.low && !c.os && B.shin.length === 2;   // 쪼그려 앉는 동작 파일이 안 맞는 옷(멜빵바지 · 반바지): 정강이만 뒤로 접어 무릎을 꿇는다
    var hold = v4PoseHold([B.spine, B.head, B.arm, B.fore, B.hand].concat(kneel ? B.shin : []));
    if (kneel){
      var mo = S.human.model, kn = v4Smooth(t / 0.4) * (1 - v4Smooth((t - T0 + 0.4) / 0.4));
      if (c.my == null) c.my = mo.position.y;
      mo.position.y = c.my; B.shin[0].updateWorldMatrix(true, false); B.shin[0].getWorldPosition(_petV);
      mo.position.y = c.my - Math.max(0, _petV.y - R.position.y - 0.035) / R.scale.y * kn; mo.updateMatrixWorld(true);
      _petV.set(-Math.cos(R.rotation.y), 0, Math.sin(R.rotation.y)); B.shin.forEach(function(b){ v4BoneSpin(b, _petV, -1.45 * kn); });
    }
    hb.updateWorldMatrix(true, false);
    var T = new THREE.Vector3(), out = treat ? 2.5 : T0 - 0.45; c.w = v4Smooth((t - 0.15) / 0.45) * (1 - v4Smooth((t - out) / 0.4));
    if (treat){
      T.copy(hd.mouth); hb.localToWorld(T); _petV.copy(hd.front); hb.localToWorld(_petV); _petV.sub(T).normalize();
      T.addScaledVector(_petV, 0.036 + 0.05 * (1 - v4Smooth((t - 0.5) / 0.4))).addScaledVector(V4PET_UP, -0.012);
    } else {
      var cy = Math.max(0, t - 0.5) / 0.95 % 1, dn = cy < 0.62, u = dn ? v4Smooth(cy / 0.62) : 1 - v4Smooth((cy - 0.62) / 0.38), q = u * (hd.line.length - 1), i0 = Math.min(hd.line.length - 1, q | 0), i1 = Math.min(hd.line.length - 1, i0 + 1);   // 쓸어 주고(닿은 채) → 살짝 들어 앞으로
      T.copy(hd.line[i0]).lerp(hd.line[i1], q - i0); hb.localToWorld(T);
      _petV.set(R.position.x - T.x, 0, R.position.z - T.z).normalize();
      var sd = c.p.low ? 0.25 : 0.8;   // 큰 아이는 정수리보다 사람 쪽 옆머리 — 서로 머리가 부딪히지 않게
      T.addScaledVector(_petV, hd.r * sd); T.y += 0.012 - hd.r * (1 - Math.sqrt(1 - sd * sd)) + (dn ? 0 : 0.022 * Math.sin((cy - 0.62) / 0.38 * Math.PI));
    }
    c.T = T; c.palm = v4PetReach(c, B, T, c.w, dt);
    if (treat){
      var F = c.food || (c.food = v4PetFood(v4BubIsCat(d))), bite = t < 1.0 ? 1 : t < 1.45 ? 0.7 : t < 1.9 ? 0.4 : 0;
      F.visible = bite > 0 && c.w > 0.05; F.scale.setScalar(Math.max(0.01, bite) * Math.max(1.05, Math.min(1.7, d.height * 3.4)));
      F.position.copy(c.palm).addScaledVector(_petV, -0.02); F.position.y += 0.016; F.rotation.y = d.root.rotation.y + Math.PI / 2;
    }
    hold();
  }
  /* 산책 중인 아이도 3D 에서 톡 할 수 있게 — 판정 구 1개를 지금 나온 아이에게 붙인다 */
  function v4PetGuestHit(){
    var g = ESCORT.guest, m = V4PET.hit; if (!P2.hitMat) return;
    if (!m){ m = V4PET.hit = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), P2.hitMat); m.userData.pick = { type: 'dog', ref: null }; P2.pick.push(m); }
    if (m.userData.pick.ref === (g && g.ready ? g : null)) return;
    if (m.parent) m.parent.remove(m);
    m.userData.pick.ref = null;
    if (g && g.ready){ m.scale.setScalar(Math.max(0.17, g.height * 0.45)); m.position.set(0, g.height * 0.55, 0); g.root.add(m); m.userData.pick.ref = g; }
  }
  function v4PoopGo(){
    var po = v4NearestOf((P2.poops || []).filter(function(p){ return p.alive; }));
    if (!po){ v4Toast('치울 똥이 없어요', null, 2000, 'vcnone'); return false; }
    v4TapPoop(po); return true;
  }
  function v4TapPoop(po){
    if (!po || !po.alive || !S.human) return;
    if (v4FeedIsOpen()) return;
    v4EscortCancelEarly('poop');   // 14차 ①
    var ken = v4KenAt(po.x, po.z, 0);
    if (ken){   // 6차 패치: 견사 안 똥 = 그 견사 안으로 들어가서 치운다
      if (S.strolling || v4EscortActive()) v4Toast('견사 안 똥은 산책이 끝나면 들어가서 치워요', null, 2200, 'poopskip', true);   // 산책·동행 중에는 건너뛰기 (다른 아이를 데리고 남의 견사에 들어가지 않는다)
      else v4PkGo(po, ken);
      return;
    }
    if (S.strolling){ try { v4StrollDetourGo('poop', po, po.x, po.z); v4Toast('같이 똥을 치우러 가요', null, 1800, 'poopgo', true); } catch (eD) {} return; }   // v4.20: 산책 중에도 같이 가서 치우고 이어 산책
    var pdd = Math.hypot(S.human.root.position.x - po.x, S.human.root.position.z - po.z);
    if (pdd > 0.15 && pdd < 0.40 && v4PoopCleanOk(po)) v36StartPoopClean(po);
    else { S.pendingPoop = po; v4Toast('똥을 치우러 가요 ›', null, 2500, 'poopgo', true); try { v4WorkGo(po); v4PoopRouteCheck(po); } catch (eW) {} }   // v4.11: 탭 즉시 하단 토스트(지연 0)
  }
  function v4TapKennel(kk){   // 견사 탭 — 3D 와 2D 지도가 같이 쓴다
    var lb = v52KenLabel(kk);
    var nms = (kk.names || []).filter(Boolean);
    if (V4MAP.open) v4MapPick(kk.id);
    else if (V52.kennel && V52.kennel.id === kk.id){ var nn = v52KenNearName(kk) || nms[0]; if (nn) v4GoFeedByName(nn); return; }   // 이미 들여다보는 중 → 톡 한 아이 피드
    /* 5차 패치: 그 견사 문 1개만 열고 앞 펜스를 옅게 · 카메라 줌 인 (산책·에스코트 중에는 기존 안내만) */
    if (v52KennelEnter(kk) && V4MAP.open){
      v4ToastNow(lb + (nms.length ? ' · ' + nms.slice(0, 3).join(', ') + (nms.length > 3 ? ' 외' : '') : '') + ' · 들여다보기 ›', v4Close2D, 4000, 'k:' + kk.id);
      return;
    }
    v4ToastNow(lb + (nms.length ? ' · ' + nms.slice(0, 3).join(', ') + (nms.length > 3 ? ' 외' : '') : '') + ' ›', (function(nm){ return function(){ v4GoFeedByName(nm); }; })(nms[0]), 4000, 'k:' + kk.id);
  }
  function v4PlotInfo(slot){
    var rec = v36RecOf(slot), day = v36DayOf(rec);
    if (!rec || !v4PlotPlanted(slot) || !isFinite(day) || day <= 0){ var n = 0; try { n = v4Seeds(); } catch (eSd) {} return { act: 'plant', label: '빈 밭 · 씨앗 ' + n + '알 · 심기 ›' }; }
    var sp = slot.species || rec.sp, nm = sp ? v35PlantLabel(sp) : '새싹';
    if (day >= 7) return { act: 'harvest', label: nm + ' 7/7일 · 수확하기 ›' };
    var watered = !!(rec.w && rec.w.indexOf(dayKey()) >= 0), grow = nm + ' ' + day + '/7일 · ' + (7 - day) + '일 남음';
    return { act: 'water', label: grow + (watered ? ' · 물 줬어요' : ' · 물주기 ›') };
  }
  function v4PlotNearDist(slot, x, z){   // 가까이 안내 거리 — 여러 칸 화단은 칸 중심, 한 칸짜리 바깥 논밭은 밭 가장자리 기준
    var bed = slot.bed;
    if (!bed || !bed.slots || bed.slots.length !== 1 || !bed.w || !bed.d) return Math.hypot(x - slot.x, z - slot.z);
    var a = (bed.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    var dx = x - bed.center[0], dz = z - bed.center[1];
    var u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
    return Math.hypot(Math.max(0, Math.abs(u) - bed.w / 2), Math.max(0, Math.abs(v) - bed.d / 2));
  }
  function v4PlotCancelWalk(){   // 새 밭을 고르면 이전 밭으로 가던 길·도착 예약을 버린다 (엉뚱한 밭에 심기 방지)
    if (!S.pendingPlot && !S.pendingPlotLook) return;
    S.pendingPlot = null; S.pendingPlotLook = null;
    if (S.tapActive || S.tapTarget){
      S.tapTarget = null; S.tapActive = false; S.tapRoute = null; S.tapGoal = null; S.mode = 'Idle';
      try { applyMode(); } catch (ePM) {}
    }
  }
  function v4PlotToast(slot){   // 톡 한 바로 그 칸의 안내 — 누르면 그 칸에 심기·물주기
    v4PlotCancelWalk();
    var inf = v4PlotInfo(slot);
    V4.lastNear = 'plot:' + slot.id;
    v4ToastNow(inf.label, function(){ v4PlotTap(slot, v4PlotInfo(slot).act); }, 4000, 'plot:' + slot.id);
  }
  function v4PlotGo(slot){   // 밭을 톡 → 그 칸 앞까지 걸어가서 안내를 띄운다
    if (v4FeedIsOpen() || !S.human) return;
    var sp = null; try { sp = v4NearestPlotStand(slot); } catch (e0) {}
    var H = S.human.root.position;
    S.pendingPlot = null; S.pendingPlotLook = null;   // 새 밭 톡 = 이전 대기(안내·실행) 버리기
    if (!sp || Math.hypot(H.x - sp.x, H.z - sp.z) < 0.3){ v4PlotToast(slot); return; }
    if (S.strolling){ try { v4StrollDetourGo('walk', null, sp.x, sp.z); } catch (e1) {} v4PlotToast(slot); return; }
    v4EscortCancelEarly('plot');
    if (v4WorkBusy() || (!v4EscortActive() && v4HardBusy())){ v4PlotToast(slot); return; }
    v4GardenRunStop();
    if (!startTapWalk(sp.x, sp.z, true)){ v4PlotToast(slot); return; }   // startTapWalk 이 새 목적지가 아니면 남은 대기 상태를 비운다
    S.pendingPlotLook = { slot: slot, x: sp.x, z: sp.z };
  }
  function v4PlotAct(slot, act){
    if (v4FeedIsOpen()) return;
    if (v4WorkBusy() && slot && Movement.work.state().active === act + ':' + slot.id) return;   // 3차 모션: 같은 칸 연타 = 하던 작업 계속
    if (S.strolling){   // v4.20: 산책 중에도 강아지·목줄 맨 채 같이 가서 꽃 심기·물주기·수확 → 다시 산책
      var sp0 = null; try { sp0 = v4NearestPlotStand(slot); } catch (eP0) {}
      if (sp0){ try { v4StrollDetourGo('plot', { slot: slot, act: act }, sp0.x, sp0.z); v4ToastNow('같이 가서 할게요', null, 4000, 'plotgo', true); } catch (eP1) {} }
      return;
    }
    v4EscortCancelEarly('plot');   // 14차 ①
    v4PlotCancelWalk();   // 밭 도착 예약을 새 밭 것으로 바꾼다
    if (!v4EscortActive() && (v4ActionBusy() || v4HardBusy())) return;   // 다른 동작 중에는 농사 진입 금지 (에스코트 중에는 허용)
    if (v4EscortActive() && S.tapActive) return;
    S.pendingPlotLook = null;
    S.pendingPlot = null;
    var pAct = { slot: slot, act: act, until: performance.now() + 90000 };
    if (walkToPlot(slot)) S.pendingPlot = pAct;   // 실제로 걸어가기 시작했을 때만 도착 실행을 예약한다
  }
  function v4Tick(dt, now){
    if (!S.ready || !S.human || !ROSTER) return;
    if (now - V4.last < 300) return;
    V4.last = now;
    try { v4ToastDragSweep(); } catch (eTds) {}
    try { v4SyncWalkBtn(); } catch (eWB) {}
    try { v4ActTick(); v4PickTick(now); } catch (eAct) {}
    try { v4SyncSheetBody(); } catch (eSB2) {}
    try { v4IdleBubble(now); } catch (eIb) {}   // v4.16 (47번): 가끔(26~44초) 가까운 운동장 아이가 v3 따뜻한 한마디
    if (V4.chatOpen || V4.drawerOpen || V4.sheetOpen) return;
    if (V52.kennel) return;   // 5차 패치: 견사를 들여다보는 동안에는 근처 안내가 견사 안내를 덮지 않는다
    if (v4HardBusy()) { V4.lastNear = ''; return; }   // v4.16 (48번): 산책·동행 중 다른 동작 안내 토스트 금지
    var H = S.human.root.position;
    var best = null, bd = 1e9;
    try {
      if (typeof V37CRIT !== 'undefined'){
        for (var wi = 0; wi < V37CRIT.weeds.length; wi++){
          var w = V37CRIT.weeds[wi]; if (!w || w.pulled || w.deco) continue;   // 장식 풀은 톡 했을 때만
          var dw = Math.hypot(H.x - w.x, H.z - w.z);
          if (dw < 0.62 && dw < bd){ bd = dw; best = { key: 'weed:' + w.id, text: '잡초 뽑기 ›', fn: v4WeedGo.bind(null, w) }; }
        }
        for (var mi = 0; mi < V37CRIT.mice.length; mi++){
          var mo = V37CRIT.mice[mi]; if (!mo || !mo.alive) continue;
          var dm = Math.hypot(H.x - mo.x, H.z - mo.z);
          if (dm < 0.72 && dm < bd){ bd = dm; best = { key: 'mouse', text: '들쥐 쫓기 ›', fn: (function(m2){ return function(){ v4EscortCancelEarly('mouse'); if (v4HardBusy()) return; S.pendingMouse = m2; v4WorkGo(m2); }; })(mo) }; }
        }
      }
    } catch (eC) {}
    try {
      for (var pi = 0; pi < P2.slots.length; pi++){
        var sl = P2.slots[pi], one = !!(sl.bed && sl.bed.slots && sl.bed.slots.length === 1);
        var dp = v4PlotNearDist(sl, H.x, H.z), lim = one ? 0.5 : 0.8;
        if (dp < lim && dp < bd){ var inf = v4PlotInfo(sl); bd = dp; best = { key: 'plot:' + sl.id, text: inf.label, fn: (function(sl2){ return function(){ v4PlotTap(sl2, v4PlotInfo(sl2).act); }; })(sl) }; }
      }
    } catch (ePl) {}
    try {
      /* 함께 사는 강아지(백구·황구·흑구) — 쓰다듬기 */
      (S.dogs || []).forEach(function(dg){
        if (!dg || !dg.root) return;
        var dd = Math.hypot(H.x - dg.root.position.x, H.z - dg.root.position.z);
        if (dd < 1.3 && dd < bd){
          bd = dd;
          var nm = dg.name || (dg.key === 'hwanggu' ? '황구' : dg.key === 'heukgu' ? '흑구' : '백구');
          best = { key: 'dog:' + (dg.key || nm), text: nm + ' · 쓰다듬기 ›', fn: (function(d2){ return function(){ v4TapDog(d2); }; })(dg) };
        }
      });
      /* 운동장 아이들(럭키·세모·레오·제이홉 …) — 피드 보기 */
      (ROSTER.npcs || []).forEach(function(dg){
        if (!dg || !dg.root) return;
        var dd2 = Math.hypot(H.x - dg.root.position.x, H.z - dg.root.position.z);
        if (dd2 < 1.3 && dd2 < bd){
          bd = dd2;
          best = { key: 'dog:' + (dg.key || dg.name), text: ((dg.name || '아이') + ' · 피드 보기 ›'), fn: (function(nm2){ return function(){ v4GoFeedByName(nm2); }; })(dg.name) };
        }
      });
      Object.keys(ROSTER.kennels || {}).forEach(function(id){
        var k = ROSTER.kennels[id]; if (!k) return;
        var dk = v37KennelDist(k, H.x, H.z);
        if (dk < 0.5 && dk < bd){
          bd = dk; var names = (k.names || []).filter(Boolean);
          var lb = (k.cell && (k.cell.label || k.id)) || id;
          best = { key: 'k:' + id, text: lb + ' · ' + (names.slice(0, 2).join(', ') + (names.length > 2 ? ' 외' : '')) + ' ›', fn: (function(nm){ return function(){ v4GoFeedByName(nm); }; })(names[0]) };
        }
      });
      if (typeof v52NearBest === 'function'){ var v52nb = v52NearBest(H.x, H.z, bd); if (v52nb && v52nb.d < bd){ bd = v52nb.d; best = v52nb.best; } }   // v52: 실내 출입 문 앞 · 방 안 아이
    } catch (eD) {}
    try {
      if (typeof NET !== 'undefined' && NET.peers){
        Object.keys(NET.peers).forEach(function(pid){
          var pr = NET.peers[pid]; if (!pr || !pr.root) return;
          var dq = Math.hypot(H.x - pr.root.position.x, H.z - pr.root.position.z);
          if (dq < 1.25 && dq < bd){ bd = dq; best = { key: 'peer:' + pid, text: ((pr.nickname || '봉사자') + ' 님 · 인사하기 ›'), fn: function(){ v4ChatToggle(true); } }; }
        });
      }
    } catch (eP) {}
    if (best){
      if (best.key !== V4.lastNear){
        V4.lastNear = best.key;
        v4ToastAuto(best.text, best.fn, 2500, best.key);
      }
    } else {
      V4.lastNear = '';
    }
  }
  function v4WrapRot(){
    if (v4Dom('v4rotwrap')) return;
    var wrap = document.createElement('div'); wrap.id = 'v4rotwrap';
    var kids = Array.prototype.slice.call(document.body.children).filter(function(n){ return n.tagName !== 'SCRIPT' && n.id !== 'v4rotwrap'; });
    document.body.appendChild(wrap);
    kids.forEach(function(k){ wrap.appendChild(k); });
  }
  function v4WorldInit(){
    try { v4WrapRot(); } catch (e0) {}
    var who = v4Dom('v4-who'); if (who) who.addEventListener('click', v4OpenMe);           // v4.9: v3 내 정보 · 아바타 · 도감
    var coinBtn = v4Dom('v4-coin-btn'); if (coinBtn) coinBtn.addEventListener('click', v4OpenShop);   // v4.9: v3 상점
    var cb = v4Dom('v4-closet-btn'); if (cb) cb.addEventListener('click', function(){ v4OpenShop('cloth'); });   // 옷장·상점 통합 버튼 (쇼핑백) → 통합 시트 의상 탭
    var ex = v4Dom('v4-exit'); if (ex) ex.addEventListener('click', v4BackOrHome);
    var mb = v4Dom('v4-menu-btn'); if (mb) mb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4OpenDrawer(); });   // v4.16 (18번): ≡ 재탭 = 닫기 토글
    var dc = v4Dom('v4drawer-close'); if (dc) dc.addEventListener('click', function(){ v4OpenDrawer(false); });
    var sc = v4Dom('v4scrim'); if (sc) sc.addEventListener('click', function(){ v4OpenDrawer(false); });
    document.addEventListener('pointerdown', function(e){   // v4.16 (18번): 바깥 탭 → 플로팅 메뉴 닫기
      if (!V4.drawerOpen) return;
      var t = e.target;
      if (t && t.closest && (t.closest('#v4drawer') || t.closest('#v4-menu-btn'))) return;
      v4OpenDrawer(false);
    }, true);
    /* v4.16 (45번): 구매 확인 팝업 버튼 */
    var cfCancel = v4Dom('v4cf-cancel'); if (cfCancel) cfCancel.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4ShopConfirmClose(); });
    var cfOk = v4Dom('v4cf-ok'); if (cfOk) cfOk.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4CF.fn){ var f0 = V4CF.fn; V4CF.fn = null; v4ShopConfirmClose(); try { f0(); } catch (eFn0) {} return; } var it = V4CF.item; if (it) v4BuyItemDo(it); });
    var cfEl = v4Dom('v4confirm'); if (cfEl) cfEl.addEventListener('click', function(e){ if (e.target === cfEl) v4ShopConfirmClose(); });
    /* v4.16 (41번): 피드 전체 보기 링크도 BGM 페이드아웃 후 이동 */
    try { var fm = v4Dom('v4f-more'); if (fm && !fm.__v4f){ fm.__v4f = true; fm.addEventListener('click', function(e){ e.preventDefault(); v4BgmFadeOutNav(fm.getAttribute('href') || '../v4/?tab=dogs'); }); } } catch (eFm) {}
    var dr = v4Dom('v4drawer');
    try {   // v4.16 (18번): ≡ 버튼 앵커(#v4menuwrap) 안으로 플로팅 메뉴를 옮긴다
      if (mb && dr && mb.parentNode && !v4Dom('v4menuwrap')){
        var mw = document.createElement('span'); mw.id = 'v4menuwrap';
        mb.parentNode.insertBefore(mw, mb);
        mw.appendChild(mb); mw.appendChild(dr);
      }
    } catch (eMw) {}
    if (dr) dr.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-v4d]') : null; if (!b) return;
      var act = b.getAttribute('data-v4d');
      if (act === 'roster'){ v4CloseDrawer(); v4OpenRoster(); }
      else if (act === 'map'){ v4CloseDrawer(); v4Open2D(); }
      else if (act === 'codex' || act === 'pedia'){ v4CloseDrawer(); v4OpenCodex(0); }
      else if (act === 'me'){ v4CloseDrawer(); v4OpenMe(); }
      else if (act === 'walk'){ v4CloseDrawer(); v4WalkToggle(); }
      else if (act === 'garden'){ v4CloseDrawer(); v4OpenGardenMini(); }
      else if (act === 'lottery'){ v4CloseDrawer(); v4LotteryOpen(); }
      else if (act === 'freecam'){ v4CloseDrawer(); toggleFreeCam(); }
    });
    v4scBind();
    var sclose = v4Dom('v4s-close'); if (sclose) sclose.addEventListener('click', v4CloseSheet);
    var cdxClose = v4Dom('codex-close'); if (cdxClose) cdxClose.addEventListener('click', function(){ closeSheet('codex'); });
    var cdxBody = v4Dom('codex-body');
    if (cdxBody) cdxBody.addEventListener('click', function(e){
      var cdt = e.target && e.target.closest ? e.target.closest('[data-cdxtab]') : null;
      if (cdt){ try { V4CODEX.tab = cdt.getAttribute('data-cdxtab') || 'all'; v4OpenCodex(0); } catch (eCdt) {} return; }
      var cb = e.target && e.target.closest ? e.target.closest('[data-codex]') : null; if (!cb) return;
      var cid = cb.getAttribute('data-codex');
      if (String(cid).indexOf('of_') === 0){ var ofo2 = v4OutfitById(cid); if (ofo2 && v4WearTry(ofo2.g, ofo2.oid)) v4CodexWearSync(ofo2, 24); return; }
      var own = {}; try { own = ownedBaseSet(); } catch (e0) {}
      var cat = (typeof NET !== 'undefined' && NET.catalog) || [], item = null;
      cat.forEach(function(c){ if (String(c.id) === String(cid)) item = c; });
      if (own[cid]){ try { shopClick(cid); } catch (e1) {} return; }   // 보유 아이템 → 바로 착용
      var nm = item ? (item.name || item.id) : cid;
      if (item && !item.rare && !item.legend && Number(item.price) > 0) v4Toast(nm + ' · ' + v4CoinTx(item.price) + ' · 상점에서 만나요 ›', function(){ v4OpenShop(); }, 2600, 'codex:' + cid);
      else v4Toast(nm + ' · 산책 · 뽑기 · 수확 보상 전용', null, 2400, 'codex:' + cid);
    });
    if (cdxBody) cdxBody.addEventListener('keydown', function(e){
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('div[data-codex]')){ e.preventDefault(); e.target.click(); }
    });
    var sbody = v4Dom('v4s-body');
    if (sbody) sbody.addEventListener('click', function(e){
      var wdl = e.target.closest ? e.target.closest('[data-whdel]') : null;   // v4.11: 운영자 전용 영구 삭제
      if (wdl){ var wdk = wdl.getAttribute('data-whdel'); if (v4PropDelete(wdk)) v4OpenWarehouse(); else v4Toast('운영자만 삭제할 수 있어요', null, 1800, 'deladm'); return; }
      var wb = e.target.closest ? e.target.closest('[data-wh]') : null;   // v4: 파란 창고 → 꺼내기
      if (wb){
        var wk = wb.getAttribute('data-wh');
        if (v4PropOut(wk)) v4CloseSheet();
        else v4OpenWarehouse('파란 창고 앞에 놓을 자리가 없어요 — 운동장에 있는 소품을 조금 비워 주세요.');
        return;
      }
      var gda = e.target.closest ? e.target.closest('[data-gdact]') : null;   // 2차 패치: 텃밭 미니 시트 [수확][심기]
      if (gda){ if (!gda.disabled){ v4CloseSheet(); try { v4GardenGo(gda.getAttribute('data-gdact')); } catch (eGa) {} } return; }
      var b = e.target.closest ? e.target.closest('[data-v4name]') : null; if (!b) return;
      var nm = b.getAttribute('data-v4name'); v4CloseSheet(); v4GoFeedByName(nm);
    });
    /* v4 (2026-12-27): 0.5초 롱프레스 미니 액션 바 — [90° 회전] [창고에 넣기] [×] */
    var prbRot = v4Dom('v4prop-rot'); if (prbRot) prbRot.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4PROP.sel) v4PropRot(V4PROP.sel); });
    var prbSt = v4Dom('v4prop-store'); if (prbSt) prbSt.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4PROP.sel) v4PropStore(V4PROP.sel); });
    var prbDel = v4Dom('v4prop-del'); if (prbDel) prbDel.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4PROP.sel) v4PropDelete(V4PROP.sel); });
    var prbDn = v4Dom('v4prop-done'); if (prbDn) prbDn.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4PropBarHide(); });
    var c2 = v4Dom('v42d-close'); if (c2) c2.addEventListener('click', v4Close2D);
    var m2dEl = v4Dom('v42d');
    if (m2dEl) m2dEl.addEventListener('click', function(e){
      var tg = e.target && e.target.closest ? e.target.closest('[data-maptog]') : null;
      if (tg){ v4MapMode(tg.getAttribute('data-maptog')); return; }
      if (!e.target || !e.target.closest || !e.target.closest('#v42d-view') || V4MAP.moved) return;
      /* 포인터 캡처 때문에 click 은 늘 지도 창으로 온다 — 손 뗀 자리의 이름표를 다시 찾는다. 이름이 보이는 방 = 피드 · 아니면 그 방 이름 펴기 */
      var at = document.elementFromPoint(e.clientX, e.clientY), lb = at && at.closest ? at.closest('.v42d-lb.has-dogs') : null;
      if (!lb || !lb.querySelector('.v42d-nm')){
        var wr = v4Dom('v42d-world').getBoundingClientRect();
        v4MapPick(lb ? lb.getAttribute('data-mroom') : v4MapCellAt((e.clientX - wr.left) / wr.width * 584, (e.clientY - wr.top) / wr.height * 442.5));
      } else {
        var rid = lb.getAttribute('data-mroom'), rows = V4DOGS.rows || [], hit = null;
        for (var i = 0; i < rows.length; i++) if (rows[i].room === rid){ hit = rows[i]; break; }
        if (hit) v4FeedOpenByName(hit.name);
      }
    });
    var rt = v4Dom('v4-rot'); if (rt) rt.addEventListener('click', v4Rotate);
    v4BarInit();   // 11차 ②: 하단 통합 바
    var glb = v4Dom('v4giftlbl'); if (glb) glb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4GiftTap(); });
    var b2d = v4Dom('v4-2d-btn'); if (b2d) b2d.addEventListener('click', function(){ v4Open2D(); });
    /* v4.19 (60번): ♪ 버튼 — 짧게 탭 = 음소거 ON/OFF · 누른 채 위아래 드래그 = 볼륨 (드래그 중에만 슬림 세로 슬라이더 표시) */
    v4BgmBindDrag();
    v4SyncBgmPill();
    /* v4.16 (35번): 채팅 키보드 — visualViewport(height + offsetTop) 로 입력 바를 키패드 바로 위에 */
    try {
      if (window.visualViewport){
        window.visualViewport.addEventListener('resize', function(){ try { v4ChatViewportFix(); } catch (eVr) {} });
        window.visualViewport.addEventListener('scroll', function(){ try { v4ChatViewportFix(); } catch (eVs) {} });
      }
    } catch (eVV) {}
    window.addEventListener('resize', function(){ try { v4ChatViewportFix(); } catch (eVw) {} });
    v4SyncHud();
    /* 2026-12-28 최종 합류: ?open=shop|closet|garden|collection (+ pedia|map2d) 직행 훅
       · v4.20 '내 정보' 2×3 바로가기 링크 대응 — 로딩 완료 후 해당 시트를 자동으로 연다
       · history.replaceState 로 open 쿼리를 즉시 제거 → 뒤로가기 시 무한 재오픈 0 */
    try {
      var op = Q.get('open');
      if (op){
        try {
          var _q2 = new URLSearchParams(location.search); _q2.delete('open');
          var _qs = _q2.toString();
          history.replaceState(history.state, '', location.pathname + (_qs ? ('?' + _qs) : '') + (location.hash || ''));
        } catch (eRS0) {}
        var _opTries = 0;
        var _opGo = function(){
          if (!(S && S.ready) && _opTries++ < 300){ setTimeout(_opGo, 100); return; }
          setTimeout(function(){
            try {
              if (op === 'shop') v4OpenShop();
              else if (op === 'closet' || op === 'wardrobe') v4OpenWardrobe();
              else if (op === 'garden') v4OpenGardenMini();
              else if (op === 'collection' || op === 'pedia' || op === 'codex') v4OpenCodex(0);
              else if (op === 'map2d') v4Open2D();
              V4Q_OPEN.last = op; V4Q_OPEN.at = Date.now();
            } catch (eOp0) { V4Q_OPEN.last = 'error:' + op; }
          }, 350);
        };
        _opGo();
      }
    } catch (eQ) {}
    window.addEventListener('keydown', function(e){ if (e.key === 'Escape'){ if (V4.chatOpen) v4ChatToggle(false); if (V4.bgmOpen) v4BgmPopOpen(false); if (V4.drawerOpen) v4OpenDrawer(false); if (V4.sheetOpen) v4CloseSheet(); try { v4CloseV3Sheets(''); } catch (eVS) {} var m2 = v4Dom('v42d'); if (m2 && !m2.hidden) v4Close2D(); try { v4LotteryClose(); v4FeedClose(); } catch (eLF) {} } });
    /* CSS 가로 폴백 중 기기가 실제로 가로로 회전하면(innerWidth>innerHeight) 폴백을 해제해 이중 회전을 막는다 */
    window.addEventListener('orientationchange', function(){
      setTimeout(function(){
        try {
          if (document.body.classList.contains('v4-land') && window.innerWidth > window.innerHeight){
            document.body.classList.remove('v4-land');
            window.dispatchEvent(new Event('resize'));
          }
          if (document.body.classList.contains('v4-port') && window.innerWidth < window.innerHeight){
            document.body.classList.remove('v4-port');
            window.dispatchEvent(new Event('resize'));
          }
        } catch (eOC) {}
      }, 120);
    });
    v4SyncWalkBtn();
    v4SyncBgmPill();
    /* v4.10: 라이브 명단 미리 받기 · 매일 첫 접속 복권 */
    try {
      if (!v4DogsCacheLoad()) setTimeout(function(){ try { v4DogsLoad(false); } catch (eLd) {} }, 2500);
      else setTimeout(function(){ try { v4DogsLoad(false); } catch (eLd2) {} }, 6000);
    } catch (eLd0) {}
    try { setTimeout(function(){ try { v4AutoSettle(true); } catch (eCE0) {} try { v4CareEval(true); } catch (eCE1) {} }, 2400); } catch (eLt) {}
    try { setTimeout(function(){ try { v4AutoSettle(false); } catch (eA9) {} }, 5200); } catch (eLt2) {}   /* dogs.id 명단 도착 후 2차 정산·선물상자 표시 */
    try { if (!V4AUTO.timer) V4AUTO.timer = setInterval(function(){ if (!document.hidden) { try { v4AutoSettle(false); } catch (eAI) {} } }, 60000); } catch (eLt3) {}
    setTimeout(function(){ Object.keys(V4WORK).forEach(function(k){ var wk = v4WorkOf(k); if (k !== 'sweep') [wk.R, wk.L].forEach(function(q){ if (q) v4ToolLoad(q); }); }); }, 4000);   // 손 도구 미리 받기 — 첫 작업부터 바로 보이게
    try {
      window.addEventListener('storage', function(e){
        if (!e) return;
        if (e.key === AUTH_SESS_KEY || e.key === AUTH_SESS_BAK_KEY || e.key === null){
          try { w3dAuthChanged(); } catch (eS) {}
        }
      });
    } catch (eSt) {}
  }
  function v4ReadOpen(){
    try {
      var ids = ['shop', 'acct', 'codex', 'wardrobe'];
      for (var i = 0; i < ids.length; i++){ var el = document.getElementById(ids[i]); if (el && el.classList.contains('open')) return ids[i]; }
      if (V4.sheetOpen) return V4.sheetKind || 'sheet';
    } catch (e) {}
    return '';
  }
  function v4SaveState(){
    if (!S || !S.human || !S.ready) return null;
    try {
      var H = S.human.root, c = S.camera, t = S.controls ? S.controls.target : null;
      var th = 0, ph = 0, dist = 0;
      var sv = (V52.active || V52.kennel || V52.camT) ? V52.camSave : null; if (sv) t = sv.tgt;   // 12차 ④: 방·견사 시점이면 들어오기 전 카메라를 저장
      if (c && t){ var off = (sv ? sv.pos : c.position).clone().sub(t); dist = off.length() || 1; th = Math.atan2(off.x, off.z); ph = Math.acos(Math.max(-1, Math.min(1, off.y / dist))); }
      var st = {
        v: V4RES.v, ts: Date.now(),
        hx: +H.position.x.toFixed(2), hz: +H.position.z.toFixed(2), hy: +H.rotation.y.toFixed(3),
        cam: (c && t) ? { th: +(th * 180 / Math.PI).toFixed(1), ph: +(ph * 180 / Math.PI).toFixed(1), d: +dist.toFixed(2), k: +(dist / ((sv ? sv.view : fitDist(S.viewKey || 'home')) || 1)).toFixed(3), tx: +t.x.toFixed(2), ty: +t.y.toFixed(2), tz: +t.z.toFixed(2) } : null,
        time: S.time || 'day',
        stroll: !!S.strolling,
        esc: (typeof ESCORT !== 'undefined' && ESCORT && ESCORT.phase && ESCORT.phase !== 'idle') ? { ph: ESCORT.phase, k: ESCORT.k ? ESCORT.k.id : null, g: ESCORT.guestName || null, wp: V4_WALKPOOP.due ? V4_WALKPOOP.due.length : null } : null,
        open: v4ReadOpen(),
        drawer: !!V4.drawerOpen, chat: !!V4.chatOpen, bgm: !!V4.bgmOpen,
        land: document.body.classList.contains('v4-land')
      };
      var raw = JSON.stringify(st);
      sessionStorage.setItem(V4RES.key, raw);
      V4RES.lastSaved = { at: st.ts, bytes: raw.length, hx: st.hx, hz: st.hz, open: st.open, esc: st.esc ? st.esc.ph : null, stroll: st.stroll };
      return raw;
    } catch (e) { return null; }
  }
  function v4ClearState(){ try { sessionStorage.removeItem(V4RES.key); } catch (e) {} if (V4RES.lastSaved) V4RES.lastSaved = null; }
  function v4RestoreState(){
    if (!S || !S.human || !S.ready) return false;
    var st = null;
    try { var raw = sessionStorage.getItem(V4RES.key); if (!raw) return false; st = JSON.parse(raw); } catch (e) { return false; }
    if (!st || st.v !== V4RES.v || !st.ts || (Date.now() - st.ts) > V4RES.ttl){ v4ClearState(); return false; }
    try {
      // 1) 사람 자리 · 방향
      S.human.root.position.x = st.hx; S.human.root.position.z = st.hz;
      if (typeof st.hy === 'number') S.human.root.rotation.y = st.hy;
      if (MOVE_ON){ try { Movement.teleport('human', S.human.root.position.x, S.human.root.position.z, S.human.root.rotation.y); Movement.unbindDog(); } catch (eMvR) {} }   // 1단계 코어: 복원 순간이동 기준선 동기화
      // 2) 시간대
      if (st.time && st.time !== S.time){ try { applyTime(st.time); syncTimeBtn(); } catch (eT) {} }
      // 3) 카메라 — 13차 ③: 절대 거리 대신 '기본 거리 × 배율'로, 각도는 기본, 타깃은 사람 발밑 (다른 방향·해상도로 열어도 안 꼬인다)
      if (st.cam && S.camera && S.controls){
        var th = camHomeTheta(), ph = deg(CAM_VIEW_PHI), fit = fitDist(S.viewKey || 'home');
        var k0 = (typeof st.cam.k === 'number' && isFinite(st.cam.k)) ? Math.max(0.14, Math.min(1.25, st.cam.k)) : 1, d = fit * k0;
        var tg = new THREE.Vector3(S.human.root.position.x, 0.26, S.human.root.position.z);
        S.cameraTween = null; S.fitRef = fit; updateCameraLimits(fit);
        S.camera.position.set(tg.x + Math.sin(th) * Math.sin(ph) * d, tg.y + Math.cos(ph) * d, tg.z + Math.cos(th) * Math.sin(ph) * d);
        S.controls.target.copy(tg);
        S.followActive = true;   // 13차 ①: 복원 뒤에도 캐릭터를 따라간다
        CAMROT.delta = 0; CAMROT.dphi = 0;
        try { S.controls.update(); } catch (eC) {}
      }
      // 4) 백구 — 사람 뒤 가까운 열린 자리로 (순간이동 0)
      try {
        if (S.dog && S.dog.root){
          var bx = st.hx - Math.sin(S.human.root.rotation.y) * 0.52, bz = st.hz - Math.cos(S.human.root.rotation.y) * 0.52;
          if (!NAV.ready || navReachable(bx, bz)){ S.dog.root.position.x = bx; S.dog.root.position.z = bz; }
          else { var si = navNearestFree(bx, bz, 16, true); if (si >= 0){ var sc = navCellXZ(si); S.dog.root.position.x = sc.x; S.dog.root.position.z = sc.z; } }
        }
      } catch (eD) {}
      // 5) 걷기 / 산책 / 에스코트 이어 가기
      var k = (st.esc && st.esc.k) ? (ROSTER.kennels[st.esc.k] || v52EscK(st.esc.k, st.esc.g)) : null;   // 12차 ①: 실내 방 아이 산책도 이어 간다
      if (st.esc && k && (st.esc.ph === 'stroll' || st.stroll)){
        try {
          ESCORT.guestName = st.esc.g || null;
          var guest = v35MakeGuest(k, st.esc.g);
          if (guest){ k.guestOut = true; k.items.forEach(function(it){ it.root.visible = false; }); ESCORT.guest = guest; ROSTER.guest = guest; ESCORT.k = k; ESCORT.phase = 'stroll'; S.edgeDog = guest; S.strollGuest = guest; }
          if (st.esc.ph === 'stroll' || !guest){ if (MOVE_ON && guest) try { v4RoutePick(); } catch (eRp) {} if (typeof st.esc.wp === 'number') V4_WALKPOOP.left = st.esc.wp; startStrollPlain(); }   // 15차: 복원된 산책도 구역을 다시 뽑는다 (전엔 늘 운동장 기본 코스로 돌아옴)
          if (MOVE_ON && guest){ try { Movement.heel(guest); var hh0 = S.human.root.position, hy0 = S.human.root.rotation.y; Movement.teleport('dog', hh0.x - Math.sin(hy0) * 0.36, hh0.z - Math.cos(hy0) * 0.36, hy0); } catch (eMvRs) {} }   // 1단계 코어: 복원 시 동행견을 사람 옆으로 (씬 전환)
        } catch (eS) {}
      } else if (st.esc && k && st.esc.ph === 'go'){
        try { ESCORT.phase = 'go'; ESCORT.k = k; ESCORT.guestName = st.esc.g || null; ESCORT.waitOut = 0; S.mode = 'Walk'; v49StartRoute(v49RouteToKennel(k), true); updateUI(); } catch (eG) {}
      } else if (st.stroll){
        try { startStrollPlain(); } catch (eSt) {}
      }
      // 6) v4.11: 열려 있던 시트·서랍은 복원하지 않는다 (첫 진입·복귀 모두 닫힌 상태로 시작 — 상점 시트는 🪙 동전을 눌렀을 때만)
      V4RES.lastRestored = { at: Date.now(), from: st.ts, hx: st.hx, hz: st.hz, open: '', esc: st.esc ? st.esc.ph : null, stroll: !!st.stroll };
      return true;
    } catch (e) { return false; }
  }
