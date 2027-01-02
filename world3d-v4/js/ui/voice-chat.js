/* world3d · js/ui/chat-voice.js → js/ui/voice-chat.js — 채팅 표시·바·힌트 (chat-voice.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4ChatLogRender(){
    var el = v4Dom('v4chatlog'); if (!el) return;
    var now = Date.now(), rows = (NET.msgs || []);
    var arr = rows.filter(function(m){ var ts = Date.parse(m.created_at) || 0; return ts && (now - ts) <= 30 * 60 * 1000; }).slice(-5);
    if (!arr.length){ el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = arr.map(function(m){
      var ts = Date.parse(m.created_at) || 0, age = now - ts;
      var nm = String(m.nickname || '봉사자').slice(0, 12), tx = String(m.content || '').slice(0, 60);
      return '<div class="v4cl-line' + (age > 24 * 60 * 1000 ? ' old' : '') + '"><b>' + escAttr(nm) + '</b>' + escAttr(tx) + '</div>';
    }).join('');
  }
  /* v4.16 (35번): visualViewport height + offsetTop 으로 입력 바를 키패드 바로 위에 정확히 (11차 ②: 바·안내 글씨·토스트가 --v4kb 하나로 같이 올라간다) */
  function v4ChatViewportFix(){
    var de = document.documentElement, vv = window.visualViewport, inset = 0;
    if (V4.chatOpen && vv && vv.height) inset = Math.max(0, Math.round(window.innerHeight - (vv.height + (vv.offsetTop || 0))));
    var rot = false; try { rot = document.body.classList.contains('v4-land') || document.body.classList.contains('v4-port'); } catch (eR) {}
    var kb = inset > 40 ? (rot ? Math.round(inset * 0.5) : inset) : 0;
    if (V4BAR.kb !== kb){ V4BAR.kb = kb; de.style.setProperty('--v4kb', kb + 'px'); }
  }
  function v4BarMode(m){
    var f = v4Dom('v4bar'); if (!f) return;
    var open = (m !== 'idle'), was = V4.chatOpen;
    V4BAR.mode = m; V4.chatOpen = open; V4.kbLock = open;
    try {   // 말로 시키는 동안 음악·빗소리는 부드럽게 줄였다가, 듣기가 끝나면 다시 올린다
      if (m === 'listening'){ if (V4MIC.duck0 == null){ V4MIC.duck0 = V4SOUND.duck; v4Duck(0, 300); } }
      else if (V4MIC.duck0 != null){ v4Duck(V4MIC.duck0, 800); V4MIC.duck0 = null; }
    } catch (eDk) {}
    ['idle', 'typing', 'listening', 'pick'].forEach(function(k){ f.classList.toggle(k, k === m); });
    try { document.body.classList.toggle('v4-chat-open', open); } catch (eCb) {}
    if (open && !was) v4OvlAdd('chat');
    if (!open && was) v4OvlDrop('chat');
    try { v4ChatViewportFix(); } catch (eCv0) {}
    v4HintSync();
    if (open){ setTimeout(v4ChatViewportFix, 80); setTimeout(v4ChatViewportFix, 280); setTimeout(v4ChatViewportFix, 520); }
  }
  function v4BarType(text){   // B: 글씨 입력 — text 가 있으면 채워 넣고, 없으면 바깥을 톡 해서 닫혔을 때 쓰던 글을 되살린다
    var i = v4Dom('v4-chat-input'); if (!i) return;
    if (V4PICK.on){ v4PickOpen(text); return; }   // 아이 찾는 중이면 검색칸으로
    if (V4BAR.mode === 'listening' && V4MIC.rec) v4MicDrop(true);
    v4BarMode('typing');
    if (text !== undefined) i.value = String(text).slice(0, 120);
    else if (!i.value && V4BAR.draft) i.value = V4BAR.draft;
    V4BAR.draft = '';
    if (document.activeElement !== i){ try { i.focus({ preventScroll: true }); } catch (e) {} }
  }
  function v4BarClose(keepDraft){   // A: 평소 (듣는 중이었으면 인식도 끊는다) — keepDraft 면 쓰던 글을 기억해 뒀다가 다시 열 때 채운다
    var pick = V4PICK.on; v4PickOff();
    var i = v4Dom('v4-chat-input'), val = i ? String(i.value || '') : '';
    if (V4BAR.blurT){ clearTimeout(V4BAR.blurT); V4BAR.blurT = 0; }
    if (V4BAR.mode === 'listening') v4MicDrop(true);
    v4BarMode('idle');
    if (i){ try { i.blur(); } catch (eBl) {} i.value = ''; }
    V4BAR.draft = pick ? (V4PICK.keep || '') : (keepDraft && val.trim()) ? val : '';
  }
  function v4ChatToggle(open){
    if ((open === undefined) ? !V4.chatOpen : !!open) v4BarType(); else v4BarClose(false);
  }
  function v4BarSend(txt){   // 글로 친 말은 명령이어도 항상 채팅에 올린다 · 명령이면 실행하고 평소로 · 채팅은 보내졌을 때만 비운다 (로그아웃·너무 빠르면 글씨를 남겨 둔다)
    var spoken = !!V4MIC.voiceText && String(txt).trim() === V4MIC.voiceText; V4MIC.voiceText = '';
    if (spoken && v4VoiceParse(txt).ok){ v4BarClose(false); return v4VoiceRun(txt, true, true).ok; }   // 2027-01-02: 말한 그대로 보낸 명령 = 채팅에 안 올린다
    if (v4VoiceParse(txt).ok){
      if (NET.loggedIn && NET.user && w3dChatWait()) return false;
      v4BarClose(false); return v4VoiceRun(txt).ok;
    }
    var ok = v4VoiceRun(txt).sent;
    if (ok) v4BarClose(false);
    return ok;
  }
  function v4HasBatchim(w){ var c = String(w || '').charCodeAt(String(w || '').length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 > 0; }
  function v4HintName(call){
    var nm = '';
    for (var i = 0; i < 24; i++){
      var d = null, k = null; try { d = v4CareRandPick(); k = d && ROSTER.kennels[d.room]; } catch (e) {}
      nm = d ? v4NameSay(d.name) : ''; if (!nm) return '';
      if (V4HINT.names.indexOf(nm) >= 0) continue;
      if (i > 15 || (k && k.items && k.items.some(function(x){ return x.name === d.name; }))) break;   // 견사 앞에 나와 있어 바로 같이 나갈 수 있는 아이 먼저
    }
    V4HINT.names.push(nm); if (V4HINT.names.length > 6) V4HINT.names.shift();
    return nm + (v4HasBatchim(nm) ? '아' : '야') + (call ? '!' : ' 산책하자');
  }
  function v4Ro(w){ var c = String(w || '').charCodeAt(String(w || '').length - 1) - 0xAC00, j = c >= 0 && c < 11172 ? c % 28 : 0; return w + (j && j !== 8 ? '으로' : '로'); }   // 꼬물이방으로 · 사무실로 · 창고로
  function v4NameSay(n){ return String(n || '').replace(/\/.*$/, '').replace(/\(.*$/, '').trim(); }   // '라떼/수' → '라떼'
  function v4HintPick(){
    for (var guard = 0; guard < 40; guard++){
      if (!V4HINT.deck.length){
        V4HINT.deck = V4HINT.POOL.slice();
        for (var i = V4HINT.deck.length - 1; i > 0; i--){ var j = (Math.random() * (i + 1)) | 0, t = V4HINT.deck[i]; V4HINT.deck[i] = V4HINT.deck[j]; V4HINT.deck[j] = t; }
      }
      var raw = V4HINT.deck.pop(), tx = raw && raw !== '!' ? raw : v4HintName(raw);
      if (!tx || V4HINT.recent.indexOf(tx) >= 0) continue;   // 이름을 못 골랐거나 방금 나온 말이면 건너뛴다
      V4HINT.recent.push(tx); if (V4HINT.recent.length > 3) V4HINT.recent.shift();
      return tx;
    }
    return '산책하자';
  }
  function v4HintShow(){
    var h = v4Dom('v4hint'); if (!h || !V4.chatOpen) return;
    V4HINT.text = v4HintPick(); h.textContent = V4HINT.text; h.hidden = false;
    V4HINT.log.push({ t: Math.round(performance.now()), text: V4HINT.text }); if (V4HINT.log.length > 30) V4HINT.log.shift();
    void h.offsetWidth; h.classList.add('on');
    V4HINT.timer = setTimeout(v4HintNext, 3330 + Math.random() * 400);   // + 사라지는 0.18초 = 3.5~3.9초 간격
  }
  function v4HintNext(){
    var h = v4Dom('v4hint'); if (h) h.classList.remove('on');
    V4HINT.fade = setTimeout(v4HintShow, 180);
  }
  function v4HintSync(){   // 입력·듣기 중이면 돌리고, 평소로 돌아오면 숨긴다
    var h = v4Dom('v4hint'); if (!h) return;
    if (V4.chatOpen && !V4PICK.on){ if (!V4HINT.timer) v4HintShow(); return; }
    clearTimeout(V4HINT.timer); clearTimeout(V4HINT.fade); V4HINT.timer = 0; V4HINT.fade = 0; V4HINT.text = '';
    h.classList.remove('on'); h.hidden = true;
  }
  function v4HintTap(){   // 13차 ⑨: 자판·입력창을 먼저 닫고 실행한다
    var tx = V4HINT.text; if (!tx || !V4.chatOpen) return;
    var i = v4Dom('v4-chat-input'); if (i){ try { i.blur(); } catch (e) {} }
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    v4BarClose(false);
    try { v4ChatViewportFix(); } catch (e) {}
    v4VoiceRun(tx, true);   // 버튼처럼 누른 것이라 채팅에는 안 올린다
  }
