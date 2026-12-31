/* world3d · js/ui/touch.js → js/ui/touch-tick.js — 터치 틱 (touch.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4Tick(dt, now){
    if (!S.ready || !S.human || !ROSTER) return;
    if (now - V4.last < 300) return;
    V4.last = now;
    try { v4ToastDragSweep(); } catch (eTds) {}
    try { v4SyncWalkBtn(); } catch (eWB) {}
    try { v4ActTick(); v4PickTick(now); } catch (eAct) {}
    try { v4SyncSheetBody(); } catch (eSB2) {}
    try { v4IdleBubble(now); } catch (eIb) {}   // v4.16 (47번): 가끔(26~44초) 가까운 운동장 아이가 v3 따뜻한 한마디
    if (V4.chatOpen || V4.drawerOpen || V4.sheetOpen) return;
    if (V52.kennel) return;   // 5차 패치: 견사를 들여다보는 동안에는 근처 안내가 견사 안내를 덮지 않는다
    if (v4HardBusy()) { V4.lastNear = ''; return; }   // v4.16 (48번): 산책·동행 중 다른 동작 안내 토스트 금지
    var H = S.human.root.position;
    var best = null, bd = 1e9;
    try {
      if (typeof V37CRIT !== 'undefined'){
        for (var wi = 0; wi < V37CRIT.weeds.length; wi++){
          var w = V37CRIT.weeds[wi]; if (!w || w.pulled || w.deco) continue;   // 장식 풀은 톡 했을 때만
          var dw = Math.hypot(H.x - w.x, H.z - w.z);
          if (dw < 0.62 && dw < bd){ bd = dw; best = { key: 'weed:' + w.id, text: '잡초 뽑기 ›', fn: v4WeedGo.bind(null, w) }; }
        }
        for (var mi = 0; mi < V37CRIT.mice.length; mi++){
          var mo = V37CRIT.mice[mi]; if (!mo || !mo.alive) continue;
          var dm = Math.hypot(H.x - mo.x, H.z - mo.z);
          if (dm < 0.72 && dm < bd){ bd = dm; best = { key: 'mouse', text: '들쥐 쫓기 ›', fn: (function(m2){ return function(){ v4EscortCancelEarly('mouse'); if (v4HardBusy()) return; S.pendingMouse = m2; v4WorkGo(m2); }; })(mo) }; }
        }
      }
    } catch (eC) {}
    try {
      for (var pi = 0; pi < P2.slots.length; pi++){
        var sl = P2.slots[pi], one = !!(sl.bed && sl.bed.slots && sl.bed.slots.length === 1);
        var dp = v4PlotNearDist(sl, H.x, H.z), lim = one ? 0.5 : 0.8;
        if (dp < lim && dp < bd){ var inf = v4PlotInfo(sl); bd = dp; best = { key: 'plot:' + sl.id, text: inf.label, fn: (function(sl2){ return function(){ v4PlotTap(sl2, v4PlotInfo(sl2).act); }; })(sl) }; }
      }
    } catch (ePl) {}
    try {
      /* 함께 사는 강아지(백구·황구·흑구) — 쓰다듬기 */
      (S.dogs || []).forEach(function(dg){
        if (!dg || !dg.root) return;
        var dd = Math.hypot(H.x - dg.root.position.x, H.z - dg.root.position.z);
        if (dd < 1.3 && dd < bd){
          bd = dd;
          var nm = dg.name || (dg.key === 'hwanggu' ? '황구' : dg.key === 'heukgu' ? '흑구' : '백구');
          best = { key: 'dog:' + (dg.key || nm), text: nm + ' · 쓰다듬기 ›', fn: (function(d2){ return function(){ v4TapDog(d2); }; })(dg) };
        }
      });
      /* 운동장 아이들(럭키·세모·레오·제이홉 …) — 피드 보기 */
      (ROSTER.npcs || []).forEach(function(dg){
        if (!dg || !dg.root) return;
        var dd2 = Math.hypot(H.x - dg.root.position.x, H.z - dg.root.position.z);
        if (dd2 < 1.3 && dd2 < bd){
          bd = dd2;
          best = { key: 'dog:' + (dg.key || dg.name), text: ((dg.name || '아이') + ' · 피드 보기 ›'), fn: (function(nm2){ return function(){ v4GoFeedByName(nm2); }; })(dg.name) };
        }
      });
      Object.keys(ROSTER.kennels || {}).forEach(function(id){
        var k = ROSTER.kennels[id]; if (!k) return;
        var dk = v37KennelDist(k, H.x, H.z);
        if (dk < 0.5 && dk < bd){
          bd = dk; var names = (k.names || []).filter(Boolean);
          var lb = (k.cell && (k.cell.label || k.id)) || id;
          best = { key: 'k:' + id, text: lb + ' · ' + (names.slice(0, 2).join(', ') + (names.length > 2 ? ' 외' : '')) + ' ›', fn: (function(nm){ return function(){ v4GoFeedByName(nm); }; })(names[0]) };
        }
      });
      if (typeof v52NearBest === 'function'){ var v52nb = v52NearBest(H.x, H.z, bd); if (v52nb && v52nb.d < bd){ bd = v52nb.d; best = v52nb.best; } }   // v52: 실내 출입 문 앞 · 방 안 아이
    } catch (eD) {}
    try {
      if (typeof NET !== 'undefined' && NET.peers){
        Object.keys(NET.peers).forEach(function(pid){
          var pr = NET.peers[pid]; if (!pr || !pr.root) return;
          var dq = Math.hypot(H.x - pr.root.position.x, H.z - pr.root.position.z);
          if (dq < 1.25 && dq < bd){ bd = dq; best = { key: 'peer:' + pid, text: ((pr.nickname || '봉사자') + ' 님 · 인사하기 ›'), fn: function(){ v4ChatToggle(true); } }; }
        });
      }
    } catch (eP) {}
    if (best){
      if (best.key !== V4.lastNear){
        V4.lastNear = best.key;
        v4ToastAuto(best.text, best.fn, 2500, best.key);
      }
    } else {
      V4.lastNear = '';
    }
  }
  function v4WrapRot(){
    if (v4Dom('v4rotwrap')) return;
    var wrap = document.createElement('div'); wrap.id = 'v4rotwrap';
    var kids = Array.prototype.slice.call(document.body.children).filter(function(n){ return n.tagName !== 'SCRIPT' && n.id !== 'v4rotwrap'; });
    document.body.appendChild(wrap);
    kids.forEach(function(k){ wrap.appendChild(k); });
  }
