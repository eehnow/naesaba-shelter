/* world3d · js/ui/care-gift.js — 돌보기·선물상자
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v4GiftSync(){
    if (V4GIFT.anim) return;   // 여는 중에는 건드리지 않는다 — 끝나면 v4GiftAnimEnd 가 다시 부른다
    var b = v4GiftPending();
    var has = !!(b && ((b.coin || 0) > 0 || (b.exp || 0) > 0 || (b.n || 0) > 0));
    if (has) v4GiftEnsure();
    var vis = !!(has && V4GIFT.ready && V4GIFT.root);
    V4GIFT.shown = vis;
    try {
      if (V4GIFT.root) V4GIFT.root.visible = vis;
      v4GiftSetPick(vis);
      var lb = v4Dom('v4giftlbl');
      if (lb){ if (vis) lb.removeAttribute('hidden'); else { lb.setAttribute('hidden', ''); } }
    } catch (e) {}
  }
  function v4GiftTick(dt, now){
    /* 천둥번개 날씨 + 소리 켜짐 → 8초마다 ① 먼 콰르릉 ↔ ③ 굴러오는 천둥 */
    try {
      if (typeof WX !== 'undefined' && WX && WX.kind === 'thunder' && WX.sound){
        var pn = performance.now();
        if (!V4SFX.thunderAt) V4SFX.thunderAt = pn;
        else if (pn - V4SFX.thunderAt >= 8000) v4ThunderPlay(false);
      }
    } catch (eTh) {}
    if (V4GIFT.anim){ v4GiftAnimTick(dt); return; }
    if (!V4GIFT.shown || !V4GIFT.root) return;
    var t = (now || performance.now()) / 1000;
    var hop = Math.abs(Math.sin(t * 2.4)) * 0.06;
    V4GIFT.root.position.y = V4GIFT.baseY + hop;
    V4GIFT.root.rotation.y = deg(-12) + Math.sin(t * 1.6) * 0.10;
    V4GIFT.root.rotation.z = Math.sin(t * 2.4) * 0.035;
    var lb = v4Dom('v4giftlbl');
    if (lb && S.camera){
      _bubV.set(V4GIFT.x, 0.62 + hop, V4GIFT.z).project(S.camera);
      var ls = v4LayoutSize(), LW = ls.w || window.innerWidth, LH = ls.h || window.innerHeight;
      var sx = (_bubV.x * 0.5 + 0.5) * LW, sy = (-_bubV.y * 0.5 + 0.5) * LH;
      if (_bubV.z > 1 || sx < -60 || sx > LW + 60 || sy < -40 || sy > LH + 40) lb.style.visibility = 'hidden';
      else { lb.style.visibility = ''; lb.style.transform = 'translate3d(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px,0) translate(-50%,-100%)'; }
    }
  }
  /* 13차 ⑧: 가까우면 바로 열고, 멀면 사람이 상자 앞까지 걸어가서 연다 */
  function v4GiftDist(){ return S.human ? Math.hypot(S.human.root.position.x - V4GIFT.x, S.human.root.position.z - V4GIFT.z) : null; }
  function v4GiftTap(){
    if (V4GIFT.anim) return true;
    if (!V4GIFT.shown && !v4GiftPending()) return false;
    v4EscortCancelEarly('gift');   // 14차 ①: 받을 선물이 있을 때만
    if (!V4GIFT.shown || !S.human || V52.active) return v4GiftTapNow();   // 상자가 아직 안 보이거나 방 안이면 12차 그대로 바로 받는다
    var dist = v4GiftDist();
    if (dist <= 1.05){ S.pendingGift = null; return v4GiftTapNow(); }
    var back = ESCORT.phase === 'back';   // 산책 중 · 데려다주는 길에도 가서 연다
    if (!S.strolling && !back && v4HardBusy()){ v4Toast('지금은 다른 동작 중이에요 — 잠시 뒤 다시 눌러 주세요', null, 2200, 'giftwait'); return true; }
    var H = S.human.root.position, sx = V4GIFT.x + (H.x - V4GIFT.x) / dist * 0.45, sz = V4GIFT.z + (H.z - V4GIFT.z) / dist * 0.45;
    if (NAV.ready && !navReachable(sx, sz)){ var ni = navNearestFree(sx, sz, 40, true); if (ni >= 0){ var np = navCellXZ(ni); sx = np.x; sz = np.z; } }
    v4GardenRunStop();
    if (S.strolling){ v4StrollDetourGo('gift', { gift: 1 }, sx, sz); v4Toast('같이 가서 선물 상자를 열어요', null, 2200, 'giftgo'); return true; }
    S.pendingGift = { until: performance.now() + (back ? 30000 : 9000) };
    if (!startTapWalk(sx, sz, true)){ S.pendingGift = null; return v4GiftTapNow(); }   // 길이 없으면 바로 연다 (선물을 못 받는 일이 없게)
    v4Toast('선물 상자한테 걸어가는 중...', null, 2200, 'giftgo');
    return true;
  }
  function v4GiftTapNow(){
    if (V4GIFT.anim) return true;
    if (!V4GIFT.shown && !v4GiftPending()) return false;
    var C = w3dCareExt(), b = null;
    try { b = (C && C.claimBundle) ? C.claimBundle() : null; } catch (e) { b = null; }
    if (!b){ v4GiftSync(); return true; }
    var seeds = 0; try { seeds = v4SeedDrop(V4_SEED_DROP.gift, 2); } catch (eSd) {}
    /* 희귀 의상(3%) · 전설/이로치 변형(0.5%) 아이템 — 아직 없는 것만 */
    try {
      var own0 = {}; (NET.owned || []).forEach(function(x){ own0[String(x).split('::')[0]] = 1; });
      var cat = (typeof NET !== 'undefined' && NET.catalog) || [];
      var leg = cat.filter(function(it){ return it && it.legend && !own0[String(it.id)]; });
      var rar = cat.filter(function(it){ return it && it.rare && !it.legend && !own0[String(it.id)]; });
      var rr = Math.random(), pickIt = null;
      if (leg.length && rr < 0.005) pickIt = leg[(Math.random() * leg.length) | 0];
      else if (rar.length && rr < 0.035) pickIt = rar[(Math.random() * rar.length) | 0];
      if (pickIt){ b.rareItem = pickIt; try { v4LotGrantItem(pickIt.id); } catch (eGi) {} }
    } catch (eRi) {}
    try { v4GiftAnimStart(b, seeds); } catch (eAn) { v4GiftAnimEnd(); }
    try { v4SyncHud(); } catch (e1) {}
    try { updateHud(); } catch (e2) {}
    return true;
  }
  function v4GiftRect(){   // 상자가 화면에서 차지하는 자리 (알약이 0px 도 겹치지 않게)
    if (!V4GIFT.size || !S.camera) return null;
    var z = V4GIFT.size, hw = z.x * z.sc / 2, hd = z.z * z.sc / 2, a = deg(-12), ca = Math.cos(a), sa = Math.sin(a);
    var ls = v4LayoutSize(), W = ls.w || window.innerWidth, H = ls.h || window.innerHeight, r = { l: 1e9, t: 1e9, r: -1e9, b: -1e9, W: W, H: H, off: false };
    for (var i = 0; i < 8; i++){
      var x = (i & 1 ? hw : -hw), y = (i & 2 ? z.y * z.sc : 0), d = (i & 4 ? hd : -hd);
      _bubV.set(V4GIFT.x + x * ca + d * sa, V4GIFT.baseY + y, V4GIFT.z - x * sa + d * ca).project(S.camera);
      if (_bubV.z > 1) r.off = true;
      var sx = (_bubV.x * 0.5 + 0.5) * W, sy = (-_bubV.y * 0.5 + 0.5) * H;
      r.l = Math.min(r.l, sx); r.r = Math.max(r.r, sx); r.t = Math.min(r.t, sy); r.b = Math.max(r.b, sy);
    }
    if (r.r < 0 || r.l > W || r.b < 0 || r.t > H) r.off = true;
    return r;
  }
  function v4GiftBeamTex(){
    var c = document.createElement('canvas'); c.width = 32; c.height = 64;
    var g = c.getContext('2d'), im = g.createImageData(32, 64);
    for (var y = 0; y < 64; y++) for (var x = 0; x < 32; x++){
      var u = Math.abs(x - 15.5) / 15.5, v = 1 - y / 63, i = (y * 32 + x) * 4;   // v: 아래 0 → 위 1
      im.data[i] = 255; im.data[i + 1] = 222; im.data[i + 2] = 120; im.data[i + 3] = 235 * Math.pow(1 - u, 1.4) * Math.pow(1 - v, 1.2);
    }
    g.putImageData(im, 0, 0);
    return new THREE.CanvasTexture(c);
  }
  function v4GiftAnimStart(b, seeds){
    var A = { last: performance.now(), t: 0, seeds: seeds, popped: false, pill: false, trash: [], parts: [], beams: null, fx: null, lid: null, saved: [], clip: false };
    V4GIFT.anim = A; V4GIFT.shown = false;
    var lb = v4Dom('v4giftlbl'); if (lb) lb.setAttribute('hidden', '');
    v4GiftSetPick(false);
    var tx = [];
    if (b.coin) tx.push('🪙 ' + v4WonTx(b.coin));
    if (b.exp) tx.push('XP +' + b.exp);
    if (seeds) tx.push('🌱 +' + seeds);
    if (b.rareItem) tx.push((b.rareItem.legend ? '✨ 전설 ' : '★ 희귀 ') + (b.rareItem.name || b.rareItem.id));
    A.text = tx.join(' · ') || '선물을 받았어요';
    try { v4AudioCtx(); } catch (eC) {}   // 탭한 순간에 오디오를 깨워 둔다 (소리는 뚜껑이 열릴 때)
    var root = V4GIFT.root, z = V4GIFT.size; if (!root || !z) return;
    root.visible = true;
    /* 상자 = 메시 1개라 뚜껑이 따로 없다 → 같은 모양을 높이로 잘라(clippingPlanes) 몸통/뚜껑 두 조각으로 보이게 한다 */
    var cutY = z.y * V4GIFT.LID;
    A.clip = S.renderer.localClippingEnabled; S.renderer.localClippingEnabled = true;
    A.pl = { dnL: new THREE.Plane(new THREE.Vector3(0, -1, 0), cutY), upL: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), dn: new THREE.Plane(), up: new THREE.Plane() };
    var clone = V4GIFT.model.clone(true);
    var swap = function(o, plane, keep){
      if (!o.isMesh) return;
      var m = o.material.clone(); m.clippingPlanes = [plane]; m.side = THREE.DoubleSide;
      if (keep) A.saved.push([o, o.material]);
      o.material = m; A.trash.push(m);
    };
    V4GIFT.model.traverse(function(o){ swap(o, A.pl.dn, true); });
    clone.traverse(function(o){ swap(o, A.pl.up, false); });
    A.lid = new THREE.Group(); A.lid.position.y = cutY; clone.position.y -= cutY; A.lid.add(clone); root.add(A.lid);
    A.cutY = cutY;
    /* 상자 안쪽 빛 */
    var gg = new THREE.PlaneGeometry(z.x * 0.62, z.z * 0.62), gm = new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false });
    A.glow = new THREE.Mesh(gg, gm); A.glow.rotation.x = -Math.PI / 2; A.glow.position.y = cutY - z.y * 0.03; A.glow.visible = false; root.add(A.glow);
    A.trash.push(gg, gm);
  }
  function v4GiftBurst(A){
    A.popped = true;
    try { v4Sfx('giftbox'); } catch (eS) {}
    var z = V4GIFT.size; if (!z || !A.lid) return;
    A.glow.visible = true;
    A.fx = new THREE.Group(); A.fx.position.set(V4GIFT.x, V4GIFT.baseY + z.y * z.sc * V4GIFT.LID, V4GIFT.z); S.scene.add(A.fx);
    var T = A.trash, tex = v4GiftBeamTex(); T.push(tex);
    /* 빛살 — 카메라를 보는 부챗살 7장 */
    A.beams = new THREE.Group(); A.fx.add(A.beams);
    var bg = new THREE.PlaneGeometry(1, 1); bg.translate(0, 0.5, 0); T.push(bg);
    A.beamMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0 }); T.push(A.beamMat);
    for (var i = 0; i < 7; i++){
      var bm = new THREE.Mesh(bg, A.beamMat); bm.rotation.z = (i - 3) * 0.27; bm.scale.set(i % 2 ? 0.20 : 0.30, i % 2 ? 0.85 : 1.25, 1); bm.position.z = i * 0.002; bm.renderOrder = 5; A.beams.add(bm);
    }
    var add = function(o, k, sp, up){ var a = Math.random() * Math.PI * 2; A.fx.add(o); A.parts.push({ o: o, k: k, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up, rx: Math.random() * 9 - 4.5, rz: Math.random() * 9 - 4.5, s: Math.random() * 6 }); };
    var cg = new THREE.CylinderGeometry(0.05, 0.05, 0.016, 18), cm = new THREE.MeshLambertMaterial({ color: 0xffc83d, emissive: 0x8a5a00, emissiveIntensity: 0.55 });
    var pg = new THREE.CircleGeometry(0.034, 7), pm = [0xff9db5, 0xffc2cf, 0xfff0f2].map(function(c){ return new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); });
    T.push(cg, cm, pg); pm.forEach(function(m){ T.push(m); });
    for (i = 0; i < 10; i++) add(new THREE.Mesh(cg, cm), 'coin', 0.30 + Math.random() * 0.45, 1.7 + Math.random() * 0.9);
    for (i = 0; i < 18; i++){ var pt = new THREE.Mesh(pg, pm[i % 3]); pt.scale.set(1, 0.62, 1); add(pt, 'petal', 0.35 + Math.random() * 0.6, 1.0 + Math.random() * 0.9); }
    if (A.seeds){   // 씨앗 주머니: 자루 + 끈 + 새싹
      var bag = new THREE.Group(), sg = new THREE.SphereGeometry(0.085, 14, 10), sm = new THREE.MeshLambertMaterial({ color: 0xc79a62 });
      var ng = new THREE.CylinderGeometry(0.055, 0.032, 0.05, 12), tg = new THREE.TorusGeometry(0.036, 0.011, 6, 14), tm = new THREE.MeshLambertMaterial({ color: 0xe8604c });
      var lg = new THREE.SphereGeometry(0.03, 8, 6), lm = new THREE.MeshLambertMaterial({ color: 0x5fb85a });
      T.push(sg, sm, ng, tg, tm, lg, lm);
      var body = new THREE.Mesh(sg, sm), neck = new THREE.Mesh(ng, sm), tie = new THREE.Mesh(tg, tm); body.scale.y = 0.92; neck.position.y = 0.095; tie.position.y = 0.072; tie.rotation.x = Math.PI / 2;
      bag.add(body, neck, tie);
      [-1, 1].forEach(function(d){ var l = new THREE.Mesh(lg, lm); l.scale.set(1.3, 0.35, 0.7); l.position.set(d * 0.032, 0.14, 0); l.rotation.z = d * 0.5; bag.add(l); });
      add(bag, 'bag', 0.02, 2.0);
    }
  }
  function v4GiftAnimTick(dt){
    var A = V4GIFT.anim, now = performance.now(); if (!A) return;
    var d = Math.min(0.05, Math.max(0, (now - A.last) / 1000)); A.t += Math.min(0.25, (now - A.last) / 1000); A.last = now;
    var t = A.t, root = V4GIFT.root, z = V4GIFT.size;
    if (t >= V4GA.END){ v4GiftAnimEnd(); return; }
    if (t >= V4GA.POP && !A.popped) v4GiftBurst(A);
    if (root && A.lid){
      if (t < V4GA.POP){   // ① 점점 세게 흔들
        var k = t / V4GA.POP;
        root.rotation.z = Math.sin(t * 46) * 0.13 * k; root.rotation.y = deg(-12) + Math.sin(t * 31) * 0.10 * k;
        root.position.y = V4GIFT.baseY + Math.abs(Math.sin(t * 23)) * 0.045 * k;
      } else {             // ② 뚜껑이 튀어 올라 뒤로 넘어가며 사라진다
        var u = t - V4GA.POP, sq = 1 + 0.10 * Math.exp(-u * 7) * Math.cos(u * 26);
        root.rotation.z = 0; root.rotation.y = deg(-12); root.position.y = V4GIFT.baseY;
        var fade = Math.max(0.0001, 1 - Math.max(0, (t - V4GA.FADE) / 0.45));
        root.scale.set(z.sc / Math.sqrt(sq) * fade, z.sc * sq * fade, z.sc / Math.sqrt(sq) * fade);
        A.lid.position.set(-u * 0.75 / z.sc, A.cutY + (2.7 * u - 2.3 * u * u) / z.sc, -u * 0.35 / z.sc);
        A.lid.rotation.set(-u * 2.2, 0, u * 4.2);
        var ls = Math.max(0.0001, Math.min(1, (1.15 - u) / 0.35)); A.lid.scale.setScalar(ls); A.lid.visible = u < 1.15;
      }
      root.updateMatrixWorld(true);
      A.pl.dn.copy(A.pl.dnL).applyMatrix4(root.matrixWorld);
      A.pl.up.copy(A.pl.upL).applyMatrix4(A.lid.matrixWorld);
    }
    if (A.fx){
      var v = t - V4GA.POP;
      A.beams.rotation.y = Math.atan2(S.camera.position.x - V4GIFT.x, S.camera.position.z - V4GIFT.z);
      A.beamMat.opacity = Math.min(1, v / 0.12) * Math.max(0, Math.min(1, (2.3 - v) / 1.1));
      A.beams.scale.setScalar(0.35 + 0.65 * Math.min(1, v / 0.28) + Math.sin(v * 9) * 0.03);
      var floor = V4GIFT.baseY + 0.012 - A.fx.position.y;
      A.parts.forEach(function(p){   // ③ 동전 · 씨앗 주머니 · 꽃잎
        var o = p.o, pos = o.position;
        if (p.k === 'bag'){ p.vy = pos.y > 0.42 && p.vy > 0 ? p.vy * (1 - 7 * d) : p.vy - (p.vy > 0.1 ? 1.2 : 0) * d; pos.y = Math.min(0.58, pos.y + Math.max(0, p.vy) * d) + Math.sin(v * 4) * 0.0008; o.rotation.y += 2.2 * d; o.scale.setScalar(Math.min(1.35, v * 5) * Math.max(0.0001, Math.min(1, (3.4 - v) / 0.4))); return; }
        if (p.k === 'petal'){ p.vy = Math.max(-0.34, p.vy - 2.6 * d); pos.x += (p.vx * Math.exp(-v * 0.8) + Math.sin(v * 3 + p.s) * 0.12) * d; pos.z += p.vz * Math.exp(-v * 0.8) * d; }
        else { p.vy -= 4.6 * d; pos.x += p.vx * d; pos.z += p.vz * d; }
        pos.y += p.vy * d;
        if (pos.y < floor){ pos.y = floor; if (p.k === 'coin' && p.vy < -0.5){ p.vy *= -0.38; p.vx *= 0.6; p.vz *= 0.6; } else { p.vy = 0; p.vx = p.vz = 0; p.rx = p.rz = 0; if (p.k === 'coin'){ o.rotation.x *= 0.7; o.rotation.z *= 0.7; } } }
        o.rotation.x += p.rx * d; o.rotation.z += p.rz * d;
        var ps = Math.max(0.0001, Math.min(1, (3.6 - v) / 0.5)); if (p.k === 'petal') o.scale.set(ps, 0.62 * ps, ps); else o.scale.setScalar(ps);
      });
    }
    if (t >= V4GA.PILL) v4GiftPill(A, t);
  }
  function v4GiftPill(A, t){   // ④ 상자 바로 아래 중앙 한 줄
    var p = v4Dom('v4giftpill'); if (!p) return;
    if (!A.pill){ A.pill = true; p.textContent = A.text; p.hidden = false; try { p.offsetWidth; } catch (e) {} p.classList.add('on'); }
    if (t > V4GA.END - 0.3) p.classList.remove('on');
    var r = v4GiftRect(), w = p.offsetWidth, h = p.offsetHeight, x, y;
    if (!r || r.off){ var ls = v4LayoutSize(); x = (ls.w || window.innerWidth) / 2; y = (ls.h || window.innerHeight) * 0.72; }
    else { x = (r.l + r.r) / 2; y = r.b + 3; if (y + h > r.H - 72) y = r.t - h - 3; x = Math.max(w / 2 + 10, Math.min(r.W - w / 2 - 10, x)); }
    p.style.transform = 'translate3d(' + Math.round(x - w / 2) + 'px,' + Math.round(Math.max(52, y)) + 'px,0)';
  }
  function v4GiftAnimEnd(){
    var A = V4GIFT.anim; V4GIFT.anim = null;
    var p = v4Dom('v4giftpill'); if (p){ p.classList.remove('on'); p.hidden = true; }
    if (A){
      A.saved.forEach(function(x){ x[0].material = x[1]; });
      if (A.lid && A.lid.parent) A.lid.parent.remove(A.lid);
      if (A.glow && A.glow.parent) A.glow.parent.remove(A.glow);
      if (A.fx && A.fx.parent) A.fx.parent.remove(A.fx);
      A.trash.forEach(function(o){ try { o.dispose(); } catch (e) {} });
      if (A.pl) S.renderer.localClippingEnabled = A.clip;
    }
    if (V4GIFT.root && V4GIFT.size){ V4GIFT.root.scale.setScalar(V4GIFT.size.sc); V4GIFT.root.rotation.z = 0; V4GIFT.root.visible = false; }
    v4GiftSync();   // 그사이 새 선물이 쌓였으면 다시 보여 준다
  }
