/* world3d · js/ui/records.js — 도감 · 아이 명단 · 사진 팝업 화면
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 2단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다 (본문의 값이 아직 없습니다).
   · 함수 이름은 본문과 화면이 부르므로 바꾸지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다. */
'use strict';
  function v4PlantSeen(sp){   // 만난 식물 기록 (ST.data.plantSeen — v:1 안의 추가 필드 · 기존 저장값은 그대로)
    if (!sp) return false;
    if (!ST.data) stLoadLocal();
    if (!ST.data.plantSeen || typeof ST.data.plantSeen !== 'object') ST.data.plantSeen = {};
    if (ST.data.plantSeen[sp]) return false;
    ST.data.plantSeen[sp] = 1;
    return true;
  }
  function v4PlantSeenSync(){   // 지금 자라는 식물 · 운동장의 전설 · 꽃 주머니 · 놓은 꽃에서도 채운다
    var add = false;
    (P2.slots || []).forEach(function(sl){ var r = v36RecOf(sl); if (v4PlotPlanted(sl) && r.sp && v4PlantSeen(r.sp)) add = true; });
    var bag = v4FlowerBag(); Object.keys(bag).forEach(function(k){ if (bag[k] > 0 && v4PlantSeen(k)) add = true; });
    v4FlowerPlaced().forEach(function(f){ if (f && v4PlantSeen(f.sp)) add = true; });
    (PLANTS.legends || []).forEach(function(l){ if (l && v4PlantSeen(l.key)) add = true; });
    if (add){ try { stSave(); } catch (e) {} }
    return ST.data.plantSeen || {};
  }
  function v4CdxOutfits(){   // 같은 옷(코드·이름 계열)은 대표 1칸 + 점 — 24벌 데이터(v4Outfits24)는 그대로 쓴다
    var out = [], by = {};
    v4Outfits24().forEach(function(o){ if (!by[o.oid]){ by[o.oid] = { list: [] }; out.push(by[o.oid]); } by[o.oid].list.push(o); });
    out.forEach(function(g){
      var pick = null; g.list.forEach(function(o){ if (v4OutfitWearing(o)) pick = o; });
      if (!pick) g.list.forEach(function(o){ if (!pick && o.g === V37.gender) pick = o; });
      g.rep = pick || g.list[0];
    });
    return out;
  }
  function v4CdxSec(title, have, total, cards){ return '<div class="w-sec">' + title + ' · ' + have + ' / ' + total + '</div><div class="v4-cards">' + cards + '</div>'; }
  function v4CdxItemCard(it, ok){
    var rare = !!(it.rare || it.legend) || !(Number(it.price) > 0);
    var nm = ok ? (it.name || it.id) : (rare ? '? ' + (it.legend ? '전설' : '희귀') + ' 아이템' : (it.name || it.id));
    var sub = ok ? '모음' : (rare ? (it.legend ? '전설 · 아직 미보유' : '희귀 · 아직 미보유') : v4CoinTx(it.price));
    return '<button type="button" class="v4-card' + (ok ? ' own' : ' locked') + '" data-codex="' + escAttr(it.id) + '">' +
      v4PetImgHtml(it) + (ok ? '' : '<span class="v4-q" aria-hidden="true">?</span>') +
      '<span class="v4-cn">' + escAttr(nm) + '</span><span class="v4-cs">' + escAttr(sub) + '</span></button>';
  }
  function v4CdxOutfitCard(g){
    var o = g.rep, on = v4OutfitWearing(o), ok = v4WearOwned(o.oid), dots = '';
    if (g.list.length > 1){
      dots = '<span class="v4-cdx-dots">';
      g.list.forEach(function(v){
        var w = v4OutfitWearing(v);
        dots += '<button type="button" class="v4-cdx-dot ' + v.g + (w ? ' on' : '') + '" data-codex="' + escAttr(v.id) + '" aria-label="' + escAttr(v.name + ' ' + v.gLabel + (w ? ' 착용 중' : ok ? ' 보유' : ' ' + v4CoinTx(V4_WEAR_PRICE[v.oid]))) + '" aria-pressed="' + (w ? 'true' : 'false') + '"><i></i></button>';
      });
      dots += '</span>';
    }
    return '<div role="button" tabindex="0" class="v4-card' + (ok ? ' own' : '') + (on ? ' equipped' : '') + '" data-codex="' + escAttr(o.id) + '">' +
      '<img src="' + o.img + '" alt="" loading="lazy" decoding="async"><span class="v4-cn">' + escAttr(o.name) + '</span>' + dots +
      '<span class="v4-cs">' + escAttr(on ? o.gLabel + ' · 착용 중' : g.list.map(function(v){ return v.gLabel; }).join('·') + (ok ? ' · 모음' : ' · ' + v4CoinTx(V4_WEAR_PRICE[o.oid]))) + '</span></div>';
  }
  function v4CdxPlantCard(sp, grade, ok){
    var nm = (ok || grade === '일반') ? (PLANT_LABEL[sp] || sp) : ('? ' + grade + ' 식물');
    return '<div class="v4-card v4-cdx-plant' + (ok ? ' own' : ' locked') + '" data-plant="' + (ok ? escAttr(sp) : '') + '">' +
      '<img src="' + v4ArtUrl('pl_' + sp) + '" alt="" loading="lazy">' + (ok ? '' : '<span class="v4-q" aria-hidden="true">?</span>') +
      '<span class="v4-cn">' + escAttr(nm) + '</span><span class="v4-cs">' + grade + (ok ? '' : ' · 아직 못 만남') + '</span></div>';
  }
  function v4CodexWearSync(o, left){   // 옷 모델이 실제로 바뀐 뒤에 '착용 중' 표시를 옮긴다 (모델 로딩 최대 약 10초)
    setTimeout(function(){
      var el = v4Dom('codex'); if (!el || !el.classList.contains('open')) return;
      if (v4OutfitWearing(o)) v4OpenCodex(0); else if (left > 0) v4CodexWearSync(o, left - 1);
    }, 400);
  }
  function v4OpenCodex(tries){
    var box = v4Dom('codex-body'); if (!box) return;
    try { v4CloseDrawer(); v4CloseSheet(); if (V4.bgmOpen) v4BgmPopOpen(false); } catch (e0) {}
    v4CloseV3Sheets('codex');
    var cat = (typeof NET !== 'undefined' && NET.catalog) || [];
    var owned = {}; try { owned = ownedBaseSet(); } catch (e) {}
    var tab = V4CODEX.tab || 'all', body = '', have = 0, total = 0;
    var want = function(k){ return tab === 'all' || tab === k; };
    var items = function(title, kinds){
      var g = cat.filter(function(c){ return kinds.indexOf(c.kind) >= 0 && !v4ItemHidden(c); }), n = 0, cards = '';
      if (!g.length) return;
      g.forEach(function(it){ var ok = !!owned[String(it.id)]; if (ok) n++; cards += v4CdxItemCard(it, ok); });
      have += n; total += g.length;
      body += v4CdxSec(title, n, g.length, cards);
    };
    if ((want('pet') || want('acc')) && !cat.length){
      body += '<div class="v4r-empty">동물 · 악세 목록을 불러오는 중이에요</div>';
      try { shopLoad(); } catch (e1) {}
      if ((tries || 0) < 5) setTimeout(function(){ var el = v4Dom('codex'); if (el && el.classList.contains('open')) v4OpenCodex((tries || 0) + 1); }, 900);
    }
    if (want('pet')) items('동물', ['dog', 'cat']);
    if (want('cloth')){
      var outs = v4Outfits24(), on = outs.filter(function(o){ return v4WearOwned(o.oid); }).length;
      have += on; total += outs.length;
      body += v4CdxSec('의상', on, outs.length, v4CdxOutfits().map(v4CdxOutfitCard).join(''));
    }
    if (want('acc')) items('악세', ['petitem']);
    if (want('plant')){
      var seen = {}; try { seen = v4PlantSeenSync(); } catch (eSn) {}
      [['일반', PLANT_SETS.normal], ['희귀', PLANT_SETS.rare], ['전설', PLANT_SETS.ult]].forEach(function(x){
        var n = 0, cards = '';
        x[1].forEach(function(sp){ var ok = !!seen[sp]; if (ok) n++; cards += v4CdxPlantCard(sp, x[0], ok); });
        have += n; total += x[1].length;
        body += v4CdxSec('식물 ' + x[0], n, x[1].length, cards);
      });
    }
    var h = '<div class="v4-cdx-tabs" role="tablist">';
    V4CDX_TABS.forEach(function(t){ h += '<button type="button" role="tab" data-cdxtab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '" aria-selected="' + (tab === t[0] ? 'true' : 'false') + '">' + t[1] + '</button>'; });
    h += '</div><div class="v4-cdx-top"><span class="v4-cdx-sum">보유 <b>' + have + '</b> / 전체 <b>' + total + '</b></span></div>' + body;
    if (tab === 'plant') h += '<p class="v4-sheetnote">텃밭에서 자라거나 수확한 식물이 여기에 모여요. ' + escAttr(LEGEND_DESC) + '</p>';
    else h += '<p class="v4-sheetnote">보유한 카드를 누르면 바로 착용돼요. 의상의 점은 같은 옷의 여 · 남 버전이에요.</p>';
    box.innerHTML = h;
    var el = v4Dom('codex'); if (!el) return;
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    try { document.body.classList.add('v4-v3sheet'); } catch (eC1) {}
    if (typeof v4OvlAdd === 'function') v4OvlAdd('codex');
    V4.sheetKind = 'codex';
  }
  function v4KennelNum(room){
    var m = /^([LR])-([TB])(\d+)$/.exec(room); if (!m) return 999;
    var n = +m[3], base = m[2] === 'T' ? n : (m[1] === 'L' ? 13 + n : 12 + n);
    return m[1] === 'L' ? base : 100 + base;
  }
  function v4KennelSub(room){
    var m = /^([LR])-([TB])(\d+)$/.exec(room);
    if (!m) return room === 'R-W' ? '문앞' : (room === 'L-W' ? '창고 통로' : (/-C$/.test(room) ? '통로' : ''));
    var n = +m[3], base = m[2] === 'T' ? n : (m[1] === 'L' ? 13 + n : 12 + n);
    return base + '번';
  }
  function v4RoomGroup(roomId){
    var r = String(roomId || '').trim();
    if (!r) return { g: 'office', sub: '', status: 'protected', sort: 0 };
    if (r.indexOf('L-') === 0) return { g: 'left', sub: v4KennelSub(r), status: 'protected', sort: v4KennelNum(r) };
    if (r.indexOf('R-') === 0 || r === 'R-B11' || r === 'R-B12') return { g: 'right', sub: v4KennelSub(r), status: 'protected', sort: v4KennelNum(r) };
    if (r === 'jjokomi' || r === 'kkomul' || r === 'cat' || r === 'office') return { g: r, sub: '', status: 'protected', sort: 0 };
    if (V4_YARD_IDS.indexOf(r) >= 0) return { g: 'yard', sub: V4_ROOM_SUB[r] || '', status: 'protected', sort: (r === 'yard' ? 0 : 10 + V4_YARD_IDS.indexOf(r)) };
    if (/^away-/.test(r)) return { g: 'away', sub: '', status: 'away', sort: 0 };
    if (r === 'star') return { g: 'star', sub: '', status: 'star', sort: 0 };
    if (r === 'adopted') return { g: 'adopted', sub: '', status: 'adopted', sort: 0 };
    if (r === '__TRAY__') return { g: 'tray', sub: '', status: 'protected', sort: 0 };
    return { g: 'none', sub: '', status: 'protected', sort: 0 };
  }
  function v4DogsCacheLoad(){
    try { var c = JSON.parse(localStorage.getItem(V4DOGS.key) || 'null'); if (c && Array.isArray(c.rows) && c.rows.length){ V4DOGS.rows = c.rows; V4DOGS.ts = c.ts || 0; return true; } } catch (e) {}
    return false;
  }
  function v4DogMonths(zone){   // zone = {"age_m":3,"birth":"2026-12-20"} (birth = 그 개월 수를 적은 날) → 지금 몇 개월 · 모르면 null
    try { var z = JSON.parse(zone || '{}'), b = new Date(z.birth), n = new Date(), m = z.age_m == null || z.age_m === '' ? NaN : +z.age_m; if (isNaN(m)) return null;
      return m + (isNaN(b) ? 0 : Math.max(0, (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth())); } catch (e) { return null; }
  }
  function v4DogsLoad(force){
    if (V4DOGS.busy) return Promise.resolve(V4DOGS.rows);
    if (!force && V4DOGS.rows && Date.now() - V4DOGS.ts < 120000) return Promise.resolve(V4DOGS.rows);
    V4DOGS.busy = true;
    return sbGet('dogs', 'select=id,name,room_id,zone,absent,absent_note,gift_nickname,memo&order=id.asc&limit=500').then(function(rows){
      V4DOGS.busy = false;
      if (Array.isArray(rows) && rows.length){
        V4DOGS.rows = rows.map(function(r){ return { id: String(r.id || ''), name: String(r.name || '').trim(), room: String(r.room_id || ''), absent: !!r.absent, note: String(r.absent_note || ''), gift: String(r.gift_nickname || ''), memo: String(r.memo || ''), age: v4DogMonths(r.zone) }; });
        V4DOGS.ts = Date.now();
        try { localStorage.setItem(V4DOGS.key, JSON.stringify({ ts: V4DOGS.ts, rows: V4DOGS.rows })); } catch (e) {}
        try { v4RosterApplyNames(); } catch (eN) {}
        try { if (typeof v52BuildRoomDogs === 'function') v52BuildRoomDogs(); } catch (e52d) {}   // v52: 방 안 아이들도 라이브 명단으로
      }
      return V4DOGS.rows;
    }, function(){ V4DOGS.busy = false; return V4DOGS.rows; });
  }
  function v4RosterApplyNames(){
    if (!V4DOGS.rows || typeof ROSTER === 'undefined' || !ROSTER.kennels) return;
    var byRoom = {};
    V4DOGS.rows.forEach(function(d){ if (!d.room || d.room === 'star' || d.room === 'adopted' || /^away-/.test(d.room)) return; (byRoom[d.room] = byRoom[d.room] || []).push(d.name); });
    Object.keys(ROSTER.kennels).forEach(function(room){
      var nm = (byRoom[room] || []).slice();
      if (room === 'R-B11' && byRoom['R-B12']) nm = nm.concat(byRoom['R-B12']);
      ROSTER.kennels[room].names = nm;
    });
  }
  function v4DogById(id){ var r = V4DOGS.rows || []; for (var i = 0; i < r.length; i++) if (r[i].id === id) return r[i]; return null; }
  function v4DogByName(name){ var n = String(name || '').trim(); var r = V4DOGS.rows || []; for (var i = 0; i < r.length; i++) if (r[i].name === n) return r[i]; return null; }
  function v4RosterShuffle(arr){   // 2027-01-02: 메인을 새로고침할 때마다 아이 순서를 섞는다 (한 번 불러오는 동안은 그대로)
    if (!arr || arr.length < 2) return arr;
    if (!V4DOGS._shuf) V4DOGS._shuf = ((Math.random() * 0x7fffffff) | 0) + 1;
    var s = (V4DOGS._shuf + arr.length * 7919) | 0;
    for (var i = arr.length - 1; i > 0; i--){ s = (Math.imul(s, 1664525) + 1013904223) | 0; var j = (s >>> 0) % (i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function v4OpenRoster(){
    if (!V4DOGS.rows) { try { v4DogsCacheLoad(); } catch (e0) {} }
    var addM = !!(typeof V4CARE !== 'undefined' && V4CARE.addMode);
    var rows = V4DOGS.rows || [];
    var total = rows.length;
    var status = (V4DOGS.status === 'adopted') ? 'adopted' : 'all';
    var room = V4DOGS.room || 'all';
    if (status === 'adopted') room = 'all';
    var active = rows.filter(function(d){ return status === 'adopted' ? String(d.room) === 'adopted' : (String(d.room) !== 'adopted' && String(d.room) !== 'star'); });
    var nAdopted = rows.filter(function(d){ return String(d.room) === 'adopted'; }).length;
    var cntRoom = {};
    active.forEach(function(d){ var g = v4RoomGroup(d.room).g; if (g !== 'none' && g !== 'away') cntRoom[g] = (cntRoom[g] || 0) + 1; });
    if (status === 'all'){ try { var _dn = {}; rows.forEach(function(d){ if (d.name) _dn[d.name] = true; }); (ROSTER.npcs || []).forEach(function(n){ if (n && n.name && !_dn[n.name]){ _dn[n.name] = true; cntRoom.yard = (cntRoom.yard || 0) + 1; } }); } catch (eNy) {} }   // 운동장 = yard + 간이견사 + 외부 2·3칸 + 뭉크방 + 야외 NPC
    var html = '<div class="v4r-tabs" role="tablist" aria-label="상태별">' +
      [['all', '전체', active.length], ['adopted', '입양 간 아이', nAdopted]].map(function(x){
        return '<button type="button" class="v4r-chip' + (status === x[0] ? ' on' : '') + '" data-rstat="' + x[0] + '">' + x[1] + ' ' + x[2] + '</button>';
      }).join('') + '</div>';
    if (status !== 'adopted'){
      html += '<div class="v4r-tabs v4r-rooms" role="tablist" aria-label="방 배치별">' + V4_ROOM_GROUPS.filter(function(x){ return x.k !== 'tray' || (cntRoom.tray || 0) > 0; }).map(function(x){
        var n = x.k === 'all' ? active.length : (cntRoom[x.k] || 0);
        return '<button type="button" class="v4r-chip v4r-room' + (room === x.k ? ' on' : '') + '" data-rroom="' + x.k + '">' + x.t + ' ' + n + '</button>';
      }).join('') + '</div>';
    }
    if (!rows.length){
      html += '<div class="v4r-empty">라이브 명단을 불러오는 중이에요…</div>';
      V4.sheetKind = 'roster';
      v4OpenSheet('명단', html);
      v4DogsLoad(true).then(function(r){ if (r && r.length){ var s2 = v4Dom('v4sheet'); if (s2 && s2.classList.contains('open') && V4.sheetKind === 'roster') v4OpenRoster(); } });
      return;
    }
    html += addM ? '<p class="v4s-sub">산책할 아이를 한 줄 목록에서 골라요. 산책 2분, 모두 10마리까지예요. 산책 중이면 이어서 산책할 아이로 넣어요.</p>' : '<p class="v4s-sub">이름을 누르면 그 아이 쪽으로 걸어가며 인스타 피드가 열려요.</p>';
    var sections = [];
    if (status === 'adopted'){
      if (active.length) sections.push({ label: '입양 간 아이', items: active.map(function(d){ return { d: d, info: v4RoomGroup(d.room) }; }) });
    } else {
      var keys = (room === 'all') ? ['tray', 'left', 'right', 'jjokomi', 'kkomul', 'cat', 'yard', 'office'] : [room];
      var groups = {};
      active.forEach(function(d){ var info = v4RoomGroup(d.room); if (info.g !== 'tray' && info.g !== 'left' && info.g !== 'right' && info.g !== 'jjokomi' && info.g !== 'kkomul' && info.g !== 'cat' && info.g !== 'yard' && info.g !== 'office') return; (groups[info.g] = groups[info.g] || []).push({ d: d, info: info }); });
      if (room !== 'all') groups = groups;
      var dbNames = {}; rows.forEach(function(d){ if (d.name) dbNames[d.name] = true; });
      keys.forEach(function(gk){
        var arr = (groups[gk] || []).slice();
        if (gk === 'yard'){
          try {
            (ROSTER.npcs || []).forEach(function(n){
              if (!n || !n.name || dbNames[n.name]) return;
              dbNames[n.name] = true;
              arr.push({ d: { id: '', name: n.name, room: 'yard', npc: true }, info: { g: 'yard', sub: '운동장', status: 'protected', sort: 90 }, npc: true });
            });
          } catch (eN) {}
        }
        if (!arr.length) return;
        arr.sort(function(a, b){ return (a.info.sort - b.info.sort) || String(a.d.name).localeCompare(String(b.d.name), 'ko'); });
        sections.push({ label: V4_ROOM_LABEL[gk] || gk, items: arr });
      });
      if (room === 'all'){
        var awayArr = active.filter(function(d){ return v4RoomGroup(d.room).g === 'away'; }).map(function(d){ return { d: d, info: v4RoomGroup(d.room) }; });
        if (awayArr.length) sections.push({ label: V4_ROOM_LABEL.away, items: awayArr });
      }
    }
    var _wkMap = {}; try { _wkMap = addM ? v4CareWalkedMap() : {}; } catch (eWk0) {}
    var _qList = []; try { _qList = addM ? v4CareQueue() : []; } catch (eQl0) {}
    sections.forEach(function(sec){
      v4RosterShuffle(sec.items);
      html += '<div class="v4r-gh">' + escAttr(sec.label) + ' <span>' + sec.items.length + '마리</span></div><div class="v4r-grid' + (addM ? ' v4r-list' : '') + '">';
      sec.items.forEach(function(x){
        var st = x.info.status === 'away' ? 'away' : (x.info.status === 'adopted' ? 'adopted' : 'protected');
        var sub = x.info.sub || (st === 'away' ? (x.d.note || '외출') : '');
        var attr = (x.npc || !x.d.id) ? (' data-npc-name="' + escAttr(x.d.name) + '"') : (' data-dog-id="' + escAttr(x.d.id) + '"');
        var dbtn = '<button type="button" class="v4r-dog st-' + st + '"' + attr + '><b>' + escAttr(x.d.name || '이름 없음') + '</b><span>' + escAttr(sub) + '</span></button>';
        if (addM){
          var qa = ' data-qid="' + escAttr(x.d.id || x.d.name || '') + '" data-qname="' + escAttr(x.d.name || '') + '" data-qroom="' + escAttr(x.d.room || '') + '"';
          var inQ = null; for (var qi = 0; qi < _qList.length; qi++){ if (_qList[qi] && (_qList[qi].name === x.d.name || (x.d.id && _qList[qi].dogId === x.d.id))){ inQ = _qList[qi]; break; } }
          var tag = '';
          if (inQ) tag = '<span class="v4r-qtag wait">' + (v4CareWalkingName() === x.d.name ? '산책 중' : '대기') + '</span>';
          var wbtn = (String(x.d.room || '') === '__TRAY__') ? '' : '<button type="button" class="v4r-qadd" data-qadd="walk"' + qa + (inQ ? ' disabled' : '') + '>산책</button>';
          html += '<div class="v4r-dogrow">' + dbtn + tag + wbtn + '</div>';
        } else html += dbtn;
      });
      html += '</div>';
    });
    if (!sections.length) html += '<div class="v4r-empty">' + (status === 'adopted' ? '아직 입양 간 아이가 없어요.' : (room === 'all' ? '아직 등록된 아이가 없어요.' : '이 방에는 아직 아이가 없어요.')) + '</div>';
    V4.sheetKind = 'roster';
    v4OpenSheet('명단 · ' + total + '마리', html);
  }
  /* v4.16 (53번): 아이 피드 '산책하기' → 견사 아이면 에스코트(데리러 가서 같이 나오기) 시작, 야외 아이면 그쪽으로 걸어가기 */
  function v4StartWalkForDog(d){
    if (!d) return false;
    try {
      var room = String(d.room || '');
      if (typeof ROSTER !== 'undefined' && ROSTER.kennels && ROSTER.kennels[room]){
        var k = ROSTER.kennels[room];
        // v4 QA Q7(12-28): v4CareAdd 중복 호출 제거 — v35EscortStart 안에서 한 번만 등록
        if (k.items && k.items.length && typeof v35EscortStart === 'function') return v35EscortStart(room, d.name);
      }
      if (V52.rooms[room]) return v4CareEscort({ id: '', dogId: d.id, name: d.name, room: room });   // 12차 ①
    } catch (eSw) {}
    try { return v4WalkToDog(d); } catch (eSw2) { return false; }
  }
  function v4WalkToDog(d){
    if (!d || !S.human) return false;
    var room = String(d.room || '');
    try {
      if (typeof ROSTER !== 'undefined' && ROSTER.kennels && ROSTER.kennels[room]){
        var k = ROSTER.kennels[room];
        if (typeof v49WalkToKennel === 'function' && v49WalkToKennel(k)) return true;
        if (typeof gotoKennelDog === 'function' && gotoKennelDog({ cell: room, name: d.name })) return true;
      }
    } catch (e) {}
    try {
      if (ROSTER && ROSTER.npcs){
        for (var i = 0; i < ROSTER.npcs.length; i++){
          var n = ROSTER.npcs[i];
          if (n.name === d.name && n.root){
            v4EscortCancelEarly('visit');   // 14차 ①
            var px = n.root.position.x, pz = n.root.position.z + 0.55;
            var si = NAV.ready ? navNearestFree(px, pz, 26, true) : -1;
            if (si >= 0){ var sc = navCellXZ(si); px = sc.x; pz = sc.z; }
            startTapWalk(px, pz, true); return true;
          }
        }
      }
      if (typeof gotoKennelDog === 'function' && /^(jjokomi|kkomul|cat|office|gani2?|mungkeu|2-1|2-2|3-1|3-2|3-3)$/.test(room)) return !!gotoKennelDog({ cell: room, name: d.name });
    } catch (e1) {}
    return false;
  }
  /* 2027-01-02: 홈(v4)에서 새로 올린 사진은 Supabase dogs.photos(Storage URL)에 있다 — 3D 도 읽어서 최신 사진부터 보여 준다 */
  function v4PhotosDbLoad(force){
    if (!V4DOGS.photoMap){
      try { var c = JSON.parse(localStorage.getItem('naesaba_v410_dogs_photos') || 'null'); if (c && c.map && typeof c.map === 'object'){ V4DOGS.photoMap = c.map; V4DOGS.photoTs = c.ts || 0; } } catch (e0) {}
    }
    if (!force && V4DOGS.photoTs && Date.now() - V4DOGS.photoTs < 120000 && V4DOGS.photoMap) return Promise.resolve(V4DOGS.photoMap);
    if (V4DOGS.photoBusy && !force) return V4DOGS.photoBusy;
    if (typeof sbGet !== 'function') return Promise.resolve(V4DOGS.photoMap || {});
    var load = sbGet('dogs', 'select=id,photos&photos=neq.%5B%5D&updated_at=gte.2026-12-26T15%3A00%3A00.000Z&order=updated_at.desc&limit=20').then(function(rows){
      V4DOGS.photoBusy = null;
      var map = V4DOGS.photoMap || {};
      (Array.isArray(rows) ? rows : []).forEach(function(r){
        if (!r || !r.id) return;
        var arr = Array.isArray(r.photos) ? r.photos.filter(function(u){ return typeof u === 'string' && /^(https?:|data:|\/)/.test(u); }) : [];
        if (arr.length) map[String(r.id)] = arr;
      });
      V4DOGS.photoMap = map; V4DOGS.photoTs = Date.now();
      try { localStorage.setItem('naesaba_v410_dogs_photos', JSON.stringify({ ts: V4DOGS.photoTs, map: map })); } catch (e1) {}
      try {
        if (typeof V4FEED !== 'undefined' && V4FEED.dog && v4Dom('v4feed') && v4Dom('v4feed').classList.contains('open')){
          V4FEED.photos = v4FeedPhotos(V4FEED.id); V4FEED.idx = Math.min(V4FEED.idx || 0, Math.max(0, V4FEED.photos.length - 1)); v4FeedRender();
        }
      } catch (eF) {}
      try { if (V4.sheetOpen && V4.sheetKind === 'walkcare'){ var b = v4Dom('v4s-body'); if (b) b.setAttribute('data-sig', ''); if (typeof v4CareTickSheet === 'function') v4CareTickSheet(); } } catch (eS) {}
      return map;
    }, function(){ V4DOGS.photoBusy = null; return V4DOGS.photoMap || {}; });
    V4DOGS.photoBusy = load;
    return load;
  }
  function v4FeedPhotos(id){
    var sid = String(id || '');
    try {
      var db = V4DOGS.photoMap && V4DOGS.photoMap[sid];
      if (Array.isArray(db) && db.length) return db.slice();
    } catch (e0) {}
    var a = V4_DOG_PHOTOS[sid]; return Array.isArray(a) ? a.map(function(f){ return '../v4/assets/dogphotos/' + f; }) : [];
  }
  function v4FeedPenSvg(){ return '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.15-4.05L16.6 4.5a1.9 1.9 0 0 1 2.69 0l.21.21a1.9 1.9 0 0 1 0 2.69L8.05 18.85 4 20Z"/><path d="M14.7 6.4l2.9 2.9"/></svg>'; }
  function v4CanEditMemo(dog){   // 2027-01-02: 메모는 로그인 회원만 쓴다 — 로그아웃은 보기만
    try { return !!(dog && dog.id && typeof NET !== 'undefined' && NET && NET.loggedIn && NET.user); } catch (e) { return false; }
  }
  function v4FeedRender(){
    var dog = V4FEED.dog; if (!dog) return;
    var info = v4RoomGroup(dog.room);
    var nameEl = v4Dom('v4f-name'), roomEl = v4Dom('v4f-room'), av = v4Dom('v4f-av'), media = v4Dom('v4f-media'), cap = v4Dom('v4f-cap'), tags = v4Dom('v4f-tags'), more = v4Dom('v4f-more');
    if (!nameEl) return;
    nameEl.textContent = dog.name || '아이';
    /* 2027-01-02: 메인 피드에도 아이 한 줄 정보(연필 ✎) — 있으면 보여 주고, 누르면 고친다 */
    var memoBtn = v4Dom('v4f-memo'), memoEdit = v4Dom('v4f-memo-edit');
    if (memoBtn){
      var rowM = dog.id ? v4DogById(dog.id) : null;
      var memo = String(rowM ? (rowM.memo || '') : (dog.memo || '')).trim();
      var canMemo = v4CanEditMemo(dog);
      if (dog.id && (canMemo || memo)){
        memoBtn.hidden = false; memoBtn.disabled = !canMemo;
        if (canMemo){
          memoBtn.innerHTML = '<span class="v4f-memo-tx' + (memo ? '' : ' empty') + '">' + escAttr(memo || '+ 아이 정보 추가') + '</span><span class="v4f-memo-pen" aria-label="연필">' + v4FeedPenSvg() + '</span>';
          memoBtn.setAttribute('aria-label', memo ? ('아이 정보 고치기 · ' + memo) : '아이 정보 추가');
        } else {
          memoBtn.innerHTML = '<span class="v4f-memo-tx">' + escAttr(memo) + '</span>';
          memoBtn.setAttribute('aria-label', '아이 정보 · ' + memo);
        }
      } else {
        memoBtn.hidden = true; memoBtn.disabled = true; memoBtn.innerHTML = '';
      }
    }
    if (memoEdit) memoEdit.hidden = true;
    var statusTxt = info.status === 'adopted' ? '입양 간 아이' : info.status === 'star' ? '별이 된 아이' : '보호 중';
    var roomTxt = info.g === 'away' ? (dog.note || '외출 · 부재중') : ((V4_ROOM_LABEL[info.g] || '보호소') + (info.sub ? ' ' + info.sub : ''));
    roomEl.textContent = roomTxt + ' · ' + statusTxt;
    var ph = V4FEED.photos;
    var src = ph.length ? ph[V4FEED.idx] : '';
    if (src){
      av.innerHTML = '<img src="' + src + '" alt="">';
      media.innerHTML = '<img id="v4f-img" src="' + src + '" alt="' + escAttr(dog.name) + ' 사진">' +
        (ph.length > 1 ? '<button type="button" class="v4f-nav prev" data-feed="prev" aria-label="이전 사진">‹</button><button type="button" class="v4f-nav next" data-feed="next" aria-label="다음 사진">›</button><span class="v4f-dots">' + ph.map(function(_, i){ return '<i' + (i === V4FEED.idx ? ' class="on"' : '') + '></i>'; }).join('') + '</span>' : '');
    } else {
      av.innerHTML = '<img src="' + v4ArtUrl('pet_baekgu') + '" alt="">';
      media.innerHTML = '<div class="v4f-none"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#fff" stroke="#d7cfbe" stroke-width="3"/><circle cx="22" cy="26" r="4" fill="#c7bfae"/><circle cx="42" cy="26" r="4" fill="#c7bfae"/><ellipse cx="32" cy="38" rx="9" ry="6" fill="#e6dcc8"/><ellipse cx="32" cy="36" rx="3.4" ry="2.4" fill="#8a7f6a"/></svg><span>아직 사진이 없어요 — 곧 올라올 거예요</span></div>';
    }
    cap.textContent = dog.gift ? (dog.gift + ' — ' + (dog.name || '')) : ((dog.name || '아이') + '는 내사랑바둑이 1보호소에서 가족을 기다리고 있어요.');
    tags.innerHTML = ['#' + (dog.name || '아이'), '#' + (V4_ROOM_LABEL[info.g] || '보호소'), '#' + statusTxt.replace(/\s/g, '')].map(function(t){ return '<span class="v4f-tag">' + escAttr(t) + '</span>'; }).join('');
    if (more) more.setAttribute('href', '../v4/?tab=dogs&name=' + encodeURIComponent(dog.name || ''));
    var go = v4Dom('v4f-go'); if (go) go.textContent = (info.status === 'protected' || info.status === 'away') ? '산책하기' : '지금 운동장에 없어요';   // v4.16 (53번)
    try { var gk = v4GiftOf(dog.name); var gn = v4Dom('v4f-giftn'); if (gn){ if (gk){ gn.hidden = false; gn.textContent = '지금 착용: ' + v4GiftName(gk); } else { gn.hidden = true; gn.textContent = ''; } } var gb = v4Dom('v4f-gift'); if (gb) gb.textContent = gk ? '회수하기' : '꾸며주기'; } catch (eGt) {}
  }
  function v4FeedShow(d, id){
    V4FEED.id = id || d.id || '';
    V4FEED.dog = d; V4FEED.photos = d.id ? v4FeedPhotos(d.id) : []; V4FEED.idx = 0;
    try { v4PhotosDbLoad(false); } catch (ePhL) {}
    v4FeedRender();
    var el = v4Dom('v4feed'); if (!el) return;
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    v4OvlAdd('feed');
    try { v4Duck(0, 700); } catch (eDk) {}
  }
  function v4FeedOpen(id){
    var d = v4DogById(id); if (!d) return false;
    v4FeedShow(d, id);
    return true;
  }
  function v4FeedOpenByName(name){
    var n = String(name || '').trim(); if (!n) return false;
    var rows = V4DOGS.rows || [];
    for (var i = 0; i < rows.length; i++) if (rows[i].name === n){ v4FeedOpen(rows[i].id); return true; }
    v4FeedShow({ id: '', name: n, room: 'yard', absent: false, note: '', gift: '' }, '');
    return true;
  }
  function v4FeedMemoEdit(open){
    var dog = V4FEED.dog; if (!dog || !dog.id) return;
    if (open && !v4CanEditMemo(dog)) return;   // 2027-01-02: 로그아웃은 메모 편집칸이 열리지 않는다
    var mb = v4Dom('v4f-memo'), me = v4Dom('v4f-memo-edit'), inp = v4Dom('v4f-memo-input');
    if (!me || !inp) return;
    if (open){
      var rowM = v4DogById(dog.id);
      inp.value = String(rowM ? (rowM.memo || '') : (dog.memo || ''));
      me.hidden = false; if (mb) mb.hidden = true;
      try { inp.focus(); } catch (e0) {}
    } else {
      me.hidden = true;
      if (mb) mb.hidden = !(dog.id && (v4CanEditMemo(dog) || String((v4DogById(dog.id) || {}).memo || '').trim()));
    }
  }
  function v4FeedMemoSave(){
    var dog = V4FEED.dog; if (!v4CanEditMemo(dog)) return;
    var inp = v4Dom('v4f-memo-input'), btn = v4Dom('v4f-memo-save');
    if (!inp || V4FEED.memoBusy) return;
    var raw = String(inp.value || '').trim().slice(0, 60);
    if (typeof sbPatch !== 'function'){
      try { if (typeof v4ToastOver === 'function') v4ToastOver('저장에 실패했어요 — 잠시 뒤 다시 시도해 주세요', 2400, 'memofail'); } catch (eT0) {}
      return;
    }
    V4FEED.memoBusy = true;
    if (btn){ btn.disabled = true; btn.textContent = '저장 중…'; }
    var done = function(ok){
      V4FEED.memoBusy = false;
      if (btn){ btn.disabled = false; btn.textContent = '저장'; }
      if (!ok){
        try { if (typeof v4ToastOver === 'function') v4ToastOver('저장에 실패했어요 — 잠시 뒤 다시 시도해 주세요', 2400, 'memofail'); } catch (eT) {}
        return;   // 2027-01-02: 실제 실패 = 저장됨 표시 없음 · 입력칸 유지
      }
      dog.memo = raw;
      var row = v4DogById(dog.id); if (row) row.memo = raw;
      try { if (V4DOGS.rows) localStorage.setItem(V4DOGS.key, JSON.stringify({ ts: V4DOGS.ts || 0, rows: V4DOGS.rows })); } catch (e0) {}
      v4FeedRender();
      try { if (typeof v4ToastOver === 'function') v4ToastOver('아이 정보를 저장했어요', 1600, 'memosave'); } catch (eT1) {}
    };
    try {
      sbPatch('dogs', 'id=eq.' + encodeURIComponent(dog.id), { memo: raw || null }).then(function(){ done(true); }, function(){ done(false); });
    } catch (e1) { done(false); }
  }
  function v4FeedClose(){
    var el = v4Dom('v4feed'); if (!el) return;
    el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
    v4OvlDrop('feed');
    try { v4Duck(1, 700); } catch (eDk) {}
  }
  function v4RosterPick(id){
    var d = v4DogById(id); if (!d) return;
    v4CloseSheet();
    try { v4WalkToDog(d); } catch (e) {}
    v4FeedOpen(id);
  }
  function v4RosterPickNpc(name){
    var n = String(name || '').trim(); if (!n) return;
    v4CloseSheet();
    try {
      (ROSTER.npcs || []).forEach(function(x){
        if (x && x.name === n && x.root && S.human){
          v4EscortCancelEarly('visit');   // 14차 ①
          var px = x.root.position.x, pz = x.root.position.z + 0.55;
          var si = NAV.ready ? navNearestFree(px, pz, 26, true) : -1;
          if (si >= 0){ var sc = navCellXZ(si); px = sc.x; pz = sc.z; }
          startTapWalk(px, pz, true);
        }
      });
    } catch (e) {}
    v4FeedOpenByName(n);
  }
