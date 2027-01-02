/* world3d-test · js/game/garden-shared.js — 모두가 함께 쓰는 공용 밭(작물)
   · 저장: Supabase app_config 'world3d_garden_shared' 한 곳 (모든 유저 공유)
   · 값: { v:1, slots:{id:{p,w,sp,lsp,nb,u}}, del:{id:삭제시각} }
   · 충돌: 슬롯별 최신 u(또는 p) 승, 삭제 tombstone이 더 최신이면 삭제 유지 */
'use strict';
  function v4GsSlotTs(rec){ return rec ? (Number(rec.u) || Number(rec.p) || 0) : 0; }
  function v4GsNorm(rv){
    if (typeof rv === 'string'){ try { rv = JSON.parse(rv); } catch (e) { rv = null; } }
    if (!rv || typeof rv !== 'object') rv = {};
    return { slots: (rv.slots && typeof rv.slots === 'object') ? rv.slots : {}, del: (rv.del && typeof rv.del === 'object') ? rv.del : {} };
  }
  function v4GsMerge(remote, localSlots, localDel){
    var rs = remote.slots || {}, rd = remote.del || {}, outS = {}, outD = {}, keys = {};
    Object.keys(rs).forEach(function(k){ keys[k] = 1; });
    Object.keys(localSlots || {}).forEach(function(k){ keys[k] = 1; });
    Object.keys(rd).forEach(function(k){ var t = Number(rd[k]) || 0; if (t > (outD[k] || 0)) outD[k] = t; });
    Object.keys(localDel || {}).forEach(function(k){ var t = Number(localDel[k]) || 0; if (t > (outD[k] || 0)) outD[k] = t; });
    Object.keys(keys).forEach(function(k){
      var a = rs[k], b = localSlots ? localSlots[k] : null, ta = v4GsSlotTs(a), tb = v4GsSlotTs(b), pick = null;
      if (a && b){
        var pa = Number(a.p) || 0, pb = Number(b.p) || 0, wa = (a.w || []).length, wb = (b.w || []).length;
        if (pa !== pb) pick = pb > pa ? b : a;   // 더 나중에 심은 쪽
        else if (ta !== tb) pick = tb > ta ? b : a;
        else if (a.sp && b.sp !== a.sp && wa >= wb) pick = a;   // 같은 시각이면 먼저 올라간 종으로 맞춘다
        else pick = wb >= wa ? b : a;
      }
      else pick = b || a || null;
      if (!pick) return;
      var ts = v4GsSlotTs(pick);
      if (outD[k] && outD[k] >= (Number(pick.p) || ts)) return;   // 심은 뒤에 수확한 칸은 되살리지 않는다
      outS[k] = pick;
    });
    return { slots: outS, del: outD };
  }
  function v4GsApply(merged){
    if (!ST.data) stLoadLocal();
    if (!ST.data) return;
    ST.applying = true;
    try { ST.data.slots = merged.slots || {}; ST.data.slotDel = merged.del || {}; } finally { ST.applying = false; }
    try { localStorage.setItem('naesaba-v4-slots-backup', JSON.stringify(ST.data.slots)); } catch (eBk) {}
    try { var S0 = w3dStoreExt(); if (S0 && typeof S0.save === 'function') S0.save(ST.data); } catch (eSv) {}
    try { stApplyAll(); } catch (eAp) {}
  }
  function v4GsGetRow(){
    return sbGet('app_config', 'select=value&key=eq.' + V4GS.key + '&limit=1').then(function(rows){
      return (Array.isArray(rows) && rows[0]) ? v4GsNorm(rows[0].value) : { slots: {}, del: {} };
    });
  }
  function v4GsSend(merged){
    var val = { v: 1, slots: merged.slots || {}, del: merged.del || {}, updated_at: Date.now() };
    return sbPost('app_config', 'on_conflict=key', { key: V4GS.key, value: val, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
  }
  function v4GsPull(){
    if (V4GS.busy || !ST.data) return;
    V4GS.busy = true; V4GS.lastPull = Date.now();
    v4GsGetRow().then(function(rem){
      var local = v4GsMerge(rem, ST.data.slots || {}, ST.data.slotDel || {});
      var diff = JSON.stringify(local.slots) !== JSON.stringify(rem.slots) || JSON.stringify(local.del) !== JSON.stringify(rem.del);
      v4GsApply(local);
      V4GS.busy = false; V4GS.loaded = true;
      if (diff) v4GsPushSoon(400);
    }, function(){ V4GS.busy = false; });
  }
  function v4GsPushSoon(ms){
    if (V4GS.pushT) clearTimeout(V4GS.pushT);
    V4GS.pushT = setTimeout(function(){ V4GS.pushT = null; v4GsPush(); }, ms === undefined ? 900 : ms);
  }
  function v4GsPush(){
    if (V4GS.pushBusy || !ST.data) return;
    V4GS.pushBusy = true;
    v4GsGetRow().then(function(rem){
      var merged = v4GsMerge(rem, ST.data.slots || {}, ST.data.slotDel || {});
      return v4GsSend(merged).then(function(){
        V4GS.pushBusy = false;
        var local = v4GsMerge(merged, ST.data.slots || {}, ST.data.slotDel || {});
        v4GsApply(local);
      }, function(){ V4GS.pushBusy = false; });
    }, function(){ V4GS.pushBusy = false; });
  }
  function v4GsStart(){
    if (V4GS.timer) return;
    setTimeout(function(){ v4GsPull(); }, 1600);
    V4GS.timer = setInterval(function(){ if (!document.hidden) v4GsPull(); }, 15000);
    try {
      document.addEventListener('visibilitychange', function(){ if (!document.hidden && Date.now() - V4GS.lastPull > 12000) v4GsPull(); });
      window.addEventListener('online', function(){ v4GsPull(); });
    } catch (e) {}
  }
