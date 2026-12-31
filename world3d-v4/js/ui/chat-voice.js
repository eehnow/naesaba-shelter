/* world3d · js/ui/chat-voice.js — 채팅·말로 시키기
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  /* v4.16 (35/36번): 최근 채팅 30분 로그 오버레이 — 배경 없이 연한 글씨 · 왼쪽 정렬 · 최근 5줄 */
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
  function v4Jamo(w){   // '벅스' → ㅂㅓㄱㅅㅡ
    var o = [];
    for (var i = 0; i < w.length; i++){
      var c = w.charCodeAt(i) - 0xAC00;
      if (c < 0 || c >= 11172){ o.push(w.charAt(i)); continue; }
      o.push(V4JAMO.C.charAt((c / 588) | 0), V4JAMO.V.charAt(((c % 588) / 28) | 0));
      if (c % 28) o.push(V4JAMO.T[c % 28]);
    }
    return o;
  }
  function v4JamoDist(a, b, soft){   // 자모 편집거리 · soft = 순위용: 비슷한 소리(ㅏ/ㅓ, ㅜ/ㅡ …) 0.6 · 다른 모음 0.9 · 다른 자음 1.1
    var p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++){
      var q = [i];
      for (j = 1; j <= b.length; j++){
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        if (c && soft){ c = (V4JAMO.V.indexOf(a[i - 1]) >= 0 && V4JAMO.V.indexOf(b[j - 1]) >= 0) ? 0.9 : 1.1; for (var n = 0; n < V4JAMO.NEAR.length; n++) if (V4JAMO.NEAR[n].indexOf(a[i - 1]) >= 0 && V4JAMO.NEAR[n].indexOf(b[j - 1]) >= 0){ c = 0.6; break; } }
        q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + c);
      }
      p = q;
    }
    return p[b.length];
  }
  function v4VoiceDogs(){   // 부를 수 있는 아이들 (입양·별이·외출 제외) · 명단을 못 받았으면 화면에 있는 견사 이름으로
    var on = [], off = [];
    (V4DOGS.rows || []).forEach(function(d){
      if (!d || !d.name) return;
      var gone = d.absent || !d.room || d.room === 'adopted' || d.room === 'star' || /^away-/.test(String(d.room));
      (gone ? off : on).push({ id: d.id, name: d.name, room: d.room, say: v4NameSay(d.name) });
    });
    try {
      if (!on.length) Object.keys(ROSTER.kennels || {}).forEach(function(id){ (ROSTER.kennels[id].names || []).forEach(function(nm){ on.push({ id: '', name: nm, room: id, say: v4NameSay(nm) }); }); });
      (ROSTER.npcs || []).forEach(function(n){ if (n && n.name && !on.some(function(o){ return o.name === n.name; })) on.push({ id: '', name: n.name, room: '', say: v4NameSay(n.name), exact: true }); });
      var wn = ESCORT.phase !== 'idle' && (ESCORT.guestName || (ESCORT.guest && ESCORT.guest.name));   // 12차 ⑤: 지금 같이 걷는 아이는 명단에 없어도 부를 수 있다
      if (wn && !on.some(function(o){ return o.name === wn; })) on.push({ id: '', name: wn, room: ESCORT.k ? ESCORT.k.id : '', say: v4NameSay(wn), exact: true });
    } catch (e) {}
    return { on: on, off: off };
  }
  function v4NumSay(w){   // 13차 ⑦: 숫자처럼 들리는 소리를 하나로 — '사랑투 · 사랑초 · 사랑추' → '사랑2'
    return String(w || '').replace(/쓰리|삼/g, '3').replace(/투|추|초/g, '2').replace(/원|온/g, '1');
  }
  function v4VoiceName(rest){   // 남은 말에서 아이 이름 1마리 — 정확히 같은 이름 먼저, 없으면 자모가 가장 비슷한 1등만
    var words = [], i, j;
    rest.split(/\s+/).forEach(function(w){
      if (!w || V4VC.STOP.indexOf(w) >= 0) return;
      var t = w; words.push(t);
      for (var g = 0; g < 2; g++){ var u = t.replace(V4VC.TAIL, ''); if (!u || u === t) break; t = u; if (V4VC.STOP.indexOf(t) >= 0){ if (g === 0) words.pop(); break; } words.push(t); }
    });
    if (!words.length) return null;
    var L0 = v4VoiceDogs(), all = L0.on.concat(L0.off);
    for (var pass = 0; pass < 2; pass++) for (i = 0; i < words.length; i++) for (j = 0; j < all.length; j++)   // 두 번째 바퀴: '콩이야 · 행운이랑' 처럼 조사와 같이 떨어져 나간 '이' 되살리기
      if (all[j].say === words[i] + (pass ? '이' : '') || (!pass && all[j].name === words[i])) return { dog: all[j], sim: 1, gone: j >= L0.on.length, via: 'exact' };
    for (i = 0; i < words.length; i++){   // 13차 ⑦: 숫자 발음만 다른 같은 이름
      var ws = v4NumSay(words[i]); if (ws.length < 2 || !/[0-9]/.test(ws)) continue;
      for (j = 0; j < all.length; j++) if (v4NumSay(all[j].say) === ws) return { dog: all[j], sim: 1, gone: j >= L0.on.length, via: 'norm' };
    }
    var best = null, tie = false;
    words.forEach(function(w){
      if (w.length < 2) return;
      w = v4NumSay(w);
      var a = v4Jamo(w);
      L0.on.forEach(function(o){
        var say = v4NumSay(o.say);
        if (o.exact || say.length < 2 || Math.abs(say.length - w.length) > 1 || /[0-9]/.test(say)) return;   // 숫자가 든 이름은 비슷한 소리로 맞추지 않는다 ('사랑이' ↔ '사랑2')
        var b = v4Jamo(say), d = v4JamoDist(a, b), lim = Math.min(say.length, w.length) <= 2 ? 2 : 3;
        if (d > lim) return;
        var sc = v4JamoDist(a, b, true) + d * 0.001;
        if (!best || sc < best.sc - 1e-6){ best = { dog: o, sc: sc, sim: +(1 - d / Math.max(a.length, b.length)).toFixed(2), gone: false, via: 'jamo' }; tie = false; }
        else if (Math.abs(sc - best.sc) <= 1e-6 && best.dog.say !== o.say) tie = true;
      });
    });
    return tie ? null : best;   // 1등이 둘이면 이름 없는 것으로
  }
  function v4VoiceParse(text){
    var t = String(text == null ? '' : text).replace(/[.,!?~…·"'“”‘’()\[\]:;^*]+/g, ' ').replace(/\s+/g, ' ').trim();
    var no = { ok: false, kind: '', dogId: '', name: '', sim: 0, via: '' }; if (!t || V4VC.NEG.test(t)) return no;
    function hit(kind, n){ return { ok: true, kind: kind, dogId: n ? n.dog.id : '', name: n ? n.dog.name : '', sim: n ? n.sim : 0, via: n ? n.via : '', room: n ? n.dog.room : '', gone: !!(n && n.gone), place: kind === 'farm' && /텃밭/.test(t) && !/농사/.test(t) ? 'garden' : '' }; }
    if (V4VC.INFO.test(t)){   // 13차 ⑥: {이름} 정보 보기 — 이름이 없거나 '내 정보' 면 명령이 아니다
      var q = t.replace(V4VC.INFO, ' ').replace(/\s+/g, ' ').trim(); if (!q || /^(?:내|나|나의|제)$/.test(q)) return no;
      var f = v4VcInfoFind(q), hi = hit('info', f && f.n);
      if (f && !f.n){ hi.name = f.label; hi.sim = f.sim; hi.via = f.via; }
      hi.gone = false; hi.info = f; hi.say = q;
      return hi;
    }
    if (V4VC.WALK.test(t)) return hit('walk', v4VoiceName(t.replace(V4VC.WALK, ' ')));
    if (/산책$/.test(t) && t.length <= 8){   // '산책' · '벅스 산책'
      var n0 = v4VoiceName(t.replace(/산책$/, ' '));
      if (n0 || t === '산책') return hit('walk', n0);
    }
    function dogHit(kind){   // 13차 ⑤: 아이에게 시키는 말이면 이름도 같이
      var n = V4VC.DOGCMD.test(kind) ? v4VoiceName(t.replace(V4VC.DOGREST, ' ')) : null;
      return hit(kind, n && n.sim >= 0.6 ? n : null);
    }
    for (var i = 0; i < V4VC.CMD.length; i++) if (V4VC.CMD[i][1].test(t)) return dogHit(V4VC.CMD[i][0]);
    if (!/닫|꺼|끄/.test(t)) for (i = 0; i < V4VC.CMD.length; i++) if (V4VC.CMD[i][2] && t.length <= 6 && V4VC.CMD[i][2].test(t)) return dogHit(V4VC.CMD[i][0]);
    /* 12차 ⑤: {이름} 집으로 · {이름} 보러 · {장소}로 — 장소 이름이 섞여 있으면 아이 이름은 정확히 같을 때만 */
    var pl = v4VoicePlace(t), nm = null;
    function who(re){ var n = re.test(t) ? v4VoiceName(t.replace(re, ' ')) : null; return n && (n.sim >= 1 || (!pl && n.sim >= 0.6)) ? n : null; }
    if (!/산책/.test(t) && (nm = who(V4VC.HOME))) return hit('gohome', nm);
    if ((nm = who(V4VC.VISIT))) return hit('visit', nm);
    if (pl){ var h = hit('place'); h.place = pl.id; h.label = pl.label; return h; }
    if ((nm = v4VcCall(t))) return hit('call', nm);
    var fz = v4VcActFuzzy(t);   // 14차: 행동 말이 조금 틀리게 들렸거나 초성만 쳤을 때
    if (fz){ var hf = hit(fz.kind, null); hf.heard = fz.word; hf.sim = fz.sim; hf.via = fz.via; return hf; }
    return no;
  }
  /* 12-30: 이름만 부르기 — '벅스야' · '벅스 어디 있어' · '벅스 안녕'. 다른 말이 섞이면 그냥 채팅.
     이름이 정확할 때만, 조금 다르게 들렸으면 '~야/아' 로 끝난 한마디일 때만 */
  function v4VcCall(t){
    var c = t.replace(/(?:^|\s)(?:어디\s*(?:있|갔)\S*|거기\s*있\S*|이리\s*와\S*|일로\s*와\S*|나\s*왔\S*|안녕\S*|잘\s*있었\S*|뭐\s*(?:해|하니|하고\s*있\S*))/g, ' ').trim(); if (!c || c.length > 10) return null;
    var n = v4VoiceName(c); if (!n) return null;
    var k = c.replace(/\s+/g, ''), v = k.replace(/(?:이야|야|아|님)$/, ''), s = n.dog.say.replace(/\s+/g, '');
    if (n.via === 'jamo') return !/\s/.test(c) && /[아야]$/.test(k) && n.sim >= 0.75 ? n : null;
    return [k, v, v4NumSay(k), v4NumSay(v), v + '이'].indexOf(n.via === 'norm' ? v4NumSay(s) : s) >= 0 ? n : null;
  }
  function v4Cho(w){   // '물주기' → 'ㅁㅈㄱ'
    var o = '';
    for (var i = 0; i < w.length; i++){ var c = w.charCodeAt(i) - 0xAC00; o += (c >= 0 && c < 11172) ? V4JAMO.C.charAt((c / 588) | 0) : w.charAt(i); }
    return o;
  }
  function v4VcActFuzzy(t){
    var key = String(t || '').replace(/\s+/g, '').replace(/(?:요|좀|빨리|얼른)+$/, '');
    if (key.length < 2 || key.length > 7) return null;
    var i, j, w, hit = null, tie = false;
    if (/^[ㄱ-ㅎ]+$/.test(key)){   // 초성만: 'ㅁㅈㄱ' · 'ㅅㅎ' — 딱 하나의 행동에만 맞을 때
      for (i = 0; i < V4VCACT.length; i++) for (j = 0; j < V4VCACT[i][2].length; j++){
        if (v4Cho(V4VCACT[i][2][j]) !== key) continue;
        if (hit && hit.kind !== V4VCACT[i][0]) tie = true;
        if (!hit) hit = { kind: V4VCACT[i][0], word: V4VCACT[i][1], sim: 1, via: 'cho' };
      }
      return tie ? null : hit;
    }
    if (/[ㄱ-ㅎㅏ-ㅣ]/.test(key)) return null;
    var nm = v4VoiceName(t), nk = function(x){ x = String(x || '').replace(/\s+/g, ''); return x.replace(V4VC.TAIL, '') || x; };
    if (nm && nm.sim >= 1 && nk(key) === nk(nm.dog.say || nm.dog.name)) return null;   // 아이 이름만 부른 거면 행동이 아니다
    var a = v4Jamo(key), c0 = v4Cho(key).charAt(0), tops = [];
    for (i = 0; i < V4VCACT.length; i++){
      var top = 0;
      for (j = 0; j < V4VCACT[i][2].length; j++){
        w = V4VCACT[i][2][j];
        if (v4Cho(w).charAt(0) !== c0) continue;   // 첫소리가 다르면 다른 말
        var b = v4Jamo(w), s = 1 - v4JamoDist(a, b, true) / Math.max(a.length, b.length);
        if (s > top) top = s;
      }
      tops.push({ kind: V4VCACT[i][0], word: V4VCACT[i][1], sim: +top.toFixed(2), via: 'actjamo' });
    }
    tops.sort(function(x, y){ return y.sim - x.sim; });
    if (tops[0].sim < 0.75 || tops[1].sim >= tops[0].sim - 0.05) return null;   // 두 행동이 비슷하게 가까우면 하지 않는다
    return tops[0];
  }
  function v4VoicePlace(t){   // 12차 ⑤: 장소 이름만 짧게 말했거나, 장소 + 가자 · 이동 · 구경 …
    for (var i = 0; i < V4VC.PLACE.length; i++){
      var p = V4VC.PLACE[i];
      if (new RegExp('^(?:' + p[2] + ')(?:\\s*안)?$').test(t) || new RegExp('(?:' + p[2] + ')' + V4VC.PGO).test(t)) return { id: p[0], label: p[1] };
    }
    return null;
  }
  function v4NearestOf(list){
    var H = S.human && S.human.root.position, best = null, bd = 1e9; if (!H) return null;
    list.forEach(function(o){ var d = Math.hypot(o.x - H.x, o.z - H.z); if (d < bd){ bd = d; best = o; } });
    return best;
  }
  function v4ToastDropTips(){   // 지나가다 뜬 '○○ · 피드 보기 ›' 같은 안내는 비켜 준다 (보상·진행 안내는 그대로)
    var mine = /^(?:v52in:|v52go:|vcgo:|vcvol$|vcnone$|vcgone$|vcnogo$|vcfound$|vcdog$|vctreat$)/;   // 12차 ⑤: 바로 앞 명령·방 안내는 새 명령 안내가 덮는다
    V4TQ.list = V4TQ.list.filter(function(q){ return (!q.fn || q.key.indexOf('dragdonor:') === 0) && !mine.test(q.key); });
    if (mine.test(V4.toastKey)) v4ToastOff();
    var t = v4Dom('v4toast'); if (t && t.__fn && V4.toastKey.indexOf('dragdonor:') !== 0) v4HideToast();
  }
  function v4ToastDropCare(){   // 같은 산책의 대기열·통로 안내는 새 산책 안내가 덮는다
    var old = function(key, text){ return key.indexOf('careadd:') === 0 || /견사 안쪽 통로로|데리러 .*들어가는 중/.test(text); }, t = v4Dom('v4toast');
    V4TQ.list = V4TQ.list.filter(function(q){ return !old(q.key, q.text); });
    if (V4.toastKey && old(V4.toastKey, t ? t.textContent : '')) v4ToastOff();
  }
  function v4ToastFirst(text, ms, key){   // 방금 시킨 일의 안내를 대기열 맨 앞에
    v4ToastDropCare();
    if (V4.toastKey) V4TQ.list.unshift({ text: text, fn: null, ms: ms, key: key, ng: false }); else v4Toast(text, null, ms, key);
  }
  function v4VcGo(fn, text){   // 기존 이동 함수를 부르고, 그 함수가 띄운 안내 자리에 이 문구를 보여 준다
    var k0 = V4.toastKey, q0 = V4TQ.list.slice(), ok = !!fn(), fresh = V4.toastKey && V4.toastKey !== k0;
    if (!ok){ if (!fresh && V4TQ.list.length <= q0.length) v4Toast('지금은 갈 수 없는 자리예요', null, 2000, 'vcnogo'); return false; }
    V4TQ.list = V4TQ.list.filter(function(q){ return q0.indexOf(q) >= 0; });
    if (fresh) v4ToastOff();
    v4ToastFirst(text, 2400, 'vcgo:' + text);
    return true;
  }
  function v4VcWalkTo(x, z){   // A* 로 닿는 가장 가까운 자리까지
    if (!S.human) return false;
    v4EscortCancelEarly('place');   // 14차 ①
    if (NAV.ready && !navReachable(x, z)){ var g = v4InFence(x, z) ? v4FenceNearest(x, z, 140) : null, i = g ? -1 : navNearestFree(x, z, 140, true); if (g || i >= 0){ g = g || navCellXZ(i); x = g.x; z = g.z; } }
    return !!startTapWalk(x, z);
  }
  function v4VcRoom(id){   // 방 4곳: 문으로 들어가기 · 산책 중이면 산책을 끊지 않고 같이 들렀다 온다
    var rm = V52.rooms[id]; if (!rm) return false;
    v4EscortCancelEarly('room');   // 14차 ①
    if (S.strolling) return !!gotoKennelDog({ cell: id });
    if (!V52.active || V52.active === id) return v52GoEnter(id);
    if (v4HardBusy() || !startTapWalk(rm.inSpot.x, rm.inSpot.z)) return false;   // 다른 방 안에서 출발
    V52.wantRoom = id; return true;
  }
  function v4VcCorridor(cellId){   // 견사 안 통로 가운데
    var c = L.cells.filter(function(q){ return q.id === cellId; })[0]; if (!c) return false;
    var x = wx(c.center[0]), z = v49CorrZ(x);
    v4EscortCancelEarly('place');   // 14차 ①
    return (S.strolling || v4EscortActive()) ? v4VcWalkTo(x, z) : !!startTapWalk(x, z);
  }
  function v4VcNearCell(ids){
    var c = v4NearestOf(L.cells.filter(function(q){ return ids.indexOf(q.id) >= 0; }).map(function(q){ return { id: q.id, x: wx(q.center[0]), z: wz(q.center[1]) }; }));
    return c ? c.id : '';
  }
  function v4VcPlace(id){
    if (V52.rooms[id]) return v4VcRoom(id);
    if (id === 'left' || id === 'right') return v4VcCorridor(id === 'left' ? 'L-C' : 'R-C');
    if (id === 'big' || id === 'ken') return v4VcCorridor(v4VcNearCell(['L-C', 'R-C']));
    if (id === 'ext' || id === 'small') return !!gotoKennelDog({ cell: v4VcNearCell(id === 'ext' ? ['2-1', '2-2', '3-1', '3-2', '3-3'] : ['gani', 'gani2']) });
    if (id === 'yard') return !!gotoKennelDog({ cell: 'yard' });
    if (id === 'road'){ var ps = []; V4ROUTE.ways.gate.forEach(function(w){ w.p.forEach(function(q){ if (navReachable(q[0], q[1])) ps.push({ x: q[0], z: q[1] }); }); }); var r = v4NearestOf(ps); return !!r && v4VcWalkTo(r.x, r.z); }
    if (id === 'shed'){   // 파란 창고 회색 문 앞
      var sh = v4ShedInfo(); return !!sh && v4VcWalkTo(sh.x + sh.ox * 0.35, sh.z + sh.oz * 0.35);
    }
    var sl = v4NearestOf((P2.slots || []).filter(function(q){ return q.bed && (id === 'garden' || q.bed.garden === 'F'); })); if (!sl) return false;   // 텃밭 · 화단
    var sp = v4NearestPlotStand(sl); return v4VcWalkTo(sp.x, sp.z);
  }
  function v4VcPlaceGo(id, label){ v4EscortCancelEarly('place'); v4GardenRunStop(); return v4VcGo(function(){ return v4VcPlace(id); }, v4Ro(label) + ' 가요'); }
  function v4VcVisit(r, text){   // 아이가 사는 곳으로
    v4EscortCancelEarly('visit');   // 14차 ①
    if (v4WalkActive() || v4HardBusy()){ v4WalkToggle(); return false; }   // 기존 '산책 중이에요' · '다른 동작 중' 안내
    v4GardenRunStop();
    var k = ROSTER.kennels && ROSTER.kennels[r.room], rm = V52.rooms[r.room];
    return v4VcGo(function(){
      if (k){ v49WalkToKennel(k); v35PickKennel(k); return true; }
      if (rm && V52.active === r.room){ var it = (V52.dogs[r.room] || []).filter(function(q){ return q.name === r.name; })[0]; return it ? v4VcWalkTo(it.root.position.x, it.root.position.z + 0.3) : true; }
      return rm ? v4VcRoom(r.room) : v4WalkToDog({ name: r.name, room: r.room });
    }, text);
  }
  function v4VcRoomName(room){ return (ROSTER.kennels && ROSTER.kennels[room]) ? '견사' : (V4_ROOM_LABEL[room] || V4_ROOM_SUB[room] || '운동장'); }
  function v4VcHome(r){   // 지금 같이 걷는 아이면 데려다주기 · 아니면 그 아이 집으로 보러 가기
    v4EscortCancelEarly('gohome');   // 14차 ①: 만나기 전이면 산책을 접는다 (아이는 이미 집)
    var on = [ESCORT.guestName, ESCORT.guest && ESCORT.guest.name, S.strollGuest && S.strollGuest.name, S.edgeDog && S.edgeDog.name].indexOf(r.name) >= 0;
    if (on && v4WalkActive()){
      if (ESCORT.phase === 'back' || ESCORT.phase === 'in'){ v4Toast(v4NameSay(r.name) + ' 집에 데려다주는 중이에요', null, 2200, 'vchome'); return true; }
      if (ESCORT.phase === 'idle'){ stopStroll(); return true; }
      return v35EscortReturn();
    }
    return v4VcVisit(r, '이미 ' + v4VcRoomName(r.room) + '에 있어요 — 보러 갈게요!');
  }
  function v4VcSheet(kind){
    if ((kind === 'attend' || kind === 'lottery') && !v4Dom('v4lottery')){   // 복권 · 출석 시트는 v4.20 (79번)에서 화면에서 뺐다 — 되살리지 않고 알려만 준다
      v4Toast((kind === 'attend' ? '출석 달력은' : '복권은') + ' 지금 쉬고 있어요', null, 2200, 'vcnone'); return false;
    }
    if (V4.chatOpen) v4BarClose(false);
    if (kind === 'wardrobe') v4OpenWardrobe(); else if (kind === 'shop') v4OpenShop(); else if (kind === 'codex') v4OpenCodex();
    else if (kind === 'roster') v4OpenRoster(); else v4LotteryOpen(kind === 'attend' ? 'cal' : 'pocket');
    return true;
  }
  function v4VcKey(s){ return String(s || '').replace(/\s+/g, ''); }
  function v4VcCatalog(){   // 도감에 있는 것들 [종류, 번호, 이름, 도감 탭]
    var out = Object.keys(PLANT_LABEL).map(function(k){ return { t: 'plant', id: k, label: PLANT_LABEL[k], tab: 'plant' }; });
    (NET.catalog || []).forEach(function(c){ if (c && c.name && !v4ItemHidden(c)) out.push({ t: 'item', id: String(c.id), label: String(c.name), tab: (c.kind === 'dog' || c.kind === 'cat') ? 'pet' : c.kind === 'petitem' ? 'acc' : 'cloth' }); });
    v4CdxOutfits().forEach(function(g){ out.push({ t: 'item', id: g.rep.id, label: g.rep.name, tab: 'cloth' }); });   // 의상 24벌은 상점 목록이 아니라 기본 옷장에 있다
    return out;
  }
  function v4VcInfoFind(q){   // 말 전체가 같은 이름 → 아이 이름이 정확 → 발음이 가장 비슷한 것
    var base = v4VcKey(q.split(' ').filter(function(w){ return V4VC.STOP.indexOf(w) < 0; }).join('')) || v4VcKey(q), cut = base.replace(V4VC.TAIL, '') || base;
    var n = v4VoiceName(q), list = v4VcCatalog(), i, c, best = null;
    if (n && n.via === 'exact' && (v4VcKey(n.dog.say) === base || v4VcKey(n.dog.say) === cut)) return { t: 'dog', n: n };
    for (i = 0; i < list.length; i++){ c = v4VcKey(list[i].label); if (c === base || c === cut){ best = list[i]; best.sim = 1; best.via = 'exact'; return best; } }
    if (n && n.sim >= 1) return { t: 'dog', n: n };
    for (i = 0; i < list.length; i++){ c = v4VcKey(list[i].label); if (v4NumSay(c) === v4NumSay(base) || v4NumSay(c) === v4NumSay(cut)){ best = list[i]; best.sim = 1; best.via = 'norm'; return best; } }
    var a = v4Jamo(v4NumSay(cut));
    list.forEach(function(x){ var b = v4Jamo(v4NumSay(v4VcKey(x.label))), s = 1 - v4JamoDist(a, b) / Math.max(a.length, b.length); if (s >= 0.7 && (!best || s > best.sim)){ best = x; best.sim = +s.toFixed(2); best.via = 'jamo'; } });
    if (n && n.sim >= 0.6 && (!best || n.sim >= best.sim)) return { t: 'dog', n: n };
    return best;
  }
  function v4VcInfo(r){
    var f = r.info, nm;
    if (!f){ v4Toast(r.say + ' 정보를 못 찾았어요', null, 2200, 'vcnone'); return false; }
    if (V4.chatOpen) v4BarClose(false);
    if (f.t === 'dog'){
      nm = v4NameSay(r.name);
      var go = function(){ v4FeedOpenByName(r.name); v4ToastOver(nm + ' 정보를 열었어요', 1800, 'vcinfo'); };
      if (V4DOGS.rows && V4DOGS.rows.length) go(); else v4DogsLoad(true).then(go, go);
      return true;
    }
    if (v4FeedIsOpen()) v4FeedClose();
    V4CODEX.tab = f.tab; V4CODEX.hit = ''; v4OpenCodex(0);
    var card = null;
    [].forEach.call(document.querySelectorAll('#codex-body [data-plant], #codex-body [data-codex]'), function(el){ if (!card && (el.getAttribute('data-plant') === f.id || el.getAttribute('data-codex') === f.id)) card = el.closest('.v4-card') || el; });
    if (!card){
      v4ToastOver(f.t === 'plant' ? f.label + (v4HasBatchim(f.label) ? '은' : '는') + ' 아직 못 만난 식물이에요' : f.label + ' 정보를 못 찾았어요', 2200, 'vcinfo');
      return f.t === 'plant';
    }
    V4CODEX.hit = f.id; card.classList.add('v4-cdx-hit');
    setTimeout(function(){ try { card.scrollIntoView({ block: 'center' }); } catch (e) {} }, 260);   // 시트가 다 올라온 뒤
    setTimeout(function(){ card.classList.remove('v4-cdx-hit'); }, 2800);
    v4ToastOver(f.label + ' 정보를 열었어요', 1800, 'vcinfo');
    return true;
  }
  function v4VcDogFor(name){   // 이름 → 운동장 아이·지금 산책 손님·보이는 견사 아이 · 없으면 가장 가까운 아이 (방 안이면 그 방 아이들)
    var g = ESCORT.guest, list = (V52.active ? (V52.dogs[V52.active] || []) : (ROSTER.npcs || [])).concat(g ? [g] : []);
    function here(d){ return !!(d && d.root && d.root.parent && d.root.visible !== false); }
    if (name){
      var pool = list.concat(V52.active ? [] : (ROSTER.dogs || []).filter(function(d){ return !d.room52; }));
      for (var i = 0; i < pool.length; i++) if (pool[i].name === name && here(pool[i])) return pool[i];
    }
    var o = v4NearestOf(list.filter(here).map(function(d){ return { d: d, x: d.root.position.x, z: d.root.position.z }; }));
    return o ? o.d : null;
  }
  function v4ReactSeq(d, seq){   // 리액션을 차례로 (v4ReactPlay 는 한 아이에 한 번에 1개) — 새로 시키면 앞의 것은 그만
    var tk = d._v4seq = {}, at = performance.now(), sum = 0;
    seq.forEach(function(q){
      if (!sum) v4ReactPlay(d, q[0], q[1]);
      else P2.timers.push({ t: at + sum, fn: function(){ if (d._v4seq === tk && d.root && d.root.parent) v4ReactPlay(d, q[0], q[1]); } });
      sum += q[1] * 1000 + 40;
    });
    if (d.npc){ d.tgt = null; d.waitU = Math.max(d.waitU || 0, sum); }   // 반응하는 동안 제자리
  }
  function v4NpcTrick(d, name, hold){   // 전용 동작 클립이 있는 아이 — 끝나면 대기 동작으로 되돌린다
    if (!playDogTrick(d, name)) return false;
    var act = d.current, tk = d.trick, ms = tk.until - performance.now() + (hold || 0);
    if (d.cur && d.cur !== act) d.cur.fadeOut(0.22);
    d.tgt = null; d.waitU = Math.max(d.waitU || 0, ms + 400);
    P2.timers.push({ t: performance.now() + ms, fn: function(){
      if (d.trick !== tk) return;
      d.trick = null; d.current = null; act.fadeOut(0.25);
      if (d.cur) d.cur.reset().fadeIn(0.25).play();
    } });
    return true;
  }
  function v4NpcTrickStop(d){   // 하던 재주를 접고 바로 대기로 (타이머는 표가 달라 스스로 빠진다)
    var a = d.current; d.trick = null; d.current = null; if (a) a.fadeOut(0.25);
    if (d.cur) d.cur.reset().fadeIn(0.25).play();
  }
  function v4TreatYum(d){   // 간식을 먹은 아이의 말과 동작
    if (!window.V4BOND || !V4BOND.react(d, 'treat')) v4ReactSeq(d, [['hop', 0.9], ['wag', 1.6]]);
    showBubble(d === ESCORT.guest ? 'guest' : d.key, window.V4BOND ? V4BOND.line(d, 'treat') : '냠냠! 고마워요', 2400, 'happy bond'); try { v37BarkFor(d); } catch (eB) {}
  }
  function v4TreatDog(d){   // 다가갈 수 없는 아이: 표시만 — 동전·DB·가방 변화 없음
    var nm = v4NameSay(d.name) || '아이';
    v4ReactSeq(d, [['hop', 0.9]]);
    showBubble(d.key, '냠냠! 고마워요', 1700, 'happy'); v37BarkFor(d);
    v4Toast(nm + '에게 간식 줬어요', null, 2000, 'vctreat');
    return true;
  }
  function v4VcDogDo(r){
    var d = v4VcDogFor(r.name); if (!d){ v4Toast('근처에 아이가 없어요', null, 2000, 'vcnone'); return false; }
    var nm = v4NameSay(d.name) || '아이', ga = nm + (v4HasBatchim(nm) ? '이' : '가');
    if (r.kind === 'pet'){ v4GardenRunStop(); v4TapDog(d); return true; }
    if (r.kind === 'treat'){ v4GardenRunStop(); if (!v4EscortMate(d)) v4EscortCancelEarly('treat'); return v4PetGo(d, 'treat') || v4TreatDog(d); }
    if (r.kind === 'sit'){
      if (d === ESCORT.guest || !v4NpcTrick(d, 'Sit', 1200)) v4ReactSeq(d, [['squat', 1.5]]);
      showBubble(d.key, '앉았어요!', 1600, 'happy'); v4Toast(nm + ' 앉아!', null, 2000, 'vcdog');
      return true;
    }
    var happy = r.kind === 'runhappy';
    v4ReactSeq(d, happy ? [['spin', 1.4], ['hop', 0.9], ['wag', 1.6]] : [['pounce', 1.1], ['hop', 0.9]]);
    v37BarkFor(d);
    showBubble(d.key, happy ? '신나게 달려 볼까요!' : '달려 달려!', 1600, 'happy');
    v4Toast(ga + (happy ? ' 신나게 달려요!' : ' 달려요!'), null, 2000, 'vcdog');
    return true;
  }
  function v4VoiceAct(r){   // 알아들은 명령 실행 — 이미 있는 기능만 부른다
    var busyWalk = v4WalkActive() || v4HardBusy(), ok = false;
    if (r.gone){ v4Toast(v4NameSay(r.name) + (v4HasBatchim(v4NameSay(r.name)) ? '은' : '는') + ' 지금 보호소에 없어요', null, 2400, 'vcgone'); return false; }
    if (V4VC.DOGCMD.test(r.kind)) return v4VcDogDo(r);
    if (r.kind === 'call') return !!window.V4BOND && V4BOND.call(r);
    if (r.kind === 'info') return v4VcInfo(r);
    if (r.kind === 'visit') return v4VcVisit(r, v4NameSay(r.name) + ' 보러 가는 중...');
    if (r.kind === 'gohome') return v4VcHome(r);
    if (r.kind === 'place') return v4VcPlaceGo(r.place, r.label);
    if (r.kind === 'gift'){ if (v4GiftTap()) return true; v4Toast('지금은 받을 선물이 없어요', null, 2000, 'vcnone'); return false; }
    if (r.kind === 'volup' || r.kind === 'voldown'){ v4Toast('볼륨 ' + Math.round(setBgmVol((P2.bgm.vol || 0) + (r.kind === 'volup' ? 0.15 : -0.15)) * 100) + '%', null, 1800, 'vcvol'); return true; }
    if (/^(?:wardrobe|shop|codex|attend|lottery|roster)$/.test(r.kind)) return v4VcSheet(r.kind);
    if (r.kind === 'walk'){
      if (busyWalk) return v4WalkToggle();   // 산책 중·바쁨 안내는 기존 문구 그대로
      v4GardenRunStop();
      if (r.name){
        ok = v4CareEscort({ id: '', dogId: r.dogId, name: r.name, room: r.room }); v4SyncWalkBtn();
        var gn = ok && ESCORT.phase && ESCORT.phase !== 'idle' ? ESCORT.guestName : '';   // 견사 앞에 나와 있지 않은 아이면 기존 규칙대로 같은 방 아이가 나온다 — 누구인지 알려 준다
        if (gn && gn !== r.name) v4ToastFirst(v4NameSay(r.name) + ' 대신 같은 방 ' + v4NameSay(gn) + (v4HasBatchim(v4NameSay(gn)) ? '이랑' : '랑') + ' 나가요', 3000, 'vcwalk');
        return ok;
      }
      ok = v4CareRandomWalk(); v4SyncWalkBtn();
      if (ok){ var nm = v4NameSay(ESCORT.guestName || v4CareWalkingName() || '아이'); v4ToastFirst('오래 못 나간 ' + nm + (v4HasBatchim(nm) ? '이랑' : '랑') + ' 산책 출발!', 3200, 'vcwalk'); }
      return ok;
    }
    if (r.kind === 'poop'){
      return v4PoopGo();
    }
    if (r.kind === 'weed'){
      var w = v4NearestOf(v4WeedAuto());
      if (!w){ v4Toast('뽑을 잡초가 없어요', null, 2000, 'vcnone'); return false; }
      if (S.strolling) v4StrollDetourGo('weed', w, w.x, w.z); else v37TapWeed(w);   // 12차 ⑤: 산책 중이면 같이 가서 뽑고 다시 산책
      return true;
    }
    if (r.kind === 'farm' && r.place && v4Seeds() <= 0) return v4VcPlaceGo(r.place, '텃밭');   // 12차 ⑤: '텃밭 가자' 인데 할 농사가 없으면 가기만
    if (r.kind === 'plant') return v4GardenGo('plant');
    if (r.kind === 'water' || r.kind === 'harvest') return v4GardenGo(r.kind);   // 14차: 가까운 칸부터 이어서
    if (r.kind === 'mouse'){
      var mo = v4NearestOf((V37CRIT.mice || []).filter(function(m){ return m && m.alive; }));
      if (!mo){ v4Toast('지금은 들쥐가 없어요', null, 2000, 'vcnone'); return false; }
      if (v4HardBusy()){ v4Toast('지금은 다른 동작 중이에요 — 잠시 뒤 다시 말해 주세요', null, 1800, 'vcbusy'); return false; }
      v4GardenRunStop(); v37TapMouse(mo); return true;
    }
    if (r.kind === 'farm') return v4GardenAuto();   // [씨앗] 버튼과 같다
    if (r.kind === 'office' || r.kind === 'cat'){
      ok = gotoKennelDog({ cell: r.kind });
      if (ok) v4Toast(r.kind === 'cat' ? '묘사로 가요' : '사무실로 가요', null, 2200, 'msg:기다리는 아이 견사 쪽으로 이동할게요');   // 기존 견사용 문구 자리를 바꿔 쓴다
      return ok;
    }
    if (r.kind === 'bgmoff' || r.kind === 'bgmon'){
      var want = r.kind === 'bgmon';
      if (!!P2.bgm.on === want){ v4Toast(want ? '이미 노래가 켜져 있어요' : '이미 노래가 꺼져 있어요', null, 2000, 'vcbgm'); return true; }
      setBgm(want); try { v4SyncBgmPill(); } catch (eB) {} return true;
    }
    if (r.kind === 'map'){ if (V4.chatOpen) v4BarClose(false); v4Open2D(); return true; }
    return false;
  }
  function v4VcFound(r){   // 13차 ⑦: 말이 조금 달랐는데 이름을 알아들었으면 누구로 들었는지 알려 준다
    if (r.heard) return r.heard + (v4HasBatchim(r.heard) ? '으로' : '로') + ' 알아들었어요';   // 14차: 행동 말
    if (!r.name || (r.via !== 'norm' && r.via !== 'jamo')) return '';
    var nm = v4NameSay(r.name); return nm + (v4HasBatchim(nm) ? '을' : '를') + ' 찾았어요';
  }
  /* 명령이면 바로 실행 · 아니면 채팅만. 글로 친 말은 로그인했으면 항상 채팅에도 올린다.
     quiet = 목소리·추천 말: 채팅에 올리지 않는다 — 명령은 내 화면에만 잠깐 말풍선, 명령이 아니면 입력칸에 넣어 직접 [↑] 로 보내게 한다 */
  /* 말로만: '아니야 · 아냐 · 취소' = 방금 말로 시킨 일 그만두기 (글로 친 채팅에는 적용하지 않는다) */
  function v4VcIsCancel(t){
    t = String(t || '').replace(/[.,!?~…]+/g, ' ').replace(/\s+/g, ' ').trim();
    return /^(?:(?:아니(?:야|요|에요)?|아냐|취소(?:해|해\s*줘)?|그만(?:해|해\s*줘|둬)?|멈춰(?:\s*줘)?|스톱)(?:\s+|$))+$/.test(t);
  }
  function v4VcCancel(){
    var last = V4VCLAST.at && performance.now() - V4VCLAST.at < 180000 ? V4VCLAST : null, did = false;
    v4ActHide();
    if (V4GDRUN.act || V4GDRUN.go){ v4GardenRunStop(); did = true; }
    ['pendingPlot', 'pendingWeed', 'pendingMouse', 'pendingGift', 'pendingPoop', 'pendingPropAct', 'pendingPlotLook'].forEach(function(k){ if (S[k]){ S[k] = null; did = true; } });
    if (V52.wantRoom){ V52.wantRoom = null; did = true; }
    if (V4PET.cur){ v4PetEnd(true); did = true; }
    if (MOVE_ON && v4WorkCancel()) did = true;
    if (last && last.kind === 'walk' && !last.walking){   // 방금 말로 시작한 산책만 그만둔다 (전부터 걷던 산책은 그대로)
      if (v4EscortCancelEarly('voice')) did = true; else if (S.strolling){ stopStroll(); did = true; }
    } else if (V4DETOUR.active){ if (V4DETOUR.phase === 'work') v4DetourCancelWork(); v4DetourResume(); did = true; }
    else if (S.tapActive && !S.strolling && !v4EscortActive()){
      S.tapActive = false; S.tapTarget = null; S.tapRoute = null; S.tapGoal = null; S.stuck = null; S.escape = null; S.unstuck = null; S.blockT = 0; S.tapHumanSpd = 0;
      if (MOVE_ON){ try { Movement.clearHuman(); } catch (eMv) {} }
      S.mode = 'Idle'; applyMode(); updateUI(); did = true;
    }
    if (last){
      if (last.kind === 'bgmoff' && !P2.bgm.on){ setBgm(true); try { v4SyncBgmPill(); } catch (e1) {} did = true; }
      else if (last.kind === 'bgmon' && P2.bgm.on){ setBgm(false); try { v4SyncBgmPill(); } catch (e2) {} did = true; }
      else if (last.kind === 'volup' || last.kind === 'voldown'){ setBgmVol(last.vol); did = true; }
      else if (last.kind === 'map'){ try { v4Close2D(); did = true; } catch (e3) {} }
    }
    V4VCLAST.at = 0;
    v4ToastNow(did ? '취소했어요' : '취소할 일이 없어요', null, 1800, 'vccancel');
    return did;
  }
  /* 'ㅎ'이 잘 안 들려서 생기는 헷갈림: '순희'라고 말해도 '순이'로 들린다 → 둘 다 있으면 누구인지 물어본다 */
  function v4VcTwins(name){
    var key = function(n){ return String(n || '').replace(/[희히]/g, '이'); }, k = key(name), seen = {}, out = [];
    v4VoiceDogs().on.forEach(function(d){ if (key(d.say) === k && !seen[d.name]){ seen[d.name] = 1; out.push(d); } });
    return out;
  }
  function v4VcAskTwin(r, list){
    v4ActShow(list.map(function(d){ return d.name; }).join(' · ') + ' 중 누구예요?', list.map(function(d){
      return [d.name, function(){ var c = {}, q; for (q in r) c[q] = r[q]; c.name = d.name; c.dogId = d.id; c.room = d.room; c.gone = false; V4VCLAST = { kind: c.kind, at: performance.now(), walking: v4WalkActive(), vol: P2.bgm.vol }; try { v4VoiceAct(c); } catch (e) {} }];
    }), 12000);
  }
  function v4VoiceRun(text, quiet, heard){
    var txt = String(text == null ? '' : text).trim().slice(0, 120), r = v4VoiceParse(txt), o = { ok: r.ok, kind: r.kind, dogId: r.dogId, name: r.name, sim: r.sim, via: r.via || '', done: false, sent: false };
    if (!txt) return o;
    if (heard && v4VcIsCancel(txt)){ try { showBubble('human', txt.slice(0, 40), 1500); } catch (eCb) {} o.ok = true; o.kind = 'cancel'; o.done = v4VcCancel(); return o; }
    if (r.ok){
      try { v4ToastDropTips(); } catch (e0) {}
      if (quiet){ try { showBubble('human', txt.slice(0, 40), 1500); } catch (eQb) {} }
      var fd = v4VcFound(r), map = fd && window.Map2dLive && Map2dLive.isOpen();
      if (fd){ if (r.kind === 'info') v4ToastOver(fd, 1500, 'vcfound'); else if (!map) v4ToastFirst(fd, 1500, 'vcfound'); }
      var tw = heard && r.name && !/희|히/.test(r.name) ? v4VcTwins(r.name) : [];
      if (tw.length > 1){ try { v4VcAskTwin(r, tw); } catch (eTw) {} return o; }
      V4VCLAST = { kind: r.kind, at: performance.now(), walking: v4WalkActive(), vol: P2.bgm.vol };
      try { o.done = !!v4VoiceAct(r); } catch (e) {}
      if (map && r.kind !== 'info'){ var mt = Map2dLive.probe().toast; v4Toast(fd + (mt ? ' · ' + mt : ''), null, 2600, 'vcfound'); }   // 2D 안내는 한 번에 한 줄이라 합쳐서
      if (!quiet && NET.loggedIn && NET.user){ try { o.sent = !!w3dChatSend(txt); } catch (e2) {} }   // 비로그인이면 행동만
    } else if (quiet) v4BarType(txt);
    else { try { o.sent = !!w3dChatSend(txt); } catch (e3) {} }
    return o;
  }
  function v4MicEnv(){
    var ua = navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), kakao = /KAKAOTALK/i.test(ua);
    var api = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    return { ios: ios, kakao: kakao, api: api, supported: !!api && !ios && !kakao };
  }
  function v4MicFallback(){ return V4MIC.denied || !v4MicEnv().supported; }
  function v4MicSync(){
    var b = v4Dom('v4-mic-btn'); if (!b) return;
    var off = v4MicFallback(); b.classList.toggle('off', off); b.setAttribute('aria-label', off ? '마이크를 쓸 수 없어요 · 글로 시키기' : '말로 시키기');
  }
  function v4MicNoToast(){ var e = v4MicEnv(); v4Toast((e.ios || e.kakao) ? '아이폰·카톡에서는 마이크가 안 돼요' : '이 브라우저에선 마이크가 안 돼요', null, 2800, 'micno'); }
  function v4MicText(){ return (V4MIC.final || V4MIC.interim || '').trim(); }
  function v4MicLive(){   // 바 가운데 실시간 글씨
    var f = v4Dom('v4bar'), l = document.querySelector('#v4-bar-live b'), t = v4MicText();
    if (l) l.textContent = t; if (f) f.classList.toggle('hastext', !!t);
  }
  function v4MicDrop(abort){   // 지금 인식을 끊는다 — 이후 오는 이벤트는 token 이 달라 무시
    var r = V4MIC.rec; V4MIC.token++; V4MIC.rec = null; V4MIC.sim = false;
    if (r){ try { if (abort) r.abort(); else r.stop(); } catch (e) {} }
  }
  function v4MicOpen(){ V4MIC.interim = ''; V4MIC.final = ''; v4MicLive(); v4BarMode('listening'); }
  function v4MicFinal(text){   // 말이 끝났다 → 평소 바로 돌아가고 바로 실행 (아이 찾는 중이면 그 이름으로 찾는다)
    if (V4PICK.on && v4VcIsCancel(text)){ v4MicDrop(true); v4BarClose(false); return; }
    if (V4PICK.on){ v4MicDrop(true); v4PickOpen(text); return; }
    v4MicDrop(true); v4BarClose(false);
    if (String(text || '').trim()) v4VoiceRun(text, true, true);
  }
  function v4MicStart(){
    if (V4BAR.mode === 'listening') return;
    if (v4MicFallback()){ if (!V4PICK.on) v4BarType(); v4MicNoToast(); return; }
    v4MicDrop(true);
    var R = v4MicEnv().api, r = null, tk = V4MIC.token;
    try { r = new R(); r.lang = 'ko-KR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 3; } catch (e) { v4MicNoToast(); return; }
    r.onresult = function(ev){
      var fin = '', mid = '', alts = [], i, k;
      for (i = 0; i < ev.results.length; i++){ var x = ev.results[i]; if (x.isFinal){ fin += x[0].transcript; for (k = 0; k < x.length; k++) alts.push(x[k].transcript); } else mid += x[0].transcript; }
      if (V4MIC.token !== tk){   // [■] 뒤에 늦게 온 최종 글씨 — 아직 손대지 않았으면 고쳐 준다
        var inp = v4Dom('v4-chat-input'); if (fin && V4MIC.late === tk && V4BAR.mode === 'typing' && inp && inp.value === V4MIC.lateText){ inp.value = fin.trim().slice(0, 120); V4MIC.lateText = inp.value; }
        return;
      }
      V4MIC.interim = (fin + mid).trim(); V4MIC.final = mid ? '' : fin.trim(); v4MicLive();
      if (!V4MIC.final) return;
      if (V4PICK.on){ v4MicFinal(v4PickHeard(ev.results.length === 1 ? alts : [V4MIC.final])); return; }
      var best = V4MIC.final; if (ev.results.length === 1 && !v4VoiceParse(best).ok) for (k = 1; k < alts.length; k++) if (v4VoiceParse(alts[k]).ok){ best = alts[k].trim(); break; }   // 후보 3개 중 알아들은 말
      v4MicFinal(best);
    };
    r.onerror = function(ev){
      if (V4MIC.token !== tk) return;
      var k = String((ev && ev.error) || '');
      if (k === 'no-speech' || k === 'aborted'){ v4MicDrop(true); if (V4PICK.on) v4PickOpen(); else v4BarClose(false); return; }
      if (k === 'not-allowed' || k === 'service-not-allowed'){ V4MIC.denied = true; v4MicSync(); }
      v4MicDrop(true); if (V4PICK.on) v4PickOpen(); else v4BarClose(false); v4MicNoToast();
    };
    r.onend = function(){   // 최종 결과 없이 끝남 — 들은 글씨가 있으면 입력칸으로, 없으면 조용히 평소로
      if (V4MIC.token !== tk) return;
      var t = v4MicText(); V4MIC.rec = null; V4MIC.token++;
      if (t || V4PICK.on) v4BarType(t); else v4BarClose(false);
    };
    V4MIC.rec = r; v4MicOpen();
    try { r.start(); } catch (e2) { v4MicDrop(true); v4BarClose(false); v4MicNoToast(); }
  }
  function v4MicStop(){   // [■] 멈추고 글씨로
    var t = v4MicText(), tk = V4MIC.token; v4MicDrop(false);
    V4MIC.late = tk; V4MIC.lateText = t.slice(0, 120); v4BarType(t);
  }
  function v4MicSend(){ var t = v4MicText(); v4MicDrop(false); if (V4PICK.on){ v4PickOpen(v4PickHeard([t])); return; } v4BarClose(false); if (t) v4VoiceRun(t, true, true); }   // [↑] 지금까지 들은 말로 바로
  function v4BarInit(){
    var f = v4Dom('v4bar'), i = v4Dom('v4-chat-input'); if (!f || !i) return;
    /* 바 안 버튼을 누를 때 입력 포커스가 먼저 풀려 버튼이 바뀌는 것을 막는다 */
    f.addEventListener('mousedown', function(e){ if (e.target !== i) e.preventDefault(); });
    v4Dom('v4-bar-close').addEventListener('click', function(){ v4ChatToggle(false); });
    i.defaultPlaceholder = i.placeholder;
    v4Dom('v4-garden-btn').addEventListener('click', function(){ v4GardenAuto(); });
    v4Dom('v4-walk-btn').addEventListener('click', function(){   // 바로 출발 + 알약에서 아이 바꾸기 · 산책 중이면 알약만
      if (!v4WalkActive()){ V4PICK.next = null; if (v4WalkToggle()) v4ToastDropCare(); v4SyncWalkBtn(); }
      v4WalkAct();
    });
    v4Dom('v4act').addEventListener('click', function(e){ var b = e.target.closest('[data-act]'); if (b) v4ActTap(+b.getAttribute('data-act')); else if (V4ACT.btns.length === 1 && e.target.closest('#v4act-tx')) v4ActTap(0); });
    v4Dom('v4picks').addEventListener('mousedown', function(e){ e.preventDefault(); });
    v4Dom('v4picks').addEventListener('click', function(e){ var b = e.target.closest('[data-pk]'); if (b) v4PickGo(V4PICK.list[+b.getAttribute('data-pk')]); });
    i.addEventListener('input', v4PickRender);
    v4Dom('v4-mic-btn').addEventListener('click', v4MicStart);
    v4Dom('v4-bar-stop').addEventListener('click', v4MicStop);
    document.addEventListener('visibilitychange', function(){ if (document.hidden && V4BAR.mode === 'listening') v4BarClose(false); });   // 화면을 벗어나면 듣기 중단
    v4MicSync();
    var hb = v4Dom('v4hint'); if (hb){ hb.addEventListener('mousedown', function(e){ e.preventDefault(); }); hb.addEventListener('click', v4HintTap); }
    i.addEventListener('focus', function(){ if (V4BAR.mode !== 'typing' && !V4PICK.on) v4BarType(); setTimeout(v4ChatViewportFix, 60); setTimeout(v4ChatViewportFix, 300); });
    i.addEventListener('blur', function(){
      setTimeout(v4ChatViewportFix, 100);
      if (V4BAR.blurT) clearTimeout(V4BAR.blurT);
      V4BAR.blurT = setTimeout(function(){   // 빈 칸이면 평소로 · 글씨가 있으면 그대로 둔다
        V4BAR.blurT = 0;
        if (V4BAR.mode !== 'typing' || String(i.value || '').trim()) return;
        var a = document.activeElement; if (a && a.closest && a.closest('#v4bar, #v4hint')) return;
        v4BarClose(false);
      }, 120);
    });
    f.addEventListener('submit', function(e){
      e.preventDefault();
      if (V4BAR.mode === 'listening'){ v4MicSend(); return; }
      var txt = String(i.value || '').trim(); if (!txt) return;
      if (V4PICK.on){ v4PickGo(V4PICK.list[0]); return; }   // 자판의 완료 = 맨 위 아이
      v4BarSend(txt);
    });
    /* 바깥(3D 화면·다른 버튼)을 누르면 평소로 — 토스트는 누를 수 있게 제외 */
    document.addEventListener('pointerdown', function(e){
      if (!V4.chatOpen) return;
      var t = e.target;
      if (t && t.closest && t.closest('#v4bar, #v4hint, #v4toast, #v4picks')) return;
      v4BarClose(true);
    }, true);
  }
  /* v4.16 (35번): 키보드가 올라오는 resize 에서 카메라 거리(cam.dist) 재계산 금지 — 줌 순간이동 0 */
  function v4KbLocked(){
    try { if (V4.chatOpen || V4.kbLock) return true; } catch (e) {}
    try { var a = document.activeElement; if (a && a.id === 'v4-chat-input') return true; } catch (e2) {}
    return false;
  }
