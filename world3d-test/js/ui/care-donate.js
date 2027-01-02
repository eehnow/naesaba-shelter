/* world3d · js/ui/care-gift.js → js/ui/care-donate.js — 기부·돌봄 공통 (care-gift.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4PropDonorOf(key){
    var k = String(key || '');
    var nm = ''; try { nm = v37PropName(k); } catch (e) { nm = k; }
    var pr = OP.props[k]; return nm + (pr && pr.by ? ' · ' + pr.by + (/님$/.test(pr.by) ? '' : '님') + ' 후원' : '');   // 동전으로 산 후원품만 이름이 있다
  }
  function v4SideOf(k){ return (/^([LR])-/.exec(String((k && k.id) || '')) || [])[1] || ''; }   // 9차 ⑧: 견사 id → 통로 쪽
  function v4ItemHidden(it){
    if (!it) return true;
    var id = String(it.id || ''), kind = String(it.kind || '');
    if (kind === 'motion' || /^mo_/.test(id)) return true;       // 미연결 동작 더미
    if (kind === 'petitem' && /^cat_/i.test(id)) return true;    // 고양이 전용 악세사리 (실물 GLB 0종)
    return false;
  }
  /* V4_DONATE_DEF → js/data/shop-items.js */
  function v4DonateTap(key){
    key = v4GiveKey(key); var p = OP.props[key];
    if (!p && !v4GiveDrop(v4PropBase(key))){ v4Toast('운동장이 준비되면 놓을게요', null, 1800, 'dnno'); return; }   // 샀는데 아직 못 놓았으면 지금 놓는다
    if (!p) return;
    if (p.stored || p.deleted){ v4Toast(v37PropName(key) + ' · 파란 창고에 있어요', null, 2000, 'dnno'); return; }
    try { v4CloseV3Sheets(''); v4CloseDrawer(); } catch (e) {}
    v4scClose();
    v4Toast(v4PropDonorOf(key) + ' ›', null, 2600, 'dn:' + key);
    if (S.human){
      v4EscortCancelEarly('prop');   // 14차 ①
      var tx = p.x, tz = p.z, ni = NAV.ready ? navNearestFree(p.x, p.z + 0.6, 30, true) : -1;
      if (ni >= 0){ var c = navCellXZ(ni); tx = c.x; tz = c.z; }
      startTapWalk(tx, tz, true); S.pendingPropAct = { key: key, until: performance.now() + 9000 };
    }
  }
  function v4CareFmt(ms){
    ms = Math.max(0, ms || 0); var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    if (h > 0) return h + '시간 ' + (m < 10 ? '0' : '') + m + '분';
    if (m > 0) return m + '분 ' + (ss < 10 ? '0' : '') + ss + '초';
    return Math.max(1, ss) + '초';
  }
  function v4CareQueue(){
    var C = w3dCareExt(); if (C) return C.queue();
    try { if (!ST.data) stLoadLocal(); if (!ST.data.care) ST.data.care = stDefault().care; if (!Array.isArray(ST.data.care.queue)) ST.data.care.queue = []; return ST.data.care.queue; } catch (e) { return []; }
  }
  function v4CareSave(){ var C = w3dCareExt(); if (C) return C.saveAndEval(); try { if (ST.data) stSave(); } catch (e) {} try { v4CareEval(false); } catch (e2) {} }
  function v4CareFindDog(dogId, name){
    var C = w3dCareExt(); if (C) return C.findDog(dogId, name);
    var q = v4CareQueue();
    for (var i = 0; i < q.length; i++) if (q[i] && ((dogId && q[i].dogId && String(q[i].dogId) === String(dogId)) || (name && q[i].name === name))) return q[i];
    return null;
  }
  function v4CareById(id){ var C = w3dCareExt(); if (C) return C.byId(id); var q = v4CareQueue(); for (var i = 0; i < q.length; i++) if (q[i] && q[i].id === id) return q[i]; return null; }
  /* 최근 산책 못 한 아이 추천용 기록 (v:1 유지) */
  function v4CareWalkedMap(){ var C = w3dCareExt(); if (C) return C.walkedMap(); try { if (!ST.data) stLoadLocal(); if (!ST.data.care.walkedAt || typeof ST.data.care.walkedAt !== 'object') ST.data.care.walkedAt = {}; return ST.data.care.walkedAt; } catch (e) { return {}; } }
  function v4CareMarkWalked(info){ var C = w3dCareExt(); if (C) return C.markWalked(info); try { var m = v4CareWalkedMap(), k = String((info && (info.dogId || info.name)) || '').trim(); if (!k) return; var t = Date.now(); m[k] = t; if (info && info.name && m[info.name] !== undefined) m[info.name] = t; else if (info && info.name) m[info.name] = t; try { if (ST.data) stSave(); } catch (e0) {} } catch (e) {} }
  function v4CareWasWalked(info){ var C = w3dCareExt(); if (C) return C.wasWalked(info); try { var m = v4CareWalkedMap(), k = String((info && (info.dogId || info.name)) || '').trim(); return !!(k && m[k]) || !!(info && info.name && m[info.name]); } catch (e) { return false; } }
  /* ② 아이 ID 기준(견사 k.id 금지) — DB dogs.id 우선, 없으면 이름 */
  function v4CareDogKey(dogId, name){
    var d = String(dogId || '').trim(), nm = String(name || '').trim();
    try { if (d && typeof ROSTER !== 'undefined' && ROSTER && ROSTER.kennels && ROSTER.kennels[d]) d = ''; } catch (e0) {}
    if (!d && nm && typeof v4DogByName === 'function'){ try { var r = v4DogByName(nm); if (r && r.id) d = String(r.id); } catch (e1) {} }
    return d || nm;
  }
  function v4CareRandPick(){
    var C = w3dCareExt(); if (C) return C.randPick();
    try {
      var rows = (V4DOGS.rows || []).filter(function(d){ return d && d.name && d.room && !d.absent && String(d.room) !== 'adopted' && String(d.room) !== 'star' && !/^away-/.test(String(d.room)) && ROSTER && ROSTER.kennels && ROSTER.kennels[d.room]; });
      if (!rows.length) return null;
      var m = v4CareWalkedMap(), q = v4CareQueue();
      var scored = [];
      rows.forEach(function(d){
        var busy = false; for (var i = 0; i < q.length; i++){ if (q[i] && q[i].kind === 'walk' && (q[i].name === d.name || q[i].dogId === d.id)) busy = true; }
        if (busy) return;
        var t = m[d.id] || m[d.name] || 0; scored.push({ d: d, t: t });
      });
      if (!scored.length) return null;
      scored.sort(function(a, b){ return a.t - b.t; });
      var minT = scored[0].t, pool = scored.filter(function(x){ return x.t === minT; });
      return pool[(Math.random() * pool.length) | 0].d;
    } catch (e) { return null; }
  }
  /* v4 QA Q7(12-28): 바텀 시트가 열려 있으면 v4Toast 가 숨겨지므로 — 시트 안에도 한 줄 안내를 띄운다 */
  function v4CareSay(msg){ var C = w3dCareExt(); if (C) return C.say(msg); v4CareSayLegacy(msg); }
  function v4CareSayLegacy(msg){
    V4CARE.msg = String(msg || ''); V4CARE.msgAt = Date.now();
    try { v4Toast(V4CARE.msg, null, 2600, 'care:' + V4CARE.msg); } catch (eT) {}
    try {
      if (V4.sheetOpen && V4.sheetKind === 'walkcare'){
        var b = v4Dom('v4s-body'); if (b) b.innerHTML = v4CareSheetHtml();
        var at = V4CARE.msgAt;
        setTimeout(function(){ if (V4CARE.msgAt !== at) return; V4CARE.msg = ''; try { if (V4.sheetOpen && V4.sheetKind === 'walkcare'){ var b2 = v4Dom('v4s-body'); if (b2) b2.innerHTML = v4CareSheetHtml(); } } catch (e2) {} }, 2800);
      }
    } catch (e1) {}
  }
  function v4CareNotify(msg, key){
    try { v4CareSay(msg); } catch (e0) {}
    try { if (v4ToastBlocked()) v4ToastOver(msg, 2800, key || ('care:' + msg)); } catch (e1) {}
  }
  function v4CareRandomWalk(){
    var d = v4CareRandPick();
    if (!d){ v4CareSay('추천할 아이를 찾지 못했어요 — [직접 선택]으로 골라 주세요'); return false; }
    return v4WalkAsk(d);
  }
  function v4CareAdd(kind, info){
    var C = w3dCareExt(); if (C) return C.add(kind, info);
    info = info || {};
    var nm = String(info.name || '').trim() || '아이', cur = v4CareFindDog(info.dogId, nm);
    if (cur) return cur;   // 같은 아이 중복 등록은 알림 없이 무시
    var q = v4CareQueue();
    if (q.length >= 10){ v4CareSay('산책은 10마리까지예요 — 끝난 아이부터 이어서 산책해요'); return null; }
    var now = Date.now();
    var e = { id: 'q' + now.toString(36) + '_' + (q.length + 1), kind: 'walk', dogId: String(info.dogId || nm), name: nm, room: String(info.room || ''), start_at: now, ready_at: now + V4_CARE_WALK_MS, notified: false, walkId: 'w:q' + now.toString(36) + '_' + (q.length + 1), status: 'queued', completedAt: 0 };
    q.push(e); v4CareSave();
    v4CareNotify(nm + ' 산책 대기열에 넣었어요 · 2분', 'careadd:' + e.id);
    try { v4Sfx('gift'); } catch (eS) {}
    return e;
  }
  /* 통합 산책 요청 — 한가하면 바로 출발, 산책 중이면 다음 순서(최대 10)로 (추천/직접/음성 모두 이 길) */
  function v4WalkAsk(d){
    if (!d || !d.name) return false;
    var nm = v4NameSay(d.name) || '아이';
    if (v4WalkActive()){
      var cur = v4CareWalkingName();
      if (cur && cur === d.name){ v4CareSay(nm + (v4HasBatchim(nm) ? '은' : '는') + ' 지금 산책 중이에요'); return false; }
      var L = (V4WALKQ && V4WALKQ.list) || [];
      for (var i = 0; i < L.length; i++){ if (L[i] && (L[i].name === d.name || (d.id && L[i].id === d.id))){ v4CareSay(nm + (v4HasBatchim(nm) ? '은' : '는') + ' 이미 산책 대기 중이에요'); return false; } }
      if (L.length >= 10){ v4CareSay('산책은 10마리까지예요 — 끝난 아이부터 이어서 산책해요'); return false; }
      L.push({ id: d.id || '', name: d.name, room: d.room || '' });
      v4CareNotify(nm + ' 이어서 산책할 아이로 넣었어요', 'vcwalk');
      return true;
    }
    return v4WalkStartNow(d);
  }
  /* 지금 바로 한 아이와 산책 시작 (실제 견사 아이 해석은 v35EscortStart 가) */
  function v4WalkStartNow(d){
    if (v4WalkActive() || (typeof v4HardBusy === 'function' && v4HardBusy())) return false;
    try { v4GardenRunStop(); } catch (eG) {}
    var ok = false;
    try { ok = v4CareEscort({ id: '', dogId: d.id, name: d.name, room: d.room }); } catch (eE) {}
    if (ok) v4SyncWalkBtn();
    return ok;
  }
  /* 산책이 끝나면 다음 아이로 이어서 (v4WalkAutoTick 이 부른다) */
  function v4WalkQueueTick(now){
    if (!V4WALKQ || !V4WALKQ.pending) return;
    if (v4WalkActive() || (typeof v4WorkBusy === 'function' && v4WorkBusy())) return;
    V4WALKQ.pending = false;
    var next = (V4WALKQ.list || []).shift();
    if (next){ try { v4WalkStartNow(next); } catch (eQ) {} }
  }
  /* 앱 열 때 1회 · 행동 직후 1회 · 복귀 30초 쿨다운 1회 — 폰 시계(Date.now)로만 계산 */
  function v4CareEval(talk){
    var C = w3dCareExt(); if (C) return C.eval(talk);
    try {
      var q = v4CareQueue(), now = Date.now(), changed = false, readyNow = null;
      for (var i = 0; i < q.length; i++){
        var e = q[i]; if (!e) continue;
        if (now >= e.ready_at && !e.notified){ e.notified = true; changed = true; if (!readyNow) readyNow = e; }
      }
      if (changed){ try { if (ST.data) stSave(); } catch (e0) {} }
      V4CARE.lastEval = now;
      if (talk && readyNow && !(V4.sheetOpen && V4.sheetKind === 'walkcare')){
        v4Toast(readyNow.name + ' 산책이 끝났어요 — 보상을 받아 보세요 ›', function(){ try { v4OpenWalkSheet(); } catch (e1) {} }, 3400, 'careready:' + readyNow.id);
      }
      return readyNow;
    } catch (e) { return null; }
  }
