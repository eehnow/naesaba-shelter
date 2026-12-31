/* world3d · js/game/world-build.js — 지도·건물·밭·조명 만들기
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function parentPost(msg){
    if (!EMBED || window.parent === window) return false;
    try { window.parent.postMessage(msg, location.origin); return true; } catch (e) { return false; }
  }
  function rng(seed){
    var a = seed >>> 0;
    return function(){
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function cvs(w, h){
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c: c, g: c.getContext('2d') };
  }
  function toTex(c, repeat, linear){
    var t = new THREE.CanvasTexture(c);
    t.encoding = linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
    t.anisotropy = 8;
    if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
    t.needsUpdate = true;
    return t;
  }
  function hexA(hex, a){
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function rrPath(g, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function M(color, opts){
    var key = color + '|' + (opts ? JSON.stringify(opts) : '');
    if (!MATS[key]) {
      var p = { color: new THREE.Color(color), roughness: 0.96, metalness: 0.0 };
      if (opts) for (var k in opts) p[k] = opts[k];
      MATS[key] = new THREE.MeshStandardMaterial(p);
    }
    return MATS[key];
  }
  function roundedRectShape(w, d, r){
    r = Math.max(0.001, Math.min(r, w / 2 - 0.001, d / 2 - 0.001));
    var s = new THREE.Shape();
    var x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  // rounded box, w(X) x h(Y) x d(Z), base at y=0, centred on X/Z
  function rboxGeo(w, h, d, r){
    r = Math.max(0.0005, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
    var shape = roundedRectShape(w - 2 * r, d - 2 * r, Math.max(0.004, r * 0.7));
    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: h - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r,
      bevelSegments: r < 0.016 ? 1 : 2, curveSegments: r < 0.016 ? 2 : 4   // 12-30: 아주 작은 모서리는 덜 잘게 (눈에 안 보이는 삼각형 줄이기)
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, r, 0);
    return geo;
  }
  function put(parent, geo, mat, x, y, z, ry, cast, recv){
    var m = new THREE.Mesh(geo, mat);
    m.castShadow = cast === true;
    m.receiveShadow = recv !== false;
    m.position.set(x || 0, y || 0, z || 0);
    if (ry) m.rotation.y = ry;
    parent.add(m);
    return m;
  }
  function deg(d){ return d * Math.PI / 180; }
  function v4AOTex(){
    if (V4AO.tex) return V4AO.tex;
    var sz = 128, cv = cvs(sz, sz), g = cv.g;
    var gr = g.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
    gr.addColorStop(0.00, 'rgba(22,32,18,0.66)');
    gr.addColorStop(0.40, 'rgba(22,32,18,0.44)');
    gr.addColorStop(0.72, 'rgba(22,32,18,0.16)');
    gr.addColorStop(1.00, 'rgba(22,32,18,0)');
    g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
    var t = new THREE.CanvasTexture(cv.c); t.encoding = THREE.sRGBEncoding; t.needsUpdate = true;
    V4AO.tex = t; return t;
  }
  function v4AOAdd(root, radius, opacity, opts){
    try {
      if (!root || !S || !S.scene || typeof THREE === 'undefined') return null;
      if ((opts && opts.noAO) || (root.userData && root.userData.noAO)) return null;   // 9차 ⑦: 비행체 등 그림자 금지 표시
      for (var i = 0; i < V4AO.list.length; i++) if (V4AO.list[i].root === root) return V4AO.list[i];
      for (var j = 0; j < V4AO.off.length; j++) if (V4AO.off[j].root === root) return V4AO.off[j];
      if (!V4AO.geo) V4AO.geo = new THREE.PlaneGeometry(1, 1);
      var mat = new THREE.MeshBasicMaterial({ map: v4AOTex(), transparent: true, opacity: (opacity == null ? 0.95 : opacity), depthWrite: false, color: 0xffffff });
      var m = new THREE.Mesh(V4AO.geo, mat);
      m.rotation.x = -Math.PI / 2;
      var r = radius || 0.18;
      m.scale.set(r * 2, r * 2 * 0.84, 1);
      m.position.set(root.position.x, (opts && opts.y != null) ? opts.y : 0.018, root.position.z);
      m.renderOrder = 1; m.frustumCulled = false; m.userData.v4ao = true; m.castShadow = false; m.receiveShadow = false;
      S.scene.add(m);
      var rec = { root: root, m: m, base: r, kind: (opts && opts.kind) || 'prop', ref: (opts && opts.ref) || null };
      V4AO.list.push(rec);
      return rec;
    } catch (e) { return null; }
  }
  /* 9차 ⑦: 고아 그림자 0 — 0 = 주인이 사라짐(폐기) · 1 = 살아서 보임 · 2 = 살아 있지만 숨김(그림자만 씬에서 뺐다가 다시 보이면 복귀) */
  function v4AOLive(rec){
    var p = rec.root, vis = true, top = null, o = rec.ref;
    if (!p) return 0;
    for (; p; p = p.parent){ if (!p.visible) vis = false; top = p; }
    if (top !== S.scene) return 0;
    if (rec.kind === 'char'){   // 내 아바타 · 동행 강아지 · 다른 접속자(와 그 펫) 중 지금 쓰는 root 인가
      var rt = rec.root, own = !!((S.human && S.human.root === rt) || (S.dog && S.dog.root === rt) || (S.dogs || []).some(function(d){ return d.root === rt; }));
      if (!own) own = Object.keys(NET.peers).some(function(id){ var q = NET.peers[id]; return (q.ch && q.ch.root === rt) || (q.pet && q.pet.ch && q.pet.ch.root === rt); });
      if (!own) return 0;
    } else if (rec.kind === 'guest'){
      if (ESCORT.guest !== o || o.dead) return 0;
      if (!o.model) vis = false;   // 모델이 아직 안 떴으면 그림자만 먼저 보이지 않게
    } else if (rec.kind === 'npc'){
      if (ROSTER.npcs.indexOf(o) < 0) return 0;
      if (!o.model) vis = false;
    } else if (rec.kind === 'kennel'){
      if (!o.kennel || o.kennel.items[o.idx] !== o) return 0;
      if (!o.sil && !o.sharp) vis = false;
    } else if (rec.kind === 'gift' && V4GIFT.root !== rec.root) return 0;
    return vis ? 1 : 2;
  }
  function v4AODrop(rec){ try { if (rec.m.parent) rec.m.parent.remove(rec.m); if (rec.m.material) rec.m.material.dispose(); } catch (e) {} }
  function v4AORemove(root){   // root 를 빼거나 갈아치우는 자리에서 바로 호출 (다음 프레임까지 기다리지 않음)
    [V4AO.list, V4AO.off].forEach(function(L0){ for (var i = L0.length - 1; i >= 0; i--) if (L0[i].root === root){ v4AODrop(L0[i]); L0.splice(i, 1); } });
  }
  function v4AOTick(){
    var i, r, st;
    if (!_aoV) _aoV = new THREE.Vector3();
    for (i = V4AO.off.length - 1; i >= 0; i--){
      r = V4AO.off[i]; st = v4AOLive(r);
      if (st === 2) continue;
      V4AO.off.splice(i, 1);
      if (st){ S.scene.add(r.m); V4AO.list.push(r); } else v4AODrop(r);
    }
    for (i = V4AO.list.length - 1; i >= 0; i--){
      r = V4AO.list[i]; st = v4AOLive(r);
      if (st !== 1){
        V4AO.list.splice(i, 1);
        if (st){ S.scene.remove(r.m); V4AO.off.push(r); } else v4AODrop(r);
        continue;
      }
      r.root.getWorldPosition(_aoV);   // 부모가 회전·이동해도 실제 월드 자리 (y 는 만든 때 고정)
      r.m.position.x = _aoV.x; r.m.position.z = _aoV.z;
    }
  }
  function v4AOInfo(){ return { n: V4AO.list.length, hidden: V4AO.off.length, items: V4AO.list.map(function(r){ return { kind: r.kind, x: +r.m.position.x.toFixed(3), z: +r.m.position.z.toFixed(3), vis: v4AOLive(r) === 1 }; }) }; }
  function initCoord(layout){
    var vb = layout.coord.viewBox;
    CO = {
      vbw: vb[2], vbh: vb[3],
      cx: layout.coord.center[0], cy: layout.coord.center[1],
      ws: layout.coord.worldScale
    };
    CO.W = CO.vbw / CO.ws;
    CO.D = CO.vbh / CO.ws;
  }
  function wx(mx){ return (mx - CO.cx) / CO.ws; }
  function wz(my){ return (my - CO.cy) / CO.ws; }
  function wl(len){ return len / CO.ws; }
  function polyShapeXZ(pts){
    var s = new THREE.Shape();
    pts.forEach(function(p, i){
      var x = wx(p[0]), z = wz(p[1]);
      if (i === 0) s.moveTo(x, -z); else s.lineTo(x, -z);
    });
    s.closePath();
    return s;
  }
  function makeGridTexture(color, hi){
    var o = cvs(64, 64), g = o.g;
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = color || PAL.mesh;
    g.lineWidth = 8;
    g.lineCap = 'square';
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(64, 0);
    g.moveTo(0, 0); g.lineTo(0, 64);
    g.moveTo(0, 64); g.lineTo(64, 64);
    g.moveTo(64, 0); g.lineTo(64, 64);
    g.stroke();
    // inner thin bright line -> 원본 메쉬 무늬의 이중선 느낌
    g.strokeStyle = hi || PAL.meshHi;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(5, 5); g.lineTo(64, 5);
    g.moveTo(5, 5); g.lineTo(5, 64);
    g.stroke();
    var t = toTex(o.c, true);
    t.anisotropy = 16;
    return t;
  }
  function meshFenceMat(color, hi){
    var key = (color || PAL.mesh) + '|' + (hi || '');
    if (!_gridMats[key]) {
      _gridMats[key] = new THREE.MeshStandardMaterial({
        map: makeGridTexture(color, hi), alphaTest: 0.30, side: THREE.DoubleSide,
        roughness: 1.0, metalness: 0.0, color: 0xffffff
      });
    }
    return _gridMats[key];
  }
  function makePoolTexture(){
    var o = cvs(256, 256), g = o.g;
    var gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0.00, 'rgba(255,206,132,0.66)');
    gr.addColorStop(0.30, 'rgba(255,186,102,0.40)');
    gr.addColorStop(0.62, 'rgba(255,168,84,0.16)');
    gr.addColorStop(1.00, 'rgba(255,160,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return toTex(o.c, false, true);
  }
  function makePanelTexture(){
    var o = cvs(128, 128), g = o.g;
    g.fillStyle = PAL.panel; g.fillRect(0, 0, 128, 128);
    // soft top-to-bottom warmth
    var gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,252,240,0.55)');
    gr.addColorStop(1, 'rgba(232,220,196,0.30)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    // vertical panel seams
    for (var i = 0; i < 2; i++) {
      var x = i * 64 + 2;
      g.fillStyle = PAL.panelSeam; g.fillRect(x, 0, 3, 128);
      g.fillStyle = 'rgba(255,253,244,0.85)'; g.fillRect(x + 3, 0, 2, 128);
    }
    // tiny rivets
    g.fillStyle = 'rgba(196,180,150,0.55)';
    for (var j = 0; j < 2; j++) { g.beginPath(); g.arc(j * 64 + 14, 14, 1.6, 0, 7); g.fill(); g.beginPath(); g.arc(j * 64 + 14, 114, 1.6, 0, 7); g.fill(); }
    var t = toTex(o.c, true);
    t.anisotropy = 8;
    return t;
  }
  function makeDoorTexture(){
    var o = cvs(64, 128), g = o.g;
    g.fillStyle = PAL.wood; g.fillRect(0, 0, 64, 128);
    // planks
    for (var i = 0; i < 4; i++) {
      var x = i * 16;
      g.fillStyle = (i % 2) ? 'rgba(255,226,184,0.20)' : 'rgba(150,100,56,0.14)';
      g.fillRect(x, 0, 16, 128);
      g.fillStyle = 'rgba(132,86,46,0.55)';
      g.fillRect(x, 0, 2, 128);
    }
    g.fillStyle = 'rgba(120,78,42,0.35)';
    g.fillRect(0, 8, 64, 3); g.fillRect(0, 116, 64, 3);
    // grain
    var rnd = rng(77);
    for (var k = 0; k < 26; k++) {
      g.fillStyle = 'rgba(120,80,45,' + (0.06 + rnd() * 0.10) + ')';
      g.fillRect(rnd() * 64, rnd() * 128, 1, 8 + rnd() * 22);
    }
    var t = toTex(o.c, false);
    t.anisotropy = 8;
    return t;
  }
  function makePlankTexture(){
    var o = cvs(128, 128), g = o.g;
    g.fillStyle = '#d8b184'; g.fillRect(0, 0, 128, 128);
    var rnd = rng(313);
    for (var i = 0; i < 5; i++) {
      var y = i * 26;
      g.fillStyle = (i % 2) ? 'rgba(160,110,64,0.18)' : 'rgba(255,240,210,0.22)';
      g.fillRect(0, y, 128, 22);
      g.fillStyle = 'rgba(120,80,45,0.50)';
      g.fillRect(0, y + 24, 128, 3);
    }
    for (var k = 0; k < 40; k++) {
      g.fillStyle = 'rgba(120,80,45,' + (0.05 + rnd() * 0.08) + ')';
      g.fillRect(rnd() * 128, rnd() * 128, 10 + rnd() * 22, 1);
    }
    var t = toTex(o.c, true);
    t.anisotropy = 8;
    return t;
  }
  function panelMat(){
    if (!MATS.__panel) {
      var t = makePanelTexture(); t.repeat.set(3.0, 3.0);
      MATS.__panel = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0 });
    }
    return MATS.__panel;
  }
  function doorMat(){
    if (!MATS.__door) MATS.__door = new THREE.MeshStandardMaterial({ map: makeDoorTexture(), roughness: 0.88, metalness: 0 });
    return MATS.__door;
  }
  // v2.8 (item6): 뭉크집 — 초록 목재 가로 널판 텍스처 (wall: 벽 / roof: 지붕)
  function makeGreenPlankTexture(base, tint, seam){
    var o = cvs(128, 128), g = o.g;
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    var rnd = rng(417);
    for (var i = 0; i < 5; i++) {
      var y = i * 26;
      g.fillStyle = (i % 2) ? tint : 'rgba(255,255,235,0.10)';
      g.fillRect(0, y, 128, 24);
      g.fillStyle = seam; g.fillRect(0, y + 24, 128, 2.4);
      g.fillStyle = 'rgba(255,255,240,0.16)'; g.fillRect(0, y + 1, 128, 1.4);
      g.fillStyle = 'rgba(30,44,26,0.45)';
      g.beginPath(); g.arc((i % 2) ? 20 : 104, y + 12, 1.6, 0, 7); g.fill();
      g.beginPath(); g.arc((i % 2) ? 106 : 22, y + 12, 1.6, 0, 7); g.fill();
    }
    for (var k = 0; k < 36; k++) {
      g.fillStyle = 'rgba(36,58,30,' + (0.05 + rnd() * 0.08) + ')';
      g.fillRect(rnd() * 128, rnd() * 128, 10 + rnd() * 24, 1);
    }
    return toTex(o.c, true);
  }
  function greenPlankMat(kind){
    var key = '__gplank_' + kind;
    if (!MATS[key]) {
      var t = (kind === 'roof')
        ? makeGreenPlankTexture('#4e7a47', 'rgba(92,142,82,0.30)', 'rgba(28,48,24,0.60)')
        : makeGreenPlankTexture('#5f8f52', 'rgba(112,162,96,0.30)', 'rgba(36,60,32,0.55)');
      t.repeat.set(4.0, 4.0);
      MATS[key] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.94, metalness: 0 });
    }
    return MATS[key];
  }
  function vinylRoofMat(opacity){
    var key = '__vinylRoof' + opacity;
    if (!MATS[key]) MATS[key] = new THREE.MeshStandardMaterial({
      color: '#d7e9fa', roughness: 0.72, metalness: 0, transparent: true, opacity: opacity,
      side: THREE.DoubleSide, depthWrite: false
    });
    return MATS[key];
  }
  function makeSkyTexture(mode){
    var T = MOOD[mode];
    var o = cvs(512, 1024), g = o.g;
    var gr = g.createLinearGradient(0, 0, 0, 1024);
    gr.addColorStop(0.00, T.skyTop);
    gr.addColorStop(0.50, T.skyMid);
    gr.addColorStop(1.00, T.skyBottom);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
    var rnd = rng(mode === 'night' ? 991 : 77);
    if (mode === 'night') {
      for (var i = 0; i < 120; i++) {
        var x = rnd() * 512, y = rnd() * 520;
        g.globalAlpha = 0.25 + rnd() * 0.55;
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(x, y, 0.6 + rnd() * 1.2, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      var mg = g.createRadialGradient(388, 128, 0, 388, 128, 150);
      mg.addColorStop(0, 'rgba(206,224,255,0.42)');
      mg.addColorStop(0.25, 'rgba(176,202,255,0.14)');
      mg.addColorStop(1, 'rgba(176,202,255,0)');
      g.fillStyle = mg; g.fillRect(0, 0, 512, 1024);
      g.fillStyle = '#eef3ff';
      g.beginPath(); g.arc(388, 128, 20, 0, 7); g.fill();
      g.fillStyle = 'rgba(176,196,238,0.55)';
      g.beginPath(); g.arc(382, 123, 4.5, 0, 7); g.fill();
      g.beginPath(); g.arc(394, 136, 3.2, 0, 7); g.fill();
    } else {
      var sg = g.createRadialGradient(96, 110, 0, 96, 110, 280);
      sg.addColorStop(0, 'rgba(255,252,232,0.85)');
      sg.addColorStop(0.3, 'rgba(255,246,214,0.30)');
      sg.addColorStop(1, 'rgba(255,246,214,0)');
      g.fillStyle = sg; g.fillRect(0, 0, 512, 1024);
      for (var k = 0; k < 9; k++) {
        var cx = rnd() * 512, cy = 70 + rnd() * 260, cr = 70 + rnd() * 100;
        for (var j = 0; j < 8; j++) {
          var ex = cx + (rnd() - 0.5) * cr * 1.8, ey = cy + (rnd() - 0.5) * cr * 0.34;
          var er = cr * (0.3 + rnd() * 0.4);
          var cg = g.createRadialGradient(ex, ey, 0, ex, ey, er);
          var al = 0.22 + rnd() * 0.20;
          cg.addColorStop(0, 'rgba(255,255,255,' + al + ')');
          cg.addColorStop(0.55, 'rgba(255,255,255,' + (al * 0.5) + ')');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = cg;
          g.beginPath(); g.ellipse(ex, ey, er, er * 0.42, 0, 0, 7); g.fill();
        }
      }
    }
    var t = toTex(o.c, false);
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }
  function paintGround(layout){
    var CW = 1752, CH = 1344;
    var cv = cvs(CW, CH), g = cv.g;
    var rnd = rng(20261224);
    function TX(mx){ return mx * 3; }
    function TY(my){ return (448 - my) * 3; }
    function pathPoly(pts){
      g.beginPath();
      pts.forEach(function(p, i){
        var x = TX(p[0]), y = TY(p[1]);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });
      g.closePath();
    }

    // 1) base grass — 화사한 연두
    var SG = window.V4SEASON.ground();   // 계절 풀빛
    g.fillStyle = SG.grass; g.fillRect(0, 0, CW, CH);
    for (var i = 0; i < 78; i++) {
      var px = rnd() * CW, py = rnd() * CH, pr = 90 + rnd() * 280;
      var patchCols = [SG.grassD, SG.grassP, SG.grassL, SG.x1, SG.x2];
      var gr = g.createRadialGradient(px, py, 0, px, py, pr);
      gr.addColorStop(0, hexA(patchCols[(rnd() * patchCols.length) | 0], 0.55));
      gr.addColorStop(1, hexA(SG.grass, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill();
    }
    /* 12-30: 잔무늬(풀결·모래알) 2만여 점을 하나씩 찍던 것 → 작은 무늬 한 장을 만들어 반복해 채운다 (여는 시간↓ · 보이는 결은 같다) */
    function speck(n, seed, a0, a1, c0, c1, w0, w1, h0, h1){
      var tl = cvs(512, 512), q = tl.g, r = rng(seed);
      for (var k = 0; k < n; k++){ q.globalAlpha = a0 + r() * a1; q.fillStyle = r() < 0.5 ? c0 : c1; q.fillRect(r() * 512, r() * 512, w0 + r() * w1, h0 + r() * h1); }
      return g.createPattern(tl.c, 'repeat');
    }
    g.fillStyle = speck(1680, 11, 0.07, 0.10, SG.b1, SG.b2, 2, 0, 3, 5); g.fillRect(0, 0, CW, CH);
    g.globalAlpha = 1;
    var srd = rng(909);   // 꽃·낙엽 점은 따로 뽑아 흙길 무늬 자리는 계절이 바뀌어도 그대로
    for (i = 0; i < 440; i++) rnd();
    for (i = 0; i < SG.nDots; i++) {
      g.globalAlpha = 0.65; g.fillStyle = SG.dots[(srd() * SG.dots.length) | 0];
      g.beginPath(); g.arc(srd() * CW, srd() * CH, 2 + srd() * 2.4, 0, 7); g.fill();
    }
    if (SG.snow) for (i = 0; i < 26; i++){   // 겨울: 울타리 밖 응달에 남은 눈 (운동장 안은 비워 흰 강아지가 또렷하게)
      var nx = srd() * 584, ny = srd() * 448, nr = 26 + srd() * 50; if (pipW(nx, ny, layout.fence.polygon)) continue;
      for (var nb = 0; nb < 4; nb++){ g.globalAlpha = 0.62; g.save(); g.translate(TX(nx) + (srd() - 0.5) * nr, TY(ny) + (srd() - 0.5) * nr * 0.5); g.scale(1, 0.5); var sg = g.createRadialGradient(0, 0, 0, 0, 0, nr * 0.62); sg.addColorStop(0, '#fbfdff'); sg.addColorStop(0.72, '#fbfdff'); sg.addColorStop(1, 'rgba(251,253,255,0)'); g.fillStyle = sg; g.beginPath(); g.arc(0, 0, nr * 0.62, 0, 7); g.fill(); g.restore(); }
    }
    g.globalAlpha = 1;

    /* 판 끝 1.6 wu 는 바깥 들판과 같은 민 풀빛으로 서서히 */
    var fd = 96, rim = '#' + [1, 3, 5].map(function(k){ return Math.round(parseInt(SG.grass.substr(k, 2), 16) * (k < 5 ? 0.972 : 1.003)).toString(16).padStart(2, '0'); }).join(''), col0 = hexA(rim, 0); [[0, 0, fd, 0, 0, 0, fd, CH], [CW, 0, CW - fd, 0, CW - fd, 0, fd, CH], [0, 0, 0, fd, 0, 0, CW, fd], [0, CH, 0, CH - fd, 0, CH - fd, CW, fd]].forEach(function(q){ var lg = g.createLinearGradient(q[0], q[1], q[2], q[3]); lg.addColorStop(0, rim); lg.addColorStop(0.45, rim); lg.addColorStop(1, col0); g.fillStyle = lg; g.fillRect(q[4], q[5], q[6], q[7]); });

    // 2) gardens — ① 화단 F(플라워)는 실측 폴리곤 그대로, ② 논/밭 L/R/W 는 블록 외곽선(FIELD_BLOCKS · 모서리 R=10 map 둥글게)에
    //    실측 플롯 폴리곤을 클립해 그린다 (v3.0 item4: 둥근 논/밭 모서리 — 9661 도면과 동일)
    function paintPlot(pl, idx){
      var poly = pl.poly;
      var col = pl.kind === 'flower' ? PAL.flowerBed : (idx % 3 === 0 ? PAL.field : (idx % 3 === 1 ? '#d8ba88' : '#cfae7b'));   /* 1단계 대개편 ① 동숲: 밭 흙도 따뜻한 미드톤 */
      pathPoly(poly); g.fillStyle = col; g.fill();
      g.save(); pathPoly(poly); g.strokeStyle = '#9f7c50'; g.lineWidth = 4; g.stroke(); g.restore();
      g.save(); pathPoly(poly); g.clip();
      var cx = 0, cy = 0; poly.forEach(function(p){ cx += p[0]; cy += p[1]; });
      cx /= poly.length; cy /= poly.length;
      g.translate(TX(cx), TY(cy));
      g.rotate(-deg(pl.rot || 0));
      g.strokeStyle = 'rgba(150,116,72,0.44)'; g.lineWidth = 2.6;
      var rx = 640;
      for (var v = -rx; v <= rx; v += 72) {
        g.beginPath(); g.moveTo(-rx, v); g.lineTo(rx, v); g.stroke();
      }
      g.strokeStyle = 'rgba(236,214,170,0.38)'; g.lineWidth = 2.0;
      for (var v2 = -rx + 36; v2 <= rx; v2 += 72) {
        g.beginPath(); g.moveTo(-rx, v2); g.lineTo(rx, v2); g.stroke();
      }
      g.restore();
    }
    var fieldGroups = {};
    (layout.gardens || []).forEach(function(pl, idx){
      if (pl.kind !== 'flower') { (fieldGroups[pl.garden] = fieldGroups[pl.garden] || []).push({ pl: pl, ci: idx }); return; }
      paintPlot(pl, idx);
    });
    /* 12-30: 논밭과 흙길은 바깥까지 한 번에 js/land.js 가 그린다 (판 끝 이음새 0) */

    // 3) 봉성포천 — 밝은 물빛
    if (layout.river && layout.river.polygon) {
      var rp = layout.river.polygon;
      pathPoly(rp);
      g.fillStyle = PAL.river; g.fill();
      g.save(); pathPoly(rp); g.clip();
      var wrnd = rng(55);
      for (var w = 0; w < 150; w++) {
        var wx0 = wrnd() * CW, wy0 = wrnd() * CH;
        g.strokeStyle = 'rgba(255,255,255,' + (0.22 + wrnd() * 0.30) + ')';
        g.lineWidth = 2 + wrnd() * 2.4;
        g.beginPath(); g.moveTo(wx0, wy0); g.lineTo(wx0 + 16 + wrnd() * 30, wy0 + (wrnd() - 0.5) * 6); g.stroke();
      }
      g.restore();
      pathPoly(rp); g.strokeStyle = PAL.riverEdge; g.lineWidth = 7; g.stroke();
    }

    function softEdge(poly, col){   // 번진 가장자리 — 흐림 효과(느림) 대신 옅은 테두리를 겹친다
      g.save(); pathPoly(poly); g.strokeStyle = col; g.lineJoin = 'round'; [[16, 0.14], [11, 0.22], [6, 0.34]].forEach(function(w){ g.lineWidth = w[0]; g.globalAlpha = w[1]; g.stroke(); }); g.restore();
    }
    // 4) 운동장 모래바닥 — 9661처럼 밝은 크림-모래빛 (중앙 운동장 yardSand + 서쪽 삼각 운동장 YARD_WEST_PATCH)
    var sandPolys = [];
    if (layout.yardSand && layout.yardSand.polygon) sandPolys.push(layout.yardSand.polygon);
    sandPolys.push(YARD_WEST_PATCH);
    var sandSp = speck(625, 12, 0.08, 0.10, '#b28c5a', '#e9cd9f', 2, 2, 2, 2);
    sandPolys.forEach(function(ys, yi){
      softEdge(ys, PAL.sandD);
      pathPoly(ys); g.fillStyle = PAL.sand; g.fill();
      pathPoly(ys); g.fillStyle = sandSp; g.fill();
      pathPoly(ys); g.strokeStyle = 'rgba(160,126,80,0.58)'; g.lineWidth = 3; g.stroke();
    });

    // 6) 울타리 안쪽 잔디는 살짝 더 싱그럽게
    if (layout.fence && layout.fence.polygon) {
      g.save(); pathPoly(layout.fence.polygon);
      g.fillStyle = SG.inner; g.fill();
      g.restore();
    }

    var t = toTex(cv.c, false);
    t.anisotropy = 16;
    return t;
  }
  function buildBase(layout){
    var W = CO.W, D = CO.D, R = 0.9;
    var grp = new THREE.Group();
    S.tex.ground = paintGround(layout);
    var topGeo = new THREE.ShapeGeometry(roundedRectShape(W - 0.18, D - 0.18, R - 0.08), 14);
    topGeo.rotateX(-Math.PI / 2);
    var pos = topGeo.attributes.position, uv = topGeo.attributes.uv;
    for (var k = 0; k < pos.count; k++) {
      uv.setXY(k, (pos.getX(k) + W / 2) / W, (pos.getZ(k) + D / 2) / D);
    }
    S.groundMat = new THREE.MeshStandardMaterial({ map: S.tex.ground, roughness: 0.97, metalness: 0 });   // 14차 ⑤: 복귀 뒤 다시 올릴 때 쓰는 참조
    var top = new THREE.Mesh(topGeo, S.groundMat);
    top.position.y = 0.012;
    top.receiveShadow = true;
    grp.add(top);
    S.scene.add(grp);
  }
  function buildRiver(layout){
    if (!layout.river || !layout.river.polygon) return;
    var shape = polyShapeXZ(layout.river.polygon);
    var geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    var mat = new THREE.MeshStandardMaterial({ color: '#b4e4f3', roughness: 0.25, metalness: 0.04, transparent: true, opacity: 0.88 });
    var m = new THREE.Mesh(geo, mat);
    m.position.y = 0.022;
    m.receiveShadow = true;
    S.scene.add(m);
    S.riverMat = mat;
  }
  function v4HzFog(renderer, scene, camera){
    var f = scene.fog; if (!f || !V4HZ.hw || camera !== S.camera) return;
    var e = camera.matrixWorld.elements, d = 0;   // 시선 방향 = -Z 축
    for (var i = 0; i < 4; i++){
      var x = (i & 1 ? 1 : -1) * V4HZ.hw - e[12], y = -e[13], z = (i & 2 ? 1 : -1) * V4HZ.hd - e[14];
      d = Math.max(d, -(x * e[8] + y * e[9] + z * e[10]));
    }
    f.near = Math.max(1, d - V4HZ.LEAD); f.far = f.near + (V4HZ.far - V4HZ.near);
  }
  function buildHorizon(){   // 12-30: 바깥 들판·물길·마을·먼 산은 js/land.js 한 곳에서 만든다
    V4HZ.hw = CO.W / 2; V4HZ.hd = CO.D / 2;
    var ld = window.V4LAND.build({ scene: S.scene, hw: V4HZ.hw, hd: V4HZ.hd, tier: V4Q.tier, riverMat: S.riverMat, roads: DIRT_ROADS.map(function(p){ return [wx(p[0]), wz(p[1])]; }), gardens: L.gardens, toWorld: function(p){ return [wx(p[0]), wz(p[1])]; } });
    /* 12-30: 농사 칸 = 그려진 칸 그대로. 옛 칸은 id 와 저장을 그대로 두고 모양만 온전한 칸으로 넓히고, 이어진 칸은 새 id 로 더한다 */
    var taken = {}, more = [], num = { L: 0, R: 0, W: 0 }; L.gardens.forEach(function(g){ if (num[g.garden] !== undefined) num[g.garden] = Math.max(num[g.garden], +(/\d+$/.exec(g.id) || [0])[0]); });
    window.V4LAND.cells.sort(function(a, b){ return b.hits - a.hits; }).forEach(function(c){
      var poly = c.p.map(function(p){ return [p[0] * CO.ws + CO.cx, p[1] * CO.ws + CO.cy]; }), g = c.old >= 0 && !taken[c.old] ? L.gardens[c.old] : null;
      if (g){ taken[c.old] = 1; g.poly = poly; g.whole = true; } else more.push({ id: c.id, garden: 'X', kind: 'field', rot: c.rot, poly: poly, whole: true });
    });
    more.sort(function(a, b){ return a.id < b.id ? -1 : 1; }).forEach(function(g){ var sd = g.id.charAt(1) === 'S' ? 'W' : g.id.charAt(1); g.name = sd + '-' + (++num[sd]); L.gardens.push(g); });   // 화면 이름은 옛 번호에 이어서
    V4HZ.skirt = ld.skirt; V4HZ.hills = ld.hills; V4HZ.hillsN = ld.hillsN; V4HZ.far = V4HZ.near + ld.fogSpan;
  }
  function addMeshPanel(parent, cx, baseY, cz, width, height, rotY, mat, cell){
    var pg = new THREE.PlaneGeometry(width, height);
    var uv = pg.attributes.uv;
    cell = cell || 0.115;
    for (var i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (width / cell), uv.getY(i) * (height / cell));
    }
    var pm = new THREE.Mesh(pg, mat);
    pm.position.set(cx, baseY + height / 2, cz);
    if (rotY) pm.rotation.y = rotY;
    pm.castShadow = false; pm.receiveShadow = false;
    parent.add(pm);
    return pm;
  }
  function buildFence(layout){
    var F = layout.fence;
    var pts = F.polygon, gi = F.gateIndex;
    var grp = new THREE.Group();
    var H = YARD_FENCE_H;                       // 0.85 wu (23 px) — v2.5 도면 실측
    var postMat = M(PAL.frame), capMat = M(PAL.cap), railMat = M(PAL.rail);
    var gridMat = meshFenceMat(PAL.mesh, PAL.meshHi);

    function addPost(px, pz, h, thick){
      thick = thick || 1;
      put(grp, new THREE.BoxGeometry(0.05 * thick, h, 0.05 * thick), postMat, px, h / 2, pz);
      put(grp, new THREE.SphereGeometry(0.042 * thick, 10, 8), capMat, px, h + 0.01, pz);
    }
    for (var i = 0; i < pts.length - 1; i++) {
      if (i === gi) continue; // 정문 열린 구간 (A→B)
      var a = pts[i], b = pts[i + 1];
      var x1 = wx(a[0]), z1 = wz(a[1]), x2 = wx(b[0]), z2 = wz(b[1]);
      var dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
      if (len < 0.02) continue;
      var ang = Math.atan2(-dz, dx);
      var mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      var n = Math.max(1, Math.round(len / 0.40));
      for (var k = 0; k <= n; k++) {
        addPost(x1 + dx * k / n, z1 + dz * k / n, H);
      }
      put(grp, rboxGeo(len, 0.028, 0.028, 0.01), railMat, mx, H * 0.84, mz, ang);
      put(grp, rboxGeo(len, 0.028, 0.028, 0.01), railMat, mx, H * 0.20, mz, ang);
      // v3.8 (#98): 바깥 울타리 메쉬 펜스 인위적 눈 덩어리 제거 — 다른 외부 견사 메쉬 펜스와 통일
      addMeshPanel(grp, mx, H * 0.20, mz, len - 0.06, H * 0.64, ang, gridMat, 0.115);
    }
    // 정문 문기둥 2개 (실측 gateA / gateB) — 크고 둥근 초록 기둥
    [F.gateA, F.gateB].forEach(function(gp){
      var x = wx(gp[0]), z = wz(gp[1]);
      addPost(x, z, 1.30, 2.0);                 // 대문 기둥 1.30 wu (펜스의 1.5배 + 둥근 캡)
    });
    // v3.5: 정문 초록색 큰 메쉬 철문 2짝 — 동숲식 자동문 (닫힘 상태로 시작 → 사람·동행 강아지 접근 시 양옆으로 활짝)
    var leafH = 0.95;
    var gaX = wx(F.gateA[0]), gaZ = wz(F.gateA[1]), gbX = wx(F.gateB[0]), gbZ = wz(F.gateB[1]);
    var gmx = (gaX + gbX) / 2, gmz = (gaZ + gbZ) / 2;
    function addGateLeaf(hx, hz, tx, tz, dirSign, isSign){
      var len = Math.hypot(tx - hx, tz - hz);
      var ry = Math.atan2(-(tz - hz), tx - hx);
      var g = new THREE.Group(); g.position.set(hx, 0, hz); g.rotation.y = ry; grp.add(g);
      var leaf = new THREE.Group(); g.add(leaf);
      put(leaf, rboxGeo(len - 0.02, 0.032, 0.032, 0.01), railMat, len / 2 + 0.01, leafH * 0.84, 0, 0, false, false);
      put(leaf, rboxGeo(len - 0.02, 0.032, 0.032, 0.01), railMat, len / 2 + 0.01, leafH * 0.20, 0, 0, false, false);
      put(leaf, rboxGeo(0.032, leafH * 0.64, 0.032, 0.01), railMat, len - 0.025, leafH * 0.20, 0, 0, false, false);
      put(leaf, rboxGeo(0.032, leafH * 0.64, 0.032, 0.01), railMat, len * 0.5, leafH * 0.20, 0, 0, false, false);
      addMeshPanel(leaf, len / 2 + 0.01, leafH * 0.20, 0, len - 0.07, leafH * 0.64, 0, gridMat, 0.105);
      if (isSign){
        put(leaf, rboxGeo(0.03, 0.205, 0.155, 0.008), M('#fbfaf3', { roughness: 0.9 }), len * 0.62, leafH * 0.60, 0.022, 0, false, false);
        put(leaf, rboxGeo(0.034, 0.018, 0.125, 0.005), M('#5aa66e', { roughness: 0.8 }), len * 0.62, leafH * 0.60 + 0.085, 0.022, 0, false, false);
        put(leaf, rboxGeo(0.034, 0.010, 0.125, 0.004), M('#c9c4b4', { roughness: 0.85 }), len * 0.62, leafH * 0.60 - 0.005, 0.022, 0, false, false);
        put(leaf, rboxGeo(0.034, 0.010, 0.095, 0.004), M('#c9c4b4', { roughness: 0.85 }), len * 0.62, leafH * 0.60 - 0.040, 0.022, 0, false, false);
      }
      // 자동문 등록 — r 1.75 wu 접근 시 열림 · 손 뗀 느낌으로 천천히 닫힘 (파란 지붕 창고·뭉크 집은 잠금 유지)
      var dd = registerAutoDoor(g, leaf, { r: 1.75, closePad: 0.7, ang: 94, autoDir: false, dir: dirSign, openRate: 3.6, closeRate: 3.2, gate: true, len: len });
      return leaf;
    }
    // 닫힘 위치: gateA → 가운데 / gateB → 가운데. dirSign 은 바깥(운동장 바깥쪽)으로 스윙하도록 부호를 준다
    addGateLeaf(gaX, gaZ, gmx, gmz, 1, true);
    addGateLeaf(gbX, gbZ, gmx, gmz, -1, false);
    GATE.segs = [{ ax: gaX, az: gaZ, bx: gmx, bz: gmz }, { ax: gbX, az: gbZ, bx: gmx, bz: gmz }];
    S.scene.add(grp);
  }
  function wallX(parent, z, x0, x1, y0, h, th, mat, holes, cast){
    // wall running along X at local z ; holes: [{x, hw, h, yb?}] (yb 있으면 창처럼 바닥 위로 띄운 개구부)
    holes = (holes || []).filter(function(o){ return o.x + o.hw > x0 + 0.01 && o.x - o.hw < x1 - 0.01; })
      .sort(function(a, b){ return a.x - b.x; });
    var s = x0;
    var r = Math.min(0.012, th * 0.3);
    holes.forEach(function(o){
      var a = Math.max(x0, o.x - o.hw), b = Math.min(x1, o.x + o.hw);
      var yb = o.yb || 0;
      if (a - s > 0.004) put(parent, rboxGeo(a - s, h, th, r), mat, (s + a) / 2, y0, z, 0, cast !== false, true);
      if (yb > 0.006) put(parent, rboxGeo(b - a, yb, th, r), mat, (a + b) / 2, y0, z, 0, cast !== false, true);
      if (h - yb - o.h > 0.008) put(parent, rboxGeo(b - a, h - yb - o.h, th, r), mat, (a + b) / 2, y0 + yb + o.h, z, 0, cast !== false, true);
      s = b;
    });
    if (x1 - s > 0.004) put(parent, rboxGeo(x1 - s, h, th, r), mat, (s + x1) / 2, y0, z, 0, cast !== false, true);
  }
  function wallZ(parent, x, z0, z1, y0, h, th, mat, holes, cast){
    // wall running along Z at local x ; holes: [{z, hw, h, yb?}]
    holes = (holes || []).filter(function(o){ return o.z + o.hw > z0 + 0.01 && o.z - o.hw < z1 - 0.01; })
      .sort(function(a, b){ return a.z - b.z; });
    var s = z0;
    var r = Math.min(0.012, th * 0.3);
    holes.forEach(function(o){
      var a = Math.max(z0, o.z - o.hw), b = Math.min(z1, o.z + o.hw);
      var yb = o.yb || 0;
      if (a - s > 0.004) put(parent, rboxGeo(a - s, h, th, r), mat, x, y0, (s + a) / 2, -Math.PI / 2, cast !== false, true);
      if (yb > 0.006) put(parent, rboxGeo(b - a, yb, th, r), mat, x, y0, (a + b) / 2, -Math.PI / 2, cast !== false, true);
      if (h - yb - o.h > 0.008) put(parent, rboxGeo(b - a, h - yb - o.h, th, r), mat, x, y0 + yb + o.h, (a + b) / 2, -Math.PI / 2, cast !== false, true);
      s = b;
    });
    if (z1 - s > 0.004) put(parent, rboxGeo(z1 - s, h, th, r), mat, x, y0, (s + z1) / 2, -Math.PI / 2, cast !== false, true);
  }
  function wallMeshX(parent, z, x0, x1, y0, h, mat, cell){
    var w = x1 - x0;
    if (w < 0.02) return;
    addMeshPanel(parent, (x0 + x1) / 2, y0, z, w, h, 0, mat, cell || 0.11);
  }
  function wallMeshZ(parent, x, z0, z1, y0, h, mat, cell){
    var w = z1 - z0;
    if (w < 0.02) return;
    addMeshPanel(parent, x, y0, (z0 + z1) / 2, w, h, Math.PI / 2, mat, cell || 0.11);
  }
  // v3.2 (2026-12-24 · 문 번호 v2):
  //   style 'glassSash'      = 문 2번(고양이방 문) — 테두리만 하얀색 플라스틱 샤시 + 안쪽 전체가 다 통유리 (문틀·크기는 기존 그대로)
  //   style 'glassFrameless' = 문 3번(사무실→화장실 칸 문) — 테두리 없는 완전 통유리(프레임리스) + 최소 손잡이만
  function addGlassDoor(parent, x, y0, z, ry, w, h, style, opts){
    var g = new THREE.Group();
    g.position.set(x, y0, z);
    g.rotation.y = ry || 0;
    parent.add(g);
    var glass = winDoorGlassMat();
    var sash = winSashMat();
    var gold = M('#e8c572', { roughness: 0.4, metalness: 0.3 });
    var steel = M('#cfd6dc', { roughness: 0.35, metalness: 0.5 });
    var leaf = new THREE.Group();
    leaf.position.set(-w / 2, 0, 0);
    g.add(leaf);
    var ox = w / 2;
    if (style === 'glassFrameless'){
      // 문 3번 — 프레임리스 통유리: 문틀·문짝 테두리 없이 유리판 한 장 + 최소 손잡이(가느다란 세로 막대)만
      var pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.012, h - 0.02, 0.016), glass);
      pane.position.set(ox, 0.012 + (h - 0.02) / 2, 0);
      pane.renderOrder = 6;
      leaf.add(pane);
      // 상·하단 최소 유리 클램프 2개 (경첩·고정 — 얇은 금속 조각)
      put(leaf, rboxGeo(0.05, 0.028, 0.028, 0.006), steel, ox, h - 0.03, 0, 0, false, false);
      put(leaf, rboxGeo(0.05, 0.022, 0.028, 0.006), steel, ox, 0.006, 0, 0, false, false);
      // 최소 손잡이 — 가느다란 세로 막대 (문 양쪽 면)
      [-1, 1].forEach(function(s){
        put(leaf, new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8), gold, ox + w * 0.30, h * 0.50, s * 0.034, 0, false, false);
        put(leaf, new THREE.CylinderGeometry(0.007, 0.007, 0.030, 8), gold, ox + w * 0.30, h * 0.56, s * 0.018, 0, false, false);
        put(leaf, new THREE.CylinderGeometry(0.007, 0.007, 0.030, 8), gold, ox + w * 0.30, h * 0.44, s * 0.018, 0, false, false);
      });
      registerAutoDoor(g, leaf, opts || {});
      return g;
    }
    // 문 2번 — 테두리만 하얀색 플라스틱 샤시 + 안쪽 전체 통유리
    var ft = 0.05;                     // 샤시 테두리 폭
    // 문틀(입구 둘레 흰 트림 — 다른 문과 같은 방식) — 고정
    put(g, rboxGeo(0.034, h + 0.03, 0.062, 0.01), sash, -(w / 2 + 0.017), 0, 0, 0, false, false);
    put(g, rboxGeo(0.034, h + 0.03, 0.062, 0.01), sash, (w / 2 + 0.017), 0, 0, 0, false, false);
    put(g, rboxGeo(w + 0.068, 0.034, 0.062, 0.01), sash, 0, h + 0.008, 0, 0, false, false);
    // 문짝 샤시 테두리 (좌·우 스타일 + 위·아래 레일) — leaf
    put(leaf, rboxGeo(ft, h - 0.02, 0.046, 0.01), sash, ox - (w / 2 - ft / 2), 0.012, 0, 0, false, false);
    put(leaf, rboxGeo(ft, h - 0.02, 0.046, 0.01), sash, ox + (w / 2 - ft / 2), 0.012, 0, 0, false, false);
    put(leaf, rboxGeo(w - ft * 2, ft, 0.046, 0.01), sash, ox, h - ft, 0, 0, false, false);
    put(leaf, rboxGeo(w - ft * 2, ft * 1.4, 0.046, 0.01), sash, ox, 0.012, 0, 0, false, false);
    // 안쪽 전체 통유리 1장
    var gw = w - ft * 2, gh = h - ft * 2.4;
    var gl = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, 0.014), glass);
    gl.position.set(ox, 0.012 + ft * 1.4 + gh / 2, 0);
    gl.renderOrder = 6;
    leaf.add(gl);
    // 손잡이 (기존 문과 같은 금색 구)
    put(leaf, new THREE.SphereGeometry(0.016, 10, 8), gold, ox + w * 0.30, h * 0.46, 0.03, 0, false, false);
    registerAutoDoor(g, leaf, opts || {});
    return g;
  }
  function addDoor(parent, x, y0, z, ry, w, h, opts){
    opts = (opts && typeof opts === 'object') ? opts : {};   // buildPanelRoom 은 style 문자열을 7번째 인자로 넘긴다
    var g = new THREE.Group();
    g.position.set(x, y0, z);
    g.rotation.y = ry || 0;
    parent.add(g);
    var frame = M(opts.frame || '#f3ebd8');
    var leafMat = doorMat();
    var fTh = 0.062;
    // jambs + lintel (both sides visible) — 고정
    put(g, rboxGeo(0.034, h + 0.03, fTh, 0.01), frame, -(w / 2 + 0.017), 0, 0);
    put(g, rboxGeo(0.034, h + 0.03, fTh, 0.01), frame, (w / 2 + 0.017), 0, 0);
    put(g, rboxGeo(w + 0.068, 0.034, fTh, 0.01), frame, 0, h + 0.008, 0);
    // leaf — 경첩(x=-w/2) 기준 자동문
    var leaf = new THREE.Group();
    leaf.position.set(-w / 2, 0, 0);
    g.add(leaf);
    var ox = w / 2;
    put(leaf, rboxGeo(w, h, 0.026, 0.008), leafMat, ox, 0.008, 0.006, 0, true, true);
    // knob (gold)
    put(leaf, new THREE.SphereGeometry(0.016, 10, 8), M('#e8c572', { roughness: 0.4, metalness: 0.3 }), ox + w * 0.30, h * 0.46, 0.03, 0, false, false);
    registerAutoDoor(g, leaf, opts);
    return g;
  }
  function initKennelBlock(layout){
    var kv = layout.outlines.vhKennel;
    var cx = (kv[0][0] + kv[1][0] + kv[2][0] + kv[3][0]) / 4;
    var cy = (kv[0][1] + kv[1][1] + kv[2][1] + kv[3][1]) / 4;
    var ex = [kv[1][0] - kv[0][0], kv[1][1] - kv[0][1]];
    var ey = [kv[3][0] - kv[0][0], kv[3][1] - kv[0][1]];
    var len = Math.hypot(ex[0], ex[1]), wid = Math.hypot(ey[0], ey[1]);
    KB = {
      cx: cx, cy: cy, ang: Math.atan2(ex[1], ex[0]),
      Ux: ex[0] / len, Uy: ex[1] / len, Vx: ey[0] / wid, Vy: ey[1] / wid,
      halfU: len / 2 / CO.ws, halfV: wid / 2 / CO.ws
    };
    KB.ux = Math.cos(KB.ang); KB.uy = Math.sin(KB.ang);
    KB.vx = -KB.uy; KB.vy = KB.ux;
  }
  function kUV(mx, my){
    var dx = mx - KB.cx, dy = my - KB.cy;
    return [ (dx * KB.ux + dy * KB.uy) / CO.ws, (dx * KB.vx + dy * KB.vy) / CO.ws ];
  }
  function kWorld(u, v){
    return [ wx(KB.cx + u * CO.ws * KB.ux + v * CO.ws * KB.vx), wz(KB.cy + u * CO.ws * KB.uy + v * CO.ws * KB.vy) ];
  }
  function groupAt(parent, x, z, ry){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    if (ry) g.rotation.y = ry;
    parent.add(g);
    return g;
  }
  function registerAutoDoor(root, leaf, opts){
    opts = opts || {};
    if (opts.manual) return null;
    var d = { root: root, leaf: leaf, hx: 0, hz: 0, ready: false, cur: 0, target: 0, dir: 1, autoDir: opts.autoDir !== false,
      r: opts.r || DOOR_AUTO.r, ang: deg(opts.ang || DOOR_AUTO.openDeg), base: leaf.rotation.y,
      openRate: opts.openRate || DOOR_AUTO.openRate, closeRate: opts.closeRate || DOOR_AUTO.closeRate, gate: !!opts.gate, tag: opts.tag || '' };
    if (d.gate){ d.openRate = 3.6; d.closeRate = 3.2; d.r = 0.55; d.heavy = true; d.noAutoClose = true; d.gateLen = opts.len || 0.8; GATE.doors.push(d); }   // v3.6 (#17) · v3.8 (#81/#99) · 2026-12-26: 시원한 개폐(0.3초) · 자동 닫힘 OFF(열림/닫힘 유지)
    if (opts.dir) d.dir = opts.dir;
    DOORS.push(d);
    return d;
  }
  function updateDoors(dt){
    if (!DOORS.length || !S.human) return;
    var H = S.human.root.position, D = S.dog ? S.dog.root.position : null;
    var _gOpen = 0;
    for (var i = 0; i < DOORS.length; i++){
      var d = DOORS[i];
      if (d.gate && d.cur > _gOpen) _gOpen = d.cur;
      if (!d.ready){
        d.root.updateWorldMatrix(true, false);
        _doorV.setFromMatrixPosition(d.root.matrixWorld);
        d.hx = _doorV.x; d.hz = _doorV.z; d.ready = true;
      }
      if (d.gate){
        // v4.16 (19번 · 동물의 숲 정석): 관통 절대 금지 — 바깥쪽 ~107° 활짝 개방 '고정' (여닫기·스프링 흔들림 0) + 문짝 실제 충돌 ON
        d.ang = deg(107); d.target = 1; d.cur = 1; d.nudge = 0;
        var _gWant = d.base + d.dir * d.ang;
        if (d.leaf && Math.abs(d.leaf.rotation.y - _gWant) > 0.0005) d.leaf.rotation.y = _gWant;
        continue;
      }
      // v4.20 (87번): 산책/에스코트 때는 데려갈 아이의 방 문 + 실제 이동 경로 문만 연다 (창고 문·다른 방 문 닫힘 유지)
      if (typeof v4DoorAllowed === 'function' && !v4DoorAllowed(d)){
        if (d.target) d.target = 0;
        if (d.cur !== 0){
          d.cur += (0 - d.cur) * Math.min(1, dt * (d.closeRate || DOOR_AUTO.closeRate));
          if (d.cur < 0.004) d.cur = 0;
          d.leaf.rotation.y = d.base + d.dir * d.cur * d.ang;
        }
        continue;
      }
      var dh = Math.hypot(H.x - d.hx, H.z - d.hz);
      var dd = D ? Math.hypot(D.x - d.hx, D.z - d.hz) : 1e9;
      var dm = dh <= dd ? dh : dd;
      var forced = typeof v4DoorForced === 'function' && v4DoorForced(d);
      var near = forced || (d.target ? (dm <= d.r + (d.closePad != null ? d.closePad : DOOR_AUTO.closePad)) : (dm <= d.r));
      if (near && !d.target){
        d.target = 1;
        if (d.autoDir && !forced){   // 멀리서 여는 문은 마지막 방향(기본 = 안쪽) 그대로
          _doorV.set(0, 0, 1).applyQuaternion(d.root.getWorldQuaternion(_doorQ));
          var px = dh <= dd ? H.x : D.x, pz = dh <= dd ? H.z : D.z;
          var side = (px - d.hx) * _doorV.x + (pz - d.hz) * _doorV.z;
          d.dir = side > 0 ? 1 : -1;
        }
      } else if (!near && d.target){
        d.target = 0;
      }
      if (d.cur !== d.target){
        d.cur += (d.target - d.cur) * Math.min(1, dt * (d.target ? (d.openRate || DOOR_AUTO.openRate) : (d.closeRate || DOOR_AUTO.closeRate)));
        if (Math.abs(d.target - d.cur) < 0.004) d.cur = d.target;
        d.leaf.rotation.y = d.base + d.dir * d.cur * d.ang;
      }
    }
    if (DOORS.length) GATE.open = _gOpen;
    GATE.pass = true;   // v4 (#118): 정문 통과 판정 없음 — 항상 통과
  }
  function addMeshDoor(parent, x, y0, z, ry, w, h, opts){
    opts = opts || {};
    var g = new THREE.Group();
    g.position.set(x, y0, z);
    g.rotation.y = ry || 0;
    parent.add(g);
    var fm = M(opts.frame || PAL.frame), rm = M(opts.rail || PAL.rail);
    var gm = meshFenceMat(opts.mesh || PAL.mesh, opts.hi || PAL.meshHi);
    // 문틀 (초록) — 제자리 고정
    put(g, rboxGeo(0.032, h + 0.03, 0.04, 0.01), fm, -(w / 2 + 0.016), 0, 0, 0, false, false);
    put(g, rboxGeo(0.032, h + 0.03, 0.04, 0.01), fm, (w / 2 + 0.016), 0, 0, 0, false, false);
    put(g, rboxGeo(w + 0.064, 0.032, 0.04, 0.01), fm, 0, h + 0.008, 0, 0, false, false);
    // 문짝 (메시 + 상·하·중 레일) — 경첩(x=-w/2) 기준으로 회전하는 leaf 그룹
    var leaf = new THREE.Group();
    leaf.position.set(-w / 2, 0, 0);
    g.add(leaf);
    var ox = w / 2;
    put(leaf, rboxGeo(w, 0.03, 0.03, 0.009), rm, ox, 0.012, 0.012, 0, false, false);
    put(leaf, rboxGeo(w, 0.03, 0.03, 0.009), rm, ox, h - 0.018, 0.012, 0, false, false);
    put(leaf, rboxGeo(0.026, h - 0.03, 0.03, 0.009), rm, ox - (w / 2 - 0.013), 0.012, 0.012, 0, false, false);
    put(leaf, rboxGeo(0.026, h - 0.03, 0.03, 0.009), rm, ox + (w / 2 - 0.013), 0.012, 0.012, 0, false, false);
    addMeshPanel(leaf, ox, 0.042, 0.012, w - 0.05, h - 0.06, 0, gm, 0.085);
    // 손잡이
    put(leaf, new THREE.SphereGeometry(0.014, 8, 6), M(opts.knob || '#e8c572', { roughness: 0.4, metalness: 0.25 }), ox + w * 0.30, h * 0.46, 0.03, 0, false, false);
    registerAutoDoor(g, leaf, opts);
    return g;
  }
  function buildKennelCellV2(c, opts){
    // 샌드위치 판넬 + 초록 메쉬 펜스 견사 1칸 (실측 프레임)
    opts = opts || {};
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    var w = wl(c.w), d = wl(c.d);
    var H = opts.h || KEN.H;
    var pm = panelMat();
    var frameMat = M(PAL.frame), railMat = M(PAL.rail);
    var gridMat = meshFenceMat(PAL.mesh, PAL.meshHi);
    var lowH = 0.28;                              // 낮은 판넬 하단 (펜스 0.85 의 1/3)
    var meshH = H - lowH;
    var th = 0.035;
    var top = (c.id || '').indexOf('-T') >= 0;
    // floor
    put(g, rboxGeo(w - 0.02, 0.05, d - 0.02, 0.015), M(PAL.floor), 0, 0, 0);
    // corner posts (green)
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, new THREE.BoxGeometry(0.032, H + 0.01, 0.032), frameMat, s[0] * (w / 2 - 0.025), 0.05, s[1] * (d / 2 - 0.025), 0, true, false);
    });
    // top rails (green)
    put(g, rboxGeo(w, 0.028, 0.028, 0.009), railMat, 0, H + 0.02, -(d / 2 - 0.025));
    put(g, rboxGeo(w, 0.028, 0.028, 0.009), railMat, 0, H + 0.02, (d / 2 - 0.025));
    put(g, rboxGeo(0.028, 0.028, d, 0.009), railMat, -(w / 2 - 0.025), H + 0.02, 0);
    put(g, rboxGeo(0.028, 0.028, d, 0.009), railMat, (w / 2 - 0.025), H + 0.02, 0);

    var backZ = (top ? -1 : 1) * (d / 2 - 0.025);
    var frontZ = -backZ;
    // back wall: sandwich panel lower + green mesh upper
    put(g, rboxGeo(w - 0.04, lowH, th, 0.01), pm, 0, 0.05, backZ);
    wallMeshX(g, backZ, -w / 2 + 0.03, w / 2 - 0.03, 0.05 + lowH, meshH, gridMat, 0.105);
    // corridor-side front: green frame + mesh + green door
    put(g, rboxGeo(w - 0.04, 0.075, th, 0.01), pm, 0, 0.05, frontZ);
    wallMeshX(g, frontZ, -w / 2 + 0.03, w / 2 - 0.03, 0.125, H - 0.085, gridMat, 0.105);
    if (!opts.noDoor) {
      // 복도 쪽 앞면 가운데: 초록 메시 펜스 문 (견사 칸 문은 전부 메시 문)
      var dw = Math.min(0.26, w * 0.48), dh = H - 0.12;
      addMeshDoor(g, 0, 0.10, frontZ + (top ? 0.018 : -0.018), top ? 0 : Math.PI, dw, dh, { tag: 'kennel:' + (c.id || '') });
    }
    // side partitions: panel lower + mesh upper
    [-1, 1].forEach(function(s){
      var x = s * (w / 2 - 0.025);
      put(g, rboxGeo(th, lowH, d - 0.04, 0.01), pm, x, 0.05, 0);
      wallMeshZ(g, x, -d / 2 + 0.03, d / 2 - 0.03, 0.05 + lowH, meshH, gridMat, 0.105);
    });
    g.userData.ken = { id: c.id, d: d, front: frontZ };   // 5차 패치: 견사 시점에서 앞 펜스만 옅게
    S.scene.add(g);
    S.objects.cages.push(g);
    return g;
  }
  function buildExtKennelCell(c, opts){
    // 외부 견사(간이견사 1·2 / 외부 2·3칸) — 검은 메시 펜스 칸 (낮은 흰 커브 + 메시 4면) · 문은 칸마다 지정 벽면에
    opts = opts || {};
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    var w = wl(c.w), d = wl(c.d);
    var H = opts.h || EXT_H;                      // 0.85 wu (24 px) — 도면 실측 펜스 높이
    var curb = 0.12;                              // 낮은 흰 커브 (도면 비례)
    var meshCol = '#6f7d8c', frameCol = '#5f6c7a';
    var gridMat = meshFenceMat(meshCol, '#9fb0c0');
    var postGeo = new THREE.BoxGeometry(0.036, H, 0.036);
    var postMat = M(frameCol);
    put(g, rboxGeo(w - 0.02, 0.05, d - 0.02, 0.015), M('#f3f1ea'), 0, 0, 0);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, postGeo, postMat, s[0] * (w / 2 - 0.03), 0, s[1] * (d / 2 - 0.03));
    });
    put(g, rboxGeo(w, 0.03, 0.03, 0.008), postMat, 0, H - 0.03, -(d / 2 - 0.03));
    put(g, rboxGeo(w, 0.03, 0.03, 0.008), postMat, 0, H - 0.03, (d / 2 - 0.03));
    put(g, rboxGeo(0.03, 0.03, d, 0.008), postMat, -(w / 2 - 0.03), H - 0.03, 0);
    put(g, rboxGeo(0.03, 0.03, d, 0.008), postMat, (w / 2 - 0.03), H - 0.03, 0);
    // 낮은 흰 커브 + 메시 4면
    put(g, rboxGeo(w - 0.06, curb, 0.026, 0.008), M('#eef0ec'), 0, 0.05, -(d / 2 - 0.03));
    put(g, rboxGeo(w - 0.06, curb, 0.026, 0.008), M('#eef0ec'), 0, 0.05, (d / 2 - 0.03));
    put(g, rboxGeo(0.026, curb, d - 0.06, 0.008), M('#eef0ec'), -(w / 2 - 0.03), 0.05, 0);
    put(g, rboxGeo(0.026, curb, d - 0.06, 0.008), M('#eef0ec'), (w / 2 - 0.03), 0.05, 0);
    addMeshPanel(g, 0, 0.05 + curb, -(d / 2 - 0.03), w - 0.06, H - curb - 0.08, 0, gridMat, 0.1);
    addMeshPanel(g, 0, 0.05 + curb, (d / 2 - 0.03), w - 0.06, H - curb - 0.08, 0, gridMat, 0.1);
    addMeshPanel(g, -(w / 2 - 0.03), 0.05 + curb, 0, d - 0.06, H - curb - 0.08, Math.PI / 2, gridMat, 0.1);
    addMeshPanel(g, (w / 2 - 0.03), 0.05 + curb, 0, d - 0.06, H - curb - 0.08, Math.PI / 2, gridMat, 0.1);
    // 검정(진한) 메시 펜스 문 — 닫힌 상태 (벽면: 'n' 북쪽 -v / 'w' 서쪽(운동장 쪽) -u)
    var door = opts.door || { wall: 'n', pos: 0, w: Math.min(0.30, w * 0.5) };
    var dh = H - 0.13, dw = door.w;
    var dopt = { frame: '#3e4856', rail: '#48535f', mesh: '#3f4a58', hi: '#8ea0b4', knob: '#c9ced4', tag: 'kennel:' + (c.id || '') };
    if (door.wall === 'w') {
      addMeshDoor(g, -(w / 2 - 0.03) - 0.012, 0.115, door.pos, -Math.PI / 2, dw, dh, dopt);
    } else {
      addMeshDoor(g, door.pos, 0.115, -(d / 2 - 0.03) - 0.016, Math.PI, dw, dh, dopt);
    }
    S.scene.add(g);
    S.objects.cages.push(g);
    return g;
  }
  function buildCorridor(c){
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    put(g, rboxGeo(wl(c.w), 0.04, wl(c.d), 0.02), M(PAL.corridor), 0, 0.012, 0, 0, false, true);
    S.scene.add(g);
  }
  // 창고 (샌드위치 판넬 4면 + 나무 문) — 도면 문 방향: 사료창고·wh-r1 남쪽(+V), wh-l1·wh-l2 복도(+V/−V)
  function buildWarehouseRoom(x, z, w, d, ry, doorSide){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    var H = WH_H, th = 0.055;                    // 1.16 wu (31 px) 판넬 방 — v2.5 도면 실측
    var pm = panelMat();
    put(g, rboxGeo(w + 0.02, 0.05, d + 0.02, 0.02), M(PAL.slab), 0, 0, 0);
    var dw = Math.min(0.42, w * 0.66), dh = DOOR_WH;
    // doorSide: '+z' | '-z' | '+x' | '-x'
    var holesX = [], holesZ = [];
    if (doorSide === '+z' || doorSide === '-z') holesX.push({ x: 0, hw: dw / 2 + 0.02, h: dh + 0.04 });
    if (doorSide === '+x' || doorSide === '-x') holesZ.push({ z: 0, hw: dw / 2 + 0.02, h: dh + 0.04 });
    wallX(g, -(d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, doorSide === '-z' ? holesX : []);
    wallX(g, (d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, doorSide === '+z' ? holesX : []);
    wallZ(g, -(w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, doorSide === '-x' ? holesZ : []);
    wallZ(g, (w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, doorSide === '+x' ? holesZ : []);
    if (doorSide === '+z') addDoor(g, 0, 0.05, d / 2 - th / 2, 0, dw, dh, { tag: 'wh' });
    if (doorSide === '-z') addDoor(g, 0, 0.05, -(d / 2 - th / 2), Math.PI, dw, dh, { tag: 'wh' });
    if (doorSide === '+x') addDoor(g, w / 2 - th / 2, 0.05, 0, Math.PI / 2, dw, dh, { tag: 'wh' });
    if (doorSide === '-x') addDoor(g, -(w / 2 - th / 2), 0.05, 0, -Math.PI / 2, dw, dh, { tag: 'wh' });
    S.scene.add(g);
    return g;
  }
  // 큰 방 (우측견사 맨 아래 오른쪽 R-B11 + R-B12) — 4면 샌드위치 판넬 + 가운데 검은 메쉬 펜스 1겹(+문)
  //   v2.1: 검은 메시 문을 북쪽 벽면 쪽으로 치우침 (실측 kUV v 0.26..0.50 → local z −0.30..−0.05, 중심 z −0.14)
  function buildBigRoom(x, z, w, d, ry){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    var H = BIGROOM_H, th = 0.06;                // 1.20 wu (34 px) 판넬 방 — v2.5 도면 실측
    var pm = panelMat();
    put(g, rboxGeo(w + 0.03, 0.05, d + 0.03, 0.02), M(PAL.floor), 0, 0, 0);
    var dw = 0.44, dh = DOOR_WH;
    // north wall (-Z): 서쪽 절반(R-B11)에만 나무 문 1개 — 끝방(R-B12)은 창고 쪽 문 없음(검은 메시 펜스 문으로 출입)
    var holes = [{ x: -w / 4, hw: dw / 2 + 0.02, h: dh + 0.04 }];
    wallX(g, -(d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, holes);       // north
    // v3.2: 남쪽 외벽에 빨간 단창 개구부 (동쪽 절반 R-B12 중앙 x=w/4 · 창턱 0.39 · 높이 0.36)
    wallX(g, (d / 2 - th / 2), -w / 2, w / 2, 0.05, H, th, pm, [{ x: w / 4, hw: 0.20, yb: 0.39, h: 0.36 }]);   // south
    wallZ(g, -(w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, []);           // west
    wallZ(g, (w / 2 - th / 2), -d / 2, d / 2, 0.05, H, th, pm, []);            // east
    addDoor(g, -w / 4, 0.05, -(d / 2 - th / 2), Math.PI, dw, dh, { tag: 'room:R-B11' });
    g.userData.ken = { id: 'R-B11', d: d, front: -(d / 2 - th / 2) };
    // middle divider: black mesh fence 1겹 (+ 검은 메시 문 — 북쪽 벽면 쪽 치우친 위치)
    var blk = meshFenceMat(PAL.blackMesh, '#5a6377');
    var fH = KEN_H, fTh = 0.035;
    var fMat = M(PAL.blackFrame);
    var fz0 = -(d / 2 - th), fz1 = (d / 2 - th);
    var fDoorW = 0.34, fDoorH = DOOR_MESH, zc = -0.14;
    put(g, rboxGeo(fTh, 0.05, fz1 - fz0, 0.012), fMat, 0, 0.05, 0);
    wallMeshZ(g, 0, fz0, zc - fDoorW / 2, 0.10, fH - 0.05, blk, 0.095);
    wallMeshZ(g, 0, zc + fDoorW / 2, fz1, 0.10, fH - 0.05, blk, 0.095);
    wallMeshZ(g, 0, zc - fDoorW / 2, zc + fDoorW / 2, 0.05 + fDoorH + 0.035, fH - 0.05 - fDoorH - 0.035, blk, 0.095);
    // door frame (black)
    [-1, 1].forEach(function(s){
      put(g, rboxGeo(0.034, fDoorH + 0.02, 0.034, 0.008), fMat, 0, 0.07, zc + s * (fDoorW / 2));
    });
    put(g, rboxGeo(0.034, 0.034, fDoorW + 0.04, 0.008), fMat, 0, 0.07 + fDoorH, zc);
    // door leaf (slightly ajar)
    var dg = new THREE.Group();
    dg.position.set(0, 0.07, zc - fDoorW / 2 + 0.02);
    dg.rotation.y = deg(-24);
    addMeshPanel(dg, fDoorW / 2, 0, 0, fDoorW - 0.04, fDoorH - 0.03, 0, blk, 0.095);
    put(dg, rboxGeo(fDoorW, 0.03, 0.03, 0.008), fMat, fDoorW / 2, fDoorH - 0.03, 0);
    put(dg, rboxGeo(fDoorW, 0.03, 0.03, 0.008), fMat, fDoorW / 2, 0, 0);
    g.add(dg);
    registerAutoDoor(g, dg, { autoDir: false, dir: -1, ang: 61, r: 0.70 });   // 2026-12-25: 큰 방 칸막이 메시 문도 자동문 (닫힘 −24° → −85°)
    // v3.2 (창문 도면 2a5c5d34 · 빨간 6): 맨 오른쪽 방(R-B12 = 동쪽 절반 x 0..w/2) 남쪽 외벽에 하얀 샤시 + 투명 유리 단창 1개
    var wRed = 0.40, hRed = 0.36;
    var winG = makeWindowUnit(wRed, hRed, 1);
    winG.position.set(w / 4, 0.05 + 0.39, (d / 2 - th / 2));
    g.add(winG);
    S.objects.windows.push(winG);
    S.scene.add(g);
    S.objects.rooms.push(g);
    return g;
  }
  function buildSinkArea(x, z, w, d, ry){
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    // 바닥 슬래브만 (4면 벽 없음)
    put(g, rboxGeo(w + 0.02, 0.05, d + 0.02, 0.02), M(PAL.slab), 0, 0, 0, 0, false, true);
    // ── v3.0 (2026-12-24 item2 · 도안 downloads/diagram_sink_exact.png): 싱크대 구역 판넬 벽 '딱 2개'만 추가 ──
    //   기존 오른쪽 초록색 메쉬 문(d1, u=0.21)·싱크대·수전·검은 아치·다른 벽·견사는 절대 무변경.
    //   ① 앞쪽(남쪽 +Z, 카운터 바로 뒤) 낮은 베이지 샌드위치 판넬 1개 — 왼쪽 옆 견사(L-B14) 저판과 같은 높이 0.28·두께 0.035·같은 panelMat(세로 줄무늬)
    //   ② 오른쪽(동쪽 +X) 칸막이 통 베이지 판넬 벽 1개 — 뒤 사료창고 판넬 벽과 같은 높이 WH_H(1.15 wu)·두께 0.055·같은 panelMat
    (function(){
      var pm = panelMat();
      var thTall = 0.055, thLow = 0.035, lowH = 0.28;
      wallZ(g, w / 2 - thTall / 2, -d / 2, d / 2, 0.05, WH_H, thTall, pm, []);          // ② 오른쪽 통 판넬 벽
      wallX(g, d / 2 - thLow / 2, -w / 2, w / 2, 0.05, lowH, thLow, pm, []);            // ① 앞쪽 낮은 판넬
    })();
    // ---- 싱크대 기구 (v2.1 백업 그대로, 판넬·간판 제외) ----
    var steel = M('#cdd3d8', { roughness: 0.35, metalness: 0.55 });
    var steelD = M('#aab2b9', { roughness: 0.4, metalness: 0.5 });
    var counterW = w - 0.14, counterD = 0.30;
    // v2.6 (2026-12-24 사용자): 싱크대는 구역 아래쪽(남쪽 +Z = 남쪽 비닐하우스 벽 쪽)에 바짝 붙여 배치.
    //   사람은 사료창고 쪽(북쪽 −Z)에 서서 남쪽(+Z)을 보고 설거지 — 수전·조작부는 북쪽(사람 쪽)을 향한다.
    var cz = d / 2 - counterD / 2 - 0.02;  // 카운터 뒤쪽(남쪽) 등선을 슬래브 남쪽 끝에 가깝게
    // legs
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, new THREE.BoxGeometry(0.03, 0.26, 0.03), steelD, s[0] * (counterW / 2 - 0.03), 0.05 + 0.13, cz + s[1] * (counterD / 2 - 0.03));
    });
    // counter top
    put(g, rboxGeo(counterW, 0.05, counterD, 0.015), steel, 0, 0.31, cz);
    // twin basin
    [-0.27, 0.27].forEach(function(bx){
      put(g, rboxGeo(0.36, 0.012, 0.21, 0.008), M('#eef2f5', { roughness: 0.25, metalness: 0.5 }), bx * counterW, 0.356, cz);
      put(g, rboxGeo(0.30, 0.006, 0.16, 0.006), M('#b7c0c8', { roughness: 0.3, metalness: 0.5 }), bx * counterW, 0.362, cz);
    });
    // faucet — 남쪽(등받이) 쪽에 세우고 거위목 꼭지가 북쪽(사람 쪽)으로 넘어와 싱크볼 위로 떨어진다
    var fz = cz + counterD / 2 - 0.05;
    put(g, new THREE.CylinderGeometry(0.014, 0.016, 0.24, 10), steelD, 0, 0.335 + 0.12, fz);
    var spout = new THREE.TorusGeometry(0.075, 0.013, 8, 20, Math.PI);
    var sm = put(g, spout, steelD, 0, 0.575, fz - 0.075, 0, false, false);
    sm.rotation.set(0, -Math.PI / 2, 0);
    put(g, new THREE.CylinderGeometry(0.013, 0.013, 0.07, 8), steelD, 0, 0.54, fz - 0.15);
    // dish rack & soap on the counter
    put(g, rboxGeo(0.20, 0.03, 0.14, 0.01), M('#dfe6ea', { roughness: 0.5 }), -counterW / 2 + 0.14, 0.36, cz + 0.03);
    put(g, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8), M('#f2b6c1', { roughness: 0.7 }), counterW / 2 - 0.10, 0.36, cz - 0.05);
    S.scene.add(g);
    S.objects.sheds.push(g);
    S.objects.sink = g;
    return g;
  }
  // ── v2.7 아치 단면 (실제 보호소 사진 9580·9576 실측) ───────────────────────────
  //   수직 다리: v=±a, y=0..K  →  슈퍼타원 아치: |v/a|^p + |(y-K)/b|^p = 1 (p=1.5, b=0.90a)
  //   phi 0..π : v=-a → 아치 정점(y=K+b) → v=+a
  function archProfilePts(a, K, b, p, seg){
    seg = seg || 72;
    var pts = [];
    pts.push([-a, 0]);
    pts.push([-a, K]);
    for (var i = 1; i < seg; i++){
      var phi = Math.PI * i / seg;
      var c = Math.cos(phi), s = Math.sin(phi);
      var v = -a * (c >= 0 ? 1 : -1) * Math.pow(Math.abs(c), 2 / p);
      var y = K + b * Math.pow(Math.abs(s), 2 / p);
      pts.push([v, y]);
    }
    pts.push([a, K]);
    pts.push([a, 0]);
    return pts;
  }
  // 통짜 비닐 지붕 — (다리 + 슈퍼타원 아치) 단면을 u 방향으로 압출한 열린 곡면 (u0..u1)
  function hoopRoofGeo(a, K, b, p, u0, u1, seg){
    var pts = archProfilePts(a, K, b, p, seg);
    var pos = [], idx = [], n = pts.length;
    for (var i = 0; i < n; i++){
      pos.push(u0, pts[i][1], pts[i][0], u1, pts[i][1], pts[i][0]);
      if (i < n - 1){ var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  // 아치 파이프 중심선 — 왼쪽 다리 → 슈퍼타원 아치 → 오른쪽 다리 (x=0, y=높이, z=v)
  function makeArchCurve(a, K, b, p){
    var path = new THREE.CurvePath();
    path.add(new THREE.LineCurve3(new THREE.Vector3(0, 0, -a), new THREE.Vector3(0, K, -a)));
    class ArchTop extends THREE.Curve {
      getPoint(t, target){
        target = target || new THREE.Vector3();
        var phi = Math.PI * t;
        var c = Math.cos(phi), s = Math.sin(phi);
        var v = -a * (c >= 0 ? 1 : -1) * Math.pow(Math.abs(c), 2 / p);
        var y = K + b * Math.pow(Math.abs(s), 2 / p);
        return target.set(0, y, v);
      }
    }
    path.add(new ArchTop());
    path.add(new THREE.LineCurve3(new THREE.Vector3(0, K, a), new THREE.Vector3(0, 0, a)));
    return path;
  }
  // 공통 비닐하우스 골조 — v2.7: 실제 사진 실측 단면(수직 다리 + 슈퍼타원 아치 p=1.5, b=0.90a).
  //   무릎벽(샌드위치 판넬) 없음 — 아치 다리가 지면(gl)에서 시작, 통짜 반투명 비닐 지붕 + 짙은 회색 아치 프레임.
  //   아치 위치(archU)·개수·폭(HV)은 실측 그대로. opts: { HV, archU:[u...], gl, p, K, b }
  function buildHoopShell(parent, o){
    var HV = o.HV, gl = (o.gl != null ? o.gl : 0.05);
    var P = (o.p != null ? o.p : GH_ARCH_P);
    var K = (o.K != null ? o.K : (GH_ARCH_BASE + GH_ARCH_LEGK * HV - gl));   // 수직 다리(스프링) 로컬 높이
    var b = (o.b != null ? o.b : GH_ARCH_BRATIO * HV);                        // 아치 높이
    var uArr = o.archU || [];
    var uMin = Math.min.apply(null, uArr), uMax = Math.max.apply(null, uArr);
    // 통짜 배럴 비닐 지붕 (은은한 반투명 — 내부 메시 펜스·칸이 비쳐 보이게)
    var roofGeo = hoopRoofGeo(HV + 0.02, K, b, P, uMin - 0.05, uMax + 0.05, 72);
    roofGeo.translate(0, gl, 0);
    var roof = new THREE.Mesh(roofGeo, vinylRoofMat(GH_ROOF_OPACITY));
    roof.renderOrder = 3; roof.castShadow = false; roof.receiveShadow = false;
    parent.add(roof);
    // v3.5 (2026-12-25 지시): 비닐하우스(좌/우 견사동·사무실동) 지붕 위 겨울 눈 전면 제거 —
    //   투명 비닐 너머로 보여야 하는 지붕이라 불투명한 곳(사무실·창고·바닥·나무)에만 눈을 남긴다.
    // 아치 프레임 — 다리 + 아치 파이프(반지름 0.024)
    var archCurve = makeArchCurve(HV + 0.022, K, b, P);
    var archGeo = new THREE.TubeGeometry(archCurve, 120, 0.024, 6, false);
    uArr.forEach(function(hx){
      var v52am = put(parent, archGeo, M(PAL.arch), hx, gl, 0, 0, false, false);
      if (typeof V52ARCH !== 'undefined') V52ARCH.push({ mesh: v52am, x: hx, parent: parent });   // v52: 방 안을 지나는 아치 파이프 페이드용
    });
  }
  function buildKennels(layout){
    initKennelBlock(layout);
    // ---------- 통짜 비닐하우스 1동 (좌+우 견사 전체 · 싱크대까지 한 지붕) ----------
    var blk = groupAt(S.scene, wx(KB.cx), wz(KB.cy), -KB.ang);
    var HU = KB.halfU, HV = KB.halfV;
    // floor slab
    put(blk, rboxGeo(HU * 2 + 0.06, 0.045, HV * 2 + 0.06, 0.03), M(PAL.slab), 0, 0.006, 0, 0, false, true);
    // 비닐하우스 껍데기 (v2.4: 무릎벽 없음 · 지면 아치 6개 + 통짜 반투명 비닐 지붕 — map_3d_v23 실측 그대로)
    buildHoopShell(blk, { HV: HV, archU: KENNEL_ARCH_U });   // v2.7: 실사 실측 단면(다리 + 아치 p=1.5, 정점 2.24 wu)
    try { v37AddWingBulbs(blk, HV, KENNEL_ARCH_U, 'k'); } catch (eBulbK) {}   // v3.8 (#96): 견사동 양 끝 꼭지점 전구 2개

    // ---------- 복도 초록 메시 펜스 문 8개 (실측 kUV 위치) ----------
    //   d5 좌 복도 서쪽 박공 끝 · #4 좌 복도/견사1 경계 · #2 사료창고·싱크대 블록 서쪽 끝
    //   d1 사료창고·싱크대 블록 동쪽 끝 · d2 우 복도 입구(견사 우 1번 앞) · #1 우 복도/12번 경계 · d6 우 복도 동쪽 박공 끝
    //   v3.0 (2026-12-24 item5 · 9670 보라색 표시): 우측 견사동 복도에 빠져 있던 초록 메시 펜스 문 1짝 추가 —
    //     실측 map_3d_v23.webp 에서 복도 가로 막이 문이 찍힌 u=1.205 (d2 실측 0.688 ↔ 코드 0.684 보정 → 1.204 = R-T1/R-T2 방 경계),
    //     크기 0.34 × DOOR_CORR(1.00) · 방향(−π/2) 은 d2 와 동일. 다른 복도 문 7개·다른 건 무변경.
    //   9차 ⑧: 쪽 태그 — 중앙 통로 입구(V49_MID_X → u≈0.41)를 경계로 왼쪽 4짝 = corr:L · 오른쪽 4짝 = corr:R
    //     (사료창고·싱크대 블록 양끝 −0.42 · 0.21 은 중앙 입구에서 '왼쪽으로 갈 때만' 지나는 문이라 L)
    var uMidIn = kUV(V49_MID_X * CO.ws + CO.cx, KB.cy)[0];
    [[-7.733, -Math.PI / 2], [-7.02, -Math.PI / 2], [-0.42, -Math.PI / 2], [0.21, Math.PI / 2], [0.684, -Math.PI / 2], [1.204, -Math.PI / 2], [6.95, Math.PI / 2], [7.733, Math.PI / 2]].forEach(function(cd){
      addMeshDoor(blk, cd[0], 0.05, -0.0135, cd[1], 0.34, DOOR_CORR, { tag: cd[0] < uMidIn ? 'corr:L' : 'corr:R' });   // v2.5: 복도 메시 문 1.00 wu
    });
    // ---------- cells ----------
    var byId = {};
    (layout.cells || []).forEach(function(c){ byId[c.id] = c; });
    var bigA = byId['R-B11'], bigB = byId['R-B12'];
    var skip = { 'R-W': 1, 'R-B11': 1, 'R-B12': 1 };
    (layout.cells || []).forEach(function(c){
      if (c.kind === 'kennel') {
        if (skip[c.id]) return;
        buildKennelCellV2(c);
      } else if (c.kind === 'corridor') {
        buildCorridor(c);
      }
    });
    // R-W 문앞 통로 (창고 ↔ 큰 방 사이 — 오픈 통로)
    if (byId['R-W']) buildCorridor(byId['R-W']);

    // ---------- 큰 방 (R-B11 + R-B12) ----------
    if (bigA && bigB) {
      var uA = kUV(bigA.center[0], bigA.center[1])[0], uB = kUV(bigB.center[0], bigB.center[1])[0];
      var vA = kUV(bigA.center[0], bigA.center[1])[1];
      var uMid = (uA + uB) / 2;
      var wTot = Math.abs(uB - uA) + wl((bigA.w + bigB.w) / 2);
      var pw = kWorld(uMid, vA);
      buildBigRoom(pw[0], pw[1], wTot, wl(bigA.d), -deg(bigA.axisU_deg));
    }

    // ---------- 창고 (extras) + 싱크대 ----------
    (layout.extras || []).forEach(function(x){
      if (x.id === 'v236-wh-sink') {
        buildSinkArea(wx(x.center[0]), wz(x.center[1]), wl(x.w), wl(x.d), -deg(x.axisU_deg));
        return;
      }
      var doorSide = '+z';
      if (x.id === 'v236-wh-l1') doorSide = '+z';
      else if (x.id === 'v236-wh-l2') doorSide = '-z';
      else if (x.id === 'v236-wh-feed') doorSide = '+z';
      else if (x.id === 'v236-wh-r1') doorSide = '+z';
      buildWarehouseRoom(wx(x.center[0]), wz(x.center[1]), wl(x.w), wl(x.d), -deg(x.axisU_deg), doorSide);
    });
  }
  function initGreenhouseWing(layout){
    var vo = layout.outlines.vhOffice;
    var cx = (vo[0][0] + vo[1][0] + vo[2][0] + vo[3][0]) / 4;
    var cy = (vo[0][1] + vo[1][1] + vo[2][1] + vo[3][1]) / 4;
    var ex = [vo[1][0] - vo[0][0], vo[1][1] - vo[0][1]];
    var ey = [vo[3][0] - vo[0][0], vo[3][1] - vo[0][1]];
    var len = Math.hypot(ex[0], ex[1]), wid = Math.hypot(ey[0], ey[1]);
    GW = {
      cx: cx, cy: cy, ang: Math.atan2(ex[1], ex[0]),
      ux: ex[0] / len, uy: ex[1] / len, vx: ey[0] / wid, vy: ey[1] / wid,
      halfU: len / 2 / CO.ws, halfV: wid / 2 / CO.ws
    };
  }
  function gUV(mx, my){
    var dx = mx - GW.cx, dy = my - GW.cy;
    return [ (dx * GW.ux + dy * GW.uy) / CO.ws, (dx * GW.vx + dy * GW.vy) / CO.ws ];
  }
  function gCell(c){ // {u, v, w, d} in greenhouse local world units
    var uv = gUV(c.center[0], c.center[1]);
    return { u: uv[0], v: uv[1], w: wl(c.w), d: wl(c.d) };
  }
  function buildPanelRoom(parent, r, doors){
    // r:{u,v,w,d}  doors:[{side:'n'|'s'|'w'|'e', pos, w, h, holeOnly}]
    var x0 = r.u - r.w / 2, x1 = r.u + r.w / 2, z0 = r.v - r.d / 2, z1 = r.v + r.d / 2;
    var H = r.h || GWH.roomH, th = 0.055;
    var pm = panelMat();
    var v52cutId = r.v52cut || '';
    var v52cutEn = null;   // v52: 카메라 쪽(남쪽 +v) 벽은 방에 들어갔을 때 0.2초 opacity 로 사라진다
    if (v52cutId){ v52cutEn = v52CutMaterial(pm, v52cutId, true); }
    put(parent, rboxGeo(r.w - 0.02, 0.05, r.d - 0.02, 0.015), M(PAL.floor), r.u, 0.006, r.v, 0, false, true);
    var hN = [], hS = [], hW = [], hE = [];
    (doors || []).forEach(function(d){
      var hw = (d.w || GWH.doorW) / 2 + 0.035, h = (d.h || GWH.doorH) + 0.03;
      if (d.side === 's') hS.push({ x: d.pos, hw: hw, h: h });
      if (d.side === 'n') hN.push({ x: d.pos, hw: hw, h: h });
      if (d.side === 'w') hW.push({ z: d.pos, hw: hw, h: h });
      if (d.side === 'e') hE.push({ z: d.pos, hw: hw, h: h });
    });
    // v3.2: 창문 개구부 (벽에 진짜로 뚫어 유리 너머 실내가 보이게) — r.win: [{side, pos, hw, yb, h}]
    (r.win || []).forEach(function(wn){
      var o = { hw: wn.hw, h: wn.h, yb: wn.yb };
      if (wn.side === 's') { o.x = wn.pos; hS.push(o); }
      if (wn.side === 'n') { o.x = wn.pos; hN.push(o); }
      if (wn.side === 'w') { o.z = wn.pos; hW.push(o); }
      if (wn.side === 'e') { o.z = wn.pos; hE.push(o); }
    });
    wallX(parent, z0 + th / 2, x0, x1, 0.05, H, th, pm, hN);          // north (-Z) wall
    var v52nS = parent.children.length;
    wallX(parent, z1 - th / 2, x0, x1, 0.05, H, th, v52cutEn ? v52cutEn.mat : pm, hS);          // south (+Z) wall
    if (v52cutEn){ for (var v52ci = v52nS; v52ci < parent.children.length; v52ci++) v52CutBind(parent.children[v52ci], v52cutEn); }
    wallZ(parent, x0 + th / 2, z0, z1, 0.05, H, th, pm, hW);          // west (-X) wall
    wallZ(parent, x1 - th / 2, z0, z1, 0.05, H, th, pm, hE);          // east (+X) wall
    var dTag = 'room:' + (v52cutId || 'panel');
    (doors || []).forEach(function(d){
      if (d.holeOnly) return;
      var w = d.w || GWH.doorW, h = d.h || GWH.doorH;
      var dO = { tag: dTag };   // v4.20 (87번): 방 문 태그
      // v3.2: d.style 이 있으면 유리문(addGlassDoor) — 문 크기·위치·벽 개구부는 그대로
      if (d.side === 's'){
        var v52dg = d.style ? addGlassDoor(parent, d.pos, 0.05, z1 - th / 2, 0, w, h, d.style, dO) : addDoor(parent, d.pos, 0.05, z1 - th / 2, 0, w, h, dO);
        if (v52cutId) v52CutObject(v52cutId, v52dg);   // 남벽 문(꼬물이방)은 벽과 함께 사라져야 방이 가리지 않는다
      }
      if (d.side === 'n'){ if (d.style) addGlassDoor(parent, d.pos, 0.05, z0 + th / 2, Math.PI, w, h, d.style, dO); else addDoor(parent, d.pos, 0.05, z0 + th / 2, Math.PI, w, h, dO); }
      if (d.side === 'w'){ if (d.style) addGlassDoor(parent, x0 + th / 2, 0.05, d.pos, -Math.PI / 2, w, h, d.style, dO); else addDoor(parent, x0 + th / 2, 0.05, d.pos, -Math.PI / 2, w, h, dO); }
      if (d.side === 'e'){ if (d.style) addGlassDoor(parent, x1 - th / 2, 0.05, d.pos, Math.PI / 2, w, h, d.style, dO); else addDoor(parent, x1 - th / 2, 0.05, d.pos, Math.PI / 2, w, h, dO); }
    });
    // corner posts (protruding slightly)
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(function(p){
      put(parent, rboxGeo(0.075, H + 0.015, 0.075, 0.02), M(PAL.panelD), p[0], 0.05, p[1], 0, false, true);
    });
  }
  // 화장실 칸 (WC stall) — 방 남서쪽 모서리에 붙는 작은 판넬 칸, 북쪽 면 중앙에 개구부
  function buildWcStall(parent, x0, x1, z0, z1, H){
    var th = 0.04, pm = panelMat(), h = H || WC_STALL_H;
    wallZ(parent, x1 - th / 2, z0, z1, 0.05, h, th, pm, []);          // 동쪽 칸막이
    var gapW = 0.16, gx = (x0 + x1) / 2 + 0.02;
    wallX(parent, z0 + th / 2, x0, gx - gapW / 2, 0.05, h, th, pm, []);
    wallX(parent, z0 + th / 2, gx + gapW / 2, x1, 0.05, h, th, pm, []);
    put(parent, rboxGeo(gapW + 0.02, 0.05, th, 0.01), pm, gx, 0.05 + h, z0 + th / 2);
    // 변기 (작은 흰 오브제)
    put(parent, rboxGeo(0.13, 0.20, 0.16, 0.03), M('#fffdf8', { roughness: 0.5 }), (x0 + x1) / 2, 0.05, (z0 + z1) / 2 + 0.04);
    put(parent, rboxGeo(0.15, 0.16, 0.07, 0.02), M('#fffdf8', { roughness: 0.5 }), (x0 + x1) / 2, 0.25, z1 - 0.09);
  }
  // v3.2 (2026-12-24 창문 도면 2a5c5d34 · 주황색 1곳): 사무실동 안쪽 입구 홀(쪼꼬미방–고양이방 사이) 남쪽 벽 앞에 싱크대 1개 추가.
  //   · 기존 사료창고 옆 싱크대(buildSinkArea)와 같은 철제 카운터·쌍 싱크볼·거위목 수전·접시대·비누 — 재질·색감 동일
  //   · 운동장(북쪽, −Z) 방향에서 서서 남쪽(+Z)을 보고 설거지하는 방향: 수전은 남쪽 등받이에 서고 꼭지가 북쪽 사람 쪽으로 넘어온다
  //   · 주황색은 위치 표시일 뿐 — 실제 색은 기존 싱크대와 같은 스테인리스/회백색
  function buildHallSink(parent){
    var g = new THREE.Group();
    g.position.set(-0.937, 0.05, 0.768);   // wing local (u, v): 등받이 판넬이 남쪽 방 경계선 v=0.92 에 맞닿도록
    parent.add(g);
    var steel = M('#cdd3d8', { roughness: 0.35, metalness: 0.55 });
    var steelD = M('#aab2b9', { roughness: 0.4, metalness: 0.5 });
    var counterW = 0.40, counterD = 0.26;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(s){
      put(g, new THREE.BoxGeometry(0.03, 0.26, 0.03), steelD, s[0] * (counterW / 2 - 0.03), 0.13, s[1] * (counterD / 2 - 0.03));
    });
    put(g, rboxGeo(counterW, 0.05, counterD, 0.015), steel, 0, 0.26, 0);                 // 카운터 상판 (y 0.26..0.31)
    [-0.10, 0.10].forEach(function(bx){                                                   // 쌍 싱크볼
      put(g, rboxGeo(0.16, 0.012, 0.18, 0.008), M('#eef2f5', { roughness: 0.25, metalness: 0.5 }), bx, 0.306, 0);
      put(g, rboxGeo(0.13, 0.006, 0.14, 0.006), M('#b7c0c8', { roughness: 0.3, metalness: 0.5 }), bx, 0.312, 0);
    });
    var fz = counterD / 2 - 0.04;                                                          // 수전 밑동 = 남쪽(+Z) 등받이
    put(g, new THREE.CylinderGeometry(0.014, 0.016, 0.24, 10), steelD, 0, 0.285 + 0.12, fz);
    var spout = new THREE.TorusGeometry(0.075, 0.013, 8, 20, Math.PI);
    var sm = put(g, spout, steelD, 0, 0.525, fz - 0.075, 0, false, false);
    sm.rotation.set(0, -Math.PI / 2, 0);
    put(g, new THREE.CylinderGeometry(0.013, 0.013, 0.07, 8), steelD, 0, 0.49, fz - 0.15);
    put(g, rboxGeo(0.16, 0.03, 0.12, 0.01), M('#dfe6ea', { roughness: 0.5 }), -counterW / 2 + 0.11, 0.31, 0.02);   // 접시대
    put(g, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 8), M('#f2b6c1', { roughness: 0.7 }), counterW / 2 - 0.07, 0.31, -0.03);   // 비누
    // 남쪽 낮은 판넬 등받이 0.28 (기존 싱크대 구역의 낮은 판넬과 같은 panelMat)
    put(g, rboxGeo(counterW + 0.02, 0.28, 0.035, 0.008), panelMat(), 0, 0.0, counterD / 2 + 0.022);
    S.objects.hallSink = g;
    return g;
  }
  function buildGreenhouseWing(layout){
    initGreenhouseWing(layout);
    var byId = {};
    (layout.cells || []).forEach(function(c){ byId[c.id] = c; });
    var g = groupAt(S.scene, wx(GW.cx), wz(GW.cy), -GW.ang);
    var HU = GW.halfU, HV = GW.halfV;

    // floor slab
    put(g, rboxGeo(HU * 2 + 0.08, 0.05, HV * 2 + 0.08, 0.03), M(PAL.slab), 0, 0.004, 0, 0, false, true);

    // 껍데기 (v2.4: 무릎벽 없음 · 지면 아치 6개 + 통짜 반투명 비닐 지붕 — map_3d_v23 실측 그대로)
    buildHoopShell(g, { HV: HV, archU: OFFICE_ARCH_U });   // v2.7: 실사 실측 단면(다리 + 아치 p=1.5, 정점 2.20 wu)
    try { v37AddWingBulbs(g, HV, OFFICE_ARCH_U, 'o'); } catch (eBulbO) {}   // v3.8 (#96): 사무실동 양 끝 꼭지점 전구 2개

    // ---------- rooms (2D 벡터 실측) ----------
    //  벽: u=-50(서)·-14(고양이 서)·+10(고양이/사무실)·+36.3(사무실/화장실 칸)·+49.7(동)
    var GL = 0.05;          // 바닥 위 시작
    function dv(mapU){ return mapU / CO.ws; }   // map → world
    // v2.8 (2026-12-24 item2): 문 중앙 정렬 — 각 방의 실측 셀 벽 구간(layout.json cell w/d · gCell) 가로 중앙에 배치
    //   kkomul/jjokomi: 방 벽 u = r.u ± w/2 (실측 1.3398 wu) → 문 중심 u = r.u (이전 -1.90 / -1.945 는 서쪽으로 0.07/0.115 wu 치우침)
    //   cat: 서벽 v = r.v ± d/2 → 문 중심 v = r.v (= 0.0)
    //   office→화장실칸(e) · 화장실칸→동쪽(e): 벽 v = ±0.9201 → 문 중심 v = 0.0 (이전 -0.07)
    //   문 모양·재질(addDoor: 판넬 틀 + 나무 문짝 + 금색 손잡이)은 v2.7 그대로 유지.
    // v3.2 창문 개구부(벽 뚫림): 창턱 0.44(바닥 0.05 위 0.39) · 단창 h 0.36 · 연창 h 0.42
    var WH_YB = 0.39, WH_R = 0.36, WH_P = 0.42;
    if (byId['kkomul']) {
      var r = gCell(byId['kkomul']);
      r.v52cut = 'kkomul';
      r.win = [
        { side: 'n', pos: -1.827, hw: 0.52, yb: WH_YB, h: WH_P },     // 보라 연창 (북벽)
        { side: 's', pos: -2.282, hw: 0.17, yb: WH_YB, h: WH_R },     // 빨간 단창 2개 (복도 벽)
        { side: 's', pos: -1.448, hw: 0.17, yb: WH_YB, h: WH_R }
      ];
      buildPanelRoom(g, r, [{ side: 's', pos: r.u, w: 0.34, h: DOOR_ROOM }]);
    }
    if (byId['jjokomi']) {
      var r2 = gCell(byId['jjokomi']);
      r2.v52cut = 'jjokomi';
      r2.win = [
        { side: 'n', pos: -2.254, hw: 0.17, yb: WH_YB, h: WH_R },     // 빨간 단창 2개 (복도 벽)
        { side: 'n', pos: -1.435, hw: 0.17, yb: WH_YB, h: WH_R },
        { side: 'e', pos: 0.593, hw: 0.17, yb: WH_YB, h: WH_R },      // 빨간 단창 (동벽)
        { side: 's', pos: -1.827, hw: 0.52, yb: WH_YB, h: WH_P }      // 보라 연창 (남벽)
      ];
      buildPanelRoom(g, r2, [{ side: 'n', pos: r2.u, w: 0.34, h: DOOR_ROOM }]);
    }
    if (byId['cat']) {
      var r3 = gCell(byId['cat']);
      r3.v52cut = 'cat';
      r3.win = [
        { side: 'n', pos: -0.096, hw: 0.46, yb: WH_YB, h: WH_P },     // 보라 연창 (북벽)
        { side: 's', pos: -0.096, hw: 0.46, yb: WH_YB, h: WH_P }      // 보라 연창 (남벽)
      ];
      // 고양이방 서벽 문 — 복도 폭(0.487 wu)만큼만 짧게
      // v3.2 (문 번호 v2 · 2번): 테두리만 하얀색 플라스틱 샤시 + 안쪽 전체 통유리 문
      buildPanelRoom(g, r3, [{ side: 'w', pos: r3.v, w: 0.44, h: DOOR_ROOM, style: 'glassSash' }]);
    }
    // 사무실: u +10..+36.3, v -18.4..+18.4
    var officeR = { u: dv(23.15), v: 0, w: dv(26.3), d: dv(36.8), v52cut: 'office' };
    officeR.win = [
      { side: 'n', pos: officeR.u, hw: 0.52, yb: 0.39, h: 0.42 },     // 보라 연창 (북벽)
      { side: 's', pos: officeR.u, hw: 0.52, yb: 0.39, h: 0.42 }      // 보라 연창 (남벽)
    ];
    // v3.2 (문 번호 v2 · 3번): 사무실 → 화장실 칸 문 = 테두리도 없는 완전 통유리(프레임리스) + 최소 손잡이만
    buildPanelRoom(g, officeR, [{ side: 'e', pos: officeR.v, w: 0.34, h: DOOR_WC, style: 'glassFrameless' }]);
    // 화장실 칸: u +36.3..+49.7 — 서벽 칸막이 개구부(문짝은 사무실 쪽) · 동벽 보라색 문(d4) · 바깥 박공 개방 메인 문
    var wcR = { u: dv(43.0), v: 0, w: dv(13.4), d: dv(36.8) };
    // v3.3 (2026-12-24 사용자 스샷 왼쪽 파란 체크): 화장실 칸 동쪽(문 4번) 갈색 문짝 제거 → 문짝 없이 '열린 오픈 통로'로 비워 둔다.
    //   · 벽 개구부(holeOnly 0.50)는 그대로 뚫려 있고, 충돌 경계(gwRect wc 의 gaps e 0.50)도 그대로 → 문 충돌 없음 유지
    buildPanelRoom(g, wcR, [
      { side: 'w', pos: wcR.v, w: 0.34, h: DOOR_WC, holeOnly: true },
      { side: 'e', pos: wcR.v, w: 0.50, h: DOOR_WC, holeOnly: true }
    ]);
    // 화장실 1 칸 (사무실 남서쪽 모서리) · 화장실 2 칸 (화장실 칸 남서쪽 모서리)
    buildWcStall(g, 0.5275, 0.80, 0.64, 0.8925, WC_STALL_H);
    buildWcStall(g, 1.8725, 2.14, 0.58, 0.8925, WC_STALL_H);
    // v2.8 (2026-12-24 item1): 서쪽 복도 입구(① 빨간 표시 구역) — 원래 벽도 문도 없는 '완전히 열린 통로'.
    //   v2.7까지 있던 열린 문짝(comp9, u=-2.43 v=0.035)을 제거해 아무것도 두지 않는다(깨끗이 비움).

    // interior warm lamp
    var pl = new THREE.PointLight(0xffcf94, 0, 5.0, 2.0);
    pl.position.set(0.4, 0.85, 0);   // 방 벽(1.05) 안쪽 천장등
    g.add(pl);
    S.lights['room_office'] = pl;
    regPoint(pl, 'room');            // v3.0(item8): 사무실동 실내등도 밤에 켜지도록 등록(경량 PointLight 1개)

    // corridor floor accent (between kkomul & jjokomi + passage to cat)
    put(g, rboxGeo(1.34, 0.012, 0.487, 0.02), M('#f8f1df'), -1.826, 0.052, 0, 0, false, true);
    buildHallSink(g);   // v3.2: 주황 표시 자리 — 추가 싱크대 1개 (운동장 쪽에서 서서 설거지하는 방향)

    S.objects.rooms.push(g);
    return g;
  }
  function buildSmallStructures(layout){
    (layout.cells || []).forEach(function(c){
      if ((c.kind === 'room' && (c.id === 'gani' || c.id === 'gani2')) || c.kind === 'ext') {
        buildExtKennelCell(c, { door: EXT_DOOR[c.id] });
      }
      if (c.id === 'mungkeu') {
        // v3.1 (2026-12-24 2단계 · V3_NEXT_BATCH ①) 뭉크 집 방향 · 가로세로 원인 고정 —
        //   9618 실제 사진 + 실측 도면(2D/3D 마스터 도면의 초록 사각형 = 뭉크방, layout.json 셀 w(U)·d(V)) 대조:
        //     · 실측 셀: U(가로) 5.684 map = 0.284 wu(0.57 m) · V(세로) 7.848 map = 0.392 wu(0.78 m)
        //       → 긴 변은 V. 도면의 초록 사각형도 긴 변이 V(세로) → 처마·용마루 방향 = '세로(V)'
        //     · 입구는 '운동장 쪽 바라봄' = -V(local -Z) 박공면 (+V 면은 펜스까지 0.27 wu 뿐인 쪽)
        //     · 원인: v2.8 은 박공·용마루를 local X(U) 방향으로 지어 90° 돌아가 있었고(입구도 -X),
        //       긴 변(d)이 지붕 폭이 되어 가로세로가 뒤바뀌어 있었다.
        //   → local X = U(박공 폭 w=0.284) · local Z = V(용마루·처마 길이 d=0.392), 박공면 ±Z, 입구 = -Z, 지붕 경사 = ±X.
        // v3.4 (2026-12-25 · #21) 뭉크(진돗개 흑구)가 들어가기 충분한 크기로 1.7배 확대
        //   · 뒤쪽 벽(+V)은 펜스에 그대로 두고 앞(입구, −V = 운동장 쪽)으로만 커진다 (shift = −V)
        //   · 처마·용마루 방향(Z=V) 유지 · 입구 = −Z 유지
        var MK_SCALE = 1.7;
        var mkA = deg(c.axisU_deg);
        var mkShift = (wl(c.d) * MK_SCALE - wl(c.d)) / 2;   // 중심을 −V 로 mkShift 만큼 (뒷벽 고정)
        var g = new THREE.Group();
        g.position.set(wx(c.center[0]) + Math.sin(mkA) * mkShift, 0, wz(c.center[1]) - Math.cos(mkA) * mkShift);
        g.rotation.y = -deg(c.axisU_deg);          // local X = U, local Z = V
        var w = wl(c.w) * MK_SCALE, d = wl(c.d) * MK_SCALE;   // 0.482 × 0.666 wu (0.96 × 1.33 m)
        var bh = 0.30 * MK_SCALE, rise = 0.235 * MK_SCALE;    // 벽 0.51 + 뾰족 박공 0.40
        var wallMat = greenPlankMat('wall');
        var roofMat = greenPlankMat('roof');
        var trimMat = M('#3f6a3a', { roughness: 0.9, metalness: 0 });

        // ① 회색 플라스틱 팔레트 받침 — 받침 스키드 3줄(세로) + 상판 슬랫 7장
        var palMat = M('#9aa0a3', { roughness: 0.86, metalness: 0 });
        var palD = M('#7f8588', { roughness: 0.86, metalness: 0 });
        [-1, 0, 1].forEach(function(q){ put(g, rboxGeo(0.046, 0.026, d + 0.055, 0.008), palD, q * (w / 2), 0, 0); });
        for (var pi = 0; pi < 7; pi++) {
          var pz = -d / 2 + 0.024 + pi * (d - 0.048) / 6;
          put(g, rboxGeo(w + 0.09, 0.018, 0.038, 0.006), palMat, 0, 0.026, pz);
        }
        var fy = 0.044;                              // 팔레트 상판 위 = 집 바닥

        // ② 초록 목재 가로 널판 벽 4면 + 앞(-Z) 박공면 중앙 사각형 입구
        var thw = 0.02;
        put(g, rboxGeo(w - 0.02, 0.018, d - 0.02, 0.006), M('#6f6a5c'), 0, fy, 0);
        put(g, rboxGeo(w - 0.02, bh, thw, 0.008), wallMat, 0, fy, (d / 2 - thw / 2));                 // 뒤쪽 벽 (+Z, 펜스 쪽)
        put(g, rboxGeo(thw, bh, d - 0.02, 0.008), wallMat, -(w / 2 - thw / 2), fy, 0);                // 옆 벽 (-X)
        put(g, rboxGeo(thw, bh, d - 0.02, 0.008), wallMat, (w / 2 - thw / 2), fy, 0);                 // 옆 벽 (+X)
        var dw = Math.min(0.25, w * 0.50), dh = 0.36;                                                // v3.4 #21: 입구 0.24 × 0.36 wu — 진돗개 몸이 들어가는 폭·높이
        var sideLen = (w - dw) / 2;
        put(g, rboxGeo(sideLen, bh, thw, 0.008), wallMat, -(w + dw) / 4, fy, -(d / 2 - thw / 2));      // 앞벽(-Z) 왼쪽 조각
        put(g, rboxGeo(sideLen, bh, thw, 0.008), wallMat, (w + dw) / 4, fy, -(d / 2 - thw / 2));       // 앞벽(-Z) 오른쪽 조각
        put(g, rboxGeo(dw, bh - dh, thw, 0.008), wallMat, 0, fy + dh, -(d / 2 - thw / 2));            // 입구 상인방
        put(g, rboxGeo(dw - 0.01, dh, 0.012, 0.004), M('#2f2e27', { roughness: 1 }), 0, fy + 0.01, (d / 2 - 0.045)); // 어두운 내부
        put(g, rboxGeo(dw + 0.06, 0.03, 0.05, 0.01), M('#cfc6b0', { roughness: 0.95 }), 0, fy + 0.002, -d / 2 + 0.075); // 입구 앞 깔개

        // ③ 뾰족한 삼각 박공면 (앞 -Z · 뒤 +Z) — 초록 널판 삼각형 (밑변 = 박공 폭 w)
        var gs = new THREE.Shape();
        gs.moveTo(-w / 2 + 0.005, 0); gs.lineTo(w / 2 - 0.005, 0); gs.lineTo(0, rise); gs.closePath();
        var gableMat = new THREE.MeshStandardMaterial({ map: greenPlankMat('wall').map, roughness: 0.94, metalness: 0, side: THREE.DoubleSide });
        [-1, 1].forEach(function(sd){
          var gg = new THREE.ShapeGeometry(gs);
          var gm = new THREE.Mesh(gg, gableMat);
          gm.position.set(0, fy + bh, sd * (d / 2 - thw / 2));
          gm.castShadow = true; gm.receiveShadow = true;
          g.add(gm);
        });

        // ④ 지붕 — 용마루·처마 방향은 Z(V) '세로', 좌우 ±X(U)로 내려가는 뾰족 박공 지붕 (처마 0.045 여유)
        var slopeLen = Math.hypot(w / 2 + 0.045, rise + 0.012);
        var ang = Math.atan2(rise, w / 2 + 0.045);
        [1, -1].forEach(function(sd){
          var sl = put(g, rboxGeo(slopeLen, 0.02, d + 0.085, 0.008), roofMat, sd * (w / 4 + 0.015), fy + bh + rise / 2 - 0.004, 0);
          sl.rotation.z = -sd * ang;
          if (WINTER){   // #9 뭉크 집 지붕 위 눈 판
            var ss = put(g, rboxGeo(slopeLen * 0.92, 0.032, d + 0.06, 0.012), snowMat(), sd * (w / 4 + 0.015), fy + bh + rise / 2 + 0.018, 0, 0, false, false);
            ss.rotation.z = -sd * ang;
          }
        });
        var rd = new THREE.CylinderGeometry(0.02, 0.02, d + 0.10, 10); rd.rotateX(Math.PI / 2);
        put(g, rd, trimMat, 0, fy + bh + rise + 0.004, 0);
        if (WINTER){ var sr = new THREE.CylinderGeometry(0.026, 0.026, d + 0.10, 10); sr.rotateX(Math.PI / 2); put(g, sr, snowMat(), 0, fy + bh + rise + 0.036, 0, 0, false, false); }
        g.userData.mungkeu = { w: w, d: d, bh: bh, rise: rise, dw: dw, dh: dh, scale: MK_SCALE };
        S.scene.add(g);
        S.objects.mungkeu = g;      // v3.4 (#21)
      }
    });
    // 파란 지붕 창고 (둥근 배럴 지붕 — 도면 색감 #a1c8ee)
    if (layout.shed && layout.shed.rect) {
      var sr = layout.shed.rect;
      var sc = {
        center: [sr.cx, sr.cy], w: sr.h, d: sr.w, axisU_deg: sr.angle_deg + 90, label: '창고', id: 'blue-shed'
      };
      buildBlueShed(sc);
    }
  }
  function corrugatedTex(base, dark){
    var o = cvs(128, 128), g = o.g;
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 16; i++) {
      var x = i * 8;
      g.fillStyle = 'rgba(255,252,244,0.55)'; g.fillRect(x, 0, 3, 128);
      g.fillStyle = dark; g.fillRect(x + 4, 0, 3, 128);
      g.fillStyle = 'rgba(120,104,78,0.16)'; g.fillRect(x + 7, 0, 1, 128);
    }
    // container corner posts & top/bottom rails tone
    g.fillStyle = 'rgba(255,250,238,0.5)'; g.fillRect(0, 0, 128, 7); g.fillRect(0, 121, 128, 7);
    return toTex(o.c, true);
  }
  function containerMat(){
    if (!_contMat) _contMat = new THREE.MeshStandardMaterial({ map: corrugatedTex('#ead9b8', 'rgba(186,162,120,0.55)'), roughness: 0.85, metalness: 0.05 });
    return _contMat;
  }
  function containerDoorMat(){
    if (!_contDoorMat) _contDoorMat = new THREE.MeshStandardMaterial({ map: corrugatedTex('#c9ccd0', 'rgba(128,134,142,0.6)'), roughness: 0.6, metalness: 0.35 });
    return _contDoorMat;
  }
  // 파란 지붕 창고 — 베이지색 골진 컨테이너 박스 + 파란 배럴 지붕,
  //   v2.1: 회색 컨테이너 문을 싱크대와 마주 보는 넓은 면(북쪽 = local −Z)의 왼편(기본 시점 기준 왼편 = local −X 끝, u −0.51)에 배치
  function buildBlueShed(c){
    var g = new THREE.Group();
    g.position.set(wx(c.center[0]), 0, wz(c.center[1]));
    g.rotation.y = -deg(c.axisU_deg);
    var w = wl(c.w), d = wl(c.d);         // along U(31.3°) × along V
    var H = SHED_H, rise = SHED_RISE;     // v2.5: 벽 0.55 + 배럴 0.45 = 정점 1.00 wu (2.0 m) — 도면 실루엣
    var cm = containerMat();
    put(g, rboxGeo(w + 0.06, 0.05, d + 0.06, 0.02), M(PAL.slab), 0, 0, 0);
    // container box walls
    // v3.2: 북면(-Z) 벽에 보라 연창 개구부 (x 0.06..0.88 · y 0.05+0.21 .. +0.32) — 회색 문(x −0.75..−0.27)은 그대로
    (function(){
      var zN = -(d / 2 - 0.025), x0w = -(w / 2 - 0.02), x1w = (w / 2 - 0.02);
      // v3.3 (2026-12-24 사용자 스샷 오른쪽 파란 체크): 4짝 창문을 '왼쪽 벽 끝 ~ 오른쪽 회색 문 왼쪽 가장자리' 사이 정중앙으로.
      //   · 바깥(북면)에서 바라본 기준: 왼쪽 벽 끝 = local x +0.88(w/2-0.02) · 회색 문 왼쪽 가장자리 = dx(−0.51)+dw/2(0.24) = −0.27
      //   · 중심 = (0.88 + (−0.27)) / 2 = +0.305 · 창 너비 0.82 → 개구부 x −0.105 .. +0.715 (좌우 여백 0.165 씩 대칭)
      var wx0 = -0.105, wx1 = 0.715, wy0 = 0.21, wy1 = 0.53;   // 벽 바닥(0.05) 기준
      put(g, rboxGeo(wx0 - x0w, H, 0.045, 0.012), cm, (x0w + wx0) / 2, 0.05, zN);
      put(g, rboxGeo(x1w - wx1, H, 0.045, 0.012), cm, (wx1 + x1w) / 2, 0.05, zN);
      put(g, rboxGeo(wx1 - wx0, wy0, 0.045, 0.012), cm, (wx0 + wx1) / 2, 0.05, zN);
      put(g, rboxGeo(wx1 - wx0, H - wy1, 0.045, 0.012), cm, (wx0 + wx1) / 2, 0.05 + wy1, zN);
    })();
    put(g, rboxGeo(w - 0.04, H, 0.045, 0.012), cm, 0, 0.05, (d / 2 - 0.025));
    put(g, rboxGeo(0.045, H, d - 0.05, 0.012), cm, -(w / 2 - 0.025), 0.05, 0);
    put(g, rboxGeo(0.045, H, d - 0.05, 0.012), cm, (w / 2 - 0.025), 0.05, 0);
    // corner posts
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function(q){
      put(g, new THREE.BoxGeometry(0.055, H + 0.02, 0.055), M('#d9c8a6', { roughness: 0.8 }), q[0] * (w / 2 - 0.025), 0.05, q[1] * (d / 2 - 0.025));
    });
    // 회색 컨테이너 문 (−Z 넓은 면, −X 끝 쪽으로 치우침: 중심 x −0.51, 폭 0.48)
    var dw = 0.64, dh = 0.90, dx = -0.51;   // v3.8 (#90): 화장실 문 폭·높이 확장 (사람 0.80 wu + 팔 여유)
    var dm = containerDoorMat();
    put(g, rboxGeo(dw + 0.05, dh + 0.04, 0.03, 0.012), M('#a9adb2', { roughness: 0.55, metalness: 0.3 }), dx, 0.06, -(d / 2 - 0.005), 0, false, false);
    put(g, rboxGeo(dw, dh, 0.036, 0.012), dm, dx, 0.08, -(d / 2 - 0.006), 0, true, true);
    put(g, new THREE.BoxGeometry(0.025, dh * 0.5, 0.022), M('#7f858c', { roughness: 0.5, metalness: 0.4 }), dx + dw / 2 - 0.06, 0.08 + dh * 0.26, -(d / 2 + 0.016));
    put(g, new THREE.BoxGeometry(0.025, dh * 0.5, 0.022), M('#7f858c', { roughness: 0.5, metalness: 0.4 }), dx - dw / 2 + 0.06, 0.08 + dh * 0.26, -(d / 2 + 0.016));
    put(g, new THREE.SphereGeometry(0.022, 8, 6), M('#e8c572', { roughness: 0.4, metalness: 0.25 }), dx + dw / 2 - 0.06, 0.08 + dh * 0.45, -(d / 2 + 0.03));
    // barrel blue roof (along X)
    var R = d / 2 + 0.05, kk = rise / (d / 2 + 0.05);
    var rg = new THREE.CylinderGeometry(R, R, w + 0.12, 36, 1, false, 0, Math.PI);
    rg.rotateZ(Math.PI / 2);
    rg.scale(1, kk, 1);
    rg.translate(0, 0.05 + H, 0);
    var rm = new THREE.Mesh(rg, M(PAL.blueRoof, { roughness: 0.55, metalness: 0.0 }));
    rm.castShadow = true; rm.receiveShadow = true;
    g.add(rm);
    if (WINTER){
      // v3.6 (#29): 네모 반듯한 눈 띠 폐지 → 바닥 눈처럼 구불구불 눌러앉은 눈 덩어리(납작한 타원 블롭 여러 개)가 지붕 능선을 따라 자연스럽게
      var srnd = rng(4242 + Math.round(w * 97));
      var nblob = Math.max(3, Math.round(w / 0.24));
      for (var sb = 0; sb < nblob; sb++){
        var bx = -(w / 2 - 0.10) + (sb + 0.5) / nblob * (w - 0.20) + (srnd() - 0.5) * 0.05;
        var angb = (srnd() - 0.5) * 0.42;
        var rw = 0.075 + srnd() * 0.055, rl = 0.16 + srnd() * 0.10;
        var blob = new THREE.Mesh(_snowGeo || (_snowGeo = new THREE.SphereGeometry(1, 10, 7)), snowMat());
        blob.position.set(bx, 0.05 + H + rise * Math.cos(angb) + 0.008, (d / 2 + 0.05) * Math.sin(angb));
        blob.scale.set(rl, 0.022 + srnd() * 0.012, rw);
        blob.rotation.x = -angb; blob.rotation.y = srnd() * 0.3;
        blob.castShadow = false; blob.receiveShadow = false;
        g.add(blob);
      }
    }
    var ridge = new THREE.CylinderGeometry(0.045, 0.045, w + 0.14, 10); ridge.rotateZ(Math.PI / 2);
    put(g, ridge, M(PAL.blueRidge), 0, 0.05 + H + rise + 0.005, 0);
    for (var i = 0; i < 4; i++) {
      var hx = -(w / 2 - 0.10) + i * (w - 0.2) / 3;
      var hg = new THREE.TorusGeometry(R + 0.005, 0.012, 5, 30, Math.PI);
      hg.rotateY(Math.PI / 2); hg.scale(1, kk, 1);
      put(g, hg, M(PAL.blueRoofD), hx, 0.05 + H, 0, 0, false, false);
    }
    var sh = new THREE.Shape();
    sh.moveTo(-R + 0.05, 0);
    for (var j = 0; j <= 18; j++) { var a2 = Math.PI - j / 18 * Math.PI; sh.lineTo(Math.cos(a2) * (R - 0.05), Math.sin(a2) * rise); }
    sh.lineTo(R - 0.05, 0); sh.closePath();
    [-1, 1].forEach(function(s2){
      var eg = new THREE.ShapeGeometry(sh);
      eg.rotateY(Math.PI / 2);
      var em = new THREE.Mesh(eg, M(PAL.blueRoofD));
      em.position.set(s2 * (w / 2 - 0.02), 0.05 + H, 0);
      g.add(em);
    });
    S.scene.add(g);
    S.objects.sheds.push(g);
    S.objects.blueShed = g;
    return g;
  }
  function polyRect(poly, rotDeg){
    var a = deg(rotDeg), U = [Math.cos(a), Math.sin(a)], V = [-Math.sin(a), Math.cos(a)];
    var cx = 0, cy = 0; poly.forEach(function(p){ cx += p[0]; cy += p[1]; }); cx /= poly.length; cy /= poly.length;
    var u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    poly.forEach(function(p){
      var du = (p[0] - cx) * U[0] + (p[1] - cy) * U[1];
      var dv = (p[0] - cx) * V[0] + (p[1] - cy) * V[1];
      u0 = Math.min(u0, du); u1 = Math.max(u1, du); v0 = Math.min(v0, dv); v1 = Math.max(v1, dv);
    });
    var mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    return {
      center: [cx + U[0] * mu + V[0] * mv, cy + U[1] * mu + V[1] * mv],
      w: u1 - u0, d: v1 - v0, rot: rotDeg
    };
  }
  function buildPlanter(pl){
    var rect = polyRect(pl.poly, pl.rot || 0);
    var w = wl(rect.w), d = wl(rect.d);
    var g = new THREE.Group();
    g.position.set(wx(rect.center[0]), 0, wz(rect.center[1]));
    g.rotation.y = -deg(rect.rot);
    var wood = M(PAL.woodL), tb = 0.035, H = 0.11;
    put(g, rboxGeo(w, H, tb, 0.012), wood, 0, 0.0, d / 2 - tb / 2);
    put(g, rboxGeo(w, H, tb, 0.012), wood, 0, 0.0, -(d / 2 - tb / 2));
    put(g, rboxGeo(tb, H, d - tb * 2, 0.012), wood, w / 2 - tb / 2, 0.0, 0);
    put(g, rboxGeo(tb, H, d - tb * 2, 0.012), wood, -(w / 2 - tb / 2), 0.0, 0);
    put(g, rboxGeo(w - tb * 1.6, 0.07, d - tb * 1.6, 0.02), M('#d8b98e'), 0, 0.015, 0);
    // v3.1 (2026-12-24 2단계): F-01~F-08 은 '빈 밭' — 장식 꽃·새싹을 걷어내고 갈아엎은 흙 고랑만 남긴다 (탭 → 심기/물/수확)
    var furrowMat = M('#c9a677', { roughness: 0.98, metalness: 0 });
    for (var fi = -1; fi <= 1; fi++) {
      put(g, rboxGeo(w - 0.12, 0.022, d * 0.17, 0.02), furrowMat, 0, 0.050, fi * d * 0.27, 0, false, false);
    }
    S.scene.add(g);
    S.objects.sheds.push(g);
  }
  function buildPlanters(layout){
    (layout.gardens || []).forEach(function(pl){
      if (pl.garden === 'F') buildPlanter(pl);
    });
  }
  function snowMat(){ if (!_snowMat){ _snowMat = new THREE.MeshStandardMaterial({ color: '#f8fbff', roughness: 0.96, metalness: 0 }); _snowMat.visible = window.V4SEASON.now() === 'winter'; } return _snowMat; }   // 지붕 눈은 겨울에만
  function snowCap(parent, x, y, z, r, flat){
    if (!WINTER) return null;
    if (!_snowGeo) _snowGeo = new THREE.SphereGeometry(1, 10, 7);
    var m = new THREE.Mesh(_snowGeo, snowMat());
    m.position.set(x, y, z); m.scale.set(r, r * (flat || 0.42), r);
    m.castShadow = false; m.receiveShadow = false;
    parent.add(m);
    return m;
  }
  function v4SeasonApply(name){   // 계절을 바꿔 보는 순간(확인용 버튼 · 달이 바뀐 날)
    if (S.tex && S.tex.ground) v4TexRedraw(S.tex.ground, function(){ return paintGround(L); }, v36ClayOverlay);
    if (_snowMat) _snowMat.visible = name === 'winter';
    v4SeasonWild(); window.V4TODAY.refresh(); if (S.time) applyTime(S.time);
  }
  function v4OutInit(){
    window.V4OUT.init({ ready: function(){ return NAV.ready && !!NAV.reach; }, inner: function(x, z){ return navInner(x, z) && !navSoftAt(x, z) && !(FENCE_POLY && pipW(x, z, FENCE_POLY)); }, fenced: function(x, z){ return !!(FENCE_POLY && pipW(x, z, FENCE_POLY)); },
      gate: function(){ var cx = 0, cz = 0, n = FENCE_POLY.length; FENCE_POLY.forEach(function(p){ cx += p[0] / n; cz += p[1] / n; }); var dx = GATE_MID.x - cx, dz = GATE_MID.z - cz, l = Math.hypot(dx, dz) || 1; return { x: GATE_MID.x + dx / l * 1.3, z: GATE_MID.z + dz / l * 1.3 }; } });
  }
  function v4TodayInit(){
    window.V4TODAY.init({ scene: S.scene, low: V4Q.tier === 'low', pt: 1 / Math.tan(S.camera.fov * Math.PI / 360), fence: L.fence.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }),
      time: function(){ return S.time; }, ready: function(){ return !!(NAV.ready && S.human); }, me: function(){ return S.human && S.human.root.position; }, spot: v4PoopSpotOk,
      walk: function(x, z){ v4GardenRunStop(); return !!startTapWalk(x, z, true); }, toast: function(s, ms){ v4Toast(s, null, ms, 'today'); } });
  }
  function v4SeasonWild(){   // 나비·개구리는 겨울에 쉰다
    var on = window.V4SEASON.now() !== 'winter';
    NATURE.butterflies.forEach(function(b){ b.obj.visible = on; });
    NATURE.critters.forEach(function(c){ if (c.kind === 'frog') c.obj.visible = on; });
  }
  function buildGreens(layout){
    // 12-30: 옛 동그라미 나무(눈 모자) 대신 바깥 들판과 같은 나무 — 도면 자리 13그루에 스카이뷰처럼 물가 나무와 덤불, 울타리 덩굴을 더한다 (줄기 1장 + 잎 1장)
    var fine = V4Q.tier !== 'low', G = (layout.trees && layout.trees.list || []).map(function(t, i){ return { t: 'b', k: i % 3 === 1 ? 1 : (i % 2 ? 2 : 0), x: wx(t.x), z: wz(t.y), s: 0.62 + t.w * 0.022 + (i % 3) * 0.05 }; });
    [[-13.2, -9.9, 0, 0.95], [-11.4, -8.7, 1, 0.8], [-6.2, -10.4, 2, 0.95], [-3.2, -9.6, 0, 0.85], [2.6, -10.3, 1, 0.95], [8.0, -10.5, 2, 0.9], [11.9, -10.4, 1, 0.85],   // 개울 건너 둑
     [-6.4, -5.35, 1, 0.72], [-0.9, -5.95, 2, 0.78], [6.1, -6.45, 0, 0.74], [-13.3, -3.9, 2, 0.7]].forEach(function(p){ G.push({ t: 'b', k: p[2], x: p[0], z: p[1], s: p[3] }); });   // 견사 뒤 물가
    var rn = rng(4021), RV = [[-13.95, -4.3], [-8.7, -5.5], [-2.45, -6.4], [8.2, -7.05], [11.5, -7.25]], i, a, b, n, k, u;
    for (i = 1; i < RV.length; i++){ a = RV[i - 1]; b = RV[i]; n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (fine ? 0.95 : 1.7)); for (k = 0; k < n; k++){ u = (k + rn() * 0.7) / n; G.push({ t: rn() < 0.55 ? 's' : 'r', x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u + 0.2 + rn() * 0.12, s: 0.42 + rn() * 0.26 }); } }
    [[-14, -6.7], [-12, -7.2], [-9.4, -7.9], [-5, -8.4], [-1, -8.8], [3.4, -9.3], [7, -9.4], [10, -9.5], [13.4, -9.6]].forEach(function(p){ for (k = 0; k < (fine ? 3 : 1); k++) G.push({ t: k ? 's' : 'r', x: p[0] + (rn() - 0.5) * 1.8, z: p[1] - 0.25 - rn() * 0.35, s: 0.5 + rn() * 0.35 }); });
    var FP = layout.fence.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }), cx = -0.2, cz = -0.6;   // 울타리 바깥 발치의 꽃덩굴 (정문은 비움)
    [0, 2, 3].forEach(function(e){ a = FP[e]; b = FP[e + 1]; var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; if ((a[0] - cx) * nx + (a[1] - cz) * nz < 0){ nx = -nx; nz = -nz; } n = Math.round(l / (fine ? 0.85 : 1.6)); for (k = 0; k < n; k++){ if (rn() < 0.22) continue; u = (k + 0.2 + rn() * 0.6) / n; if (e !== 3 && (e === 0 ? u > 0.9 : u < 0.1)) continue; G.push({ t: 'v', x: a[0] + dx * u + nx * 0.13, z: a[1] + dz * u + nz * 0.13, s: 0.8 + rn() * 0.4 }); } });
    S.objects.trees = window.V4LAND.trees(G, fine);
    S.scene.add(S.objects.trees);
  }
  function addPool(x, z, r, key){
    var mat = new THREE.MeshBasicMaterial({
      map: S.tex.pool, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, color: 0xffbf6a, toneMapped: false
    });
    var m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.035, z);
    m.renderOrder = 4;
    S.scene.add(m);
    S.glow.pools.push({ mat: mat, key: key });
    return m;
  }
  function regEmis(mat, kind){
    S.glow.emis.push({ mat: mat, kind: kind });
    return mat;
  }
  function regPoint(light, kind){
    S.glow.points.push({ light: light, kind: kind });
    return light;
  }
  // ① 운동장 가로등 — _check_real_streetlamp.png 그대로:
  //    은색(회백색) 일자 기둥 + 둥근 받침 + 꼭대기 곡선 암 + 도톰한 반구 에나멜 갓 + 옆 스위치 박스 + 전선
  function buildStreetlamp(lt){
    var bx = wx(lt.base[0]), bz = wz(lt.base[1]);
    var gh = (lt.base[1] - lt.bulb[1]) / CO.ws;         // 38.2 map = 1.91 world (전구 높이)
    var reach = (lt.bulb[0] - lt.base[0]) / CO.ws;      // −0.215 world (갓이 서쪽으로)
    var g = new THREE.Group();
    g.position.set(bx, 0, bz);
    g.scale.setScalar(LAMP_SCALE);   // v2.5: 가로등은 도면 그대로 (배율 1.0)
    var metal = M(PAL.lampMetal, { roughness: 0.42, metalness: 0.35 });
    var metalD = M(PAL.lampDark, { roughness: 0.5, metalness: 0.3 });
    var shadeMat = M(PAL.lampShade, { roughness: 0.38, metalness: 0.18, side: THREE.DoubleSide });

    // 둥근 받침 (2단)
    put(g, new THREE.CylinderGeometry(0.215, 0.235, 0.07, 26), metalD, 0, 0.035, 0, 0, true, true);
    put(g, new THREE.CylinderGeometry(0.140, 0.170, 0.07, 24), metal, 0, 0.105, 0, 0, true, true);
    // 일자 기둥 (하늘로 쭉)
    var poleTop = 2.22;
    var pole = put(g, new THREE.CylinderGeometry(0.034, 0.046, poleTop - 0.14, 14), metal, 0, 0.14 + (poleTop - 0.14) / 2, 0, 0, true, true);
    // 꼭대기 곡선 암 (기둥 끝 → 서쪽 갓 위)
    var armY = poleTop;
    var shadeX = reach;                               // −0.215
    var shadeRimY = gh + 0.11;                        // 갓 입 아래 끝
    var shadeR = 0.165, shadeH = 0.17;
    var shadeTopY = shadeRimY + shadeH;
    var armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, armY - 0.06, 0),
      new THREE.Vector3(0, armY + 0.05, 0),
      new THREE.Vector3(shadeX * 0.35, armY + 0.09, 0),
      new THREE.Vector3(shadeX * 0.82, armY + 0.05, 0),
      new THREE.Vector3(shadeX, shadeTopY + 0.005, 0)
    ]);
    var armGeo = new THREE.TubeGeometry(armCurve, 18, 0.022, 8, false);
    put(g, armGeo, metal, 0, 0, 0, 0, true, false);
    // 스위치 박스 (기둥 오른쪽)
    var boxY = 1.90;
    put(g, rboxGeo(0.125, 0.155, 0.085, 0.02), M('#cfcbc2', { roughness: 0.5, metalness: 0.2 }), 0.082, boxY, 0, 0, true, false);
    put(g, rboxGeo(0.14, 0.022, 0.10, 0.008), metalD, 0.082, boxY + 0.155, 0, 0, false, false);
    // 전선 (박스 위 → 기둥 → 암)
    var wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.085, boxY + 0.17, 0.02),
      new THREE.Vector3(0.06, boxY + 0.26, 0.03),
      new THREE.Vector3(0.035, boxY + 0.30, 0.0),
      new THREE.Vector3(0.03, boxY + 0.42, 0)
    ]);
    put(g, new THREE.TubeGeometry(wireCurve, 10, 0.009, 6, false), M('#7d7a74', { roughness: 0.7 }), 0, 0, 0, 0, false, false);
    var wireCurve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 2.10, 0.03),
      new THREE.Vector3(-0.03, 2.20, 0.035),
      new THREE.Vector3(-0.10, 2.30, 0.025),
      new THREE.Vector3(-0.19, 2.275, 0.0)
    ]);
    put(g, new THREE.TubeGeometry(wireCurve2, 12, 0.008, 6, false), M('#7d7a74', { roughness: 0.7 }), 0, 0, 0, 0, false, false);

    // 도톰한 반구 에나멜 갓 (두께 있는 반구: 바깥+안쪽+입술 림)
    var outer = new THREE.SphereGeometry(shadeR, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    outer.scale(1, shadeH / shadeR, 1);
    put(g, outer, shadeMat, shadeX, shadeRimY, 0, 0, true, false);
    var innerR = shadeR - 0.018;
    var inner = new THREE.SphereGeometry(innerR, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    inner.scale(1, (shadeH - 0.015) / innerR, 1);
    var innerMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffbe62'), emissiveIntensity: 0.12, roughness: 0.6, metalness: 0, side: THREE.BackSide }), 'streetlamp');
    put(g, inner, innerMat, shadeX, shadeRimY - 0.002, 0, 0, false, false);
    var rim = new THREE.TorusGeometry(shadeR - 0.006, 0.013, 8, 26);
    rim.rotateX(Math.PI / 2);
    put(g, rim, metalD, shadeX, shadeRimY, 0, 0, false, false);
    // 갓 꼭대기 피니얼
    put(g, new THREE.SphereGeometry(0.028, 10, 8), metal, shadeX, shadeRimY + shadeH + 0.012, 0, 0, false, false);

    // 전구 (갓 입 아래) — 밤에 은은한 앰버
    var bulbMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: new THREE.Color('#ffb757'), emissiveIntensity: 0.12, roughness: 0.4, metalness: 0 }), 'streetlamp');
    var bulbY = shadeRimY - 0.045;
    put(g, new THREE.SphereGeometry(0.062, 18, 14), bulbMat, shadeX, bulbY, 0, 0, false, false);

    var pl = new THREE.PointLight(0xffb45a, 0, 8.5, 1.8);
    pl.position.set(shadeX, bulbY - 0.08, 0);
    g.add(pl);
    regPoint(pl, 'streetlamp');
    S.lights.streetlamp = pl;
    addPool(bx + reach * LAMP_SCALE, bz, Math.min(lt.haloR / CO.ws, 2.9) * LAMP_SCALE, 'streetlamp');
    S.scene.add(g);
    S.objects.lamps.push(g);
    return g;
  }
  // ② 아치 최상단 등 (hoodL · hoodR) — v2.1
  //    클램프가 비닐하우스 박공 아치 프레임 꼭대기에 딱 고정, 짧은 전봇대식 브래킷이 냄비(갓)의 가장 봉긋한 꼭대기에 연결.
  //    v2.7 (2026-12-24 사용자 `[#70768]` "방향이 아니라 위치만 바꾸면 된다는거자나"):
  //      각 램프의 방향·기울기(side)는 그대로 두고, 앉는 아치 위치만 서로 맞바꿈! → 각 램프가 바깥(박공·운동장 쪽)을 비추게 됨.
  //      · hoodL(archL, 갓 열림 +U) → 오른쪽(+U) 끝 아치 u=+2.45
  //      · hoodR(archR, 갓 열림 −U) → 왼쪽(−U) 끝 아치 u=−2.70
  function buildArchHood(lt, key){
    var g = new THREE.Group();
    var HV = GW.halfV;
    var gl = 0.05;
    var topY = gl + GWH.rise;                    // 새 슈퍼타원 아치 '끝 아치' 프레임 정점 (파이프 중심선 y = gl + rise)
    g.position.set(wx(GW.cx), 0, wz(GW.cy));
    g.rotation.y = -GW.ang;
    // v2.6 (2026-12-24): 양쪽 끝 아치 최상단에 좌우 완전 대칭으로 클램프 고정.
    //   hoodL(archL) = 왼쪽(−U) 끝 아치 (OFFICE_ARCH_U 최솟값 −2.70) · 갓은 안쪽(+U)을 향해 열림
    //   hoodR(archR) = 오른쪽(+U) 끝 아치 (OFFICE_ARCH_U 최댓값 +2.45) · 갓은 안쪽(−U)을 향해 열림
    //   ※ 이전(v2.1~v2.5): uArch=±GW.halfU(±2.6466)라 실측 아치(−2.70/+2.45)에서 0.053/0.197 벗어나 클램프가 파이프를 감싸지 못하고
    //     한쪽(archL)은 지붕 끝(2.50) 밖 허공에 떠 있었고, 갓 크기도 0.17/0.195로 달랐음 → 실측 끝 아치 정점에 정확히 대칭 고정.
    // v2.7: 위치만 맞바꿈 (각 램프의 side·기울기는 그대로)
    var isL = (key === 'archL');
    var side = isL ? 1 : -1;                     // hoodL 갓 열림 +U / hoodR 갓 열림 −U (방향·기울기 유지)
    var uArch = isL ? Math.max.apply(null, OFFICE_ARCH_U) : Math.min.apply(null, OFFICE_ARCH_U);   // hoodL → +2.45 · hoodR → −2.70
    var metal = M(PAL.lampMetal, { roughness: 0.42, metalness: 0.35 });
    var metalD = M(PAL.lampDark, { roughness: 0.5, metalness: 0.3 });
    var shadeMat = M(PAL.lampShade, { roughness: 0.38, metalness: 0.18, side: THREE.DoubleSide });
    // v2.8 (2026-12-24 item3) — 이전 v2.7 클램프 구현을 버리고 9605·9606(인게임 캡처: 부착 위치·형태·방향 확인용)과
    //   원본 실측 치수(layout.json · v247_opp.js V258_ASSETS.lights) 100% 고증으로 재구성:
    //   ① 용마루(정점 v=0, y=gl+rise) × 아치 교차점 클램프(파이프 r=0.024 슬리브 링 + 몸통 + 볼트)
    //   ② 클램프 → 갓 꼭대기 소켓으로 이어지는 짧은 곡선 암 (gooseneck, r=0.012)
    //   ③ 둥근 반구 갓 (R=0.19) — 꼭짓점(소켓) 피벗, 바깥(side) 쪽으로 열린 방향 유지 (hoodL +U / hoodR −U)
    var R = 0.19;                                // 반구 갓 반지름 (지름 0.38 wu = 7.6 map ≈ 실측 스프라이트 6~8 map)
    var Hh = R * 0.92;
    var pipeR = 0.024;                           // 아치 파이프 반지름 (buildHoopShell TubeGeometry 0.024)

    // ① 용마루 × 아치 교차점 클램프 — 아치 파이프(V 방향)를 감싸는 슬리브 링 + 몸통 + 조임 볼트
    var clamp = new THREE.Group();
    clamp.position.set(uArch, topY, 0);
    g.add(clamp);
    put(clamp, new THREE.TorusGeometry(pipeR + 0.012, 0.011, 8, 22), metal, 0, 0, 0, 0, false, false);   // 파이프(r=0.024) 둘레 슬리브 링
    put(clamp, rboxGeo(0.064, 0.028, 0.052, 0.009), metalD, 0, 0.036, 0, 0, false, false);               // 클램프 몸통 (용마루 라인에 정렬)
    put(clamp, new THREE.SphereGeometry(0.012, 8, 6), metalD, 0, 0.034, 0.036, 0, false, false);         // 조임 볼트
    put(clamp, new THREE.SphereGeometry(0.012, 8, 6), metalD, 0, 0.034, -0.036, 0, false, false);

    // ② 짧은 곡선 암 — 클램프에서 위로 살짝 솟았다가 안쪽으로 꺾여 내려와 갓 꼭대기 소켓에 닿는다
    var apexX = uArch - side * 0.105;            // 갓 꼭대기 피벗: 아치 바로 안쪽(용마루 아래)에 매달림
    var apexY = topY - 0.045;
    var armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(uArch - side * 0.008, topY + 0.044, 0),
      new THREE.Vector3(uArch - side * 0.042, topY + 0.060, 0),
      new THREE.Vector3(uArch - side * 0.082, topY + 0.032, 0),
      new THREE.Vector3(apexX + side * 0.012, apexY + 0.030, 0),
      new THREE.Vector3(apexX, apexY, 0)
    ]);
    put(g, new THREE.TubeGeometry(armCurve, 18, 0.012, 8, false), metal, 0, 0, 0, 0, true, false);
    put(g, new THREE.SphereGeometry(0.021, 10, 8), metalD, apexX, apexY, 0, 0, false, false);            // 갓 꼭대기 소켓

    // ③ 둥근 반구 갓 — 꼭짓점(소켓)을 피벗으로 바깥(side) 쪽으로 열림 (hoodL +U / hoodR −U = 기존 방향 유지)
    var tilt = new THREE.Group();
    tilt.position.set(apexX, apexY, 0);
    tilt.rotation.z = side * 0.56;
    g.add(tilt);
    var outer = new THREE.SphereGeometry(R, 24, 15, 0, Math.PI * 2, 0, Math.PI / 2);
    outer.scale(1, Hh / R, 1);
    put(tilt, outer, shadeMat, 0, -Hh, 0, 0, true, false);
    var innerMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffbe62'), emissiveIntensity: 0.12, roughness: 0.6, metalness: 0, side: THREE.BackSide }), key);
    var inner = new THREE.SphereGeometry(R - 0.016, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    inner.scale(1, (Hh - 0.012) / (R - 0.016), 1);
    put(tilt, inner, innerMat, 0, -Hh - 0.002, 0, 0, false, false);
    var rim = new THREE.TorusGeometry(R - 0.006, 0.012, 8, 26); rim.rotateX(Math.PI / 2);
    put(tilt, rim, metalD, 0, -Hh, 0, 0, false, false);
    var lip = new THREE.TorusGeometry(R + 0.002, 0.0065, 8, 26); lip.rotateX(Math.PI / 2);        // 살짝 벌어진 테두리(스커트)
    put(tilt, lip, shadeMat, 0, -Hh + 0.010, 0, 0, false, false);
    var bulbMat = regEmis(new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: new THREE.Color('#ffb757'), emissiveIntensity: 0.12, roughness: 0.4, metalness: 0 }), key);
    put(tilt, new THREE.SphereGeometry(R * 0.42, 14, 10), bulbMat, 0, -Hh * 0.86, 0, 0, false, false);

    var pl = new THREE.PointLight(0xffb45a, 0, 5.6, 1.8);
    pl.position.set(0, -Hh * 1.25, 0);
    tilt.add(pl);
    regPoint(pl, key);
    S.lights[key] = pl;

    // 바닥 앰버 풀 (실측 haloCenter)
    var hx = wx(lt.haloCenter[0]), hz = wz(lt.haloCenter[1]);
    addPool(hx, hz, Math.min(lt.haloR / CO.ws, 1.95), key);
    S.scene.add(g);
    S.objects.lamps.push(g);
    return g;
  }
  function winSashMat(){ if (!_winSashMat) _winSashMat = new THREE.MeshStandardMaterial({ color: '#fdfcf8', roughness: 0.5, metalness: 0.0 }); return _winSashMat; }
  // 문 2·3번 통유리 전용 — 창 유리보다 살짝 더 또렷하게(투명도 0.42 · 옅은 하늘빛) 보이도록
  function winDoorGlassMat(){
    if (!_winDoorGlassMat){
      _winDoorGlassMat = new THREE.MeshStandardMaterial({
        color: '#d6ecff', transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.0,
        emissive: new THREE.Color('#ffbb62'), emissiveIntensity: 0.08, depthWrite: false, side: THREE.DoubleSide
      });
      regEmis(_winDoorGlassMat, 'win');
    }
    return _winDoorGlassMat;
  }
  function winGlassMat(){
    if (!_winGlassMat){
      _winGlassMat = new THREE.MeshStandardMaterial({
        color: '#e9f5ff', transparent: true, opacity: 0.34, roughness: 0.06, metalness: 0.0,
        emissive: new THREE.Color('#ffbb62'), emissiveIntensity: 0.08, depthWrite: false, side: THREE.DoubleSide
      });
      regEmis(_winGlassMat, 'win');
    }
    return _winGlassMat;
  }
  // 창 1대 — 로컬 X = 벽 방향, Y = 창턱 0, Z = 벽 두께 방향 · w×h 전체 크기 · panes(1=단창, 4=연창)
  function makeWindowUnit(w, h, panes){
    var g = new THREE.Group();
    var sash = winSashMat(), glass = winGlassMat();
    var ft = 0.024, fd = 0.068;   // fd: 판넬 벽 두께 0.055 보다 살짝 두꺼워 양쪽 면에 샤시가 보이게
    put(g, rboxGeo(w, ft, fd, 0.008), sash, 0, h - ft, 0, 0, false, false);                 // 윗틀
    put(g, rboxGeo(w, ft, fd, 0.008), sash, 0, 0, 0, 0, false, false);                       // 아랫틀
    put(g, rboxGeo(ft, h - ft * 2, fd, 0.008), sash, -(w / 2 - ft / 2), ft, 0, 0, false, false);
    put(g, rboxGeo(ft, h - ft * 2, fd, 0.008), sash, (w / 2 - ft / 2), ft, 0, 0, false, false);
    for (var i = 1; i < panes; i++){                                                        // 짝대기(세로)
      var mx = -w / 2 + (w / panes) * i;
      put(g, rboxGeo(ft * 0.8, h - ft * 2, fd * 0.92, 0.006), sash, mx, ft, 0, 0, false, false);
    }
    var gl = new THREE.Mesh(new THREE.PlaneGeometry(w - ft * 2, h - ft * 2), glass);        // 투명 유리 1장
    gl.position.set(0, h / 2, 0);
    gl.renderOrder = 6;
    g.add(gl);
    put(g, rboxGeo(w + 0.05, 0.022, fd + 0.038, 0.008), sash, 0, -0.024, 0, 0, false, false);   // 창턱 선반
    return g;
  }
  function buildWindowPlan(){
    if (!GW) return;
    var wingG = groupAt(S.scene, wx(GW.cx), wz(GW.cy), -GW.ang);   // 사무실동과 같은 로컬 (u=X, v=Z)
    var Y0 = 0.05 + 0.39;                                          // 창턱 0.44
    var R_W = 0.34, R_H = 0.36, P_H = 0.42;
    function addWin(g, u, v, alongU, w, h, panes, tag){
      var unit = makeWindowUnit(w, h, panes);
      unit.position.set(u, Y0, v);
      if (!alongU) unit.rotation.y = Math.PI / 2;
      unit.userData.winTag = tag;
      g.add(unit);
      S.objects.windows.push(unit);
      return unit;
    }
    // 판넬 벽 두께 0.055 → 벽 중심선 (방 경계에서 안쪽 0.0275)
    var KK_N = -0.9203 + 0.0275, KK_S = -0.2435 - 0.0275;      // 꼬물이방 북벽 · 복도 북벽
    var JJ_N = 0.2435 + 0.0275,  JJ_S = 0.9203 - 0.0275;        // 복도 남벽 · 쪼꼬미방 남벽
    var CT_N = -0.9201 + 0.0275, CT_S = 0.9201 - 0.0275;        // 고양이방 북·남벽
    var OF_N = -0.9200 + 0.0275, OF_S = 0.9200 - 0.0275;        // 사무실 북·남벽
    var JJ_E = -1.157 - 0.0275;                                 // 쪼꼬미방 동벽
    // ── 빨간 5 (사무실동 안쪽 벽) ──
    addWin(wingG, -2.282, KK_S, true,  R_W, R_H, 1, 'red');
    addWin(wingG, -2.254, JJ_N, true,  R_W, R_H, 1, 'red');
    addWin(wingG, -1.448, KK_S, true,  R_W, R_H, 1, 'red');
    addWin(wingG, -1.435, JJ_N, true,  R_W, R_H, 1, 'red');
    addWin(wingG, JJ_E, +0.593, false, R_W, R_H, 1, 'red');
    // ── 보라 6 (사무실동 연창 4짝 — 벽 중앙 정렬) ──
    addWin(wingG, -1.827, KK_N, true, 1.04, P_H, 4, 'purple');   // 꼬물이방 북벽 (벽 1.34)
    v52CutObject('jjokomi', addWin(wingG, -1.827, JJ_S, true, 1.04, P_H, 4, 'purple'));   // 쪼꼬미방 남벽 (벽 1.34)
    addWin(wingG, -0.096, CT_N, true, 0.92, P_H, 4, 'purple');   // 고양이방 북벽 (벽 1.19)
    v52CutObject('cat', addWin(wingG, -0.096, CT_S, true, 0.92, P_H, 4, 'purple'));   // 고양이방 남벽 (벽 1.19)
    addWin(wingG, 1.1575, OF_N, true, 1.04, P_H, 4, 'purple');   // 사무실 북벽 (벽 1.315)
    v52CutObject('office', addWin(wingG, 1.1575, OF_S, true, 1.04, P_H, 4, 'purple'));   // 사무실 남벽 (벽 1.315)
    // ── 보라 1 (파란 지붕 창고 북면 · 회색 컨테이너 문 x −0.75..−0.27 오른쪽 옆) ──
    (function(){
      if (!L || !L.shed || !L.shed.rect) return;
      var sr = L.shed.rect;
      var sc = { center: [sr.cx, sr.cy], w: sr.h, d: sr.w, axisU_deg: sr.angle_deg + 90 };
      var sg = groupAt(S.scene, wx(sc.center[0]), wz(sc.center[1]), -deg(sc.axisU_deg));
      var dShed = wl(sc.d);               // 1.0375
      var unit = makeWindowUnit(0.82, 0.32, 4);
      unit.position.set(0.305, 0.05 + 0.21, -(dShed / 2 - 0.025));   // v3.3: 왼쪽 벽 끝(+0.88) ~ 회색 문 왼쪽 가장자리(−0.27) 정중앙
      unit.userData.winTag = 'purple';
      sg.add(unit);
      S.objects.windows.push(unit);
      // 창고 창 앞 바닥 불빛 웅덩이
      var wxg = wx(sc.center[0]) + unit.position.x * Math.cos(deg(sc.axisU_deg)) + (unit.position.z - 0.34) * -Math.sin(deg(sc.axisU_deg));
      var wzg = wz(sc.center[1]) + unit.position.x * Math.sin(deg(sc.axisU_deg)) + (unit.position.z - 0.34) * Math.cos(deg(sc.axisU_deg));
      addPool(wxg, wzg, 0.5, 'win');
    })();
    // ── 밤 바닥 불빛 웅덩이 (운동장 쪽 북벽 큰창 3곳) ──
    [[-1.827, KK_N - 0.36], [-0.096, CT_N - 0.36], [1.1575, OF_N - 0.36]].forEach(function(p){
      var px = wx(GW.cx) + p[0] * GW.ux + p[1] * GW.vx;
      var pz = wz(GW.cy) + p[0] * GW.uy + p[1] * GW.vy;
      addPool(px, pz, 0.6, 'win');
    });
    S.objects.windowPlan = wingG;
  }
  // 창문 불빛 5곳 (V2519 실측 지점 → 호스트 구조물 앞면에 스냅)
  function snapWindowToHost(w, layout){
    var hosts = [];
    (layout.cells || []).forEach(function(c){
      if (!c.pts || c.kind === 'yard' || c.kind === 'corridor') return;
      if (c.kind === 'room' && ['kkomul', 'jjokomi', 'cat', 'office'].indexOf(c.id) < 0) return;
      hosts.push(c);
    });
    (layout.extras || []).forEach(function(x){ hosts.push(x); });
    var best = null, bestM = 6.5;
    hosts.forEach(function(h){
      var a = deg(h.axisU_deg), cu = Math.cos(a), su = Math.sin(a);
      var dx = w.x - h.center[0], dy = w.y - h.center[1];
      var u = dx * cu + dy * su, v = -dx * su + dy * cu;
      var hw = h.w / 2, hd = h.d / 2;
      var margin = Math.max(Math.abs(u) - hw, Math.abs(v) - hd);
      if (margin < bestM) { bestM = margin; best = { h: h, u: u, v: v, hw: hw, hd: hd }; }
    });
    if (!best) return { x: w.x, y: w.y, rotY: 0, host: null };
    var h = best.h;
    var isRoom = (h.kind === 'room' && ['kkomul', 'jjokomi', 'cat', 'office'].indexOf(h.id) >= 0);
    var u = Math.max(-best.hw + 2.6, Math.min(best.hw - 2.6, best.u));
    var v = best.hd + 0.42;
    var mx = h.center[0] + u * Math.cos(deg(h.axisU_deg)) - v * Math.sin(deg(h.axisU_deg));
    var my = h.center[1] + u * Math.sin(deg(h.axisU_deg)) + v * Math.cos(deg(h.axisU_deg));
    return { x: mx, y: my, rotY: -deg(h.axisU_deg), host: h, isRoom: isRoom };
  }
  function buildWindows(lt, layout){
    (lt.windows || []).forEach(function(w){
      // v3.2: 사무실동 창(win4·win5)은 실측 창문 계획(buildWindowPlan — 빨간 5·보라 6)으로 대체
      if (w.key === 'win4' || w.key === 'win5') return;
      var snap = snapWindowToHost(w, layout);
      var x = wx(snap.x), z = wz(snap.y);
      var cy = 0.55;                          // v2.5: 방 벽(1.05 wu) 안쪽 창 높이
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = snap.rotY;
      var frame = M('#f7f1e2');
      var glass = regEmis(new THREE.MeshStandardMaterial({
        color: '#ffeab4', emissive: new THREE.Color('#ffbd60'), emissiveIntensity: 0.08, roughness: 0.5, metalness: 0
      }), 'win');
      put(g, rboxGeo(0.30, 0.26, 0.03, 0.012), frame, 0, cy - 0.02, 0, 0, false, false);
      put(g, rboxGeo(0.24, 0.20, 0.024, 0.01), glass, 0, cy - 0.015, 0.012, 0, false, false);
      put(g, rboxGeo(0.016, 0.20, 0.018, 0.005), frame, 0, cy - 0.015, 0.026, 0, false, false);
      put(g, rboxGeo(0.24, 0.016, 0.018, 0.005), frame, 0, cy - 0.015, 0.026, 0, false, false);
      var pl = new THREE.PointLight(0xffc070, 0, 2.2, 2.0);
      pl.position.set(0, cy, 0.26);
      g.add(pl);
      regPoint(pl, 'win');
      addPool(x, z + 0.12, Math.min(w.r / CO.ws, 0.5), 'win');
      S.scene.add(g);
      S.objects.windows.push(g);
    });
  }
  // v3.0 (2026-12-24 item8 · 사용자 '동숲 느낌!'): 밤 모드에 모든 실내 공간(사무실동 방들·좌/우 견사동 안·사료창고·싱크대 구역·대형방 등)이
  //   v3.0 item8 (2026-12-24 18:05 사용자 추가 지시 '동숲 느낌!' — 형광등이 은은하게 켜진 느낌):
  //   형광등이 은은하게 켜진 것처럼 보이도록 — 방마다 무거운 PointLight 를 달지 않고(드로우콜 0 추가),
  //   공용 실내 재질(바닥 slab/floor/corridor + 샌드위치 판넬 내벽 panelMat)의 밤 emissive 만 따뜻한 아이보리색으로 올린다.
  function initNightInteriors(){
    var mats = [
      [M(PAL.floor), '#ffecc4', 'room'],       // 견사 칸 바닥 · 판넬 방 바닥 · 대형방 바닥
      [M(PAL.slab), '#ffecc4', 'room'],        // 견사동·사무실동·창고·싱크대·파란지붕 창고 슬래브
      [M(PAL.corridor), '#ffecc4', 'room'],    // 견사 복도 바닥
      [M('#f8f1df'), '#ffecc4', 'room'],       // 사무실동 복도 강조 바닥
      [panelMat(), '#ffe9bb', 'roomWall']      // 샌드위치 판넬 벽(창고·싱크대·견사 저판·사무실동 방벽)
    ];
    mats.forEach(function(m){
      if (!m || !m[0]) return;
      m[0].emissive = new THREE.Color(m[1]);
      m[0].emissiveIntensity = 0;
      regEmis(m[0], m[2]);
    });
  }
  // v3.4 (#9): 운동장 드문드문 눈 패치 + 아주 가벼운 눈 입자(Points 1개)
  function buildWinterSnow(layout){
    if (!WINTER || !L || !CO) return;
    var grp = new THREE.Group(); grp.name = 'winterSnow';
    grp.visible = false;   /* 1단계 대개편 ① 동숲: 평면 눈 패치 숨김 — 봄 풀밭 위 흰 강아지 또렷하게 (운영자 등록용 그룹은 유지) */
    S.scene.add(grp);
    S.objects.winterSnow = grp;
    // ① 눈 패치 — 바깥(강변·밭)까지 살짝, 경계 안쪽에만 드물게
    var rnd = rng(20261225);
    var FPW = L.fence.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; });
    function inFence(x, z){ return pipW(x, z, FPW); }
    var placed = [];
    var scN = 0;   // v3.8 (#78): 입체 눈더미 장식 등록 카운터
    var tries = 0;
    var RIVW = (L.river && L.river.polygon) ? L.river.polygon.map(function(p){ return [wx(p[0]), wz(p[1])]; }) : null;   // v3.6 (#30): 봉성포천 위 눈 전면 제거
    while (placed.length < 26 && tries++ < 400){
      var rx = -14.0 + rnd() * 28.0, rz = -10.6 + rnd() * 21.2;   // v3.8 (#73): 월드 경계 안쪽에만 배치(바깥 공중 눈 0)
      if (RIVW && pipW(rx, rz, RIVW)) continue;
      if (!inFence(rx, rz)) { if (rx > -14.2 && rx < 14.2 && rz > -10.8 && rz < 10.8 && rnd() < 0.35) {} else continue; }   // v3.8 (#73): 경계 밖 공중 눈 제거
      // 건물·밭 안은 피한다
      var bad = false;
      (L.cells || []).forEach(function(c){ if (bad) return; var cw = wl(c.w) / 2 + 0.05, cd = wl(c.d) / 2 + 0.05; var a = deg(c.axisU_deg); var dx = rx - wx(c.center[0]), dz = rz - wz(c.center[1]); var u = dx * Math.cos(a) + dz * Math.sin(a), v = -dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(u) < cw && Math.abs(v) < cd) bad = true; });
      if (bad) continue;
      (L.gardens || []).forEach(function(pl){ if (bad) return; var rr = polyRect(pl.poly, pl.rot || 0); if (Math.hypot(rx - wx(rr.center[0]), rz - wz(rr.center[1])) < Math.max(wl(rr.w), wl(rr.d)) * 0.5 + 0.08) bad = true; });
      if (bad) continue;
      for (var j = 0; j < placed.length; j++) if (Math.hypot(rx - placed[j].x, rz - placed[j].z) < 0.95) { bad = true; break; }
      if (bad) continue;
      placed.push({ x: rx, z: rz });
      var pr = 0.26 + rnd() * 0.40;
      var geo = new THREE.CircleGeometry(pr, 14);
      var m = new THREE.Mesh(geo, snowMat());
      m.rotation.x = -Math.PI / 2; m.rotation.z = rnd() * Math.PI;
      m.scale.y = 0.55 + rnd() * 0.35;              // (평면 회전 후 local y = 월드 z) 타원 느낌
      m.position.set(rx, 0.026 + rnd() * 0.004, rz);
      m.renderOrder = 1; m.receiveShadow = true;
      grp.add(m);
      // 가장자리에 작은 눈 더미 1개 — v3.8 (#78): 운영자 0.5초 롱프레스 이동·↻ 회전 대상 등록
      snowCap(grp, rx + (rnd() - 0.5) * pr, 0.045, rz + (rnd() - 0.5) * pr, 0.10 + rnd() * 0.08, 0.5);   // v3.8 (#78): 등록은 opInit 이후 v37Init 에서 (OP.props 초기화 뒤)
    }
    // ② 눈 입자 — 160개 · Points 1개(드로우콜 1) · 가볍게 천천히 흩날림
    var N = Math.max(24, Math.round(160 * ((typeof V4Q !== 'undefined' && V4Q.particle) ? V4Q.particle : 1))), pos = new Float32Array(N * 3), seeds = new Float32Array(N);   /* 2026-12-28 최종: 저사양 눈 입자 최소화 */
    var rr = rng(9912);
    for (var i = 0; i < N; i++){
      pos[i * 3] = -16 + rr() * 32;
      pos[i * 3 + 1] = 0.3 + rr() * 7.0;
      pos[i * 3 + 2] = -12 + rr() * 24;
      seeds[i] = rr();
    }
    var fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var fm = new THREE.PointsMaterial({ color: 0xffffff, map: window.V4TODAY.dot(), size: 0.15 / Math.tan(S.camera.fov * Math.PI / 360), sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false });
    var pts = new THREE.Points(fg, fm);
    pts.frustumCulled = false; pts.renderOrder = 6;
    pts.visible = false; S.scene.add(pts);   // 눈 오는 날에만 켠다 (숨긴 눈 패치 묶음에 들어 있어 안 보이던 것)
    _snowFlakes = pts; _snowData = { seeds: seeds, N: N, t: 0 };
  }
  function updateSnow(dt){
    if (!_snowFlakes || !_snowData) return;
    _snowData.t += dt;
    var arr = _snowFlakes.geometry.attributes.position.array, sd = _snowData.seeds, N = _snowData.N, t = _snowData.t;
    for (var i = 0; i < N; i++){
      var k = i * 3;
      arr[k + 1] -= (0.32 + sd[i] * 0.38) * dt;
      arr[k] += Math.sin(t * 0.7 + sd[i] * 31.4) * 0.12 * dt;
      arr[k + 2] += Math.cos(t * 0.5 + sd[i] * 17.3) * 0.08 * dt;
      if (arr[k + 1] < 0.05){ arr[k + 1] = 6.8 + sd[i] * 0.6; arr[k] = -16 + ((sd[i] * 97.13 + t * 0.05) % 1) * 32; }
    }
    _snowFlakes.geometry.attributes.position.needsUpdate = true;
  }
  function buildLights(layout){
    var lt = layout.lights;
    initGreenhouseWing(layout);   // (already inited by buildGreenhouseWing, idempotent)
    initNightInteriors();         // v3.0(item8): 모든 실내 은은한 야간 발광
    buildStreetlamp(lt.streetlamp);
    buildArchHood(lt.archL, 'archL');
    buildArchHood(lt.archR, 'archR');
    buildWindows(lt, layout);
    buildWindowPlan();            // v3.2: 실측 창문 계획 (빨간 6 · 보라 7)
  }
  /* v3.8 (#107): 모바일 GPU 일시 끊김·탭 복귀·메모리 압박으로 WebGL 컨텍스트가 소실되면 검정(반전) 화면이 남는다.
     · lost  → 기본 동작(영구 소실)을 막고(e.preventDefault) 루프만 멈춰 복구 대기
     · restored → three.js 가 GL 상태를 다시 올린 뒤 리사이즈·그림자 갱신·재렌더·루프 재시작 */
  function onWebGLContextLost(e){
    try { if (e && e.preventDefault) e.preventDefault(); } catch (e1) {}
    S.ctxLost = true;
    if (V36LOOP) V36LOOP.running = false;
    try { toast('3D 화면이 잠시 멈췄어요. 복구하는 중이에요'); } catch (e2) {}
    ctxNotice(true, '3D 화면을 복구하는 중이에요…');
    try {
      clearTimeout(ctxNotice._timer);
      ctxNotice._timer = setTimeout(function(){ if (S.ctxLost) ctxNotice(true, '화면이 돌아오지 않아요. 잠시 후 다시 열어 주세요'); }, 8000);
    } catch (e3) {}
  }
  /* 복구되는 동안 화면 하단에 남아 있는 안내 띠(토스트는 1.9초 뒤 사라지므로 별도) */
  function ctxNotice(show, text){
    try {
      var el = document.getElementById('ctxNotice');
      if (!el){
        el = document.createElement('div'); el.id = 'ctxNotice';
        el.style.cssText = 'position:fixed;left:50%;bottom:calc(86px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:40;padding:8px 14px;border-radius:999px;background:rgba(31,42,36,.88);color:#fff;font-size:12px;font-weight:700;line-height:1.3;text-align:center;max-width:calc(100vw - 24px);box-shadow:0 3px 12px rgba(0,0,0,.25);pointer-events:none;display:none';
        document.body.appendChild(el);
      }
      if (show){ el.textContent = text || '3D 화면을 복구하는 중이에요…'; el.style.display = 'block'; }
      else el.style.display = 'none';
    } catch (e) {}
  }
  function v4CanvasBlank(cv, pts){   // 찍어 본 점이 모두 투명하거나 새까만가 · 못 읽으면 null
    try {
      if (!cv || !cv.getContext) return null;
      if (!cv.width || !cv.height) return true;
      var g = cv.getContext('2d'); if (!g) return null;
      for (var i = 0; i < pts.length; i++){
        var d = g.getImageData((cv.width * pts[i][0]) | 0, (cv.height * pts[i][1]) | 0, 1, 1).data;
        if (d[3] > 0 && (d[0] + d[1] + d[2]) > 0) return false;
      }
      return true;
    } catch (e) { return null; }
  }
  function v4TexRedraw(tex, make, after){   // 새로 그려 원래 캔버스에 옮긴다(텍스처·재질 참조 그대로 → 메모리 누수 0) · 원래 캔버스가 못 쓰게 됐으면 캔버스만 바꾼다
    var nt = make(), src = nt.image, cv = tex.image, ok = false;
    try {
      if (cv && cv.getContext && cv.width === src.width && cv.height === src.height){
        var g = cv.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.drawImage(src, 0, 0); g.restore();
        ok = v4CanvasBlank(cv, V4GH_G) === false;
      }
    } catch (e0) {}
    if (!ok) tex.image = src;
    if (after){ try { after(tex.image); } catch (e1) {} }
    tex.needsUpdate = true;
    try { nt.dispose(); if (ok) src.width = src.height = 0; } catch (e2) {}   // 임시 캔버스 메모리 바로 반납
  }
  function v4GroundHeal(reason){   // → 이번에 다시 그렸으면 true
    try {
      if (!S.tex || !S.tex.ground || !L) return false;
      var t = Date.now(); if (V4GH.lastHealAt && t - V4GH.lastHealAt < 1500) return false;   // 연달아 울리는 복귀 이벤트는 한 번만
      V4GH.checks++;
      var did = false;
      if (v4CanvasBlank(S.tex.ground.image, V4GH_G) === true){
        v4TexRedraw(S.tex.ground, function(){ return paintGround(L); }, v36ClayOverlay);
        if (S.groundMat) S.groundMat.needsUpdate = true;
        did = true;
      }
      [['skyDay', function(){ return makeSkyTexture('day'); }], ['skyNight', function(){ return makeSkyTexture('night'); }], ['pool', makePoolTexture]].forEach(function(o){
        var tx = S.tex[o[0]]; if (tx && v4CanvasBlank(tx.image, V4GH_C) === true){ v4TexRedraw(tx, o[1]); did = true; }
      });
      if (!did) return false;
      if (S.scene) S.scene.background = S.time === 'night' ? S.tex.skyNight : S.tex.skyDay;
      V4GH.heals++; V4GH.lastHealAt = t; V4GH.lastReason = String(reason || '');
      if (S.ready && S.renderer && !S.ctxLost){
        if (S.renderer.shadowMap) S.renderer.shadowMap.needsUpdate = true;
        S.renderer.render(S.scene, S.camera);
      }
      return true;
    } catch (e) { return false; }
  }
  function v4GroundHealSoon(reason){   // 바로 한 번 + 조금 뒤 한 번 더(복귀 직후에는 아직 멀쩡해 보이다 비는 기기가 있다)
    if (!S.ready || document.hidden) return;
    v4GroundHeal(reason);
    clearTimeout(V4GH.soon); V4GH.soon = setTimeout(function(){ if (!document.hidden) v4GroundHeal(reason + '+'); }, 120);
  }
  function v4GroundInfo(){   // 검수용(읽기 전용)
    var gt = S.tex && S.tex.ground, cv = gt && gt.image;
    return { w: cv ? cv.width : 0, h: cv ? cv.height : 0, blank: v4CanvasBlank(cv, V4GH_G), checks: V4GH.checks, heals: V4GH.heals, lastHealAt: V4GH.lastHealAt, lastReason: V4GH.lastReason,
      texVersion: gt ? gt.version : 0, skyBlank: S.tex && S.tex.skyDay ? (v4CanvasBlank(S.tex.skyDay.image, V4GH_C) || v4CanvasBlank(S.tex.skyNight.image, V4GH_C)) : null, poolBlank: S.tex && S.tex.pool ? v4CanvasBlank(S.tex.pool.image, V4GH_C) : null };
  }
  function onWebGLContextRestored(){
    S.ctxLost = false;
    try { clearTimeout(ctxNotice._timer); ctxNotice(false); } catch (e0) {}
    try { if (S.renderer && S.renderer.shadowMap) S.renderer.shadowMap.needsUpdate = true; } catch (e1) {}
    try { onResize(); } catch (e2) {}
    if (window.PetCoats) PetCoats.reset();   // 털무늬 다시 굽기
    v4GroundHealSoon('ctx');   // 14차 ⑤
    try {
      if (S.ready && !document.hidden){
        V36LOOP.last = 0; try { S.clock.getDelta(); } catch (e3) {}
        try { S.renderer.render(S.scene, S.camera); } catch (e4) {}
        if (!V36LOOP.running) requestAnimationFrame(animate);
      }
    } catch (e5) {}
    try { toast('3D 화면을 복구했어요'); } catch (e6) {}
  }
  function v4QSlow(){ var v = 0; try { v = +localStorage.getItem(V4QW.KEY) || 0; } catch (e) {} return Date.now() - v < 14 * 86400000; }
  function v4QWatch(gap){
    if (V4QW.done || V4Q.manual || V4Q.tier === 'low') return;
    if (V4QW.wait > 0){ V4QW.wait -= gap; return; }                       // 처음 여는 동안은 재지 않는다
    if (gap > 1500){ V4QW.t = V4QW.n = 0; return; }                         // 잠깐 멈춘 것(다른 앱·불러오기)은 뺀다
    V4QW.t += gap; V4QW.n++; if (V4QW.t < 5000) return;
    V4QW.bad = V4QW.t / V4QW.n > 52 ? V4QW.bad + 1 : 0; V4QW.t = V4QW.n = 0;
    if (V4QW.bad < 3) return;
    V4QW.done = true; try { localStorage.setItem(V4QW.KEY, String(Date.now())); } catch (e) {}
    v4QualityApply(); V4HZ.far = V4HZ.near + Math.min(90, V4HZ.far - V4HZ.near);
  }
  function v4QualityDetect(){
    var raw = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    var mem = (typeof navigator !== 'undefined' && navigator.deviceMemory != null) ? Number(navigator.deviceMemory) : null;
    var cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? Number(navigator.hardwareConcurrency) : null;
    var manual = null; try { manual = localStorage.getItem(V4Q_KEY); } catch (e) {}
    if (manual !== 'low' && manual !== 'mid' && manual !== 'high') manual = null;
    var tier, src;
    if (manual){ tier = manual; src = 'manual'; }
    else if ((mem !== null && mem <= 3) || (cores !== null && cores <= 4)){ tier = 'low'; src = 'auto'; }
    else if (mem !== null && mem >= 8 && cores !== null && cores >= 8){ tier = 'high'; src = 'auto'; }
    else { tier = 'mid'; src = 'auto'; }
    if (!manual && tier !== 'low' && v4QSlow()){ tier = 'low'; src = 'slow'; }   // 지난번에 버거웠던 폰은 처음부터 가볍게
    V4Q.tier = tier; V4Q.manual = !!manual; V4Q.src = src; V4Q.mem = mem; V4Q.cores = cores; V4Q.rawDpr = raw;
    V4Q.particle = (tier === 'low') ? 0.25 : 1;
    V4Q.shadow = (tier !== 'low');
    V4Q.shadowEvery = (tier === 'high') ? 1 : ((tier === 'mid') ? 2 : 0);   // 8차: 그림자 맵 갱신 간격(프레임) — 고 매 프레임 · 중 2프레임 · 저 갱신 없음
    return V4Q;
  }
  function v4QualityDpr(){
    if (!V4Q.applied && V4Q.src === 'auto') v4QualityDetect();
    var cap = (V4Q.tier === 'low') ? 1.0 : ((V4Q.tier === 'high') ? 2.0 : 1.5);
    var raw = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    V4Q.rawDpr = raw;
    V4Q.dpr = Math.min(raw, cap);
    if (V4Q.tier === 'low') V4Q.dpr = 1.0;
    return V4Q.dpr;
  }
  function v4QualityApply(tier){
    if (tier){ if (tier !== 'low' && tier !== 'mid' && tier !== 'high') return V4Q; try { localStorage.setItem(V4Q_KEY, tier); } catch (e) {} }
    v4QualityDetect();
    if (S.renderer){
      try { S.renderer.setPixelRatio(v4QualityDpr()); } catch (e1) {}
      try { S.renderer.shadowMap.enabled = !!V4Q.shadow; S.renderer.shadowMap.needsUpdate = true; } catch (e2) {}
    }
    /* 8차: 저사양에서 끈 빛만 표시해 두었다가 중·고로 돌아오면 되살린다 (원래 그림자가 없던 빛은 그대로) */
    try { if (S.scene) S.scene.traverse(function(o){
      if (!o.isLight || !o.shadow) return;
      if (!V4Q.shadow){ if (o.castShadow){ o.userData.v4qCast = true; o.castShadow = false; } }
      else if (o.userData.v4qCast){ o.userData.v4qCast = false; o.castShadow = true; }
    }); } catch (e3) {}
    V4Q.applied = true;
    return V4Q;
  }
  function initRenderer(){
    var stageEl = document.getElementById('stage');
    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    stageEl.appendChild(cv);
    cv.addEventListener('webglcontextlost', onWebGLContextLost, false);   // v3.8 (#107)
    cv.addEventListener('webglcontextrestored', onWebGLContextRestored, false);   // v3.8 (#107)
    var ctx = null;
    var kinds = ['webgl2', 'webgl', 'experimental-webgl'];
    var optsList = [{ antialias: true, alpha: false, powerPreference: 'default' }, { antialias: false }];
    for (var o = 0; o < optsList.length && !ctx; o++) {
      for (var k = 0; k < kinds.length && !ctx; k++) {
        try { ctx = cv.getContext(kinds[k], optsList[o]); } catch (e) {}
      }
    }
    if (!ctx) throw new Error('WebGL 비활성');
    S.renderer = new THREE.WebGLRenderer({ canvas: cv, context: ctx, antialias: true, alpha: false });
    S.renderer.setPixelRatio(v4QualityDpr());   /* 2026-12-28 최종: 자동 3단계 DPR(저 1.0 · 중 1.5 · 고 2.0) · 수동 존중 */
    S.renderer.setSize(window.innerWidth, window.innerHeight, false);
    S.renderer.outputEncoding = THREE.sRGBEncoding;
    S.renderer.toneMapping = THREE.NoToneMapping;
    S.renderer.toneMappingExposure = 1.0;
    S.renderer.shadowMap.enabled = !!V4Q.shadow;   /* 2026-12-28 최종: 저사양 그림자 OFF */
    S.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    S.renderer.shadowMap.autoUpdate = false;   // v3.7 (#46): 수동 갱신 — animate 에서 V4Q.shadowEvery 프레임마다 needsUpdate (8차)
    S.renderer.shadowMap.needsUpdate = true;

    S.scene = new THREE.Scene();
    S.scene.background = new THREE.Color(0xd2e8ec);
    S.scene.fog = new THREE.Fog(new THREE.Color(0xcfe9f1), V4HZ.near, V4HZ.far);   // 11차 ⑤: 판 끝부터 옅어지는 안개 (거리는 v4HzFog 가 화면마다 맞춘다)
    S.scene.onBeforeRender = v4HzFog;

    // narrow FOV + long distance → 원본 도면(map_3d_v23)과 같은 직교에 가까운 시점
    S.camera = new THREE.PerspectiveCamera(9, window.innerWidth / window.innerHeight, 1, 600);
    S.clock = new THREE.Clock();

    var hemi = new THREE.HemisphereLight(0xfffbf0, 0xcdb58c, 0.42);   /* 1단계 대개편 ① 동숲: ambient 낮춤 */
    S.scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff6e2, 0.95);   /* 1단계 대개편 ① 동숲: 진한 방향 햇살 */
    sun.position.set(-8, 16, 11);
    sun.castShadow = true;
    if (!V4Q.shadow){ sun.userData.v4qCast = true; sun.castShadow = false; }   // 8차: 저사양 시작 → 중·고로 바꾸면 v4QualityApply 가 되살린다 (빛 상태가 바뀌어야 재질도 그림자용으로 다시 준비됨)
    sun.shadow.mapSize.set(1024, 1024);   // v3.7 (#46): 2048→1024 (1/4 비용) — 맥북 M4 Pro 팬 발열 P0 해결
    sun.shadow.camera.left = -13; sun.shadow.camera.right = 13;
    sun.shadow.camera.top = 11; sun.shadow.camera.bottom = -11;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 2.6;
    S.scene.add(sun);
    S.scene.add(sun.target);
    sun.target.position.set(0, 0, 0);
    // 부드러운 전면 필 (카메라 쪽 +Z, 그림자 없음) — 얼굴·옷·백구·운동장 화사하게
    var fill = new THREE.DirectionalLight(0xffe9cc, 0.18);
    fill.position.set(2.5, 6, 15);
    S.scene.add(fill);
    var fillTarget = new THREE.Object3D(); fillTarget.position.set(0, 0.4, 0); S.scene.add(fillTarget); fill.target = fillTarget;
    // 뒤쪽 림 필 (하늘빛)
    var rim = new THREE.DirectionalLight(0xdcefff, 0.11);
    rim.position.set(7, 9, -12);
    S.scene.add(rim);
    S.lights.hemi = hemi; S.lights.sun = sun; S.lights.fill = fill; S.lights.rim = rim;
  }
  function applyTime(mode){
    S.time = mode;
    var T = MOOD[mode];
    var night = mode === 'night';
    S.scene.background = night ? S.tex.skyNight : S.tex.skyDay;
    if (S.scene.fog) S.scene.fog.color.set(T.fogColor);
    if (V4HZ.hills) V4HZ.hills.material.color.set(T.hillTint);
    S.lights.hemi.color.set(T.hemiSky);
    S.lights.hemi.groundColor.set(T.hemiGround);
    S.lights.hemi.intensity = T.hemi;
    S.lights.sun.color.set(T.sunColor);
    S.lights.sun.intensity = T.sun;
    S.lights.sun.position.set(T.sunPos[0], T.sunPos[1], T.sunPos[2]);
    S.lights.fill.color.set(T.fillColor);
    S.lights.fill.intensity = T.fill;
    S.lights.fill.position.set(T.fillPos[0], T.fillPos[1], T.fillPos[2]);
    S.lights.rim.color.set(T.rimColor);
    S.lights.rim.intensity = T.rim;
    S.lights.rim.position.set(T.rimPos[0], T.rimPos[1], T.rimPos[2]);
    S.renderer.toneMappingExposure = T.exposure;

    // v3.0 (2026-12-24 item6): 사무실동 아치등 2개(hoodL=archL · hoodR=archR) 밤 점등 —
    //   구조·위치·각도·곡선 암은 v2.8 그대로 두고, 키 매핑 누락으로 꺼져 있던 내부 발광(emissiveIntensity)·따뜻한 PointLight·바닥 빛 번짐을
    //   MOOD.night 의 'arch' 값에 연결한다 (낮 = 발광 0.12 · 빛 0 · 번짐 0 / 밤 = 발광 2.8 · 빛 0.9 · 번짐 0.34).
    function glowKind(kind){ return (kind === 'archL' || kind === 'archR') ? 'arch' : kind; }
    S.glow.pools.forEach(function(p){
      var k = T.pool[glowKind(p.key)];
      if (k != null){ p.mat.opacity = k; p.mat.visible = k > 0; }   // 꺼진 빛은 그리지 않는다
    });
    S.glow.emis.forEach(function(e){
      var k = T.emis[glowKind(e.kind)];
      if (k != null) e.mat.emissiveIntensity = k;
    });
    S.glow.points.forEach(function(p){
      var k = T.point[glowKind(p.kind)];
      if (k != null) p.light.intensity = k;
    });

    document.body.classList.toggle('night', night);
    document.body.classList.toggle('dusk', mode === 'dusk');
    var bt = document.getElementById('btn-time');
    if (bt) { bt.classList.toggle('on', night || mode === 'dusk'); bt.setAttribute('aria-pressed', (night || mode === 'dusk') ? 'true' : 'false'); }
    if (typeof v35OnTime === 'function') v35OnTime(mode);   // v3.5: 구름 색조·반딧불이·시간 칩 문구
  }
