/* world3d · js/game/wb-util.js — 기본 유틸·캔버스·도형 (world-build.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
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
