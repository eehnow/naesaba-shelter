/* world3d · js/ui/lottery.js — 복권 주머니 · 출석 달력 화면 (v4.20부터 화면에서 뺀 기능)
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 2단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다 (본문의 값이 아직 없습니다).
   · 함수 이름은 본문과 화면이 부르므로 바꾸지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다. */
'use strict';
  function v4LotUid(){ try { return (typeof NET !== 'undefined' && NET.user && NET.user.id) ? String(NET.user.id) : 'guest'; } catch (e) { return 'guest'; } }
  function v4LotKey(name){ return 'naesaba_v410_' + name + '_' + v4LotUid(); }
  function v4LotGet(name, def){ try { var v = JSON.parse(localStorage.getItem(v4LotKey(name)) || 'null'); return (v && typeof v === 'object') ? v : def; } catch (e) { return def; } }
  function v4LotSet(name, obj){ try { localStorage.setItem(v4LotKey(name), JSON.stringify(obj)); } catch (e) {} }
  function v4LotDaily(){ var d = v4LotGet('daily', {}); if (!d.day) d.day = ''; return d; }
  function v4LotPocket(){ var p = v4LotGet('pocket', {}); return { normal: Math.max(0, +p.normal || 0), gold: Math.max(0, +p.gold || 0) }; }
  function v4LotSavePocket(p){ v4LotSet('pocket', { normal: Math.max(0, +p.normal || 0), gold: Math.max(0, +p.gold || 0) }); }
  function v4LotMs(){ var m = v4LotGet('ms', { claimed: {} }); if (!m.claimed) m.claimed = {}; return m; }
  function v4AttDays(){ try { if (typeof ST === 'undefined' || !ST.data) stLoadLocal(); if (ST.data && ST.data.att && Array.isArray(ST.data.att.days)) return ST.data.att.days.slice(); } catch (e) {} return []; }
  function v4RollGrade(){ return Math.random() < V4LOT_GOLD_RATE ? 'gold' : 'normal'; }
  function v4RollPrize(grade){
    if (grade === 'gold'){
      var own = ownedBaseSet();
      var miss = V4LOT_EXCL.filter(function(id){ return !own[id]; });
      if (miss.length && Math.random() < V4LOT_GOLD_ITEM_RATE) return { kind: 'item', id: miss[(Math.random() * miss.length) | 0] };
      return { kind: 'coin', amount: 10 };
    }
    if (Math.random() < 0.5) return { kind: 'coin', amount: (Math.random() < 0.5 ? 1 : 2) };
    return { kind: 'seed', amount: 1 };
  }
  function v4LotGrantCoins(n){ netAward(n, 0, true); return Promise.resolve(true); }
  function v4LotGrantItem(id){
    if (NET.loggedIn && !NET.sim){
      return sbRpc('naesaba_lottery_grant', { p_kind: 'item', p_item: id }).then(function(r){
        if (r && r.ok){
          if (Array.isArray(r.owned_items)){ NET.owned = r.owned_items.slice(); if (NET.profile) NET.profile.owned_items = r.owned_items.slice(); }
          else { NET.owned = NET.owned || []; if (NET.owned.indexOf(id) < 0) NET.owned.push(id); if (NET.profile){ NET.profile.owned_items = NET.owned.slice(); } }
          try { shopRender(); } catch (e) {}
          return true;
        }
        return false;
      }, function(){ return false; }).then(function(ok){
        if (!ok){ NET.owned = NET.owned || []; if (NET.owned.indexOf(id) < 0) NET.owned.push(id); }
        return true;
      });
    }
    NET.owned = NET.owned || []; if (NET.owned.indexOf(id) < 0) NET.owned.push(id);
    try { shopRender(); } catch (e) {}
    return Promise.resolve(true);
  }
  function v4LotTicketSvg(grade){
    var c1 = grade === 'gold' ? '#FFE27A' : '#EAF7F1', c2 = grade === 'gold' ? '#E9A21B' : '#8FD3BB', ink = grade === 'gold' ? '#7A4A00' : '#0C6B59';
    return '<svg viewBox="0 0 220 120" aria-hidden="true">' +
      '<rect x="4" y="4" width="212" height="112" rx="16" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="3"/>' +
      '<rect x="16" y="16" width="188" height="88" rx="10" fill="none" stroke="' + ink + '" stroke-opacity=".28" stroke-width="2" stroke-dasharray="6 5"/>' +
      '<circle cx="108" cy="60" r="25" fill="' + c2 + '" fill-opacity=".22" stroke="' + c2 + '" stroke-width="3"/>' +
      '<path d="M108 44l5.2 10.6 11.7 1.7-8.5 8.3 2 11.7-10.4-5.5-10.4 5.5 2-11.7-8.5-8.3 11.7-1.7z" fill="' + c2 + '"/></svg>';
  }
  function v4LotPrizeText(prize){
    if (prize.kind === 'coin') return { title: '황금 동전 ' + v4WonTx(prize.amount), sub: prize.amount >= 10 ? '황금 복권의 큰 선물이에요!' : v4CoinTx(prize.amount * V4WON) + '을 받았어요' };
    if (prize.kind === 'seed') return { title: '일반 씨앗 +1알', sub: '씨앗 주머니에 1알 담겼어요' };
    if (prize.kind === 'item'){ var bn = V4LOT_EXCL_NAME[prize.id] || prize.id; return { title: bn, sub: '복권에서만 만나는 전용 꾸미기예요!' }; }
    return { title: '선물', sub: '' };
  }
  function v4LotPrizeIcon(prize){
    if (prize.kind === 'coin') return V4COIN_SVG.replace('width="15" height="15"', 'width="52" height="52"');
    if (prize.kind === 'seed') return '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5c6 4 10 9 10 16a10 10 0 0 1-20 0c0-7 4-12 10-16z" fill="#8FD3BB" stroke="#2F8F74" stroke-width="2.2"/><path d="M20 12v16" stroke="#2F8F74" stroke-width="1.8" stroke-linecap="round"/></svg>';
    return '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#FFD23F" stroke="#C98A12" stroke-width="2"/><g fill="#8a5a00"><ellipse cx="20" cy="23" rx="5" ry="4.2"/><circle cx="14.5" cy="16" r="2.6"/><circle cx="20" cy="13.5" r="2.6"/><circle cx="25.5" cy="16" r="2.6"/></g></svg>';
  }
  function v4LotScratchHtml(grade, title){
    return '<div class="v4l-h" style="margin:2px 2px 8px"><div class="v4l-calttl">' + escAttr(title || (grade === 'gold' ? '황금 복권 긁기' : '복권 긁기')) + '</div></div>' +
      '<div class="v4l-tix">' + v4LotTicketSvg(grade) + '</div>' +
      '<div class="v4l-msg' + (grade === 'gold' ? ' gold' : '') + '">' + (grade === 'gold' ? '반짝이는 황금 복권이에요!' : '손가락으로 문질러서 바로 긁어 보세요') + '</div>' +
      '<div class="v4l-sc-wrap"><div class="v4l-sc-prize" data-grade="' + grade + '">' + v4LotTicketSvg(grade) + '<div class="v4l-sc-tip">손가락으로 문질러서 바로 긁어 보세요</div></div><canvas id="v4lCanvas" class="v4l-sc-canvas"></canvas></div>' +
      '<div class="v4l-row"><button type="button" class="v4l-btn primary" data-lot="finish">바로 긁기</button><button type="button" class="v4l-btn soft" data-lot="topocket">닫기 (주머니에 보관)</button></div>';
  }
  function v4LotOpenScratch(grade, opts){
    opts = opts || {};
    V4LOT.tab = 'scratch';
    V4LOT.sc = { grade: grade, prize: v4RollPrize(grade), done: false, granted: false, opts: opts };
    var el = v4Dom('v4lottery'); if (!el){ V4LOT.sc = null; return; }
    if (!el.classList.contains('open')){ el.hidden = false; try { el.offsetWidth; } catch (e0) {} el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); v4OvlAdd('lottery'); }
    v4Dom('v4l-title').textContent = grade === 'gold' ? '황금 복권' : '복권';
    v4Dom('v4l-body').innerHTML = v4LotScratchHtml(grade, opts.title || (grade === 'gold' ? '황금 복권 긁기' : '복권 긁기'));
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ try { v4LotBindScratch(); } catch (e1) {} }); });
  }
  function v4LotBindScratch(){
    var cv = v4Dom('v4lCanvas'); if (!cv) return;
    var r = cv.getBoundingClientRect(); if (r.width < 10) r = { width: 300, height: 170 };
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(r.width), h = Math.round(r.height);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var ctx = cv.getContext('2d'); if (!ctx) return;
    ctx.scale(dpr, dpr);
    var grd = ctx.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#C9D6D1'); grd.addColorStop(0.45, '#E9F1EE'); grd.addColorStop(0.55, '#BFD0CA'); grd.addColorStop(1, '#DCE7E3');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '700 14px Pretendard, system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('손가락으로 문질러 긁어 보세요', w / 2, h / 2 + 5);
    var last = null, strokes = 0;
    function pos(e){ var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    function rub(x, y){
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(x, y, 28, 0, Math.PI * 2); ctx.fill();
      if (last){ ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(x, y); ctx.lineWidth = 56; ctx.lineCap = 'round'; ctx.stroke(); }
      last = [x, y]; strokes++;
      if (strokes % 3 === 0) v4LotCheckCleared(ctx, cv);
    }
    cv.addEventListener('pointerdown', function(e){ e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (err) {} last = null; var p = pos(e); rub(p[0], p[1]); });
    cv.addEventListener('pointermove', function(e){ if (e.pointerType === 'mouse' && e.buttons === 0) return; var p = pos(e); rub(p[0], p[1]); });
    cv.addEventListener('pointerup', function(){ last = null; v4LotCheckCleared(ctx, cv); });
    cv.style.touchAction = 'none';
    window.__v4LotRub = rub;
  }
  function v4LotCheckCleared(ctx, cv){
    if (!V4LOT.sc || V4LOT.sc.done) return;
    try {
      var im = ctx.getImageData(0, 0, cv.width, cv.height).data, clear = 0, tot = 0;
      for (var i = 3; i < im.length; i += 4 * 37){ tot++; if (im[i] < 40) clear++; }
      if (tot && (clear / tot) > 0.18) v4LotComplete();
    } catch (e) {}
  }
  function v4LotComplete(){
    var sc = V4LOT.sc; if (!sc || sc.done) return;
    sc.done = true;
    var cv = v4Dom('v4lCanvas');
    if (cv){ try { cv.style.transition = 'opacity .3s ease-out'; cv.style.opacity = '0'; cv.style.pointerEvents = 'none'; } catch (e) {} }
    if (sc.granted) return;
    sc.granted = true;
    var grade = sc.grade, prize = sc.prize;
    try { var p = v4LotPocket(); if ((p[grade] || 0) > 0){ p[grade] -= 1; v4LotSavePocket(p); } } catch (e1) {}   // 주머니에서 1장 소모
    if (prize.kind === 'coin') v4LotGrantCoins(prize.amount);
    else if (prize.kind === 'seed') v4GiveSeed(prize.amount);
    else if (prize.kind === 'item') v4LotGrantItem(prize.id);
    v4LotShowPrize(prize, grade);
  }
  function v4LotShowPrize(prize, grade){
    var t = v4LotPrizeText(prize);
    var body = v4Dom('v4l-body'); if (!body) return;
    body.innerHTML = '<div class="v4l-h" style="margin:2px 2px 8px"><div class="v4l-calttl">복권 결과</div></div>' +
      '<div class="v4l-reveal" data-kind="' + escAttr(prize.kind) + '">' + v4LotPrizeIcon(prize) +
      '<div class="v4l-rt">' + escAttr(t.title) + '</div><div class="v4l-rs">' + escAttr(t.sub) + '</div></div>' +
      '<div class="v4l-row"><button type="button" class="v4l-btn primary" data-lot="claim">확인</button></div>';
    V4LOT.sc = null;
  }
  function v4LotPocketBlockHtml(){
    var p = v4LotPocket(), tot = p.normal + p.gold;
    var seeds = v4Seeds(), n = v4AttDays().length;
    var h = '<div class="v4l-pocket">';
    h += '<div class="v4l-pk-row"><div class="v4l-pk-info"><b>씨앗 주머니</b><span>' + seeds + '알</span></div>' +
      '<button type="button" class="v4l-btn soft sm" data-lot="gogarden">텃밭</button></div>';
    h += '<div class="v4l-pk-row"><div class="v4l-pk-info"><b>복권 주머니</b><span>' + (tot ? ('일반 ' + p.normal + '장 · 황금 ' + p.gold + '장') : '아직 없어요') + '</span></div>';
    if (p.normal > 0) h += '<button type="button" class="v4l-btn primary sm" data-lot="scratch-pocket" data-grade="normal">일반 복권 긁기</button>';
    if (p.gold > 0) h += '<button type="button" class="v4l-btn gold sm" data-lot="scratch-pocket" data-grade="gold">황금 복권 긁기</button>';
    if (!tot) h += '<span style="font-size:12px;font-weight:700;color:#8a7f6a">매일 1장 받아요</span>';
    h += '</div>';
    h += '<div class="v4l-pk-row"><div class="v4l-pk-info"><b>출석 달력</b><span>지금까지 ' + n + '일 방문</span></div>' +
      '<button type="button" class="v4l-btn soft sm" data-lot="cal">달력 보기</button></div>';
    h += '</div>';
    h += '<p class="v4l-calnote soft">매일 처음 들어오면 복권 1장을 드려요. 한 장은 하루에 딱 1장! · 일반 복권: ' + v4Num(V4WON) + '~' + v4CoinTx(2 * V4WON) + ' 또는 일반 씨앗 1알 · 황금 복권(약 0.5%): ' + v4CoinTx(10 * V4WON) + ' 또는 복권 전용 꾸미기</p>';
    return h;
  }
  function v4LotMilestones(){ return [5, 10, 15, 20, 25, 30]; }
  function v4LotNextMs(){
    var n = v4AttDays().length, c = v4LotMs().claimed, nxt = null;
    for (var k = 5; k <= 300; k += 5){ if (!c[k]){ nxt = k; break; } }
    return { nxt: nxt, remain: nxt ? Math.max(0, nxt - n) : 0, n: n };
  }
  function v4LotCalHtml(){
    var days = v4AttDays(), today = dayKey();
    var CAL = V4LOT.cal;
    if (!CAL.y){ var t0 = today.split('-'); CAL.y = +t0[0]; CAL.m = +t0[1]; }
    var y = CAL.y, m = CAL.m;
    var map = {}; days.forEach(function(k){ map[k] = 1; });
    var lotLog = v4LotGet('log', {});
    var first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    var dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    var dows = ['일', '월', '화', '수', '목', '금', '토'];
    var n = days.length, nm = v4LotNextMs();
    var h = '<div class="v4l-calstat"><b>지금까지 ' + n + '일 방문</b><span>' + (nm.nxt ? ('다음 선물까지 ' + nm.remain + '일 남았어요') : '다음 선물을 준비 중이에요') + '</span></div>';
    h += '<div class="v4l-calhead"><button type="button" class="v4l-nav" data-lot="cal-prev" aria-label="이전 달">이전 달</button>' +
      '<div class="v4l-calttl">' + y + '년 ' + m + '월</div>' +
      '<button type="button" class="v4l-nav" data-lot="cal-next" aria-label="다음 달">다음 달</button></div>';
    h += '<div class="v4l-calgrid">';
    dows.forEach(function(d, i){ h += '<div class="v4l-dow' + (i === 0 ? ' sun' : (i === 6 ? ' sat' : '')) + '">' + d + '</div>'; });
    for (var b = 0; b < first; b++) h += '<div class="v4l-blank"></div>';
    for (var d = 1; d <= dim; d++){
      var key = y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
      var on = !!map[key], isT = (key === today), sel = (CAL.sel === key);
      h += '<button type="button" class="v4l-day' + (on ? ' on' : '') + (isT ? ' today' : '') + (sel ? ' sel' : '') + '" data-lot="cal-day" data-key="' + key + '">' +
        '<span class="v4l-dn">' + d + '</span>' +
        (on ? '<svg class="v4l-stamp" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" fill="#2F9E7E"/><path d="M7.4 12.4l3.1 3.1 6-6.4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<span class="v4l-dot"></span>') +
        '</button>';
    }
    h += '</div>';
    if (CAL.sel){
      var sd = CAL.sel.split('-'), onSel = !!map[CAL.sel];
      h += '<div class="v4l-calnote">' + (+sd[1]) + '월 ' + (+sd[2]) + '일 · ' + (onSel ? '출석 도장을 찍었어요' : '출석 기록이 없어요') + (lotLog[CAL.sel] ? ' · 복권 1장 받은 날' : '') + '</div>';
    } else {
      h += '<div class="v4l-calnote">날짜를 누르면 그날 출석했는지 보여요</div>';
    }
    var cl = v4LotMs().claimed || {};
    h += '<div class="v4l-mslist">';
    v4LotMilestones().forEach(function(k){
      var got = (n >= k), claimed = !!cl[k];
      h += '<div class="v4l-ms' + (claimed ? ' done' : (got ? ' ready' : '')) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="18" height="13" rx="2.4" fill="' + (got ? '#FFD23F' : '#D8E3DF') + '" stroke="' + (got ? '#B98512' : '#9FB4AD') + '" stroke-width="1.6"/><path d="M3 12.4h18M12 9v13" stroke="' + (got ? '#B98512' : '#9FB4AD') + '" stroke-width="1.6"/></svg>' +
        '<span class="v4l-msn">' + k + '일</span>' +
        (claimed ? '<span class="v4l-msdone">받았어요</span>' : (got ? '<button type="button" class="v4l-btn gold sm" data-lot="claim-ms" data-k="' + k + '">보상 받기</button>' : '<span class="v4l-mslock">' + (k - n) + '일 남음</span>')) +
        '<span class="v4l-msdesc">' + (k === 5 ? '황금 복권 · 특별 아이템·코인 랜덤!' : '복권 1장 + 깜짝 선물!') + '</span>' +
        '</div>';
    });
    h += '</div>';
    h += '<div class="v4l-calnote soft">빠진 날이 있어도 괜찮아요. 방문한 날만 차곡차곡 쌓이는 달력이에요.</div>';
    h += '<div class="v4l-row"><button type="button" class="v4l-btn soft" data-lot="topocket">닫기</button></div>';
    return h;
  }
  function v4LotRender(){
    var el = v4Dom('v4lottery'); if (!el) return;
    var body = v4Dom('v4l-body'), title = v4Dom('v4l-title'); if (!body) return;
    if (V4LOT.tab === 'cal'){
      if (title) title.textContent = '출석 달력';
      body.innerHTML = v4LotCalHtml();
      return;
    }
    if (title) title.textContent = '복권 · 출석';
    body.innerHTML = '<div class="v4l-tabs" role="tablist">' +
      '<button type="button" class="v4-tab' + (V4LOT.tab === 'pocket' ? ' on' : '') + '" data-lot="tab-pocket" role="tab">복권 주머니</button>' +
      '<button type="button" class="v4-tab' + (V4LOT.tab === 'cal' ? ' on' : '') + '" data-lot="tab-cal" role="tab">출석 달력</button>' +
      '</div>' + v4LotPocketBlockHtml();
  }
  function v4LotteryOpen(tab){
    var el = v4Dom('v4lottery'); if (!el) return;
    try { v4CloseDrawer(); v4CloseSheet(); v4CloseV3Sheets(''); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (e0) {}
    V4LOT.tab = (tab === 'cal') ? 'cal' : 'pocket';
    V4LOT.sc = null;
    el.hidden = false; try { el.offsetWidth; } catch (e1) {}
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    v4OvlAdd('lottery');
    V4LOT.open = true;
    v4LotRender();
  }
  function v4LotteryClose(){
    var el = v4Dom('v4lottery'); if (!el) return;
    el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
    setTimeout(function(){ if (!el.classList.contains('open')) el.hidden = true; }, 240);
    V4LOT.sc = null; V4LOT.open = false;
    v4OvlDrop('lottery');
  }
  function v4LotClaimMs(k){
    var n = v4AttDays().length, m = v4LotMs();
    if (n < k || m.claimed[k]) return false;
    m.claimed[k] = Date.now(); v4LotSet('ms', m);
    var p = v4LotPocket(); p.normal += 1; v4LotSavePocket(p);
    v4Toast(k + '일 방문 선물 · 복권 1장을 주머니에 담았어요', null, 2600, 'ms');
    return true;
  }
  function v4MaybeDaily(silent){
    try {
      if (typeof NET === 'undefined' || !NET.authReady) return false;
      var key = dayKey(), d = v4LotDaily();
      if (d.day === key) return false;
      var grade = v4RollGrade();
      v4LotSet('daily', { day: key, grade: grade, at: Date.now() });
      var lg = v4LotGet('log', {}); lg[key] = grade; v4LotSet('log', lg);
      var p = v4LotPocket(); p[grade] += 1; v4LotSavePocket(p);
      try { attMark(); } catch (eA) {}
      try { renderAcct(); } catch (eR) {}
      if (!silent){
        /* v4.11: 첫 진입 시 하단 시트 자동 노출 0 — 복권은 주머니에 담아 두고 하단 토스트로만 알린다 (메뉴 › 복권 · 출석) */
        try { v4Toast((grade === 'gold' ? '오늘의 황금 복권' : '오늘의 복권') + '이 주머니에 담겼어요 — 메뉴 › 복권 · 출석', null, 3200, 'dailygift'); } catch (eTo) {}
      }
      return true;
    } catch (e) { return false; }
  }
