/* world3d · js/ui/care-gift.js → js/ui/care-rig.js — 강아지 리그·반응 (care-gift.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4Rig(d){
    if (!d) return null;
    if (d._v4rig) return d._v4rig;
    var m = d.model || d.root; if (!m) return null;
    var r = { head: null, neck: null, spine: null, spine2: null, hips: null, tails: [], lf1: null, rf1: null, lf2: null, rf2: null, lb1: null, rb1: null, lb2: null, rb2: null };
    try {
      m.traverse(function(o){
        if (!o.isBone) return; var n = o.name || '';
        if (/^Head$/i.test(n) && !r.head) r.head = o;
        else if (/^Neck$/i.test(n) && !r.neck) r.neck = o;
        else if (/^Spine$/i.test(n) && !r.spine) r.spine = o;
        else if (/^Spine2$/i.test(n) && !r.spine2) r.spine2 = o;
        else if (/^Hips$/i.test(n) && !r.hips) r.hips = o;
        else if (/^Tail\d+$/i.test(n)) r.tails.push(o);
        else if (/^LeftFrontUpLeg$/i.test(n) && !r.lf1) r.lf1 = o;
        else if (/^RightFrontUpLeg$/i.test(n) && !r.rf1) r.rf1 = o;
        else if (/^LeftFrontLeg$/i.test(n) && !r.lf2) r.lf2 = o;
        else if (/^RightFrontLeg$/i.test(n) && !r.rf2) r.rf2 = o;
        else if (/^LeftUpLeg$/i.test(n) && !r.lb1) r.lb1 = o;
        else if (/^RightUpLeg$/i.test(n) && !r.rb1) r.rb1 = o;
        else if (/^LeftLeg$/i.test(n) && !r.lb2) r.lb2 = o;
        else if (/^RightLeg$/i.test(n) && !r.rb2) r.rb2 = o;
      });
      if (!r.head) m.traverse(function(o){ if (!r.head && o.isBone && /head/i.test(o.name || '')) r.head = o; });
      if (!r.tails.length) m.traverse(function(o){ if (o.isBone && /tail/i.test(o.name || '')) r.tails.push(o); });
    } catch (e) {}
    d._v4rig = r; return r;
  }
  function v4QuatClose(a, b){ return Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w) > 0.99999; }
  function v4RigBones(r){
    var out = []; [r.head, r.neck, r.spine, r.spine2, r.hips, r.lf1, r.rf1, r.lf2, r.rf2, r.lb1, r.rb1, r.lb2, r.rb2].forEach(function(b){ if (b) out.push(b); });
    (r.tails || []).forEach(function(b){ if (b) out.push(b); });
    return out;
  }
  function v4ReactPlay(d, name, dur){
    if (!d) return null;
    var def = V4REACTS[name]; if (!def) return null;
    var rig = v4Rig(d); if (!rig) return null;
    for (var i = V4_REACT.act.length - 1; i >= 0; i--) if (V4_REACT.act[i].d === d) v4ReactEnd(V4_REACT.act[i], i);
    var k = { d: d, r: rig, name: name, def: def, t0: performance.now(), dur: (dur || def.dur || 1.4) * 1000, tt: 0, e: 1, hopY: 0, spinYaw: 0, useSpin: name === 'spin',
      y0: d.root ? d.root.position.y : 0, yaw0: d.root ? d.root.rotation.y : 0, base: {}, last: {},
      bones: v4RigBones(rig) };
    k.bones.forEach(function(b){ k.base[b.uuid] = b.quaternion.clone(); k.last[b.uuid] = b.quaternion.clone(); });
    V4_REACT.act.push(k);
    if (V4_REACT.act.length > 6){ try { v4ReactEnd(V4_REACT.act[0], 0); } catch (e) {} }
    return k;
  }
  function v4ReactEnd(k, idx){
    if (!k) return;
    try {
      for (var i = 0; i < k.bones.length; i++){ var b = k.bones[i], base = k.base[b.uuid]; if (base) b.quaternion.copy(base); }
      if (k.d && k.d.root){ if (k.hopY) k.d.root.position.y = k.y0; if (k.useSpin) k.d.root.rotation.y = k.yaw0; }
    } catch (e) {}
    if (typeof idx === 'number' && idx >= 0) V4_REACT.act.splice(idx, 1);
    else { var j = V4_REACT.act.indexOf(k); if (j >= 0) V4_REACT.act.splice(j, 1); }
  }
  function v4ReactTick(dt, now){
    var perf = performance.now();
    for (var i = V4_REACT.act.length - 1; i >= 0; i--){
      var k = V4_REACT.act[i];
      var p = (perf - k.t0) / k.dur;
      if (p >= 1){ v4ReactEnd(k, i); continue; }
      if (p < 0) p = 0;
      k.tt = p; k.e = Math.sin(Math.PI * Math.min(1, p * 1.05)); k.hopY = 0; k.spinYaw = 0;
      for (var b = 0; b < k.bones.length; b++){
        var bn = k.bones[b], id = bn.uuid, last = k.last[id], base = k.base[id];
        if (last && v4QuatClose(bn.quaternion, last)) bn.quaternion.copy(base);
        else if (base) base.copy(bn.quaternion);
      }
      try { k.def.fn(k); } catch (eFn) {}
      for (var b2 = 0; b2 < k.bones.length; b2++){ var bn2 = k.bones[b2]; if (k.last[bn2.uuid]) k.last[bn2.uuid].copy(bn2.quaternion); }
      if (k.d && k.d.root){
        if (k.hopY) k.d.root.position.y = k.y0 + k.hopY;
        if (k.useSpin) k.d.root.rotation.y = k.yaw0 + k.spinYaw;
      }
    }
    // 주변 아이들 가끔 아기자기한 반응 (시야 근처 3~4마리만)
    if (!now || now > V4_REACT.next){
      V4_REACT.next = (now || perf) + 5200 + Math.random() * 5200;
      if (S.controls && ROSTER && ROSTER.npcs && ROSTER.npcs.length && !document.hidden){
        var tgt = S.controls.target, cands = [];
        ROSTER.npcs.forEach(function(n){ if (!n || !n.model || (V4PET.cur && V4PET.cur.d === n)) return; var dd = Math.hypot(n.root.position.x - tgt.x, n.root.position.z - tgt.z); if (dd < 4.5) cands.push(n); });
        if (cands.length){
          var a = cands[(Math.random() * cands.length) | 0];
          var isCat = v4BubIsCat(a);
          var set = isCat ? ['loaf', 'groom', 'tailcurl', 'stretch', 'pounce'] : ['wag', 'tilt', 'sniff', 'bow', 'stretch', 'hop', 'paw'];
          v4ReactPlay(a, set[(Math.random() * set.length) | 0]);
        }
      }
    }
  }
  function v4FindAnimal(name){
    var nm = String(name || '').trim();
    try { if (ESCORT && ESCORT.guest && (ESCORT.guest.name === nm || !nm)) return ESCORT.guest; } catch (e0) {}
    if (ROSTER && ROSTER.npcs){ for (var i = 0; i < ROSTER.npcs.length; i++) if (ROSTER.npcs[i].name === nm && ROSTER.npcs[i].model) return ROSTER.npcs[i]; }
    if (ROSTER && ROSTER.npcs){ for (var j = 0; j < ROSTER.npcs.length; j++) if (!nm && ROSTER.npcs[j].model) return ROSTER.npcs[j]; }
    if (ROSTER && ROSTER.dogs){ for (var k = 0; k < ROSTER.dogs.length; k++) if (ROSTER.dogs[k].name === nm) return ROSTER.dogs[k]; }
    return null;
  }
  function v4GiveLegendSeed(){
    if (!ST.data) stLoadLocal();
    ST.data.legendSeeds = (ST.data.legendSeeds || 0) + 1;
    try { stSave(); } catch (e0) {}
    v4Toast('전설의 씨앗을 발견했어요! 텃밭에 심으면 전설 식물이 자라요', null, 3200, 'lseed');
    try { v4Sfx('levelup'); } catch (eS) {}
    return ST.data.legendSeeds;
  }
