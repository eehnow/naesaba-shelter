/* world3d · js/ui/touch.js — 터치·가까이 가면 뜨는 안내·초기 연결
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v4WorldInit(){
    try { v4WrapRot(); } catch (e0) {}
    try { v4StickInit(); } catch (eSk) {}
    var who = v4Dom('v4-who'); if (who) who.addEventListener('click', v4OpenMe);           // v4.9: v3 내 정보 · 아바타 · 도감
    var coinBtn = v4Dom('v4-coin-btn'); if (coinBtn) coinBtn.addEventListener('click', v4OpenShop);   // v4.9: v3 상점
    var cb = v4Dom('v4-closet-btn'); if (cb) cb.addEventListener('click', function(){ v4OpenShop('cloth'); });   // 옷장·상점 통합 버튼 (쇼핑백) → 통합 시트 의상 탭
    var ex = v4Dom('v4-exit'); if (ex) ex.addEventListener('click', v4BackOrHome);
    var campRow = v4Dom('v4dCamRow');
    if (campRow && !campRow.__cb){
      campRow.__cb = true;
      var sx = null, swiped = false;   // ‹ › 를 누르거나 그 줄을 옆으로 밀면 다음 시점
      var step = function(n){ try { v4CampSet(V4ZELDA.preset + n); } catch (eCg) {} };
      campRow.addEventListener('pointerdown', function(e){ sx = e.clientX; swiped = false; e.stopPropagation(); });
      campRow.addEventListener('pointermove', function(e){
        if (sx === null || Math.abs(e.clientX - sx) < 30) return;
        swiped = true; step(e.clientX < sx ? 1 : -1); sx = null;
      });
      campRow.addEventListener('pointerup', function(){ sx = null; });
      campRow.addEventListener('pointercancel', function(){ sx = null; });
      campRow.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation(); if (swiped){ swiped = false; return; }
        var b = e.target.closest ? e.target.closest('[data-camstep]') : null; if (b) step(+b.getAttribute('data-camstep'));
      });
    }
    var zi = v4Dom('v4-zoom-in'); if (zi) zi.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); try { zoomBy(0.80); } catch (eZ1) {} });
    var zo = v4Dom('v4-zoom-out'); if (zo) zo.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); try { zoomBy(1.25); } catch (eZ2) {} });
    var mb = v4Dom('v4-menu-btn'); if (mb) mb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4OpenDrawer(); });   // v4.16 (18번): ≡ 재탭 = 닫기 토글
    var dc = v4Dom('v4drawer-close'); if (dc) dc.addEventListener('click', function(){ v4OpenDrawer(false); });
    var sc = v4Dom('v4scrim'); if (sc) sc.addEventListener('click', function(){ v4OpenDrawer(false); });
    document.addEventListener('pointerdown', function(e){   // v4.16 (18번): 바깥 탭 → 플로팅 메뉴 닫기
      if (!V4.drawerOpen) return;
      var t = e.target;
      if (t && t.closest && (t.closest('#v4drawer') || t.closest('#v4-menu-btn'))) return;
      v4OpenDrawer(false);
    }, true);
    /* v4.16 (45번): 구매 확인 팝업 버튼 */
    var cfCancel = v4Dom('v4cf-cancel'); if (cfCancel) cfCancel.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4ShopConfirmClose(); });
    var cfOk = v4Dom('v4cf-ok'); if (cfOk) cfOk.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4CF.fn){ var f0 = V4CF.fn; V4CF.fn = null; v4ShopConfirmClose(); try { f0(); } catch (eFn0) {} return; } var it = V4CF.item; if (it) v4BuyItemDo(it); });
    var cfEl = v4Dom('v4confirm'); if (cfEl) cfEl.addEventListener('click', function(e){ if (e.target === cfEl) v4ShopConfirmClose(); });
    /* v4.16 (41번): 피드 전체 보기 링크도 BGM 페이드아웃 후 이동 */
    try { var fm = v4Dom('v4f-more'); if (fm && !fm.__v4f){ fm.__v4f = true; fm.addEventListener('click', function(e){ e.preventDefault(); v4BgmFadeOutNav(fm.getAttribute('href') || '../v4/?tab=dogs'); }); } } catch (eFm) {}
    var dr = v4Dom('v4drawer');
    try {   // v4.16 (18번): ≡ 버튼 앵커(#v4menuwrap) 안으로 플로팅 메뉴를 옮긴다
      if (mb && dr && mb.parentNode && !v4Dom('v4menuwrap')){
        var mw = document.createElement('span'); mw.id = 'v4menuwrap';
        mb.parentNode.insertBefore(mw, mb);
        mw.appendChild(mb); mw.appendChild(dr);
      }
    } catch (eMw) {}
    if (dr) dr.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-v4d]') : null; if (!b) return;
      var act = b.getAttribute('data-v4d');
      if (act === 'map2d'){ v4CloseDrawer(); v4Open2D(); }
      else if (act === 'closet'){ v4CloseDrawer(); v4OpenShop('cloth'); }
      else if (act === 'roster'){ v4CloseDrawer(); v4OpenRoster(); }
      else if (act === 'map'){ v4CloseDrawer(); v4Open2D(); }
      else if (act === 'codex' || act === 'pedia'){ v4CloseDrawer(); v4OpenCodex(0); }
      else if (act === 'me'){ v4CloseDrawer(); v4OpenMe(); }
      else if (act === 'pickdog'){ v4CloseDrawer(); v4PickOpen(); }
      else if (act === 'walk'){ v4CloseDrawer(); v4WalkToggle(); }
      else if (act === 'garden'){ v4CloseDrawer(); v4OpenGardenMini(); }
      else if (act === 'lottery'){ v4CloseDrawer(); v4LotteryOpen(); }
      else if (act === 'freecam'){ v4CloseDrawer(); toggleFreeCam(); }
      else if (act === 'closeup'){ v4CloseDrawer(); v4CutToggle(); }
      else if (act === 'zeldaview'){ v4CloseDrawer(); v4ZeldaToggle(); }
    });
    v4SetInit(mb);
    v4scBind();
    var sclose = v4Dom('v4s-close'); if (sclose) sclose.addEventListener('click', v4CloseSheet);
    var cdxClose = v4Dom('codex-close'); if (cdxClose) cdxClose.addEventListener('click', function(){ closeSheet('codex'); });
    var cdxBody = v4Dom('codex-body');
    if (cdxBody) cdxBody.addEventListener('click', function(e){
      var cdt = e.target && e.target.closest ? e.target.closest('[data-cdxtab]') : null;
      if (cdt){ try { V4CODEX.tab = cdt.getAttribute('data-cdxtab') || 'all'; v4OpenCodex(0); } catch (eCdt) {} return; }
      var cb = e.target && e.target.closest ? e.target.closest('[data-codex]') : null; if (!cb) return;
      var cid = cb.getAttribute('data-codex');
      if (String(cid).indexOf('of_') === 0){ var ofo2 = v4OutfitById(cid); if (ofo2 && v4WearTry(ofo2.g, ofo2.oid)) v4CodexWearSync(ofo2, 24); return; }
      var own = {}; try { own = ownedBaseSet(); } catch (e0) {}
      var cat = (typeof NET !== 'undefined' && NET.catalog) || [], item = null;
      cat.forEach(function(c){ if (String(c.id) === String(cid)) item = c; });
      if (own[cid]){ try { shopClick(cid); } catch (e1) {} return; }   // 보유 아이템 → 바로 착용
      var nm = item ? (item.name || item.id) : cid;
      if (item && !item.rare && !item.legend && Number(item.price) > 0) v4Toast(nm + ' · ' + v4CoinTx(item.price) + ' · 상점에서 만나요 ›', function(){ v4OpenShop(); }, 2600, 'codex:' + cid);
      else v4Toast(nm + ' · 산책 · 뽑기 · 수확 보상 전용', null, 2400, 'codex:' + cid);
    });
    if (cdxBody) cdxBody.addEventListener('keydown', function(e){
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('div[data-codex]')){ e.preventDefault(); e.target.click(); }
    });
    var sbody = v4Dom('v4s-body');
    if (sbody) sbody.addEventListener('click', function(e){
      var wdl = e.target.closest ? e.target.closest('[data-whdel]') : null;   // v4.11: 운영자 전용 영구 삭제
      if (wdl){ var wdk = wdl.getAttribute('data-whdel'); if (v4PropDelete(wdk)) v4OpenWarehouse(); else v4Toast('운영자만 삭제할 수 있어요', null, 1800, 'deladm'); return; }
      var wb = e.target.closest ? e.target.closest('[data-wh]') : null;   // v4: 파란 창고 → 꺼내기
      if (wb){
        var wk = wb.getAttribute('data-wh');
        if (v4PropOut(wk)) v4CloseSheet();
        else v4OpenWarehouse('파란 창고 앞에 놓을 자리가 없어요 — 운동장에 있는 소품을 조금 비워 주세요.');
        return;
      }
      var gda = e.target.closest ? e.target.closest('[data-gdact]') : null;   // 2차 패치: 텃밭 미니 시트 [수확][심기]
      if (gda){ if (!gda.disabled){ v4CloseSheet(); try { v4GardenGo(gda.getAttribute('data-gdact')); } catch (eGa) {} } return; }
      var b = e.target.closest ? e.target.closest('[data-v4name]') : null; if (!b) return;
      var nm = b.getAttribute('data-v4name'); v4CloseSheet(); v4GoFeedByName(nm);
    });
    /* v4 (2026-12-27): 0.5초 롱프레스 미니 액션 바 — [90° 회전] [창고에 넣기] [×] */
    var prbRot = v4Dom('v4prop-rot'); if (prbRot) prbRot.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4PROP.sel) v4PropRot(V4PROP.sel); });
    var prbSt = v4Dom('v4prop-store'); if (prbSt) prbSt.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4PROP.sel) v4PropStore(V4PROP.sel); });
    var prbDel = v4Dom('v4prop-del'); if (prbDel) prbDel.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (V4PROP.sel) v4PropDelete(V4PROP.sel); });
    var prbDn = v4Dom('v4prop-done'); if (prbDn) prbDn.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4PropBarHide(); });
    var c2 = v4Dom('v42d-close'); if (c2) c2.addEventListener('click', v4Close2D);
    var m2dEl = v4Dom('v42d');
    if (m2dEl) m2dEl.addEventListener('click', function(e){
      var tg = e.target && e.target.closest ? e.target.closest('[data-maptog]') : null;
      if (tg){ v4MapMode(tg.getAttribute('data-maptog')); return; }
      if (!e.target || !e.target.closest || !e.target.closest('#v42d-view') || V4MAP.moved) return;
      /* 포인터 캡처 때문에 click 은 늘 지도 창으로 온다 — 손 뗀 자리의 이름표를 다시 찾는다. 이름이 보이는 방 = 피드 · 아니면 그 방 이름 펴기 */
      var at = document.elementFromPoint(e.clientX, e.clientY), lb = at && at.closest ? at.closest('.v42d-lb.has-dogs') : null;
      if (!lb || !lb.querySelector('.v42d-nm')){
        var wr = v4Dom('v42d-world').getBoundingClientRect();
        v4MapPick(lb ? lb.getAttribute('data-mroom') : v4MapCellAt((e.clientX - wr.left) / wr.width * 584, (e.clientY - wr.top) / wr.height * 442.5));
      } else {
        var rid = lb.getAttribute('data-mroom'), rows = V4DOGS.rows || [], hit = null;
        for (var i = 0; i < rows.length; i++) if (rows[i].room === rid){ hit = rows[i]; break; }
        if (hit) v4FeedOpenByName(hit.name);
      }
    });
    var rt = v4Dom('v4-rot'); if (rt) rt.addEventListener('click', v4Rotate);
    v4BarInit();   // 11차 ②: 하단 통합 바
    var glb = v4Dom('v4giftlbl'); if (glb) glb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); v4GiftTap(); });
    var b2d = v4Dom('v4-2d-btn'); if (b2d) b2d.addEventListener('click', function(){ v4Open2D(); });
    /* v4.19 (60번): ♪ 버튼 — 짧게 탭 = 음소거 ON/OFF · 누른 채 위아래 드래그 = 볼륨 (드래그 중에만 슬림 세로 슬라이더 표시) */
    v4BgmBindDrag();
    v4SyncBgmPill();
    /* v4.16 (35번): 채팅 키보드 — visualViewport(height + offsetTop) 로 입력 바를 키패드 바로 위에 */
    try {
      if (window.visualViewport){
        window.visualViewport.addEventListener('resize', function(){ try { v4ChatViewportFix(); } catch (eVr) {} });
        window.visualViewport.addEventListener('scroll', function(){ try { v4ChatViewportFix(); } catch (eVs) {} });
      }
    } catch (eVV) {}
    window.addEventListener('resize', function(){ try { v4ChatViewportFix(); } catch (eVw) {} });
    v4SyncHud();
    /* 2026-12-28 최종 합류: ?open=shop|closet|garden|collection (+ pedia|map2d) 직행 훅
       · v4.20 '내 정보' 2×3 바로가기 링크 대응 — 로딩 완료 후 해당 시트를 자동으로 연다
       · history.replaceState 로 open 쿼리를 즉시 제거 → 뒤로가기 시 무한 재오픈 0 */
    try {
      var op = Q.get('open');
      if (op){
        try {
          var _q2 = new URLSearchParams(location.search); _q2.delete('open');
          var _qs = _q2.toString();
          history.replaceState(history.state, '', location.pathname + (_qs ? ('?' + _qs) : '') + (location.hash || ''));
        } catch (eRS0) {}
        var _opTries = 0;
        var _opGo = function(){
          if (!(S && S.ready) && _opTries++ < 300){ setTimeout(_opGo, 100); return; }
          setTimeout(function(){
            try {
              if (op === 'shop') v4OpenShop();
              else if (op === 'closet' || op === 'wardrobe') v4OpenWardrobe();
              else if (op === 'garden') v4OpenGardenMini();
              else if (op === 'collection' || op === 'pedia' || op === 'codex') v4OpenCodex(0);
              else if (op === 'map2d') v4Open2D();
              V4Q_OPEN.last = op; V4Q_OPEN.at = Date.now();
            } catch (eOp0) { V4Q_OPEN.last = 'error:' + op; }
          }, 350);
        };
        _opGo();
      }
    } catch (eQ) {}
    window.addEventListener('keydown', function(e){ if (e.key === 'Escape'){ if (V4.chatOpen) v4ChatToggle(false); if (V4.bgmOpen) v4BgmPopOpen(false); if (V4.drawerOpen) v4OpenDrawer(false); if (V4.sheetOpen) v4CloseSheet(); try { v4CloseV3Sheets(''); } catch (eVS) {} var m2 = v4Dom('v42d'); if (m2 && !m2.hidden) v4Close2D(); try { v4LotteryClose(); v4FeedClose(); } catch (eLF) {} } });
    /* CSS 가로 폴백 중 기기가 실제로 가로로 회전하면(innerWidth>innerHeight) 폴백을 해제해 이중 회전을 막는다 */
    window.addEventListener('orientationchange', function(){
      setTimeout(function(){
        try {
          if (document.body.classList.contains('v4-land') && window.innerWidth > window.innerHeight){
            document.body.classList.remove('v4-land');
            window.dispatchEvent(new Event('resize'));
          }
          if (document.body.classList.contains('v4-port') && window.innerWidth < window.innerHeight){
            document.body.classList.remove('v4-port');
            window.dispatchEvent(new Event('resize'));
          }
        } catch (eOC) {}
      }, 120);
    });
    v4SyncWalkBtn();
    v4SyncBgmPill();
    /* v4.10: 라이브 명단 미리 받기 · 매일 첫 접속 복권 */
    try {
      if (!v4DogsCacheLoad()) setTimeout(function(){ try { v4DogsLoad(false); } catch (eLd) {} }, 2500);
      else setTimeout(function(){ try { v4DogsLoad(false); } catch (eLd2) {} }, 6000);
      try { v4PhotosDbLoad(false); } catch (ePhD) {}
    } catch (eLd0) {}
    try { setTimeout(function(){ try { v4AutoSettle(true); } catch (eCE0) {} try { v4CareEval(true); } catch (eCE1) {} }, 2400); } catch (eLt) {}
    try { setTimeout(function(){ try { v4AutoSettle(false); } catch (eA9) {} }, 5200); } catch (eLt2) {}   /* dogs.id 명단 도착 후 2차 정산·선물상자 표시 */
    try { if (!V4AUTO.timer) V4AUTO.timer = setInterval(function(){ if (!document.hidden) { try { v4AutoSettle(false); } catch (eAI) {} } }, 60000); } catch (eLt3) {}
    setTimeout(function(){ Object.keys(V4WORK).forEach(function(k){ var wk = v4WorkOf(k); if (k !== 'sweep') [wk.R, wk.L].forEach(function(q){ if (q) v4ToolLoad(q); }); }); }, 4000);   // 손 도구 미리 받기 — 첫 작업부터 바로 보이게
    try {
      window.addEventListener('storage', function(e){
        if (!e) return;
        if (e.key === AUTH_SESS_KEY || e.key === AUTH_SESS_BAK_KEY || e.key === null){
          try { w3dAuthChanged(); } catch (eS) {}
        }
      });
    } catch (eSt) {}
  }
  function v4ReadOpen(){
    try {
      var ids = ['shop', 'acct', 'codex', 'wardrobe'];
      for (var i = 0; i < ids.length; i++){ var el = document.getElementById(ids[i]); if (el && el.classList.contains('open')) return ids[i]; }
      if (V4.sheetOpen) return V4.sheetKind || 'sheet';
    } catch (e) {}
    return '';
  }
  function v4SaveState(){
    if (!S || !S.human || !S.ready) return null;
    try {
      var H = S.human.root, c = S.camera, t = S.controls ? S.controls.target : null;
      var th = 0, ph = 0, dist = 0;
      var sv = (V52.active || V52.kennel || V52.camT) ? V52.camSave : null; if (sv) t = sv.tgt;   // 12차 ④: 방·견사 시점이면 들어오기 전 카메라를 저장
      if (c && t){ var off = (sv ? sv.pos : c.position).clone().sub(t); dist = off.length() || 1; th = Math.atan2(off.x, off.z); ph = Math.acos(Math.max(-1, Math.min(1, off.y / dist))); }
      var st = {
        v: V4RES.v, ts: Date.now(),
        hx: +H.position.x.toFixed(2), hz: +H.position.z.toFixed(2), hy: +H.rotation.y.toFixed(3),
        cam: (c && t) ? { th: +(th * 180 / Math.PI).toFixed(1), ph: +(ph * 180 / Math.PI).toFixed(1), d: +dist.toFixed(2), k: +(dist / ((sv ? sv.view : fitDist(S.viewKey || 'home')) || 1)).toFixed(3), tx: +t.x.toFixed(2), ty: +t.y.toFixed(2), tz: +t.z.toFixed(2) } : null,
        time: S.time || 'day',
        stroll: !!S.strolling,
        esc: (typeof ESCORT !== 'undefined' && ESCORT && ESCORT.phase && ESCORT.phase !== 'idle') ? { ph: ESCORT.phase, k: ESCORT.k ? ESCORT.k.id : null, g: ESCORT.guestName || null, wp: V4_WALKPOOP.due ? V4_WALKPOOP.due.length : null } : null,
        open: v4ReadOpen(),
        drawer: !!V4.drawerOpen, chat: !!V4.chatOpen, bgm: !!V4.bgmOpen,
        land: document.body.classList.contains('v4-land')
      };
      var raw = JSON.stringify(st);
      sessionStorage.setItem(V4RES.key, raw);
      V4RES.lastSaved = { at: st.ts, bytes: raw.length, hx: st.hx, hz: st.hz, open: st.open, esc: st.esc ? st.esc.ph : null, stroll: st.stroll };
      return raw;
    } catch (e) { return null; }
  }
  function v4ClearState(){ try { sessionStorage.removeItem(V4RES.key); } catch (e) {} if (V4RES.lastSaved) V4RES.lastSaved = null; }
  function v4RestoreState(){
    if (!S || !S.human || !S.ready) return false;
    var st = null;
    try { var raw = sessionStorage.getItem(V4RES.key); if (!raw) return false; st = JSON.parse(raw); } catch (e) { return false; }
    if (!st || st.v !== V4RES.v || !st.ts || (Date.now() - st.ts) > V4RES.ttl){ v4ClearState(); return false; }
    try {
      // 1) 사람 자리 · 방향
      S.human.root.position.x = st.hx; S.human.root.position.z = st.hz;
      if (typeof st.hy === 'number') S.human.root.rotation.y = st.hy;
      if (MOVE_ON){ try { Movement.teleport('human', S.human.root.position.x, S.human.root.position.z, S.human.root.rotation.y); Movement.unbindDog(); } catch (eMvR) {} }   // 1단계 코어: 복원 순간이동 기준선 동기화
      // 2) 시간대
      if (st.time && st.time !== S.time){ try { applyTime(st.time); syncTimeBtn(); } catch (eT) {} }
      // 3) 카메라 — 13차 ③: 절대 거리 대신 '기본 거리 × 배율'로, 각도는 기본, 타깃은 사람 발밑 (다른 방향·해상도로 열어도 안 꼬인다)
      if (st.cam && S.camera && S.controls){
        var th = camHomeTheta(), ph = deg(CAM_VIEW_PHI), fit = fitDist(S.viewKey || 'home');
        var k0 = 1, d = fit;   // 새로고침·재접속 때는 항상 기본 줌 거리로 시작 (이전 수동 줌 배율 복원 안 함)
        var tg = new THREE.Vector3(S.human.root.position.x, 0.26, S.human.root.position.z);
        S.cameraTween = null; S.fitRef = fit; updateCameraLimits(fit);
        try { if (S.camera.fov !== 9){ S.camera.fov = 9; S.camera.updateProjectionMatrix(); } } catch (eFv) {}
        try { if (window.V4ZELDA){ V4ZELDA.inited = false; } } catch (eZl) {}
        try { if (window.V4CUT){ V4CUT.active = false; V4CUT.phase = ''; V4CUT.t = 0; } } catch (eCt) {}
        try { if (typeof FREE !== 'undefined' && FREE.on) applyFreeCam(false, true); } catch (eFr) {}
        try { if (typeof ROTLOCK !== 'undefined' && !ROTLOCK.on) setRotLock(true, true); } catch (eRl) {}
        S.camera.position.set(tg.x + Math.sin(th) * Math.sin(ph) * d, tg.y + Math.cos(ph) * d, tg.z + Math.cos(th) * Math.sin(ph) * d);
        S.controls.target.copy(tg);
        S.followActive = true;   // 13차 ①: 복원 뒤에도 캐릭터를 따라간다
        CAMROT.delta = 0; CAMROT.dphi = 0;
        try { S.controls.update(); } catch (eC) {}
      }
      // 4) 백구 — 사람 뒤 가까운 열린 자리로 (순간이동 0)
      try {
        if (S.dog && S.dog.root){
          var bx = st.hx - Math.sin(S.human.root.rotation.y) * 0.52, bz = st.hz - Math.cos(S.human.root.rotation.y) * 0.52;
          if (!NAV.ready || navReachable(bx, bz)){ S.dog.root.position.x = bx; S.dog.root.position.z = bz; }
          else { var si = navNearestFree(bx, bz, 16, true); if (si >= 0){ var sc = navCellXZ(si); S.dog.root.position.x = sc.x; S.dog.root.position.z = sc.z; } }
        }
      } catch (eD) {}
      // 5) 걷기 / 산책 / 에스코트 이어 가기
      var k = (st.esc && st.esc.k) ? (ROSTER.kennels[st.esc.k] || v52EscK(st.esc.k, st.esc.g)) : null;   // 12차 ①: 실내 방 아이 산책도 이어 간다
      if (st.esc && k && (st.esc.ph === 'stroll' || st.stroll)){
        try {
          ESCORT.guestName = st.esc.g || null;
          var guest = v35MakeGuest(k, st.esc.g);
          if (guest){ k.guestOut = true; k.items.forEach(function(it){ it.root.visible = false; }); ESCORT.guest = guest; ROSTER.guest = guest; ESCORT.k = k; ESCORT.phase = 'stroll'; S.edgeDog = guest; S.strollGuest = guest; }
          if (st.esc.ph === 'stroll' || !guest){ if (typeof st.esc.wp === 'number') V4_WALKPOOP.left = st.esc.wp; startStrollPlain(); }   // 15차: 복원된 산책도 구역을 다시 뽑는다 (전엔 늘 운동장 기본 코스로 돌아옴)
          if (MOVE_ON && guest){ try { Movement.heel(guest); var hh0 = S.human.root.position, hy0 = S.human.root.rotation.y; Movement.teleport('dog', hh0.x - Math.sin(hy0) * 0.36, hh0.z - Math.cos(hy0) * 0.36, hy0); } catch (eMvRs) {} }   // 1단계 코어: 복원 시 동행견을 사람 옆으로 (씬 전환)
        } catch (eS) {}
      } else if (st.esc && k && st.esc.ph === 'go'){
        try { ESCORT.phase = 'go'; ESCORT.k = k; ESCORT.guestName = st.esc.g || null; ESCORT.waitOut = 0; S.mode = 'Walk'; v49StartRoute(v49RouteToKennel(k), true); updateUI(); } catch (eG) {}
      } else if (st.stroll){
        try { startStrollPlain(); } catch (eSt) {}
      }
      // 6) v4.11: 열려 있던 시트·서랍은 복원하지 않는다 (첫 진입·복귀 모두 닫힌 상태로 시작 — 상점 시트는 🪙 동전을 눌렀을 때만)
      V4RES.lastRestored = { at: Date.now(), from: st.ts, hx: st.hx, hz: st.hz, open: '', esc: st.esc ? st.esc.ph : null, stroll: !!st.stroll };
      return true;
    } catch (e) { return false; }
  }
  /* ≡ 메뉴 안 '설정' — 세부 설정은 평소에 접어 둔다 (조이스틱 크기 · +/- 버튼 보이기) */
  function v4SetZoomShow(show){
    document.body.classList.toggle('v4-nozoom', !show);
    var b = v4Dom('v4dZoomShow'); if (b){ b.textContent = '+ − 버튼 보이기: ' + (show ? '켬' : '끔'); b.setAttribute('aria-pressed', show ? 'true' : 'false'); }
  }
  function v4LightLabel(){
    var b = v4Dom('v4dLight'); if (!b) return; var m = v4LightMode();
    b.textContent = '가벼운 모드: ' + (m === 'on' ? '켬' : m === 'off' ? '끔' : '자동 (지금 ' + (window.V4LIGHT_ON ? '켬' : '끔') + ')');
  }
  function v4SetInit(menuBtn){
    var btn = v4Dom('v4dSetBtn'), box = v4Dom('v4dSetBox'); if (!btn || !box) return;
    var open = function(on){ box.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    btn.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); open(box.hidden); if (!box.hidden) try { box.scrollIntoView({ block: 'nearest' }); } catch (e1) {} });
    if (menuBtn) menuBtn.addEventListener('click', function(){ open(false); });   // 메뉴를 새로 열면 다시 접힌 상태
    var lb = v4Dom('v4dLight'); if (lb) lb.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation(); var m = v4LightMode(); v4LightSet(m === 'auto' ? 'on' : m === 'on' ? 'off' : 'auto'); v4LightLabel();
    });
    btn.addEventListener('click', v4LightLabel);
    btn.addEventListener('click', v4SyncBgmPill);
    var vs = v4Dom('v4dVol'); if (vs) vs.addEventListener('input', function(){
      var v = +vs.value;
      if (v > 0 && !(P2 && P2.bgm && P2.bgm.on)) v4BgmToggle();   // 소리가 꺼져 있을 때 올리면 켜짐
      v4BgmSetPct(v);
    });
    var show = true; try { show = localStorage.getItem('naesaba-zoom-hide') !== '1'; } catch (e2) {}
    v4SetZoomShow(show);
    var zb = v4Dom('v4dZoomShow'); if (zb) zb.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation(); show = !show; v4SetZoomShow(show);
      try { localStorage.setItem('naesaba-zoom-hide', show ? '0' : '1'); } catch (e3) {}
    });
  }
