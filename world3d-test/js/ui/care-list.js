/* world3d · js/ui/care-gift.js → js/ui/care-list.js — 선물 목록·열기·배정 (care-gift.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v4GiftList(){
    var out = [], seen = {};
    PET_ITEMS.forEach(function(it){ if (seen[it.id]) return; seen[it.id] = 1; out.push({ id: it.id, name: it.title, art: v4ArtUrl((typeof WART_MAP !== 'undefined' && WART_MAP[it.id]) || 'cat_bell_collar') }); });
    var own = {}; try { own = ownedBaseSet(); } catch (e) {}
    (NET.catalog || []).forEach(function(it){ if (!it || !own[it.id] || seen[it.id]) return; if (it.kind !== 'petitem' && it.kind !== 'any') return; seen[it.id] = 1; out.push({ id: it.id, name: it.name || it.id, art: v4ArtUrl(it.id) }); });
    return out;
  }
  function v4GiftOf(name){ try { return (ST.data && ST.data.gifts && ST.data.gifts[name]) || ''; } catch (e) { return ''; } }
  function v4GiftName(id){ var nm = id || ''; v4GiftList().forEach(function(g){ if (g.id === id) nm = g.name; }); return nm; }
  function v4GiftOpen(name){
    name = String(name || '').trim(); if (!name) return;
    var cur = v4GiftOf(name), list = v4GiftList();
    var h = '<p class="v4s-sub">' + escAttr(name) + '에게 입혀줄 아이템을 골라요. 같은 아이템을 다시 누르면 회수해요.</p><div class="v4-gift-grid">';
    list.forEach(function(g){
      h += '<button type="button" class="v4-gift-it' + (cur === g.id ? ' on' : '') + '" data-gift="' + escAttr(g.id) + '" data-gname="' + escAttr(name) + '"><img src="' + g.art + '" alt="" loading="lazy"><span>' + escAttr(g.name) + '</span></button>';
    });
    h += '</div>';
    if (cur) h += '<p class="v4-sheetnote">지금 ' + escAttr(name) + '에게 입힌 아이템: ' + escAttr(v4GiftName(cur)) + '</p>';
    try { v4FeedClose(); } catch (e0) {}
    V4.sheetKind = 'gift';
    v4OpenSheet(name + ' 꾸며주기', h);
  }
  function v4GiftAssign(name, itemId){
    name = String(name || '').trim(); if (!name || !itemId) return;
    if (!ST.data) stLoadLocal();
    ST.data.gifts = ST.data.gifts || {};
    var cur = ST.data.gifts[name] || '';
    if (cur === itemId){ delete ST.data.gifts[name]; v4Toast(name + '에게서 ' + v4GiftName(itemId) + ' 회수했어요', null, 2200, 'giftrecall'); }
    else { ST.data.gifts[name] = itemId; v4Toast(name + '에게 ' + v4GiftName(itemId) + '을 입혔어요', null, 2200, 'giftgive'); }
    try { if (ST.data) stSave(); } catch (e0) {}
    try { v4Sfx('gift'); } catch (eS) {}
    try { v4GiftSync3D(); } catch (e1) {}
    var body = v4Dom('v4s-body');
    if (body && V4.sheetKind === 'gift'){
      var cur2 = v4GiftOf(name), h = '<p class="v4s-sub">' + escAttr(name) + '에게 입혀줄 아이템을 골라요. 같은 아이템을 다시 누르면 회수해요.</p><div class="v4-gift-grid">';
      v4GiftList().forEach(function(g){ h += '<button type="button" class="v4-gift-it' + (cur2 === g.id ? ' on' : '') + '" data-gift="' + escAttr(g.id) + '" data-gname="' + escAttr(name) + '"><img src="' + g.art + '" alt="" loading="lazy"><span>' + escAttr(g.name) + '</span></button>'; });
      h += '</div>';
      if (cur2) h += '<p class="v4-sheetnote">지금 ' + escAttr(name) + '에게 입힌 아이템: ' + escAttr(v4GiftName(cur2)) + '</p>';
      body.innerHTML = h;
    }
    try { if (V4FEED.dog) v4FeedRender(); } catch (e2) {}
  }
  function v4GiftSync3D(){
    Object.keys(V4GIFT3D).forEach(function(k){ try { var o = V4GIFT3D[k]; if (o && o.parent) o.parent.remove(o); } catch (e) {} });
    V4GIFT3D = {};
    var gifts = (ST.data && ST.data.gifts) || {};
    Object.keys(gifts).forEach(function(nm){
      var d = v4FindAnimal(nm); if (!d || !d.model) return;
      var it = null; PET_ITEMS.forEach(function(x){ if (x.id === gifts[nm]) it = x; });
      if (!it) return;
      var tpl = P2.itemTpl[it.id]; if (!tpl) return;
      try {
        var bone = d.model.getObjectByName(it.bone);
        if (!bone) d.model.traverse(function(o){ if (!bone && o.isBone && new RegExp(it.bone, 'i').test(o.name || '')) bone = o; });
        if (!bone) return;
        var obj = tpl.scene.clone(true);
        obj.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
        obj.position.fromArray(it.off);
        if (it.mode === 'skinned'){ obj.scale.setScalar(1.0); }
        bone.add(obj); V4GIFT3D[nm] = obj;
      } catch (eA) {}
    });
  }
