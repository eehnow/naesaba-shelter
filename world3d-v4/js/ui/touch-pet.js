/* world3d · js/ui/touch.js → js/ui/touch-pet.js — 쓰다듬기 동작 (touch.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
      if (turn && S.camera){ var camY = Math.atan2(S.camera.position.x - D.x, S.camera.position.z - D.z), cay = ((camY - psi + Math.PI * 3) % (Math.PI * 2)) - Math.PI; psi += Math.max(-0.62, Math.min(0.62, cay)) * 0.6; }   // 얼굴이 화면 쪽으로 살짝 보이게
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
    if (o && o.d === d && o.phase === 'wait' && kind === 'treat'){
      o.kind = 'treat'; o.phase = 'do'; o.t = 0; o.on = false; o.w = 0; o.lean = 0; o.food = null;
      for (var j = V4_REACT.act.length - 1; j >= 0; j--) if (V4_REACT.act[j].d === d) v4ReactEnd(V4_REACT.act[j], j);
      return true;   // 2027-01-02: 간식·쓰다듬기는 화면 줌 없이 현재 카메라 그대로
    }
    if (o) v4PetEnd(true);
    if (d.trick && d.npc && (kind === 'treat' || /^R_/.test(d.trick.name))) v4NpcTrickStop(d);
    if (V4_SIT.active) v4SitEnd();
    var c = { d: d, kind: kind, phase: 'go', t: 0, tries: 0, human: S.human, lean: 0, w: 0 }, p = v4PetPlan(c);
    if (!p) return false;
    for (var i = V4_REACT.act.length - 1; i >= 0; i--) if (V4_REACT.act[i].d === d) v4ReactEnd(V4_REACT.act[i], i);
    V4PET.cur = c; v4PetHold(d); if (window.V4BOND) V4BOND.prep(d.type);
    v4PetWalk(c, p);   // 2027-01-02: 간식·쓰다듬기 시작에 클로즈업 줌 없음
    return true;
  }
  function v4PetWalk(c, p){
    c.p = p; c.phase = 'go'; c.t = 0; c.on = false; c.sl = 0;
    if (!S.strolling && MOVE_ON && v4PetSlide(c, p)) return;   // 2027-01-02: 아이 앞에서는 발을 움직이지 않는다(발길질처럼 보임)
    if (S.strolling){
      v4StrollDetourGo('pet', c, p.x, p.z);
      if (c.d === ESCORT.guest && MOVE_ON) Movement.act('pet', { dur: 60, face: { x: c.d.root.position.x + Math.sin(p.yaw), z: c.d.root.position.z + Math.cos(p.yaw) } });
    } else startTapWalk(p.x, p.z, true);
    if (S.strolling && MOVE_ON && v4PetSlide(c, p)) return;   // 산책 중에도 바로 앞이면 걸음 없이
    var rt = S.tapRoute, n = rt ? rt.length - 1 : -1;   // 길찾기는 칸(0.12) 가운데에서 끝난다 → 마지막 점만 정확한 자리로
    if (n >= 0 && Math.hypot(rt[n].x - p.x, rt[n].z - p.z) < 0.3){ rt[n] = { x: p.x, z: p.z }; S.tapGoal = rt[n]; if (S.tapRi === n) S.tapTarget = rt[n]; }
  }
  function v4PetSlide(c, p){   // 바로 앞(한두 걸음)이면 다리를 움직이지 않고 선 채로 자리만 맞춘다
    var H = S.human.root.position, x = H.x, z = H.z, D = c.d.root.position, far = Math.hypot(p.x - x, p.z - z);
    if (far > (Math.hypot(D.x - x, D.z - z) < 0.6 ? 0.6 : 0.32)) return false;   // 아이 가까이면 마지막 몇 걸음도 발을 안 뻗는다
    for (var q = 0; q < COLL.segs.length; q++){ var g = COLL.segs[q]; if (segCross(x, z, p.x, p.z, g.ax, g.az, g.bx, g.bz)) return false; }
    v4WorkCancel();
    S.tapActive = false; S.tapTarget = null; S.tapRoute = null; S.tapGoal = null; S.tapHumanSpd = 0; S.mode = 'Idle';
    if (!V4ANIM.oneshot) crossFadeTo(S.human, 'Idle', 0.2, false);
    c.sl = 1;
    Movement.slide({ fx: x, fz: z, tx: p.x, tz: p.z, dur: Math.max(0.35, far * 1.2), onDone: function(){
      if (V4PET.cur !== c || c.phase !== 'go') return; c.sl = 0;
      if (V4DETOUR.active && V4DETOUR.data === c) v4DetourArrive(); else v4PetArrive();   // 산책 중이면 산책을 멈춰 두고 쓰다듬는다
    } });
    return true;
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
      try { v4SnackMark(d); } catch (eS) {}
      v4TreatYum(d);
      try { v4BondPillShow(d, nm + '에게 간식을 줬어요', 600000); } catch (eBt) { v4Toast(nm + '에게 간식을 줬어요', null, 2000, 'dog:' + (d.key || nm)); }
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
      var gone = c.sl ? (S.tapActive || (S.strolling && V4DETOUR.data !== c) || c.t > 2) : S.strolling ? V4DETOUR.data !== c : (!S.tapActive || !S.tapGoal || Math.hypot(S.tapGoal.x - c.p.x, S.tapGoal.z - c.p.z) > 0.35);
      if (gone && c.t > 0.1) v4PetEnd(true);   // 다른 데를 톡 했다
      else if (!c.sl && !gone && MOVE_ON && c.t > 0.1) v4PetSlide(c, c.p);   // 멀리서 걸어와도 아이 앞에서는 걸음을 멈추고 선 채로
      return;
    }
    if (c.phase === 'wait'){
      if (S.tapActive || P2.water || V36_TOOL.anim || (S.strolling && V4DETOUR.data !== c) || (V4ANIM.oneshot ? V4ANIM.oneshot.id : 0) !== c.os){
        try { showBubble(c.d === ESCORT.guest ? 'guest' : c.d.key, '다음에 다시 놀아요!', 1800, 'happy bond'); } catch (eBw) {}
        v4PetEnd(true); return;
      }
      if (c.t > 20){ v4PetEnd(true); return; }
      var Bw = v4PetBones(), kq = c.p.low && !c.os && Bw && Bw.shin.length === 2;
      if (Bw){
        var holdW = v4PoseHold([Bw.spine, Bw.head].concat(kq ? Bw.shin : []));
        if (kq){
          var moW = S.human.model; if (c.my == null) c.my = moW.position.y;
          moW.position.y = c.my; Bw.shin[0].updateWorldMatrix(true, false); Bw.shin[0].getWorldPosition(_petV);
          moW.position.y = c.my - Math.max(0, _petV.y - R.position.y - 0.035) / R.scale.y; moW.updateMatrixWorld(true);
          _petV.set(-Math.cos(R.rotation.y), 0, Math.sin(R.rotation.y)); Bw.shin.forEach(function(b){ v4BoneSpin(b, _petV, -1.45); });
        }
        holdW();
      }
      return;
    }
    if (S.tapActive || P2.water || V36_TOOL.anim || (S.strolling && V4DETOUR.data !== c) || (V4ANIM.oneshot ? V4ANIM.oneshot.id : 0) !== c.os){ v4PetEnd(true); return; }
    if (!c.on){
      var ya = c.p.yaw - d.root.rotation.y; if (!d.trick && Math.cos(ya) < 0.97 && c.t < 2) return;   // 아이가 마저 돌아볼 때까지
      v4PetStart(c);
    }
    var treat = c.kind === 'treat', T0 = treat ? V4PET.TREAT_T : V4PET.PET_T, t = c.t, B = v4PetBones(), hd = v4PetHead(d), hb = d._v4rig.head;
    if (t >= T0 || !B || !hd){
      if (!treat && !c.waited && B && hd){
        c.waited = true; c.phase = 'wait'; c.t = 0; c.w = 0; if (c.food) c.food.visible = false;
        if (window.V4BOND && V4BOND.react(d, 'pet')){}
        else if (gst || !d.npc) v4ReactPlay(d, 'wag', 1.6);
        try { showBubble(c.d === ESCORT.guest ? 'guest' : c.d.key, window.V4BOND ? V4BOND.line(c.d, 'pet') : (v4BubIsCat(c.d) ? '그르릉~' : '기분 좋아!'), 3400, 'happy bond'); } catch (eBq) {}
        try { v4ActHide(); if (V4.toastKey && V4.toastKey.indexOf('dog:') === 0) v4HideToast(); } catch (eAh) {}
        try { var _pnm = v4NameSay(d.name) || '아이'; if (S.strolling && d === ESCORT.guest) v4PetAsk(d, _pnm); else v4BondPillShow(d, _pnm + (v4HasBatchim(_pnm) ? '이가' : '가') + ' 좋아해요', 600000); } catch (eBp) {}
        return;
      }
      v4PetEnd(false); return;
    }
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

  /* ---------- 채팅 바 위 토스트 자리 · 검정 리퀴드 3버튼 알약 + 꿈틀 상태 글씨 ---------- */
  function v4BondActBark(d){
    if (!d) return;
    try { if (typeof v37PlayBark === 'function' && typeof v37BarkKindFor === 'function') v37PlayBark(v37BarkKindFor(d), true); else if (typeof v37BarkFor === 'function') v37BarkFor(d); } catch (e) {}
  }
  function v4BondActList(){
    var A = [
      ['쓰다듬기', 'pet', function(){ var d = V4BONDA.d; if (!d) return; V4BONDA.used.pet = 1; v4BondActBark(d); v4BondPillRefresh(); try { v4TapDog ? v4TapDog(d) : v4PetGo(d, 'pet'); } catch (e) {} }],
      ['간식 주기', 'treat', function(){ var d = V4BONDA.d; if (!d) return; V4BONDA.used.treat = 1; v4BondActBark(d); v4BondPillRefresh(); try { if (!v4PetGo(d, 'treat')) v4TreatDog(d); } catch (e) {} }],
      ['산책하기', 'walk', function(){ var d = V4BONDA.d; if (!d) return; v4BondActBark(d); try { v4BondPillHide(); if (window.V4BOND && V4BOND.startWalk && V4BOND.startWalk(d)) return; } catch (eSw) {} try { var room = ''; try { if (window.V4BOND && V4BOND._t && V4BOND._t.R && V4BOND._t.R.k) room = V4BOND._t.R.k.id; } catch (eR) {} v4WalkAsk({ id: d.id || '', name: d.name, room: room }); } catch (e) {} }]
    ];
    return A.filter(function(x){ return !V4BONDA.used[x[1]]; }).map(function(x){ return [x[0], x[2]]; });
  }
  function v4BondPillRefresh(){
    var d = V4BONDA.d; if (!d || !V4ACT.on) return;
    v4BondPillShow(d, V4BONDA.tx, 600000);
  }
  function v4BondPillShow(d, tx, ms){
    if (!d) return false;
    if (S.strolling && d === ESCORT.guest) return v4WalkAct(tx);   // 산책 중인 아이는 산책 버튼으로 (바닥 톡에 안 닫힘)
    if (V4BONDA.d !== d){ V4BONDA.used = {}; }
    V4BONDA.d = d; V4BONDA.tx = String(tx || ''); V4BONDA.until = performance.now() + (ms || 600000);
    document.body.classList.add('v4-bond-act');
    var el = v4Dom('v4act');
    if (el){ el.style.alignItems = 'center'; var txE = v4Dom('v4act-tx'); if (txE) txE.style.textAlign = 'center'; var rw = v4Dom('v4act-row'); if (rw) rw.style.justifyContent = 'center'; }
    var ok = v4ActShow(V4BONDA.tx, v4BondActList(), ms || 600000);
    if (!ok){ document.body.classList.remove('v4-bond-act'); if (el){ el.style.alignItems = ''; } }
    return ok;
  }
  function v4BondPillHide(){
    try {
      if (V4BONDA.d){ if (!V4BONDA.mute) V4BONDA.mute = {}; V4BONDA.mute[V4BONDA.d.key || V4BONDA.d.name] = performance.now() + 12000; }
      document.body.classList.remove('v4-bond-act'); if (V4ACT.on) v4ActHide(); V4BONDA.d = null; V4BONDA.used = {};
    } catch (e) {}
  }
  function v4BondPillTick(dt, now){
    if (V4BONDA.d){
      if (!V4BONDA.d.root || !V4BONDA.d.root.parent){ V4BONDA.d = null; v4BondPillHide(); return; }
      if (S.tapActive && !V4PET.cur){ v4BondPillHide(); return; }
      return;
    }
    if (V4ACT.on || V4PET.cur || V4.sheetOpen || V4.chatOpen || V4.drawerOpen || (window.V4SHARE && V4SHARE.active)) return;
    try { if (typeof v4FeedIsOpen === 'function' && v4FeedIsOpen()) return; } catch (eF) {}
    try { if ((typeof V52 !== 'undefined' && V52 && (V52.active || V52.kennel)) || (window.Map2dLive && Map2dLive.isOpen())) return; } catch (eV) {}
    if (!S.human || !ROSTER || !(now > (V4BONDA.nextNear || 0))) return;
    V4BONDA.nextNear = now + 250;
    if (!V4BONDA.mute) V4BONDA.mute = {};
    var H = S.human.root.position, best = null;
    /* 자동 알약은 '달려온 반가운 아이'(bond) 한 마리만 — 운동장 NPC에게는 뜨지 않는다 */
    try {
      var R = (window.V4BOND && V4BOND._t) ? V4BOND._t.R : null;
      if (R && R.d && R.phase !== 'home' && R.phase !== 'in' && R.d.root && R.d.root.parent && !R.d.inside){
        var mk = R.d.key || R.d.name;
        if (now >= (V4BONDA.mute[mk] || 0) && Math.hypot(H.x - R.d.root.position.x, H.z - R.d.root.position.z) < 1.25) best = R.d;
      }
    } catch (eR) {}
    if (best){
      var nm = v4NameSay(best.name) || '아이';
      v4BondPillShow(best, nm + (v4HasBatchim(nm) ? '이가' : '가') + ' 가까이 왔어요', 600000);
    }
  }
