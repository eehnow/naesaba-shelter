/* world3d · js/game/props-sync.js — 소품 위치 동기화·저장·푸시 (props.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4Norm(a){ a = a % 360; return a < 0 ? a + 360 : a; }
  function v4GridBase(){ try { if (typeof v37KBdeg === 'function') return v4Norm(v37KBdeg()); } catch (e) {} return 0; }
  function v4RelOf(rotDeg){ return v4Norm(rotDeg - v4GridBase()); }
  function v4RelDegOf(rotDeg){ return (Math.round(v4RelOf(rotDeg) / 90) * 90) % 360; }
  function v4RelDisp(rotDeg){ var r = v4RelOf(rotDeg); return Math.round(r * 10) / 10; }   // v4.19 (64번): 1° 슬라이드 각도 표시 (반올림 없음)
  function v4AbsOf(relDeg){ return v4Norm(v4GridBase() + relDeg); }
  function v4IsGridRot(rotDeg){
    var r = v4RelOf(rotDeg);
    return Math.abs(r - Math.round(r / 90) * 90) < 0.08;
  }
  function v4GridStep(rotDeg, dir){
    var r = v4RelOf(rotDeg), n;
    if (dir < 0) n = (((Math.ceil((r - 0.05) / 90) - 1) % 4) + 4) % 4;
    else n = (((Math.floor((r + 0.05) / 90) + 1) % 4) + 4) % 4;
    return v4AbsOf(n * 90);
  }
  function v4PropEntry(pr){
    var e = { x: Math.round(pr.x * 1000) / 1000, z: Math.round(pr.z * 1000) / 1000, stored: pr.stored ? 1 : 0, t: pr.t || 0 };
    if (pr.deleted) e.d = 1;   // v4.11: 운영자 영구 삭제(기록은 log 에 보존)
    if (pr.by) e.by = pr.by;   // 동전으로 후원한 사람 · 산 때
    if (pr.b) e.b = pr.b;
    if (v4IsGridRot(pr.rotDeg)){ e.rot = v4RelDegOf(pr.rotDeg); e.g = 1; }   // rot = 견사 가로 기준 0/90/180/270
    else e.rot = Math.round(pr.rotDeg * 1000) / 1000;   // v4.19 (64번): 1° 슬라이드 미세 각도 반올림 없이 그대로 저장
    return e;
  }
  function v4PropVis(pr, show){
    if (!pr) return;
    if (pr.picked) show = false;   // 방금 뽑은 풀 (v4WeedRegrow 때 다시)
    if (pr.mesh) pr.mesh.visible = !!show;
    if (pr.hitGroup) pr.hitGroup.visible = !!show;
    else if (pr.hit) pr.hit.visible = !!show;
  }
  function v4PropApplyEntry(pr, e){
    if (!pr || !e) return false;
    if (isFinite(e.x) && isFinite(e.z)){ pr.x = +e.x; pr.z = +e.z; }
    if (e.g === 1 && isFinite(e.rot)) pr.rotDeg = v4AbsOf(+e.rot);
    else if (isFinite(e.rot)) pr.rotDeg = +e.rot;
    else if (isFinite(e.rotY)) pr.rotDeg = +e.rotY;
    pr.deleted = !!e.d;
    pr.stored = !!e.stored || pr.deleted;
    pr.t = +e.t || 0;
    if (e.by) pr.by = String(e.by).slice(0, 24);
    if (e.b) pr.b = +e.b || 0;
    if (pr.mesh){
      pr.mesh.position.set(pr.x, pr.mesh.position.y, pr.z);
      pr.mesh.rotation.y = deg(pr.rotDeg);
    }
    v4PropVis(pr, !pr.stored && !pr.deleted);
    try { v36SyncHit(pr); } catch (e1) {}
    rebuildPropColliders();
    return true;
  }
  function v4PropsLocalMap(){
    var o = {};
    for (var i = 0; i < OP_PROPS.length; i++){
      var k = OP_PROPS[i], pr = OP.props[k]; if (!pr || !pr.mesh || pr.sim) continue;
      o[k] = v4PropEntry(pr);
    }
    return o;
  }
  function v4PropsMerge(a, b){
    var out = {}, k;
    if (a) for (k in a){ if (Object.prototype.hasOwnProperty.call(a, k)) out[k] = a[k]; }
    if (b) for (k in b){
      if (!Object.prototype.hasOwnProperty.call(b, k)) continue;
      var eb = b[k], ea = out[k];
      if (!ea || ((eb && eb.t) || 0) > ((ea && ea.t) || 0)) out[k] = eb;
    }
    return out;
  }
  function v4LogMerge(a, b){
    var out = { deleted: {} };
    function pull(x){ if (x && x.deleted) for (var k in x.deleted){ if (!Object.prototype.hasOwnProperty.call(x.deleted, k)) continue; var e = x.deleted[k]; var o = out.deleted[k]; if (!o || ((e && e.at) || 0) > ((o && o.at) || 0)) out.deleted[k] = e; } }
    pull(a); pull(b);
    return out;
  }
  function v4PropsApplyMap(map){
    if (!map) return 0;
    var n = 0, k;
    for (k in map){
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      var pr = OP.props[k]; if (!pr || !pr.mesh) continue;
      var e = map[k]; if (!e || !isFinite(e.x) || !isFinite(e.z)) continue;
      if (((+e.t) || 0) <= (pr.t || 0)) continue;
      v4PropApplyEntry(pr, e);
      try { if (typeof ST !== 'undefined' && ST.data){ ST.data.props = ST.data.props || {}; ST.data.props[k] = e; } } catch (e0) {}
      n++;
    }
    if (n){ try { opSave(); } catch (e1) {} try { rebuildPropColliders(); } catch (e2) {} if (NAV.ready) navBuild(); }
    v4GiveSync();
    return n;
  }
  function v4PsFail(){ V4PS.failAt = Date.now(); try { w3pErr('w3dprops', 30000); } catch (e) {} }
  function v4PropSave(key){
    var pr = OP.props[key]; if (!pr) return;
    if (!pr.t) pr.t = Date.now();
    if (pr.sim){ v4Sim().props[key] = v4PropEntry(pr); v4SimSave(); return; }   // 시험으로 산 물건은 공용 운동장에 올리지 않는다
    try { v36PropsSync(key); } catch (e) {}
    try { opSave(); } catch (e2) {}
    v4PropsSchedulePush();
  }
  function v4PropsSchedulePush(){
    V4PS.dirty = true;
    if (!NET.loggedIn || NET.sim) return;   // 게스트·오프라인: 로컬 캐시만 — 로그인하면 다음 동기화에 합류
    if (V4PS.pushT) clearTimeout(V4PS.pushT);
    V4PS.pushT = setTimeout(function(){ V4PS.pushT = null; v4PropsPush(); }, 1200);   // 1.2초 디바운스
  }
  function v4PropsPush(){
    if (!NET.loggedIn || NET.sim) return false;
    if (V4PS.pushBusy){ v4PropsSchedulePush(); return false; }
    var localAll = v4PropsLocalMap(), local = {}, kk = 0, lk;
    for (lk in localAll){ if (Object.prototype.hasOwnProperty.call(localAll, lk) && ((localAll[lk].t) || 0) > 0){ local[lk] = localAll[lk]; kk++; } }   // 바뀐 소품(t>0)만 — 기본값은 올리지 않아 Egress 절약
    if (!kk){ V4PS.dirty = false; return false; }
    V4PS.pushBusy = true;
    sbReq('GET', 'app_config', 'select=value&key=eq.' + V4_PS_KEY + '&limit=1', null, null).then(function(rows){
      var rv = (Array.isArray(rows) && rows[0]) ? rows[0].value : null;
      if (typeof rv === 'string'){ try { rv = JSON.parse(rv); } catch (e0) { rv = null; } }
      var rvObj = (rv && typeof rv === 'object') ? rv : {};
      var remote = (rvObj.props && typeof rvObj.props === 'object') ? rvObj.props : {};
      var merged = v4PropsMerge(remote, local);   // 다른 사람이 먼저 바꾼 것 보존 (t 최신 승)
      var mergedLog = v4LogMerge(rvObj.log, V4PS.log);   // v4.11: 삭제된 오브제의 후원 기록(log) 보존
      if (mergedLog.deleted && Object.keys(mergedLog.deleted).length) V4PS.log = mergedLog;
      return sbPost('app_config', 'on_conflict=key', { key: V4_PS_KEY, value: { v: 1, props: merged, log: mergedLog }, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal').then(function(){
        V4PS.shared = v4PropsMerge(V4PS.shared || {}, merged);
        V4PS.loaded = true; V4PS.pushBusy = false; V4PS.dirty = false; V4PS.lastPush = Date.now();
        try { w3pOK('w3dprops'); } catch (e1) {}
      }, function(){ V4PS.pushBusy = false; v4PsFail(); });
    }, function(){ V4PS.pushBusy = false; v4PsFail(); });
    return true;
  }
  function v4PropsPull(force){
    if (V4PS.pullBusy) return;
    var now = Date.now();
    if (!force && now - V4PS.lastPull < 25000) return;
    if (w3pWait('w3dprops')) return;
    V4PS.pullBusy = true; V4PS.lastPull = now;
    sbGet('app_config', 'select=value&key=eq.' + V4_PS_KEY + '&limit=1').then(function(rows){
      V4PS.pullBusy = false;
      var rv = (Array.isArray(rows) && rows[0]) ? rows[0].value : null;
      if (typeof rv === 'string'){ try { rv = JSON.parse(rv); } catch (e0) { rv = null; } }
      var rvObj = (rv && typeof rv === 'object') ? rv : {};
      if (rvObj.log && rvObj.log.deleted) V4PS.log = v4LogMerge(V4PS.log, rvObj.log);
      var remote = (rvObj.props && typeof rvObj.props === 'object') ? rvObj.props : null;
      if (!remote) return;
      V4PS.shared = v4PropsMerge(V4PS.shared || {}, remote);
      V4PS.loaded = true;
      v4PropsApplyMap(remote);
      /* 게스트 중 바꾼 로컬 변경이 있고 지금 로그인돼 있으면 합류 (실패 후 2분 쿨다운) */
      if (V4PS.dirty && NET.loggedIn && !NET.sim && !V4PS.pushBusy && !V4PS.pushT && (Date.now() - V4PS.failAt > 120000)){
        V4PS.pushT = setTimeout(function(){ V4PS.pushT = null; v4PropsPush(); }, 300);
      }
    }, function(){ V4PS.pullBusy = false; v4PsFail(); });
  }
  function v4PropsStart(){
    if (V4PS.timer) return;
    V4PS.timer = setInterval(function(){ if (!document.hidden) v4PropsPull(); }, 30000);
    setTimeout(function(){ v4PropsPull(true); }, 1800);
    try {
      document.addEventListener('visibilitychange', function(){ if (!document.hidden && Date.now() - V4PS.lastPull > 24000) v4PropsPull(true); });
      window.addEventListener('online', function(){ v4PropsPull(true); });
    } catch (e) {}
  }
