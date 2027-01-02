/* world3d · js/ui/map-table.js — 배치도 '표로 보기' (실무 배치도 표) · 2027-01-02
   · 지도와 같은 라이브 명단(dogs.room_id)을 읽는다. 옮기기는 로그인한 운영자만, 확인 창을 거쳐 저장.
   · 이 파일에는 function 선언만 둡니다. 값(V4TBL, V4DOGS, NET)은 index.html 본문에 있습니다. */
'use strict';
  function v4TblCan(){ return !!(NET.loggedIn && NET.isAdmin); }
  function v4TblKey(room){
    var r = String(room || '');
    if (r === 'temp1') return 'gani';
    if (r === 'temp2') return 'gani2';
    if (/^L-(T([1-9]|1[0-3])|B([1-9]|1[0-4])|W|C|M-TOP|M-BOT)$/.test(r) || /^R-(T([1-9]|1[0-2])|B([1-9]|1[0-2])|W|C|M-TOP|M-BOT)$/.test(r)) return r;
    if (/^(gani2?|kkomul|jjokomi|cat|office|mungkeu|2-1|2-2|3-1|3-2|3-3|yard|away-academy|away-hospital|adopted|star)$/.test(r)) return r;
    return '__TRAY__';
  }
  function v4TblName(id){
    var m = /^([LR])-([TB])(\d+)$/.exec(id);
    if (m) return (+m[3] + (m[2] === 'T' ? 0 : (m[1] === 'L' ? 13 : 12))) + '번';
    var t = { 'L-W': '창고 통로', 'R-W': '25번', 'L-M-TOP': '중앙 위', 'R-M-TOP': '중앙 위', 'L-M-BOT': '중앙 아래', 'R-M-BOT': '중앙 아래', 'L-C': '통로', 'R-C': '통로',
      gani: '간이견사 1', gani2: '간이견사 2', kkomul: '꼬물이방', jjokomi: '쪼꼬미방', cat: '고양이방', office: '사무실', mungkeu: '뭉크 집', yard: '운동장',
      'away-academy': '학원', 'away-hospital': '병원', adopted: '입양 완료', star: '별이 된 아이', __TRAY__: '임시 이동함' };
    return t[id] || id;
  }
  function v4TblFull(id){ return (id.indexOf('L-') === 0 ? '견사(좌) ' : (id.indexOf('R-') === 0 ? '견사(우) ' : '')) + v4TblName(id); }
  function v4TblTabOf(id){
    if (id.indexOf('L-') === 0) return 'L';
    if (id.indexOf('R-') === 0) return 'R';
    return /^(yard|away-academy|away-hospital|adopted|star|__TRAY__)$/.test(id) ? 'E' : 'S';
  }
  function v4TblByRoom(){
    var by = {};
    (V4DOGS.rows || []).forEach(function(d){ var k = v4TblKey(d.room); (by[k] = by[k] || []).push(d); });
    return by;
  }
  function v4TblCho(s){
    var cho = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
    return String(s || '').replace(/[가-힣]/g, function(c){ return cho.charAt(Math.floor((c.charCodeAt(0) - 0xac00) / 588)); });
  }
  function v4TblHit(name){
    var q = String(V4TBL.q || '').replace(/\s/g, '');
    if (!q) return false;
    return String(name).indexOf(q) >= 0 || (/^[ㄱ-ㅎ]+$/.test(q) && v4TblCho(name).indexOf(q) >= 0);
  }
  function v4TblCell(by, id, tag, extra){
    var ds = by[id] || [];
    var h = '<' + tag + ' class="v42t-cell" data-troom="' + escAttr(id) + '"' + (extra || '') + '><div class="v42t-h">' + escAttr(v4TblName(id)) + (ds.length > 1 ? ' · ' + ds.length : '') + '</div>';
    ds.forEach(function(d){
      h += '<button type="button" class="v42t-nm' + (V4TBL.sel[d.id] ? ' sel' : '') + (v4TblHit(d.name) ? ' hit' : '') + '" data-tdog="' + escAttr(d.id) + '">' + escAttr(d.name || '아이') + '</button>';
    });
    return h + '</' + tag + '>';
  }
  function v4TblPlain(t){ return '<td class="v42t-plain">' + t + '</td>'; }
  function v4TblKennel(by, side){
    var L1 = side === 'L', i;
    var h = '<table class="v42t-k"><colgroup><col><col class="v42t-aisle"><col></colgroup><thead><tr><th>아랫줄 (' + (L1 ? '14~27' : '13~25') + ')</th><th>통로</th><th>윗줄 (' + (L1 ? '1~13' : '1~12') + ')</th></tr></thead><tbody>';
    var aisle = function(n){
      var a = (by[side + '-C'] || []).map(function(d){ return '<button type="button" class="v42t-nm' + (V4TBL.sel[d.id] ? ' sel' : '') + (v4TblHit(d.name) ? ' hit' : '') + '" data-tdog="' + escAttr(d.id) + '">' + escAttr(d.name) + '</button>'; }).join('');
      return '<td class="v42t-plain" rowspan="' + n + '">통<br>로' + a + '</td>';
    };
    if (L1){
      h += '<tr>' + v4TblPlain('창고') + v4TblCell(by, 'L-M-TOP', 'td') + v4TblPlain('창고') + '</tr>';
      for (i = 1; i <= 13; i++) h += '<tr>' + v4TblCell(by, 'L-B' + i, 'td') + (i === 1 ? aisle(14) : '') + v4TblCell(by, 'L-T' + i, 'td') + '</tr>';
      h += '<tr>' + v4TblCell(by, 'L-B14', 'td') + v4TblCell(by, 'L-W', 'td') + '</tr>';
      h += '<tr>' + v4TblPlain('싱크대') + v4TblCell(by, 'L-M-BOT', 'td') + v4TblPlain('사료창고') + '</tr>';
    } else {
      h += '<tr>' + v4TblCell(by, 'R-B1', 'td') + v4TblCell(by, 'R-M-TOP', 'td') + v4TblCell(by, 'R-T1', 'td') + '</tr>';
      for (i = 2; i <= 12; i++) h += '<tr>' + v4TblCell(by, 'R-B' + i, 'td') + (i === 2 ? aisle(11) : '') + v4TblCell(by, 'R-T' + i, 'td') + '</tr>';
      h += '<tr>' + v4TblCell(by, 'R-W', 'td') + v4TblCell(by, 'R-M-BOT', 'td') + v4TblPlain('창고') + '</tr>';
    }
    return h + '</tbody></table>';
  }
  function v4TblBodyHtml(){
    var by = v4TblByRoom();
    var grid = function(cls, ids){ return '<div class="v42t-grid ' + cls + '">' + ids.map(function(id){ return v4TblCell(by, id, 'div'); }).join('') + '</div>'; };
    if (V4TBL.tab === 'L' || V4TBL.tab === 'R') return v4TblKennel(by, V4TBL.tab);
    if (V4TBL.tab === 'S') return '<h4>간이견사</h4>' + grid('two', ['gani', 'gani2']) + '<h4>본동</h4>' + grid('two', ['kkomul', 'cat', 'jjokomi', 'office']) +
      '<h4>2동 · 뭉크 · 3동</h4>' + grid('three', ['2-1', '2-2', 'mungkeu', '3-1', '3-2', '3-3']);
    return grid('one', ['__TRAY__', 'yard', 'away-academy', 'away-hospital', 'adopted', 'star']);
  }
  function v4TblBarHtml(){
    if (!v4TblCan()) return '';
    var n = Object.keys(V4TBL.sel).length;
    var btn = function(act, txt, cls, off){ return '<button type="button" class="v42t-btn ' + (cls || '') + '" data-tact="' + act + '"' + (off ? ' disabled' : '') + '>' + txt + '</button>'; };
    if (V4TBL.ask){
      var a = V4TBL.ask, names = a.moves.map(function(m){ return m.name; }).join(', ');
      return '<div class="v42t-msg"><b>' + escAttr(names) + ' → ' + escAttr(v4TblFull(a.to)) + '</b><br>실제 명단이 바로 바뀌어요.</div><div class="v42t-btns">' +
        (a.others.length ? btn('join', '같이 지내기', 'go') + (a.canSwap ? btn('swap', '자리 바꾸기', 'go') : '') : btn('join', '옮기기', 'go')) + btn('cancel', '취소') + '</div>';
    }
    if (V4TBL.busy) return '<div class="v42t-msg">저장하는 중…</div>';
    if (V4TBL.move === 'pick') return '<div class="v42t-msg">옮길 아이 이름을 누르세요' + (n ? ' · ' + n + '마리 고름' : '') + '</div><div class="v42t-btns">' + btn('dest', '다음: 방 고르기', 'go', !n) + btn('cancel', '취소') + '</div>';
    if (V4TBL.move === 'dest') return '<div class="v42t-msg">옮길 방 칸을 누르세요</div><div class="v42t-btns">' + btn('tray', '임시 이동함으로', 'go') + btn('cancel', '취소') + '</div>';
    return (V4TBL.msg ? '<div class="v42t-msg">' + escAttr(V4TBL.msg) + '</div>' : '') + '<div class="v42t-btns">' + btn('start', '아이 옮기기', 'go') + (V4TBL.undo ? btn('undo', '되돌리기') : '') + '</div>';
  }
  function v4TblRender(){
    var root = v4Dom('v42t'); if (!root || V4TBL.view !== 'table') return;
    var tabs = root.querySelectorAll('[data-ttab]');
    for (var i = 0; i < tabs.length; i++){ var on = tabs[i].getAttribute('data-ttab') === V4TBL.tab; tabs[i].classList.toggle('on', on); tabs[i].setAttribute('aria-selected', on ? 'true' : 'false'); }
    var body = v4Dom('v42t-body'), top = body.scrollTop;
    body.innerHTML = (V4DOGS.rows && V4DOGS.rows.length) ? v4TblBodyHtml() : '<p class="v4d-note">명단을 불러오는 중…</p>';
    body.scrollTop = top;
    v4Dom('v42t-bar').innerHTML = v4TblBarHtml();
  }
  function v4TblView(view){
    var el = v4Dom('v42d'), root = v4Dom('v42t'); if (!el || !root) return;
    V4TBL.view = view === 'table' ? 'table' : 'map';
    var tbl = V4TBL.view === 'table';
    el.classList.toggle('tbl', tbl); root.hidden = !tbl;
    var bs = el.querySelectorAll('[data-v42view]');
    for (var i = 0; i < bs.length; i++){ var on = bs[i].getAttribute('data-v42view') === V4TBL.view; bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-selected', on ? 'true' : 'false'); }
    V4TBL.move = false; V4TBL.sel = {}; V4TBL.ask = null; V4TBL.msg = '';
    if (tbl){
      v4TblRender();
      try { v4DogsLoad(true).then(v4TblRender); } catch (e) {}
    } else {
      try { v4MapApply(); v4MapLabels(); } catch (e2) {}
    }
  }
  function v4TblPlan(to){   // 고른 아이들을 to 로 — 확인 창 준비
    var moves = (V4DOGS.rows || []).filter(function(d){ return V4TBL.sel[d.id] && v4TblKey(d.room) !== to; })
      .map(function(d){ return { id: d.id, name: d.name, from: d.room, to: to }; });
    if (!moves.length){ V4TBL.move = false; V4TBL.sel = {}; v4TblRender(); return; }
    var room = v4TblTabOf(to) !== 'E';
    var others = room ? (v4TblByRoom()[to] || []).filter(function(d){ return !V4TBL.sel[d.id]; }) : [];
    var one = moves.every(function(m){ return v4TblKey(m.from) === v4TblKey(moves[0].from); }) && v4TblTabOf(v4TblKey(moves[0].from)) !== 'E';
    V4TBL.ask = { to: to, moves: moves, others: others, canSwap: one };
    v4TblRender();
  }
  function v4TblSave(moves, isUndo){
    if (!v4TblCan() || V4TBL.busy) return;
    V4TBL.busy = true; V4TBL.ask = null; V4TBL.move = false; V4TBL.sel = {}; V4TBL.msg = ''; v4TblRender();
    var done = [];
    var finish = function(ok){
      V4TBL.busy = false;
      V4TBL.msg = ok ? (isUndo ? '되돌렸어요' : '옮겼어요') : '저장하지 못한 아이가 있어요. 명단을 확인해 주세요.';
      V4TBL.undo = (isUndo && ok) || !done.length ? null : done.map(function(m){ return { id: m.id, name: m.name, from: m.to, to: m.from }; });
      v4TblRender();
      V4DOGS.ts = 0;
      try { v4DogsLoad(true).then(v4TblRender); } catch (e) {}
    };
    var step = function(i){
      if (i >= moves.length){ finish(true); return; }
      var m = moves[i];
      // 그 사이 다른 곳에서 바뀌었으면 덮어쓰지 않는다 (room_id 가 보던 값일 때만)
      var q = 'id=eq.' + encodeURIComponent(m.id) + (m.from ? '&room_id=eq.' + encodeURIComponent(m.from) : '') + '&select=id';
      sbReq('PATCH', 'dogs', q, { room_id: m.to }, 'return=representation').then(function(r){
        if (!r || !r.length){ finish(false); return; }
        var d = v4DogById(m.id); if (d) d.room = m.to;
        done.push(m); step(i + 1);
      }, function(){ finish(false); });
    };
    step(0);
  }
  function v4TblAct(act){
    if (act === 'start'){ V4TBL.move = 'pick'; V4TBL.sel = {}; V4TBL.msg = ''; }
    else if (act === 'cancel'){ V4TBL.move = false; V4TBL.sel = {}; V4TBL.ask = null; }
    else if (act === 'dest'){ V4TBL.move = 'dest'; }
    else if (act === 'tray'){ v4TblPlan('__TRAY__'); return; }
    else if (act === 'undo'){ if (V4TBL.undo) v4TblSave(V4TBL.undo, true); return; }
    else if ((act === 'join' || act === 'swap') && V4TBL.ask){
      var a = V4TBL.ask, list = a.moves.slice();
      if (act === 'swap') a.others.forEach(function(d){ list.push({ id: d.id, name: d.name, from: d.room, to: a.moves[0].from }); });
      v4TblSave(list, false); return;
    }
    v4TblRender();
  }
  function v4TblBind(){
    var el = v4Dom('v42d'), root = v4Dom('v42t'); if (!el || !root || el.__tb) return; el.__tb = true;
    el.addEventListener('click', function(e){
      var t = e.target && e.target.closest ? e.target.closest('[data-v42view],[data-ttab],[data-tact],[data-tdog],[data-troom]') : null;
      if (!t || V4TBL.busy) return;
      if (t.hasAttribute('data-v42view')){ v4TblView(t.getAttribute('data-v42view')); return; }
      if (t.hasAttribute('data-ttab')){ V4TBL.tab = t.getAttribute('data-ttab'); v4Dom('v42t-body').scrollTop = 0; v4TblRender(); return; }
      if (t.hasAttribute('data-tact')){ v4TblAct(t.getAttribute('data-tact')); return; }
      if (V4TBL.ask) return;
      if (V4TBL.move === 'dest'){
        var cell = t.closest('[data-troom]'); if (cell) v4TblPlan(cell.getAttribute('data-troom'));
        return;
      }
      var id = t.getAttribute('data-tdog'); if (!id) return;
      if (V4TBL.move === 'pick'){ if (V4TBL.sel[id]) delete V4TBL.sel[id]; else V4TBL.sel[id] = true; v4TblRender(); return; }
      v4FeedOpen(id);
    });
    v4Dom('v42t-q').addEventListener('input', function(e){
      V4TBL.q = e.target.value;
      var hit = (V4DOGS.rows || []).filter(function(d){ return v4TblHit(d.name); })[0];
      if (hit) V4TBL.tab = v4TblTabOf(v4TblKey(hit.room));
      v4TblRender();
      var h = root.querySelector('.v42t-nm.hit'); if (h) h.scrollIntoView({ block: 'center' });
    });
  }
