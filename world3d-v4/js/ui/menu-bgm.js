/* world3d · js/ui/menu.js → js/ui/menu-bgm.js — 배경음 슬라이더 (menu.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
    var sl = v4Dom('v4dVol'); if (sl) sl.value = pct;   // 설정의 볼륨 막대도 같은 값
    var st = v4Dom('v4dVolTx'); if (st) st.textContent = '볼륨 ' + (on ? pct + '%' : '끔');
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
