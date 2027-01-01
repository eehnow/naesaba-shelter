/* world3d · js/ui/menu.js → js/ui/menu-pick.js — 아이 찾기 (menu.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4PickKey(w){ return String(w || '').toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, '').replace(/[ㄳㄵㄶㄺ-ㅀㅄ]/g, function(c){ return V4CHOJ[c]; }); }
  function v4PickAt(n, q, i){   // n 의 i 번째 글자부터 q 와 맞는지 — 초성은 초성끼리, 마지막 글자는 쓰는 중이어도('코' → '콩') 맞는 것으로
    for (var k = 0; k < q.length; k++){
      var a = n.charAt(i + k), b = q.charAt(k), c = v4Cho(a);
      if (!a) return false;
      if (a === b) continue;
      if (/[ㄱ-ㅎ]/.test(b)){ if (c === b || V4CHO2[c] === b) continue; return false; }
      if (k < q.length - 1 || v4Jamo(a).join('').indexOf(v4Jamo(b).join('')) !== 0) return false;
    }
    return true;
  }
  function v4PickScore(name, q){   // 작을수록 앞 · 10 이상 = 비슷한 이름 · -1 = 아님
    var best = -1, put = function(v){ if (best < 0 || v < best) best = v; };
    [v4PickKey(v4NameSay(name)), v4PickKey(name)].forEach(function(n){
      if (!n) return;
      if (n === q){ put(0); return; }
      if (n.indexOf(q) === 0) put(1);
      else if (v4PickAt(n, q, 0)) put(n.length === q.length ? 1.5 : 2);   // 'ㅋㅇ' → 두 글자 이름 먼저
      else if (!/[ㄱ-ㅎ]/.test(q) && v4Jamo(n).join('').indexOf(v4Jamo(q).join('')) === 0) put(2);   // '갑' → '가비'
      else for (var i = 1; i + q.length <= n.length; i++) if (v4PickAt(n, q, i)){ put(3); break; }
    });
    if (best >= 0 || q.length < 2 || /[ㄱ-ㅎㅏ-ㅣ]/.test(q)) return best;
    var s = v4NumSay(v4PickKey(v4NameSay(name))), w = v4NumSay(q);
    if (s === w) return 1;
    if (s.length < 2 || Math.abs(s.length - w.length) > 1) return -1;
    var a = v4Jamo(w), b = v4Jamo(s), d = v4JamoDist(a, b);
    return d <= (Math.min(s.length, w.length) <= 2 ? 2 : 3) ? 10 + v4JamoDist(a, b, true) : -1;
  }
  function v4PickFind(text){   // [{ id, name, room, near }] — 빈 칸이면 산책한 지 오래된 아이부터
    var q = v4PickKey(text), m = v4CareWalkedMap(), all = v4VoiceDogs().on.map(function(d){ return { id: d.id, name: d.name, room: d.room, t: m[d.id] || m[d.name] || 0, sc: q ? v4PickScore(d.name, q) : 0 }; });
    var hit = all.filter(function(d){ return d.sc >= 0 && d.sc < 10; }), near = all.filter(function(d){ return d.sc >= 10; });
    var by = function(a, b){ return a.sc - b.sc || a.t - b.t || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); };
    near.sort(by).forEach(function(d){ d.near = true; });
    return hit.sort(by).concat(near.slice(0, hit.length ? 3 : 5));
  }
  function v4PickRoom(room){ return room === 'R-B12' && ROSTER.kennels && !ROSTER.kennels[room] ? 'R-B11' : room; }   // 큰 방 두 칸은 하나로 그린다
  function v4PickCan(d){ var r = v4PickRoom(d.room); return !!((ROSTER.kennels && ROSTER.kennels[r]) || V52.rooms[r]); }   // 데리고 나올 수 있는 아이 (운동장에 사는 아이는 보러 간다)
  function v4PickRender(){
    var box = v4Dom('v4picks'), i = v4Dom('v4-chat-input'); if (!box || !V4PICK.on) return;
    var L0 = V4PICK.list = v4PickFind(i.value), cnt = {};
    L0.forEach(function(d){ cnt[d.name] = (cnt[d.name] || 0) + 1; });
    box.innerHTML = L0.map(function(d, k){
      var g = v4RoomGroup(d.room), tag = d.near ? '비슷한 이름' : !v4PickCan(d) ? '운동장' : cnt[d.name] > 1 ? (V4_ROOM_LABEL[g.g] + ' ' + g.sub).trim() : '', ph = d.id ? v4FeedPhotos(d.id)[0] : '';
      return '<button type="button" data-pk="' + k + '"><span class="pk-f">' + escAttr(v4NameSay(d.name).charAt(0)) + (ph ? '<img src="' + escAttr(ph) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</span><b>' + escAttr(d.name) + '</b>' + (tag ? '<small>' + escAttr(tag) + '</small>' : '') + '</button>';
    }).join('') || '<p>' + (V4PICK.wait ? '아이들 명단을 불러오는 중이에요' : '그런 이름은 못 찾았어요') + '</p>';
    box.hidden = false; box.scrollTop = 0;
  }
  function v4PickOpen(text){
    var i = v4Dom('v4-chat-input'); if (!i) return;
    v4ActHide();
    if (V4BAR.mode === 'idle') V4PICK.keep = V4BAR.draft;   // 쓰다 만 채팅은 그대로 둔다
    V4PICK.on = true;
    v4BarMode('pick');
    i.value = String(text || '').slice(0, 20); i.placeholder = '이름이나 초성으로 찾기'; i.setAttribute('aria-label', '산책할 아이 이름이나 초성');
    if (!v4VoiceDogs().on.length || !V4DOGS.rows){ V4PICK.wait = true; v4DogsLoad(true).then(function(){ V4PICK.wait = false; v4PickRender(); }); }
    v4PickRender();
    if (document.activeElement !== i){ try { i.focus({ preventScroll: true }); } catch (e) {} }
  }
  function v4PickOff(){   // v4BarClose 가 부른다
    var i = v4Dom('v4-chat-input'), box = v4Dom('v4picks'); if (!V4PICK.on) return;
    V4PICK.on = false; V4PICK.list = []; box.hidden = true; box.innerHTML = '';
    if (V4SHARE && V4SHARE.pickMode){ V4SHARE.pickMode = false; if (V4SHARE.phase === 'search') v4ShareReset(); }
    i.value = ''; i.placeholder = i.defaultPlaceholder; i.setAttribute('aria-label', '글로 시키기 · 한마디 입력');
  }
  function v4PickHeard(alts){   // 말로 고르기 — 이름이 잡히는 후보를 검색칸에
    for (var k = 0; k < alts.length; k++){
      if (v4PickFind(alts[k]).some(function(d){ return !d.near; })) return alts[k];
      var n = v4VoiceName(String(alts[k]).replace(V4VC.WALK, ' ')); if (n) return v4NameSay(n.dog.name);
    }
    return alts[0] || '';
  }
  function v4PickGo(d){
    if (!d) return false;
    if (V4SHARE && V4SHARE.pickMode){ V4SHARE.pickMode = false; v4BarClose(false); V4PICK.next = null; return v4ShareChoose(d); }
    v4BarClose(false); V4PICK.next = null;
    var cur = v4WalkActive() ? (ESCORT.guestName || '') : '';
    if (cur && cur === d.name && ESCORT.phase !== 'back' && ESCORT.phase !== 'in'){ v4WalkAct(); return true; }
    return v4PickStart(d);   // v4WalkAsk 가 산책 중이면 대기열에 넣고, 한가하면 바로 출발
  }
  function v4PickStart(d){
    var nm = v4NameSay(d.name), room = v4PickRoom(d.room), ok = false;
    v4GardenRunStop(); v4ActHide();
    if (!v4PickCan(d)) return v4VcVisit({ name: d.name, room: room }, nm + (v4HasBatchim(nm) ? '은' : '는') + ' 운동장에 있어요 — 보러 갈게요');
    ok = v4WalkAsk({ id: d.id, name: d.name, room: room }); v4SyncWalkBtn();
    if (ok){ v4WalkAct(); }
    return ok;
  }
  function v4PickTick(now){
    var p = V4PICK.next; if (!p || V4PICK.on) return;   // 다시 고르는 중이면 기다린다
    if (now > p.until){ V4PICK.next = null; return; }
    if (S.strolling){ if (!S.strollPaused && !p.sent){ p.sent = true; stopStroll(); } return; }
    if (v4WalkActive() || v4WorkBusy()) return;   // 데려다준 뒤 제자리로 걸어오는 것까지 기다리지는 않는다
    V4PICK.next = null; v4PickStart(p.d);
  }
