/* world3d · js/ui/menu.js — 메뉴·아래 시트·주머니·명단 창
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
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
      try { v4CutApplyBtn(); } catch (eCb) {}
      try { v4ZeldaApplyBtn(); } catch (eZb) {}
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
    try { if (typeof V4SHARE !== 'undefined' && V4SHARE.active && V4SHARE.phase === 'pick' && !V4SHARE.pickMode) v4ShareReset(); } catch (eSh) {}
    var s = v4Dom('v4sheet'); if (!s) return;
    V4.sheetOpen = false;
    s.classList.remove('open'); s.setAttribute('aria-hidden', 'true');   // wk-care 는 닫히는 240ms 동안 유지 (하얀 배경 번쩍임 방지) — 다음에 열 때 v4OpenSheet 가 지운다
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
