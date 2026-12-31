/* world3d · js/game/wb-tex.js — 텍스처 만들기(격자·패널·문·판자·하늘) (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
