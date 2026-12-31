/* world3d · js/ui/shop.js — 상점 · 옷장 화면
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 2단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다 (본문의 값이 아직 없습니다).
   · 함수 이름은 본문과 화면이 부르므로 바꾸지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다. */
'use strict';
  function ownedBaseSet(){ var o = {}; (NET.owned || []).concat(V4SIM.on ? v4Sim().owned : []).forEach(function(x){ o[String(x).split('::')[0]] = 1; }); return o; }
  function shopLoad(){
    sbGet('app_config', 'select=value&key=eq.shop_catalog&limit=1').then(function(rows){
      if (Array.isArray(rows) && rows[0] && Array.isArray(rows[0].value)){ NET.catalog = rows[0].value.filter(function(it){ return !v4ItemHidden(it); }); v4SimPetPrice(); shopRender(); }
    }, function(){});
  }
  function escAttr(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function v4Sim(){
    if (!V4SIM.d){
      try { V4SIM.d = JSON.parse(localStorage.getItem(V4SIM.KEY) || 'null'); } catch (e) {}
      if (!V4SIM.d || !Array.isArray(V4SIM.d.owned)) V4SIM.d = { coin: 0, owned: [], props: {} };
      if (V4SIM.d.won !== 2){ V4SIM.d.won = 2; V4SIM.d.coin = 3000; }   // 동전 1개 = 100원으로 바뀐 뒤 한 번: 시험 동전 3,000 (산 것은 그대로)
    }
    return V4SIM.d;
  }
  function v4SimSave(){ try { localStorage.setItem(V4SIM.KEY, JSON.stringify(v4Sim())); } catch (e) {} }
  function v4Coins(){ return V4SIM && V4SIM.on ? v4Sim().coin : (P2.coin || 0); }
  function v4Goods(kind){   // 새로 파는 것들을 펫 목록과 같은 모양 {id, name, price, …}으로
    if (kind === 'wear') return v4Outfits24().map(function(o){ return { id: 'wear_' + o.oid, kind: 'wear', key: o.oid, g: o.g, name: o.name, grade: o.grade, price: V4_WEAR_PRICE[o.oid] || 0, img: o.img }; });
    if (kind === 'give') return V4_DONATE_DEF.map(function(d){ return { id: 'give_' + d[0], kind: 'give', key: d[0], name: d[1], grade: v37GradeOf(d[0]), price: V4_GIVE_PRICE[d[0]], img: 'assets/art/donate_' + d[0] + '.webp?v=p1' }; });
    var out = [];
    V4_TOOL_SKIN.forEach(function(s){ V4_TOOL_DEF.forEach(function(t){ out.push({ id: 'tool3d_' + t[0] + '_' + s[0], kind: 'tool', key: t[0], skin: s[0], name: s[1] + t[1], grade: s[2], price: s[3] === 1 ? t[2] : s[3], img: 'assets/art/tool3d_' + t[0] + '_' + s[0] + '.webp' }); }); });
    return out;
  }
  function v4GoodsOf(id){
    var m = /^(wear|give|tool)/.exec(id), hit = null;
    if (m) v4Goods(m[1]).forEach(function(x){ if (x.id === id && !hit) hit = x; });
    return hit;
  }
  function v4GoodsOwn(it, own){ return !(it.price > 0) || !!(own || ownedBaseSet())[it.id]; }
  /* 옷: 기본 옷 · 산 옷 · 지금 입고 있는 옷은 입을 수 있다. 로그인 안 한 손님은 지금처럼 다 입어 본다 */
  function v4WearOwned(oid){
    if (!V4_WEAR_PRICE[oid] || (!V4SIM.on && !NET.loggedIn)) return true;
    return !!ownedBaseSet()['wear_' + oid] || v4scWorn().oid === oid;
  }
  function v4WearTry(g, oid){   // 가졌으면 입고, 아니면 살지 물어본다
    if (v4WearOwned(oid)){ v37ApplyHero(g, oid); return true; }
    var it = v4GoodsOf('wear_' + oid); it.g = (g === 'm' || g === 'f') ? g : V37.gender;
    shopBuy(it); return false;
  }
  function v4SimPetPrice(){
    if (V4SIM.on) NET.catalog = NET.catalog.map(function(it){ var p = V4_PET_PRICE[it.id] || V4_PET_PRICE[it.kind]; return p && Number(it.price) > 0 && !it.rare && !it.legend ? Object.assign({}, it, { price: p }) : it; });
  }
  function v4SimStart(){   // 시험 상점을 처음 열 때: 지금 입은 옷은 선물 (진짜 게임에서는 서버 등록 때 한 번 드린다)
    if (!V4SIM.on) return;
    var d = v4Sim(), w = 'wear_' + v4scWorn().oid;
    if (!d.gave){ d.gave = 1; if (d.owned.indexOf(w) < 0) d.owned.push(w); v4SimSave(); }
    v4scMsg('시험용 게임 동전으로 사 보세요');
  }
  function v4GoodsTap(id){
    var it = v4GoodsOf(id); if (!it) return;
    if (!v4GoodsOwn(it)){ shopBuy(it); return; }
    if (it.kind === 'tool'){ v4ToolPick(it.key, it.skin); shopRender(); } else if (it.kind === 'give') v4DonateTap(it.key);
  }
  function v4Bought(it){   // 산 직후 — 옷은 입고, 도구는 손에 들고, 후원품은 하늘에서 떨어진다
    if (it.kind === 'wear') v37ApplyHero(v37HeroHas(it.g, it.key) ? it.g : null, it.key, true);
    else if (it.kind === 'tool') v4ToolPick(it.key, it.skin);
    else if (it.kind === 'give') v4GiveDrop(it.key);
    shopRender();
  }
  function v4ToolPicks(){
    if (!V4TOOL.p){ try { V4TOOL.p = JSON.parse(localStorage.getItem(V4TOOL.KEY) || 'null'); } catch (e) {} if (!V4TOOL.p || typeof V4TOOL.p !== 'object') V4TOOL.p = {}; }
    return V4TOOL.p;
  }
  function v4ToolSkinOf(name){ var s = v4ToolPicks()[name], it = s && v4GoodsOf('tool3d_' + name + '_' + s); return it && v4GoodsOwn(it) ? s : 'base'; }
  function v4ToolOn(it){ return v4ToolSkinOf(it.key) === it.skin && (it.key === 'broom' ? v4ToolPicks().clean === 'broom' : it.key === 'homi' ? v4ToolPicks().clean !== 'broom' : true); }
  function v4ToolPick(name, skin){
    var p = v4ToolPicks(); p[name] = skin;
    if (name === 'homi' || name === 'broom') p.clean = name;
    try { localStorage.setItem(V4TOOL.KEY, JSON.stringify(p)); } catch (e) {}
    var k = 'tool_' + name, g = V36_TOOL.tpl[k]; if (g && g.parent) g.parent.remove(g);
    delete V36_TOOL.tpl[k]; if (V4TOOLDEF[k]) v4ToolLoad(k);   // 새 색으로 다시 만든다
  }
  function v4ToolTint(key, model){
    var skin = v4ToolSkinOf(String(key).replace('tool_', '')); if (skin === 'base') return;
    var mat = skin === 'gold' ? new THREE.MeshStandardMaterial({ color: 0xffc62e, metalness: 0.35, roughness: 0.32, emissive: 0x8a5a00, emissiveIntensity: 0.45 }) : new THREE.MeshStandardMaterial({ color: 0x8fe0c2, metalness: 0, roughness: 0.75 });
    model.traverse(function(o){ if (o.isMesh) o.material = mat; });
  }
  function v4ToolSpark(target){   // 황금 도구를 들고 일하면 반짝
    if (!target || target.x == null) return;
    setTimeout(function(){
      if (Object.keys(V36_TOOL.tpl).some(function(k){ return V36_TOOL.tpl[k].visible && v4ToolSkinOf(k.replace('tool_', '')) === 'gold'; })) sparkleAt(target.x, 0.14, target.z);
    }, 450);
  }
  function v4PropBase(k){ return String(k || '').replace(/^(?:(?:dup_\d+|buy_[^_]+)_)+/, ''); }
  function v4GiveKey(base){ return 'buy_' + (V4SIM.on ? 'test' : String((NET.user && NET.user.id) || 'me').replace(/_/g, '').slice(0, 12)) + '_' + base; }
  function v4TreatBag(){   // 간식 한 봉지 = 사료 포대 모델을 작게 · 산호색으로 + 뼈다귀 과자 3개 (새 모델 0)
    var b = OP.props.prop_feed_bag && OP.props.prop_feed_bag.mesh, g = V4GIVE.bag; if (g || !b) return g || null;
    var c = b.clone(true); c.position.set(0, 0, 0); c.rotation.y = 0; c.scale.multiplyScalar(0.6); c.visible = true;
    c.traverse(function(o){ if (o.isMesh && o.material){ o.material = o.material.clone(); o.material.color.setRGB(2.6, 1.35, 1.05); } });
    g = V4GIVE.bag = new THREE.Group(); g.add(c); g.position.y = b.position.y;
    var z = new THREE.Box3().setFromObject(c).max.z + 0.03;
    var P = [], N = [], mat;   // 과자 3개를 한 덩어리로 (그리기 1번)
    [[-0.065, 0.5], [0.004, 1.5], [0.068, 2.5]].forEach(function(q){
      var f = v4PetFood(false).clone(true); f.scale.setScalar(1.15); f.rotation.set(0, q[1], Math.PI / 2); f.position.set(q[0], 0.015, z); f.updateMatrixWorld(true);
      f.children.forEach(function(o){ var e = o.geometry.toNonIndexed().applyMatrix4(o.matrixWorld).attributes; mat = o.material; [].push.apply(P, e.position.array); [].push.apply(N, e.normal.array); });
    });
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.add(new THREE.Mesh(geo, mat));
    return g;
  }
  function v4TreatParty(x, z){   // 봉지 둘레의 아이들(셋까지)이 하나씩 받아 먹는다
    var far = function(d){ return Math.hypot(d.root.position.x - x, d.root.position.z - z); }, g = ESCORT.guest;
    var list = ((ROSTER && ROSTER.npcs) || []).concat(g ? [g] : []).filter(function(d){ return d && d.model && d.root && d.root.parent && far(d) < 4; }).sort(function(a, b){ return far(a) - far(b); }).slice(0, 3);
    list.forEach(function(d, i){ setTimeout(function(){ if (d.root.parent) v4TreatYum(d); }, i * 350); });
    return list.length;
  }
  function v4GiveSrc(base){
    if (base === 'treat_bag') return v4TreatBag();
    var m = OP.props[base] && OP.props[base].mesh;
    if (!m) YARD_PROPS.forEach(function(pd){ if (pd[0] === base) m = pd[6]; });
    return m || null;
  }
  function v4GiveMake(key, e){   // 운동장에 있는 같은 물건을 복제 — 새로 받는 파일 0
    var src = v4GiveSrc(v4PropBase(key)); if (!src || OP.props[key]) return null;
    var m = src.clone(true); m.visible = true;
    m.position.set(e.x, src.position.y, e.z);
    S.scene.add(m);
    v36OpRegister(key, m, 0);
    var pr = OP.props[key]; if (!pr) return null;
    pr.sim = V4SIM.on && key.indexOf('buy_test_') === 0;
    v4PropApplyEntry(pr, e);
    try { var s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); v4AOAdd(m, Math.max(0.12, Math.max(s.x, s.z) * 0.46), 0.9, { y: 0.016 }); } catch (eA) {}
    return pr;
  }
  function v4GiveSync(){   // 다른 사람이 산 것 · 지난번에 산 것을 세운다
    if (!P2.hitMat || !S.scene) return;
    [V4SIM.on ? v4Sim().props : null, V4PS.shared].forEach(function(map){
      Object.keys(map || {}).forEach(function(k){ var e = map[k]; if (V4GIVE.RE.test(k) && !OP.props[k] && e && isFinite(e.x) && isFinite(e.z) && !e.d) v4GiveMake(k, e); });
    });
  }
  function v4GiveSpot(key){   // 내 캐릭터 가까이 → 없으면 운동장 한가운데 쪽 빈 자리
    var c = [V4OUTSPOT.anchor, { x: 0, z: 0 }], H = S.human && S.human.root.position;
    if (H && !(typeof V52 !== 'undefined' && V52.active)) c.unshift({ x: H.x, z: H.z });
    for (var i = 0; i < c.length; i++) for (var r = 0.9; r < 3; r += 0.4) for (var a = 0; a < 12; a++){
      var an = (a + 3) / 6 * Math.PI, x = c[i].x + Math.cos(an) * r, z = c[i].z + Math.sin(an) * r;   // 화면 앞쪽부터
      if (v4OutSpotOK(key, x, z, 0.30)) return { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 };
    }
    return v4FindOutSpot(key);
  }
  function v4GiveDrop(base){
    var key = v4GiveKey(base), spot = v4GiveSpot(key), now = Date.now();
    var pr = OP.props[key] || (spot && v4GiveMake(key, { x: spot.x, z: spot.z, rot: 0, g: 1, stored: 0, t: now, by: v4NickOf(), b: now }));
    if (!pr) return false;
    v4PropSave(key);
    var out = OP_PROPS.map(function(k){ return OP.props[k]; }).filter(function(p){ return p && V4GIVE.RE.test(p.key) && !p.stored && !p.deleted; }).sort(function(a, b){ return (a.b || 0) - (b.b || 0); });
    out.slice(0, Math.max(0, out.length - V4GIVE.MAX)).forEach(function(p){ p.stored = true; p.t = now; v4PropVis(p, false); v4PropSave(p.key); });   // 너무 많으면 오래된 것부터 파란 창고로
    v4scClose();
    v4GiveFall(pr);
    v4Toast(v37PropName(key) + ' · 보호소에 후원했어요!', null, 2600, 'give:' + key);
    return true;
  }
  function v4GiveFall(pr){   // 하늘에서 뿅 → 떨어짐 0.45초 → 출렁출렁 0.9초 (그림·파일 추가 0)
    var m = pr.mesh, y0 = m.position.y, s0 = m.scale.clone(), t0 = performance.now(), hit = false;
    try { v4AudioCtx(); } catch (eC) {}
    sparkleAt(pr.x, 2.2, pr.z);
    (function step(){
      var t = (performance.now() - t0) / 1000, u = t - 0.45, k = u < 0 ? 1.12 : 1 - 0.26 * Math.exp(-5 * u) * Math.cos(18 * u);
      if (OP.drag && OP.drag.key === pr.key || u >= 0.9){ m.scale.copy(s0); if (!OP.drag) m.position.y = y0; return; }
      if (u >= 0 && !hit){ hit = true; try { v4Sfx('giftbox'); } catch (eS) {} v4TapFxAt(pr.x, pr.z); sparkleAt(pr.x, 0.14, pr.z); if (v4PropBase(pr.key) === 'treat_bag') v4TreatParty(pr.x, pr.z); }
      m.position.y = y0 + (u < 0 ? 2.4 * (1 - t * t / 0.2025) : 0);
      m.scale.set(s0.x / Math.sqrt(k), s0.y * k, s0.z / Math.sqrt(k));
      requestAnimationFrame(step);
    })();
  }
  function v4ArtUrl(id){ return 'assets/art/' + String(id) + '.svg'; }
  function v4Pet2dOf(it){ return V4PET2D[it.id] || (it.kind === 'dog' ? ['pet_04_mix_med_semiprick'] : it.kind === 'cat' ? ['pet_01_cat_chubby'] : null); }
  function v4PetItemSrc(id){ return V4PETITEM2D.indexOf(id) >= 0 ? 'assets/petitems2d/' + id + '.webp' : ''; }
  function v4PetImgHtml(it){
    var id = String(it.id), m = v4Pet2dOf(it), ps = v4PetItemSrc(id);
    if (ps) return '<img src="' + ps + '" data-fb="' + escAttr(v4ArtUrl(id)) + '" alt="" loading="lazy" decoding="async">';
    if (!m) return '<img src="' + escAttr(v4ArtUrl(id)) + '" data-fb="" alt="" loading="lazy">';
    return '<img src="' + (m[0].indexOf('/') >= 0 ? m[0] : '../v4/assets/pets2d/' + m[0]) + '.webp" data-fb="' + escAttr(v4ArtUrl(id)) + '" alt="" loading="lazy" decoding="async"' + (m[1] ? ' style="filter:' + m[1] + '"' : '') + '>';
  }
  /* 제목 숫자 = 탭 배지의 합 (목록이 아직 없으면 숫자 없이) */
  function v4ShopTotal(){
    var n = 0, all = true;
    V4_SHOP_TABS.forEach(function(t){ var c = v4ShopTabCount(t); n += c; if (!c) all = false; });
    return all ? n : 0;
  }
  function v4ShopTitle(){ var n = v4ShopTotal(); return '상점' + (n ? ' · 아이템 ' + n + '종' : ''); }
  function v4WearOn(id){
    var w = WEAR_MAP[id]; if (!w) return false;
    try {
      var hp = null; HUMAN_PARTS.forEach(function(x){ if (x.id === w) hp = x; });
      if (hp){
        if (hp.slot === 'hair') return !!WARD.human.hair;
        if (hp.slot === 'hat') return WARD.human.hat === w;
        if (hp.slot === 'vest') return !!WARD.human.vest;
        if (hp.slot === 'scarf') return !!WARD.human.scarf;
      }
      var pi = null; PET_ITEMS.forEach(function(x){ if (x.id === w) pi = x; });
      if (pi) return WARD.pet[pi.slot] === w;
      if (typeof V2W !== 'undefined'){
        if (V2W.outfit === w || V2W.hat === w || V2W.cape === w) return true;
        if (V2W.worn){ for (var c in V2W.worn){ var wr = V2W.worn[c]; if (wr && wr.id === w) return true; } }
      }
    } catch (e) {}
    return false;
  }
  function v4ShopTabCount(t){
    if (t.k === 'donate') return V4_DONATE_DEF.length;
    if (t.k === 'tool') return V4_TOOL_DEF.length * V4_TOOL_SKIN.length;
    if (t.k === 'cloth') return v4Outfits24().length;   // 67번: 확정 24벌
    var cat = NET.catalog || [];
    return cat.filter(function(it){ return t.kinds.indexOf(it.kind) >= 0; }).length;
  }
  function shopRender(){
    try { v4scRender(); } catch (eSc) {}
    var box = document.getElementById('shop-grid'); if (!box) return;
    var cat = NET.catalog || [];
    var ttl = document.getElementById('shop-title'); if (ttl) ttl.textContent = v4ShopTitle();
    var tabs = '<div class="v4-shop-top"><span class="v4-sh-coin">' + V4COIN_SVG + '<b>' + v4Num(v4Coins()) + '</b></span><span class="v4-sh-nick">' + escAttr(v4NickOf()) + ' · Lv.' + (P2.level || 1) + '</span></div>';
    tabs += '<div class="v4-tabs" role="tablist" aria-label="상점 분류">';
    V4_SHOP_TABS.forEach(function(t){
      var n = v4ShopTabCount(t);
      tabs += '<button type="button" class="v4-tab' + (V4SHOP.tab === t.k ? ' on' : '') + '" role="tab" aria-selected="' + (V4SHOP.tab === t.k ? 'true' : 'false') + '" data-shop-tab="' + t.k + '">' + t.t + (n ? ' ' + n : '') + '</button>';
    });
    tabs += '</div>';
    if (!cat.length && V4SHOP.tab === 'pet'){ box.innerHTML = tabs + '<div class="v4r-empty">상점 목록을 불러오는 중이에요</div>'; return; }
    var tab = null; V4_SHOP_TABS.forEach(function(t){ if (t.k === V4SHOP.tab) tab = t; }); if (!tab) tab = V4_SHOP_TABS[0];
    var h = tabs;
    if (tab.k !== 'pet'){ box.innerHTML = h + '<div class="v4-cards">' + v4scCardsHtml(true) + '</div>'; return; }   // 의상·후원품·도구 카드는 통합 시트와 같은 것을 쓴다
    var list = cat.filter(function(it){ return tab.kinds.indexOf(it.kind) >= 0; });
    var own = ownedBaseSet();
    var buyList = list.filter(function(it){ return !own[it.id]; });
    var ownList = list.filter(function(it){ return !!own[it.id]; });
    /* 1단계 대개편 · 싸이월드 화이트 모노 3번: 살 수 있는 것(미보유)은 위 컬러 3열 · 이미 보유한 항목은 아래 회색 분리 */
    h += '<div class="v4-cards">';
    buyList.forEach(function(it){
      var rare = !!(it.rare || it.legend) || !(Number(it.price) > 0);
      var locked = rare;                      // 미보유 희귀·전설 = ? 가림 카드
      var name = locked ? '? ' + (it.legend ? '전설' : '희귀') + ' 아이템' : (it.name || it.id);
      var sub, btn, btnCls;
      if (locked){ sub = it.legend ? '전설 · ? 가림' : '희귀 · ? 가림'; btn = '보상 전용'; btnCls = 'gray'; }
      else { sub = v4CoinTx(it.price); btn = '구매'; btnCls = 'gold'; }
      h += '<button type="button" class="v4-card' + (locked ? ' locked' : '') + '" data-shop="' + escAttr(it.id) + '"' + (locked ? '' : ' data-disc="1"') + '>' +
           (locked ? '<span class="v4-noimg" aria-hidden="true"></span>' : v4PetImgHtml(it)) +   // 5차 패치: 잠긴 카드는 그림을 넣지 않는다 (실루엣 0)
           (locked ? '<span class="v4-q" aria-hidden="true">?</span>' : '') +
           '<span class="v4-cn">' + escAttr(name) + '</span>' +
           '<span class="v4-cs">' + escAttr(sub) + '</span>' +
           '<span class="v4-cb ' + btnCls + '">' + escAttr(btn) + '</span>' +
           '</button>';
    });
    h += '</div>';
    if (ownList.length){
      h += '<div class="p1-ownh">이미 보유한 항목 · 접힘<span>' + ownList.length + '개 보유 중</span></div><div class="v4-cards">';
      ownList.forEach(function(it){
        var equipped = v4WearOn(it.id);
        h += '<button type="button" class="v4-card own p1-gray' + (equipped ? ' equipped' : '') + '" data-shop="' + escAttr(it.id) + '">' +
             v4PetImgHtml(it) +
             '<span class="v4-cn">' + escAttr(it.name || it.id) + '</span>' +
             '<span class="v4-cs">보유 중</span>' +
             '<span class="v4-cb">' + (equipped ? '착용 중' : (WEAR_MAP[it.id] ? '착용하기' : '보유 중')) + '</span></button>';
      });
      h += '</div>';
    }
    h += '<p class="v4-sheetnote">들쥐 잡기 · 텃밭 수확 · 잡초 뽑기 · 똥 치우기 · 산책으로 모은 황금 동전으로 꾸며 보세요. 희귀·전설 아이템은 산책·낮잠 보상에서 만나요.</p>';
    box.innerHTML = h;
  }
  function v4scWorn(){   // 지금 입은(또는 막 갈아입는 중인) 옷
    if (V37.pend) return { g: V37.pend.gender || V37.gender, oid: V37.pend.outfit || V37.outfit };
    return (V37.busy && V37.busyTo) ? { g: V37.busyTo.g, oid: V37.busyTo.id } : { g: V37.gender, oid: V37.outfit };
  }
  function v4scOpen(tab){
    var el = v4Dom('v4sc'), w = v4scWorn(); if (!el) return;
    if (tab) V4SHOP.tab = tab;
    V4SC.open = true; V4SC.g = w.g; V4SC.oid = w.oid; V4SC.key = ''; V4SC.pet = null;   // 7차: 새로 열면 미리보기 동물은 기본 백구
    v4scExpand(false);
    el.hidden = false; el.offsetWidth; el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    v4OvlAdd('sc');
    v4SimStart();
    v4scRender();
    var on = el.querySelector('.sc-cards .equipped'), box = v4Dom('v4sc-cards');
    if (on) box.scrollTop = Math.max(0, on.offsetTop - (box.clientHeight - on.offsetHeight) / 2);
  }
  function v4scClose(){
    var el = v4Dom('v4sc'); if (!el || !V4SC.open) return;
    V4SC.open = false; V4SC.drag = null;
    el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
    setTimeout(function(){ if (!V4SC.open) el.hidden = true; }, 240);
    v4OvlDrop('sc');
  }
  function v4scMsg(text){   // 시트가 화면을 덮는 동안의 안내 한 줄
    var m = v4Dom('v4sc-msg'); m.textContent = String(text); m.classList.add('on');
    clearTimeout(V4SC.msgT); V4SC.msgT = setTimeout(function(){ m.classList.remove('on'); }, 1900);
  }
  function v4scExpand(on){
    V4SC.exp = !!on;
    var p = v4Dom('v4sc-panel'), g = v4Dom('v4sc-grip');
    p.style.height = ''; p.classList.remove('drag'); p.classList.toggle('exp', V4SC.exp);
    g.setAttribute('aria-expanded', V4SC.exp ? 'true' : 'false');
    v4Dom('v4sc-hint').textContent = V4SC.exp ? '▼ 아래로 내려서 접기' : '▲ 위로 올려서 전체 보기';
    v4Dom('v4sc-cards').scrollTop = 0;
  }
  function v4scCard(cls, attr, pic, name, sub, btn, btnCls){
    return '<button type="button" class="v4-card sc-card' + cls + '" ' + attr + '><span class="sc-pic">' + pic + '</span><span class="v4-cn">' + escAttr(name) + '</span>' +
      (sub ? '<span class="v4-cs">' + escAttr(sub) + '</span>' : '') + '<span class="v4-cb' + (btnCls ? ' ' + btnCls : '') + '">' + escAttr(btn) + '</span></button>';
  }
  function v4scCardsHtml(all){   // 어느 탭이든 보유(컬러) 먼저 · 미보유(펼치면 회색) 나중 · 잠긴 카드 맨 뒤 · all = 여·남 옷을 함께
    var own = [], not = [], lock = [], im = function(src){ return '<img src="' + src + '" data-fb="" alt="" loading="lazy" decoding="async">'; }, mine = ownedBaseSet();
    if (V4SHOP.tab === 'cloth'){
      var w = v4scWorn();
      v4Outfits24().forEach(function(o){
        if (!all && o.g !== V4SC.g) return;
        var on = o.g === w.g && o.oid === w.oid, ok = v4WearOwned(o.oid);
        (ok ? own : not).push(v4scCard((ok ? ' own' : ' not') + (on ? ' equipped' : '') + (o.oid === V4SC.oid && o.g === V4SC.g ? ' sel' : ''), 'data-outfit="' + escAttr(o.id) + '" aria-pressed="' + on + '"', im(o.img), o.name, o.grade, on ? '착용 중' : ok ? '입기' : v4CoinTx(V4_WEAR_PRICE[o.oid]), on ? 'on' : ok ? '' : 'gold'));
      });
    } else if (V4SHOP.tab === 'donate' || V4SHOP.tab === 'tool'){
      v4Goods(V4SHOP.tab === 'tool' ? 'tool' : 'give').forEach(function(it){
        var ok = v4GoodsOwn(it, mine), on = ok && it.kind === 'tool' && v4ToolOn(it);
        (ok ? own : not).push(v4scCard((ok ? ' own' : ' not') + (on ? ' equipped' : ''), 'data-goods="' + escAttr(it.id) + '"', im(it.img), it.name, it.grade, on ? '쓰는 중' : !ok ? v4CoinTx(it.price) : it.kind === 'tool' ? '쓰기' : '보러 가기', on ? 'on' : ok ? '' : 'gold'));
      });
    } else {
      var have = ownedBaseSet(), kinds = V4_SHOP_TABS[1].kinds;
      (NET.catalog || []).forEach(function(it){
        if (kinds.indexOf(it.kind) < 0) return;
        var at = 'data-shop="' + escAttr(it.id) + '"', on;
        if (have[it.id]){
          on = v4WearOn(it.id);
          own.push(v4scCard(' own' + (on ? ' equipped' : ''), at, v4PetImgHtml(it), it.name || it.id, '', on ? '착용 중' : (WEAR_MAP[it.id] ? '착용하기' : '보유 중'), on ? 'on' : ''));
        } else if (it.rare || it.legend || !(Number(it.price) > 0)){
          lock.push(v4scCard(' not locked', at, '<span class="v4-noimg"></span><span class="v4-q" aria-hidden="true">?</span>', '? ' + (it.legend ? '전설' : '희귀') + ' 아이템', '', '보상 전용', 'gray'));
        } else not.push(v4scCard(' not', at, v4PetImgHtml(it), it.name || it.id, '', v4CoinTx(it.price), 'gold'));
      });
      if (!(own.length + not.length + lock.length)) return '<p class="v4r-empty">상점 목록을 불러오는 중이에요</p>';
    }
    return own.concat(not, lock).join('');
  }
  /* 7차 패치 ②: 미리보기 동물 — 펫 탭에서 고른 동물(V4SC.pet)의 2D 스티커. 바뀔 때만 그린다(실패 폴백 그림을 다시 덮지 않게) */
  function v4scPetSync(){
    var im = v4Dom('v4sc-dog'), it = V4SC.pet || { id: 'pet_baekgu', name: '흰 강아지' }, m = v4Pet2dOf(it);
    if (im.getAttribute('data-pet') === it.id) return;
    im.setAttribute('data-pet', it.id);
    im.setAttribute('data-fb', v4ArtUrl(it.id));
    im.style.filter = m[1] ? m[1] + ' drop-shadow(0 3px 4px rgba(40,70,55,.18))' : '';   // 색 보정이 없으면 CSS 그림자 그대로
    im.alt = it.name || it.id;
    im.src = (m[0].indexOf('/') >= 0 ? m[0] : '../v4/assets/pets2d/' + m[0]) + '.webp';
  }
  function v4scRender(){
    if (!V4SC.open) return;
    v4scPetSync();
    var box = v4Dom('v4sc-cards'), key = V4SHOP.tab + (V4SHOP.tab === 'cloth' ? V4SC.g : ''), n = v4ShopTotal();
    v4Dom('v4sc-coin').textContent = v4Num(v4Coins());
    v4Dom('v4sc-total').textContent = n ? '아이템 ' + n + '종' : '';
    v4Dom('v4sc').setAttribute('aria-label', v4ShopTitle());
    [].forEach.call(document.querySelectorAll('#v4sc [data-scg]'), function(b){ var on = b.getAttribute('data-scg') === V4SC.g; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    v4Dom('v4sc-tabs').innerHTML = V4_SHOP_TABS.map(function(t){
      var c = v4ShopTabCount(t), on = V4SHOP.tab === t.k;
      return '<button type="button" role="tab" data-shop-tab="' + t.k + '" aria-selected="' + on + '"' + (on ? ' class="on"' : '') + '>' + t.t + (c ? ' <b>' + c + '</b>' : '') + '</button>';
    }).join('');
    var sx = box.scrollLeft, sy = box.scrollTop, h = v4scCardsHtml();
    if (V4SC.html !== h || V4SC.key !== key) box.innerHTML = V4SC.html = h;
    if (V4SC.key === key){ box.scrollLeft = sx; box.scrollTop = sy; } else { box.scrollLeft = 0; box.scrollTop = 0; V4SC.key = key; }
    var im = v4Dom('v4sc-me'), src = 'assets/thumbs_pose/' + V4SC.g + '_' + V4SC.oid + '.webp?v=p24';
    if (im.getAttribute('src') !== src){ im.setAttribute('data-fb', ''); im.src = src; im.alt = v37HeroLabel(V4SC.oid, V4SC.g); }
  }
  function v4scGender(g){
    if (V4SC.g !== g){
      var w = v4scWorn();
      V4SC.g = g;
      if (w.g === g) V4SC.oid = w.oid;
      else if (!v37HeroHas(g, V4SC.oid)) V4SC.oid = v37HeroList(g)[0][0];
    }
    V4SHOP.tab = 'cloth';
    v4scRender();
  }
  function v4scSave(){
    var w = v4scWorn(), g = V4SC.g, o = V4SC.oid;
    if (!v4WearOwned(o)){ v4WearTry(g, o); return; }   // 미리보기만 한 옷 — 먼저 산다
    if (w.g !== g || w.oid !== o) v37ApplyHero(g, o, true);
    if (!ST.data) stLoadLocal();
    ST.data.avatar = { gender: g, outfit: o, _ts: Date.now() };
    stSetWard(); stSave();
    v4scRender();
    var b = v4Dom('v4sc-save'); b.textContent = '저장했어요';
    clearTimeout(V4SC.savedT); V4SC.savedT = setTimeout(function(){ b.textContent = '이 옷으로 저장'; }, 1500);
  }
  function v4scBind(){
    var el = v4Dom('v4sc'), grip = v4Dom('v4sc-grip'), p = v4Dom('v4sc-panel'); if (!el) return;
    el.addEventListener('click', function(e){
      var t = e.target.closest ? e.target.closest('button') : null, v; if (!t) return;
      if (t.id === 'v4sc-back') v4scClose();
      else if (t.id === 'v4sc-save') v4scSave();
      else if (t.id === 'v4sc-walk'){ v4scClose(); v4WalkToggle(); v4SyncWalkBtn(); }
      else if (t.id === 'v4sc-grip'){ if (e.detail === 0) v4scExpand(!V4SC.exp); }   // 키보드 · 손가락은 pointerup 에서
      else if ((v = t.getAttribute('data-scg'))) v4scGender(v);
      else if ((v = t.getAttribute('data-shop-tab'))){ V4SHOP.tab = v; v4scRender(); }
      else if ((v = t.getAttribute('data-outfit'))){ var o = v4OutfitById(v); if (o){ V4SC.oid = o.oid; v4WearTry(o.g, o.oid); v4scRender(); } }
      else if ((v = t.getAttribute('data-goods'))) v4GoodsTap(v);
      else if ((v = t.getAttribute('data-shop'))){ (NET.catalog || []).forEach(function(c){ if (c.id === v && (c.kind === 'dog' || c.kind === 'cat')) V4SC.pet = c; }); v4scPetSync(); shopClick(v); setTimeout(v4scRender, 40); }
    });
    grip.addEventListener('pointerdown', function(e){
      var y = v4LocalPt(e.clientX, e.clientY).y;   // 가로 전체화면(CSS 회전)에서도 화면 기준 위아래
      V4SC.drag = { id: e.pointerId, y0: y, dy: 0, h: p.offsetHeight };
      try { grip.setPointerCapture(e.pointerId); } catch (eC) {}
    });
    grip.addEventListener('pointermove', function(e){
      var d = V4SC.drag; if (!d || d.id !== e.pointerId) return;
      d.dy = v4LocalPt(e.clientX, e.clientY).y - d.y0;
      if (Math.abs(d.dy) < 6) return;
      p.classList.add('drag');
      p.style.height = Math.max(220, Math.min(el.clientHeight - 60, d.h - d.dy)) + 'px';
    });
    function up(e){
      var d = V4SC.drag; if (!d || d.id !== e.pointerId) return;
      V4SC.drag = null;
      v4scExpand(e.type === 'pointercancel' ? V4SC.exp : Math.abs(d.dy) < 6 ? !V4SC.exp : Math.abs(d.dy) < 28 ? V4SC.exp : d.dy < 0);
    }
    grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  }
  function shopClick(id){
    var it = null; (NET.catalog || []).forEach(function(c){ if (c.id === id) it = c; }); if (!it) return;
    var own = ownedBaseSet();
    if (own[id]){
      var w = WEAR_MAP[id];
      if (!w){ toast(it.name + ' — 3D 착용 모델은 다음 단계에 준비돼요'); return; }
      var hp = null, pi = null, v2 = false;
      HUMAN_PARTS.forEach(function(x){ if (x.id === w) hp = x; });
      PET_ITEMS.forEach(function(x){ if (x.id === w) pi = x; });
      if (typeof V2_PARTS !== 'undefined') V2_PARTS.forEach(function(x){ if (x.id === w) v2 = true; });
      if (hp) toggleHumanPart(hp); else if (pi) togglePetItem(pi); else if (v2) v35ToggleV2(w); else toast('옷장에서 착용할 수 있어요');
      return;
    }
    if (it.rare || it.legend || !(Number(it.price) > 0)){ toast(it.name + ' — 산책·낮잠·텃밭 보상 전용 · ? ' + LEGEND_UNKNOWN_DESC); return; }
    shopBuy(it);
  }
  function v4CanBuy(it){
    if (!V4SIM.on && !NET.loggedIn){ toast('로그인하면 상점에서 살 수 있어요 — 닉네임 → 내 정보에서 로그인'); return false; }
    if (v4Coins() < Number(it.price)){ toast('코인이 부족해요 — ' + v4CoinTx(it.price - v4Coins()) + ' 더 모으면 돼요'); return false; }
    return true;
  }
  function shopBuy(it){
    if (v4CanBuy(it)) v4ShopConfirm(it);   // v4.16 (45번): 누르자마자 차감 금지 — 항목명·가격·구매 후 잔액 확인 팝업
  }
  function v4ShopConfirm(it){
    if (!it) return;
    var el = v4Dom('v4confirm');
    if (!el){ v4BuyItemDo(it); return; }
    V4CF.item = it;
    var after = v4Coins() - Number(it.price);
    var tt = v4Dom('v4cf-title'), msg = v4Dom('v4cf-msg'), bal = v4Dom('v4cf-bal'), okB = v4Dom('v4cf-ok');
    if (tt) tt.textContent = (it.name || it.id) + ' 구매';
    if (msg) msg.textContent = (it.name || it.id) + (v4HasBatchim(it.name || it.id) ? '을 ' : '를 ') + v4CoinTx(it.price) + '에 구매할까요?';
    if (bal){ bal.textContent = '구매 후 잔액 · ' + v4CoinTx(after); bal.style.display = ''; }
    el.setAttribute('aria-label', '구매 확인');
    if (okB) okB.textContent = '구매하기';   // 값은 바로 위 문장과 잔액에 있다 (버튼에서 안 잘리게)
    el.hidden = false; try { el.offsetWidth; } catch (e0) {}
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    v4OvlAdd('confirm');
  }
  function v4ConfirmCustom(o){
    // 공용 커스텀 확인창 (제목 · 문구 · 확인 동작을 넘겨 쓴다)
    o = o || {}; var el = v4Dom('v4confirm'); if (!el){ try { if (typeof o.onOk === 'function') o.onOk(); } catch (e) {} return; }
    V4CF.item = null; V4CF.fn = (typeof o.onOk === 'function') ? o.onOk : null;
    var tt = v4Dom('v4cf-title'), msg = v4Dom('v4cf-msg'), bal = v4Dom('v4cf-bal'), okB = v4Dom('v4cf-ok');
    if (tt) tt.textContent = o.title || '확인';
    if (msg) msg.textContent = o.msg || '';
    if (bal){ bal.textContent = o.bal || ''; bal.style.display = o.bal ? '' : 'none'; }
    el.setAttribute('aria-label', o.title || '확인');
    if (okB) okB.textContent = o.ok || '확인';
    el.hidden = false; try { el.offsetWidth; } catch (e0) {}
    el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
    try { if (v4Dom('v4cf-cancel')) v4Dom('v4cf-cancel').textContent = o.cancel || '취소'; } catch (e1) {}
    try { v4OvlAdd('confirm'); } catch (e2) {}
  }
  function v4ShopConfirmClose(){
    var el = v4Dom('v4confirm'); if (!el) return;
    el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
    setTimeout(function(){ var e2 = v4Dom('v4confirm'); if (e2 && !e2.classList.contains('open')) e2.hidden = true; }, 180);
    V4CF.item = null; V4CF.fn = null;
    v4OvlDrop('confirm');
  }
  function v4BuyItemDo(it){
    if (!it || V4CF.busy || !v4CanBuy(it)) return;
    v4ShopConfirmClose();
    if (V4SIM.on){ var d = v4Sim(); d.coin -= Number(it.price); d.owned.push(it.id); v4SimSave(); updateHud(); toast(it.name + ' 구매 완료!'); v4Bought(it); return; }   // 테스트 페이지: 서버로 아무것도 보내지 않는다
    V4CF.busy = true;
    sbRpc('naesaba_buy_item', { p_item: it.id, p_price: Number(it.price) }).then(function(r){
      V4CF.busy = false;
      if (r && r.ok){
        P2.coin = Number(r.coins) || P2.coin;
        if (Array.isArray(r.owned_items)) NET.owned = r.owned_items.slice();
        if (NET.profile){ NET.profile.coins = P2.coin; NET.profile.owned_items = NET.owned.slice(); }
        updateHud(); toast(it.name + ' 구매 완료!'); v4Bought(it);
      } else if (r && r.reason === 'coins') toast('코인이 부족해요');
      else if (r && r.reason === 'item') toast('이미 가진 아이템이에요');
      else if (r && r.reason === 'price') toast('가격이 바뀌었어요 — 게임을 껐다가 다시 열어 주세요');
      else if (r && r.reason === 'not_sale') toast('이 아이템은 상점에서 팔지 않아요');
      else toast('지금은 구매할 수 없어요');
    }, function(){ V4CF.busy = false; toast('구매를 저장하지 못했어요 — 잠시 후 다시 시도해 주세요'); });
  }
  function wardrobeLocked(id){
    if (!NET.loggedIn) return false;            // 게스트 체험은 자유
    var need = null;
    for (var k in WEAR_MAP) if (WEAR_MAP[k] === id) need = k;
    if (!need) return false;
    return !ownedBaseSet()[need];
  }
