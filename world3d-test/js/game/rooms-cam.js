/* world3d · js/game/rooms-cam.js — 방 초기화·카메라·크기 (rooms.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v52InitRooms(){
    var byId = {}; (L.cells || []).forEach(function(c){ byId[c.id] = c; });
    var dv = function(mapU){ return mapU / CO.ws; };
    function fromCell(id, name, doorSide, doorW, spots){
      var c = byId[id], uv = gUV(c.center[0], c.center[1]);
      return { id: id, name: name, u: uv[0], v: uv[1], w: wl(c.w), d: wl(c.d), doorSide: doorSide, doorPos: 0, doorW: doorW, spots: spots };
    }
    V52.rooms.jjokomi = fromCell('jjokomi', '쪼꼬미방', 'n', 0.34, [[-2.16, 0.48], [-1.98, 0.60], [-1.78, 0.46], [-1.58, 0.58], [-1.42, 0.46]]);
    V52.rooms.kkomul = fromCell('kkomul', '꼬물이방', 's', 0.34, [[-2.16, -0.48], [-1.98, -0.60], [-1.78, -0.46], [-1.58, -0.58], [-1.42, -0.46]]);
    V52.rooms.cat = fromCell('cat', '고양이방', 'w', 0.44, null);
    V52.rooms.jjokomi.camPhi = V52.rooms.kkomul.camPhi = V52.rooms.cat.camPhi = 48;   // 12차 ④: 네 방·견사 모두 48°
    V52.rooms.jjokomi.doorPos = V52.rooms.jjokomi.u;
    V52.rooms.kkomul.doorPos = V52.rooms.kkomul.u;
    V52.rooms.cat.doorPos = V52.rooms.cat.v;
    // 사무실: layout 'office' 셀(39.95)은 화장실 칸까지 포함 — 실제 판넬 방 치수(26.3 × 36.8 · u 23.15)와 같게
    V52.rooms.office = { id: 'office', name: '사무실', u: dv(23.15), v: 0, w: dv(26.3), d: dv(36.8), doorSide: 'e', doorPos: 0, doorW: 0.34, camPhi: 48,
      spots: [[1.02, -0.42], [1.40, -0.44]] };
    V52.order.forEach(function(id){
      var rm = V52.rooms[id]; if (!rm) return;
      var hu = rm.w / 2, hv = rm.d / 2, dOut = 0.20, dIn = 0.17;
      var o = { u: rm.u, v: rm.v }, i = { u: rm.u, v: rm.v };
      if (rm.doorSide === 'n'){ o.u = i.u = rm.doorPos; o.v = rm.v - hv - dOut; i.v = rm.v - hv + dIn; }
      if (rm.doorSide === 's'){ o.u = i.u = rm.doorPos; o.v = rm.v + hv + dOut; i.v = rm.v + hv - dIn; }
      if (rm.doorSide === 'w'){ o.v = i.v = rm.doorPos; o.u = rm.u - hu - dOut; i.u = rm.u - hu + dIn; }
      if (rm.doorSide === 'e'){ o.v = i.v = rm.doorPos; o.u = rm.u + hu + dOut; i.u = rm.u + hu - dIn; }
      rm.doorOut = v52L2W(o.u, o.v); rm.doorIn = v52L2W(i.u, i.v);
      var cW = v52L2W(rm.u, rm.v); rm.c = [cW.x, cW.z];
      rm.inSpot = v52L2W(rm.u, rm.v);
      rm.exitSpot = (id === 'office') ? v52L2W(2.80, 0) : v52L2W(-3.05, 0);
      if (id === 'office'){
        rm.prompts = [v52L2W(2.485 + 0.22, 0), v52L2W(2.15, 0)];   // 동쪽 개구부 바깥 · 화장실 칸 안
      } else {
        rm.prompts = [rm.doorOut];
      }
    });
  }
  function v52FitDist(rm, theta, phi, pad){
    var cam = S.camera;
    var tv = Math.tan(deg(cam.fov) / 2);
    var aspect = (cam.aspect && cam.aspect > 0) ? cam.aspect : ((window.innerWidth || 1) / (window.innerHeight || 1));
    var th = tv * aspect;
    var dir = new THREE.Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
    var fwd = dir.clone().multiplyScalar(-1);
    var r = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
    var up = new THREE.Vector3().crossVectors(r, fwd).normalize();
    var tgt = new THREE.Vector3(rm.c[0], V52.tgtY, rm.c[1]);
    var pts = [];
    [-1, 1].forEach(function(su){ [-1, 1].forEach(function(sv){ pts.push([rm.u + su * rm.w / 2, rm.v + sv * rm.d / 2, 0.04]); }); });
    [-1, 1].forEach(function(su){ pts.push([rm.u + su * rm.w / 2, rm.v - rm.d / 2, rm.h || 1.24]); });   // 뒤(북쪽) 벽 상단
    var l2w = rm.l2w || v52L2W;   // 견사는 칸마다 자기 좌표축을 쓴다
    var dmax = 4, q = new THREE.Vector3();
    pts.forEach(function(p){
      var wp = l2w(p[0], p[1]);
      q.set(wp.x - tgt.x, p[2] - tgt.y, wp.z - tgt.z);
      var qf = q.dot(fwd);
      var need = Math.max(Math.abs(q.dot(r)) / th, Math.abs(q.dot(up)) / tv) - qf;
      if (need > dmax) dmax = need;
    });
    return dmax * (pad || 1.04);
  }
  function v52CamTo(tgt, th, ph, dist, dur){
    if (!S.camera || !S.controls) return;
    var toPos = new THREE.Vector3(tgt.x + dist * Math.sin(ph) * Math.sin(th), tgt.y + dist * Math.cos(ph), tgt.z + dist * Math.sin(ph) * Math.cos(th));
    S.cameraTween = null;
    if (!dur || dur <= 0){ S.camera.position.copy(toPos); S.controls.target.copy(tgt); V52.camT = null; return; }
    V52.camT = { t: 0, dur: dur, fromPos: S.camera.position.clone(), toPos: toPos, fromTgt: S.controls.target.clone(), toTgt: tgt.clone() };
  }
  function v52CamStep(dt){
    var tw = V52.camT; if (!tw) return;
    tw.t = Math.min(1, tw.t + dt / tw.dur);
    var e = 1 - Math.pow(1 - tw.t, 3);
    S.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
    S.controls.target.lerpVectors(tw.fromTgt, tw.toTgt, e);
    if (tw.t >= 1){ V52.camT = null; var f = V52.camDone; V52.camDone = null; if (f){ try { f(); } catch (e0) {} } }
  }
  function v52CamSnap(){
    if (V52.camSave || !S.camera || !S.controls) return;
    var tw = S.cameraTween;
    V52.camSave = { pos: (tw ? tw.toPos : S.camera.position).clone(), tgt: (tw ? tw.toTarget : S.controls.target).clone(),
      delta: CAMROT.delta, dphi: CAMROT.dphi, fit: S.fitRef, view: fitDist(S.viewKey), min: S.controls.minDistance, max: S.controls.maxDistance };
  }
  function v52OnResize(){
    if (!V52.inited || !(V52.active || V52.kennel)) return false;
    var rm = V52.active ? V52.rooms[V52.active] : V52.kennel.rm; if (!rm || !S.camera || !S.controls) return false;
    V52.camPhi = rm.camPhi || 48;
    var th = V52.camTheta + CAMROT.delta, ph = deg(V52.camPhi) + (CAMROT.dphi || 0);
    var d = v52FitDist(rm, V52.camTheta, deg(V52.camPhi), rm.pad || 1.04);
    var tgt = new THREE.Vector3(rm.c[0], V52.tgtY, rm.c[1]);
    S.camera.position.set(tgt.x + d * Math.sin(ph) * Math.sin(th), tgt.y + d * Math.cos(ph), tgt.z + d * Math.sin(ph) * Math.cos(th));
    S.controls.target.copy(tgt);
    S.controls.minDistance = 1.2; S.controls.maxDistance = Math.max(60, d * 2);
    V52.camT = null;
    return true;
  }
  function v52Count(id){
    try {
      if (typeof V4DOGS !== 'undefined' && V4DOGS && V4DOGS.rows) return V4DOGS.rows.filter(function(d){ return String(d.room || '') === id; }).length;
    } catch (e) {}
    return (V52.dogs[id] || []).length;
  }
