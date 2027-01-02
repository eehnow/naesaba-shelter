/* world3d · js/ui/chat-voice.js → js/ui/voice-act.js — 반응·간식·명령 실행 (chat-voice.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
    try { v4SnackMark(d); } catch (eS) {}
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
  function v4VcToy(r){   // 2027-01-02 로프토이 놀자: 부른 아이(없으면 가장 가까운 강아지)가 로프토이로 가서 놀고 돌아간다 — 길은 V4BOND 가 문으로 돌아간다
    var key = Object.keys(OP.props).filter(function(k){ return v4PropBase(k) === 'rope_toy' && v4PropInteractive(k); })[0];
    if (!key){ v4Toast('꺼내 놓은 로프토이가 없어요', null, 2200, 'vcnone'); return false; }
    if (S.strolling || v4EscortActive()){ v4Toast('산책이 끝난 뒤에 같이 놀아요', null, 2200, 'vcnone'); return false; }
    if (V52.active){ v4Toast('로프토이는 운동장에 있어요', null, 2200, 'vcnone'); return false; }
    var toy = { x: OP.props[key].x, z: OP.props[key].z }, H = S.human.root.position;
    var far = function(d){ return Math.hypot(d.root.position.x - H.x, d.root.position.z - H.z); };
    var list = (ROSTER.dogs || []).filter(function(d){ return d && d.name && d.root && d.root.parent && d.root.visible !== false && !d.room52 && !d.visitor && !v4BubIsCat(d); })
      .sort(function(a, b){ return far(a) - far(b); }).slice(0, 4).map(function(d){ return { name: d.name, room: d.npc || !d.kennel ? '' : d.kennel.id }; });
    if (r.name) list.unshift({ name: r.name, room: (ROSTER.npcs || []).some(function(n){ return n.name === r.name; }) ? '' : r.room });
    if (V4PET.cur) v4PetEnd(true);
    for (var i = 0; i < list.length; i++){
      (ROSTER.npcs || []).forEach(function(d){ if (d.name === list[i].name && d.trick) v4NpcTrickStop(d); });
      if (!window.V4BOND || !V4BOND.play(list[i], toy)) continue;
      var nm = v4NameSay(list[i].name), ga = nm + (v4HasBatchim(nm) ? '이' : '가'), other = r.name && list[i].name !== r.name, want = v4NameSay(r.name);
      v4Toast((other ? want + (v4HasBatchim(want) ? '은' : '는') + ' 지금 못 와서 ' : '') + ga + ' 로프토이 놀러 가요', null, 2600, 'vctoy');
      return true;
    }
    v4Toast('지금은 놀러 올 아이가 없어요', null, 2200, 'vcnone'); return false;
  }
  function v4VcSeen(){ return [V4.toastSeq || 0, V4TQ.list.length, V4ACT.on ? V4ACT.text : ''].join('|'); }   // 화면에 새 안내가 떴는지
  function v4VoiceAct(r){   // 알아들은 명령 실행 — 이미 있는 기능만 부른다
    var ok = false;
    if (r.gone){ v4Toast(v4NameSay(r.name) + (v4HasBatchim(v4NameSay(r.name)) ? '은' : '는') + ' 지금 보호소에 없어요', null, 2400, 'vcgone'); return false; }
    if (V4VC.DOGCMD.test(r.kind)) return v4VcDogDo(r);
    if (r.kind === 'toy') return v4VcToy(r);
    if (r.kind === 'call') return !!window.V4BOND && V4BOND.call(r);
    if (r.kind === 'info') return v4VcInfo(r);
    if (r.kind === 'visit') return v4VcVisit(r, v4NameSay(r.name) + ' 보러 가는 중...');
    if (r.kind === 'gohome') return v4VcHome(r);
    if (r.kind === 'place') return v4VcPlaceGo(r.place, r.label);
    if (r.kind === 'gift'){ if (v4GiftTap()) return true; v4Toast('지금은 받을 선물이 없어요', null, 2000, 'vcnone'); return false; }
    if (r.kind === 'volup' || r.kind === 'voldown'){ v4Toast('볼륨 ' + Math.round(setBgmVol((P2.bgm.vol || 0) + (r.kind === 'volup' ? 0.15 : -0.15)) * 100) + '%', null, 1800, 'vcvol'); return true; }
    if (/^(?:wardrobe|shop|codex|attend|lottery|roster)$/.test(r.kind)) return v4VcSheet(r.kind);
    if (r.kind === 'walk'){
      v4GardenRunStop();
      if (r.name){
        ok = v4WalkAsk({ id: r.dogId, name: r.name, room: r.room }); v4SyncWalkBtn();
        return ok;
      }
      ok = v4CareRandomWalk(); v4SyncWalkBtn();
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
     quiet = 목소리·추천 말: 채팅에 올리지 않고 말풍선도 띄우지 않는다 — 명령은 작은 안내(토스트)만, 명령이 아니면 입력칸에 넣어 직접 [↑] 로 보내게 한다 */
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
    if (last && last.kind === 'toy' && window.V4BOND && V4BOND.stopPlay()) did = true;
    if (MOVE_ON && v4WorkCancel()) did = true;
    if (last && last.kind === 'walk' && !last.walking){   // 방금 말로 시작한 산책만 그만둔다 (전부터 걷던 산책은 그대로)
      if (v4EscortCancelEarly('voice')) did = true; else if (v4EscortCatOut()) did = v35EscortReturn(); else if (S.strolling){ stopStroll(); did = true; }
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
    if (heard && v4VcIsCancel(txt)){ o.ok = true; o.kind = 'cancel'; o.done = v4VcCancel(); return o; }
    if (r.ok){
      try { v4ToastDropTips(); } catch (e0) {}
      var seen = v4VcSeen();
      var fd = v4VcFound(r), map = fd && window.Map2dLive && Map2dLive.isOpen();
      if (fd){ if (r.kind === 'info') v4ToastOver(fd, 1500, 'vcfound'); else if (!map) v4ToastFirst(fd, 1500, 'vcfound'); }
      var tw = heard && r.name && !/희|히/.test(r.name) ? v4VcTwins(r.name) : [];
      if (tw.length > 1){ try { v4VcAskTwin(r, tw); } catch (eTw) {} return o; }
      V4VCLAST = { kind: r.kind, at: performance.now(), walking: v4WalkActive(), vol: P2.bgm.vol };
      try { o.done = !!v4VoiceAct(r); } catch (e) {}
      if (quiet && seen === v4VcSeen() && !v4ToastBlocked()) v4Toast('‘' + txt.slice(0, 20) + '’ ' + (o.done ? '알았어요' : '지금은 못 해요'), null, 1600, 'vcheard');   // 따로 뜬 안내가 없을 때만
      if (map && r.kind !== 'info'){ var mt = Map2dLive.probe().toast; v4Toast(fd + (mt ? ' · ' + mt : ''), null, 2600, 'vcfound'); }   // 2D 안내는 한 번에 한 줄이라 합쳐서
      if (!quiet && NET.loggedIn && NET.user){ try { o.sent = !!w3dChatSend(txt); } catch (e2) {} }   // 비로그인이면 행동만
    } else if (quiet) v4BarType(txt);
    else { try { o.sent = !!w3dChatSend(txt); } catch (e3) {} }
    return o;
  }
