/* world3d · js/ui/menu.js → js/ui/menu-toast.js — 토스트·바쁨·배경음 (menu.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
    V4.toastSeq = (V4.toastSeq || 0) + 1;   // 새 안내를 불렀다는 표시 (말로 시킨 일의 확인용)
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
  function v4WalkAddLine(n){   // 2027-01-02: 산책에 아이를 넣으면 상자 없이 글씨 한 줄 — 줄 세우지 않고 바로 바꿔 보여 준다
    var text = '이어서 산책할 아이 ' + n + '마리';
    if (window.Map2dLive && Map2dLive.toast(text, null, 2600)){ var m = document.getElementById('m2toast'); if (m) m.classList.add('plain'); return; }
    v4ToastOff();
    v4ToastShow({ text: text, fn: null, ms: 2600, key: 'walkadd', ng: false, over: v4ToastBlocked(), plain: true });
  }
  function v4ToastShow(it){
    V4.toastSeq = (V4.toastSeq || 0) + 1;
    var t = v4Dom('v4toast'); if (!t) return;
    document.body.classList.toggle('v4-toast-over', !!it.over);
    var pl = v4Dom('v4toast'); if (pl) pl.classList.toggle('plain', !!it.plain);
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
      ROSTER.npcs.forEach(function(n){ if (n && n.root && n.root.parent && n.model && !n.bond && !n.walkHidden) cands.push(n); });
      if (!cands.length) return;
      var d = cands[(Math.random() * cands.length) | 0];
      var tx = v4BubPoolLine(d); if (!tx) return;
      showBubble(d.key, tx, 3000, 'happy');
    } catch (e) {}
  }
