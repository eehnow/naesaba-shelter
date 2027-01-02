/* world3d · js/ui/chat-voice.js → js/ui/voice-vc.js — 음성 명령 처리 (chat-voice.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
    var mine = /^(?:v52in:|v52go:|vcgo:|vcvol$|vcnone$|vcgone$|vcnogo$|vcfound$|vcdog$|vctreat$|vctoy$|vcheard$)/;   // 12차 ⑤: 바로 앞 명령·방 안내는 새 명령 안내가 덮는다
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
    if (v4WalkActive() || v4HardBusy()){ v4Toast('지금은 산책 중이에요 — 잠시 뒤 다시 말해 주세요', null, 2200, 'vcbusy'); return false; }   // '산책 중이에요' · '다른 동작 중' 안내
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
