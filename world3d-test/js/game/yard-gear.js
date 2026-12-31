/* world3d · js/game/yard-gear.js — 소리·글자 크기·시간·톱니 설정 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37ReadVolPct(){
    try { if (P2 && P2.bgm && isFinite(P2.bgm.vol)) return Math.max(0, Math.min(100, Math.round(P2.bgm.vol * 100))); } catch (e) {}
    return v4VolLoad();
  }
  function v37SyncVolUI(){
    var sl = document.getElementById('gpVol'); var pct = v37ReadVolPct();
    if (sl){ if (String(sl.value) !== String(pct)) sl.value = String(pct); }
    var tx = document.getElementById('gpVolTx'); if (tx) tx.textContent = pct + '%';
    var mb = document.getElementById('gpMute'); if (mb){ mb.textContent = P2.bgm.on ? '소리 켬' : '음소거'; mb.classList.toggle('on', P2.bgm.on); }
  }
  function v37SetVol(pct, save){
    pct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    setBgmVol(pct / 100);   // 저장은 setBgmVol 이 새 키로
    v37SyncVolUI();
    return pct;
  }
  function v37SetTextSize(size){
    V37_TXT.size = (size === 'big') ? 'big' : 'normal';
    document.body.classList.toggle('bigtext', V37_TXT.size === 'big');
    try { localStorage.setItem('naesaba-v4-world-txtsize', V37_TXT.size); } catch (e) {}
    v37SyncGearUI();
  }
  function v37InitTextSize(){
    try {
      var s = localStorage.getItem('naesaba-v4-world-txtsize'); if (s === 'big'){ V37_TXT.size = 'big'; document.body.classList.add('bigtext'); }
    } catch (e) {}
  }
  function v37SyncGearUI(){
    var ar = document.getElementById('gpAutoRet'); if (ar){ ar.textContent = V37_AUTORET.on ? '켬' : '끔'; ar.classList.toggle('on', V37_AUTORET.on); }
    var t1 = document.getElementById('gpTx'), t2 = document.getElementById('gpTxBig');
    if (t1){ t1.classList.toggle('on', V37_TXT.size !== 'big'); }
    if (t2){ t2.classList.toggle('on', V37_TXT.size === 'big'); }
    var tm = document.querySelectorAll('#gearPanel [data-time], #v36mini [data-time]');
    for (var i = 0; i < tm.length; i++) tm[i].classList.toggle('on', !WX.realtime && WX.override === tm[i].getAttribute('data-time'));
    var fc = document.getElementById('gpFreeCam'); if (fc){ fc.textContent = FREE.on ? 'ON' : 'OFF'; fc.classList.toggle('on', !!FREE.on); }
    var ge = document.getElementById('gpGender'); if (ge) ge.textContent = V37.gender === 'm' ? '남' : '여';
    var ob = document.getElementById('gpOutfitNow'); if (ob) ob.textContent = v37HeroLabel(V37.outfit, V37.gender).replace(' · ', ' ');
    v37SyncVolUI();
    try { v37SyncMiniUI(); } catch (eM) {}
  }
  function v37OnTime(mode){ try { v37SyncGearUI(); } catch (e) {} }
  function v37SetTimeMode(mode){
    mode = (mode === 'dusk' || mode === 'night') ? mode : 'day';
    WX.realtime = false; WX.override = mode; applyTime(mode); syncTimeBtn();
    v37SyncGearUI();
    toast(mode === 'dusk' ? '초저녁(노을)' : mode === 'night' ? '한밤중' : '낮');
  }
  function v37InitGear(){
    if (!document.getElementById('v37gearCss')){ var st = document.createElement('style'); st.id = 'v37gearCss'; st.textContent = V37_CSS; document.head.appendChild(st); }
    /* #105 (2026-12-26): embed 에서는 ⚙ 설정 버튼을 바깥 래퍼(test-v36/index.html) 구석으로 옮겼다 — 안쪽에는 아이콘 버튼을 만들지 않고 패널만 둔다. */
    if (!EMBED && !document.getElementById('gearBtn')){
      var b = document.createElement('button'); b.id = 'gearBtn'; b.type = 'button'; b.setAttribute('aria-label', '설정'); b.setAttribute('title', '설정');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
      document.body.appendChild(b);
      b.addEventListener('click', function(e){ e.stopPropagation(); v37SetGearPanel(!(p && p.classList.contains('on'))); });
    }
    if (!document.getElementById('gearPanel')){
      var p = document.createElement('div'); p.id = 'gearPanel'; p.setAttribute('aria-hidden', 'true');
      p.innerHTML = ''
        + '<div class="gp-head"><span>설정</span><button type="button" class="gp-close">닫기</button></div>'
        + '<div class="gp-row"><span class="gp-lbl">배경음·효과음</span><button type="button" id="gpMute" class="gp-btn">소리 켬</button><input type="range" id="gpVol" class="gp-slider" min="0" max="100" step="1" value="40" aria-label="볼륨 (%)"><b class="gp-val" id="gpVolTx">40%</b></div>'
        + '<div class="gp-row"><span class="gp-lbl">화면 자동 복귀</span><button type="button" id="gpAutoRet" class="gp-btn">끔</button><span style="font-size:11px;opacity:.72">자석 복귀 ON/OFF</span></div>'
        + '<div class="gp-row"><span class="gp-lbl">글씨 크기</span><button type="button" id="gpTx" class="gp-btn">보통</button><button type="button" id="gpTxBig" class="gp-btn">크게</button></div>'
        + '<details id="gpTest" open><summary>테스트 도구 (test-v36)</summary>'
        + '<div class="gp-testrow">동작 <button type="button" class="gp-btn" data-pose="Idle">대기</button><button type="button" class="gp-btn" data-pose="Walk">걷기</button><button type="button" class="gp-btn" data-pose="Run">뛰기</button></div>'
        + '<div class="gp-testrow">코디 <button type="button" class="gp-btn" id="gpOutfitPrev">◀ 옷</button><button type="button" class="gp-btn" id="gpOutfitNext">옷 ▶</button><button type="button" class="gp-btn" id="gpGender">여</button><span id="gpOutfitNow" style="font-size:11px;opacity:.8"></span></div>'
        + '<div class="gp-testrow">동물 <button type="button" class="gp-btn" id="gpDogPrev">◀</button><button type="button" class="gp-btn" id="gpDogNext">▶</button></div>'
        + '<div class="gp-testrow">동물 옷 <button type="button" class="gp-btn" id="gpPetPrev">◀</button><button type="button" class="gp-btn" id="gpPetNext">▶</button><span id="gpPetNow" style="font-size:11px;opacity:.8"></span></div>'
        + '<div class="gp-testrow">시간대 <button type="button" class="gp-btn" data-time="day">낮</button><button type="button" class="gp-btn" data-time="dusk">초저녁(노을)</button><button type="button" class="gp-btn" data-time="night">한밤중</button></div>'
        + '<div class="gp-testrow">자유 카메라 <button type="button" class="gp-btn" id="gpFreeCam">ON</button></div>'
        + '</details>';
      document.body.appendChild(p);
      p.addEventListener('click', function(e){
        e.stopPropagation();
        var t = e.target; if (!t || !t.closest) return;
        if (t.closest('.gp-close')){ v37SetGearPanel(false); return; }
        var pose = t.closest('[data-pose]'); if (pose){ v36BarPose(pose.getAttribute('data-pose')); return; }
        var tm = t.closest('[data-time]'); if (tm){ v37SetTimeMode(tm.getAttribute('data-time')); return; }
        if (t.closest('#gpMute')){ setBgm(!P2.bgm.on); v37SyncVolUI(); return; }
        if (t.closest('#gpAutoRet')){ V37_AUTORET.on = !V37_AUTORET.on; v37SyncGearUI(); toast(V37_AUTORET.on ? '화면 자동 복귀 ON' : '화면 자동 복귀 OFF — 각도 그대로 유지'); return; }
        if (t.closest('#gpTx')){ v37SetTextSize('normal'); return; }
        if (t.closest('#gpTxBig')){ v37SetTextSize('big'); return; }
        if (t.closest('#gpOutfitPrev')){ v37BarOutfit(-1); v37SyncGearUI(); return; }
        if (t.closest('#gpOutfitNext')){ v37BarOutfit(1); v37SyncGearUI(); return; }
        if (t.closest('#gpGender')){ v37ApplyHero(V37.gender === 'f' ? 'm' : 'f', null); v37SyncGearUI(); return; }
        if (t.closest('#gpDogPrev')){ v36BarDog(-1); return; }
        if (t.closest('#gpDogNext')){ v36BarDog(1); return; }
        if (t.closest('#gpPetPrev')){ v37PetCycle(-1); return; }
        if (t.closest('#gpPetNext')){ v37PetCycle(1); return; }
        if (t.closest('#gpFreeCam')){ toggleFreeCam(); v37SyncGearUI(); return; }
      });
      p.addEventListener('input', function(e){ if (e.target && e.target.id === 'gpVol') v37SetVol(e.target.value); });
      p.addEventListener('change', function(e){ if (e.target && e.target.id === 'gpVol') v37SetVol(e.target.value); });
    }
    v37SyncGearUI();
  }
  function v37SetGearPanel(on){
    var p = document.getElementById('gearPanel'); if (!p) return false;
    on = !!on;
    p.classList.toggle('on', on); p.setAttribute('aria-hidden', on ? 'false' : 'true');
    var b = document.getElementById('gearBtn'); if (b) b.classList.toggle('on', on);
    if (on) v37SyncGearUI();
    try { v37GearOverlay(on); } catch (eO) {}
    try { if (EMBED) parentPost({ t: 'w3d:gearState', on: on }); } catch (eP) {}
    return on;
  }
  function v37InitGearVol(){
    // 2026-12-29: 저장값이 없으면 기본 40% (= 예전 10% 보다 약 5dB 작게)
    try { if (!isFinite(P2.bgm.vol)) setBgmVol(v4VolLoad() / 100); } catch (e) {}
    v37SyncVolUI();
  }
  function v37CloseTransient(){
    try { v37RotHide(); } catch (e0) {}
    try { v37HideBar(); } catch (e1) {}
    try { v37ClosePlotPop(); } catch (e2) {}
    try { v4PropBarHide(); } catch (e3) {}   // v4: 빈 땅 탭 → 소품 액션 바 닫기
    try { V4PROP.lastKey = ''; V4PROP.lastT = 0; } catch (e4) {}
    ROSTER.pinKey = null; ROSTER.pinUntil = 0;
  }
  // 2026-12-26: 설정 패널이 열려 있는 동안만 바깥 래퍼의 채팅·전체화면 버튼을 잠시 숨김 (패널 위로 덮지 않게) — 닫으면 원상복구
  function v37GearOverlay(on){
    try {
      if (!(EMBED && window.parent && window.parent !== window)) return;
      var pd = parent.document;
      for (var i = 0; i < V37_MINI_OVER.length; i++){
        var o = pd.getElementById(V37_MINI_OVER[i]); if (!o) continue;
        if (on){ if (o.style.visibility !== 'hidden'){ o.setAttribute('data-v36-vis', o.style.visibility || ''); o.style.visibility = 'hidden'; } }
        else if (o.style.visibility === 'hidden'){ o.style.visibility = o.getAttribute('data-v36-vis') || ''; o.removeAttribute('data-v36-vis'); }
      }
    } catch (e) {}
  }
