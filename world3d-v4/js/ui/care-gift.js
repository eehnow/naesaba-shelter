/* world3d · js/ui/care-gift.js — 돌보기·선물상자
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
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
    v4Toast(nm + ' 산책 대기열에 넣었어요 · 2분', null, 2400, 'careadd:' + e.id);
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
      v4ToastFirst(nm + ' 이어서 산책할 아이로 넣었어요', 2400, 'vcwalk');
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
  function v4ResumeCalm(){
    // #102129: 백그라운드 복귀 직후 자동 행동(말풍선·똥·들쥐·리액션)이 우다다 몰려 나오지 않게 타이머를 앞으로 미룬다 (dt 도 0.05 상한)
    var t = performance.now();
    try { V4_REACT.next = t + 3200 + Math.random() * 2600; } catch (e1) {}
    try { S._bubT = 0; S._bubGap = V4_BUB_GAP.next(); } catch (e1b) {}   // v4 QA Q14: 빠른 복귀 직후 말풍선 몰아치기 금지 — 새 20~35초 대기
    try { V4_WALKPOOP.next = t + 9000 + Math.random() * 6000; V4_WALKPOOP.pending = null; } catch (e2) {}
    try { if (typeof V37CRIT !== 'undefined' && V37CRIT) V37CRIT.mouseNext = t + 7000; } catch (e3) {}
    try { V4CARE.lastVis = Date.now(); } catch (e4) {}
  }
  function v4CareWalkingName(){
    try {
      if (typeof ESCORT !== 'undefined' && ESCORT.phase && ESCORT.phase !== 'idle'){
        if (ESCORT.guest && ESCORT.guest.name) return ESCORT.guest.name;
        var q = v4CareQueue(); for (var i = 0; i < q.length; i++) if (q[i].kind === 'walk') return q[i].name;
        if (ESCORT.k && ESCORT.k.names && ESCORT.k.names[0]) return ESCORT.k.names[0];
      }
    } catch (e) {}
    return '';
  }
  function v4WithParticle(name){
    // 받침 유무로 '과/와' 를 자연스럽게 (예: 갑돌과 · 세모와)
    try { var c = String(name || '').trim().slice(-1); if (!c) return '와'; var code = c.charCodeAt(0); if (code < 0xAC00 || code > 0xD7A3) return '와'; return ((code - 0xAC00) % 28) ? '과' : '와'; } catch (e) { return '와'; }
  }
  function v4CareSheetHtml(){
    var walking = v4WalkActive(), curName = v4CareWalkingName();
    var rec = null; try { rec = v4CareRandPick(); } catch (eR) {}
    var q = v4CareQueue();
    var queued = q.filter(function(e){ return e && e.kind === 'walk' && e.status !== 'completed'; });
    var rn = rec ? (v4NameSay(rec.name) || '아이') : '';
    var h = '<div class="v4wk">';
    if (walking) h += '<div class="v4wk-now"><i></i>' + escAttr((curName || '아이') + v4WithParticle(curName || '아이') + ' 산책 중이에요 · 끝나면 이어서 출발') + '</div>';
    h += '<div class="v4wk-row">';
    if (rec){
      var sub = '최근 산책 못 한 아이';
      if (walking && queued.length) sub += ' · 다음 ' + queued.slice(1, 3).map(function(e){ return escAttr(e.name); }).join(', ') + (queued.length > 3 ? ' 외' : '');
      h += '<div class="v4wk-card v4wk-rec">' +
           '<div class="v4wk-dog">' +
             '<span class="v4wk-ava" aria-hidden="true"><svg viewBox="-24 -26 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M0 19 V-4"/><path d="M-15 19 H15"/><path d="M0 -3 C-16 -3 -22 -14 -20 -22 C-11 -23 -2 -16 0 -3 Z"/><path d="M0 1 C14 1 20 -9 18 -17 C10 -18 2 -11 0 1 Z"/></svg></span>' +
             '<span class="v4wk-tx"><b>' + escAttr(rn) + '</b><small>' + sub + '</small></span>' +
           '</div>' +
           '<button type="button" class="v4wk-btn" data-care="recwalk" data-qid="' + escAttr(rec.id || '') + '" data-qname="' + escAttr(rec.name) + '" data-qroom="' + escAttr(rec.room || '') + '">' +
             (walking ? '이어서 추천 아이랑 산책하기' : '추천 아이랑 산책하기') + '</button>' +
           '</div>';
    }
    h += '<button type="button" class="v4wk-card v4wk-pick" data-care="add">' +
           '<span class="v4wk-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 L21 21"/></svg></span>' +
           '<b>아이 직접<br>고르기</b>' +
         '</button>';
    h += '</div></div>';
    return h;
  }
  function v4CareSheetSig(){
    var q = v4CareQueue();
    return (v4WalkActive() ? 'W' : '-') + '|' + v4CareWalkingName() + '|' + q.length;
  }
  function v4CareTickSheet(){
    if (!(V4.sheetOpen && V4.sheetKind === 'walkcare')) return;
    var body = v4Dom('v4s-body'); if (!body) return;
    if (body.getAttribute('data-sig') !== v4CareSheetSig()){ body.innerHTML = v4CareSheetHtml(); body.setAttribute('data-sig', v4CareSheetSig()); }
  }
  function v4OpenWalkSheet(){
    try { v4CloseDrawer(); v4CloseV3Sheets(''); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (e0) {}
    V4CARE.addMode = false;
    V4.sheetKind = 'walkcare';
    v4OpenSheet('우리 아이 고르기', v4CareSheetHtml());
    var sh = v4Dom('v4sheet'); if (sh) sh.classList.add('wk-care');
    var body = v4Dom('v4s-body'); if (body) body.setAttribute('data-sig', v4CareSheetSig());
    if (!V4CARE.timer){ V4CARE.timer = setInterval(function(){ if (V4.sheetKind === 'walkcare' && V4.sheetOpen) v4CareTickSheet(); else { clearInterval(V4CARE.timer); V4CARE.timer = 0; } }, 1000); }
    try { v4CareEval(false); } catch (eE) {}
  }
  function v4CareHarvest(id){
    var C = w3dCareExt(); if (C) return C.harvest(id);
    var e = v4CareById(id); if (!e) return false;
    if (Date.now() < e.ready_at){ v4Toast(e.name + ' 아직 ' + v4CareFmt(e.ready_at - Date.now()) + ' 남았어요', null, 2000, 'carewait'); return false; }
    var q = v4CareQueue(), i = q.indexOf(e); if (i >= 0) q.splice(i, 1);
    try { if (ST.data) stSave(); } catch (e0) {}
    v4CareMarkWalked({ dogId: e.dogId, name: e.name });
    var wr = null; try { wr = v4WalkRewardFinish({ names: [e.name] }); } catch (eWr) {}
    if (!wr){ v4Toast(e.name + ' 산책 완료!', null, 2200, 'carehw0'); }
    if (V4.sheetKind === 'walkcare' && V4.sheetOpen){ var body = v4Dom('v4s-body'); if (body) body.innerHTML = v4CareSheetHtml(); }
    return true;
  }
  function v4CareEscort(e){
    if (!e || !S.human) return false;
    if (v4WalkActive()){ v4CareSay('이미 산책 중이에요 — 돌아온 다음에 또 나갈 수 있어요'); return false; }
    var k = null;
    try { if (e.room && ROSTER.kennels && ROSTER.kennels[e.room]) k = ROSTER.kennels[e.room]; } catch (e0) {}
    if (!k){
      try {
        var row = (typeof v4DogByName === 'function') ? v4DogByName(e.name) : null;
        if (row && row.room && ROSTER.kennels && ROSTER.kennels[row.room]) k = ROSTER.kennels[row.room];
      } catch (e1) {}
    }
    if (k){ v4CloseSheet(); var ok = false; try { ok = v35EscortStart(k.id, e.name); } catch (e2) {} return ok; }
    /* 12차 ①: 실내 방 4곳 아이 → 방에 들어가 데리고 나온다 (보러 가기로 새지 않는다) */
    var r52 = V52.rooms[e.room] ? e.room : '';
    if (!r52){ try { var rw = v4DogByName(e.name); if (rw && V52.rooms[rw.room]) r52 = rw.room; } catch (eR5) {} }
    if (r52){
      v4CloseSheet();
      if (v35EscortStart(r52, e.name)) return true;
      v4Toast(v4NameSay(e.name) + ' 쪽으로 지금은 갈 수 없어요', null, 2000, 'careno');
      return false;
    }
    // 견사 밖 아이(운동장 NPC 등) → 그 아이 쪽으로 걸어가기
    v4CloseSheet();
    try { var d = (typeof v4DogByName === 'function') ? v4DogByName(e.name) : null; if (d && typeof v4WalkToDog === 'function'){ v4WalkToDog(d); return true; } } catch (e3) {}
    var nps = (ROSTER && ROSTER.npcs) || [];
    for (var i = 0; i < nps.length; i++) if (nps[i].name === e.name && nps[i].root){ var p = nps[i].root.position; startTapWalk(p.x, p.z + 0.5, true); return true; }
    v4Toast(e.name + ' 쪽으로 갈 수 없어요', null, 1800, 'careno');
    return false;
  }
  function v4CareAct(act, qid, qname, qroom){
    if (act === 'add'){ V4CARE.addMode = true; v4OpenRoster(); return; }
    if (act === 'roster'){ V4CARE.addMode = false; v4OpenRoster(); return; }
    if (act === 'recwalk'){ v4WalkAsk({ id: qid || '', name: qname, room: qroom }); return; }
    if (act === 'randwalk'){ v4CareRandomWalk(); return; }   // 최근 산책 못 한 아이 자동 추천 → 데리러 가기
    if (act === 'harvest'){ v4CareHarvest(qid); return; }
    if (act === 'walk'){ var e2 = v4CareById(qid); if (e2) v4CareEscort(e2); return; }
  }
  function v4CareFinishWalk(nameOrK, walkId){
    var C = w3dCareExt(); if (C) return C.finishWalk(nameOrK, walkId);
    /* v4 QA Q7(12-28): 견사 첫 아이가 아니라 실제로 산책한 그 아이 이름으로만 완료 처리 */
    try {
      var nm = (typeof nameOrK === 'string') ? nameOrK : ((nameOrK && (nameOrK.guestName || nameOrK.name)) || '');
      nm = String(nm || '').trim(); if (!nm) return false;
      var q = v4CareQueue(), removed = false, hit = null;
      for (var i = q.length - 1; i >= 0; i--){ if (q[i] && q[i].kind === 'walk' && q[i].name === nm){ hit = q[i]; q.splice(i, 1); removed = true; break; } }
      v4CareMarkWalked({ dogId: hit ? hit.dogId : '', name: nm });
      if (removed){ try { if (ST.data) stSave(); } catch (e0) {} }
      return removed;
    } catch (e) { return false; }
  }
  function v4AutoRows(){
    try { if (typeof V4DOGS !== 'undefined' && V4DOGS.rows && V4DOGS.rows.length) return V4DOGS.rows; } catch (e0) {}
    try { if (typeof v4DogsCacheLoad === 'function'){ v4DogsCacheLoad(); if (V4DOGS.rows && V4DOGS.rows.length) return V4DOGS.rows; } } catch (e1) {}
    return [];
  }
  function v4AutoSettle(talk){
    try {
      var C = w3dCareExt(); if (!C || !C.autoSettle) return null;
      var rows = v4AutoRows();
      if (!rows.length){
        /* dogs.id 명단 준비 전 — 빈 명단으로 시간칸을 소비하지 않고 잠시 뒤 재시도 */
        if ((V4AUTO.rowsWait || 0) < 10 && typeof setTimeout === 'function'){
          V4AUTO.rowsWait = (V4AUTO.rowsWait || 0) + 1;
          setTimeout(function(){ try { v4AutoSettle(talk); } catch (eR) {} }, 1800);
        }
        return null;
      }
      V4AUTO.rowsWait = 0;
      var res = C.autoSettle({ dogs: rows });
      V4AUTO.lastTry = Date.now();
      v4GiftSync();
      if (talk && res && (res.hours || res.collected || res.coin || res.exp)){ V4SFX.lastAuto = res; }
      return res;
    } catch (e) { return null; }
  }
  function v4GiftPending(){
    try { var C = w3dCareExt(); if (C && C.pendingBundle) return C.pendingBundle(); } catch (e) {}
    try { return (ST.data && ST.data.care && ST.data.care.bundle) || null; } catch (e2) { return null; }
  }
  function v4GiftSetPick(vis){
    try {
      if (!V4GIFT.hit) return;
      var inPick = P2.pick.indexOf(V4GIFT.hit);
      if (vis && inPick < 0) P2.pick.push(V4GIFT.hit);
      if (!vis && inPick >= 0) P2.pick.splice(inPick, 1);
    } catch (e) {}
  }
  function v4GiftEnsure(){
    if (V4GIFT.loadStarted) return;
    if (typeof loadGLB !== 'function' || !S || !S.scene || !P2.hitMat) return;
    V4GIFT.loadStarted = true;
    try {
      loadGLB('assets/props_core/gift_box_coral.glb').then(function(gltf){
        try {
          var m = gltf.scene;
          m.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
          var box = new THREE.Box3().setFromObject(m); var sz = box.getSize(new THREE.Vector3());
          var wrap = new THREE.Group();
          m.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
          wrap.add(m);
          var sc = 0.46 / Math.max(0.001, sz.y);
          wrap.scale.setScalar(sc);
          wrap.position.set(V4GIFT.x, V4GIFT.baseY, V4GIFT.z);
          wrap.rotation.y = deg(-12);
          S.scene.add(wrap);
          V4GIFT.root = wrap; V4GIFT.model = m; V4GIFT.size = { x: sz.x, y: sz.y, z: sz.z, sc: sc };
          try { v4AOAdd(wrap, 0.26, 0.92, { y: 0.016, kind: 'gift' }); } catch (eAo) {}
          var hit = new THREE.Mesh(new THREE.SphereGeometry(V4GIFT.HIT_R, 14, 10), P2.hitMat);   // 2차 패치: 0.32 → 0.80 (손가락으로 바로 눌리게)
          hit.position.set(V4GIFT.x, 0.26, V4GIFT.z);
          hit.userData.pick = { type: 'gift' };
          S.scene.add(hit); V4GIFT.hit = hit;
          V4GIFT.ready = true;
          v4GiftSync();
        } catch (e0) { V4GIFT.loadStarted = false; }
      }, function(){ V4GIFT.loadStarted = false; });
    } catch (e) { V4GIFT.loadStarted = false; }
  }
  function v4GiftSync(){
    if (V4GIFT.anim) return;   // 여는 중에는 건드리지 않는다 — 끝나면 v4GiftAnimEnd 가 다시 부른다
    var b = v4GiftPending();
    var has = !!(b && ((b.coin || 0) > 0 || (b.exp || 0) > 0 || (b.n || 0) > 0));
    if (has) v4GiftEnsure();
    var vis = !!(has && V4GIFT.ready && V4GIFT.root);
    V4GIFT.shown = vis;
    try {
      if (V4GIFT.root) V4GIFT.root.visible = vis;
      v4GiftSetPick(vis);
      var lb = v4Dom('v4giftlbl');
      if (lb){ if (vis) lb.removeAttribute('hidden'); else { lb.setAttribute('hidden', ''); } }
    } catch (e) {}
  }
  function v4GiftTick(dt, now){
    /* 천둥번개 날씨 + 소리 켜짐 → 8초마다 ① 먼 콰르릉 ↔ ③ 굴러오는 천둥 */
    try {
      if (typeof WX !== 'undefined' && WX && WX.kind === 'thunder' && WX.sound){
        var pn = performance.now();
        if (!V4SFX.thunderAt) V4SFX.thunderAt = pn;
        else if (pn - V4SFX.thunderAt >= 8000) v4ThunderPlay(false);
      }
    } catch (eTh) {}
    if (V4GIFT.anim){ v4GiftAnimTick(dt); return; }
    if (!V4GIFT.shown || !V4GIFT.root) return;
    var t = (now || performance.now()) / 1000;
    var hop = Math.abs(Math.sin(t * 2.4)) * 0.06;
    V4GIFT.root.position.y = V4GIFT.baseY + hop;
    V4GIFT.root.rotation.y = deg(-12) + Math.sin(t * 1.6) * 0.10;
    V4GIFT.root.rotation.z = Math.sin(t * 2.4) * 0.035;
    var lb = v4Dom('v4giftlbl');
    if (lb && S.camera){
      _bubV.set(V4GIFT.x, 0.62 + hop, V4GIFT.z).project(S.camera);
      var ls = v4LayoutSize(), LW = ls.w || window.innerWidth, LH = ls.h || window.innerHeight;
      var sx = (_bubV.x * 0.5 + 0.5) * LW, sy = (-_bubV.y * 0.5 + 0.5) * LH;
      if (_bubV.z > 1 || sx < -60 || sx > LW + 60 || sy < -40 || sy > LH + 40) lb.style.visibility = 'hidden';
      else { lb.style.visibility = ''; lb.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-100%)'; }
    }
  }
  /* 13차 ⑧: 가까우면 바로 열고, 멀면 사람이 상자 앞까지 걸어가서 연다 */
  function v4GiftDist(){ return S.human ? Math.hypot(S.human.root.position.x - V4GIFT.x, S.human.root.position.z - V4GIFT.z) : null; }
  function v4GiftTap(){
    if (V4GIFT.anim) return true;
    if (!V4GIFT.shown && !v4GiftPending()) return false;
    v4EscortCancelEarly('gift');   // 14차 ①: 받을 선물이 있을 때만
    if (!V4GIFT.shown || !S.human || V52.active) return v4GiftTapNow();   // 상자가 아직 안 보이거나 방 안이면 12차 그대로 바로 받는다
    var dist = v4GiftDist();
    if (dist <= 1.05){ S.pendingGift = null; return v4GiftTapNow(); }
    var back = ESCORT.phase === 'back';   // 산책 중 · 데려다주는 길에도 가서 연다
    if (!S.strolling && !back && v4HardBusy()){ v4Toast('지금은 다른 동작 중이에요 — 잠시 뒤 다시 눌러 주세요', null, 2200, 'giftwait'); return true; }
    var H = S.human.root.position, sx = V4GIFT.x + (H.x - V4GIFT.x) / dist * 0.45, sz = V4GIFT.z + (H.z - V4GIFT.z) / dist * 0.45;
    if (NAV.ready && !navReachable(sx, sz)){ var ni = navNearestFree(sx, sz, 40, true); if (ni >= 0){ var np = navCellXZ(ni); sx = np.x; sz = np.z; } }
    v4GardenRunStop();
    if (S.strolling){ v4StrollDetourGo('gift', { gift: 1 }, sx, sz); v4Toast('같이 가서 선물 상자를 열어요', null, 2200, 'giftgo'); return true; }
    S.pendingGift = { until: performance.now() + (back ? 30000 : 9000) };
    if (!startTapWalk(sx, sz, true)){ S.pendingGift = null; return v4GiftTapNow(); }   // 길이 없으면 바로 연다 (선물을 못 받는 일이 없게)
    v4Toast('선물 상자한테 걸어가는 중...', null, 2200, 'giftgo');
    return true;
  }
  function v4GiftTapNow(){
    if (V4GIFT.anim) return true;
    if (!V4GIFT.shown && !v4GiftPending()) return false;
    var C = w3dCareExt(), b = null;
    try { b = (C && C.claimBundle) ? C.claimBundle() : null; } catch (e) { b = null; }
    if (!b){ v4GiftSync(); return true; }
    var seeds = 0; try { seeds = v4SeedDrop(V4_SEED_DROP.gift, 2); } catch (eSd) {}
    try { v4GiftAnimStart(b, seeds); } catch (eAn) { v4GiftAnimEnd(); }
    try { v4SyncHud(); } catch (e1) {}
    try { updateHud(); } catch (e2) {}
    return true;
  }
  function v4GiftRect(){   // 상자가 화면에서 차지하는 자리 (알약이 0px 도 겹치지 않게)
    if (!V4GIFT.size || !S.camera) return null;
    var z = V4GIFT.size, hw = z.x * z.sc / 2, hd = z.z * z.sc / 2, a = deg(-12), ca = Math.cos(a), sa = Math.sin(a);
    var ls = v4LayoutSize(), W = ls.w || window.innerWidth, H = ls.h || window.innerHeight, r = { l: 1e9, t: 1e9, r: -1e9, b: -1e9, W: W, H: H, off: false };
    for (var i = 0; i < 8; i++){
      var x = (i & 1 ? hw : -hw), y = (i & 2 ? z.y * z.sc : 0), d = (i & 4 ? hd : -hd);
      _bubV.set(V4GIFT.x + x * ca + d * sa, V4GIFT.baseY + y, V4GIFT.z - x * sa + d * ca).project(S.camera);
      if (_bubV.z > 1) r.off = true;
      var sx = (_bubV.x * 0.5 + 0.5) * W, sy = (-_bubV.y * 0.5 + 0.5) * H;
      r.l = Math.min(r.l, sx); r.r = Math.max(r.r, sx); r.t = Math.min(r.t, sy); r.b = Math.max(r.b, sy);
    }
    if (r.r < 0 || r.l > W || r.b < 0 || r.t > H) r.off = true;
    return r;
  }
  function v4GiftBeamTex(){
    var c = document.createElement('canvas'); c.width = 32; c.height = 64;
    var g = c.getContext('2d'), im = g.createImageData(32, 64);
    for (var y = 0; y < 64; y++) for (var x = 0; x < 32; x++){
      var u = Math.abs(x - 15.5) / 15.5, v = 1 - y / 63, i = (y * 32 + x) * 4;   // v: 아래 0 → 위 1
      im.data[i] = 255; im.data[i + 1] = 222; im.data[i + 2] = 120; im.data[i + 3] = 235 * Math.pow(1 - u, 1.4) * Math.pow(1 - v, 1.2);
    }
    g.putImageData(im, 0, 0);
    return new THREE.CanvasTexture(c);
  }
  function v4GiftAnimStart(b, seeds){
    var A = { last: performance.now(), t: 0, seeds: seeds, popped: false, pill: false, trash: [], parts: [], beams: null, fx: null, lid: null, saved: [], clip: false };
    V4GIFT.anim = A; V4GIFT.shown = false;
    var lb = v4Dom('v4giftlbl'); if (lb) lb.setAttribute('hidden', '');
    v4GiftSetPick(false);
    var tx = [];
    if (b.coin) tx.push('🪙 ' + v4WonTx(b.coin));
    if (b.exp) tx.push('XP +' + b.exp);
    if (seeds) tx.push('🌱 +' + seeds);
    A.text = tx.join(' · ') || '선물을 받았어요';
    try { v4AudioCtx(); } catch (eC) {}   // 탭한 순간에 오디오를 깨워 둔다 (소리는 뚜껑이 열릴 때)
    var root = V4GIFT.root, z = V4GIFT.size; if (!root || !z) return;
    root.visible = true;
    /* 상자 = 메시 1개라 뚜껑이 따로 없다 → 같은 모양을 높이로 잘라(clippingPlanes) 몸통/뚜껑 두 조각으로 보이게 한다 */
    var cutY = z.y * V4GIFT.LID;
    A.clip = S.renderer.localClippingEnabled; S.renderer.localClippingEnabled = true;
    A.pl = { dnL: new THREE.Plane(new THREE.Vector3(0, -1, 0), cutY), upL: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), dn: new THREE.Plane(), up: new THREE.Plane() };
    var clone = V4GIFT.model.clone(true);
    var swap = function(o, plane, keep){
      if (!o.isMesh) return;
      var m = o.material.clone(); m.clippingPlanes = [plane]; m.side = THREE.DoubleSide;
      if (keep) A.saved.push([o, o.material]);
      o.material = m; A.trash.push(m);
    };
    V4GIFT.model.traverse(function(o){ swap(o, A.pl.dn, true); });
    clone.traverse(function(o){ swap(o, A.pl.up, false); });
    A.lid = new THREE.Group(); A.lid.position.y = cutY; clone.position.y -= cutY; A.lid.add(clone); root.add(A.lid);
    A.cutY = cutY;
    /* 상자 안쪽 빛 */
    var gg = new THREE.PlaneGeometry(z.x * 0.62, z.z * 0.62), gm = new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false });
    A.glow = new THREE.Mesh(gg, gm); A.glow.rotation.x = -Math.PI / 2; A.glow.position.y = cutY - z.y * 0.03; A.glow.visible = false; root.add(A.glow);
    A.trash.push(gg, gm);
  }
  function v4GiftBurst(A){
    A.popped = true;
    try { v4Sfx('giftbox'); } catch (eS) {}
    var z = V4GIFT.size; if (!z || !A.lid) return;
    A.glow.visible = true;
    A.fx = new THREE.Group(); A.fx.position.set(V4GIFT.x, V4GIFT.baseY + z.y * z.sc * V4GIFT.LID, V4GIFT.z); S.scene.add(A.fx);
    var T = A.trash, tex = v4GiftBeamTex(); T.push(tex);
    /* 빛살 — 카메라를 보는 부챗살 7장 */
    A.beams = new THREE.Group(); A.fx.add(A.beams);
    var bg = new THREE.PlaneGeometry(1, 1); bg.translate(0, 0.5, 0); T.push(bg);
    A.beamMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0 }); T.push(A.beamMat);
    for (var i = 0; i < 7; i++){
      var bm = new THREE.Mesh(bg, A.beamMat); bm.rotation.z = (i - 3) * 0.27; bm.scale.set(i % 2 ? 0.20 : 0.30, i % 2 ? 0.85 : 1.25, 1); bm.position.z = i * 0.002; bm.renderOrder = 5; A.beams.add(bm);
    }
    var add = function(o, k, sp, up){ var a = Math.random() * Math.PI * 2; A.fx.add(o); A.parts.push({ o: o, k: k, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: up, rx: Math.random() * 9 - 4.5, rz: Math.random() * 9 - 4.5, s: Math.random() * 6 }); };
    var cg = new THREE.CylinderGeometry(0.05, 0.05, 0.016, 18), cm = new THREE.MeshLambertMaterial({ color: 0xffc83d, emissive: 0x8a5a00, emissiveIntensity: 0.55 });
    var pg = new THREE.CircleGeometry(0.034, 7), pm = [0xff9db5, 0xffc2cf, 0xfff0f2].map(function(c){ return new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); });
    T.push(cg, cm, pg); pm.forEach(function(m){ T.push(m); });
    for (i = 0; i < 10; i++) add(new THREE.Mesh(cg, cm), 'coin', 0.30 + Math.random() * 0.45, 1.7 + Math.random() * 0.9);
    for (i = 0; i < 18; i++){ var pt = new THREE.Mesh(pg, pm[i % 3]); pt.scale.set(1, 0.62, 1); add(pt, 'petal', 0.35 + Math.random() * 0.6, 1.0 + Math.random() * 0.9); }
    if (A.seeds){   // 씨앗 주머니: 자루 + 끈 + 새싹
      var bag = new THREE.Group(), sg = new THREE.SphereGeometry(0.085, 14, 10), sm = new THREE.MeshLambertMaterial({ color: 0xc79a62 });
      var ng = new THREE.CylinderGeometry(0.055, 0.032, 0.05, 12), tg = new THREE.TorusGeometry(0.036, 0.011, 6, 14), tm = new THREE.MeshLambertMaterial({ color: 0xe8604c });
      var lg = new THREE.SphereGeometry(0.03, 8, 6), lm = new THREE.MeshLambertMaterial({ color: 0x5fb85a });
      T.push(sg, sm, ng, tg, tm, lg, lm);
      var body = new THREE.Mesh(sg, sm), neck = new THREE.Mesh(ng, sm), tie = new THREE.Mesh(tg, tm); body.scale.y = 0.92; neck.position.y = 0.095; tie.position.y = 0.072; tie.rotation.x = Math.PI / 2;
      bag.add(body, neck, tie);
      [-1, 1].forEach(function(d){ var l = new THREE.Mesh(lg, lm); l.scale.set(1.3, 0.35, 0.7); l.position.set(d * 0.032, 0.14, 0); l.rotation.z = d * 0.5; bag.add(l); });
      add(bag, 'bag', 0.02, 2.0);
    }
  }
  function v4GiftAnimTick(dt){
    var A = V4GIFT.anim, now = performance.now(); if (!A) return;
    var d = Math.min(0.05, Math.max(0, (now - A.last) / 1000)); A.t += Math.min(0.25, (now - A.last) / 1000); A.last = now;
    var t = A.t, root = V4GIFT.root, z = V4GIFT.size;
    if (t >= V4GA.END){ v4GiftAnimEnd(); return; }
    if (t >= V4GA.POP && !A.popped) v4GiftBurst(A);
    if (root && A.lid){
      if (t < V4GA.POP){   // ① 점점 세게 흔들
        var k = t / V4GA.POP;
        root.rotation.z = Math.sin(t * 46) * 0.13 * k; root.rotation.y = deg(-12) + Math.sin(t * 31) * 0.10 * k;
        root.position.y = V4GIFT.baseY + Math.abs(Math.sin(t * 23)) * 0.045 * k;
      } else {             // ② 뚜껑이 튀어 올라 뒤로 넘어가며 사라진다
        var u = t - V4GA.POP, sq = 1 + 0.10 * Math.exp(-u * 7) * Math.cos(u * 26);
        root.rotation.z = 0; root.rotation.y = deg(-12); root.position.y = V4GIFT.baseY;
        var fade = Math.max(0.0001, 1 - Math.max(0, (t - V4GA.FADE) / 0.45));
        root.scale.set(z.sc / Math.sqrt(sq) * fade, z.sc * sq * fade, z.sc / Math.sqrt(sq) * fade);
        A.lid.position.set(-u * 0.75 / z.sc, A.cutY + (2.7 * u - 2.3 * u * u) / z.sc, -u * 0.35 / z.sc);
        A.lid.rotation.set(-u * 2.2, 0, u * 4.2);
        var ls = Math.max(0.0001, Math.min(1, (1.15 - u) / 0.35)); A.lid.scale.setScalar(ls); A.lid.visible = u < 1.15;
      }
      root.updateMatrixWorld(true);
      A.pl.dn.copy(A.pl.dnL).applyMatrix4(root.matrixWorld);
      A.pl.up.copy(A.pl.upL).applyMatrix4(A.lid.matrixWorld);
    }
    if (A.fx){
      var v = t - V4GA.POP;
      A.beams.rotation.y = Math.atan2(S.camera.position.x - V4GIFT.x, S.camera.position.z - V4GIFT.z);
      A.beamMat.opacity = Math.min(1, v / 0.12) * Math.max(0, Math.min(1, (2.3 - v) / 1.1));
      A.beams.scale.setScalar(0.35 + 0.65 * Math.min(1, v / 0.28) + Math.sin(v * 9) * 0.03);
      var floor = V4GIFT.baseY + 0.012 - A.fx.position.y;
      A.parts.forEach(function(p){   // ③ 동전 · 씨앗 주머니 · 꽃잎
        var o = p.o, pos = o.position;
        if (p.k === 'bag'){ p.vy = pos.y > 0.42 && p.vy > 0 ? p.vy * (1 - 7 * d) : p.vy - (p.vy > 0.1 ? 1.2 : 0) * d; pos.y = Math.min(0.58, pos.y + Math.max(0, p.vy) * d) + Math.sin(v * 4) * 0.0008; o.rotation.y += 2.2 * d; o.scale.setScalar(Math.min(1.35, v * 5) * Math.max(0.0001, Math.min(1, (3.4 - v) / 0.4))); return; }
        if (p.k === 'petal'){ p.vy = Math.max(-0.34, p.vy - 2.6 * d); pos.x += (p.vx * Math.exp(-v * 0.8) + Math.sin(v * 3 + p.s) * 0.12) * d; pos.z += p.vz * Math.exp(-v * 0.8) * d; }
        else { p.vy -= 4.6 * d; pos.x += p.vx * d; pos.z += p.vz * d; }
        pos.y += p.vy * d;
        if (pos.y < floor){ pos.y = floor; if (p.k === 'coin' && p.vy < -0.5){ p.vy *= -0.38; p.vx *= 0.6; p.vz *= 0.6; } else { p.vy = 0; p.vx = p.vz = 0; p.rx = p.rz = 0; if (p.k === 'coin'){ o.rotation.x *= 0.7; o.rotation.z *= 0.7; } } }
        o.rotation.x += p.rx * d; o.rotation.z += p.rz * d;
        var ps = Math.max(0.0001, Math.min(1, (3.6 - v) / 0.5)); if (p.k === 'petal') o.scale.set(ps, 0.62 * ps, ps); else o.scale.setScalar(ps);
      });
    }
    if (t >= V4GA.PILL) v4GiftPill(A, t);
  }
  function v4GiftPill(A, t){   // ④ 상자 바로 아래 중앙 한 줄
    var p = v4Dom('v4giftpill'); if (!p) return;
    if (!A.pill){ A.pill = true; p.textContent = A.text; p.hidden = false; try { p.offsetWidth; } catch (e) {} p.classList.add('on'); }
    if (t > V4GA.END - 0.3) p.classList.remove('on');
    var r = v4GiftRect(), w = p.offsetWidth, h = p.offsetHeight, x, y;
    if (!r || r.off){ var ls = v4LayoutSize(); x = (ls.w || window.innerWidth) / 2; y = (ls.h || window.innerHeight) * 0.72; }
    else { x = (r.l + r.r) / 2; y = r.b + 3; if (y + h > r.H - 72) y = r.t - h - 3; x = Math.max(w / 2 + 10, Math.min(r.W - w / 2 - 10, x)); }
    p.style.transform = 'translate(' + (x - w / 2).toFixed(1) + 'px,' + Math.max(52, y).toFixed(1) + 'px)';
  }
  function v4GiftAnimEnd(){
    var A = V4GIFT.anim; V4GIFT.anim = null;
    var p = v4Dom('v4giftpill'); if (p){ p.classList.remove('on'); p.hidden = true; }
    if (A){
      A.saved.forEach(function(x){ x[0].material = x[1]; });
      if (A.lid && A.lid.parent) A.lid.parent.remove(A.lid);
      if (A.glow && A.glow.parent) A.glow.parent.remove(A.glow);
      if (A.fx && A.fx.parent) A.fx.parent.remove(A.fx);
      A.trash.forEach(function(o){ try { o.dispose(); } catch (e) {} });
      if (A.pl) S.renderer.localClippingEnabled = A.clip;
    }
    if (V4GIFT.root && V4GIFT.size){ V4GIFT.root.scale.setScalar(V4GIFT.size.sc); V4GIFT.root.rotation.z = 0; V4GIFT.root.visible = false; }
    v4GiftSync();   // 그사이 새 선물이 쌓였으면 다시 보여 준다
  }
  function v4GiftList(){
    var out = [], seen = {};
    PET_ITEMS.forEach(function(it){ if (seen[it.id]) return; seen[it.id] = 1; out.push({ id: it.id, name: it.title, art: v4ArtUrl((typeof WART_MAP !== 'undefined' && WART_MAP[it.id]) || 'cat_bell_collar') }); });
    var own = {}; try { own = ownedBaseSet(); } catch (e) {}
    (NET.catalog || []).forEach(function(it){ if (!it || !own[it.id] || seen[it.id]) return; if (it.kind !== 'petitem' && it.kind !== 'any') return; seen[it.id] = 1; out.push({ id: it.id, name: it.name || it.id, art: v4ArtUrl(it.id) }); });
    return out;
  }
  function v4GiftOf(name){ try { return (ST.data && ST.data.gifts && ST.data.gifts[name]) || ''; } catch (e) { return ''; } }
  function v4GiftName(id){ var nm = id || ''; v4GiftList().forEach(function(g){ if (g.id === id) nm = g.name; }); return nm; }
  function v4GiftOpen(name){
    name = String(name || '').trim(); if (!name) return;
    var cur = v4GiftOf(name), list = v4GiftList();
    var h = '<p class="v4s-sub">' + escAttr(name) + '에게 입혀줄 아이템을 골라요. 같은 아이템을 다시 누르면 회수해요.</p><div class="v4-gift-grid">';
    list.forEach(function(g){
      h += '<button type="button" class="v4-gift-it' + (cur === g.id ? ' on' : '') + '" data-gift="' + escAttr(g.id) + '" data-gname="' + escAttr(name) + '"><img src="' + g.art + '" alt="" loading="lazy"><span>' + escAttr(g.name) + '</span></button>';
    });
    h += '</div>';
    if (cur) h += '<p class="v4-sheetnote">지금 ' + escAttr(name) + '에게 입힌 아이템: ' + escAttr(v4GiftName(cur)) + '</p>';
    try { v4FeedClose(); } catch (e0) {}
    V4.sheetKind = 'gift';
    v4OpenSheet(name + ' 꾸며주기', h);
  }
  function v4GiftAssign(name, itemId){
    name = String(name || '').trim(); if (!name || !itemId) return;
    if (!ST.data) stLoadLocal();
    ST.data.gifts = ST.data.gifts || {};
    var cur = ST.data.gifts[name] || '';
    if (cur === itemId){ delete ST.data.gifts[name]; v4Toast(name + '에게서 ' + v4GiftName(itemId) + ' 회수했어요', null, 2200, 'giftrecall'); }
    else { ST.data.gifts[name] = itemId; v4Toast(name + '에게 ' + v4GiftName(itemId) + '을 입혔어요', null, 2200, 'giftgive'); }
    try { if (ST.data) stSave(); } catch (e0) {}
    try { v4Sfx('gift'); } catch (eS) {}
    try { v4GiftSync3D(); } catch (e1) {}
    var body = v4Dom('v4s-body');
    if (body && V4.sheetKind === 'gift'){
      var cur2 = v4GiftOf(name), h = '<p class="v4s-sub">' + escAttr(name) + '에게 입혀줄 아이템을 골라요. 같은 아이템을 다시 누르면 회수해요.</p><div class="v4-gift-grid">';
      v4GiftList().forEach(function(g){ h += '<button type="button" class="v4-gift-it' + (cur2 === g.id ? ' on' : '') + '" data-gift="' + escAttr(g.id) + '" data-gname="' + escAttr(name) + '"><img src="' + g.art + '" alt="" loading="lazy"><span>' + escAttr(g.name) + '</span></button>'; });
      h += '</div>';
      if (cur2) h += '<p class="v4-sheetnote">지금 ' + escAttr(name) + '에게 입힌 아이템: ' + escAttr(v4GiftName(cur2)) + '</p>';
      body.innerHTML = h;
    }
    try { if (V4FEED.dog) v4FeedRender(); } catch (e2) {}
  }
  function v4GiftSync3D(){
    Object.keys(V4GIFT3D).forEach(function(k){ try { var o = V4GIFT3D[k]; if (o && o.parent) o.parent.remove(o); } catch (e) {} });
    V4GIFT3D = {};
    var gifts = (ST.data && ST.data.gifts) || {};
    Object.keys(gifts).forEach(function(nm){
      var d = v4FindAnimal(nm); if (!d || !d.model) return;
      var it = null; PET_ITEMS.forEach(function(x){ if (x.id === gifts[nm]) it = x; });
      if (!it) return;
      var tpl = P2.itemTpl[it.id]; if (!tpl) return;
      try {
        var bone = d.model.getObjectByName(it.bone);
        if (!bone) d.model.traverse(function(o){ if (!bone && o.isBone && new RegExp(it.bone, 'i').test(o.name || '')) bone = o; });
        if (!bone) return;
        var obj = tpl.scene.clone(true);
        obj.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
        obj.position.fromArray(it.off);
        if (it.mode === 'skinned'){ obj.scale.setScalar(1.0); }
        bone.add(obj); V4GIFT3D[nm] = obj;
      } catch (eA) {}
    });
  }
  function v4PropInteractive(key){ return !!(V4_PROP_ACT[v4PropBase(key)] && OP.props[key] && !OP.props[key].stored && !OP.props[key].deleted); }
  function v4PropWalkTo(key){
    var pr = OP.props[key]; if (!pr || !S.human) return false;
    v4EscortCancelEarly('prop');   // 14차 ①
    var tx = pr.x, tz = pr.z + 0.52, ni = NAV.ready ? navNearestFree(tx, tz, 30, true) : -1;
    if (ni >= 0){ var c = navCellXZ(ni); tx = c.x; tz = c.z; }
    S.pendingPropAct = { key: key, until: performance.now() + 9000 };
    v4Toast(v37PropName(key) + ' · ' + V4_PROP_ACT[v4PropBase(key)].label + ' ›', null, 2400, 'propact:' + key);
    startTapWalk(tx, tz, true);
    return true;
  }
  function v4NearestAnimal(x, z, catsOnly, maxD){
    var best = null, bd = maxD || 3.0;
    var arr = (ROSTER && ROSTER.npcs) || [];
    for (var i = 0; i < arr.length; i++){
      var d = arr[i]; if (!d || !d.root || !d.model) continue;
      if (catsOnly && !v4BubIsCat(d)) continue;
      if (!catsOnly && d.kind === 'cat' && V4_PROP_ACT) { /* cats can eat too */ }
      var dd = Math.hypot(d.root.position.x - x, d.root.position.z - z);
      if (dd < bd){ bd = dd; best = d; }
    }
    try { if (!best && catsOnly === false && ESCORT && ESCORT.guest && ESCORT.guest.root){ var g = ESCORT.guest; var dg = Math.hypot(g.root.position.x - x, g.root.position.z - z); if (dg < bd){ bd = dg; best = g; } } } catch (e) {}
    return best;
  }
  /* 9차 ⑨: 벤치 실측 — 회전 전 로컬 정점에서 등받이(가장 높은 25%)의 반대쪽을 앞으로 잡고, 팔걸이를 뺀 가운데 앞쪽 절반의 최고점 = 좌판 윗면 */
  function v4SeatOf(mesh){
    if (mesh.userData.v4seat) return mesh.userData.v4seat;
    mesh.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), P = [], bb = new THREE.Box3(), v = new THREE.Vector3(), i;
    mesh.traverse(function(o){
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      var p = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (var k = 0; k < p.count; k += 2){ v.fromBufferAttribute(p, k).applyMatrix4(m); bb.expandByPoint(v); P.push(v.x, v.y, v.z); }
    });
    if (!P.length) return null;
    var dx = bb.max.x - bb.min.x, dz = bb.max.z - bb.min.z, ax = dx < dz ? 0 : 2, wx0 = 2 - ax;   // 짧은 축 = 앞뒤
    var c = [(bb.min.x + bb.max.x) / 2, 0, (bb.min.z + bb.max.z) / 2], hw = Math.max(dx, dz) / 2, hd = Math.min(dx, dz) / 2, yHi = bb.min.y + (bb.max.y - bb.min.y) * 0.75, sum = 0, top = -1e9;
    for (i = 0; i < P.length; i += 3) if (P[i + 1] > yHi) sum += P[i + ax] - c[ax];
    var dir = sum > 0 ? -1 : 1;
    for (i = 0; i < P.length; i += 3){ var f = (P[i + ax] - c[ax]) * dir; if (f > 0 && Math.abs(P[i + wx0] - c[wx0]) < hw * 0.6 && P[i + 1] > top) top = P[i + 1]; }
    var s = mesh.scale.x || 1;
    return (mesh.userData.v4seat = { top: top * s, edge: hd * s, cx: c[0] * s, cz: c[2] * s, yaw: ax === 0 ? dir * Math.PI / 2 : (dir > 0 ? 0 : Math.PI) });
  }
  /* 앉은 자세 실측(옷마다 1회) — bottom: 엉덩이·허벅지 밑면 높이 · legBack: 정강이·발의 가장 뒤쪽 (둘 다 root 기준 · 월드 길이) */
  function v4SitPose(ch){
    if (ch.v4sit) return ch.v4sit;
    var a = ch.actions && ch.actions.Sitting; if (!a) return null;
    ch.mixer.stopAllAction(); a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play(); ch.mixer.update(0);
    ch.root.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(ch.root.matrixWorld).invert(), sc = ch.root.scale.x, v = new THREE.Vector3(), bottom = 1e9, legBack = 1e9;
    ch.model.traverse(function(o){
      if (!o.isSkinnedMesh) return;
      o.skeleton.update();
      var g = o.geometry.attributes, fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform', w = new THREE.Vector4(), n = new THREE.Vector4();
      for (var i = 0; i < g.position.count; i++){
        w.fromBufferAttribute(g.skinWeight, i); n.fromBufferAttribute(g.skinIndex, i);
        var m = Math.max(w.x, w.y, w.z, w.w), b = o.skeleton.bones[m === w.x ? n.x : m === w.y ? n.y : m === w.z ? n.z : n.w], nm = (b && b.name) || '';
        var seat = /Hips|UpLeg/i.test(nm), leg = !seat && /Leg|Foot|Toe/i.test(nm);
        if (!seat && !leg) continue;
        v.fromBufferAttribute(g.position, i); o[fn](i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        if (seat) bottom = Math.min(bottom, v.y * sc); else legBack = Math.min(legBack, v.z * sc);
      }
    });
    return (ch.v4sit = (bottom < 1e8 && legBack < 1e8) ? { bottom: bottom, legBack: legBack } : null);
  }
  function v4SitOn(pr){   // 앉기 성공 = true · 앉은 클립이 없는 옷(원피스·치마·리그 다른 2벌)은 벤치 앞에 서서 쉰다 = false
    var H = S.human, seat = v4SeatOf(pr.mesh); if (!seat) return false;
    var yaw = pr.mesh.rotation.y + seat.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), r = pr.mesh.rotation.y;
    var bx = pr.x + seat.cx * Math.cos(r) + seat.cz * Math.sin(r), bz = pr.z - seat.cx * Math.sin(r) + seat.cz * Math.cos(r);
    var put = function(d){ H.root.position.x = bx + fx * d; H.root.position.z = bz + fz * d; };
    if (V4_SIT.active) v4SitEnd();
    V4_SIT.y0 = H.root.position.y || 0;
    if (V36_TOOL.anim){ V36_TOOL.anim = null; try { v36HideTools(); } catch (eTh) {} }
    H.root.rotation.y = yaw;
    try { S.mode = 'Idle'; applyMode(); updateUI(); } catch (e1) {}
    V4_SIT.out = { x: bx + fx * (seat.edge + 0.17), z: bz + fz * (seat.edge + 0.17), yaw: yaw };
    var pose = (v4AnimCheck('Sitting').ok && !v4ActionBusy()) ? v4SitPose(H) : null;
    if (!pose || !v4AnimPlayOnce('Sitting', 9200, { hold: true })){ put(seat.edge + 0.17); return false; }
    var act = H.actions.Sitting; act.stopFading(); act.setEffectiveWeight(1);   // 자리와 자세를 같은 프레임에 (서 있는 다리가 좌판을 지나가지 않게)
    V4_SIT.seatTopY = pr.mesh.position.y + seat.top;
    V4_SIT.y = V4_SIT.seatTopY - pose.bottom;
    put(seat.edge - pose.legBack + 0.006);   // 정강이·발이 좌판 앞 모서리 바로 앞에 걸리는 자리
    H.root.position.y = V4_SIT.y;
    V4_SIT.active = true; V4_SIT.until = performance.now() + 9000;
    return true;
  }
  function v4SitEnd(){
    V4_SIT.active = false; V4_SIT.seatTopY = null;
    if (V4ANIM.oneshot && V4ANIM.oneshot.name === 'Sitting') v4AnimEndOneShot(true);
    var H = S.human, o = V4_SIT.out; if (!H) return;
    H.root.position.y = V4_SIT.y0 || 0;
    if (o){   // 좌판 안에서 일어서지 않게 벤치 바로 앞으로
      H.root.position.x = o.x; H.root.position.z = o.z; V4_SIT.out = null;
      if (MOVE_ON){ try { Movement.teleport('human', o.x, o.z, H.root.rotation.y); } catch (eMvSe) {} }
    }
  }
  function v4PropInteract(key, silent){
    var pr = OP.props[key]; if (!pr || pr.stored || pr.deleted) return false;
    var act = V4_PROP_ACT[v4PropBase(key)]; if (!act) return false;
    v4EscortCancelEarly('prop');   // 14차 ①
    var x = pr.x, z = pr.z;
    var nm = (v37PropName ? v37PropName(key) : key);
    if (act.kind === 'sit'){
      if (S.human){
        try { S.tapActive = false; S.tapTarget = null; } catch (e0) {}
        var _sat = v4SitOn(pr);   // 9차 ⑨: 좌판 높이·정면·자세 전부 실측
        if (MOVE_ON){ try { Movement.teleport('human', S.human.root.position.x, S.human.root.position.z, S.human.root.rotation.y); } catch (eMvSit) {} }   // 1단계 코어: 앉기 장면전환 기준선 동기화
        try { showBubble('human', '아~ 편하다', 1800, 'happy'); } catch (e2) {}
      }
      v4Toast(nm + (_sat ? '에 앉아 잠시 쉬어요' : ' 앞에서 잠시 쉬어요'), null, 2400, 'propact');
      try { v4Sfx('click'); } catch (eS) {}
      return true;
    }
    if (act.kind === 'rest' || act.kind === 'cat'){
      var cat = v4NearestAnimal(x, z, true, 3.4) || v4NearestAnimal(x, z, false, 3.0);
      if (cat){ var rx = (act.kind === 'cat') ? 'pounce' : 'loaf'; v4ReactPlay(cat, cat.kind === 'cat' ? rx : 'stretch', 2.2); v4Toast((cat.name || '아이') + (act.kind === 'cat' ? '가 캣타워 근처에서 신나게 놀아요' : '가 방석에서 몽글몽글 쉬어요'), null, 2400, 'propact'); }
      else v4Toast(nm + ' 앞이 조용해요 — 가까이 오면 아이들이 쉬러 와요', null, 2200, 'propact');
      return true;
    }
    if (act.kind === 'eat' || act.kind === 'drink'){
      var dg2 = v4NearestAnimal(x, z, false, 3.4);
      if (dg2){ v4ReactPlay(dg2, 'sniff', 2.0); v4Toast((dg2.name || '아이') + (act.kind === 'eat' ? '가 밥그릇 앞에서 냠냠 먹어요' : '가 물그릇 앞에서 챱챱 마셔요'), null, 2400, 'propact'); }
      else v4Toast(nm + ' — 가까이 오면 아이들이 먹고 마셔요', null, 2200, 'propact');
      try { v4Sfx('dig'); } catch (eS) {}
      return true;
    }
    if (act.kind === 'treat'){
      v4Toast(v4TreatParty(x, z) ? '아이들과 간식을 나눠 먹어요' : nm + ' — 가까이 오면 아이들이 먹으러 와요', null, 2400, 'propact');
      return true;
    }
    if (act.kind === 'play'){
      var dg3 = v4NearestAnimal(x, z, false, 3.0);
      if (dg3){ v4ReactPlay(dg3, 'hop', 1.1); v4Toast((dg3.name || '아이') + '가 신나서 폴짝 뛰어요', null, 2200, 'propact'); }
      else v4Toast(nm + ' — 가까운 아이가 놀러 와요', null, 2000, 'propact');
      return true;
    }
    return false;
  }
  function v4PropActOnArrive(){
    if (!S.pendingPropAct) return;
    var p = S.pendingPropAct; S.pendingPropAct = null;
    if (performance.now() > p.until) return;
    try { v4PropInteract(p.key); } catch (e) {}
  }
  function v4SitTick(){
    if (!V4_SIT.active || !S.human) return;
    var now = performance.now();
    if (now > V4_SIT.until || !(V4ANIM.oneshot && V4ANIM.oneshot.name === 'Sitting') || S.tapActive || S.strolling || (typeof ESCORT !== 'undefined' && ESCORT.phase && ESCORT.phase !== 'idle')){
      v4SitEnd(); return;
    }
    S.human.root.position.y = V4_SIT.y;
  }
  function v4Rig(d){
    if (!d) return null;
    if (d._v4rig) return d._v4rig;
    var m = d.model || d.root; if (!m) return null;
    var r = { head: null, neck: null, spine: null, spine2: null, hips: null, tails: [], lf1: null, rf1: null, lf2: null, rf2: null, lb1: null, rb1: null, lb2: null, rb2: null };
    try {
      m.traverse(function(o){
        if (!o.isBone) return; var n = o.name || '';
        if (/^Head$/i.test(n) && !r.head) r.head = o;
        else if (/^Neck$/i.test(n) && !r.neck) r.neck = o;
        else if (/^Spine$/i.test(n) && !r.spine) r.spine = o;
        else if (/^Spine2$/i.test(n) && !r.spine2) r.spine2 = o;
        else if (/^Hips$/i.test(n) && !r.hips) r.hips = o;
        else if (/^Tail\d+$/i.test(n)) r.tails.push(o);
        else if (/^LeftFrontUpLeg$/i.test(n) && !r.lf1) r.lf1 = o;
        else if (/^RightFrontUpLeg$/i.test(n) && !r.rf1) r.rf1 = o;
        else if (/^LeftFrontLeg$/i.test(n) && !r.lf2) r.lf2 = o;
        else if (/^RightFrontLeg$/i.test(n) && !r.rf2) r.rf2 = o;
        else if (/^LeftUpLeg$/i.test(n) && !r.lb1) r.lb1 = o;
        else if (/^RightUpLeg$/i.test(n) && !r.rb1) r.rb1 = o;
        else if (/^LeftLeg$/i.test(n) && !r.lb2) r.lb2 = o;
        else if (/^RightLeg$/i.test(n) && !r.rb2) r.rb2 = o;
      });
      if (!r.head) m.traverse(function(o){ if (!r.head && o.isBone && /head/i.test(o.name || '')) r.head = o; });
      if (!r.tails.length) m.traverse(function(o){ if (o.isBone && /tail/i.test(o.name || '')) r.tails.push(o); });
    } catch (e) {}
    d._v4rig = r; return r;
  }
  function v4QuatClose(a, b){ return Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w) > 0.99999; }
  function v4RigBones(r){
    var out = []; [r.head, r.neck, r.spine, r.spine2, r.hips, r.lf1, r.rf1, r.lf2, r.rf2, r.lb1, r.rb1, r.lb2, r.rb2].forEach(function(b){ if (b) out.push(b); });
    (r.tails || []).forEach(function(b){ if (b) out.push(b); });
    return out;
  }
  function v4ReactPlay(d, name, dur){
    if (!d) return null;
    var def = V4REACTS[name]; if (!def) return null;
    var rig = v4Rig(d); if (!rig) return null;
    for (var i = V4_REACT.act.length - 1; i >= 0; i--) if (V4_REACT.act[i].d === d) v4ReactEnd(V4_REACT.act[i], i);
    var k = { d: d, r: rig, name: name, def: def, t0: performance.now(), dur: (dur || def.dur || 1.4) * 1000, tt: 0, e: 1, hopY: 0, spinYaw: 0, useSpin: name === 'spin',
      y0: d.root ? d.root.position.y : 0, yaw0: d.root ? d.root.rotation.y : 0, base: {}, last: {},
      bones: v4RigBones(rig) };
    k.bones.forEach(function(b){ k.base[b.uuid] = b.quaternion.clone(); k.last[b.uuid] = b.quaternion.clone(); });
    V4_REACT.act.push(k);
    if (V4_REACT.act.length > 6){ try { v4ReactEnd(V4_REACT.act[0], 0); } catch (e) {} }
    return k;
  }
  function v4ReactEnd(k, idx){
    if (!k) return;
    try {
      for (var i = 0; i < k.bones.length; i++){ var b = k.bones[i], base = k.base[b.uuid]; if (base) b.quaternion.copy(base); }
      if (k.d && k.d.root){ if (k.hopY) k.d.root.position.y = k.y0; if (k.useSpin) k.d.root.rotation.y = k.yaw0; }
    } catch (e) {}
    if (typeof idx === 'number' && idx >= 0) V4_REACT.act.splice(idx, 1);
    else { var j = V4_REACT.act.indexOf(k); if (j >= 0) V4_REACT.act.splice(j, 1); }
  }
  function v4ReactTick(dt, now){
    var perf = performance.now();
    for (var i = V4_REACT.act.length - 1; i >= 0; i--){
      var k = V4_REACT.act[i];
      var p = (perf - k.t0) / k.dur;
      if (p >= 1){ v4ReactEnd(k, i); continue; }
      if (p < 0) p = 0;
      k.tt = p; k.e = Math.sin(Math.PI * Math.min(1, p * 1.05)); k.hopY = 0; k.spinYaw = 0;
      for (var b = 0; b < k.bones.length; b++){
        var bn = k.bones[b], id = bn.uuid, last = k.last[id], base = k.base[id];
        if (last && v4QuatClose(bn.quaternion, last)) bn.quaternion.copy(base);
        else if (base) base.copy(bn.quaternion);
      }
      try { k.def.fn(k); } catch (eFn) {}
      for (var b2 = 0; b2 < k.bones.length; b2++){ var bn2 = k.bones[b2]; if (k.last[bn2.uuid]) k.last[bn2.uuid].copy(bn2.quaternion); }
      if (k.d && k.d.root){
        if (k.hopY) k.d.root.position.y = k.y0 + k.hopY;
        if (k.useSpin) k.d.root.rotation.y = k.yaw0 + k.spinYaw;
      }
    }
    // 주변 아이들 가끔 아기자기한 반응 (시야 근처 3~4마리만)
    if (!now || now > V4_REACT.next){
      V4_REACT.next = (now || perf) + 5200 + Math.random() * 5200;
      if (S.controls && ROSTER && ROSTER.npcs && ROSTER.npcs.length && !document.hidden){
        var tgt = S.controls.target, cands = [];
        ROSTER.npcs.forEach(function(n){ if (!n || !n.model || (V4PET.cur && V4PET.cur.d === n)) return; var dd = Math.hypot(n.root.position.x - tgt.x, n.root.position.z - tgt.z); if (dd < 4.5) cands.push(n); });
        if (cands.length){
          var a = cands[(Math.random() * cands.length) | 0];
          var isCat = v4BubIsCat(a);
          var set = isCat ? ['loaf', 'groom', 'tailcurl', 'stretch', 'pounce'] : ['wag', 'tilt', 'sniff', 'bow', 'stretch', 'hop', 'paw'];
          v4ReactPlay(a, set[(Math.random() * set.length) | 0]);
        }
      }
    }
  }
  function v4FindAnimal(name){
    var nm = String(name || '').trim();
    try { if (ESCORT && ESCORT.guest && (ESCORT.guest.name === nm || !nm)) return ESCORT.guest; } catch (e0) {}
    if (ROSTER && ROSTER.npcs){ for (var i = 0; i < ROSTER.npcs.length; i++) if (ROSTER.npcs[i].name === nm && ROSTER.npcs[i].model) return ROSTER.npcs[i]; }
    if (ROSTER && ROSTER.npcs){ for (var j = 0; j < ROSTER.npcs.length; j++) if (!nm && ROSTER.npcs[j].model) return ROSTER.npcs[j]; }
    if (ROSTER && ROSTER.dogs){ for (var k = 0; k < ROSTER.dogs.length; k++) if (ROSTER.dogs[k].name === nm) return ROSTER.dogs[k]; }
    return null;
  }
  function v4GiveLegendSeed(){
    if (!ST.data) stLoadLocal();
    ST.data.legendSeeds = (ST.data.legendSeeds || 0) + 1;
    try { stSave(); } catch (e0) {}
    v4Toast('전설의 씨앗을 발견했어요! 텃밭에 심으면 전설 식물이 자라요', null, 3200, 'lseed');
    try { v4Sfx('levelup'); } catch (eS) {}
    return ST.data.legendSeeds;
  }
