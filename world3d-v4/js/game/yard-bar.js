/* world3d · js/game/yard-bar.js — 하단 바 UI·소품 정보·밭 행동/팝업 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37BarEl(){ return document.getElementById('roomBar'); }
  function v37BarShowHtml(html, mode, opts){
    var el = v37BarEl(); if (!el) return;
    el.innerHTML = html; el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
    V37BAR.open = true; V37BAR.mode = mode; V37BAR.t = performance.now();
    var H = S.human && S.human.root.position; V37BAR.hx = H ? H.x : 0; V37BAR.hz = H ? H.z : 0;
    clearTimeout(V37BAR.hideT);
    var ms = (opts && opts.ms) || 0;
    if (ms > 0) V37BAR.hideT = setTimeout(function(){ if (V37BAR.mode === mode) v37HideBar(); }, ms);
  }
  function v37HideBar(){
    var el = v37BarEl(); if (!el) return;
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); el.innerHTML = '';
    V37BAR.open = false; V37BAR.mode = null; V37BAR.k = null; V37BAR.dog = null; V37BAR.slot = null;
    clearTimeout(V37BAR.hideT);
    try { if (typeof V37PLOT !== 'undefined') V37PLOT.slot = null; } catch (e0) {}
  }
  function v37ShowBar(k, dog){
    if (!v37BarEl()) return;
    var h = '';
    if (k){
      var g = (k.cell && k.cell.group === 'R') ? '우견사 ' : '좌견사 ';
      var lb = (k.cell && k.cell.label) ? k.cell.label : k.id;
      h += '<span class="rb-room">' + escAttr(g + lb) + '</span>';
      var names = (k.names && k.names.length) ? k.names : [k.items && k.items[0] ? k.items[0].name : ''];
      names.forEach(function(nm){ if (!nm) return; h += '<button type="button" class="rb-chip" data-rb="walk" data-name="' + escAttr(nm) + '">' + escAttr(nm) + (names.length === 1 ? ' 산책' : '') + '</button>'; });
      h += '<button type="button" class="rb-x" data-rb="close" aria-label="닫기">✕</button>';
      V37BAR.k = k; V37BAR.dog = null; V37BAR.slot = null;
      v37BarShowHtml(h, 'kennel', { ms: 12000 });
    } else if (dog){
      h += '<span class="rb-room">' + escAttr(dog.name || '강아지') + '</span>';
      h += '<button type="button" class="rb-chip" data-rb="pet">쓰다듬기</button>';
      h += '<button type="button" class="rb-x" data-rb="close" aria-label="닫기">✕</button>';
      V37BAR.k = null; V37BAR.dog = dog; V37BAR.slot = null;
      v37BarShowHtml(h, 'dog', { ms: 12000 });
    }
  }
  function v37BindBar(){
    var el = v37BarEl(); if (!el || el.__v37) return; el.__v37 = true;
    el.addEventListener('click', function(e){
      var b = e.target && e.target.closest ? e.target.closest('[data-rb],[data-pp]') : null; if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var pp = b.getAttribute('data-pp');
      if (pp){
        var slot = V37BAR.slot;
        if (pp === 'close' || !slot){ v37HideBar(); ROSTER.pinKey = null; ROSTER.pinUntil = 0; return; }
        v37HideBar();
        if (pp === 'harvest'){ v4HarvestAsk(slot); return; }
        // #94/#95: 제자리 즉시 실행 ❌ → 실제 그 식물/밭 앞까지 걸어간 뒤 모션
        var pBar = { slot: slot, act: pp, until: performance.now() + 90000 };   // 멀리서 눌러도 걸어갈 시간 충분히
        S.pendingPlot = walkToPlot(slot) ? pBar : null;
        return;
      }
      var a = b.getAttribute('data-rb');
      if (a === 'close'){ v37HideBar(); ROSTER.pinKey = null; ROSTER.pinUntil = 0; return; }
      if (a === 'walk'){ var nm = b.getAttribute('data-name'); var k = V37BAR.k; v37HideBar(); if (k) v35EscortStart(k.id, nm); return; }
      if (a === 'pet'){ var d = V37BAR.dog; if (d) v4TapDog(d); return; }
    });
  }
  function v37UpdateBar(now){
    if (!V37BAR.open) return;
    var H = S.human && S.human.root.position; if (!H){ v37HideBar(); return; }
    if (V37BAR.mode === 'kennel' && V37BAR.k){
      if (v37KennelDist(V37BAR.k, H.x, H.z) > 1.8) v37HideBar();
    } else if (V37BAR.mode === 'dog' && V37BAR.dog && V37BAR.dog.root){
      if (Math.hypot(H.x - V37BAR.dog.root.position.x, H.z - V37BAR.dog.root.position.z) > 2.0) v37HideBar();
    } else if (V37BAR.mode === 'plot' || V37BAR.mode === 'prop'){
      if (Math.hypot(H.x - V37BAR.hx, H.z - V37BAR.hz) > 0.6) v37HideBar();   // #106: 다른 곳으로 걸어가면 자연스럽게 닫힘
    }
  }
  function v37GradeOf(k){
    if (V37GRADE[k]) return V37GRADE[k];
    if (k.indexOf('lg_') === 0 || /ult_/.test(k)) return '전설';
    if (k.indexOf('nat3_') === 0) return /tree|bush|shrub/.test(k) ? '희귀' : '일반';
    if (k.indexOf('snowcap_') === 0) return '일반';
    if (v4PropBase(k) !== k) return v37GradeOf(v4PropBase(k));
    return '일반';
  }
  function v37PropName(k){
    return opLabel(v4PropBase(k));
  }
  function v37ShowPropInfo(key){
    if (!v37BarEl() || !key) return;
    var gr = v37GradeOf(key);
    var html = (gr && gr !== '일반' ? '<span class="rb-lv">' + escAttr(gr) + '</span>' : '')
      + '<span class="rb-tx"><b>' + escAttr(v37PropName(key)) + '</b></span>'
      + '<button type="button" class="rb-x" data-rb="close" aria-label="닫기">✕</button>';
    V37BAR.k = null; V37BAR.dog = null; V37BAR.slot = null;
    v37BarShowHtml(html, 'prop', { ms: 20000 });   // #106: 가만히 읽을 땐 충분히(20초) 머무름 — 다른 탭·이동·✕ 로 바로 닫힘
  }
  /* v4 QA Q17(12-28): 화단 한 칸의 '심었나' 판정 한 곳으로 통일 — 빈 밭에 물을 주거나 새싹이 생기는 오판 0 */
  function v4PlotPlanted(slot){
    try {
      var rec = v36RecOf(slot); if (!rec || !rec.p) return false;
      var day = v36DayOf(rec); if (!isFinite(day) || day <= 0) return false;
      return true;
    } catch (e) { return false; }
  }
  function v37PlotBarRefresh(slot){
    try { if (typeof V37BAR !== 'undefined' && V37BAR.open && V37BAR.mode === 'plot' && (!slot || V37BAR.slot === slot)) v37ShowPlotPop(slot || V37BAR.slot); } catch (e) {}
  }
  function v37DoPlotAct(slot, act){
    if (!slot || !S.human) return;
    if (!S._arriving && v4ActionBusy()) return;   // v4.16 (48번): 다른 동작 중 농사 모션 금지
    var rec = v36RecOf(slot), day = v36DayOf(rec);
    var planted = v4PlotPlanted(slot);
    if (act === 'plant'){
      if (rec && planted && day > 0){ toast('이미 식물이 자라고 있어요'); return; }
      if (v4Seeds() <= 0){ toast('씨앗이 없어요 — 산책하고 똥을 치우면 씨앗이 나와요'); return; }
      if (slot.bed && slot.bed.kind === 'flower'){   // 2027-01-02: 화단 한 판 = 빈 칸을 한 번에 싹 심는다
        if (!v37PlantBed(slot)) return;
        try { v4CutStart('light'); } catch (eCp) {}
        return;
      }
      v4TakeSeed(1);
      v4PlantNow(slot);
      try { v4CutStart('light'); } catch (eCp) {}
      return;
    }
    if (act === 'water'){
      /* v4 QA Q17(12-28): 빈 화단(심긴 씨앗 없음)에서는 물주기 차단 — 새싹이 생기지 않는다 */
      if (!rec || !planted || day <= 0){ toast('심은 식물이 없어요 — 먼저 씨앗을 심어 주세요'); v37PlotBarRefresh(slot); return; }
      if (day >= 7){ toast('다 자란 식물이에요 — 수확해 주세요'); return; }
      if (!rec.w) rec.w = [];
      var dk = dayKey();
      if (rec.w.indexOf(dk) >= 0){ toast('오늘은 이미 물을 줬어요 · 내일 또 줘요'); return; }
      var _wDone = function(){
        if (v36RecOf(slot) !== rec || rec.w.indexOf(dk) >= 0) return;   // 그 사이 바뀐 밭 · 이미 준 물 = 지급 0
        rec.w.push(dk); v36SaveSlot(slot); addReward(0, 2);
        toast('물을 줬어요! 내일 또 줘요');
        v36SyncSlot(slot);
        v37PlotBarRefresh(slot);
      };
      if (MOVE_ON){ if (!v4WorkBegin('water:' + slot.id, 2.4, _wDone)) return; mvFaceTo(slot.x, slot.z); }   // 3차 모션: 물을 다 준 뒤 1회 지급
      try { v4CutStart('light'); } catch (eCw) {}
      waterFx(slot);
      try { v4Sfx('clean'); } catch (eS2) {}
      if (!MOVE_ON) _wDone();
      return;
    }
    if (act === 'harvest'){
      if (!rec || day < 7){ toast('아직 다 자라지 않았어요'); return; }
      if (MOVE_ON && !v4WorkBegin('harvest:' + slot.id, 2.2, function(){ if (v36RecOf(slot) === rec && v36DayOf(rec) >= 7) v4HarvestNow(slot, rec); })) return;   // 3차 모션: 삽질이 끝난 뒤 1회 지급
      try { v36PlayTool('harvest', slot, 2.2); } catch (eTh) {}
      if (!MOVE_ON) v4HarvestNow(slot, rec);
      return;
    }
  }
  function v4HarvestNow(slot, rec){
    try { v4CutStart('light'); } catch (eCh) {}
    var legendHit = false;
    try { legendHit = (typeof v35Harvest === 'function') ? v35Harvest(slot) : false; } catch (e) {}
    if (!legendHit){
      var sp = slot.species || (rec && rec.sp);
      try { v4PlantSeen(sp); } catch (ePsn) {}   // 2차 패치: 도감 식물 탭 기록
      slot.rec = null; slot.day = 0;
      setSlotStage(slot, 0);
      addReward(10, 5);
      var _flAdd = false; try { _flAdd = !!(sp && v4FlowerAdd(sp)); } catch (eFlA) {}   // 24번: 수확한 꽃은 꽃 주머니에
      toast('수확 완료! ' + v4WonTx(10) + ' · +5 경험치' + (sp ? ' · ' + v35PlantLabel(sp) : '') + (_flAdd ? ' · 꽃 주머니에 담았어요' : ''));
      sparkleAt(slot.x, 0.28, slot.z);
      try { v4Sfx('clean'); } catch (eS3) {}   // 수확 소리 = 똥 치울 때와 같은 소리
      try { var _nbk = nearestDogTo(slot.x, slot.z); if (_nbk) v37BarkFor(_nbk); } catch (eB) {}
      try { if (sp) v4ShareStart(sp); } catch (eSh) {}
    }
  }
  function v37PlantBed(slot){   // 2027-01-02: 화단 한 판의 빈 칸을 앞줄부터 가진 씨앗만큼 한 번에 심는다
    var bed = slot && slot.bed, list = (bed && bed.slots) ? bed.slots.slice().sort(function(a, b){ return (a.idx || 0) - (b.idx || 0); }) : [slot];
    var empties = [];
    for (var i = 0; i < list.length; i++){
      var s = list[i], r0 = v36RecOf(s), d0 = v36DayOf(r0);
      if (!(r0 && v4PlotPlanted(s) && d0 > 0)) empties.push(s);
    }
    if (!empties.length){ toast('이미 식물이 자라고 있어요'); return 0; }
    var seeds = v4Seeds(); if (seeds <= 0){ toast('씨앗이 없어요 — 산책하고 똥을 치우면 씨앗이 나와요'); return 0; }
    var n = Math.min(seeds, empties.length), done = 0, legBefore = 0;
    try { if (!ST.data) stLoadLocal(); legBefore = (ST.data && ST.data.legendSeeds) || 0; } catch (eL) {}
    for (var j = 0; j < n; j++){
      if (!v4TakeSeed(1)) break;
      v4PlantNow(empties[j], true);
      done++;
    }
    if (!done) return 0;
    var legUsed = 0; try { legUsed = Math.max(0, legBefore - ((ST.data && ST.data.legendSeeds) || 0)); } catch (eLg) {}
    toast('화단 ' + done + '칸에 새싹을 심었어요 · 남은 씨앗 ' + v4Seeds() + '알' + (legUsed ? ' · 전설의 씨앗 ' + legUsed + '알 사용' : ''));
    try { v36PlayTool('plant', slot, 1.1); } catch (eT) {}
    try { v4Sfx('dig'); } catch (eS) {}
    return done;
  }
  function v4PlantNow(slot, silent){
    if (!slot) return;
    if (!ST.data) stLoadLocal();
    /* 화단 격자 한 칸을 통째로 새로 심는다 — 이전에 심었던 표시·기록(모델·종·저장값)을 먼저 정리 */
    try {
      if (slot.mesh){ if (slot.mesh.parent) slot.mesh.parent.remove(slot.mesh); slot.mesh = null; }
      slot.species = null; slot.rec = null; slot.day = 0; slot.stage = 0; slot.seq = (slot.seq || 0) + 1;
      if (ST.data){ if (ST.data.slots) delete ST.data.slots[slot.id]; if (ST.data.slotDel) delete ST.data.slotDel[slot.id]; }
    } catch (eClr) {}
    var legUse = false;
    if ((ST.data.legendSeeds || 0) > 0){ legUse = true; ST.data.legendSeeds = (ST.data.legendSeeds || 0) - 1; }
    slot.rec = { p: Date.now(), w: [], sp: null, nb: 1 }; slot.day = 1;
    if (legUse){
      var ults = (typeof PLANT_SETS !== 'undefined' && PLANT_SETS.ult) ? PLANT_SETS.ult : [];
      slot.rec.lsp = ults.length ? ults[(Math.random() * ults.length) | 0] : null;
    } else if (Math.random() < LEGEND_SEED_P){
      try { v4GiveLegendSeed(); } catch (eLs) {}
    }
    setSlotStage(slot, 1);
    addReward(0, 2);
    if (!silent) toast(legUse ? '전설의 씨앗을 심었어요! 다 자라면 전설 식물이 돼요' : '새싹을 심었어요! 하루에 한 단계씩 자라요 · 남은 씨앗 ' + v4Seeds() + '알');
    /* v4 QA Q17(12-28): 심는 즉시 상태 갱신·시각 피드백·도구 모션 확실히 */
    try { sparkleAt(slot.x, 0.16, slot.z); } catch (eSp0) {}
    try { v37PlotBarRefresh(slot); } catch (eRb0) {}
    if (!silent){ try { v36PlayTool('plant', slot, 1.1); } catch (eT) {} try { v4Sfx('dig'); } catch (eS4) {} }
  }
  function v37PlotBedName(slot){
    var bed = slot && slot.bed; if (!bed) return '';
    var id = String(bed.name || bed.id || ''), m = /^([A-Z])-?(\d+)$/.exec(id), n = m ? +m[2] : 0;
    if (bed.kind === 'flower') return '화단 ' + (n || id) + '번';
    var side = m ? ({ L: '왼쪽 ', R: '오른쪽 ', W: '아래 ' }[m[1]] || '') : '';
    return '텃밭 ' + side + (n || id) + '번';
  }
  function v37ClosePlotPop(){ if (V37BAR.open && V37BAR.mode === 'plot') v37HideBar(); V37PLOT.slot = null; }
  function v37ShowPlotPop(slot){
    if (!slot || !v37BarEl()) return;
    V37PLOT.slot = slot; V37BAR.k = null; V37BAR.dog = null; V37BAR.slot = slot;
    var rec = v36RecOf(slot), day = v36DayOf(rec), h = '';
    var bedTx = escAttr(v37PlotBedName(slot));
    var planted = v4PlotPlanted(slot);
    if (!rec || !planted || !isFinite(day) || day <= 0){
      var sdN = 0; try { sdN = v4Seeds(); } catch (eSd0) {}
      h = '<span class="rb-tx"><b>빈 밭</b>' + (bedTx ? '<span class="rb-sub">' + bedTx + '</span>' : '') + '<span class="rb-sub">씨앗 주머니 ' + sdN + '알</span></span>' +
          '<button type="button" class="rb-btn" data-pp="plant">' + (sdN > 0 ? ('씨앗 심기 (' + sdN + '알)') : '씨앗 심기') + '</button>' +
          '<button type="button" class="rb-x" data-pp="close" aria-label="닫기">✕</button>';
    } else {
      var spKey = slot.species || (rec && rec.sp) || null;
      var spName = spKey ? v35PlantLabel(spKey) : '새싹';
      var left = Math.max(0, 7 - day);
      var watered = !!(rec.w && rec.w.indexOf(dayKey()) >= 0);
      if (day >= 7){
        h = '<span class="rb-tx"><b>' + escAttr(spName) + '</b><span class="rb-sub">다 자랐어요</span></span>' +
            '<button type="button" class="rb-btn" data-pp="harvest">수확하기</button>';
      } else {
        h = '<span class="rb-tx"><b>' + escAttr(spName) + ' (' + left + '일 남음)</b>' +
            (watered ? '<span class="rb-sub">오늘 물 줬어요</span>' : (bedTx ? '<span class="rb-sub">' + bedTx + '</span>' : '')) + '</span>';
        if (!watered) h += '<button type="button" class="rb-btn" data-pp="water">물 주기</button>';
      }
      h += '<button type="button" class="rb-x" data-pp="close" aria-label="닫기">✕</button>';
    }
    v37BarShowHtml(h, 'plot', { ms: 20000 });   // #106: 가만히 읽을 땐 충분히(20초) 머무름 — 다른 탭·이동·✕ 로 바로 닫힘
  }
  function v37BindPlotPop(){}   // #106: 별도 plotPop 바 폐지 — v37BindBar 가 data-pp 까지 처리
  function v37UpdatePlotPop(now){}   // #106: 자동 닫힘은 v37BarShowHtml 의 hideT 타이머가 담당
