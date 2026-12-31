/* world3d · js/game/outfits.js — 옷·머리·모자
   · index.html 본문에서 함수를 그대로 옮긴 파일입니다 (2026-12-31 파일 나누기 3단계). 본문 스크립트보다 먼저 불러옵니다.
   · 이 파일에는 function 선언만 둡니다. 바로 실행되는 코드는 넣지 않습니다. 함수가 쓰는 값(S, NET, ST …)은 index.html 본문에 있습니다.
   · 함수 이름은 본문과 다른 파일이 부르므로 바꾸지 않습니다. 고치면 index.html 의 이 파일 ?v= 값을 올립니다. */
'use strict';
  function v36InitAvatarUI(){ v37BuildHeroUI(); }
  function v36InitAvatar(){ v37InitHero(); }
  function v36BarPose(name){
    if (!S.human) return;
    var clip = name;
    if (name === 'Run'){   /* 2026-12-26: 뛰기 — 클립 Run/Running/Jog/Sprint 중 있는 것 재생, 없으면 안내 */
      var A0 = S.human.actions || {};
      clip = A0['Run'] ? 'Run' : (A0['Running'] ? 'Running' : (A0['Jog'] ? 'Jog' : (A0['Sprint'] ? 'Sprint' : null)));
      if (!clip){ toast('이 아바타에는 뛰기 동작이 없어요'); return; }
    }
    window.__v36barPose = name;
    if (typeof stopStroll === 'function' && S.strolling) stopStroll(true);
    // v3.6 fix: 테스트 바 대기·손 들기·걷기 = 즉시 제자리 정지 — 남은 탭 이동 목표·경로·속도·끼임 탈출 상태를 모두 0으로 (몸이 앞으로 미끄러지지 않게)
    S.tapActive = false; S.tapTarget = null; S.tapRoute = null; S.tapGoal = null; S.tapRi = 0;
    S.tapHumanSpd = 0; S.tapDogSpd = 0; S.stuck = null; S.unstuck = null; S.blockT = 0; S.bypass = false; S.tapWait = 0;
    if (!S.human.actions || !S.human.actions[clip]){ toast('이 동작은 새 아바타에 없어요 (대기·걷기)'); return; }
    try { var _ack = v4AnimCheck(clip); if (_ack && !_ack.ok && (_ack.reason === 'dress_safe' || _ack.reason === 'skirt_safe')){ window.__v36barPose = null; toast('이 옷에는 그 동작이 자락 때문에 안전하지 않아요'); return; } } catch (eAck) {}
    try { crossFadeTo(S.human, clip, 0.12, true); } catch (e) {}
  }
  function V36PARTS_HATS(){ return V2_PARTS.filter(function(p){ return p.cat === 'hat' || p.cat === 'cape'; }); }
  function v36BarDog(dir){
    var L = V36BAR.dogs; V36BAR.di = (V36BAR.di + dir + L.length) % L.length;
    var type = L[V36BAR.di][0];
    var url = type === 'baekgu' ? 'assets/pets_fix/baekgu_rigged_v5_seamfix.glb' : v35TypeUrl(type);   // v3.8: 대소문자 오타 수정 (견사 근처에서 비-백구 종 오류)
    loadGLB(url).then(function(gltf){
      if (!S.dog){ toast('따라다니는 백구 기능은 삭제됐어요'); return; }
      var prev = S.dog, o = prev.root, cfg = { x: o.position.x, z: o.position.z, rotY: o.rotation.y, dogGrade: prev.root.children[0] && prev.root.children[0].__dogGrade ? true : true };
      var ch = setupChar(gltf, { x: o.position.x, z: o.position.z, rotY: o.rotation.y, dogGrade: true }, v37DogH(type === 'baekgu' ? 'baekgu' : type), false);   // v3.8 (#102)
      ch.key = prev.key; ch.npc = prev.npc; ch.inside = prev.inside;
      try { v4AORemove(prev.root); S.scene.remove(prev.root); prev.mixer.stopAllAction(); } catch (e0) {}
      S.dog = ch; S.dogs = [ch]; if (ch.key === 'baekgu') V35_BAEKGU = gltf;
      try { crossFadeTo(ch, 'Idle', 0.01, true); } catch (e1) {}
      toast('동물 — ' + L[V36BAR.di][1]);
      try { v37SyncMiniUI(); } catch (eM) {}
    }, function(){ toast('동물을 불러오지 못했어요'); });
  }
  function v36TestBarInit(){ try { v37InitGear(); } catch (e) {} try { v37MiniBarInit(); } catch (e2) {} }   // v3.8 (#85) ⚙ + 2026-12-26 첫 화면 하단 컴팩트 테스트 바 복원
  function v35InitWardrobeUI(){
    var box = document.getElementById('w-v2');
    if (box && !box.__v35){
      box.__v35 = true;
      V2_PARTS.forEach(function(p){
        if (p.cat === 'outfit' || p.cat === 'hair') return;   // v3.6: 옷·헤어는 새 아바타(통짜 리깅) 버튼(v3o/v3h)으로 대체
        var b = document.createElement('button'); b.type = 'button'; b.className = 'w-item';
        b.innerHTML = '<img src="' + v4ArtUrl(V2ART[p.id] || (p.cat === 'hat' ? 'w_hat' : 'w_hair')) + '" alt="" loading="lazy"><span>' + escAttr(p.title) + '</span>';
        b.setAttribute('data-v2', p.id); b.addEventListener('click', function(){ v35ToggleV2(p.id); });
        box.appendChild(b);
      });
    }
    var wp = document.getElementById('w-pet');
    if (wp && !wp.__v35d){
      wp.__v35d = true;
      [['vest', '백구 조끼'], ['puffer', '백구 패딩'], ['raincoat', '노란 우비']].forEach(function(d){
        var b = document.createElement('button'); b.type = 'button'; b.className = 'w-item';
        b.innerHTML = '<img src="' + v4ArtUrl(d[0] === 'vest' ? 'w_dog_vest' : d[0] === 'puffer' ? 'w_dog_puffer' : 'pet_raincoat') + '" alt="" loading="lazy"><span>' + escAttr(d[1]) + '</span>';
        b.setAttribute('data-dogout', d[0]);
        b.addEventListener('click', function(){ DOGOUT.manual = true; setCompanionOutfit(DOGOUT.cur === d[0] ? 'base' : d[0]); });
        wp.appendChild(b);
      });
      // v4.20 (73번): 실물 GLB 없는 V2 펫 악세서리 6종은 옷장에서 숨김 — 실물 pet_items 10종 + 강아지 옷 3벌만 표시
    }
    v35SyncWardrobeUI();
    try { v36InitAvatarUI(); } catch (eAv) {}
    try { var _wh = document.getElementById('w-human'); if (_wh && !_wh.children.length){ _wh.style.display = 'none'; if (_wh.previousElementSibling && _wh.previousElementSibling.classList.contains('w-sec')) _wh.previousElementSibling.style.display = 'none'; } } catch (eWh) {}
  }
  function v35SyncWardrobeUI(){
    var all = document.querySelectorAll('[data-v2]');
    for (var i = 0; i < all.length; i++){
      var id = all[i].getAttribute('data-v2'), on = false;
      V2_PARTS.forEach(function(p){ if (p.id === id && V2W[p.cat] === id) on = true; });
      all[i].classList.toggle('on', on); all[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var dg = document.querySelectorAll('[data-dogout]');
    for (var j = 0; j < dg.length; j++){ var k = dg[j].getAttribute('data-dogout'); dg[j].classList.toggle('on', DOGOUT.cur === k); dg[j].setAttribute('aria-pressed', DOGOUT.cur === k ? 'true' : 'false'); }
    var vp = document.querySelectorAll('[data-v2pet]');
    for (var m = 0; m < vp.length; m++){
      var pid = vp[m].getAttribute('data-v2pet'), it = null; V2_PET_ITEMS.forEach(function(x){ if (x.id === pid) it = x; });
      var onP = !!(it && WARD.pet[it.slot] === pid);
      vp[m].classList.toggle('on', onP); vp[m].setAttribute('aria-pressed', onP ? 'true' : 'false');
    }
  }
  function v35ToggleV2(id){
    var item = null; V2_PARTS.forEach(function(p){ if (p.id === id) item = p; }); if (!item) return;
    V2W[item.cat] = (V2W[item.cat] === id) ? null : id;
    v35RefreshV2(); v35SyncWardrobeUI();
  }
  function v35RefreshV2(){
    ['outfit', 'hair', 'hat', 'cape'].forEach(function(cat){
      var want = V2W[cat], cur = V2W.worn[cat];
      if (cur && cur.id === want) return;
      if (cur && cur.obj && cur.obj.parent) cur.obj.parent.remove(cur.obj);
      V2W.worn[cat] = null;
      if (!want) return;
      var item = null; V2_PARTS.forEach(function(p){ if (p.id === want) item = p; });
      v35LoadFile(item.file, function(gltf){
        if (V2W[cat] !== want) return;
        var m = gltf.scene.clone(true);
        m.traverse(function(o){ if (o.isMesh){ o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
        // v3.5: TRELLIS.2 부위별 정규화 기준이 달라(몸통=키 1.0 · 옷/헤어=가로 1.0) bbox 로 실측 배율을 잡는다
        var bb = new THREE.Box3().setFromObject(m); var bs = bb.getSize(new THREE.Vector3());
        var hx = Math.max(bs.x, bs.z) || 1;
        var fit = { tall: bs.y / hx > 1.35, hx: hx };   // v3.5: 키가 가로의 1.35배를 넘으면 통짜 전신옷(방진복), 아니면 몸통 폭 기준 옷/머리장식
        // v3.5: 부위마다 메시 원점이 아래끝/가운데로 달라서 — bbox 중심을 holder 원점으로 맞춘다 (장착 위치 계산을 단순하게)
        var c0 = bb.getCenter(new THREE.Vector3());
        m.position.x -= c0.x; m.position.y -= c0.y; m.position.z -= c0.z;
        var holder = new THREE.Group(); holder.add(m); holder.visible = false; S.scene.add(holder);
        V2W.worn[cat] = { id: want, obj: holder, inner: m, item: item, fit: fit };
        v35PlaceV2();
      });
    });
  }
  function v35PlaceV2(){
    if (!S.human) return;
    var root = S.human.root, H = S.human.height, yaw = root.rotation.y;
    var headBone = S.human.headBone || (S.human.headBone = S.human.model.getObjectByName('Head'));
    var hw = new THREE.Vector3();
    if (headBone) headBone.getWorldPosition(hw); else hw.set(root.position.x, root.position.y + H * 0.66, root.position.z);
    ['outfit', 'hair', 'hat', 'cape'].forEach(function(cat){
      var w = V2W.worn[cat]; if (!w || !w.fit) return;
      var it = w.item, o = w.obj, f = w.fit;
      o.visible = true;
      o.rotation.y = yaw;
      if (it.mode === 'body'){
        var sc;
        if (f.tall){
          if (!w._hs){ var b2 = new THREE.Box3().setFromObject(w.inner); w._hs = b2.getSize(new THREE.Vector3()).y || 1; }
          sc = (H * 0.95) / w._hs;
          o.position.set(root.position.x, root.position.y + H * 0.49, root.position.z);
          o.scale.set(sc, sc, sc * 1.35);
        } else {
          sc = (H * 0.52) / f.hx;
          // v3.5 실측: 리깅 사람의 실제 렌더 키가 H 보다 조금 커서(머리·상체가 위쪽) 상의 중심은 0.72H
          o.position.set(root.position.x, root.position.y + H * (cat === 'cape' ? 0.62 : 0.64), root.position.z);
          // TRELLIS.2 옷 모델은 몸통보다 앞뒤로 얇게 나와서(깊이≈0.44×폭) — Z 를 1.75배 늘려 몸을 감싸게
          o.scale.set(sc, sc, sc * 1.9);
        }
      } else {
        // 머리 조각: 머리 폭 0.42H 에 맞춤 · 머리 중심(목뼈 위 0.17H)
        o.scale.setScalar((H * (cat === 'cape' ? 0.50 : 0.44)) / f.hx);
        // v3.5: Head 뼈는 정수리 바로 위(실측 y≈1.00 · 정수리 0.93) → 머리 중심은 뼈 아래 0.20H · 모자는 0.12H 아래
        o.position.set(hw.x, hw.y + H * (cat === 'hat' ? -0.09 : (cat === 'cape' ? -0.11 : -0.165)), hw.z);
      }
    });
  }
  function setCompanionOutfit(kind){
    if (!DOG_OUTFIT_URL.hasOwnProperty(kind) && kind !== 'base') kind = 'base';
    if (DOGOUT.building) return;
    if (kind === DOGOUT.cur && S.dog && S.dog.model) return;
    DOGOUT.building = true;
    var finish = function(gltf){
      DOGOUT.building = false;
      var old = S.dog; if (!old) return;
      var px = old.root.position.x, pz = old.root.position.z, py = old.root.rotation.y;
      if (old.root.parent) old.root.parent.remove(old.root);
      v4AORemove(old.root);   // 9차 ⑦
      var cfg = { x: px, z: pz, rotY: py, dogGrade: kind === 'base' };
      var ch = setupChar(gltf, cfg, v37DogH('baekgu'), false);   // v3.8 (#67/#102)
      ch.key = 'baekgu';
      // 옛 히트판 정리
      for (var i = P2.pick.length - 1; i >= 0; i--){ var pk = P2.pick[i].userData.pick; if (pk && pk.type === 'dog' && pk.ref === old) P2.pick.splice(i, 1); }
      ch.ownMesh = null; ch.model.traverse(function(o){ if (!ch.ownMesh && o.isSkinnedMesh) ch.ownMesh = o; });
      var hit = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), P2.hitMat); hit.position.set(0, 0.43, 0); ch.root.add(hit);
      hit.userData.pick = { type: 'dog', ref: ch }; P2.pick.push(hit);
      ch.trick = null; ch.nextAct = performance.now() + 7000;
      S.dog = ch; S.dogs[0] = ch;
      if (ESCORT.phase === 'stroll' || S.strolling) ch.root.position.set(px, 0.03, pz);
      WARD.wornP = {};
      refreshPetWorn();
      // 현재 모드 클립 재생
      if (S.mode === 'Walk'){ crossFadeTo(ch, 'Walk', 0.01, true); } else crossFadeTo(ch, 'Idle', 0.01, true);
      DOGOUT.cur = kind;
      if (kind === 'raincoat') DOGOUT.auto = true; else if (kind === 'base') DOGOUT.auto = false;
      v35SyncWardrobeUI();
      toast(kind === 'raincoat' ? '백구가 노란 우비를 입었어요' : kind === 'puffer' ? '백구가 겨울 패딩을 입었어요' : kind === 'vest' ? '백구가 조끼를 입었어요' : '백구가 원래 모습으로 돌아왔어요');
    };
    var url = kind === 'base' ? 'assets/pets_fix/baekgu_rigged_v5_seamfix.glb' : DOG_OUTFIT_URL[kind];
    loadGLB(url).then(finish, function(){ DOGOUT.building = false; });
  }
