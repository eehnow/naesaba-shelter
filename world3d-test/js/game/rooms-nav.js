/* world3d · js/game/rooms-nav.js — 방 경계 자르기·길 찾기 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v52L2W(u, v){
    var gx = wx(GW.cx), gz = wz(GW.cy);
    return { x: gx + u * GW.ux + v * GW.vx, z: gz + u * GW.uy + v * GW.vy };
  }
  function v52W2L(x, z){
    var gx = wx(GW.cx), gz = wz(GW.cy), dx = x - gx, dz = z - gz;
    return { u: dx * GW.ux + dz * GW.uy, v: dx * GW.vx + dz * GW.vy };
  }
  function v52CutMaterial(baseMat, rooms, followPanel){
    var c = baseMat.clone();
    var en = { mat: c, baseOp: baseMat.opacity, baseOpaque: !baseMat.transparent && baseMat.opacity >= 0.999,
      rooms: (typeof rooms === 'string') ? [rooms] : rooms.slice(), meshes: [], cur: 1 };
    if (followPanel){ en.followPanel = true; try { regEmis(c, 'roomWall'); } catch (e) {} }
    V52CUT.mats.push(en);
    return en;
  }
  function v52CutBind(mesh, en){
    if (!mesh || !mesh.isMesh || !en) return;
    mesh.material = en.mat; en.meshes.push(mesh);
    V52CUT.meshes.push({ mesh: mesh, en: en });
  }
  function v52CutObject(rooms, obj){
    if (!obj) return obj;
    var map = {};
    obj.traverse(function(o){
      if (!o.isMesh || !o.material) return;
      var m = o.material, en = map[m.uuid];
      if (!en){
        en = v52CutMaterial(m, rooms, false);
        map[m.uuid] = en;
        try { if (typeof winGlassMat === 'function' && (m === winGlassMat() || m === winDoorGlassMat())) regEmis(en.mat, 'win'); } catch (e) {}
      }
      o.material = en.mat; en.meshes.push(o);
      V52CUT.meshes.push({ mesh: o, en: en });
    });
    return obj;
  }
  function v52ApplyCut(en){
    var m = en.mat, c = en.cur;
    if (en.baseOpaque){ if (c >= 0.999){ if (m.transparent) m.transparent = false; } else if (!m.transparent) m.transparent = true; }
    m.opacity = en.baseOp * c;
    var vis = c > 0.02;
    for (var i = 0; i < en.meshes.length; i++) if (en.meshes[i].visible !== vis) en.meshes[i].visible = vis;
  }
  function v52Narrow(x, z){
    if (!GW) return false;
    var l = v52W2L(x, z), HU = GW.halfU;
    if (Math.abs(l.u) <= HU - 0.005 && Math.abs(l.v) <= 0.92) return true;
    if (l.u >= -3.05 && l.u <= -HU && Math.abs(l.v) <= 0.30) return true;
    if (l.u >= HU && l.u <= 3.05 && Math.abs(l.v) <= 0.30) return true;
    return false;
  }
  function v52NavCarve(blk){
    if (!CO || !GW || !NAV.nx || !COLL.segs.length) return 0;
    var nx = NAV.nx, nz = NAV.nz, cell = NAV.cell, x0 = NAV.x0, z0 = NAV.z0;
    var HU = GW.halfU;
    var bb = [[-3.05, -0.95], [3.05, -0.95], [3.05, 0.95], [-3.05, 0.95]].map(function(p){ return v52L2W(p[0], p[1]); });
    var minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    bb.forEach(function(p){ if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x; if (p.z < minz) minz = p.z; if (p.z > maxz) maxz = p.z; });
    var i0 = Math.max(0, Math.floor((minx - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((maxx - x0) / cell));
    var j0 = Math.max(0, Math.floor((minz - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((maxz - z0) / cell));
    var segs = [];
    for (var s = 0; s < COLL.segs.length; s++){
      var sg = COLL.segs[s];
      if (Math.min(sg.ax, sg.bx) > maxx + 0.15 || Math.max(sg.ax, sg.bx) < minx - 0.15 || Math.min(sg.az, sg.bz) > maxz + 0.15 || Math.max(sg.az, sg.bz) < minz - 0.15) continue;
      segs.push(sg);
    }
    var R = 0.12, R2 = R * R, n = 0;
    for (var j = j0; j <= j1; j++){
      var cz = z0 + (j + 0.5) * cell;
      for (var i = i0; i <= i1; i++){
        var k = j * nx + i;
        if (!blk[k]) continue;
        var cx = x0 + (i + 0.5) * cell;
        var l = v52W2L(cx, cz);
        var inArea = (Math.abs(l.u) <= HU - 0.005 && Math.abs(l.v) <= 0.92) ||
          (l.u >= -3.05 && l.u <= -HU && Math.abs(l.v) <= 0.30) ||
          (l.u >= HU && l.u <= 3.05 && Math.abs(l.v) <= 0.30);
        if (!inArea) continue;
        var ok = true;
        for (var q = 0; q < segs.length; q++){
          var s2 = segs[q], dx = s2.bx - s2.ax, dz = s2.bz - s2.az, L2 = dx * dx + dz * dz || 1e-9;
          var t = ((cx - s2.ax) * dx + (cz - s2.az) * dz) / L2; if (t < 0) t = 0; else if (t > 1) t = 1;
          var ex = cx - (s2.ax + t * dx), ez = cz - (s2.az + t * dz);
          if (ex * ex + ez * ez < R2){ ok = false; break; }
        }
        if (ok){ blk[k] = 0; n++; }
      }
    }
    return n;
  }
  function v52SmoothRoute(pts){
    if (!pts || pts.length < 3) return pts;
    var any = false;
    for (var i = 0; i < pts.length; i++){ if (v52Narrow(pts[i].x, pts[i].z)){ any = true; break; } }
    if (!any) return pts;
    var minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (var j = 0; j < pts.length; j++){ if (pts[j].x < minx) minx = pts[j].x; if (pts[j].x > maxx) maxx = pts[j].x; if (pts[j].z < minz) minz = pts[j].z; if (pts[j].z > maxz) maxz = pts[j].z; }
    var segs = [];
    for (var q = 0; q < COLL.segs.length; q++){
      var sg = COLL.segs[q];
      if (Math.min(sg.ax, sg.bx) > maxx + 0.1 || Math.max(sg.ax, sg.bx) < minx - 0.1 || Math.min(sg.az, sg.bz) > maxz + 0.1 || Math.max(sg.az, sg.bz) < minz - 0.1) continue;
      segs.push(sg);
    }
    function lineOk(a, b){
      var R = 0.125;
      for (var i = 0; i < segs.length; i++){
        var s = segs[i];
        if (segCross(a.x, a.z, b.x, b.z, s.ax, s.az, s.bx, s.bz)) return false;
        if (segPtDist(a.x, a.z, s.ax, s.az, s.bx, s.bz) < R) return false;
        if (segPtDist(b.x, b.z, s.ax, s.az, s.bx, s.bz) < R) return false;
        if (segPtDist(s.ax, s.az, a.x, a.z, b.x, b.z) < R) return false;
        if (segPtDist(s.bx, s.bz, a.x, a.z, b.x, b.z) < R) return false;
      }
      return true;
    }
    var out = [pts[0]], cur = 0;
    while (cur < pts.length - 1){
      var far = cur + 1;
      for (var k = pts.length - 1; k > cur + 1; k--){ if (lineOk(pts[cur], pts[k])){ far = k; break; } }
      out.push(pts[far]); cur = far;
    }
    return out;
  }
