/* world3d · js/ui/chat-voice.js → js/ui/voice-parse.js — 자모·이름·목소리 해석 (chat-voice.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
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
    if (V4VC.TOY.test(t)){ var ty = v4VoiceName(t.replace(V4VC.TOYREST, ' ')); return hit('toy', ty && ty.sim >= 0.6 ? ty : null); }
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
