/* world3d · js/ui/menu.js → js/ui/menu-hud.js — HUD·시트 열기·텃밭 (menu.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4NickOf(){
    try {
      if (typeof NET !== 'undefined' && NET.loggedIn){
        if (NET.profile && NET.profile.nickname) return String(NET.profile.nickname);
        if (NET.user){ var n = v4NickFromUser(NET.user, NET.profile); if (n) return n; }
        return '봉사자';
      }
    } catch (e) {}
    return '손님';
  }
  function v4SyncHud(){
    var nickEl = v4Dom('v4-who-nick'), lv = v4Dom('v4-who-lv'), coin = v4Dom('v4-coin-num');
    if (!nickEl) return;
    var nick = '손님';
    try { nick = v4NickOf(); } catch (e) {}
    nickEl.textContent = nick;
    if (lv) lv.textContent = 'Lv.' + (P2.level || 1);
    if (coin) coin.textContent = v4CoinShort(v4Coins());
    try { var mb = document.getElementById('v4-expmini-fill'); if (mb){ var ei = v4ExpInfo(); mb.style.width = ei.pct + '%'; var who = v4Dom('v4-who'); if (who) who.setAttribute('aria-label', '내 정보 · ' + nick + ' Lv.' + ei.lv + ' · 다음 레벨까지 ' + ei.pct + '%'); } } catch (eH) {}
  }
  function v4CloseV3Sheets(except){
    ['shop', 'acct', 'codex'].forEach(function(id){ if (id !== except){ try { closeSheet(id); } catch (e) {} } });
    if (except !== 'wardrobe'){ try { if (WARD && WARD.open) toggleWardrobe(false); } catch (eW) {} }
    v4scClose();
  }
  function v4OpenMe(){   // [손님 · Lv.1] 탭 → v3 내 정보 · 아바타 · 도감
    try { v4CloseDrawer(); v4CloseSheet(); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (e0) {}
    v4CloseV3Sheets('acct');
    try { openAcct(); } catch (e1) {}
  }
  function v4OpenShop(tab){   // [동전] 탭 → 상점 (의상 · 펫 · 후원품 · 도구)
    try { v4CloseDrawer(); v4CloseSheet(); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (e0) {}
    if (typeof tab === 'string' && V4_SHOP_TABS.some(function(t){ return t.k === tab; })) V4SHOP.tab = tab;
    if (EMBED){ v4CloseV3Sheets('shop'); toggleShop(true); return; }   // 홈페이지 틀 안에서는 홈페이지 상점이 담당
    v4CloseV3Sheets('');
    v4scOpen();
  }
  function v4OpenWardrobe(){   // v4.19 (65번): [≡] 옷장 카드 → 아바타 옷장 시트
    try { v4CloseDrawer(); v4CloseSheet(); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (e0) {}
    if (EMBED){ v4CloseV3Sheets('wardrobe'); toggleWardrobe(true); return; }
    v4CloseV3Sheets('');
    v4scOpen('cloth');
  }
  function v4GardenCounts(){
    var o = { ripe: 0, empty: 0, planted: 0, total: 0, seeds: 0 };
    (P2.slots || []).forEach(function(sl){
      o.total++;
      if (!v4PlotPlanted(sl)){ o.empty++; return; }
      o.planted++; if (v36DayOf(v36RecOf(sl)) >= 7) o.ripe++;
    });
    try { o.seeds = v4Seeds(); } catch (e) {}
    return o;
  }
  function v4GardenNearest(act){
    if (!S.human) return null;
    if (act === 'weed') return v4NearestOf(v4WeedAuto().filter(function(w){ return !V4GDRUN.tried[w.id]; }));
    var H = S.human.root.position, best = null, bd = 1e9;
    (P2.slots || []).forEach(function(sl){
      if (V4GDRUN.tried[sl.id]) return;
      var planted = v4PlotPlanted(sl);
      if (act === 'water'){   // 14차: 심었고 아직 덜 자랐고 오늘 물을 안 준 칸
        var rw = v36RecOf(sl); if (!planted || v36DayOf(rw) >= 7 || (rw.w && rw.w.indexOf(dayKey()) >= 0)) return;
      } else if (act === 'harvest' ? !(planted && v36DayOf(v36RecOf(sl)) >= 7) : planted) return;
      var d = Math.hypot(sl.x - H.x, sl.z - H.z);   // 12차 ⑥: 화단·밭 구분 없이 지금 자리에서 가장 가까운 칸
      if (d < bd){ bd = d; best = sl; }
    });
    return best;
  }
  function v4GardenMiniHtml(){
    var c = v4GardenCounts(), note = '';
    if (!c.seeds) note = '씨앗이 없어요 — 산책하고 똥을 치우면 나와요';
    else if (!c.empty) note = '빈 화단이 없어요 — 수확하면 다시 심을 수 있어요';
    return '<div class="v4-gdm">' +
      '<button type="button" data-gdact="harvest"' + (c.ripe ? '' : ' disabled') + '>수확<b>' + c.ripe + '</b></button>' +
      '<button type="button" data-gdact="plant"' + (c.seeds && c.empty ? '' : ' disabled') + '>심기<b>' + c.seeds + '</b></button></div>' +
      (note ? '<p class="v4-gdm-note">' + note + '</p>' : '');
  }
  function v4OpenGardenMini(){
    try { v4CloseDrawer(); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (e0) {}
    v4CloseV3Sheets('');
    V4.sheetKind = 'gdmini';
    v4OpenSheet('텃밭', v4GardenMiniHtml());
  }
  function v4GardenRunStop(){ V4GDRUN.act = ''; V4GDRUN.auto = false; V4GDRUN.tried = {}; V4GDRUN.go = null; V4GDRUN.say = ''; S.tapCarry = false; }
  function v4PlantSay(){   // 이번에 실제로 심을 개수 — 빈 화단이 모자라면 그만큼만 · 산책 중에는 한 칸만 들른다
    var c = v4GardenCounts(), n = S.strolling ? 1 : Math.min(c.seeds, c.empty);
    V4GDRUN.say = (S.strolling ? '씨앗 ' : '화단에 씨앗 ') + (n < c.seeds ? c.seeds + '개 중 ' : '') + n + '개 심을게요'; V4GDRUN.sayT = performance.now() + 3000;
  }
  function v4GardenDo(act, tg){   // 한 칸(잡초는 한 포기) — 산책 중이면 아이와 같이 들렀다 온다
    V4GDRUN.tried[tg.id] = 1;
    if (act !== 'weed') v4PlotAct(tg, act);
    else if (S.strolling) v4StrollDetourGo('weed', tg, tg.x, tg.z);
    else v37TapWeed(tg);
  }
  function v4GardenWhy(act){   // 그 일을 지금 할 수 없는 까닭 ('' = 할 수 있다)
    if (act === 'plant' && v4Seeds() <= 0) return '씨앗이 없어요 · 산책하면 나와요';
    var was = V4GDRUN.tried, tg; V4GDRUN.tried = {}; tg = v4GardenNearest(act); V4GDRUN.tried = was;
    return tg ? '' : act === 'plant' ? '빈 화단이 없어요' : act === 'water' ? '오늘 물 줄 식물이 없어요' : act === 'weed' ? '뽑을 잡초가 없어요' : '아직 다 자란 식물이 없어요';
  }
  function v4GardenGo(act, auto, slot){   // slot = 그 칸 하나만
    if (!S.human) return false;
    var why = slot ? '' : v4GardenWhy(act); if (why){ v4Toast(why, null, 1800, 'gdnone'); return false; }   // 할 게 없으면 하던 일은 그대로
    v4GardenRunStop();
    if (act === 'plant' && !slot) v4PlantSay();
    var tg = slot || v4GardenNearest(act);
    if (act === 'harvest' && !slot) return v4HarvestWalk(tg);   // 수확은 데려다주기만 — 작물은 직접 톡
    if (S.strolling){ v4GardenDo(act, tg); return true; }   // 산책 중: 기존처럼 같이 가서 한 칸 하고 다시 산책
    if (!v4GardenFree()) return false;
    if (!slot){ V4GDRUN.act = act; V4GDRUN.auto = !!auto; V4GDRUN.wait = 0; }
    v4GardenDo(act, tg);
    return true;
  }
  function v4GardenFree(){   // 새 텃밭 일을 시작해도 되는지 — 데리러 가던 산책은 접고, 걷던 중이면 멈춘다
    v4EscortCancelEarly('garden');   // 14차 ①: 할 일이 있을 때만(씨앗·빈 화단 확인 뒤) 산책을 접는다
    if (v4HardBusy()){ v4Toast('지금은 다른 동작 중이에요 — 잠시 뒤 다시 눌러 주세요', null, 1800, 'gdbusy'); return false; }
    if (S.tapActive || S.tapTarget || S.mode === 'Walk'){ S.tapActive = false; S.tapTarget = null; S.tapRoute = null; S.mode = 'Idle'; applyMode(); }   // 걷던 중이면 목적지를 화단으로 바꾼다
    return true;
  }
  function v4GardenNext(){   // 알아서 고르는 일: 씨앗과 빈 화단이 있으면 심기 먼저 → 다 심었으면 물주기·잡초뽑기 중 아무거나 · 수확은 고르지 않는다
    if (v4Seeds() > 0 && v4GardenNearest('plant')) return 'plant';
    var a = ['water', 'weed'].filter(function(k){ return !!v4GardenNearest(k); });
    return a.length ? a[(Math.random() * a.length) | 0] : '';
  }
  function v4GardenAuto(){   // [씨앗] 버튼 · '농사하자'
    if (V4GDRUN.act){ v4SeedAct(); return true; }   // 하는 중이면 고르는 버튼만 다시
    v4GardenRunStop();
    var k = v4GardenNext(), ripe = v4GardenCounts().ripe;
    if (!k){ v4SeedAct(ripe ? '다 자란 식물 ' + ripe + '개 · 수확할 수 있어요' : v4GardenWhy('plant') || '오늘 텃밭 일은 다 했어요'); return false; }
    if (!v4GardenGo(k, true)) return false;
    v4SeedAct(V4GDRUN.act ? '' : V4GDRUN.say || V4SEED_DO[k]);
    return true;
  }
  function v4GardenRunTick(now){
    if (V4GDRUN.go) v4HarvestArrive(now);
    if (!V4GDRUN.act) return;
    if (v4HardBusy() || V4.sheetOpen){ v4GardenRunStop(); return; }
    if (S.pendingPlot || S.tapActive || S.tapTarget || v4WorkBusy()){ V4GDRUN.wait = 0; return; }
    if (!V4GDRUN.wait){ V4GDRUN.wait = now + (V4GDRUN.act === 'weed' ? 750 : MOVE_ON && V4GDRUN.act === 'water' ? 500 : 2600); return; }   // 심기 · 호미질 모션이 끝날 때까지
    if (now < V4GDRUN.wait) return;
    V4GDRUN.wait = 0;
    var act = V4GDRUN.act, tg = (act === 'plant' && v4Seeds() <= 0) ? null : v4GardenNearest(act);
    if (!tg && V4GDRUN.auto && (act = v4GardenNext())){ V4GDRUN.act = act; tg = v4GardenNearest(act); if (act === 'plant') v4PlantSay(); v4SeedAct(); }   // 한 가지가 끝나면 다음 일로
    if (!tg){ v4GardenRunStop(); return; }
    S.tapCarry = true;   // 이어서 하는 일 = 체력도 이어진다 (v4TapPace)
    v4GardenDo(act, tg);
  }
