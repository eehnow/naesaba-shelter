/* world3d · js/game/farm-wardrobe.js — 옷장·악세서리 장착 (farm.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function initWardrobe(){
    var wh = document.getElementById('w-human'), wp = document.getElementById('w-pet');
    if (!wh || !wp) return;
    var WART = { hair_girl_bob: 'w_hair', hat_beanie: 'w_hat', hat_ballcap: 'hat_paw_cap', hat_fur_winter: 'hat_fur_winter', vest_kimjang: 'outfit_kimchi', scarf_red: 'w_scarf',
      collar_red_bell: 'cat_bell_collar', collar_ribbon_mint: 'cat_ribbon_collar', bandana_yellow_dot: 'cat_bandana', scarf_wool_peach: 'pet_winter_coat',
      hat_beret_cream: 'hat_beret', hat_flower_crown: 'pet_flower_collar', hat_party_cone: 'w_cone', glasses_round_gold: 'w_glasses', wings_angel_mini: 'w_wings', pack_backpack_sky: 'w_backpack' };
    HUMAN_PARTS.forEach(function(hp){
      if (hp.slot === 'hair' || hp.slot === 'hat' || hp.slot === 'vest' || hp.slot === 'scarf') return;   // v4 QA Q12(12-28): 옛 부위별 의상 버튼(구형 김장조끼 등) — 옷장에 노출 금지
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'w-item'; b.dataset.wid = hp.id;
      b.innerHTML = '<img src="' + v4ArtUrl(WART[hp.id] || 'w_hat') + '" alt="" loading="lazy"><span>' + escAttr(hp.title) + '</span>';
      b.addEventListener('click', function(){ toggleHumanPart(hp); });
      wh.appendChild(b);
    });
    PET_ITEMS.forEach(function(it){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'w-item'; b.dataset.wid = it.id;
      b.innerHTML = '<img src="' + v4ArtUrl(WART[it.id] || 'cat_bell_collar') + '" alt="" loading="lazy"><span>' + escAttr(it.title) + '</span>';
      b.addEventListener('click', function(){ togglePetItem(it); });
      wp.appendChild(b);
    });
    var bw = document.getElementById('btn-wardrobe');
    if (bw) bw.addEventListener('click', function(){ v4OpenWardrobe(); });   // 5차 패치: 통합 시트로
    var wc = document.getElementById('w-close');
    if (wc) wc.addEventListener('click', function(){ toggleWardrobe(false); });
    syncWardrobeUI();
    try { v35InitWardrobeUI(); } catch (e) {}   // v3.5: 새 2.8등신 옷·헤어·모자 + 백구 의상 3종 + 겨울 악세서리
  }
  function toggleWardrobe(force){
    WARD.open = (force == null) ? !WARD.open : !!force;
    var el = document.getElementById('wardrobe'); if (!el) return;
    if (WARD.open) v4scClose();
    el.classList.toggle('open', WARD.open);
    el.setAttribute('aria-hidden', WARD.open ? 'false' : 'true');
    try { if (WARD.open) document.body.classList.add('v4-v3sheet'); else if (!document.querySelector('#shop.open, #acct.open, #codex.open, #wardrobe.open')) document.body.classList.remove('v4-v3sheet'); } catch (eV4) {}
    if (typeof v4OvlAdd === 'function'){ if (WARD.open) v4OvlAdd('wardrobe'); else v4OvlDrop('wardrobe'); }
    var bw = document.getElementById('btn-wardrobe');
    if (bw){ bw.classList.toggle('on', WARD.open); bw.setAttribute('aria-pressed', WARD.open ? 'true' : 'false'); }
    syncWardrobeUI();
  }
  function syncWardrobeUI(){
    var items = document.querySelectorAll('.w-item');
    for (var i = 0; i < items.length; i++){
      var b = items[i], id = b.dataset.wid, on = false, dis = false;
      var hp = null, it = null;
      for (var j = 0; j < HUMAN_PARTS.length; j++) if (HUMAN_PARTS[j].id === id) hp = HUMAN_PARTS[j];
      for (var k = 0; k < PET_ITEMS.length; k++) if (PET_ITEMS[k].id === id) it = PET_ITEMS[k];
      if (hp){
        if (hp.slot === 'hair') on = !!WARD.human.hair;
        else if (hp.slot === 'hat'){ on = WARD.human.hat === id; dis = !!WARD.human.hair && (id === 'hat_ballcap' || id === 'hat_fur_winter'); }
        else if (hp.slot === 'vest') on = !!WARD.human.vest;
        else if (hp.slot === 'scarf') on = !!WARD.human.scarf;
      } else if (it){ on = WARD.pet[it.slot] === id; }
      b.classList.toggle('on', on);
      b.classList.toggle('dis', dis);
      b.classList.toggle('hid', !!(dis && on));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (dis) b.title = '단발 헤어(hair_girl_bob)와 함께 쓰면 자동으로 숨겨져요';
    }
  }
  function toggleHumanPart(hp){
    if (typeof wardrobeLocked === 'function' && wardrobeLocked(hp.id)){ toast('상점에서 먼저 준비해요 — ' + hp.title); toggleShop(true); return; }   // v3.3: 보유 아이템 착용
    var st = WARD.human;
    if (hp.slot === 'hair') st.hair = !st.hair;
    else if (hp.slot === 'hat') st.hat = (st.hat === hp.id) ? null : hp.id;
    else if (hp.slot === 'vest') st.vest = !st.vest;
    else if (hp.slot === 'scarf') st.scarf = !st.scarf;
    refreshHumanWorn(); syncWardrobeUI();
    if (typeof stSetWard === 'function') stSetWard();   // v3.3: 옷장 상태 저장
  }
  function refreshHumanWorn(){
    /* v4 QA Q12(12-28): 옛 부위별 파트(assets/human_parts/* · TRELLIS 전 김장조끼·헤어·모자·목도리)는 히어로 24벌과 함께 쓰지 않는다.
       옛 localStorage/ST.data.ward.human 값이 남아 있어도 사람 모델에는 절대 붙이지 않는다 — 입히는 것은 24벌(chars/*.glb?v=p24f) 하나뿐. */
    HUMAN_PARTS.forEach(function(hp){ var o = WARD.wornH[hp.id]; if (o && o.parent) o.parent.remove(o); delete WARD.wornH[hp.id]; });
  }
  /* v4 QA Q12: 옛 파트 직접 부착도 차단 (어느 경로에서 불려도 옛 김장조끼가 붙지 않음) */
  function togglePetItem(it){
    if (typeof wardrobeLocked === 'function' && wardrobeLocked(it.id)){ toast('상점에서 먼저 준비해요 — ' + it.title); toggleShop(true); return; }   // v3.3: 보유 아이템 착용
    WARD.pet[it.slot] = (WARD.pet[it.slot] === it.id) ? null : it.id;
    refreshPetWorn(); syncWardrobeUI();
    if (typeof stSetWard === 'function') stSetWard();   // v3.3: 옷장 상태 저장
  }
  function refreshPetWorn(){
    var want = {};
    ['neck', 'head', 'back'].forEach(function(s){ if (WARD.pet[s]) want[WARD.pet[s]] = true; });
    var all = PET_ITEMS.concat(typeof V2_PET_ITEMS !== 'undefined' ? V2_PET_ITEMS : []);
    all.forEach(function(it){
      var has = !!WARD.wornP[it.id];
      if (want[it.id] && !has) addPetItem(it);
      else if (!want[it.id] && has) delPetItem(it);
    });
  }
  function addPetItem(it){
    var tpl = P2.itemTpl[it.id];
    if (!tpl){
      // v3.5: V2_PET_ITEMS (상점 겨울 10종 중 펫 왕관·방울 목걸이·모자 4종) — 장착할 때 지연 로딩 + TRELLIS 정규화 스케일
      var v2 = null; (typeof V2_PET_ITEMS !== 'undefined' ? V2_PET_ITEMS : []).forEach(function(x){ if (x.id === it.id) v2 = x; });
      if (v2){
        v35LoadFile(v2.file, function(gltf){
          if (!S.dog || !S.dog.model) return;
          if (WARD.pet[it.slot] !== it.id) return;
          if (WARD.wornP[it.id]) return;
          var bone = S.dog.model.getObjectByName(v2.bone); if (!bone) return;
          var obj2 = gltf.scene.clone(true);
          obj2.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
          obj2.position.fromArray(v2.off);
          obj2.scale.setScalar(v2.s || 0.34);
          bone.add(obj2);
          WARD.wornP[it.id] = obj2;
        });
      }
      return;
    }
    var obj = null;
    if (it.mode === 'skinned'){
      var src = tpl.scene.getObjectByProperty('isSkinnedMesh', true);
      if (!src) return;
      var dogMesh = S.dog.ownMesh;
      if (!dogMesh) return;
      obj = new THREE.SkinnedMesh(src.geometry, src.material);
      obj.frustumCulled = false; obj.castShadow = true;
      obj.bind(dogMesh.skeleton, new THREE.Matrix4());
      S.dog.model.add(obj);
    } else {
      var bone = S.dog.model.getObjectByName(it.bone);
      if (!bone) return;
      obj = tpl.scene.clone(true);
      obj.position.fromArray(it.off);
      obj.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.frustumCulled = false; } });
      bone.add(obj);
    }
    WARD.wornP[it.id] = obj;
  }
  function delPetItem(it){
    var o = WARD.wornP[it.id];
    if (o && o.parent) o.parent.remove(o);
    delete WARD.wornP[it.id];
  }
