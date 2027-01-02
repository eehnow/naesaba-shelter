/* world3d · js/ui/chat-voice.js — 채팅·말로 시키기
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  /* v4.16 (35/36번): 최근 채팅 30분 로그 오버레이 — 배경 없이 연한 글씨 · 왼쪽 정렬 · 최근 5줄 */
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
        var inp = v4Dom('v4-chat-input'); if (fin && V4MIC.late === tk && V4BAR.mode === 'typing' && inp && inp.value === V4MIC.lateText){ inp.value = fin.trim().slice(0, 120); V4MIC.lateText = inp.value; V4MIC.voiceText = inp.value.trim(); }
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
      V4MIC.voiceText = t.slice(0, 120).trim();
      if (t || V4PICK.on) v4BarType(t); else v4BarClose(false);
    };
    V4MIC.rec = r; v4MicOpen();
    try { r.start(); } catch (e2) { v4MicDrop(true); v4BarClose(false); v4MicNoToast(); }
  }
  function v4MicStop(){   // [■] 멈추고 글씨로
    var t = v4MicText(), tk = V4MIC.token; v4MicDrop(false);
    V4MIC.late = tk; V4MIC.lateText = t.slice(0, 120); V4MIC.voiceText = V4MIC.lateText.trim(); v4BarType(t);
  }
  function v4MicSend(){ var t = v4MicText(); v4MicDrop(false); if (V4PICK.on){ v4PickOpen(v4PickHeard([t])); return; } v4BarClose(false); if (t) v4VoiceRun(t, true, true); }   // [↑] 지금까지 들은 말로 바로
  function v4BarInit(){
    var f = v4Dom('v4bar'), i = v4Dom('v4-chat-input'); if (!f || !i) return;
    /* 바 안 버튼을 누를 때 입력 포커스가 먼저 풀려 버튼이 바뀌는 것을 막는다 */
    f.addEventListener('mousedown', function(e){ if (e.target !== i) e.preventDefault(); });
    i.addEventListener('input', function(){ V4MIC.voiceText = ''; });   // 손으로 고치면 '타이핑한 말'
    v4Dom('v4-bar-close').addEventListener('click', function(){ v4ChatToggle(false); });
    i.defaultPlaceholder = i.placeholder;
    v4Dom('v4-garden-btn').addEventListener('click', function(){ v4GardenAuto(); });
    v4Dom('v4-walk-btn').addEventListener('click', function(){   // 발바닥 = '우리 아이 고르기' 탭 열기 (산책은 고른 뒤 버튼으로)
      v4WalkToggle();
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
