/* world3d · js/ui/menu.js → js/ui/menu-overlay.js — 창 열림 판정·닫기·홈 (menu.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4AnyOverlayOpen(skip2d){   // 13차 ④: skip2d = 2D 배치도는 빼고 — 2D 에서는 하단 바·안내를 그대로 쓴다
    try {
      if (V4.sheetOpen) return true;   // 11차 ②: 입력·듣기는 바 안에서 하므로 바·토스트를 숨기지 않는다 · v4.16 (18번): 플로팅 메뉴는 하단 버튼 바를 숨기지 않는다
      if (document.querySelector('#shop.open, #acct.open, #codex.open, #wardrobe.open, #v4sc.open')) return true;
      var m = document.getElementById('v42d'); if (!skip2d && m && !m.hidden) return true;
      var l = document.getElementById('v4lottery'); if (l && l.classList && l.classList.contains('open')) return true;
      var f = document.getElementById('v4feed'); if (f && f.classList && f.classList.contains('open')) return true;
      var sc = document.getElementById('shareCard'); if (sc && sc.classList.contains('open')) return true;
      var pr = document.getElementById('v4propbar'); if (pr && pr.classList.contains('on')) return true;
    } catch (e) {}
    return false;
  }
  function v4SyncSheetBody(){
    try { document.body.classList.toggle('v4-sheet-open', v4AnyOverlayOpen(true)); document.body.classList.toggle('v4-2d-open', !!V4MAP.open); } catch (e) {}
    try { document.body.classList.toggle('v4-drawer-open', !!V4.drawerOpen); } catch (e2) {}
  }
  function v4OvlAdd(kind){
    if (V4OVL.list.indexOf(kind) < 0) V4OVL.list.push(kind);
    if (!V4OVL.pushed){ try { history.pushState({ v4ov: 1 }, ''); V4OVL.pushed = true; } catch (e) {} }
    v4SyncSheetBody();
  }
  function v4OvlDrop(kind){
    var i = V4OVL.list.indexOf(kind);
    if (i >= 0) V4OVL.list.splice(i, 1);
    if (!V4OVL.list.length && V4OVL.pushed){
      // 같은 동작에서 다른 패널이 바로 열리면(pushState 재사용) 기록을 지우지 않는다
      setTimeout(function(){
        if (V4OVL.list.length || !V4OVL.pushed) return;
        V4OVL.pushed = false; V4OVL.skip++;
        try { history.back(); } catch (e) {}
      }, 0);
    }
    v4SyncSheetBody();
  }
  function v4CloseOverlayByKind(kind){
    if (kind === 'drawer'){ v4OpenDrawer(false); return; }
    if (kind === 'chat'){ v4BarClose(true); return; }
    if (kind === 'v4sheet'){ v4CloseSheet(); return; }
    if (kind === 'shop' || kind === 'acct' || kind === 'codex'){ try { closeSheet(kind); } catch (e) {} return; }
    if (kind === 'wardrobe'){ try { toggleWardrobe(false); } catch (e) {} return; }
    if (kind === '2d'){ v4Close2D(); return; }
    if (kind === 'lottery'){ try { v4LotteryClose(); } catch (e) {} return; }
    if (kind === 'feed'){ try { v4FeedClose(); } catch (e) {} return; }
    if (kind === 'share'){ var sc = v4Dom('shareCard'); if (sc) sc.classList.remove('open'); v4SyncSheetBody(); return; }
    if (kind === 'propbar'){ try { v4PropBarHide(); } catch (e) {} return; }
    if (kind === 'confirm'){ try { v4ShopConfirmClose(); } catch (e) {} return; }
    if (kind === 'kennel'){ v52KennelExit(); return; }
    if (kind === 'sc'){ v4scClose(); return; }
    if (kind === 'room'){ try { v52Exit(); } catch (e) {} return; }   // v52: 휴대폰 뒤로가기 → 방 밖 운동장으로 (그다음 뒤로가기는 홈)
  }
  function v4ExitArm(){
    if (EMBED || performance.now() < V4EXIT.until) return;
    try {
      var st = history.state;
      if (st && (st.v4root || st.v4ov || st.v4rot)) return;
      if (V4OVL.pushed || V4LANDHIST.pushed) return;
      history.replaceState({ v4base: 1 }, ''); history.pushState({ v4root: 1 }, '');
    } catch (e) {}
  }
  function v4ExitAsk(){
    if (EMBED || performance.now() < V4EXIT.until){ V4EXIT.until = 0; v4GoHome(); return; }
    V4EXIT.until = performance.now() + 2000;
    var p = v4Dom('v4exitpill');
    if (p){ p.hidden = false; try { p.offsetWidth; } catch (e0) {} p.classList.add('on'); }
    if (V4EXIT.timer) clearTimeout(V4EXIT.timer);
    V4EXIT.timer = setTimeout(function(){ V4EXIT.until = 0; if (p){ p.classList.remove('on'); setTimeout(function(){ if (!p.classList.contains('on')) p.hidden = true; }, 220); } v4ExitArm(); }, 2000);
  }
  function v4Dom(id){ return document.getElementById(id); }
  function v4BgmFadeOutNav(url, ms){
    ms = ms || 650;   // v4.20 (86번): 화면 전환 = 0.65초 곡선 페이드아웃 (BGM + 빗소리 동시)
    try {
      V4SOUND.duck = 0;
      var a = P2.bgm && P2.bgm.audio;
      if (a && !a.paused && P2.bgm.on){
        _bgmFadeTo(0, false, ms);
        try { v4SyncRainGain(ms); } catch (eR) {}
        setTimeout(function(){ try { a.pause(); } catch (e) {} try { v4RainPause(true); } catch (eR2) {} location.href = url; }, ms + 40);
        return;
      }
      try { v4SyncRainGain(ms); } catch (eR3) {}
      setTimeout(function(){ location.href = url; }, ms + 40);
      return;
    } catch (e) {}
    location.href = url;
  }
