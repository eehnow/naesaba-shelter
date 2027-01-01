/* world3d · js/game/yard-hero.js — 히어로 불러오기·적용·옷 목록 (yard.js 에서 옮김, 2027-01-01 · 동작 변경 0)
   · function 선언만 둡니다. 본문보다 먼저 불러옵니다. */
'use strict';
  function v37PosedBounds(model){
    if (!model) return { h: 1, len: 1, minY: 0 };
    model.updateMatrixWorld(true);
    var bb = new THREE.Box3(), v = new THREE.Vector3(), any = false;
    var inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
    model.traverse(function(o){
      if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      var pos = o.geometry.attributes.position;
      if (o.isSkinnedMesh && (o.applyBoneTransform || o.boneTransform)){
        try { if (o.skeleton && o.skeleton.update) o.skeleton.update(); } catch (eSK) {}
        var fn = o.applyBoneTransform ? 'applyBoneTransform' : 'boneTransform';
        var step = Math.max(1, Math.floor(pos.count / 1500));
        for (var i = 0; i < pos.count; i += step){
          v.fromBufferAttribute(pos, i);
          try { o[fn](i, v); } catch (eBT) { continue; }
          v.applyMatrix4(o.matrixWorld); v.applyMatrix4(inv);
          bb.expandByPoint(v); any = true;
        }
      } else {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        var gb = o.geometry.boundingBox;
        for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++){
          v.set(a ? gb.max.x : gb.min.x, b ? gb.max.y : gb.min.y, c ? gb.max.z : gb.min.z);
          v.applyMatrix4(o.matrixWorld); v.applyMatrix4(inv);
          bb.expandByPoint(v); any = true;
        }
      }
    });
    if (!any) bb.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 1, 1));
    var s = bb.getSize(new THREE.Vector3());
    return { h: Math.max(0.0001, s.y), len: Math.max(0.0001, Math.max(s.x, s.z)), minY: bb.min.y, minX: bb.min.x, maxX: bb.max.x, minZ: bb.min.z, maxZ: bb.max.z };
  }
  // 스킨드 메시 = 실제 포즈 정점(v37PosedBounds) · 정적 메시 = v35RawBounds
  function v37BoundsOf(root){
    var sk = false; root.traverse(function(o){ if (o.isSkinnedMesh) sk = true; });
    if (sk){
      var pb = v37PosedBounds(root);
      return new THREE.Box3(new THREE.Vector3(pb.minX, pb.minY, pb.minZ), new THREE.Vector3(pb.maxX, pb.minY + pb.h, pb.maxZ));
    }
    return v35RawBounds(root);
  }
  function v37KBdeg(){ if (typeof KB === 'undefined' || !KB) return 0; return ((-KB.ang * 180 / Math.PI) % 360 + 360) % 360; }
  function v37DogH(type){ var k = (V37_SCALE[type] != null) ? V37_SCALE[type] : 0.80; return V37_DOG_BASE * k; }
  function v37HeroList(g){ return V37.list[(g || V37.gender) === 'm' ? 'm' : 'f']; }
  function v37HeroFile(g, id){
    var L = V37.list[g === 'm' ? 'm' : 'f'];
    for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i][3];
    return g === 'm' ? 'm01_hoodie_skyblue' : 'f11_hoodie_skyblue';
  }
  function v37HeroLabel(id, g){ var L = v37HeroList(g); for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i][1] + ' · ' + L[i][2]; return id; }
  function v37HeroName(id, g){ var L = v37HeroList(g); for (var i = 0; i < L.length; i++) if (L[i][0] === id) return L[i][1]; return id; }
  function v37HeroUrl(g, id){ return V37_CHARS_DIR + v37HeroFile(g, id) + '.glb'; }   /* 67번: 24벌 통합 폴더(개별 lazy load — 현재 착장 1벌만) */
  function v37HeroVer(g, id){ return V37_GLB_VER[v37HeroFile(g, id)] || 'p24f'; }
  function v37LoadHero(g, id){ return loadGLB(v37HeroUrl(g, id), v37HeroVer(g, id)); }
  function v37HeroHas(g, id){ var L = v37HeroList(g); for (var i = 0; i < L.length; i++) if (L[i][0] === id) return true; return false; }
  /* v4Trial — 월드 테스트 전용: 3D 스튜디오에서 고른 옷(파일 이름 → 의상 id). 고른 동안엔 이 옷만 보이고 세이브(avatar)엔 남기지 않는다 */
  function v4TrialHero(){
    var t = window.__w3dTrial && window.__w3dTrial.hero; if (!t) return null;
    var L = V37.list[t.g] || []; for (var i = 0; i < L.length; i++) if (L[i][3] === t.file) return { g: t.g, id: L[i][0] };
    return null;
  }
  function v4TrialReady(){
    var T = window.__w3dTrial; if (!T) return;
    var n = (T.notes || []).slice();
    if (T.hero && !v4TrialHero()) n.unshift('고른 옷은 아직 게임에 없어서 원래 옷으로 보여요');
    window.__w3dTrialToast = function(){ toast(n.length ? n.join(' · ') : '3D 스튜디오에서 고른 걸 보는 중이에요'); };
    if (n.length) window.__w3dTrialToast();
  }
  function v37ApplyHero(gender, outfit, silent){
    if (!S.human) return;
    var _th = v4TrialHero();   // v4Trial: 스튜디오 옷을 보는 동안은 그 옷 그대로(내 옷·세이브는 안 바뀜)
    if (_th){
      gender = _th.g; outfit = _th.id;
      if (!V37.busy && V37.gender === _th.g && V37.outfit === _th.id && S.human.gltf){ if (!silent) toast('스튜디오 옷을 보는 중이에요 — 위의 원래대로를 누르면 내 옷으로'); v37SyncHeroUI(); return; }
    }
    if (V37.busy){ V37.pend = { gender: gender, outfit: outfit, silent: silent }; return; }   // 2026-12-26: 빠른 연타 — 불러오는 중이면 마지막 요청을 대기했다가 이어서 적용
    var g = (gender === 'm' || gender === 'f') ? gender : V37.gender;
    var id = outfit || V37.outfit;
    if (!v37HeroHas(g, id)) id = 'hoodie_skyblue';
    V37.busy = true; V37.busyTo = { g: g, id: id };
    v37LoadHero(g, id).then(function(gltf){
      V37.busy = false; V37.busyTo = null;
      if (!S.human) return;
      var prev = S.human, o = prev.root;
      var ch = setupChar(gltf, { x: o.position.x, z: o.position.z, rotY: o.rotation.y, brighten: true }, HUMAN_H, false);
      ch.key = 'human';
      try { S.scene.remove(prev.root); v4AORemove(prev.root); } catch (e) {}   // 9차 ⑦: 발밑 그림자도 바로
      try { prev.mixer.stopAllAction(); } catch (e2) {}
      try { prev.root.traverse(function(o){ if (o.isMesh){ if (o.geometry) o.geometry.dispose(); if (o.material){ if (o.material.map) o.material.map.dispose(); o.material.dispose(); } } }); } catch (eD) {}
      S.human = ch;
      try { if (MOVE_ON) Movement.bindHuman(S.human.root); } catch (eMvHb) {}   // 1단계 코어: 외형 교체 시 새 사람 root 로 재바인딩
      V37.gender = g; V37.outfit = id;
      try { v4AnimOnHuman(ch, gltf); } catch (eAn0) {}   /* 2026-12-28 최종: anim_pack 11클립 재리타겟(안전 태그·리그 불일치 자동 스킵) */
      try { crossFadeTo(ch, (CLIP_MAP[S.mode] || CLIP_MAP.Idle).human, 0.01, true); applyTimescales(); } catch (e3) {}
      try { vCapeSync(); } catch (eCap) {}   /* 67번: 전설 케이프 의상이면 골드 망토 + 반짝이 */
      if (!_th && typeof ST !== 'undefined' && ST.data){ ST.data.avatar = { gender: V37.gender, outfit: V37.outfit, _ts: Date.now() }; try { stSave(); } catch (e4) {} }
      v37FillHeroUI(); v37SyncHeroUI();
      if (!silent) toast('입었어요 — ' + v37HeroLabel(id, g));
      if (V37.pend){
        var pq = V37.pend; V37.pend = null;
        var qg = (pq.gender === 'm' || pq.gender === 'f') ? pq.gender : V37.gender;
        var qo = pq.outfit || V37.outfit;
        if (qg !== V37.gender || qo !== V37.outfit) v37ApplyHero(qg, qo, pq.silent);
      }
    }, function(){ V37.busy = false; V37.busyTo = null; V37.pend = null; v4scRender(); toast('아바타를 불러오지 못했어요'); });
  }
  function v37SyncHeroUI(){
    var el = document.querySelectorAll('[data-v37o]');
    for (var i = 0; i < el.length; i++){
      var on = el[i].getAttribute('data-v37o') === V37.outfit && el[i].getAttribute('data-v37g') === V37.gender;
      el[i].classList.toggle('on', on); el[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var ge = document.querySelectorAll('[data-v37gen]');
    for (var j = 0; j < ge.length; j++){ var onG = ge[j].getAttribute('data-v37gen') === V37.gender; ge[j].classList.toggle('on', onG); ge[j].setAttribute('aria-pressed', onG ? 'true' : 'false'); }
    try { v37SyncMiniUI(); } catch (eM) {}
    try { v4scRender(); } catch (eSc) {}
  }
  function v37FillHeroUI(){
    var lb = document.getElementById('v37OutfitList'); if (!lb) return;
    if (lb.getAttribute('data-g') === V37.gender) return;
    lb.setAttribute('data-g', V37.gender);
    lb.innerHTML = '';
    v37HeroList(V37.gender).slice().sort(function(a, b){ return (V4_WEAR_PRICE[a[0]] || 0) - (V4_WEAR_PRICE[b[0]] || 0); }).forEach(function(p){
      var b = document.createElement('button'); b.type = 'button'; b.className = 'w-item';
      var artId = ({ hoodie_skyblue: 'cloth_old_hoodie', coverall: 'outfit_suit', overalls_tee: 'cloth_maid_apron', shorts_tee: 'outfit_tshirt', volunteer_vest: 'outfit_vest' })[p[0]] || 'outfit_tshirt';
      /* 67번: 전 24벌 2D 모델 포즈 WebP 1:1 (work/thumbs_pose/webp24 → assets/thumbs_pose) */
      var _imgSrc = 'assets/thumbs_pose/' + V37.gender + '_' + p[0] + '.webp?v=p24';
      b.innerHTML = '<img src="' + _imgSrc + '" alt="" loading="lazy"><span>' + escAttr(p[1] + (p[2] === '일반' || !v4GradeTx(p[2]) ? '' : ' · ' + p[2])) + '</span>';   // #86 노란 우비 등 등급 표기
      b.setAttribute('data-v37o', p[0]); b.setAttribute('data-v37g', V37.gender);
      b.addEventListener('click', function(){ v4WearTry(null, p[0]); });
      lb.appendChild(b);
    });
  }
  function v37BuildHeroUI(){
    var box = document.getElementById('w-v2'); if (!box) return;
    if (!box.__v37){
      box.__v37 = true;
      box.innerHTML = '';
      var gRow = document.createElement('div'); gRow.style.cssText = 'display:flex;gap:6px;width:100%;margin:2px 0 6px;justify-content:center';
      [['f', '여'], ['m', '남']].forEach(function(gg){
        var b = document.createElement('button'); b.type = 'button'; b.className = 'w-item';
        b.innerHTML = '<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><circle cx="20" cy="13" r="8" fill="#f5d3b3" stroke="#c99a72" stroke-width="2"/><path d="M9 37 q0 -15 11 -15 q11 0 11 15z" fill="' + (gg[0] === 'f' ? '#f2a8c6' : '#7fb3e0') + '" stroke="' + (gg[0] === 'f' ? '#c47496' : '#4f7fae') + '" stroke-width="2"/></svg><span>' + gg[1] + '</span>';
        b.setAttribute('data-v37gen', gg[0]); b.style.minWidth = '74px';
        b.addEventListener('click', function(){ v37ApplyHero(gg[0], null); });
        gRow.appendChild(b);
      });
      box.appendChild(gRow);
      var listBox = document.createElement('div'); listBox.id = 'v37OutfitList';
      listBox.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;width:100%;justify-content:center';
      box.appendChild(listBox);
    }
    v37FillHeroUI(); v37SyncHeroUI();
  }
  function v37InitHero(){
    try {
      var av = (typeof ST !== 'undefined' && ST.data && ST.data.avatar) || null;
      var g = null, o = null;
      if (av){ if (av.gender === 'm' || av.gender === 'f') g = av.gender; o = av.outfit || null; }
      if (!g && typeof NET !== 'undefined' && NET.profile && NET.profile.avatar_base) g = (NET.profile.avatar_base === 'boy') ? 'm' : 'f';
      if (!g) g = 'f';
      if (o && !v37HeroHas(g, o) && typeof V4_OLD_OUTFIT_MAP !== 'undefined' && V4_OLD_OUTFIT_MAP[o]){   /* 67번: 옛 구매/착장 id 하위호환 */
        var _mp = V4_OLD_OUTFIT_MAP[o]; if (v37HeroHas(_mp.g, _mp.id)){ g = _mp.g; o = _mp.id; }
      }
      if (!o || !v37HeroHas(g, o)) o = 'hoodie_skyblue';
      /* v4 QA Q12(12-28): 옛 착장 id가 남아 있으면 최신 24벌 id로 정리해 저장 */
      try {
        if (ST.data && (!ST.data.avatar || ST.data.avatar.gender !== g || ST.data.avatar.outfit !== o)){
          ST.data.avatar = { gender: g, outfit: o, _ts: Date.now() }; stSave();
        }
      } catch (eAvN) {}
      v37BuildHeroUI();
      try { vCapeSync(); } catch (eCap0) {}
      if (!S.human){ return; }
      if (g !== V37.gender || o !== V37.outfit){ v37ApplyHero(g, o, true); return; }
      v37SyncHeroUI();
    } catch (e) { try { v37BuildHeroUI(); } catch (e2) {} }
  }
  function v37BarOutfit(dir){
    var g = (V37.busy && V37.busyTo) ? V37.busyTo.g : V37.gender;
    var cur = (V37.busy && V37.busyTo) ? V37.busyTo.id : V37.outfit;
    var L = v37HeroList(g), i = 0;
    for (var k = 0; k < L.length; k++) if (L[k][0] === cur) i = k;
    do { i = (i + dir + L.length) % L.length; } while (!v4WearOwned(L[i][0]));   // 가진 옷만 넘겨 본다 (기본 옷은 늘 있다)
    v37ApplyHero(g, L[i][0], true); toast('의상 — ' + L[i][1] + ' · ' + L[i][2]);
  }
  function v4Outfits24(){
    var out = [];
    [['f', '여'], ['m', '남']].forEach(function(gg){
      var g = gg[0];
      v37HeroList(g).forEach(function(p){
        out.push({ id: 'of_' + g + '_' + p[0], g: g, gLabel: gg[1], oid: p[0], name: p[1], grade: p[2], file: p[3],
                   img: 'assets/thumbs_pose/' + g + '_' + p[0] + '.webp?v=p24' });
      });
    });
    return v4ByPrice(out.map(function(o){ o.price = V4_WEAR_PRICE[o.oid] || 0; return o; }));
  }
  function v4OutfitById(id){ var a = v4Outfits24(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function v4OutfitWearing(o){ return !!(o && V37.outfit === o.oid && V37.gender === o.g); }
