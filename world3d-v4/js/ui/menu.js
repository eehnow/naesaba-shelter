/* world3d · js/ui/menu.js — 메뉴·아래 시트·주머니·명단 창
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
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
  function v4GoHome(){ v4BgmFadeOutNav('../v4/'); }
  function v4BackOrHome(){
    try {
      if (document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port')){ v4Rotate(); return; }   // 가로 전체화면 → 세로 인게임 먼저
      if (window.innerWidth > window.innerHeight){ document.body.classList.add('v4-port'); try { history.pushState({ v4rot: 1 }, ''); V4LANDHIST.pushed = true; } catch (e0) {} try { window.dispatchEvent(new Event('resize')); } catch (e1) {} return; }
    } catch (e) {}
    v4ExitAsk();
  }
  function v4GoFeedByName(name){
    var n = String(name || '').trim();
    if (!n) return false;
    try { if (v4FeedOpenByName(n)) return true; } catch (e0) {}
    try { v4DogsLoad(true).then(function(){ try { v4FeedOpenByName(n); } catch (e1) {} }); } catch (e2) {}
    return true;
  }
  function v4ToastOff(){   // 지금 표시 중인 토스트만 내린다
    if (V4TOAST_TIMER){ clearTimeout(V4TOAST_TIMER); V4TOAST_TIMER = null; }
    V4.toastKey = ''; V4.tapHoldUntil = 0; V4.tapKey = ''; V4TQ.ms = 0; V4TQ.shownAt = 0; document.body.classList.remove('v4-toast-over');
    var t = v4Dom('v4toast'); if (!t) return;
    t.classList.remove('on', 'tap');
    t.onclick = null; t.__fn = null; t.__ng = false; t.__t0 = 0;
  }
  function v4ToastClear(){ V4TQ.list.length = 0; v4ToastOff(); }   // 현재 + 대기열 모두 비움 (오버레이가 열린 상태)
  function v4ToastBlocked(){
    try { return !!((typeof v4AnyOverlayOpen === 'function' && v4AnyOverlayOpen(true)) || V4.drawerOpen || V4.sheetOpen); } catch (eOv) { return false; }
  }
  function v4HideToast(){   // 현재 토스트를 내리고 다음 대기 토스트를 이어서
    v4ToastOff();
    if (!V4TQ.list.length) return;
    if (!V4TQ.list[0].over && (V4SC.open || v4ToastBlocked())){ v4ToastClear(); return; }
    v4ToastShow(V4TQ.list.shift());
  }
  /* 드래그가 취소 경로로 끝나면 후원 안내(600000ms)가 남아 대기열을 막으므로 — 끌고 있지 않으면 바로 정리 */
  function v4ToastDragSweep(){
    if (OP.drag) return;
    V4TQ.list = V4TQ.list.filter(function(q){ return q.key.indexOf('dragdonor:') !== 0; });
    if (V4.toastKey.indexOf('dragdonor:') === 0) v4HideToast();
  }
  function v4Toast(text, onTap, ms, key, noGuard){
    if (window.Map2dLive && Map2dLive.toast(text, onTap, ms, noGuard)) return;   // 4차: 2D 로 노는 중에는 지도 위에 같은 토스트
    var t = v4Dom('v4toast'); if (!t) return;
    if (V4SC.open){ v4scMsg(text); return; }
    if (v4ToastBlocked()){ if (!document.body.classList.contains('v4-toast-over')) v4ToastClear(); return; }
    var it = { text: String(text === undefined || text === null ? '' : text), fn: onTap || null, ms: (ms === undefined || ms === null) ? 2500 : ms, key: key || ('msg:' + text), ng: !!noGuard };
    if (!onTap && V4.toastKey && V4.toastKey !== it.key && performance.now() < (V4.tapHoldUntil || 0)) return;   // 누른 토스트가 남아 있는 동안 다른 안내는 끼어들지 않는다
    if (!V4.toastKey || V4.toastKey === it.key){ v4ToastShow(it); return; }
    for (var i = 0; i < V4TQ.list.length; i++) if (V4TQ.list[i].key === it.key){ V4TQ.list[i] = it; return; }
    V4TQ.list.push(it);
    if (V4TQ.list.length > V4TQ.MAX) V4TQ.list.shift();
  }
  function v4ToastNow(text, onTap, ms, key, noGuard){   // 방금 톡 한 것의 안내 — 기다리지 않고 바로. 앞 토스트·대기열은 버리고 4초 이상 유지
    var dur = Math.max(ms === undefined || ms === null ? 4000 : ms, 4000);
    V4TQ.list.length = 0;
    if (V4.toastKey) v4ToastOff();
    V4.tapHoldUntil = performance.now() + dur; V4.tapKey = key || '';
    v4Toast(text, onTap, dur, key, noGuard);
  }
  function v4ToastAuto(text, onTap, ms, key){   // 가까이 가서 뜨는 안내 — 다른 토스트가 떠 있으면 겹치지 않게 생략
    if (V4.toastKey) return;
    if (window.Map2dLive && Map2dLive.toast(text, onTap, ms)) return;
    v4ToastShow({ text: String(text === undefined || text === null ? '' : text), fn: onTap || null, ms: (ms === undefined || ms === null) ? 2500 : ms, key: key || ('msg:' + text), ng: false });
  }
  function v4ToastOver(text, ms, key){   // 13차 ⑥: 피드·도감처럼 화면을 덮는 창을 연 명령의 안내 — 그 창 위에 보여 준다
    var it = { text: String(text), fn: null, ms: ms || 1800, key: key, ng: false, over: true };
    if (V4.toastKey && document.body.classList.contains('v4-toast-over')) V4TQ.list.push(it); else { v4ToastClear(); v4ToastShow(it); }
  }
  function v4ToastShow(it){
    var t = v4Dom('v4toast'); if (!t) return;
    document.body.classList.toggle('v4-toast-over', !!it.over);
    var changed = (t.textContent !== it.text) || !t.classList.contains('on');
    if (changed) t.__t0 = performance.now();
    t.__ng = it.ng;
    t.textContent = it.text;
    t.classList.add('on');
    if (it.fn){
      t.classList.add('tap');
      t.__fn = it.fn;
      t.onclick = function(ev){
        ev.preventDefault(); ev.stopPropagation();
        if (!t.__ng && performance.now() - (t.__t0 || 0) < V4TOAST_GUARD_MS) return;   // 뜨자마자 0.25초 — 오터치 무시
        var f = t.__fn; v4HideToast(); if (f){ try { f(); } catch (e) {} }
      };
    } else {
      t.classList.remove('tap'); t.__fn = null; t.onclick = null;
    }
    V4.toastKey = it.key; V4TQ.ms = it.ms; V4TQ.shownAt = performance.now();
    if (V4TOAST_TIMER) clearTimeout(V4TOAST_TIMER);
    V4TOAST_TIMER = setTimeout(v4HideToast, it.ms);
  }
  /* v4.16 (48/49번) — 공통 상태 가드: 산책·에스코트·이동·피드 열림·다른 도구 동작 중에는 딴짓 금지 */
  function v4FeedIsOpen(){ var f = v4Dom('v4feed'); return !!(f && f.classList && f.classList.contains('open')); }
  function v4HardBusy(){
    try {
      if (typeof S !== 'undefined' && S && S.strolling) return true;
      if (typeof ESCORT !== 'undefined' && ESCORT && ESCORT.phase && ESCORT.phase !== 'idle') return true;
      if (v4FeedIsOpen()) return true;
    } catch (e) {}
    return false;
  }
  function v4ActionBusy(){
    try {
      if (v4HardBusy()) return true;
      if (typeof S !== 'undefined' && S && !S._arriving){
        if (S.tapActive || S.tapTarget) return true;
        if (S.mode === 'Walk') return true;
      }
    } catch (e) {}
    return false;
  }
  /* 47번: 가끔(26~44초) 가까운 운동장 아이가 따뜻한 한마디 — v3 말풍선 멘트 복원 */
  function v4IdleBubble(now){
    try {
      if (!V4_BUB.chat || v4HardBusy() || (window.V4BOND && V4BOND.busy())) return;   // 뛰어온 아이·부른 아이의 말을 가리지 않게
      if (V4.chatOpen || V4.drawerOpen || V4.sheetOpen) return;
      if (!V4_BUB.armed){ V4_BUB.armed = 1; V4_BUB.nextNpcAt = now + 16000 + Math.random() * 10000; return; }   // 첫 인사는 입장 직후 말고 16~26초 뒤에
      if (now < (V4_BUB.nextNpcAt || 0)) return;
      V4_BUB.nextNpcAt = now + 26000 + Math.random() * 18000;
      if (!ROSTER || !ROSTER.npcs || !ROSTER.npcs.length || !S.camera) return;
      var cands = [];
      ROSTER.npcs.forEach(function(n){ if (n && n.root && n.root.parent && n.model && !n.bond) cands.push(n); });
      if (!cands.length) return;
      var d = cands[(Math.random() * cands.length) | 0];
      var tx = v4BubPoolLine(d); if (!tx) return;
      showBubble(d.key, tx, 3000, 'happy');
    } catch (e) {}
  }
  function v4BgmPct(){
    var pct = Math.round(((P2 && P2.bgm && P2.bgm.vol) || 0.40) * 100);
    try { if (typeof v37ReadVolPct === 'function') pct = v37ReadVolPct(); } catch (e0) {}
    return Math.max(0, Math.min(100, pct | 0));
  }
  function v4SyncBgmPill(){
    var wrap = v4Dom('v4-bgm-pill'); if (!wrap) return;
    var on = !!(P2 && P2.bgm && P2.bgm.on);
    wrap.classList.toggle('is-off', !on);
    var pct = v4BgmPct();
    var tg = v4Dom('v4-bgm-toggle');
    if (tg){
      tg.setAttribute('aria-pressed', on ? 'true' : 'false');
      tg.setAttribute('aria-label', on ? '소리 켜짐 — 탭: 끄기 · 꾹 누르거나 끌기: 볼륨 막대' : '소리 꺼짐 — 탭: 켜기 · 꾹 누르거나 끌기: 볼륨 막대');
    }
    var pc = v4Dom('v4-bgm-pct'); if (pc) pc.textContent = (on ? '' : 'OFF ') + pct + '%';
    var fl = v4Dom('v4-bgm-fill'); if (fl) fl.style.height = pct + '%';
    var th = v4Dom('v4-bgm-thumb'); if (th) th.style.bottom = pct + '%';
    var ost = v4Dom('v4d-ost'); if (ost) ost.textContent = on ? 'OST 켜짐' : 'OST 꺼짐';
  }
  function v4BgmPopOpen(open){
    var pop = v4Dom('v4-bgm-pop'); if (!pop) return;
    var want = (open === undefined) ? !V4.bgmOpen : !!open;
    V4.bgmOpen = want;
    if (V4.bgmT){ clearTimeout(V4.bgmT); V4.bgmT = 0; }
    if (want){ pop.hidden = false; try { pop.offsetWidth; } catch (e0) {} pop.classList.add('on'); }
    else { pop.classList.remove('on'); pop.hidden = true; }
    v4SyncBgmPill();
  }
  function v4BgmToggle(){
    var next = !(P2 && P2.bgm && P2.bgm.on);
    try { setBgm(next); } catch (e) { P2.bgm.on = next; }
    v4SyncBgmPill();
  }
  function v4BgmSetPct(pct){
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    try { setBgmVol(pct / 100); } catch (e0) {}
    if (pct > 0 && P2 && P2.bgm && !P2.bgm.on){ try { setBgm(true); } catch (e1) {} }
    v4SyncBgmPill();
    return pct;
  }
  /* 2026-12-30 터치 볼륨 다시 짬: ♪ 가 화면 맨 위에 있어서 '누른 채 위로 끌기'는 손가락이 화면 밖으로 나가야 했고(올릴 수 없음),
     막대는 끄는 동안에만 보이고 눌러지지도 않았다(pointer-events: none).
     · 2026-12-30 오후: ♪ 한 번 탭 = 소리 끄기/켜기 (페이드 인·아웃, 켜면 쓰던 볼륨 그대로) — 사용자 요청으로 되살림
     · ♪ 를 꾹 누르거나(0.35초) 끌면 볼륨 막대가 열림 · 막대 아무 데나 누르거나 끌면 그 높이가 곧 볼륨 (위 100% · 아래 0%)
     · 막대 위 숫자 탭 = 음소거/켜기 · 바깥을 누르거나 3.5초 동안 안 만지면 접힘
     · ♪ 를 누른 채 위아래로 끌기도 그대로 됨 (위 = 크게) */
  function v4BgmIdle(){
    if (V4.bgmT){ clearTimeout(V4.bgmT); V4.bgmT = 0; }
    V4.bgmT = setTimeout(function(){ V4.bgmT = 0; if (V4.bgmOpen && V4BGM.id == null && V4BGM.pid == null) v4BgmPopOpen(false); }, 3500);
  }
  function v4BgmPctAt(y){
    var tr = v4Dom('v4-bgm-track'); if (!tr) return null;
    var r = tr.getBoundingClientRect(); if (!r.height) return null;
    return (r.bottom - y) / r.height * 100;
  }
  function v4BgmBindDrag(){
    var tg = v4Dom('v4-bgm-toggle'); if (!tg || tg.__v4b) return; tg.__v4b = true;
    tg.addEventListener('pointerdown', function(e){
      e.preventDefault(); e.stopPropagation();
      V4BGM.id = e.pointerId; V4BGM.y0 = e.clientY; V4BGM.pct0 = v4BgmPct(); V4BGM.moved = false; V4BGM.lp = false;
      try { tg.setPointerCapture(e.pointerId); } catch (er) {}
      if (V4BGM.lpT) clearTimeout(V4BGM.lpT);
      V4BGM.lpT = setTimeout(function(){ V4BGM.lpT = 0; if (V4BGM.id != null && !V4BGM.moved){ V4BGM.lp = true; v4BgmPopOpen(true); } }, 350);   // 꾹 누르기 = 막대 열기
    });
    tg.addEventListener('pointermove', function(e){
      if (V4BGM.id !== e.pointerId) return;
      var dy = V4BGM.y0 - e.clientY;
      if (!V4BGM.moved && Math.abs(dy) < 4) return;   // 2026-12-30: 7 → 4px (더 빨리 반응)
      if (!V4BGM.moved){ V4BGM.moved = true; if (V4BGM.lpT){ clearTimeout(V4BGM.lpT); V4BGM.lpT = 0; } v4BgmPopOpen(true); }
      v4BgmSetPct(V4BGM.pct0 + dy * 100 / V4BGM.H_PX);
    });
    function end(e){
      if (V4BGM.id !== e.pointerId) return;
      var wasMove = V4BGM.moved, wasLp = V4BGM.lp;
      V4BGM.id = null; V4BGM.moved = false; V4BGM.lp = false;
      if (V4BGM.lpT){ clearTimeout(V4BGM.lpT); V4BGM.lpT = 0; }
      if (wasMove || wasLp){ v4BgmIdle(); }                         // 끌거나 꾹 누른 뒤에도 막대는 잠깐 보인다 (결과 확인 · 막대 직접 조절)
      else { v4BgmToggle(); if (V4.bgmOpen) v4BgmIdle(); }         // 짧게 탭 = 소리 끄기/켜기
    }
    tg.addEventListener('pointerup', end);
    tg.addEventListener('pointercancel', function(e){ if (V4BGM.id === e.pointerId){ V4BGM.id = null; V4BGM.moved = false; V4BGM.lp = false; if (V4BGM.lpT){ clearTimeout(V4BGM.lpT); V4BGM.lpT = 0; } if (V4.bgmOpen) v4BgmIdle(); } });
    tg.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (e.detail === 0) v4BgmToggle(); });   // 키보드(Enter/Space) 전용 = 음소거
    var pop = v4Dom('v4-bgm-pop');
    if (pop){
      pop.addEventListener('pointerdown', function(e){
        e.preventDefault(); e.stopPropagation();
        if (V4.bgmT){ clearTimeout(V4.bgmT); V4.bgmT = 0; }
        if (e.target && e.target.id === 'v4-bgm-pct'){ v4BgmToggle(); v4BgmIdle(); return; }   // 숫자 탭 = 음소거/켜기
        V4BGM.pid = e.pointerId;
        try { pop.setPointerCapture(e.pointerId); } catch (er) {}
        var v = v4BgmPctAt(e.clientY); if (v != null) v4BgmSetPct(v);
      });
      pop.addEventListener('pointermove', function(e){
        if (V4BGM.pid !== e.pointerId) return;
        e.preventDefault();
        var v = v4BgmPctAt(e.clientY); if (v != null) v4BgmSetPct(v);
      });
      var popEnd = function(e){ if (V4BGM.pid !== e.pointerId) return; V4BGM.pid = null; v4BgmIdle(); };
      pop.addEventListener('pointerup', popEnd);
      pop.addEventListener('pointercancel', popEnd);
      pop.addEventListener('click', function(e){ e.stopPropagation(); });
    }
    document.addEventListener('pointerdown', function(e){   // 바깥을 누르면 접힘 (누른 동작은 그대로 지나간다)
      if (!V4.bgmOpen) return;
      var w = v4Dom('v4-bgm-pill'); if (w && e.target && w.contains(e.target)) return;
      v4BgmPopOpen(false);
    }, true);
  }
  /* v4.10: 닉네임 한 곳에서 — v4 세션이 있으면 무조건 계정 닉네임(손님 금지) */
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
    V4GDRUN.say = '씨앗 ' + (n < c.seeds ? c.seeds + '개 중 ' : '') + n + '개 심을게요'; V4GDRUN.sayT = performance.now() + 3000;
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
  function v4HarvestWalk(sl){
    var p = v4NearestPlotStand(sl);
    if (S.strolling) v4StrollDetourGo('walk', null, p.x, p.z);   // 산책 중에는 아이와 같이 앞까지만
    else {
      if (!v4GardenFree()) return false;
      var H = S.human.root.position;
      if (Math.hypot(H.x - p.x, H.z - p.z) > 0.25 && !startTapWalk(p.x, p.z, true)) return false;
    }
    V4GDRUN.go = sl;
    v4SeedAct('다 자란 작물로 가는 중');
    return true;
  }
  function v4HarvestArrive(now){
    var sl = V4GDRUN.go, H = S.human && S.human.root.position; if (!H || S.tapActive || S.tapTarget) return;
    V4GDRUN.go = null;
    if (v4PlotInfo(sl).act !== 'harvest' || Math.hypot(H.x - sl.x, H.z - sl.z) > 1.6) return;
    if (!S.strolling){ S.mode = 'Idle'; applyMode(); mvFaceTo(sl.x, sl.z); }
    try { sparkleAt(sl.x, 0.28, sl.z); } catch (e) {}   // 어느 작물인지 반짝
    v4SeedAct('작물을 톡 누르면 수확해요');
  }
  function v4HarvestAsk(slot){   // 수확은 언제나 한 번 묻고 나서
    if (!slot || v4PlotInfo(slot).act !== 'harvest') return false;
    v4ActHide();
    var rec = v36RecOf(slot), sp = slot.species || (rec && rec.sp), nm = sp ? v35PlantLabel(sp) : '다 자란 식물';
    v4ConfirmCustom({ title: '수확', msg: nm + (v4HasBatchim(nm) ? '을' : '를') + ' 수확하시겠습니까?', bal: rec && rec.lsp ? '' : v4WonTx(10) + ' · +5 경험치', ok: '수확하기', onOk: function(){ v4GardenGo('harvest', false, slot); } });
    return true;
  }
  function v4PlotTap(slot, act){ return act === 'harvest' ? v4HarvestAsk(slot) : v4PlotAct(slot, act); }   // 사람이 밭을 톡 했을 때 (3D · 2D 지도 · 가까이 가면 뜨는 안내)
  function v4ActSay(){ var t = V4ACT.text; try { return String((typeof t === 'function' ? t() : t) || ''); } catch (e) { return ''; } }
  function v4ActPaint(t){
    var e = v4Dom('v4act-tx'); V4ACT.shown = t;
    if (!V4ACT.DOING.test(t)){ e.textContent = t; return; }
    e.innerHTML = '<span class="sr">' + escAttr(t) + '</span><span aria-hidden="true">' + Array.from(t).map(function(c, i){ return '<em style="animation-delay:' + (i * 0.09).toFixed(2) + 's">' + escAttr(c) + '</em>'; }).join('') + '</span>';
  }
  function v4ActRow(){   // 버튼 줄 — 글씨가 달라졌을 때만 다시 그리고, 평소에는 상태만 맞춘다
    var L = (typeof V4ACT.src === 'function' ? V4ACT.src() : V4ACT.src) || [], row = v4Dom('v4act-row'), el = v4Dom('v4act'), key = L.map(function(b){ return b[0]; }).join('|');
    V4ACT.btns = L;
    if (V4ACT.key !== key){
      V4ACT.key = key; row.innerHTML = L.map(function(b, i){ return '<button type="button" data-act="' + i + '">' + escAttr(b[0]) + '</button>'; }).join('');
      el.classList.toggle('one', L.length === 1 && typeof V4ACT.src !== 'function');
      if (!el.hidden) document.body.style.setProperty('--v4act-h', el.offsetHeight + 'px');
    }
    L.forEach(function(b, i){ var st = b[2] ? b[2]() : '', e = row.children[i]; e.classList.toggle('on', st === 'on'); e.disabled = st === 'off'; });
  }
  function v4ActTimer(ms){ clearTimeout(V4ACT.timer); V4ACT.timer = setTimeout(function(){ if (V4ACT.keep && V4ACT.keep()) v4ActTimer(1500); else v4ActHide(); }, ms); }
  function v4ActShow(text, btns, ms, keep){
    var el = v4Dom('v4act'); if (!el || V4.chatOpen || v4ToastBlocked()) return false;
    V4ACT.on = true; V4ACT.text = text; V4ACT.src = btns || []; V4ACT.key = null; V4ACT.keep = keep || null;
    v4ActPaint(v4ActSay());
    el.hidden = false; v4ActRow(); void el.offsetWidth; el.classList.add('on'); document.body.classList.add('v4-act-on');
    v4ActTimer(ms || V4ACT.MS);
    return true;
  }
  function v4ActHide(){
    var el = v4Dom('v4act'); if (!el || !V4ACT.on) return;
    clearTimeout(V4ACT.timer); V4ACT.on = false; V4ACT.text = null; el.classList.remove('on'); document.body.classList.remove('v4-act-on');
    V4ACT.timer = setTimeout(function(){ el.hidden = true; }, 220);
  }
  function v4ActTap(i){ var b = V4ACT.on && V4ACT.btns[i]; if (!b) return; v4ActHide(); b[1](); }
  function v4ActTick(){ if (!V4ACT.on) return; v4ActRow(); if (typeof V4ACT.text !== 'function') return; var t = v4ActSay(); if (t && V4ACT.shown !== t) v4ActPaint(t); }
  function v4With(n){ n = v4NameSay(n); return n + (v4HasBatchim(n) ? '이랑' : '랑'); }   // 벅스랑 · 콩콩이랑
  function v4SeedAct(text){
    return v4ActShow(text || function(){ return (V4GDRUN.act === 'plant' && performance.now() < V4GDRUN.sayT && V4GDRUN.say) || V4SEED_DO[V4GDRUN.act] || '다음 일을 골라 주세요'; }, [['심기', 'plant'], ['물주기', 'water'], ['수확', 'harvest'], ['잡초뽑기', 'weed']].map(function(b){
      return [b[0], function(){
        var why = v4GardenWhy(b[1]); if (why){ v4SeedAct(why); return; }   // 못 하는 까닭도 알약 안에서
        if (v4GardenGo(b[1]) && b[1] !== 'harvest') v4SeedAct(V4GDRUN.act ? '' : V4GDRUN.say || V4SEED_DO[b[1]]);
      }, function(){ return v4GardenDoing() === b[1] ? 'on' : ''; }];
    }));
  }
  function v4GardenDoing(){   // 지금 하고 있는 텃밭 일 ('' = 없음) · 산책 중에 들른 것도
    if (V4GDRUN.act) return V4GDRUN.act;
    if (V4GDRUN.go) return 'harvest';
    var k = V4DETOUR.active ? V4DETOUR.kind : ''; return k === 'plot' ? (V4DETOUR.data && V4DETOUR.data.act) || '' : k === 'weed' ? 'weed' : '';
  }
  /* 발자국 알약 */
  function v4WalkSay(){
    if (!v4WalkActive()) return '누구랑 나갈까요?';
    var nm = ESCORT.phase !== 'idle' && (ESCORT.guestName || v4CareWalkingName()); if (!nm) return '산책 중이에요';
    if (ESCORT.phase === 'back' || ESCORT.phase === 'in') return v4NameSay(nm) + ' 집에 데려다주는 중';
    if (!S.strolling) return v4With(nm) + ' 산책 출발';
    var k = v4WalkDoing(), g = v4GardenDoing();   // 지금 둘이 하고 있는 일
    return k === 'poop' ? (V4DETOUR.phase === 'work' ? '똥 치우는 중' : '똥 치우러 가는 중') : k === 'mouse' ? '들쥐 잡는 중' : V4SEED_DO[g] ? V4SEED_DO[g] : V4WALK_DO[k] ? v4NameSay(nm) + V4WALK_DO[k] : v4With(nm) + ' 산책 중';
  }
  function v4WalkDoing(){   // 'pet' · 'treat' · 들른 일(poop · plot …) · 아이 혼자 하는 동작(sniff · rest …) · '' = 그냥 걷는 중
    if (V4PET.cur && V4PET.cur.d === ESCORT.guest) return V4PET.cur.kind;
    if (V4DETOUR.active) return V4DETOUR.kind === 'walk' ? '' : V4DETOUR.kind;
    return V4STR.act ? V4STR.act.name : '';
  }
  function v4WalkBtns(){   // 지금 할 수 있는 것만: 아이와 걷는 중이면 쓰다듬기 · 간식 · 앉아, 치울 똥이 있으면 똥치우기
    var g = ESCORT.guest, L = [], po = v4NearestOf((P2.poops || []).filter(function(p){ return p.alive; }));
    var st = function(k){ return function(){ var c = v4WalkDoing(); return c === k ? 'on' : V4DETOUR.active && c && c !== 'pet' && c !== 'treat' ? 'off' : ''; }; };   // 들른 일은 마저 끝내고
    var add = function(label, k, fn){ L.push([label, function(){ if (v4WalkDoing() !== k){ v4GardenRunStop(); fn(); } v4WalkAct(); }, st(k)]); };
    if (S.strolling && MOVE_ON && g && g.ready){
      add('쓰다듬기', 'pet', function(){ v4TapDog(g); });
      add('간식주기', 'treat', function(){ if (!v4PetGo(g, 'treat')) v4TreatDog(g); });
      add('앉아', 'rest', function(){ if (V4PET.cur) v4PetEnd(true); if (V4DETOUR.active) v4DetourResume(); v4StrollActEnd(); if (v4StrollAct('rest')) V4STR.actLast = 'rest'; });
    }
    if (po && !(v4WalkActive() && v4KenAt(po.x, po.z, 0))) add('똥치우기', 'poop', function(){ v4PoopGo(); if (V4.toastKey === 'poopgo') v4HideToast(); });   // 말로 '똥 치워줘' 와 같은 길
    L.push(['아이 직접 정하기', function(){ v4PickOpen(); }]);
    return L;
  }
  function v4WalkAct(text){
    return v4ActShow(text || v4WalkSay, v4WalkBtns, 0, function(){ return S.strolling && /^(pet|treat|poop)$/.test(v4WalkDoing()); });
  }
  function v4PickKey(w){ return String(w || '').toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, '').replace(/[ㄳㄵㄶㄺ-ㅀㅄ]/g, function(c){ return V4CHOJ[c]; }); }
  function v4PickAt(n, q, i){   // n 의 i 번째 글자부터 q 와 맞는지 — 초성은 초성끼리, 마지막 글자는 쓰는 중이어도('코' → '콩') 맞는 것으로
    for (var k = 0; k < q.length; k++){
      var a = n.charAt(i + k), b = q.charAt(k), c = v4Cho(a);
      if (!a) return false;
      if (a === b) continue;
      if (/[ㄱ-ㅎ]/.test(b)){ if (c === b || V4CHO2[c] === b) continue; return false; }
      if (k < q.length - 1 || v4Jamo(a).join('').indexOf(v4Jamo(b).join('')) !== 0) return false;
    }
    return true;
  }
  function v4PickScore(name, q){   // 작을수록 앞 · 10 이상 = 비슷한 이름 · -1 = 아님
    var best = -1, put = function(v){ if (best < 0 || v < best) best = v; };
    [v4PickKey(v4NameSay(name)), v4PickKey(name)].forEach(function(n){
      if (!n) return;
      if (n === q){ put(0); return; }
      if (n.indexOf(q) === 0) put(1);
      else if (v4PickAt(n, q, 0)) put(n.length === q.length ? 1.5 : 2);   // 'ㅋㅇ' → 두 글자 이름 먼저
      else if (!/[ㄱ-ㅎ]/.test(q) && v4Jamo(n).join('').indexOf(v4Jamo(q).join('')) === 0) put(2);   // '갑' → '가비'
      else for (var i = 1; i + q.length <= n.length; i++) if (v4PickAt(n, q, i)){ put(3); break; }
    });
    if (best >= 0 || q.length < 2 || /[ㄱ-ㅎㅏ-ㅣ]/.test(q)) return best;
    var s = v4NumSay(v4PickKey(v4NameSay(name))), w = v4NumSay(q);
    if (s === w) return 1;
    if (s.length < 2 || Math.abs(s.length - w.length) > 1) return -1;
    var a = v4Jamo(w), b = v4Jamo(s), d = v4JamoDist(a, b);
    return d <= (Math.min(s.length, w.length) <= 2 ? 2 : 3) ? 10 + v4JamoDist(a, b, true) : -1;
  }
  function v4PickFind(text){   // [{ id, name, room, near }] — 빈 칸이면 산책한 지 오래된 아이부터
    var q = v4PickKey(text), m = v4CareWalkedMap(), all = v4VoiceDogs().on.map(function(d){ return { id: d.id, name: d.name, room: d.room, t: m[d.id] || m[d.name] || 0, sc: q ? v4PickScore(d.name, q) : 0 }; });
    var hit = all.filter(function(d){ return d.sc >= 0 && d.sc < 10; }), near = all.filter(function(d){ return d.sc >= 10; });
    var by = function(a, b){ return a.sc - b.sc || a.t - b.t || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); };
    near.sort(by).forEach(function(d){ d.near = true; });
    return hit.sort(by).concat(near.slice(0, hit.length ? 3 : 5));
  }
  function v4PickRoom(room){ return room === 'R-B12' && ROSTER.kennels && !ROSTER.kennels[room] ? 'R-B11' : room; }   // 큰 방 두 칸은 하나로 그린다
  function v4PickCan(d){ var r = v4PickRoom(d.room); return !!((ROSTER.kennels && ROSTER.kennels[r]) || V52.rooms[r]); }   // 데리고 나올 수 있는 아이 (운동장에 사는 아이는 보러 간다)
  function v4PickRender(){
    var box = v4Dom('v4picks'), i = v4Dom('v4-chat-input'); if (!box || !V4PICK.on) return;
    var L0 = V4PICK.list = v4PickFind(i.value), cnt = {};
    L0.forEach(function(d){ cnt[d.name] = (cnt[d.name] || 0) + 1; });
    box.innerHTML = L0.map(function(d, k){
      var g = v4RoomGroup(d.room), tag = d.near ? '비슷한 이름' : !v4PickCan(d) ? '운동장' : cnt[d.name] > 1 ? (V4_ROOM_LABEL[g.g] + ' ' + g.sub).trim() : '', ph = d.id ? v4FeedPhotos(d.id)[0] : '';
      return '<button type="button" data-pk="' + k + '"><span class="pk-f">' + escAttr(v4NameSay(d.name).charAt(0)) + (ph ? '<img src="' + escAttr(ph) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</span><b>' + escAttr(d.name) + '</b>' + (tag ? '<small>' + escAttr(tag) + '</small>' : '') + '</button>';
    }).join('') || '<p>' + (V4PICK.wait ? '아이들 명단을 불러오는 중이에요' : '그런 이름은 못 찾았어요') + '</p>';
    box.hidden = false; box.scrollTop = 0;
  }
  function v4PickOpen(text){
    var i = v4Dom('v4-chat-input'); if (!i) return;
    v4ActHide();
    if (V4BAR.mode === 'idle') V4PICK.keep = V4BAR.draft;   // 쓰다 만 채팅은 그대로 둔다
    V4PICK.on = true;
    v4BarMode('pick');
    i.value = String(text || '').slice(0, 20); i.placeholder = '이름이나 초성으로 찾기'; i.setAttribute('aria-label', '산책할 아이 이름이나 초성');
    if (!v4VoiceDogs().on.length || !V4DOGS.rows){ V4PICK.wait = true; v4DogsLoad(true).then(function(){ V4PICK.wait = false; v4PickRender(); }); }
    v4PickRender();
    if (document.activeElement !== i){ try { i.focus({ preventScroll: true }); } catch (e) {} }
  }
  function v4PickOff(){   // v4BarClose 가 부른다
    var i = v4Dom('v4-chat-input'), box = v4Dom('v4picks'); if (!V4PICK.on) return;
    V4PICK.on = false; V4PICK.list = []; box.hidden = true; box.innerHTML = '';
    i.value = ''; i.placeholder = i.defaultPlaceholder; i.setAttribute('aria-label', '글로 시키기 · 한마디 입력');
  }
  function v4PickHeard(alts){   // 말로 고르기 — 이름이 잡히는 후보를 검색칸에
    for (var k = 0; k < alts.length; k++){
      if (v4PickFind(alts[k]).some(function(d){ return !d.near; })) return alts[k];
      var n = v4VoiceName(String(alts[k]).replace(V4VC.WALK, ' ')); if (n) return v4NameSay(n.dog.name);
    }
    return alts[0] || '';
  }
  function v4PickGo(d){
    if (!d) return false;
    v4BarClose(false); V4PICK.next = null;
    var cur = v4WalkActive() ? (ESCORT.guestName || '') : '';
    if (cur && cur === d.name && ESCORT.phase !== 'back' && ESCORT.phase !== 'in'){ v4WalkAct(); return true; }
    return v4PickStart(d);   // v4WalkAsk 가 산책 중이면 대기열에 넣고, 한가하면 바로 출발
  }
  function v4PickStart(d){
    var nm = v4NameSay(d.name), room = v4PickRoom(d.room), ok = false;
    v4GardenRunStop(); v4ActHide();
    if (!v4PickCan(d)) return v4VcVisit({ name: d.name, room: room }, nm + (v4HasBatchim(nm) ? '은' : '는') + ' 운동장에 있어요 — 보러 갈게요');
    ok = v4WalkAsk({ id: d.id, name: d.name, room: room }); v4SyncWalkBtn();
    if (ok){ v4WalkAct(); }
    return ok;
  }
  function v4PickTick(now){
    var p = V4PICK.next; if (!p || V4PICK.on) return;   // 다시 고르는 중이면 기다린다
    if (now > p.until){ V4PICK.next = null; return; }
    if (S.strolling){ if (!S.strollPaused && !p.sent){ p.sent = true; stopStroll(); } return; }
    if (v4WalkActive() || v4WorkBusy()) return;   // 데려다준 뒤 제자리로 걸어오는 것까지 기다리지는 않는다
    V4PICK.next = null; v4PickStart(p.d);
  }
  function v4OpenDrawer(open){
    var d = v4Dom('v4drawer'), sc = v4Dom('v4scrim'); if (!d) return;
    V4.drawerOpen = (open === undefined) ? !V4.drawerOpen : !!open;
    var mb = v4Dom('v4-menu-btn');
    if (V4.drawerOpen){
      v4OvlAdd('drawer');
      d.hidden = false;
      try { d.offsetWidth; } catch (e) {}
      d.classList.add('open');
      d.setAttribute('aria-hidden', 'false');
      if (mb) mb.setAttribute('aria-expanded', 'true');
    } else {
      d.classList.remove('open');
      d.setAttribute('aria-hidden', 'true');
      if (mb) mb.setAttribute('aria-expanded', 'false');
      setTimeout(function(){ if (!V4.drawerOpen) d.hidden = true; }, 200);
      v4OvlDrop('drawer');
    }
  }
  function v4CloseDrawer(){ if (V4.drawerOpen) v4OpenDrawer(false); }
  function v4OpenSheet(title, html){
    var s = v4Dom('v4sheet'); if (!s) return;
    s.classList.remove('wk-care');
    v4Dom('v4s-title').textContent = title || '';
    v4Dom('v4s-body').innerHTML = html || '';
    V4.sheetOpen = true;
    try { v4CloseV3Sheets(''); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (eC) {}
    v4OvlAdd('v4sheet');
    s.hidden = false;
    try { s.offsetWidth; } catch (e) {}
    s.classList.add('open'); s.setAttribute('aria-hidden', 'false');
  }
  function v4CloseSheet(){
    var s = v4Dom('v4sheet'); if (!s) return;
    V4.sheetOpen = false;
    s.classList.remove('open', 'wk-care'); s.setAttribute('aria-hidden', 'true');
    setTimeout(function(){ if (!V4.sheetOpen) s.hidden = true; }, 240);
    v4OvlDrop('v4sheet');
  }
  function v4SeedsEnsure(){
    try { if (typeof ST === 'undefined' || !ST.data) stLoadLocal(); if (ST.data && typeof ST.data.seeds !== 'number') ST.data.seeds = 0; } catch (e) {}
    return (typeof ST !== 'undefined' && ST.data && typeof ST.data.seeds === 'number') ? ST.data.seeds : 0;
  }
  function v4Seeds(){ return Math.max(0, v4SeedsEnsure() | 0); }
  function v4GiveSeed(n){
    v4SeedsEnsure();
    ST.data.seeds = Math.max(0, (ST.data.seeds || 0) + (n == null ? 1 : (n | 0)));
    try { stSave(); } catch (e) {}
    try { if (V4.sheetOpen && V4.sheetKind === 'roster') {} } catch (e2) {}
    return ST.data.seeds;
  }
  function v4SeedDrop(p, max){
    if (!(Math.random() < p)) return 0;
    var n = (max > 1) ? 1 + ((Math.random() * max) | 0) : 1;
    v4GiveSeed(n);
    return n;
  }
  function v4WalkSeedTx(){ var n = 0; try { n = v4SeedDrop(V4_SEED_DROP.walk); } catch (e) {} return n ? ' · 씨앗 +' + n : ''; }   // 산책 보상 1회 지급 지점에서만 부른다
  function v4TakeSeed(n){
    v4SeedsEnsure();
    var have = ST.data.seeds || 0; n = n || 1;
    if (have < n) return false;
    ST.data.seeds = have - n;
    try { stSave(); } catch (e) {}
    return true;
  }
