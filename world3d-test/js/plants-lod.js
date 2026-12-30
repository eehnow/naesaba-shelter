/* 작물 가볍게 그리기 — 심은 칸이 아무리 많아도 폰이 그리는 양을 묶어 둔다. 저장·성장·수확 규칙과는 무관(보이는 것만).
   · 가까이: 화면에 들어온 칸만 그린다. 모양은 폰 화면에서 구분되는 만큼만 촘촘하게.
   · 멀리(지도를 넓게 볼 때): 칸마다 그리지 않고 종류마다 한 묶음으로, 아주 단순한 모양으로.
   · 보통 거리(처음 보이는 화면)와 약한 폰: 중간 모양, 멀리서는 포기 수 절반. */
(function(){
  'use strict';
  var C = null, T = null, due = 0, sig = -1, far = false, fine = false, ROOT = null, sets = {}, fr = null, mt = null, sp = null, NEAR = 0.022, MID = 0.05, FAR = 0.12, info = { mode: 'near', shown: 0, batches: 0 };
  function size(key, tp){ var tree = /tree_|_tree/.test(key), h = tree ? 1.6 : 0.6; return h * Math.max(tp.sx, tp.sy, tp.sz) / tp.sy; }   // 심었을 때 대강의 크기(wu)
  /* 모양 준비: 모델마다 한 번 — 가까이용은 원래 것을 솎고, 멀리용은 점 자료를 같이 쓰는 단순한 삼각형 목록 */
  function prep(key, tp){
    if (tp.lod) return tp; tp.lod = true; var s = size(key, tp), B = window.V4BATCH;
    tp.farGeo = B.thinCopy(tp.geo, Math.max(4, Math.min(12, Math.round(s / FAR))), 3); tp.midGeo = B.thinCopy(tp.geo, Math.max(8, Math.min(30, Math.round(s / MID))), 6); B.thin(tp.geo, Math.max(12, Math.min(72, Math.round(s / NEAR)))); return tp;
  }
  function near(tp){ return fine ? tp.geo : tp.midGeo; }
  function ppw(){ var c = C.camera(), t = C.target(); return C.height() / (2 * Math.tan(c.fov * Math.PI / 360) * c.position.distanceTo(t)); }   // 1wu 가 화면에서 몇 점인가
  function signature(L){ var s = 0; for (var i = 0; i < L.length; i++) if (L[i].mesh) s = (s * 31 + L[i].seq * 7 + i + 1) | 0; return s; }
  function rebuild(L){
    var by = {}, m = new T.Matrix4(), q = new T.Matrix4(), k; for (var i = 0; i < L.length; i++){ var g = L[i].mesh, n = g && g.userData.lod; if (!n) continue; (by[n.key] = by[n.key] || { tp: n.tp, list: [] }).list.push([L[i], n.inst]); }
    Object.keys(sets).forEach(function(key){ if (!by[key]){ ROOT.remove(sets[key]); sets[key].dispose(); delete sets[key]; } });
    for (k in by){
      var B = by[k], half = C.low() && !/tree_/.test(k), total = 0; B.list.forEach(function(e){ total += half ? Math.ceil(e[1].count / 2) : e[1].count; });
      var S = sets[k]; if (!S || S.cap < total){ if (S){ ROOT.remove(S); S.dispose(); } S = sets[k] = new T.InstancedMesh(B.tp.farGeo, B.tp.mat, Math.ceil(total * 1.25) + 4); S.cap = Math.ceil(total * 1.25) + 4; S.name = 'v4plantsfar'; S.frustumCulled = false; S.castShadow = S.receiveShadow = false; ROOT.add(S); }
      var o = 0; B.list.forEach(function(e){ var sl = e[0]; sl.anchor.updateMatrixWorld(); q.makeRotationY(sl.mesh.rotation.y).premultiply(sl.anchor.matrixWorld); for (var j = 0; j < e[1].count; j += half ? 2 : 1){ e[1].getMatrixAt(j, m); S.setMatrixAt(o++, m.premultiply(q)); } }); S.count = o; S.instanceMatrix.needsUpdate = true;
    }
    info.batches = Object.keys(sets).length;
  }
  function tick(dt){
    if (!C || (due -= dt) > 0) return; due = 0.12; var L = C.slots(), p = ppw(), i; far = far ? p < 25 : p < 22; fine = !C.low() && (fine ? p > 62 : p > 70); info.mode = far ? 'far' : fine ? 'near' : 'mid'; ROOT.visible = far;
    if (far){ var s = signature(L); if (s !== sig){ sig = s; rebuild(L); } info.shown = 0; for (i = 0; i < L.length; i++) if (L[i].mesh) L[i].mesh.visible = false; return; }
    var c = C.camera(); c.updateMatrixWorld(); fr.setFromProjectionMatrix(mt.multiplyMatrices(c.projectionMatrix, mt.copy(c.matrixWorld).invert())); info.shown = 0;
    for (i = 0; i < L.length; i++){ var g = L[i].mesh; if (!g) continue; sp.center.set(L[i].x, 0.7, L[i].z); sp.radius = 1.9; g.visible = fr.intersectsSphere(sp); if (g.visible){ info.shown++; var n = g.userData.lod, w = n && near(n.tp); if (n && n.inst.geometry !== w) n.inst.geometry = w; } }
  }
  window.V4PLOD = { init: function(c){ T = window.THREE; C = c; ROOT = new T.Group(); ROOT.name = 'v4plantsfar'; ROOT.visible = false; c.scene.add(ROOT); fr = new T.Frustum(); mt = new T.Matrix4(); sp = new T.Sphere(); }, prep: prep, near: near, tick: tick, now: function(){ due = 0; tick(1); }, info: info };
})();
