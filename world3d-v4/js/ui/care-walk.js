/* world3d · js/ui/care-gift.js → js/ui/care-walk.js — 산책 시트·에스코트 (care-gift.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
    var msgS = ''; try { if (V4CARE.msg && (Date.now() - (V4CARE.msgAt || 0) < 3000)) msgS = '<div class="v4wk-now v4wk-msg" role="status">' + escAttr(V4CARE.msg) + '</div>'; } catch (eMs) {}
    var h = '<div class="v4wk">' + msgS;
    if (walking) h += '<div class="v4wk-now"><i></i>' + escAttr((curName || '아이') + v4WithParticle(curName || '아이') + ' 산책 중이에요 · 끝나면 이어서 출발') + '</div>';
    h += '<div class="v4wk-row">';
    if (rec){
      var sub = '최근 산책 못 한 아이';
      if (walking && queued.length) sub += ' · 다음 ' + queued.slice(1, 3).map(function(e){ return escAttr(e.name); }).join(', ') + (queued.length > 3 ? ' 외' : '');
      var ph = ''; try { var rd = (typeof v4DogByName === 'function') ? (v4DogByName(rec.name) || rec) : rec; var rid = (rd && rd.id) || rec.id || ''; if (rid) ph = v4FeedPhotos(rid)[0] || ''; if (!ph && rec.id && rec.id !== rid) ph = v4FeedPhotos(rec.id)[0] || ''; } catch (ePh) {}
      h += '<div class="v4wk-card v4wk-rec">' +
           '<div class="v4wk-dog">' +
             '<span class="v4wk-ava" aria-hidden="true">' + (ph ? '<img src="' + escAttr(ph) + '" alt="" loading="lazy" onerror="this.remove()">' : escAttr((v4NameSay(rec.name) || '아이').charAt(0))) + '</span>' +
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
    try {
      var row0 = (typeof v4DogByName === 'function') ? v4DogByName(e.name) : null;
      var rr0 = row0 && row0.room;
      if (rr0 === 'R-B12') rr0 = 'R-B11';
      if (rr0 && ROSTER.kennels && ROSTER.kennels[rr0] && (!k || k.id !== rr0)) k = ROSTER.kennels[rr0];
    } catch (eR0) {}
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
    if (act === 'add'){ V4CARE.addMode = false; v4CloseSheet(); v4PickOpen(); return; }
    if (act === 'feedrec'){ V4SHARE.pickMode = false; v4ShareChoose({ id: qid || '', name: qname, room: qroom || '' }); return; }
    if (act === 'feedpick'){ v4SharePickOpen(); return; }
    if (act === 'roster'){ V4CARE.addMode = false; v4OpenRoster(); return; }
    if (act === 'recwalk'){ v4WalkAsk({ id: qid || '', name: qname, room: qroom }); try { if (V4.sheetOpen && V4.sheetKind === 'walkcare'){ var b0 = v4Dom('v4s-body'); if (b0) b0.innerHTML = v4CareSheetHtml(); } } catch (eRw) {} return; }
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
