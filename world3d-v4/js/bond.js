/* 아이들이 나를 알아보기 (12-30)
   · 접속하면 하루 한 번 한 아이가 뛰어와 말을 건다 — 내가 그 아이에게 남긴 댓글 · 이 기기에서 올린 사진 · 같이 한 산책을 기억해서
     반기는 아이는 매번 바뀐다(요즘 반겨 준 30마리는 쉰다) · 최근에 한 인사말도 쉰다 — 이 기기에만 적는다
   · 말이나 글로 이름만 부르면 그 아이가 견사에서 말풍선과 울음소리로 대답한다 (운동장 아이는 뛰어온다)
   · 쓰다듬기 · 간식 · 산책 마중 때 말투(나이·성격)에 맞는 말과 동작을 3~4개 중에서 고른다
   지키는 것: 읽기만 한다(DB 쓰기 0) · 남의 댓글은 읽지 않는다(user_id = 나) · 게임 저장(v:1)은 건드리지 않고 '말한 날'만 이 기기에 따로 적는다
             · 입양 간 아이 · 별이 된 아이 · 외출한 아이는 말하지 않는다 · 정해 둔 문장뿐이라 비용 0
   동작 파일 assets/anim/react/<체형>.bin (약 55KB) 은 그 체형 아이를 처음 만날 때 1개만 받는다 */
(function(){
  'use strict';
  var G = null, KEY = 'naesaba-bond', DAY = 86400000;
  var M = { uid: null, list: [], busy: false, done: false };   // 내 기억
  var R = null;                                                 // 지금 뛰어온 아이
  var PACK = {}, PT = {}, last = {}, T = { ran: false, next: 0, t0: 0, call: 0 };

  /* ---------- 말투 : 실제 나이가 있으면 나이로, 없으면 이름으로 늘 같은 성격 ---------- */
  function row(name){ return G.dogByName(name); }
  function tone(d){
    if (!d) return 'gentle';
    if (G.isCat(d)) return 'cat';
    var r = row(d.name), rm = r ? String(r.room || '') : '';
    if (rm === 'cat') return 'cat';
    if (rm === 'kkomul' || rm === 'jjokomi') return 'baby';
    if (r && r.age != null){ if (r.age <= 8) return 'baby'; if (r.age >= 84) return 'senior'; }
    return G.hash(d.name || d.key || '') % 2 ? 'lively' : 'gentle';
  }

  /* ---------- 문장 : {w} = 언제 · {n} = 닉네임 ---------- */
  var MEMO = {
    comment: [   // [댓글에 이런 말이 있으면, 이렇게 말한다] — 위에서부터 처음 맞는 줄
      [/힘내|건강|아프|아파|낫|회복|걱정|치료|수술|병원/, ['{w} 걱정해 주셔서 고마워요. 덕분에 힘이 나요!', '{w} 저 챙겨 주신 말, 잊지 않고 있어요']],
      [/보고\s*싶|보고파|그리/, ['{w} 보고 싶다고 하셨죠? 저도 보고 싶었어요!']],
      [/산책|걷|뛰/, ['{w} 산책 얘기 남겨 주셨죠? 오늘 같이 갈래요?']],
      [/입양|가족|임보/, ['{w} 가족 얘기 남겨 주셨죠? 응원해 주셔서 고마워요']],
      [/생일|축하/, ['{w} 축하해 주셔서 고마워요!']],
      [/예쁘|이쁘|이뻐|예뻐|귀엽|귀여|잘생|미모|미남|미녀|사랑스/, ['{w} 예쁘다고 해 주셔서 하루 종일 신났어요!', '{w} 칭찬해 주신 거 봤어요. 헤헤, 쑥스러워요']],
      [/사랑|좋아/, ['{w} 남겨 주신 마음 잘 받았어요. 저도 좋아해요!']],
      [/./, ['{w} 댓글 달아 주셔서 고마워요!', '{n}님, {w} 써 주신 댓글 잘 봤어요!']]
    ],
    photo: ['{w} 올려 주신 사진, 저 정말 귀엽게 나왔죠?', '{w} 사진 올려 주셔서 고마워요!', '{n}님이 찍어 준 제 사진, 마음에 쏙 들어요'],
    walk: ['{w} 같이 산책해서 정말 좋았어요!', '{w} 같이 걸은 길, 아직 기억나요']
  };
  var SAY = {
    run: {
      dog:    ['{n}님이다! 기다렸어요!', '왔어요? 보고 싶었어요!', '반가워서 뛰어왔어요!', '오늘은 제가 마중 나왔어요!', '발소리 듣고 바로 알았어요!', '{n}님, 오늘도 와 줘서 고마워요'],
      baby:   ['우와, 사람이다! 안녕하세요!', '저 이만큼 빨리 뛰어요. 봤어요?', '{n}님, 저랑 놀아요!', '저도 이름 있어요. 불러 봐요!'],
      lively: ['제가 일등으로 왔어요!', '같이 뛰어요! 저 준비됐어요!', '{n}님! 여기예요, 여기!', '꼬리가 저절로 흔들려요!'],
      senior: ['천천히 왔는데 만나서 다행이에요', '오늘도 와 줬군요. 고마워요', '{n}님 얼굴 보니 참 좋네요', '옆에 잠깐 앉아도 될까요?'],
      gentle: ['조금 부끄럽지만 인사하러 왔어요', '안녕하세요, 저 기억해 줄래요?', '{n}님 옆에 있으면 마음이 놓여요', '한 번만 쓰다듬어 줄래요?'],
      cat:    ['왔어요? 기다린 건 아니고요', '{n}님 냄새가 나서 와 봤어요', '지나가다 들른 거예요', '오늘은 제가 인사해 줄게요', '특별히 나와 준 거예요, 알죠?', '무릎 비어 있어요?']
    },
    morn:  { dog: ['좋은 아침이에요! 잘 잤어요?', '아침부터 만나니 기분 좋아요!'], cat: ['아침이네요. 밥은 먹었어요?'] },
    night: { dog: ['늦은 시간에 와 줬네요. 고마워요', '자기 전에 얼굴 보니 좋아요'], cat: ['밤에는 제가 더 쌩쌩해요'] },
    call:  { baby: ['네! 저 여기 있어요!', '저요? 저 불렀어요?'], lively: ['여기요, 여기! 기다리고 있었어요!', '저 불렀죠? 얼른 와요!'], senior: ['여기 있어요. 기다리고 있었어요', '목소리만 들어도 알지요'], gentle: ['저 여기 있어요', '불러 줘서 고마워요. 기다렸어요'], cat: ['야옹, 여기 있어요', '들었어요. 이쪽으로 와요'] },
    call2: { dog: ['오늘 놀러 와 줄 거죠?', '제 이름 기억해 줘서 고마워요', '조금만 더 가까이 와요!'], cat: ['간식 있으면 갈지도요', '또 불러도 돼요'] },
    walk:  { dog: ['산책이다! 같이 가요!', '저 데리러 온 거예요?', '오늘은 제 차례네요!'], cat: ['나가는 거예요? 좋아요'] },
    pet:   { baby: ['헤헤, 간지러워요', '또또! 또 해 줘요'], lively: ['거기예요, 거기!', '기분 최고예요!'], senior: ['아이고, 시원하네요', '손이 참 따뜻해요'], gentle: ['손길이 참 좋아요', '조금만 더 해 주세요'], cat: ['그르릉~', '턱 밑도 부탁해요'] },
    treat: { baby: ['냠냠! 맛있어요', '하나 더 없어요?'], lively: ['우와, 간식이다! 최고!', '냠냠! 힘이 솟아요'], senior: ['잘 먹었어요, 고마워요', '음, 이 맛이지요'], gentle: ['아껴 먹을게요, 고마워요', '냠냠! 고마워요'], cat: ['음, 합격이에요', '냠냠. 또 줘도 돼요'] },
    bye:   { dog: ['또 올게요! 이따 봐요', '집에 가 있을게요. 또 불러 줘요!'], cat: ['그럼 난 이만', '또 올게요'] }
  };
  /* 동작 : '*' = 3D 동작 파일(구르기 · 배 보이기 · 놀자 · 손 주기 · 멍멍 · 앉기 · 기지개), 나머지는 코드 동작. 파일이 아직이면 ALT 로 */
  var POOL = {
    baby:   { pet: ['*roll', '*belly', '*paw', 'tilt'], treat: ['hop', 'spin', '*play', '*bark'] },
    lively: { pet: ['*roll', '*play', '*belly', 'hop'], treat: ['spin', 'hop', '*play', '*roll'] },
    senior: { pet: ['*belly', '*sit', '*paw', 'stretch'], treat: ['*sit', '*paw', 'bow', '*bark'] },
    gentle: { pet: ['*belly', '*paw', '*sit', 'tilt'], treat: ['*paw', '*play', '*sit', 'hop'] },
    cat:    { pet: ['*stretch', 'tailcurl', 'groom', '*sit'], treat: ['groom', 'tailcurl', '*sit', '*stretch'] }
  };
  var ALT = { roll: 'spin', belly: 'stretch', play: 'bow', paw: 'paw', bark: 'hop', sit: 'squat', stretch: 'stretch' };

  function pick(a, slot){   // 바로 앞에 나온 것은 빼고 고른다
    if (!a || !a.length) return '';
    var i = (Math.random() * a.length) | 0; if (a.length > 1 && a[i] === last[slot]) i = (i + 1) % a.length;
    return (last[slot] = a[i]);
  }
  function nick(){ var p = G.NET.loggedIn && G.NET.profile; return p ? String(p.nickname || '').trim().slice(0, 10) : ''; }
  function when(at){   // 새벽 4시 기준 날짜로 — 오늘 · 어제 · N일 전에 · M월 D일에
    var d0 = Math.floor((Date.now() + 5 * 3600000) / DAY), d1 = Math.floor((at + 5 * 3600000) / DAY), n = d0 - d1;
    if (n <= 0) return '아까'; if (n === 1) return '어제'; if (n < 7) return n + '일 전에';
    var a = new Date(at + 9 * 3600000), b = new Date(Date.now() + 9 * 3600000);
    return (a.getUTCFullYear() !== b.getUTCFullYear() ? '작년 ' : '') + (a.getUTCMonth() + 1) + '월 ' + a.getUTCDate() + '일에';
  }
  function fill(s, at){ return s.replace('{n}', nick()).replace('{w}', at ? when(at) : '지난번에'); }
  function choose(a, slot){ return pick(nick() ? a : a.filter(function(s){ return s.indexOf('{n}') < 0; }), slot); }
  function greet(d){   // 뛰어온 아이의 첫 인사 : 공통 + 말투 + 아침·밤 인사 중에서, 최근에 한 말은 빼고
    var t = tone(d), c = t === 'cat', h = new Date(Date.now() + 9 * 3600000).getUTCHours(), a = c ? SAY.run.cat : SAY.run.dog.concat(SAY.run[t]);
    if (h >= 5 && h < 11) a = a.concat(SAY.morn[c ? 'cat' : 'dog']); else if (h >= 21 || h < 4) a = a.concat(SAY.night[c ? 'cat' : 'dog']);
    var L = store().lines || [], b = a.filter(function(s){ return L.indexOf(s) < 0; }), s = choose(b.length > 1 ? b : a, 'run') || choose(a, 'run');
    keep(function(o){ o.lines = [s].concat(L).slice(0, 12); }); return fill(s);
  }
  function plain(d, ev){ if (ev === 'run') return greet(d); var p = SAY[ev], t = tone(d); return fill(choose(p[t] || (t === 'cat' ? p.cat : p.dog), ev)); }

  /* ---------- 내 기억 읽기 ---------- */
  function store(){ var s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} return s && s.said ? s : { day: '', said: {} }; }
  function keep(fn){ var s = store(); fn(s); var ks = Object.keys(s.said).sort(function(a, b){ return s.said[b] - s.said[a]; }).slice(0, 80), o = {}; ks.forEach(function(k){ o[k] = s.said[k]; }); s.said = o; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var saidNow = {};   // 테스트 페이지는 들어올 때마다 다시 보여 주려고 화면에만 적는다
  function said(id){ if (saidNow[id]) return true; if (G.test) return false; var t = store().said[id]; return !!t && Date.now() - t < 20 * DAY; }
  function mark(id){ saidNow[id] = 1; if (!G.test) keep(function(s){ s.said[id] = Date.now(); }); }
  function uid(){ return G.NET.loggedIn && G.NET.user ? String(G.NET.user.id) : ''; }
  function load(){   // 로그인한 사람이 바뀔 때 1번만
    var u = uid(); if (M.uid === u || M.busy) return;
    M.uid = u; M.list = []; M.done = !u; if (!u) return;
    M.busy = true;
    try {   // 앱(v4)이 사진을 올릴 때 이 기기에 적어 둔 기록
      var o = (JSON.parse(localStorage.getItem('naesaba_v4_my_photos') || '{}').owners || {})['u:' + u] || {}, ts = JSON.parse(localStorage.getItem('naesaba_v4_photo_ts') || '{}');
      Object.keys(o).forEach(function(id){ if (o[id] && o[id].length && ts[id] > 0) M.list.push({ kind: 'photo', id: 'p:' + id + ':' + ts[id], dog: id, at: +ts[id] }); });
    } catch (e) {}
    var end = function(rows){
      M.busy = false; if (M.uid !== u) return;
      (Array.isArray(rows) ? rows : []).forEach(function(c){ var at = Date.parse(c.created_at); if (c.dog_id && at) M.list.push({ kind: 'comment', id: 'c:' + c.id, dog: String(c.dog_id), at: at, text: String(c.content || '') }); });
      M.list.sort(function(a, b){ return b.at - a.at; }); M.done = true;
    };
    G.sbGet('dog_comments', 'select=id,dog_id,content,created_at&user_id=eq.' + encodeURIComponent(u) + '&order=created_at.desc&limit=12').then(end, function(){ end(null); });
  }
  function here(r){ return !!(r && r.room && !r.absent && r.room !== 'star' && r.room !== 'adopted' && !/^away-/.test(r.room)); }
  function memOf(name){   // 이 아이에 대해 아직 말하지 않은 가장 새 기억
    if (M.uid !== uid()) return null;
    var r = row(name); if (!here(r)) return null;
    for (var i = 0; i < M.list.length; i++) if (M.list[i].dog === r.id && !said(M.list[i].id)) return M.list[i];
    return null;
  }
  function memSay(m){
    mark(m.id); var a = MEMO[m.kind];
    if (m.kind === 'comment') a = MEMO.comment.filter(function(q){ return q[0].test(m.text || '.'); }).concat([MEMO.comment[MEMO.comment.length - 1]])[0][1];
    return fill(choose(a, 'mem'), m.at);
  }
  function say(d, ev){ var m = ev === 'treat' || ev === 'bye' ? null : memOf(d.name); return m ? memSay(m) : plain(d, ev); }

  /* ---------- 동작 파일 ---------- */
  var MOTION = /\/world3d-test\//.test(location.pathname);   // ITHappy 반응 동작은 아직 테스트 페이지에만 (파일도 거기에만) · 그 밖은 코드 동작
  function prep(type){
    if (!type || PT[type] || !G || !MOTION) return PT[type] || null;
    return (PT[type] = fetch('assets/anim/react/' + type + '.bin?v=1').then(function(r){ if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function(buf){
      var T3 = window.THREE, n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), D = new Int16Array(buf, 4 + n), o = 0, out = {};
      H.clips.forEach(function(c){
        var tm = new Float32Array(c.k), tr = [], i, j;
        for (i = 0; i < c.k; i++) tm[i] = i * c.d / (c.k - 1);
        var take = function(b, k){ var v = new Float32Array(k * 4); for (j = 0; j < v.length; j++) v[j] = D[o++] / 32767; tr.push(new T3.QuaternionKeyframeTrack(H.b[b] + '.quaternion', k === 1 ? [0] : tm, v)); };
        c.c.forEach(function(b){ take(b, 1); }); c.a.forEach(function(b){ take(b, c.k); });
        var p = new Float32Array(c.k * 3); for (j = 0; j < p.length; j++) p[j] = c.p0[j % 3] + (D[o++] + 32767) / 65534 * c.pr[j % 3];
        tr.push(new T3.VectorKeyframeTrack(H.hip + '.position', tm, p));
        out[c.n] = new T3.AnimationClip('R_' + c.n, c.d, tr);
      });
      return (PACK[type] = out);
    }).catch(function(){ PT[type] = null; return null; }));
  }
  function clip(d, nm){   // 이 아이에게 동작을 붙인다 (이미 붙었으면 그대로)
    var p = PACK[d.type], k = 'R_' + nm; if (!p || !p[nm] || !d.mixer || !d.actions) return '';
    if (!d.actions[k]) d.actions[k] = d.mixer.clipAction(p[nm]);
    return k;
  }
  function act(d, nm){   // 동작 1개. 돌려주는 값 = 걸리는 초 (0 = 못 했다)
    if (nm.charAt(0) === '*'){
      nm = nm.slice(1); var k = clip(d, nm), len = k ? PACK[d.type][nm].duration : 0;
      if (k && (d === G.ESCORT.guest ? G.strollClip(k, len + 0.35, ALT[nm]) : G.trick(d, k))) return len;
      nm = ALT[nm];
    }
    G.seq(d, [[nm, nm === 'hop' ? 0.9 : 1.5], ['wag', 1.4]]); return 2.4;
  }
  function react(d, ev){ prep(d.type); return act(d, pick(POOL[tone(d)][ev], ev)) > 0; }

  /* ---------- 뛰어오기 ---------- */
  function body(r){   // 명단의 아이 → 화면에서 움직일 몸
    var i, n = G.ROSTER.npcs, k = G.ROSTER.kennels[r.room === 'R-B12' ? 'R-B11' : r.room];
    if (!k) for (i = 0; i < n.length; i++) if (n[i].name === r.name && !n[i].bond) return { d: n[i], npc: true };
    if (!k && G.V52.rooms[r.room]) k = G.roomK(r.room, r.name);
    return k && !k.guestOut && G.kenGuest(k, r.name) ? { k: k } : null;
  }
  function leg(a, b){ var q = G.plan(a.x, a.z, b.x, b.z); return q && q.length ? q : [{ x: b.x, z: b.z }]; }
  function spot(from, at, rad){   // 사람 앞(at 이 있으면 장난감 앞), 아이가 오는 쪽
    var h = at || G.S.human.root.position, a = Math.atan2(from.x - h.x, from.z - h.z), i, s;
    for (i = 0; i < 9; i++){ var b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5; s = { x: h.x + Math.sin(b) * (rad || 0.44), z: h.z + Math.cos(b) * (rad || 0.44) }; if (G.reach(s.x, s.z)) return s; }
    return null;
  }
  function toySpot(from, toy){ return spot(from, toy, 0.22) || spot(from, toy, 0.44); }
  function start(r, why, toy){
    if (R || !G.S.human) return false;
    var b = body(r); if (!b) return false;
    var d = b.d, k = b.k, goal, path;
    if (d){
      if (!d.model || d.trick || (G.V4PET.cur && G.V4PET.cur.d === d)) return false;
      goal = toy ? toySpot(d.root.position, toy) : spot(d.root.position); if (!goal) return false; path = leg(d.root.position, goal);
    } else {
      goal = toy ? toySpot({ x: k.doorX, z: k.doorZ }, toy) : spot({ x: k.doorX, z: k.doorZ }); if (!goal) return false;
      d = G.makeGuest(k, r.name); if (!d) return false;
      d.key = 'bond:v'; d.npc = true; d.visitor = true; d.home = { x: k.cx, z: k.cz }; d.waitU = 900; d.roam = 0;
      G.adopt(d); d.root.visible = false;   // 털무늬까지 입은 뒤에 보인다
      var _out = null, _last = null, _tail = null;
      try { _out = k.room52 ? (typeof v52EscOut === 'function' ? v52EscOut(k) : null) : (typeof v4RouteOutTo === 'function' ? v4RouteOutTo(k) : null); } catch (eRo) {}
      if (!_out || !_out.length) _out = G.routeOut(k, goal);
      _last = _out.length ? _out[_out.length - 1] : { x: k.doorX, z: k.doorZ };
      try { _tail = G.plan ? G.plan(_last.x, _last.z, goal.x, goal.z) : null; } catch (ePl) {}
      var _step = (typeof v4KenDoorStep === 'function') ? v4KenDoorStep(k) : null;   // 문 밖 한 걸음 강제 경유 (벽 뚫고 나옴 방지)
      path = (k.room52 ? [{ x: k.inX, z: k.inZ }, { x: k.doorX, z: k.doorZ }] : [{ x: k.cx, z: k.cz }, { x: k.inX, z: k.inZ }, { x: k.doorX, z: k.doorZ }]).concat(_step ? [_step] : [], _out, k.room52 && _tail && _tail.length ? _tail : []);
      (k.items || []).forEach(function(it){ if (it.name === r.name) b.item = it; });
    }
    d.bond = true; prep(d.type);
    R = { d: d, k: k || null, item: b.item || null, home: { x: d.home.x, z: d.home.z }, path: path, i: 0, phase: 'come', goal: goal, toy: toy || null, zoomed: !!toy, t: 0, spd: 0, why: why, ok: !k, re: 0, until: 0, chat: 0 };
    return true;
  }
  function drop(){   // 제자리로 — 데려온 몸은 치우고 견사 아이를 다시 보인다
    var r = R; R = null; if (!r) return;
    r.d.bond = false; if (r.ask) G.unask(r.ask);
    if (r.k){ G.unadopt(r.d); if (r.item && !r.k.guestOut) r.item.root.visible = true; } else r.d.waitU = 1500;
  }
  function goHome(){
    if (!R || R.phase === 'home') return;
    var p = R.d.root.position, k = R.k; R.phase = 'home'; R.i = 0; R.t = 0; R.top = 0;
    G.bubble(R.d.key, plain(R.d, 'bye'), 2200); if (R.ask) G.unask(R.ask);
    try { v4CutEarlyEnd(); } catch (eZe) {}
    R.path = k ? G.routeIn(k, p.x, p.z).concat(k.room52 ? [{ x: k.doorX, z: k.doorZ }, { x: k.inX, z: k.inZ }, { x: k.cx, z: k.cz }] : [{ x: k.doorX, z: k.doorZ }, { x: k.cx, z: k.cz }]) : leg(p, R.home);
  }
  function anim(d, run, dt){
    var nm = run ? G.fastName(d) || 'Walk' : 'Idle', a = d.actions && d.actions[nm]; if (!a || d.trick) return;
    if (d.cur !== a){ if (d.cur) d.cur.fadeOut(0.18); d.cur = a; a.reset().fadeIn(0.18).play(); }
    if (run) a.setEffectiveTimeScale(G.fastTs(nm, R.spd));
  }
  function turn(d, yaw, dt){ var q = Math.atan2(Math.sin(yaw - d.root.rotation.y), Math.cos(yaw - d.root.rotation.y)); d.root.rotation.y += Math.max(-9 * dt, Math.min(9 * dt, q)); return Math.abs(q); }
  function move(dt){   // 길을 따라 달린다. 도착하면 true
    var d = R.d, p = d.root.position, w = R.path[R.i]; if (!w) return true;
    var left = Math.hypot(w.x - p.x, w.z - p.z); for (var i = R.i; i < R.path.length - 1; i++) left += Math.hypot(R.path[i + 1].x - R.path[i].x, R.path[i + 1].z - R.path[i].z);
    if (!R.top) R.top = Math.max(1.5, Math.min(2.8, left / 7));   // 먼 견사에서 와도 10초 안에
    R.spd += (Math.min(R.top, 0.35 + left * 1.6) - R.spd) * Math.min(1, 5 * dt);
    var st = R.spd * dt, dx = w.x - p.x, dz = w.z - p.z, l = Math.hypot(dx, dz);
    while (l <= st){ p.x = w.x; p.z = w.z; st -= l; w = R.path[++R.i]; if (!w){ R.spd = 0; return true; } dx = w.x - p.x; dz = w.z - p.z; l = Math.hypot(dx, dz); }
    p.x += dx / l * st; p.z += dz / l * st; turn(d, Math.atan2(dx, dz), dt); return false;
  }
  function tick(dt, now){
    if (!G) return;
    if (now >= T.next){ T.next = now + 500; slow(now); }
    if (!R) return;
    var d = R.d, h = G.S.human && G.S.human.root.position; if (!d.root.parent || !h){ drop(); return; }
    d.tgt = null; d.waitU = Math.max(d.waitU || 0, 900); R.t += dt;
    if (R.k && G.ESCORT.k && (G.ESCORT.k === R.k || G.ESCORT.k.id === R.k.id)){ drop(); return; }   // 바로 그 견사로 데리러 갔다
    if (!R.ok){
      if (R.t > 15){ drop(); return; } if (!d.model || !G.coat(d) && R.t < 6) return;
      R.ok = true; d.root.visible = true; if (R.item) R.item.root.visible = false;
    }
    var pet = G.V4PET.cur && G.V4PET.cur.d === d;
    if (pet){ if (R.phase === 'come' || R.phase === 'follow' || R.phase === 'toy') R.phase = 'stay'; else if (R.phase === 'home') R.phase = 'stay'; R.until = Math.max(R.until, now + 40000); return; }   // 쓰다듬는 동안은 그쪽이 움직인다
    if (R.phase !== 'home' && (G.S.strolling || G.ESCORT.phase !== 'idle' || G.V52.active)){ goHome(); return; }
    if (R.phase === 'come'){
      if (R.k && !R.k.room52){
        var _px = d.root.position.x, _pz = d.root.position.z;
        if (!R.leftK && G.inCorridor && G.inCorridor(_px, _pz)) R.leftK = true;
        if (R.leftK && !R.rerouted && G.inCorridor && !G.inCorridor(_px, _pz)){
          R.rerouted = true; var _sp = R.toy ? R.goal : spot(d.root.position);
          if (_sp){ R.goal = _sp; R.path = leg(d.root.position, _sp); R.i = 0; R.re = 0; }
        } else if (!R.toy && R.rerouted && G.inCorridor && !G.inCorridor(_px, _pz) && now > (R.re || 0)){
          R.re = now + 700;
          if (Math.hypot(h.x - R.goal.x, h.z - R.goal.z) > 0.9){ var _sp2 = spot(d.root.position); if (_sp2){ R.goal = _sp2; R.path = leg(d.root.position, _sp2); R.i = 0; } }
        }
      }
      if (R.t > 45){ goHome(); return; }
      if (!R.zoomed && R.ok && G.S.camera && d.root){
        var _dx = d.root.position.x - h.x, _dz = d.root.position.z - h.z, _dd = Math.hypot(_dx, _dz);
        if (_dd < 3.2){
          try { var _zp = new THREE.Vector3(d.root.position.x, d.root.position.y + (d.height || 0.45) * 0.6, d.root.position.z).project(G.S.camera); if (_zp.z < 1 && Math.abs(_zp.x) < 0.92 && Math.abs(_zp.y) < 0.92){ R.zoomed = true; if (G.zoom) G.zoom(); } } catch (eZc) {}
        }
      }
      var on = !move(dt); anim(d, on, dt); if (on) return;
      if (R.toy){
        var _q = d.root.position;
        if (!R.toyFix && Math.hypot(_q.x - R.goal.x, _q.z - R.goal.z) > 0.15){ R.toyFix = 1; R.path = leg(_q, R.goal); R.i = 0; return; }
        R.phase = 'toy'; R.until = now + 13000; R.next = 0; return;
      }
      R.phase = 'stay'; R.until = now + 40000; R.chat = 0; R.t = 0; R.greet = false;
    }
    if (R.phase === 'toy'){   // 장난감 앞에서 덮치고 · 엎드려 놀자 하고 · 앞발질 — 13초 놀고 돌아간다
      if (d.trick) return;
      if (now > R.until){ goHome(); return; }
      if (now >= R.next){
        anim(d, false, dt); d.root.rotation.y = Math.atan2(R.toy.x - d.root.position.x, R.toy.z - d.root.position.z);
        if (!R.next){ G.bark(d); G.bubble(d.key, '신난다!', 2200); }
        G.seq(d, [['pounce', 1.1], ['bow', 1.5], ['paw', 1.3], ['hop', 0.9], ['wag', 1.4]]); R.next = now + 6400;
      }
      return;
    }
    if (R.phase === 'stay'){
      if (!R.zoomed && R.ok && G.S.camera && d.root){
        try {
          var pv = new THREE.Vector3(d.root.position.x, d.root.position.y + (d.height || 0.45) * 0.6, d.root.position.z).project(G.S.camera);
          if (pv.z < 1 && Math.abs(pv.x) < 0.8 && Math.abs(pv.y) < 0.8){ R.zoomed = true; if (G.zoom) G.zoom(); }
        } catch (eZv) {}
      }
      if (!d.trick){
        anim(d, false, dt);
        var _hy = Math.atan2(h.x - d.root.position.x, h.z - d.root.position.z);
        if (G.S && G.S.camera){ var _cy = Math.atan2(G.S.camera.position.x - d.root.position.x, G.S.camera.position.z - d.root.position.z), _dy = ((_cy - _hy + Math.PI * 3) % (Math.PI * 2)) - Math.PI; _hy += Math.max(-0.7, Math.min(0.7, _dy)) * 0.62; }
        var q = turn(d, _hy, dt); if (!R.greet && q < 0.25) hello(now);
      }
      var _sd = Math.hypot(h.x - d.root.position.x, h.z - d.root.position.z);
      if (_sd > 2.1 && !d.trick){ R.phase = 'follow'; R.followUntil = now + 30000; try { if (R.ask) G.unask(R.ask); } catch (eFu) {} }
      else if (now > R.until && !d.trick) goHome();
      return;
    }
    if (R.phase === 'follow'){
      if (now > R.followUntil){ goHome(); return; }
      var hx = h.x, hz = h.z, hyaw = S.human.root.rotation.y;
      var tx = hx - Math.sin(hyaw) * 0.75 + Math.cos(hyaw) * 0.28, tz = hz - Math.cos(hyaw) * 0.75 - Math.sin(hyaw) * 0.28;
      var fdx = tx - d.root.position.x, fdz = tz - d.root.position.z, fdd = Math.hypot(fdx, fdz);
      var fdist = Math.hypot(hx - d.root.position.x, hz - d.root.position.z);
      if (fdist > 1.15 && fdd > 0.05){
        var fp = d.root.position;   // 곧장 가지 않고 벽을 돌아서 따라온다
        if (now > (R.fpAt || 0)){ R.fpAt = now + 600; R.fpath = leg(fp, { x: tx, z: tz }); R.fi = 0; }
        var w = R.fpath[R.fi];
        while (w && R.fi < R.fpath.length - 1 && Math.hypot(w.x - fp.x, w.z - fp.z) < 0.06) w = R.fpath[++R.fi];
        var wx = w.x - fp.x, wz = w.z - fp.z, wl = Math.hypot(wx, wz);
        if (wl > 0.02){
          var fsp = Math.min(wl, 1.25 * dt);
          fp.x += wx / wl * fsp; fp.z += wz / wl * fsp;
          turn(d, Math.atan2(wx, wz), dt); anim(d, true, dt);
        } else anim(d, false, dt);
      } else { anim(d, false, dt); turn(d, Math.atan2(hx - d.root.position.x, hz - d.root.position.z), dt); }
      return;
    }
    if (move(dt)){ anim(d, false, dt); drop(); } else anim(d, true, dt);
  }
  function hello(now){
    var d = R.d, nm = G.nameSay(d.name); R.greet = true;
    G.bubble(d.key, R.why === 'walked' && !memOf(d.name) ? fill(choose(MEMO.walk, 'mem'), R.walkedAt) : say(d, 'run'), 4600);
    G.bark(d); act(d, G.isCat(d) ? 'tailcurl' : '*bark'); if (!G.S.tapActive) G.face(d.root.position.x, d.root.position.z);
    R.ask = nm + (G.batchim(nm) ? '이가' : '가') + ' 알아보고 뛰어왔어요';
    if (G.ask3) G.ask3(d, R.ask, 600000); else G.ask(R.ask, '쓰다듬기', function(){ if (d.bond) G.tap(d); }, 12000);
  }
  function startWalkWith(d){
    var r = R; if (!r || r.d !== d) return false;
    var k = r.k; if (r.ask) G.unask(r.ask);
    R = null; d.bond = false; try { d.waitU = 999999; d.tgt = null; } catch (e0) {}
    try {
      if (typeof ESCORT !== 'undefined'){
        ESCORT.k = k || null; ESCORT.guest = d; ESCORT.guestName = d.name || ''; ESCORT.phase = 'stroll'; ESCORT.path = null; ESCORT.greet = null; ESCORT.t = 0; ESCORT.walkId = ''; ESCORT.queued = true;
        S.edgeDog = d; S.strollGuest = d;
      }
      if (k){ k.guestOut = true; (k.items || []).forEach(function(it){ it.root.visible = false; }); }
      if (typeof v4WalkRewardStart === 'function'){} 
      if (typeof startStrollPlain === 'function') startStrollPlain();
      try { if (typeof v4SyncWalkBtn === 'function') v4SyncWalkBtn(); } catch (e1) {}
    } catch (e) { return false; }
    return true;
  }
  /* 하루 한 번 (테스트 페이지는 들어올 때마다) — 화면이 한가할 때 */
  function slow(now){
    if (!T.t0) T.t0 = now;
    load(); if (R && R.k && R.ok) G.coat(R.d);
    if (T.ran || R || now - T.t0 < 4000 || !G.free()) return;
    if ((!G.NET.authReady || !M.done || !G.rows()) && now - T.t0 < 15000) return;
    if (!G.test && store().day === G.dayKey()){ T.ran = true; return; }
    var seen = store().seen || [], used = {}, ok = false;
    var go = function(r, why, name){   // 요즘 반겨 준 아이와 이미 물어본 아이는 건너뛴다
      var n = name || r && r.name; if (ok || !n || used[n] || seen.indexOf(n) >= 0 || r && !here(r)) return;
      used[n] = 1; ok = start(r || { name: n, room: '' }, why); if (ok) keep(function(s){ s.seen = [n].concat(seen).slice(0, 30); });
    };
    M.list.forEach(function(m){ if (!said(m.id)) go(G.dogById(m.dog), 'mem'); });
    var w = G.walked() || {}; Object.keys(w).filter(function(k){ return +w[k] > 0; }).sort(function(a, b){ return w[b] - w[a]; }).slice(0, 6).forEach(function(k){ if (ok) return; go(G.dogById(k) || row(k), 'walked'); if (ok) R.walkedAt = +w[k]; });   // 요즘 같이 산책한 아이
    var all = G.ROSTER.npcs.filter(function(x){ return x.model && !x.bond; }).map(function(x){ return x.name; }).concat((G.rows() || []).filter(here).map(function(r){ return r.name; }));
    for (var c = 0; c < 2 && !ok; c++){   // 아무 아이나. 다 쉬는 중이면 바로 앞 아이만 뺀다
      for (var i = 0; i < 40 && !ok && all.length; i++){ var nm = all[(Math.random() * all.length) | 0]; go(row(nm), 'hi', nm); }
      seen = seen.slice(0, 1);
    }
    if (ok){ T.ran = true; if (!G.test) keep(function(s){ s.day = G.dayKey(); }); }
  }

  /* ---------- 이름 부르기 ---------- */
  var spotAt = null;   // 몸이 안 보이는 아이의 말풍선 자리
  function call(q){   // q = { name, room, dogId }
    var now = performance.now(), nm = G.nameSay(q.name), g = G.ESCORT.guest, d = null, key = '', k, i;
    if (now - T.call < 1200) return true; T.call = now;
    if (R && R.d.name === q.name) d = R.d;
    else if (g && g.name === q.name) d = g;
    else {
      var L = (G.V52.dogs[q.room] || []).concat(G.ROSTER.dogs);
      for (i = 0; i < L.length && !d; i++) if (L[i].name === q.name && L[i].root && L[i].root.visible !== false && (!q.room || !L[i].kennel || L[i].kennel.id === q.room)) d = L[i];
    }
    var who = d || { name: q.name, type: G.typeFor(q.name, q.room) };
    if (d) key = d === g ? 'guest' : d.key;
    else {
      k = G.ROSTER.kennels[q.room === 'R-B12' ? 'R-B11' : q.room]; var rm = G.V52.rooms[q.room];
      spotAt = k ? { x: k.cx, y: 0.5, z: k.cz } : rm ? { x: rm.inSpot.x, y: 0.5, z: rm.inSpot.z } : null; if (spotAt) key = 'bond:at';
    }
    G.bark(who);
    if (key) G.bubble(key, plain(who, 'call'), 3000, true);
    if (d && (d.model || d.sharp)) (d.inside || d === g) ? G.seq(d, [['wag', 1.6]]) : react(d, 'treat');
    if (d && (d === g || R && d === R.d)) return true;
    if (d && d.npc && !d.trick && G.free() && start({ name: q.name, room: '' }, 'call')) return true;
    if (key) G.later(3100, function(){ var m = memOf(q.name); G.bubble(key, m ? memSay(m) : plain(who, 'call2'), 3600, true); });
    G.toast((key ? nm + ' 보러 가기 ›' : nm + (G.batchim(nm) ? '이가' : '가') + ' 대답했어요 · 보러 가기 ›'), function(){ G.visit(q); }, 7000, 'bond:call');
    return true;
  }

  /* ---------- 장난감 놀이 ---------- */
  function play(q, toy){   // q = { name, room } · toy = { x, z } · 못 나오면 false
    if (!G || !G.S.human) return false;
    if (R){
      if (R.d.name === q.name && R.phase !== 'home'){
        var s = toySpot(R.d.root.position, toy); if (!s) return false;
        if (R.ask) G.unask(R.ask);
        if (R.phase !== 'come'){ R.path = leg(R.d.root.position, s); R.i = 0; R.top = 0; }
        R.toy = toy; R.goal = s; R.toyFix = 0; R.zoomed = true; R.t = 0; R.phase = 'come';
        return true;
      }
      drop();
    }
    return start(q, 'toy', toy);
  }
  function stopPlay(){ if (!R || !R.toy || R.phase === 'home') return false; goHome(); return true; }

  window.V4BOND = {
    init: function(g){ G = g; var s = document.createElement('style'); s.textContent = '#bubbles .bubble.bond{white-space:normal!important;border-radius:16px!important;padding:6px 12px 7px!important;background:rgba(52,44,34,.72)!important}#bubbles .bubble.bond .bub-tx{white-space:normal!important;width:max-content;max-width:min(230px,62vw);text-align:center;word-break:keep-all}'; document.head.appendChild(s); },
    tick: tick, tone: tone, react: react, prep: prep, call: call, startWalk: startWalkWith, play: play, stopPlay: stopPlay,
    line: function(d, ev){ return say(d, ev); },
    at: function(key){ return key === 'bond:at' ? spotAt : null; },
    comer: function(){ return R ? { root: R.d.root, id: R.k && R.ok ? R.k.id : '', moving: R.phase === 'come' || R.phase === 'home' } : null; },
    busy: function(){ return !!R || performance.now() - T.call < 8000 && T.call > 0; },
    _t: { M: M, T: T, PACK: PACK, act: act, start: start, home: goHome, get R(){ return R; }, memSay: memSay, when: when, said: saidNow }
  };
})();
