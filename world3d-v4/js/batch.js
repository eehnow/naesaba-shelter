/* 움직이지 않는 건물·펜스를 재질별로 한 덩어리씩 묶어 그린다 (보이는 모습 그대로 · 그리기 횟수만 줄어 발열↓).
   · 원래 메시는 장면에 그대로 있고 그리기에서만 빠진다 → 좌표·충돌·탭은 전과 같다.
   · 묶지 않는 것: 문짝, 옮길 수 있는 소품, 흐려지는 벽(실내 시점), 투명한 유리.
   · open(그룹) = 그 그룹만 묶음에서 빼 원래 메시로 그린다(견사 안 시점에서 앞 펜스를 흐리게 할 때) · close() = 되돌린다. */
(function(){
  'use strict';
  var SETS = [], OPEN = [];
  function build(scene, roots, skip){
    var T = window.THREE, bins = {}, n = 0;
    roots.forEach(function(root){
      root.updateMatrixWorld(true);
      (function walk(o){
        if (!o.visible || skip(o)) return;
        if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.material.transparent && o.geometry.attributes.position){
          var w = Math.floor((root.position.x + 40) / 5), k = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, w].join('|');
          (bins[k] = bins[k] || []).push({ o: o, root: root });
        }
        o.children.forEach(walk);
      })(root);
    });
    Object.keys(bins).forEach(function(k){
      var L = bins[k]; if (L.length < 2) return;
      var nv = 0, ni = 0;
      L.forEach(function(e){ var g = e.o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
      var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = 0, x = 0, a = new T.Vector3(), nm = new T.Matrix3(), R = [];
      L.forEach(function(e){
        var g = e.o.geometry, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, m = e.o.matrixWorld, flip = m.determinant() < 0, i, c = g.index ? g.index.count : p.count, x0 = x;
        nm.getNormalMatrix(m);
        for (i = 0; i < p.count; i++){
          a.fromBufferAttribute(p, i).applyMatrix4(m); P[(v + i) * 3] = a.x; P[(v + i) * 3 + 1] = a.y; P[(v + i) * 3 + 2] = a.z;
          if (q){ a.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N[(v + i) * 3] = a.x; N[(v + i) * 3 + 1] = a.y; N[(v + i) * 3 + 2] = a.z; }
          if (u){ U[(v + i) * 2] = u.getX(i); U[(v + i) * 2 + 1] = u.getY(i); }
        }
        for (i = 0; i < c; i++) I[x + i] = v + (g.index ? g.index.getX(i) : i);
        if (flip) for (i = 0; i < c; i += 3){ var t = I[x + i]; I[x + i] = I[x + i + 1]; I[x + i + 1] = t; }
        v += p.count; x += c; R.push({ root: e.root, a: x0, b: x }); e.o.layers.disable(0); n++;
      });
      var G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(new T.BufferAttribute(I, 1));
      var h = L[0].o, M = new T.Mesh(G, h.material); M.castShadow = h.castShadow; M.receiveShadow = h.receiveShadow; M.renderOrder = h.renderOrder; M.matrixAutoUpdate = false; M.name = 'v4batch'; scene.add(M);
      SETS.push({ mesh: M, ranges: R, list: L });
    });
    API.info = { meshes: n, batches: SETS.length };
    return API.info;
  }
  function each(root, on){
    SETS.forEach(function(s){
      var ix = s.mesh.geometry.index, hit = false;
      s.ranges.forEach(function(r, i){
        if (r.root !== root) return; hit = true;
        if (on){ r.keep = ix.array.slice(r.a, r.b); ix.array.fill(0, r.a, r.b); s.list[i].o.layers.enable(0); }
        else { ix.array.set(r.keep, r.a); r.keep = null; s.list[i].o.layers.disable(0); }
      });
      if (hit) ix.needsUpdate = true;
    });
  }
  /* 멀리서 흐릿하게만 보이는 그림자용 — 격자로 점을 모아 삼각형을 1/10 이하로 (모양 자리는 그대로) */
  function lite(g, n){
    var T = window.THREE, p = g.attributes.position, ix = g.index, c = ix ? ix.count : p.count, map = {}, P = [], W = [], I = [], seen = {}, of = new Int32Array(p.count), i, j;
    if (c / 3 < 1800) return g;
    if (!g.boundingBox) g.computeBoundingBox();
    var b = g.boundingBox, s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / n || 1;
    for (i = 0; i < p.count; i++){
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.floor((x - b.min.x) / s) + ',' + Math.floor((y - b.min.y) / s) + ',' + Math.floor((z - b.min.z) / s);
      if ((j = map[k]) == null){ j = map[k] = W.length; W.push(0); P.push(0, 0, 0); }
      W[j]++; P[j * 3] += x; P[j * 3 + 1] += y; P[j * 3 + 2] += z; of[i] = j;
    }
    for (j = 0; j < W.length; j++){ P[j * 3] /= W[j]; P[j * 3 + 1] /= W[j]; P[j * 3 + 2] /= W[j]; }
    for (i = 0; i < c; i += 3){
      var q = [0, 1, 2].map(function(e){ return of[ix ? ix.getX(i + e) : i + e]; }); if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue;
      var id = q.slice().sort(function(m, l){ return m - l; }).join(); if (seen[id]) continue; seen[id] = 1; I.push(q[0], q[1], q[2]);
    }
    var G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setIndex(I); return G;
  }
  /* 작은 자연물 모형의 삼각형 솎기 — 같은 칸(크기 1/n)·같은 그림 조각의 점을 하나로 모은다.
     점 자료(그림 자리·법선)는 그대로 두고 삼각형 목록만 새로 쓰므로 색과 무늬가 남는다. 모양당 한 번만. */
  function thinCopy(g, n, tile){ var c = new window.THREE.BufferGeometry(), k; for (k in g.attributes) c.setAttribute(k, g.attributes[k]); if (g.index) c.setIndex(g.index); return thin(c, n, tile); }   // 점 자료를 같이 쓰는 단순한 사본
  function thin(g, n, tile){   // tile = 그림을 나누는 칸 수(작을수록 더 과감하게)
    tile = tile || 10;
    var T = window.THREE, p = g.attributes.position, uv = g.attributes.uv, ix = g.index, c = ix ? ix.count : p.count, map = {}, of = new Uint32Array(p.count), I = [], seen = {}, i, j;
    if (g.userData.thin || c / 3 < 400) return g; g.userData.thin = c / 3; g.computeBoundingBox();
    var b = g.boundingBox, s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / n || 1;
    for (i = 0; i < p.count; i++){
      var k = Math.floor((p.getX(i) - b.min.x) / s) + ',' + Math.floor((p.getY(i) - b.min.y) / s) + ',' + Math.floor((p.getZ(i) - b.min.z) / s) + (uv ? ',' + Math.floor(uv.getX(i) * tile) + ',' + Math.floor(uv.getY(i) * tile) : '');
      of[i] = (j = map[k]) == null ? (map[k] = i) : j;
    }
    for (i = 0; i < c; i += 3){
      var q0 = of[ix ? ix.getX(i) : i], q1 = of[ix ? ix.getX(i + 1) : i + 1], q2 = of[ix ? ix.getX(i + 2) : i + 2]; if (q0 === q1 || q1 === q2 || q0 === q2) continue;
      var id = Math.min(q0, q1, q2) + ',' + Math.max(q0, q1, q2) + ',' + (q0 + q1 + q2); if (seen[id]) continue; seen[id] = 1; I.push(q0, q1, q2);
    }
    g.setIndex(I); return g;
  }
  var API = window.V4BATCH = { info: null, build: build, lite: lite, thin: thin, thinCopy: thinCopy,
    open: function(root){ if (OPEN.indexOf(root) < 0){ OPEN.push(root); each(root, true); } },
    close: function(){ OPEN.forEach(function(r){ each(r, false); }); OPEN = []; } };
})();
