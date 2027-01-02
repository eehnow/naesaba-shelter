/* world3d · js/ui/menu.js → js/ui/menu-garden.js — 수확·밭 행동 (menu.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4HarvestWalk(sl){
    var p = v4NearestPlotStand(sl);
    if (S.strolling) v4StrollDetourGo('walk', null, p.x, p.z);   // 산책 중에는 아이와 같이 앞까지만
    else {
      if (!v4GardenFree()) return false;
      var H = S.human.root.position;
      if (Math.hypot(H.x - p.x, H.z - p.z) > 0.25 && !startTapWalk(p.x, p.z, true)) return false;
    }
    V4GDRUN.go = sl;
    v4SeedAct('다 자란 작물로 가는 중');
    return true;
  }
  function v4HarvestArrive(now){
    var sl = V4GDRUN.go, H = S.human && S.human.root.position; if (!H || S.tapActive || S.tapTarget) return;
    V4GDRUN.go = null;
    if (v4PlotInfo(sl).act !== 'harvest' || Math.hypot(H.x - sl.x, H.z - sl.z) > 1.6) return;
    if (!S.strolling){ S.mode = 'Idle'; applyMode(); mvFaceTo(sl.x, sl.z); }
    try { sparkleAt(sl.x, 0.28, sl.z); } catch (e) {}   // 어느 작물인지 반짝
    v4SeedAct('작물을 톡 누르면 수확해요');
  }
  function v4HarvestAsk(slot){   // 수확은 언제나 한 번 묻고 나서
    if (!slot || v4PlotInfo(slot).act !== 'harvest') return false;
    v4ActHide();
    var rec = v36RecOf(slot), sp = slot.species || (rec && rec.sp), nm = sp ? v35PlantLabel(sp) : '다 자란 식물';
    v4ConfirmCustom({ title: '수확', msg: nm + (v4HasBatchim(nm) ? '을' : '를') + ' 수확하시겠습니까?', bal: rec && rec.lsp ? '' : v4WonTx(10) + ' · +5 경험치', ok: '수확하기', onOk: function(){ v4GardenGo('harvest', false, slot); } });
    return true;
  }
  function v4PlotTap(slot, act){ return act === 'harvest' ? v4HarvestAsk(slot) : v4PlotAct(slot, act); }   // 사람이 밭을 톡 했을 때 (3D · 2D 지도 · 가까이 가면 뜨는 안내)
  function v4ActSay(){ var t = V4ACT.text; try { return String((typeof t === 'function' ? t() : t) || ''); } catch (e) { return ''; } }
  function v4ActPaint(t){
    var e = v4Dom('v4act-tx'); V4ACT.shown = t;
    if (!V4ACT.DOING.test(t)){ e.textContent = t; return; }
    e.innerHTML = '<span class="sr">' + escAttr(t) + '</span><span aria-hidden="true">' + Array.from(t).map(function(c, i){ return '<em style="animation-delay:' + (i * 0.09).toFixed(2) + 's">' + escAttr(c) + '</em>'; }).join('') + '</span>';
  }
  function v4ActRow(){   // 버튼 줄 — 글씨가 달라졌을 때만 다시 그리고, 평소에는 상태만 맞춘다
    var L = (typeof V4ACT.src === 'function' ? V4ACT.src() : V4ACT.src) || [], row = v4Dom('v4act-row'), el = v4Dom('v4act'), key = L.map(function(b){ return b[0]; }).join('|');
    V4ACT.btns = L;
    if (V4ACT.key !== key){
      V4ACT.key = key; row.innerHTML = L.map(function(b, i){ return '<button type="button" data-act="' + i + '"' + (b[3] ? ' class="' + b[3] + '"' : '') + '>' + escAttr(b[0]) + '</button>'; }).join('');
      el.classList.toggle('one', L.length === 1 && typeof V4ACT.src !== 'function');
      if (!el.hidden) document.body.style.setProperty('--v4act-h', el.offsetHeight + 'px');
    }
    L.forEach(function(b, i){ var st = b[2] ? b[2]() : '', e = row.children[i]; e.classList.toggle('on', st === 'on'); e.disabled = st === 'off'; });
  }
  function v4ActTimer(ms){ clearTimeout(V4ACT.timer); V4ACT.timer = setTimeout(function(){ if (V4ACT.keep && V4ACT.keep()) v4ActTimer(1500); else v4ActHide(); }, ms); }
  function v4ActAlign(el, v){ el.style.alignItems = v; var t = v4Dom('v4act-tx'); if (t) t.style.textAlign = v; var r = v4Dom('v4act-row'); if (r) r.style.justifyContent = v; }
  function v4ActShow(text, btns, ms, keep){
    var el = v4Dom('v4act'); if (!el || V4.chatOpen || v4ToastBlocked()) return false;
    clearTimeout(V4ACT.hideT); V4ACT.hideT = 0;
    if (!document.body.classList.contains('v4-walk-act') && !document.body.classList.contains('v4-bond-act')) v4ActAlign(el, '');
    V4ACT.on = true; V4ACT.text = text; V4ACT.src = btns || []; V4ACT.key = null; V4ACT.keep = keep || null;
    v4ActPaint(v4ActSay());
    el.hidden = false; v4ActRow(); void el.offsetWidth; el.classList.add('on'); document.body.classList.add('v4-act-on');
    v4ActTimer(ms || V4ACT.MS);
    return true;
  }
  function v4ActHide(){
    var el = v4Dom('v4act'); if (!el || !V4ACT.on) return;
    var bc = document.body.classList, mid = el.style.alignItems === 'center' || bc.contains('v4-walk-act') || bc.contains('v4-bond-act');
    clearTimeout(V4ACT.timer); V4ACT.on = false; V4ACT.text = null; el.classList.remove('on'); document.body.classList.remove('v4-act-on'); try { document.body.classList.remove('v4-bond-act'); document.body.classList.remove('v4-walk-act'); } catch (eBc) {}
    v4ActAlign(el, mid ? 'center' : '');   // 사라지는 동안에는 있던 자리 그대로 (옆으로 튀지 않게)
    clearTimeout(V4ACT.hideT); V4ACT.hideT = setTimeout(function(){ if (!V4ACT.on){ el.hidden = true; v4ActAlign(el, ''); } }, 220);
  }
  function v4ActTap(i){ var b = V4ACT.on && V4ACT.btns[i]; if (!b) return; if (!document.body.classList.contains('v4-bond-act')) v4ActHide(); b[1](); }
  function v4ActTick(){ if (!V4ACT.on) return; v4ActRow(); if (typeof V4ACT.text !== 'function') return; var t = v4ActSay(); if (t && V4ACT.shown !== t) v4ActPaint(t); }
  function v4With(n){ n = v4NameSay(n); return n + (v4HasBatchim(n) ? '이랑' : '랑'); }   // 벅스랑 · 콩콩이랑
  function v4SeedAct(text){
    return v4ActShow(text || function(){ return (V4GDRUN.act === 'plant' && performance.now() < V4GDRUN.sayT && V4GDRUN.say) || V4SEED_DO[V4GDRUN.act] || '다음 일을 골라 주세요'; }, [['심기', 'plant'], ['물주기', 'water'], ['수확', 'harvest'], ['잡초뽑기', 'weed']].map(function(b){
      return [b[0], function(){
        var why = v4GardenWhy(b[1]); if (why){ v4SeedAct(why); return; }   // 못 하는 까닭도 알약 안에서
        if (v4GardenGo(b[1]) && b[1] !== 'harvest') v4SeedAct(V4GDRUN.act ? '' : V4GDRUN.say || V4SEED_DO[b[1]]);
      }, function(){ return v4GardenDoing() === b[1] ? 'on' : ''; }];
    }));
  }
  function v4GardenDoing(){   // 지금 하고 있는 텃밭 일 ('' = 없음) · 산책 중에 들른 것도
    if (V4GDRUN.act) return V4GDRUN.act;
    if (V4GDRUN.go) return 'harvest';
    var k = V4DETOUR.active ? V4DETOUR.kind : ''; return k === 'plot' ? (V4DETOUR.data && V4DETOUR.data.act) || '' : k === 'weed' ? 'weed' : '';
  }
  /* 발자국 알약 */
  function v4WalkSay(){
    if (!v4WalkActive()) return '누구랑 나갈까요?';
    var nm = ESCORT.phase !== 'idle' && (ESCORT.guestName || v4CareWalkingName()); if (!nm) return '산책 중이에요';
    if (ESCORT.phase === 'back' || ESCORT.phase === 'in') return v4NameSay(nm) + ' 집에 데려다주는 중';
    if (!S.strolling) return v4With(nm) + ' 산책 출발';
    var k = v4WalkDoing(), g = v4GardenDoing();   // 지금 둘이 하고 있는 일
    return k === 'poop' ? (V4DETOUR.phase === 'work' ? '똥 치우는 중' : '똥 치우러 가는 중') : k === 'mouse' ? '들쥐 잡는 중' : V4SEED_DO[g] ? V4SEED_DO[g] : V4WALK_DO[k] ? v4NameSay(nm) + V4WALK_DO[k] : v4With(nm) + ' 산책 중';
  }
  function v4WalkDoing(){   // 'pet' · 'treat' · 들른 일(poop · plot …) · 아이 혼자 하는 동작(sniff · rest …) · '' = 그냥 걷는 중
    if (V4PET.cur && V4PET.cur.d === ESCORT.guest) return V4PET.cur.kind;
    if (V4DETOUR.active) return V4DETOUR.kind === 'walk' ? '' : V4DETOUR.kind;
    return V4STR.act ? V4STR.act.name : '';
  }
  function v4WalkBtns(){   // 지금 할 수 있는 것만: 아이와 걷는 중이면 쓰다듬기 · 간식, 치울 똥이 있으면 똥치우기 (앉아 버튼은 2027-01-02 잠시 뺌 — 산책 동작 정리 뒤 다시 넣기)
    var g = ESCORT.guest, L = [], po = v4NearestOf((P2.poops || []).filter(function(p){ return p.alive; }));
    var st = function(k){ return function(){ var c = v4WalkDoing(); return c === k ? 'on' : V4DETOUR.active && c && c !== 'pet' && c !== 'treat' ? 'off' : ''; }; };   // 들른 일은 마저 끝내고
    var add = function(label, k, fn){ L.push([label, function(){ if (v4WalkDoing() !== k){ v4GardenRunStop(); fn(); } v4WalkAct(); }, st(k)]); };
    if (S.strolling && MOVE_ON && g && g.ready){
      add('쓰다듬기', 'pet', function(){ v4TapDog(g); });
      add('간식주기', 'treat', function(){ if (!v4PetGo(g, 'treat')) v4TreatDog(g); });
    }
    if (po && !(v4WalkActive() && v4KenAt(po.x, po.z, 0))) add('똥치우기', 'poop', function(){ v4PoopGo(); if (V4.toastKey === 'poopgo') v4HideToast(); });   // 말로 '똥 치워줘' 와 같은 길
    return L;
  }
  function v4WalkPoopLeft(){ return (P2.poops || []).some(function(p){ return p.alive && p.ownerKey === 'guest'; }); }   // 산책 아이의 똥이 남아 있다
  function v4WalkAct(text){
    try { document.body.classList.add('v4-walk-act'); document.body.classList.remove('v4-bond-act'); V4BONDA.d = null; V4BONDA.used = {}; } catch (eW) {}   // 지난 아이 알약 상태가 남아 있으면 바닥 톡에 산책 버튼까지 닫힌다
    return v4ActShow(text || v4WalkSay, v4WalkBtns, 0, function(){ return S.strolling && (v4WalkPoopLeft() || /^(pet|treat|poop)$/.test(v4WalkDoing())); });
  }
  /* 2027-01-02: 산책 중 발바닥 = 작은 메뉴 (아이 이름 · 지금 할 수 있는 것 · 다른 아이는 작게) */
  function v4PawBtns(){
    return v4WalkBtns().concat([['다른 아이', function(){ try { v4OpenWalkSheet(); } catch (eW) {} v4SyncWalkBtn(); }, null, 'sub']]);
  }
  function v4PawMenu(){
    if (V4ACT.on && V4ACT.src === v4PawBtns){ v4ActHide(); return true; }   // 한 번 더 누르면 닫는다
    try { document.body.classList.add('v4-walk-act'); document.body.classList.remove('v4-bond-act'); V4BONDA.d = null; V4BONDA.used = {}; } catch (eW) {}
    return v4ActShow(v4WalkSay, v4PawBtns, 0, function(){ return S.strolling && (v4WalkPoopLeft() || /^(pet|treat|poop)$/.test(v4WalkDoing())); });
  }
