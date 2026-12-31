/* world3d · js/ui/account.js — 내 정보·로그인 시트
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function openSheet(id){
    if (EMBED){ parentPost({ t: id === 'shop' ? 'w3d:wantShop' : 'w3d:needLogin' }); return; }   // 2026-12-25: embed — 로그인·상점 시트는 홈페이지(2D 틀)가 담당
    ['shop', 'acct', 'codex'].forEach(function(k){ if (k !== id) closeSheet(k); });
    if (id !== 'wardrobe' && WARD.open) toggleWardrobe(false);
    if (typeof V4 !== 'undefined'){ try { if (V4.sheetOpen) v4CloseSheet(); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (eV) {} }
    var el = document.getElementById(id); if (!el) return;
    v4scClose();
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    try { document.body.classList.add('v4-v3sheet'); } catch (eV2) {}
    if (typeof v4OvlAdd === 'function') v4OvlAdd(id);
    if (typeof V4 !== 'undefined') V4.sheetKind = id;
    if (id === 'acct') renderAcct();
    if (id === 'shop') shopRender();
    try { if (id === 'wardrobe') syncWardrobeUI(); } catch (eW) {}
  }
  function closeSheet(id){
    var el = document.getElementById(id); if (!el) return;
    el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
    try { if (!document.querySelector('#shop.open, #acct.open, #codex.open, #wardrobe.open')) document.body.classList.remove('v4-v3sheet'); } catch (eV3) {}
    if (typeof v4OvlDrop === 'function') v4OvlDrop(id);
    if (typeof V4 !== 'undefined' && V4.sheetKind === id) V4.sheetKind = '';
  }
  function openAcct(){ openSheet('acct'); }
  function toggleShop(on){
    if (EMBED){ if (on !== false) parentPost({ t: 'w3d:wantShop' }); return; }
    var el = document.getElementById('shop'); if (!el) return;
    if (on == null) on = !el.classList.contains('open');
    if (on) openSheet('shop'); else closeSheet('shop');
  }
  function renderMe(){
    var b = document.getElementById('hud-me'); if (!b) return;
    if (NET.loggedIn && NET.profile){ b.textContent = (NET.profile.nickname || '나') + ' · Lv.' + (P2.level || 1); b.classList.add('on'); }
    else { b.textContent = '로그인'; b.classList.remove('on'); }
  }
  function v4ExpInfo(){
    try {
      var lv = P2.level || 1, cur = expForLevel(lv), nxt = expForLevel(lv + 1) || (cur + EXP_STEP), need = Math.max(1, nxt - cur), have = Math.max(0, Math.min(need, (P2.exp || 0) - cur));
      return { lv: lv, cur: cur, next: nxt, need: need, have: have, left: Math.max(0, need - have), pct: Math.round(have / need * 100) };
    } catch (e) { return { lv: P2.level || 1, need: 30, have: 0, left: 30, pct: 0 }; }
  }
  function renderAcct(){
    var box = document.getElementById('acct-body'); if (!box) return;
    var nickTxt = v4NickOf();
    var logged = !!(NET.loggedIn && NET.user);
    var seeds = 0; try { seeds = v4Seeds(); } catch (eSd) {}
    var qn = 0; try { qn = (ST.data && ST.data.care && Array.isArray(ST.data.care.queue)) ? ST.data.care.queue.length : 0; } catch (eQn) {}
    var ei = v4ExpInfo();
    var h = '';
    h += '<div class="acct-who"><b>' + escAttr(nickTxt) + '</b> · Lv.' + (P2.level || 1) + (NET.isAdmin ? ' <em>운영자</em>' : '') + '</div>';
    // 리니지 스타일 가로 EXP 게이지
    h += '<div class="v4-expbar" aria-label="다음 레벨까지 경험치"><div class="v4-exp-lb"><span>다음 레벨까지</span><b>' + ei.pct + '%</b><em>' + ei.have + ' / ' + ei.need + ' EXP</em></div>' +
         '<i class="v4-exp-track"><em style="width:' + ei.pct + '%"></em></i></div>';
    // 단순 정보는 평면 텍스트 줄
    h += '<div class="v4-acct-info">' +
         '<div class="v4-ai-row"><span>코인</span><b>' + v4Num(v4Coins()) + '</b></div>' +
         '<div class="v4-ai-row"><span>경험치</span><b>' + (P2.exp || 0) + '</b></div>' +
         '<div class="v4-ai-row"><span>보유 아이템</span><b>' + ((NET.owned || []).length) + '</b></div>' +
         '<div class="v4-ai-row"><span>씨앗 주머니</span><b>' + seeds + '알</b></div>' +
         '<div class="v4-ai-row"><span>산책</span><b>' + (v4WalkActive() ? '산책 중' : '쉬는 중') + '</b></div>' +
         '</div>';
    // v4.20 (#101978): 단순 선 아이콘·이모지 없이 v4 원판 스타일 텍스트 단독 5버튼
    h += '<div class="v4-acct-btns v4-acct-plain">' +
         '<button type="button" class="v4-acct-btn" data-act="wardrobe">아바타</button>' +
         '<button type="button" class="v4-acct-btn" data-act="codex">도감</button>' +
         '<button type="button" class="v4-acct-btn" data-act="shop">상점</button>' +
         '<button type="button" class="v4-acct-btn" data-act="garden">텃밭</button>' +
         '<button type="button" class="v4-acct-btn" data-act="walk2">산책</button>' +
         '</div>';
    if (!logged){
      h += '<div class="acct-row"><button type="button" class="acct-btn" data-act="gologin">내사바(v4) 로그인 화면으로 이동</button></div>';
      h += '<div class="s-note">· 내사바 앱(v4)에 로그인돼 있으면 3D 월드도 자동으로 로그인돼요 — 같은 계정·같은 세션<br>· 로그인 없이도 게스트로 자유롭게 놀 수 있어요. 게스트 기록은 이 기기에만 저장돼요</div>';
    } else {
      h += '<div class="acct-row"><button type="button" class="acct-btn out" data-act="logout">로그아웃</button></div>';
      h += '<div class="s-note">· 로그아웃하면 홈페이지 로그인도 함께 풀려요</div>';
    }
    box.innerHTML = h;
  }
  function w3dStatePayload(){
    var N = (typeof NET !== 'undefined' && NET) ? NET : null;
    return { t: 'w3d:state', coin: P2.coin, exp: P2.exp, level: P2.level || 1, attDays: (N && N.attDays) || 0,
      loggedIn: !!(N && N.loggedIn), nickname: (N && N.profile && N.profile.nickname) || '', isAdmin: adminAllowed() };
  }
  function w3dAuthPayload(){
    var N = (typeof NET !== 'undefined' && NET) ? NET : null;
    return { t: 'w3d:auth', loggedIn: !!(N && N.loggedIn), userId: (N && N.user && N.user.id) || null,
      nickname: (N && N.profile && N.profile.nickname) || '', coins: P2.coin, exp: P2.exp, level: P2.level || 1,
      attDays: (N && N.attDays) || 0, isAdmin: adminAllowed(), owned: ((N && N.owned) || []).slice() };
  }
  function w3dApplyWard(w){   // 홈페이지 상점 착용/변경 → 3D 아바타·백구 즉시 반영
    if (!w || !P2.ready) return false;
    var h = w.human || {}, p = w.pet || {};
    WARD.human.hair = !!h.hair; WARD.human.hat = h.hat || null; WARD.human.vest = !!h.vest; WARD.human.scarf = !!h.scarf;
    WARD.pet.neck = p.neck || null; WARD.pet.head = p.head || null; WARD.pet.back = p.back || null;
    refreshHumanWorn(); refreshPetWorn(); syncWardrobeUI();
    if (typeof stSetWard === 'function') stSetWard();
    return true;
  }
  function w3dReloadProfile(){   // 홈페이지 상점에서 구매/착용 후 profiles 다시 읽기 (코인·보유)
    if (!NET.loggedIn || !NET.user){ netApplyProfile(); return Promise.resolve(); }
    return netLoadProfile().then(function(){ netApplyProfile(); parentPost(w3dStatePayload()); });
  }
  function w3dAuthChanged(){     // 홈페이지에서 로그인/로그아웃 → 세션 다시 읽기
    var s = netLoadSession();
    if (!s){
      NET.session = null; NET.user = null; NET.profile = null; NET.loggedIn = false; NET.isAdmin = false; NET.owned = [];
      Object.keys(NET.peers).forEach(function(id){ peerRemove(id); });
      netApplyProfile();
      return Promise.resolve();
    }
    return netInit().then(function(){ parentPost(w3dAuthPayload()); });
  }
  function postReady(){
    if (!EMBED) return;
    parentPost({ t: 'w3d:ready', ready: !!(window.__world && window.__world.ready && !window.__world.error),
      loggedIn: !!(NET && NET.loggedIn), userId: (NET && NET.user && NET.user.id) || null,
      nickname: (NET && NET.profile && NET.profile.nickname) || '',
      coin: P2.coin, exp: P2.exp, level: P2.level || 1, attDays: (NET && NET.attDays) || 0,
      rotLock: ROTLOCK.on, bgm: P2.bgm.on, time: S.time, isAdmin: adminAllowed(), doors: DOORS.length, embed: EMBED });
    parentPost(w3dStatePayload()); parentPost(w3dAuthPayload());
  }
  function initNetUI(){
    var hm = document.getElementById('hud-me'); if (hm) hm.addEventListener('click', function(){ openAcct(); });
    var bs = document.getElementById('btn-shop'); if (bs) bs.addEventListener('click', function(){ v4OpenShop(); });   // 5차 패치: 통합 시트로
    var bn = document.getElementById('btn-nap'); if (bn) bn.addEventListener('click', function(){ doNap(); });
    var sc = document.getElementById('shop-close'); if (sc) sc.addEventListener('click', function(){ closeSheet('shop'); });
    var ac = document.getElementById('acct-close'); if (ac) ac.addEventListener('click', function(){ closeSheet('acct'); });
    var scc = document.getElementById('sc-close'); if (scc) scc.addEventListener('click', function(){ var el = document.getElementById('shareCard'); if (el) el.classList.remove('open'); if (typeof v4OvlDrop === 'function') v4OvlDrop('share'); v4SyncSheetBody(); });
    var sg = document.getElementById('shop-grid');
    if (sg) sg.addEventListener('click', function(e){
      var tb = e.target && e.target.closest ? e.target.closest('[data-shop-tab]') : null;
      if (tb){ V4SHOP.tab = tb.getAttribute('data-shop-tab'); try { shopRender(); } catch (eTb) {} return; }
      var dn = e.target && e.target.closest ? e.target.closest('[data-goods]') : null;
      if (dn){ try { v4GoodsTap(dn.getAttribute('data-goods')); } catch (eDn0) {} return; }
      var ofb = e.target && e.target.closest ? e.target.closest('[data-outfit]') : null;   /* 67번: 의상 카드 → 바로 갈아입기 */
      if (ofb){ var ofo = v4OutfitById(ofb.getAttribute('data-outfit')); if (ofo){ try { v4WearTry(ofo.g, ofo.oid); } catch (eOf) {} setTimeout(function(){ try { shopRender(); } catch (eS2) {} }, 350); } return; }
      var b = e.target && e.target.closest ? e.target.closest('[data-shop]') : null;
      if (b){ shopClick(b.getAttribute('data-shop')); setTimeout(function(){ try { shopRender(); } catch (eS1) {} }, 40); }
    });
    var ab = document.getElementById('acct-body');
    if (ab) ab.addEventListener('click', function(e){
      var t = e.target; if (!t || !t.closest) return;
      var lb = t.closest('[data-login]'); if (lb){ netLogin(lb.getAttribute('data-login')); return; }
      var ac2 = t.closest('[data-act]');
      if (ac2){
        var act = ac2.getAttribute('data-act');
        if (act === 'logout') netLogout();
        else if (act === 'shop') v4OpenShop();
        else if (act === 'codex'){ try { v4OpenCodex(0); } catch (eCdx) {} }
        else if (act === 'wardrobe'){ closeSheet('acct'); try { v4OpenWardrobe(); } catch (eWd) {} }
        else if (act === 'donate'){ closeSheet('acct'); try { v4OpenShop('donate'); } catch (eDn) {} }
        else if (act === 'garden'){ closeSheet('acct'); try { v4OpenGardenMini(); } catch (eGd) {} }   // 2차 패치: 텃밭 → [수확][심기] 미니 시트
        else if (act === 'walk2'){ closeSheet('acct'); try { v4OpenWalkSheet(); } catch (eWk) {} }
        else if (act === 'gologin'){ location.href = '../v4/'; }
      }
    });
    var ct = document.getElementById('chat-toggle');
    if (ct) ct.addEventListener('click', function(){
      NET.chatCollapsed = !NET.chatCollapsed;
      var c = document.getElementById('chat'); if (c) c.classList.toggle('collapsed', NET.chatCollapsed);
      ct.textContent = NET.chatCollapsed ? '펼치기' : '접기';
    });
    var cs = document.getElementById('chat-send'); if (cs) cs.addEventListener('click', chatSend);
    var ci = document.getElementById('chat-input');
    if (ci) ci.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); chatSend(); } });
  }
  function netSimulate(o){
    // 검수·테스트용 — 실제 서버 로그인 없이 온라인 화면(로그인 상태 UI)을 확인할 때만 (네트워크 쓰기 없음)
    o = o || {};
    NET.sim = true;
    NET.loggedIn = true; NET.needOnboard = false;
    NET.user = { id: o.id || 'test-user-0001', email: o.email || 'tester@example.com' };
    NET.profile = { id: NET.user.id, nickname: o.nickname || '테스터', level: 1, exp: o.exp || 0, coins: o.coins || 0, owned_items: o.owned || [], role: o.role || 'user', email: NET.user.email };
    NET.attDays = o.attDays || 3;
    netApplyProfile();
    updateHud(); renderMe(); renderAcct();
  }
